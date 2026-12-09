import { toLocalMinutes } from '../../engine'
import type { GroupEvent } from '../../data'
import { formatClockAt, formatDay } from '../format'

/** Error message for an Event's start/end ("YYYY-MM-DDTHH:mm"), or null when valid. `bounds` (local minutes) is the window to stay inside. */
export function validateEventTimes(start: string, end: string, bounds?: { start: number; end: number }): string | null {
  if (!start || !end) return 'Choose a start and an end.'
  const s = toLocalMinutes(start)
  const e = toLocalMinutes(end)
  if (e <= s) return 'The end must be after the start.'
  if (bounds && (s < bounds.start || e > bounds.end)) return 'The Event must fit inside the window.'
  return null
}

/** Title, or a date-and-time fallback when there is none. */
export function eventHeading(e: Pick<GroupEvent, 'title' | 'starts_at'>): string {
  const t = e.title?.trim()
  if (t) return t
  const m = toLocalMinutes(e.starts_at)
  return `${formatDay(m)}, ${formatClockAt(m)}`
}

/** "Sat, 12 Dec, 7:00 PM to 9:00 PM" (end date added when it falls on another day). */
export function eventRange(e: Pick<GroupEvent, 'starts_at' | 'ends_at'>): string {
  const s = toLocalMinutes(e.starts_at)
  const en = toLocalMinutes(e.ends_at)
  const sameDay = Math.floor(s / 1440) === Math.floor(en / 1440)
  return `${formatDay(s)}, ${formatClockAt(s)} to ${sameDay ? '' : `${formatDay(en)}, `}${formatClockAt(en)}`
}
