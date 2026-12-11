// Time representation
// -------------------
// All data is wall-clock local time in one zone (the browser's). The engine
// represents an instant as LocalMinutes: whole minutes since 1970-01-01T00:00
// *wall clock*, computed with Date.UTC arithmetic from y/m/d/h/min. Because UTC
// has no DST, every day is exactly 1440 minutes, so a weekly 1:00-4:00 range is
// always 180 minutes and lands on the right date, even on DST transition days.
// Conversion to/from Date and "YYYY-MM-DDTHH:mm" strings happens only at the
// boundary (toLocalMinutes / fromLocalMinutes / localMinutesToDate).
// Weekdays are 0-6, 0 = Sunday. 1970-01-01 was a Thursday (4).

import type { LocalMinutes, LocalTime } from './types.ts'

export const MINUTES_PER_DAY = 1440
const ISO_LOCAL = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/

const fromParts = (y: number, mo: number, d: number, h: number, mi: number): LocalMinutes =>
  Math.round(Date.UTC(y, mo - 1, d, h, mi) / 60000)

/** Convert a local ISO string ("YYYY-MM-DDTHH:mm[:ss]"), a Date (read in its local zone), or minutes. */
export function toLocalMinutes(t: LocalTime): LocalMinutes {
  if (typeof t === 'number') return t
  if (t instanceof Date) {
    return fromParts(t.getFullYear(), t.getMonth() + 1, t.getDate(), t.getHours(), t.getMinutes())
  }
  const m = ISO_LOCAL.exec(t)
  if (!m) throw new Error(`Invalid local datetime: ${t}`)
  return fromParts(+m[1], +m[2], +m[3], +m[4], +m[5])
}

/** LocalMinutes to "YYYY-MM-DDTHH:mm". */
export function fromLocalMinutes(n: LocalMinutes): string {
  return new Date(n * 60000).toISOString().slice(0, 16)
}

/** LocalMinutes to a Date at that wall-clock time in the browser's zone. */
export function localMinutesToDate(n: LocalMinutes): Date {
  const u = new Date(n * 60000)
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes())
}

/** Day number (days since epoch) containing the instant. */
export const dayOf = (n: LocalMinutes): number => Math.floor(n / MINUTES_PER_DAY)

/** Weekday 0-6 (0 = Sunday) of a day number. */
export const weekdayOfDay = (day: number): number => (((day + 4) % 7) + 7) % 7

/** True when both instants fall on the same local calendar day. */
export const sameLocalDay = (a: LocalMinutes, b: LocalMinutes): boolean => dayOf(a) === dayOf(b)

/** Minutes from one minute-of-day to the next time it comes round: an end at or before the start wraps past midnight, equal means a full day. */
export const durationBetween = (startMinute: number, endMinute: number): number =>
  (((endMinute - startMinute) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY || MINUTES_PER_DAY

/** The minute of day (0..1439) at which a range starting at `startMinute` and lasting `duration` minutes ends. */
export const endMinuteOf = (startMinute: number, duration: number): number => (startMinute + duration) % MINUTES_PER_DAY

/** Split "YYYY-MM-DDTHH:mm[:ss]" into its "YYYY-MM-DD" date and "HH:mm" time. */
export function splitLocal(local: string): { date: string; time: string } {
  return { date: local.slice(0, 10), time: local.slice(11, 16) }
}

/** "YYYY-MM-DD" and "HH:mm" to "YYYY-MM-DDTHH:mm". */
export const joinLocal = (date: string, time: string): string => `${date}T${time}`

const fmtCache = new Map<string, Intl.DateTimeFormat>()
/** Cached Intl formatter for `timeZone`; throws RangeError for an unknown zone. */
export function zoneFormatter(timeZone: string): Intl.DateTimeFormat {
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
export function wallMs(instantMs: number, timeZone: string): number {
  const p: Record<string, number> = {}
  for (const part of zoneFormatter(timeZone).formatToParts(new Date(instantMs))) {
    if (part.type !== 'literal') p[part.type] = Number(part.value)
  }
  return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second)
}

/** Instant (epoch ms) to wall-clock LocalMinutes in `timeZone`. */
export function instantToLocal(instantMs: number, timeZone: string): LocalMinutes {
  return Math.floor(wallMs(instantMs, timeZone) / 60000)
}

/** `timeZone` if it is a valid IANA zone name, else 'UTC'. */
export function validTimeZoneOrUtc(timeZone: string | null | undefined): string {
  if (!timeZone) return 'UTC'
  try {
    zoneFormatter(timeZone)
    return timeZone
  } catch {
    return 'UTC'
  }
}
