// Writing phone-calendar feeds: turns a person's Events into an RFC 5545 calendar (the Calendar link).
// Pure and runtime-neutral (Node, Deno): only Intl is used, no library. Relative imports carry `.ts`
// so the Edge Function can import this file directly (ADR 0003).

import { instantToLocal } from './ical.ts'
import type { LocalMinutes } from './types.ts'

export interface RenderEvent {
  id: string
  groupId: string
  groupName: string
  title: string | null
  notes: string | null
  /** Wall-clock minutes in the person's zone (see time.ts). */
  start: LocalMinutes
  end: LocalMinutes
}

export interface RenderCalendarOptions {
  /** IANA zone of the person. */
  timeZone: string
  /** Base address of the app, ending in "/" (the Group link is `${appUrl}#/g/<id>/events`). */
  appUrl: string
  /** Time stamped on each entry (DTSTAMP): epoch milliseconds or a Date. */
  now: number | Date
}

const MINUTES_PER_DAY = 1440
const encoder = new TextEncoder()

/** Escape a TEXT value (RFC 5545 3.3.11). */
function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n')
}

/** Fold a content line at 75 octets, never inside a UTF-8 character. Continuation lines start with one space. */
function fold(line: string): string {
  if (encoder.encode(line).length <= 75) return line
  const parts: string[] = []
  let current = ''
  let octets = 0
  let limit = 75
  for (const ch of line) {
    const n = encoder.encode(ch).length
    if (octets + n > limit) {
      parts.push(current)
      current = ''
      octets = 1 // the leading space of the continuation line
      limit = 75
    }
    current += ch
    octets += n
  }
  parts.push(current)
  return parts.map((p, i) => (i === 0 ? p : ' ' + p)).join('\r\n')
}

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** "YYYYMMDDTHHMMSS" of wall-clock minutes. */
function basic(n: LocalMinutes): string {
  const d = new Date(n * 60000)
  return `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00`
}

/** "YYYYMMDDTHHMMSSZ" of an instant. */
function utcStamp(ms: number): string {
  return basic(Math.floor(ms / 60000)) + 'Z'
}

/** UTC offset in minutes of `timeZone` at an instant. */
function offsetAt(minuteEpoch: number, timeZone: string): number {
  return instantToLocal(minuteEpoch * 60000, timeZone) - minuteEpoch
}

function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? '-' : '+'
  const a = Math.abs(minutes)
  return `${sign}${pad(Math.floor(a / 60))}${pad(a % 60)}`
}

function zoneName(minuteEpoch: number, timeZone: string): string | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' }).formatToParts(new Date(minuteEpoch * 60000))
    return parts.find((p) => p.type === 'timeZoneName')?.value ?? null
  } catch {
    return null
  }
}

interface Transition {
  /** First minute (epoch) with the new offset. */
  at: number
  from: number
  to: number
}

/** Offset changes of `timeZone` between two epoch minutes: daily scan, then bisect to the minute. */
function transitions(timeZone: string, fromMin: number, toMin: number): Transition[] {
  const out: Transition[] = []
  let prev = offsetAt(fromMin, timeZone)
  for (let t = fromMin; t < toMin; t += MINUTES_PER_DAY) {
    const next = Math.min(t + MINUTES_PER_DAY, toMin)
    const o = offsetAt(next, timeZone)
    if (o === prev) continue
    let lo = t // offset(lo) === prev
    let hi = next // offset(hi) !== prev
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2)
      if (offsetAt(mid, timeZone) === prev) lo = mid
      else hi = mid
    }
    out.push({ at: hi, from: prev, to: offsetAt(hi, timeZone) })
    prev = offsetAt(hi, timeZone)
  }
  return out
}

/** A VTIMEZONE built from Intl: one observance per offset change over the covered span, plus the starting one. */
function vtimezone(timeZone: string, events: RenderEvent[]): string[] {
  const first = Math.min(...events.map((e) => e.start))
  const last = Math.max(...events.map((e) => e.end))
  // Wall minutes differ from instants by less than a day; pad generously and cover a year either side.
  const fromMin = first - 365 * MINUTES_PER_DAY
  const toMin = last + 365 * MINUTES_PER_DAY
  const changes = transitions(timeZone, fromMin, toMin)
  const startOffset = offsetAt(fromMin, timeZone)
  const all = [startOffset, ...changes.map((c) => c.to)]
  const standard = Math.min(...all)

  const lines = ['BEGIN:VTIMEZONE', `TZID:${timeZone}`]
  const observance = (kind: 'STANDARD' | 'DAYLIGHT', startWall: LocalMinutes, from: number, to: number, name: string | null) => {
    lines.push(`BEGIN:${kind}`, `DTSTART:${basic(startWall)}`, `TZOFFSETFROM:${formatOffset(from)}`, `TZOFFSETTO:${formatOffset(to)}`)
    if (name) lines.push(`TZNAME:${escapeText(name)}`)
    lines.push(`END:${kind}`)
  }
  observance(startOffset > standard ? 'DAYLIGHT' : 'STANDARD', fromMin + startOffset, startOffset, startOffset, zoneName(fromMin, timeZone))
  for (const c of changes) {
    observance(c.to > standard ? 'DAYLIGHT' : 'STANDARD', c.at + c.from, c.from, c.to, zoneName(c.at, timeZone))
  }
  lines.push('END:VTIMEZONE')
  return lines
}

/** An iCalendar document (CRLF lines) with one VEVENT per Event, times in `timeZone`. */
export function renderCalendar(events: RenderEvent[], opts: RenderCalendarOptions): string {
  const { timeZone, appUrl } = opts
  const nowMs = typeof opts.now === 'number' ? opts.now : opts.now.getTime()
  const isUtc = timeZone === 'UTC' || timeZone === 'Etc/UTC'
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Fantasy Schedule//Calendar link//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Fantasy Schedule',
    `X-WR-TIMEZONE:${timeZone}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ]
  if (!isUtc && events.length > 0) lines.push(...vtimezone(timeZone, events))

  const stamp = utcStamp(nowMs)
  const when = (name: 'DTSTART' | 'DTEND', n: LocalMinutes) => (isUtc ? `${name}:${basic(n)}Z` : `${name};TZID=${timeZone}:${basic(n)}`)
  for (const e of events) {
    const title = e.title?.trim()
    const notes = e.notes?.trim()
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.id}@fantasy-schedule`,
      `DTSTAMP:${stamp}`,
      when('DTSTART', e.start),
      when('DTEND', e.end),
      `SUMMARY:${escapeText(title ? `${e.groupName}: ${title}` : e.groupName)}`,
    )
    if (notes) lines.push(`DESCRIPTION:${escapeText(notes)}`)
    lines.push(`URL:${appUrl}#/g/${e.groupId}/events`, 'END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
