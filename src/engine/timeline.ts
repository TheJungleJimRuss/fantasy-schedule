import { MINUTES_PER_DAY } from './time'
import type { WeeklyRange } from './types'

/** Drag and keyboard-free helpers for the day timeline editor. Pure; no React. */
export const SNAP_MINUTES = 15
const WEEK = 7 * MINUTES_PER_DAY

/** Round to the nearest snap step (default 15 minutes). */
export function snapMinute(minute: number, step = SNAP_MINUTES): number {
  return Math.round(minute / step) * step
}

/** Pointer offset within a track of `height` pixels to minutes after midnight, clamped to 0..1440. */
export function pixelToMinute(offset: number, height: number): number {
  if (height <= 0) return 0
  return Math.min(MINUTES_PER_DAY, Math.max(0, (offset / height) * MINUTES_PER_DAY))
}

/** Minutes after midnight to a pixel offset in a track of `height` pixels. */
export function minuteToPixel(minute: number, height: number): number {
  return (minute / MINUTES_PER_DAY) * height
}

/**
 * The range sketched by dragging between two raw minutes on one day: both ends snap to 15 minutes,
 * the order is fixed, and a drag shorter than one step creates nothing (null).
 */
export function dragToRange(weekday: number, fromMinute: number, toMinute: number): WeeklyRange | null {
  const a = Math.min(MINUTES_PER_DAY, Math.max(0, snapMinute(fromMinute)))
  const b = Math.min(MINUTES_PER_DAY, Math.max(0, snapMinute(toMinute)))
  const start = Math.min(a, b)
  const end = Math.max(a, b)
  if (end - start < SNAP_MINUTES) return null
  return { weekday, startMinute: start, durationMinutes: end - start }
}

/** One piece of a weekly range as drawn on a single day. Minutes are within that day (0..1440). */
export interface DaySegment {
  range: WeeklyRange
  startMinute: number
  endMinute: number
  /** True when the range began on an earlier day (this is its tail). */
  continuesFromPrevious: boolean
  /** True when the range runs on past midnight at the end of this day. */
  continuesToNext: boolean
}

/** The pieces of `ranges` that fall on `weekday`, including tails of ranges that began the day before (Sat wraps to Sun). */
export function daySegments(ranges: WeeklyRange[], weekday: number): DaySegment[] {
  const dayStart = weekday * MINUTES_PER_DAY
  const dayEnd = dayStart + MINUTES_PER_DAY
  const out: DaySegment[] = []
  for (const range of ranges) {
    if (range.durationMinutes <= 0) continue
    const start = range.weekday * MINUTES_PER_DAY + range.startMinute
    const end = start + Math.min(range.durationMinutes, WEEK)
    for (const shift of [-WEEK, 0, WEEK]) {
      const s = Math.max(start + shift, dayStart)
      const e = Math.min(end + shift, dayEnd)
      if (e <= s) continue
      out.push({
        range,
        startMinute: s - dayStart,
        endMinute: e - dayStart,
        continuesFromPrevious: start + shift < dayStart,
        continuesToNext: end + shift > dayEnd,
      })
    }
  }
  return out.sort((x, y) => x.startMinute - y.startMinute)
}

/**
 * Replace the ranges that start on each target weekday with copies of the ranges that start on `from`.
 * Returns the full next list (not merged). The source day and duplicate targets are ignored.
 */
export function copyDay(ranges: WeeklyRange[], from: number, targets: number[]): WeeklyRange[] {
  const to = new Set(targets.filter((t) => t !== from))
  if (to.size === 0) return ranges
  const source = ranges.filter((r) => r.weekday === from)
  const kept = ranges.filter((r) => !to.has(r.weekday))
  const copies = [...to].flatMap((weekday) => source.map((r) => ({ ...r, weekday })))
  return [...kept, ...copies]
}
