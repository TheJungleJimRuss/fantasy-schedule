// Reading phone-calendar feeds: turns iCalendar text into the busy entries a Linked calendar
// contributes, as wall-clock LocalMinutes in the person's zone (see time.ts).
// Pure and runtime-neutral (Node, browser, Deno via `npm:ical.js`): only ical.js and Intl are used.
// Recurrence expansion and VTIMEZONE handling are ical.js's; time zone conversion uses Intl only.

import ICAL from 'ical.js'
import type { LocalMinutes } from './types.ts'

export interface CalendarEntry {
  /** Feed UID, plus `#<recurrence id as UTC ISO>` for an occurrence of a recurring entry. Stable across parses. */
  uid: string
  title: string
  start: LocalMinutes
  end: LocalMinutes
}

export interface ParseCalendarOptions {
  /** IANA zone of the person; entries come back as wall-clock minutes in it. */
  timeZone: string
  /** Window start, wall-clock minutes in `timeZone`. */
  from: LocalMinutes
  /** Window end (exclusive), wall-clock minutes in `timeZone`. */
  to: LocalMinutes
}

/** Thrown when the text is not an iCalendar feed. */
export class CalendarParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CalendarParseError'
  }
}

/** Safety cap on occurrences examined per recurring entry. */
const MAX_OCCURRENCES = 5000
/** Slack past the window end when iterating, so occurrences moved earlier by an override are still seen. */
const SLACK_MINUTES = 3 * 1440

const fmtCache = new Map<string, Intl.DateTimeFormat>()
function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = fmtCache.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    fmtCache.set(timeZone, f)
  }
  return f
}

/** Wall-clock milliseconds (as if UTC) that `instantMs` shows in `timeZone`. */
function wallMs(instantMs: number, timeZone: string): number {
  const p: Record<string, number> = {}
  for (const part of formatter(timeZone).formatToParts(new Date(instantMs))) {
    if (part.type !== 'literal') p[part.type] = Number(part.value)
  }
  return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second)
}

/** Instant (epoch ms) to wall-clock LocalMinutes in `timeZone`. */
export function instantToLocal(instantMs: number, timeZone: string): LocalMinutes {
  return Math.floor(wallMs(instantMs, timeZone) / 60000)
}

/** UTC offset in seconds of `timeZone` at the given wall-clock time (as UTC ms). */
function offsetForWall(wallAsUtcMs: number, timeZone: string): number {
  const o1 = wallMs(wallAsUtcMs, timeZone) - wallAsUtcMs
  const guess = wallAsUtcMs - o1
  return (wallMs(guess, timeZone) - guess) / 1000
}

function timeToLocal(t: ICAL.Time, timeZone: string): LocalMinutes {
  if (t.zone && t.zone.tzid === 'floating') {
    return Math.floor(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second) / 60000)
  }
  return instantToLocal(t.toUnixTime() * 1000, timeZone)
}

function isAllDay(t: ICAL.Time): boolean {
  return t.isDate
}

function tzidsUsed(vevents: ICAL.Component[]): Set<string> {
  const ids = new Set<string>()
  for (const ve of vevents) {
    for (const name of ['dtstart', 'dtend', 'recurrence-id', 'exdate', 'rdate']) {
      for (const prop of ve.getAllProperties(name)) {
        const tzid = prop.getParameter('tzid')
        if (typeof tzid === 'string') ids.add(tzid)
      }
    }
  }
  return ids
}

/** A zone known only by IANA name: offsets come from Intl. */
function intlZone(tzid: string): ICAL.Timezone | null {
  try {
    formatter(tzid)
  } catch {
    return null
  }
  const zone = new ICAL.Timezone({ tzid })
  zone.utcOffset = (tt: ICAL.Time) =>
    offsetForWall(Date.UTC(tt.year, tt.month - 1, tt.day, tt.hour, tt.minute, tt.second), tzid)
  return zone
}

function prop(c: ICAL.Component, name: string): string | null {
  const v = c.getFirstPropertyValue(name)
  return v == null ? null : String(v)
}

function skipped(c: ICAL.Component): boolean {
  return prop(c, 'status')?.toUpperCase() === 'CANCELLED' || prop(c, 'transp')?.toUpperCase() === 'TRANSPARENT'
}

function isoUtc(t: ICAL.Time, timeZone: string): string {
  const ms = t.zone && t.zone.tzid === 'floating'
    ? Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second) - offsetForWall(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second), timeZone) * 1000
    : t.toUnixTime() * 1000
  return new Date(ms).toISOString().slice(0, 19) + 'Z'
}

/** Busy entries of an iCalendar feed within [from, to), in the person's zone. Throws CalendarParseError for non-calendar input. */
export function parseCalendar(text: string, opts: ParseCalendarOptions): { entries: CalendarEntry[] } {
  const { timeZone, from, to } = opts
  formatter(timeZone) // fail early on a bad zone name

  let root: ICAL.Component
  try {
    const parsed = ICAL.parse(text)
    root = new ICAL.Component(parsed)
  } catch (e) {
    throw new CalendarParseError(`Not an iCalendar feed: ${(e as Error).message}`)
  }
  if (root.name !== 'vcalendar') throw new CalendarParseError('Not an iCalendar feed: no VCALENDAR')

  const registered: string[] = []
  try {
    const vevents = root.getAllSubcomponents('vevent')
    for (const vt of root.getAllSubcomponents('vtimezone')) {
      const zone = new ICAL.Timezone(vt)
      ICAL.TimezoneService.register(zone)
      registered.push(zone.tzid)
    }
    for (const tzid of tzidsUsed(vevents)) {
      if (ICAL.TimezoneService.has(tzid)) continue
      const zone = intlZone(tzid)
      if (zone) {
        ICAL.TimezoneService.register(zone)
        registered.push(tzid)
      }
    }
    return { entries: collect(vevents, timeZone, from, to) }
  } finally {
    for (const tzid of registered) ICAL.TimezoneService.remove(tzid)
  }
}

function collect(vevents: ICAL.Component[], timeZone: string, from: LocalMinutes, to: LocalMinutes): CalendarEntry[] {
  // Group by UID: the master (no RECURRENCE-ID) plus its overrides.
  const groups = new Map<string, { master?: ICAL.Component; overrides: ICAL.Component[] }>()
  for (const ve of vevents) {
    const uid = prop(ve, 'uid')
    if (!uid || !ve.hasProperty('dtstart')) continue
    const g = groups.get(uid) ?? { overrides: [] }
    if (ve.hasProperty('recurrence-id')) g.overrides.push(ve)
    else g.master ??= ve
    groups.set(uid, g)
  }

  const out: CalendarEntry[] = []
  const emit = (uid: string, c: ICAL.Component, start: ICAL.Time, end: ICAL.Time) => {
    if (isAllDay(start) || skipped(c)) return
    const s = Math.max(timeToLocal(start, timeZone), from)
    const e = Math.min(timeToLocal(end, timeZone), to)
    if (e <= s) return
    out.push({ uid, title: prop(c, 'summary') ?? '', start: s, end: e })
  }

  for (const [uid, { master, overrides }] of groups) {
    if (!master) {
      // Overrides whose master is absent from the feed stand alone.
      for (const o of overrides) {
        const ev = new ICAL.Event(o)
        emit(`${uid}#${isoUtc(o.getFirstPropertyValue('recurrence-id') as ICAL.Time, timeZone)}`, o, ev.startDate, ev.endDate)
      }
      continue
    }
    const event = new ICAL.Event(master, { exceptions: overrides })
    if (!event.isRecurring()) {
      emit(uid, master, event.startDate, event.endDate)
      continue
    }
    const it = event.iterator()
    // ical.js leaves DTSTART out of an RDATE-only recurrence; RFC 5545 makes it the first instance (unless EXDATEd).
    const first = event.startDate
    const excluded = master.getAllProperties('exdate').some((p) => p.getValues().some((v) => (v as ICAL.Time).compare(first) === 0))
    const pending: ICAL.Time[] = master.hasProperty('rrule') || excluded ? [] : [first]
    for (let n = 0; n < MAX_OCCURRENCES; n++) {
      const occ = pending.shift() ?? it.next()
      if (!occ) break
      // Stop once the original slot starts well past the window (overrides may only move an occurrence a little).
      if (!isAllDay(occ) && timeToLocal(occ, timeZone) > to + SLACK_MINUTES) break
      const d = event.getOccurrenceDetails(occ)
      if (isAllDay(d.startDate)) continue
      emit(`${uid}#${isoUtc(d.recurrenceId, timeZone)}`, d.item.component, d.startDate, d.endDate)
    }
  }
  return out.sort((a, b) => a.start - b.start || a.uid.localeCompare(b.uid))
}
