// Sync Linked calendars: fetch each iCal address, parse it with the shared engine, and replace that
// calendar's stored busy entries. Two callers:
//   - a signed-in person: POST { linkedCalendarId } syncs one of their own calendars ("Sync now");
//   - the hourly job: POST { all: true } with the service-role key or the CRON_SECRET env value as the
//     bearer syncs every calendar, isolating failures.
// The parser is src/engine/ical.ts itself (ADR 0003: one implementation); deno.json maps its bare
// `ical.js` import. verify_jwt is off in config.jsonc because this function checks the caller itself
// (it must accept both user JWTs and the service-role key, whatever format the project issues).

import { createClient } from '@supabase/supabase-js'
import { CalendarParseError, parseCalendar } from '../../../src/engine/ical.ts'
import { normalizeCalendarAddress } from '../../../src/engine/calendarAddress.ts'
import { HORIZON_DAYS } from '../../../src/engine/paging.ts'
import { MINUTES_PER_DAY, fromLocalMinutes, instantToLocal, validTimeZoneOrUtc } from '../../../src/engine/time.ts'
import { UnsafeUrlError, checkUrlAllowed, type Resolver } from '../_shared/safeUrl.ts'

const FETCH_TIMEOUT_MS = 15_000
const MAX_BYTES = 5 * 1024 * 1024
const MAX_REDIRECTS = 3

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

/** An error whose message is safe and short enough to show the person. */
class SyncError extends Error {}

interface CalendarRow {
  id: string
  profile_id: string
  url: string
}

function toFetchUrl(raw: string): string {
  const url = normalizeCalendarAddress(raw)
  if (!/^https?:\/\//i.test(url)) throw new SyncError('The address must start with http, https or webcal.')
  return url
}

// Local development only: the local test flow serves a feed from the host machine
// (http://host.docker.internal:<port>), which the private-address guard would refuse. Set
// ALLOW_PRIVATE_CALENDAR_HOSTS=true in the local function env to allow it. Never set it on hosted
// Supabase: it turns off the SSRF protection. Read here only; default false.
const ALLOW_PRIVATE = Deno.env.get('ALLOW_PRIVATE_CALENDAR_HOSTS') === 'true'

const resolveDns: Resolver = (host, type) => Deno.resolveDns(host, type)

/** GET with manual redirects (at most MAX_REDIRECTS), checking every target against the private-address guard. */
async function guardedFetch(start: string): Promise<Response> {
  let url = toFetchUrl(start)
  for (let hop = 0; ; hop++) {
    try {
      await checkUrlAllowed(url, resolveDns, { allowPrivate: ALLOW_PRIVATE })
    } catch (e) {
      if (e instanceof UnsafeUrlError) throw new SyncError(e.message)
      throw e
    }
    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: 'text/calendar, text/plain, */*', 'User-Agent': 'FantasySchedule-CalendarSync/1' },
    })
    if (res.status < 300 || res.status >= 400) return res
    await res.body?.cancel()
    const location = res.headers.get('location')
    if (!location) throw new SyncError('The calendar server sent a redirect with nowhere to go.')
    if (hop >= MAX_REDIRECTS) throw new SyncError('The calendar address redirects too many times.')
    try {
      url = new URL(location, url).toString()
    } catch {
      throw new SyncError('The calendar server sent a bad redirect.')
    }
  }
}

async function fetchText(raw: string): Promise<string> {
  let res: Response
  try {
    res = await guardedFetch(raw)
  } catch (e) {
    if (e instanceof SyncError) throw e
    if ((e as Error).name === 'TimeoutError') throw new SyncError('The calendar took too long to respond.')
    throw new SyncError('Could not reach the calendar address.')
  }
  if (!res.ok) {
    await res.body?.cancel()
    throw new SyncError(
      res.status === 404 || res.status === 403 || res.status === 401
        ? `The calendar address was refused (${res.status}). It may have been reset or removed.`
        : `The calendar server answered with an error (${res.status}).`,
    )
  }
  const declared = Number(res.headers.get('content-length') ?? 0)
  if (declared > MAX_BYTES) {
    await res.body?.cancel()
    throw new SyncError('The calendar is too large (over 5 MB).')
  }
  const reader = res.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.length
      if (total > MAX_BYTES) {
        await reader.cancel()
        throw new SyncError('The calendar is too large (over 5 MB).')
      }
      chunks.push(value)
    }
  } catch (e) {
    if (e instanceof SyncError) throw e
    throw new SyncError('The calendar download was interrupted.')
  }
  const all = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    all.set(c, at)
    at += c.length
  }
  return new TextDecoder().decode(all)
}

type Admin = ReturnType<typeof createClient>

async function syncOne(admin: Admin, cal: CalendarRow): Promise<void> {
  try {
    const { data: prof } = await admin.from('profiles').select('time_zone').eq('id', cal.profile_id).maybeSingle()
    const timeZone = validTimeZoneOrUtc((prof as { time_zone: string | null } | null)?.time_zone)

    const text = await fetchText(cal.url)
    const from = instantToLocal(Date.now(), timeZone)
    let entries
    try {
      entries = parseCalendar(text, { timeZone, from, to: from + HORIZON_DAYS * MINUTES_PER_DAY }).entries
    } catch (e) {
      if (e instanceof CalendarParseError) throw new SyncError('That address is not a calendar feed. For a private Google calendar, use its “Secret address in iCal format”.')
      throw e
    }

    const rows = entries.map((e) => ({
      uid: e.uid,
      title: e.title,
      starts_at: fromLocalMinutes(e.start) + ':00',
      ends_at: fromLocalMinutes(e.end) + ':00',
    }))
    const { error } = await admin.rpc('replace_linked_calendar_entries', { p_calendar_id: cal.id, p_entries: rows })
    if (error) throw error
  } catch (e) {
    const message = e instanceof SyncError ? e.message : 'Something went wrong reading the calendar.'
    if (!(e instanceof SyncError)) console.error('sync failed', cal.id, e)
    // Keep the last good entries; only record the failure.
    await admin.from('linked_calendars').update({ last_error: message }).eq('id', cal.id)
    throw new SyncError(message)
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const auth = req.headers.get('Authorization') ?? ''
  const bearer = auth.replace(/^Bearer\s+/i, '')
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  let body: { linkedCalendarId?: unknown; all?: unknown }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'Send a JSON body.' }, 400)
  }

  // Scheduled run: service role only.
  if (body.all === true) {
    const cronSecret = Deno.env.get('CRON_SECRET')
    if (!bearer || (bearer !== serviceKey && (!cronSecret || bearer !== cronSecret))) return json({ error: 'Not allowed.' }, 403)
    const { data, error } = await admin.from('linked_calendars').select('id, profile_id, url')
    if (error) return json({ error: 'Could not list calendars.' }, 500)
    let ok = 0
    let failed = 0
    for (const cal of (data ?? []) as CalendarRow[]) {
      try {
        await syncOne(admin, cal)
        ok++
      } catch {
        failed++
      }
    }
    return json({ synced: ok, failed })
  }

  // Sync now: the signed-in owner of one calendar.
  if (typeof body.linkedCalendarId !== 'string') return json({ error: 'Missing linkedCalendarId.' }, 400)
  if (!bearer) return json({ error: 'Sign in first.' }, 401)
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: userData, error: userError } = await userClient.auth.getUser(bearer)
  if (userError || !userData.user) return json({ error: 'Sign in first.' }, 401)
  // RLS: the user's client only sees their own calendars.
  const { data: own } = await userClient.from('linked_calendars').select('id').eq('id', body.linkedCalendarId).maybeSingle()
  if (!own) return json({ error: 'Calendar not found.' }, 404)

  const { data: cal } = await admin.from('linked_calendars').select('id, profile_id, url').eq('id', body.linkedCalendarId).maybeSingle()
  if (!cal) return json({ error: 'Calendar not found.' }, 404)
  try {
    await syncOne(admin, cal as CalendarRow)
    return json({ ok: true })
  } catch (e) {
    return json({ error: (e as Error).message }, 502)
  }
})
