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

/**
 * Start times on the day that contains `day`, inside `bounds` (a start must leave room before the bounds end). `current` is always included.
 * `dayFrom` moves where that day begins: 12 * 60 lists noon to the next noon, so a night's start can run past midnight.
 */
export function startChoices(day: number, current: number, bounds?: Bounds, dayFrom = 0): number[] {
  const lo = dayStartOf(day - dayFrom) + dayFrom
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

/**
 * Moves a range to a new start, leaving the end's clock time alone. A single-day range ends the first time that clock time
 * comes round after the start (unless that passes the bounds); with `laterDay` the end keeps its date too.
 */
export function moveStart(range: Bounds, newStart: number, laterDay = false, bounds?: Bounds): Bounds {
  const wait = (((range.end - newStart) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  const end = newStart + wait
  return { start: newStart, end: laterDay || (bounds && end > bounds.end) ? range.end : end }
}

export const isPm = (v: number): boolean => v - dayStartOf(v) >= MINUTES_PER_DAY / 2

/** The choices in the morning or the afternoon, in their original order. */
export const halfOf = (choices: number[], pm: boolean): number[] => choices.filter((v) => isPm(v) === pm)

/** The next whole hour after `now`, as a one-hour range: a starting point for a new range. */
export function nextHourRange(now: number): Bounds {
  const start = Math.floor(now / 60) * 60 + 60
  return { start, end: start + 60 }
}

/**
 * Reads a typed time of day: "7:23 pm", "7:23p", "19:23", "1923", "723p", "7p", "noon", "midnight".
 * Returns the minute of day (0..1439), or null when it isn't a time. A bare hour from 1 to 12 with no am/pm
 * could be either half of the day: `pick` chooses between the two minutes (morning first).
 */
export function parseTimeOfDay(text: string, pick: (candidates: [number, number]) => number = (c) => c[0]): number | null {
  const t = text.toLowerCase().replace(/[\s.]/g, '')
  if (t === 'noon') return 12 * 60
  if (t === 'midnight') return 0
  const m = /^(\d{1,2})(?::?(\d{2}))?(a|am|p|pm)?$/.exec(t)
  if (!m) return null
  const h = +m[1]
  const min = m[2] ? +m[2] : 0
  if (min > 59) return null
  if (m[3]) {
    if (h < 1 || h > 12) return null
    return ((h % 12) + (m[3].startsWith('p') ? 12 : 0)) * 60 + min
  }
  if (h > 23) return null
  if (h === 0 || h > 12 || m[1].startsWith('0')) return h * 60 + min
  return pick([(h % 12) * 60 + min, ((h % 12) + 12) * 60 + min])
}

/** For a bare hour typed as a start: the half of the day nearest the current start (minute of day). */
export const nearest =
  (current: number) =>
  ([a, b]: [number, number]): number => {
    const dist = (x: number) => Math.min(Math.abs(x - current), MINUTES_PER_DAY - Math.abs(x - current))
    return dist(b) < dist(a) ? b : a
  }

/** For a bare hour typed as an end: whichever comes first after the start (minute of day). */
export const firstAfter =
  (start: number) =>
  ([a, b]: [number, number]): number => {
    const wait = (x: number) => ((x - start + MINUTES_PER_DAY - 1) % MINUTES_PER_DAY) + 1
    return wait(b) < wait(a) ? b : a
  }

/** Folds a time label or typed text for prefix matching: "7:15 PM" and "715p" both start "715p". */
export const foldTime = (s: string): string => s.toLowerCase().replace(/[\s.: ]/g, '').replace(/m$/, '')
