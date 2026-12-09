import { localMinutesToDate } from '../engine'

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

/** Minutes after midnight (any size) as a clock time in the browser's locale, e.g. "6:47 PM". */
export function formatClock(minutes: number): string {
  return new Date(2000, 0, 1, 0, minutes % 1440).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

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

/** Local minutes (engine time) as a clock time. */
export function formatClockAt(localMinutes: number): string {
  return localMinutesToDate(localMinutes).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}
