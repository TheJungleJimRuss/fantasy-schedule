// Calendar link: a public GET that serves one person's Events (all their current Groups) as an
// iCalendar subscription. The secret is the random token in the address, in either form:
//   /functions/v1/calendar-link/<token>.ics   or   /functions/v1/calendar-link?token=<token>
// Unknown token -> 404 plain text. Nothing else is exposed. Rendering is src/engine/icalRender.ts
// itself (ADR 0003); deno.json maps its bare `ical.js` import. verify_jwt is off in config.jsonc.

import { createClient } from '@supabase/supabase-js'
import { instantToLocal } from '../../../src/engine/ical.ts'
import { renderCalendar, type RenderEvent } from '../../../src/engine/icalRender.ts'
import { fromLocalMinutes, toLocalMinutes } from '../../../src/engine/time.ts'

const MINUTES_PER_DAY = 1440
const PAST_DAYS = 30
/** Same horizon as Free times: MAX_EMPTY_CHUNKS (9) chunks of CHUNK_DAYS (21) days, src/ui/windows/WindowsList.tsx. */
const HORIZON_DAYS = 9 * 21
const DEFAULT_APP_URL = 'https://thejunglejimruss.github.io/fantasy-schedule/'

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })

function tokenFrom(req: Request): string | null {
  const url = new URL(req.url)
  const fromQuery = url.searchParams.get('token')
  if (fromQuery) return fromQuery
  const last = url.pathname.split('/').filter(Boolean).pop() ?? ''
  if (last === 'calendar-link') return null
  return last.replace(/\.ics$/i, '') || null
}

interface EventRow {
  id: string
  group_id: string
  title: string | null
  notes: string | null
  starts_at: string
  ends_at: string
}

Deno.serve(async (req) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return text('Use GET.', 405)
  const token = tokenFrom(req)
  // Tokens are 48 hex characters; anything else cannot match, so skip the lookup.
  if (!token || !/^[0-9a-f]{16,128}$/i.test(token)) return text('Not found.', 404)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { data: link } = await admin.from('calendar_links').select('profile_id').eq('token', token).maybeSingle()
  if (!link) return text('Not found.', 404)
  const profileId = (link as { profile_id: string }).profile_id

  const { data: prof } = await admin.from('profiles').select('time_zone').eq('id', profileId).maybeSingle()
  let timeZone = (prof as { time_zone: string | null } | null)?.time_zone || 'UTC'
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
  } catch {
    timeZone = 'UTC'
  }

  const { data: memberships, error: memberError } = await admin.from('group_members').select('group_id').eq('profile_id', profileId)
  if (memberError) return text('Something went wrong.', 500)
  const groupIds = ((memberships ?? []) as { group_id: string }[]).map((m) => m.group_id)

  const events: RenderEvent[] = []
  if (groupIds.length > 0) {
    const nowLocal = instantToLocal(Date.now(), timeZone)
    const from = fromLocalMinutes(nowLocal - PAST_DAYS * MINUTES_PER_DAY) + ':00'
    const to = fromLocalMinutes(nowLocal + HORIZON_DAYS * MINUTES_PER_DAY) + ':00'
    const [groups, rows] = await Promise.all([
      admin.from('groups').select('id, name').in('id', groupIds),
      admin
        .from('events')
        .select('id, group_id, title, notes, starts_at, ends_at')
        .in('group_id', groupIds)
        .lt('starts_at', to)
        .gt('ends_at', from)
        .order('starts_at'),
    ])
    if (groups.error || rows.error) return text('Something went wrong.', 500)
    const names = new Map(((groups.data ?? []) as { id: string; name: string }[]).map((g) => [g.id, g.name]))
    for (const r of (rows.data ?? []) as EventRow[]) {
      events.push({
        id: r.id,
        groupId: r.group_id,
        groupName: names.get(r.group_id) ?? 'Group',
        title: r.title,
        notes: r.notes,
        start: toLocalMinutes(r.starts_at),
        end: toLocalMinutes(r.ends_at),
      })
    }
  }

  const body = renderCalendar(events, { timeZone, appUrl: Deno.env.get('APP_URL') || DEFAULT_APP_URL, now: Date.now() })
  return new Response(req.method === 'HEAD' ? null : body, {
    status: 200,
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store' },
  })
})
