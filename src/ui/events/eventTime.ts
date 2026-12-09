import { toLocalMinutes } from '../../engine'
import type { GroupEvent } from '../../data'
import { formatClock, formatDay } from '../format'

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
  return `${formatDay(m)}, ${formatClock(m)}`
}
