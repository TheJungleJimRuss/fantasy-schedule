import { MINUTES_PER_DAY } from './time'
import { normalise } from './intervals'
import type { Interval, WeeklyRange } from './types'

const WEEK = 7 * MINUTES_PER_DAY

/**
 * Merge overlapping and touching weekly ranges into a tidy, sorted list (weekday, then start).
 * The week is circular: a range crossing midnight merges with ranges on the next day, and
 * Saturday night merges with Sunday morning. A merged range may be longer than one day.
 * A template covering the whole week collapses to a single full-week range.
 */
export function normalizeWeeklyRanges(ranges: WeeklyRange[]): WeeklyRange[] {
  const flat: Interval[] = []
  for (const r of ranges) {
    if (r.durationMinutes <= 0) continue
    const start = r.weekday * MINUTES_PER_DAY + r.startMinute
    // Copies one week before and after so ranges that wrap the week edge meet their neighbours.
    for (const shift of [-WEEK, 0, WEEK]) {
      flat.push({ start: start + shift, end: start + shift + Math.min(r.durationMinutes, WEEK) })
    }
  }
  const merged = normalise(flat)
  if (merged.some((i) => i.end - i.start >= WEEK)) return [{ weekday: 0, startMinute: 0, durationMinutes: WEEK }]
  return merged
    .filter((i) => i.start >= 0 && i.start < WEEK)
    .map((i) => ({
      weekday: Math.floor(i.start / MINUTES_PER_DAY),
      startMinute: i.start % MINUTES_PER_DAY,
      durationMinutes: i.end - i.start,
    }))
}
