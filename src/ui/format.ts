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

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} min`
  return m === 0 ? `${h} h` : `${h} h ${m} min`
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
