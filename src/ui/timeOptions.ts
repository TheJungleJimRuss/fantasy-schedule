import { MINUTES_PER_DAY } from '../engine'

// Choices for the start and end time lists of TimeRangeFields. All values are engine local minutes.
// Lists step in 15 minutes; a value off that grid (an existing time, a window's edge) is added so it stays selectable.

export const TIME_STEP = 15

export interface Bounds {
  start: number
  end: number
}

const dayStartOf = (m: number): number => Math.floor(m / MINUTES_PER_DAY) * MINUTES_PER_DAY
const sorted = (set: Set<number>): number[] => [...set].sort((a, b) => a - b)

/** Start times on the day that contains `day`, inside `bounds` (a start must leave room before the bounds end). `current` is always included. */
export function startChoices(day: number, current: number, bounds?: Bounds): number[] {
  const lo = dayStartOf(day)
  const fits = (v: number) => v >= lo && v < lo + MINUTES_PER_DAY && (!bounds || (v >= bounds.start && v < bounds.end))
  const out = new Set<number>([current])
  for (let v = lo; v < lo + MINUTES_PER_DAY; v += TIME_STEP) if (fits(v)) out.add(v)
  if (bounds && fits(bounds.start)) out.add(bounds.start)
  return sorted(out)
}

/**
 * End times after `start`, from just after `after` up to and including `upTo`, and no later than the bounds end. `current` is always included.
 * The default range is the 24 hours after the start.
 */
export function endChoices(start: number, current: number, bounds?: Bounds, after = start, upTo = start + MINUTES_PER_DAY): number[] {
  const lo = Math.max(start, after)
  const hi = bounds ? Math.min(upTo, bounds.end) : upTo
  const out = new Set<number>([current])
  for (let v = Math.floor(lo / TIME_STEP) * TIME_STEP + TIME_STEP; v <= hi; v += TIME_STEP) out.add(v)
  if (bounds && bounds.end > lo && bounds.end <= upTo) out.add(bounds.end)
  return sorted(out)
}

/** End times on the day that contains `day` (for a range that ends on a later day than it starts). */
export const endChoicesOnDay = (start: number, current: number, day: number, bounds?: Bounds): number[] =>
  endChoices(start, current, bounds, dayStartOf(day) - 1, dayStartOf(day) + MINUTES_PER_DAY - 1)

/** True when an end lands on a later calendar day than the start (an end at exactly midnight counts as the start's day). */
export const endsLaterDay = (start: number, end: number): boolean => dayStartOf(end - 1) > dayStartOf(start)

/** Moves a range to a new start, keeping its length where the bounds allow. */
export function moveStart(range: Bounds, newStart: number, bounds?: Bounds): Bounds {
  const length = Math.max(range.end - range.start, TIME_STEP)
  let end = newStart + length
  if (bounds && end > bounds.end) end = Math.max(bounds.end, newStart + 1)
  return { start: newStart, end }
}

/** The next whole hour after `now`, as a one-hour range: a starting point for a new range. */
export function nextHourRange(now: number): Bounds {
  const start = Math.floor(now / 60) * 60 + 60
  return { start, end: start + 60 }
}
