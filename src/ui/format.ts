import { MINUTES_PER_DAY, localMinutesToDate, sameLocalDay, toLocalMinutes, type LocalTime } from '../engine'

/** Display order for a week: Monday first. Values are weekday numbers (0 = Sunday). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]
export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Minutes after midnight to the "HH:mm" value of an <input type="time">. */
export function minuteToTimeInput(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** "HH:mm" to minutes after midnight, or null when empty or invalid. */
export function timeInputToMinute(s: string): number | null {
  const m = /^(\d{2}):(\d{2})/.exec(s)
  if (!m) return null
  const h = +m[1]
  const min = +m[2]
  return h > 23 || min > 59 ? null : h * 60 + min
}

/** The clock time of a minute count (minutes after midnight, or engine local minutes) in the browser's locale, e.g. "6:47 PM". */
export function formatClock(minutes: number): string {
  return new Date(2000, 0, 1, 0, minutes % MINUTES_PER_DAY).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

/** An hour of the day (0-23) as "7 PM". */
export const hourLabel = (hour: number): string => new Date(2000, 0, 1, hour).toLocaleTimeString([], { hour: 'numeric' })

/** Minutes into a day as a CSS percentage of the day's height. */
export const pct = (minute: number): string => `${(minute / MINUTES_PER_DAY) * 100}%`

/** A length as "45 min", "2 h", "1 h 30 min" or "3 days 2 h". */
export function formatDuration(minutes: number): string {
  const d = Math.floor(minutes / MINUTES_PER_DAY)
  const h = Math.floor((minutes % MINUTES_PER_DAY) / 60)
  const m = minutes % 60
  const parts = [d && `${d} ${d === 1 ? 'day' : 'days'}`, h && `${h} h`, m && `${m} min`].filter(Boolean)
  return parts.length ? parts.join(' ') : '0 min'
}

/** Local minutes (engine time) as "Sat, 12 Dec". */
export function formatDay(localMinutes: number): string {
  return localMinutesToDate(localMinutes).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "Sat, 12 Dec, 7:00 PM to 9:00 PM" (the end's date is added when it falls on another day). */
export function formatSpan(start: LocalTime, end: LocalTime): string {
  const s = toLocalMinutes(start)
  const e = toLocalMinutes(end)
  return `${formatDay(s)}, ${formatClock(s)} to ${sameLocalDay(s, e) ? '' : `${formatDay(e)}, `}${formatClock(e)}`
}

const dayOf = (localMinutes: number): number => Math.floor(localMinutes / MINUTES_PER_DAY)

/** Local minutes as a day heading, e.g. "Wed, Dec 9". */
export function formatDayHeading(localMinutes: number): string {
  return localMinutesToDate(localMinutes).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
}

/**
 * A window's time text: "9:30 PM → 2:15 PM next day" (ends the following day), "9:30 PM → 7:00 PM Mon" (2 to 6 days later),
 * or "9:30 PM → 7:00 PM Mon, Dec 16" (7+ days later). Same-day windows have no suffix. An end at exactly midnight counts as the previous day.
 */
export function formatWindowRange(start: number, end: number): string {
  const diff = dayOf(end - 1) - dayOf(start)
  const base = `${formatClock(start)} → ${formatClock(end)}`
  if (diff <= 0) return base
  if (diff === 1) return `${base} next day`
  const endDay = end - 1
  if (diff < 7) return `${base} ${localMinutesToDate(endDay).toLocaleDateString([], { weekday: 'short' })}`
  return `${base} ${formatDayHeading(endDay)}`
}

/** Groups windows (sorted by start) under the day each starts on. */
export function groupWindowsByDay<T extends { start: number }>(windows: T[]): { day: number; windows: T[] }[] {
  const groups: { day: number; windows: T[] }[] = []
  for (const w of windows) {
    const day = dayOf(w.start)
    const last = groups[groups.length - 1]
    if (last && last.day === day) last.windows.push(w)
    else groups.push({ day, windows: [w] })
  }
  return groups
}

/** Events whose end is after `now`, soonest start first (ties keep input order), at most `limit`. Times are local wall-clock. */
export function nextEvents<T extends { starts_at: LocalTime; ends_at: LocalTime }>(events: readonly T[], now: LocalTime, limit: number): T[] {
  const n = toLocalMinutes(now)
  return events
    .filter((e) => toLocalMinutes(e.ends_at) > n)
    .sort((a, b) => toLocalMinutes(a.starts_at) - toLocalMinutes(b.starts_at))
    .slice(0, limit)
}

/** "just now", "5 minutes ago", "3 hours ago", "2 days ago" for a past instant (ms since epoch). */
export function formatAgo(thenMs: number, nowMs: number): string {
  const minutes = Math.floor((nowMs - thenMs) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  const days = Math.floor(hours / 24)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}
