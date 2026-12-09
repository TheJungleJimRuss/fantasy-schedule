import { blockOccurrences, normalise, toRange } from './intervals'
import { MINUTES_PER_DAY, dayOf, fromLocalMinutes, joinLocal, splitLocal, toLocalMinutes, weekdayOfDay } from './time'
import type { Block, Interval, LocalMinutes, LocalTime, RangeInput } from './types'

// Calendar helpers for views over the engine's time model: week and day starts, per-day slicing,
// concrete block occurrences. Built on the same weekly expansion that freeIntervals uses.

/** Local minutes of 00:00 on the day containing `t`. */
export function startOfDay(t: LocalTime): LocalMinutes {
  return dayOf(toLocalMinutes(t)) * MINUTES_PER_DAY
}

/** Local minutes of 00:00 on the Monday of the week containing `t`, moved by `offsetWeeks`. */
export function weekStart(t: LocalTime, offsetWeeks = 0): LocalMinutes {
  const day = dayOf(toLocalMinutes(t))
  const sinceMonday = (weekdayOfDay(day) + 6) % 7
  return (day - sinceMonday + offsetWeeks * 7) * MINUTES_PER_DAY
}

/** "YYYY-MM-DD" plus whole days. */
export function addDays(date: string, days: number): string {
  return splitLocal(fromLocalMinutes(toLocalMinutes(joinLocal(date, '00:00')) + days * MINUTES_PER_DAY)).date
}

/** Date of an "HH:mm" end time that follows a start on `date`: at or before the start means the next day. */
export function endDateFor(date: string, start: string, end: string): string {
  return end <= start ? addDays(date, 1) : date
}

/** A piece of an item on one day. `start` and `end` are minutes into the day (0..1440). */
export interface DaySlice<T extends Interval = Interval> {
  item: T
  start: number
  end: number
  /** The item began on an earlier day (this is its tail). */
  continuesFromPrevious: boolean
  /** The item runs on past midnight at the end of this day. */
  continuesToNext: boolean
}

/** The parts of `items` that fall on the day beginning at `dayStart` (local minutes), in input order. */
export function sliceByDay<T extends Interval>(items: T[], dayStart: LocalMinutes): DaySlice<T>[] {
  const dayEnd = dayStart + MINUTES_PER_DAY
  return items.flatMap((item) => {
    const s = Math.max(item.start, dayStart)
    const e = Math.min(item.end, dayEnd)
    if (e <= s) return []
    return [{ item, start: s - dayStart, end: e - dayStart, continuesFromPrevious: item.start < dayStart, continuesToNext: item.end > dayEnd }]
  })
}

/** A block with an optional caller id, carried through to its occurrences. */
export type IdentifiedBlock = Block & { id?: string }

export interface BlockOccurrence extends Interval {
  /** The id of the block this came from, when it had one. */
  id?: string
  /** The block's label, trimmed ('' when none). */
  label: string
}

/** Concrete busy occurrences of `blocks` that touch `range`: weekly blocks expand to dates, one-offs pass through. */
export function expandBlocks(blocks: IdentifiedBlock[], range: RangeInput): BlockOccurrence[] {
  return blockOccurrences(blocks, toRange(range)).map(({ start, end, block }) => ({
    id: blocks[block].id,
    label: blocks[block].label?.trim() ?? '',
    start,
    end,
  }))
}

/**
 * The `events` that `block` would overlap (touching ends do not count). Weekly blocks are expanded over
 * the span of the events. Events that ended at or before `notBefore` are ignored.
 */
export function blockEventOverlaps<E extends { start: LocalTime; end: LocalTime }>(
  block: Block,
  events: E[],
  notBefore?: LocalTime,
): E[] {
  const floor = notBefore === undefined ? -Infinity : toLocalMinutes(notBefore)
  const live = events
    .map((event) => ({ event, ...toRange(event) }))
    .filter((e) => e.end > floor)
  if (live.length === 0) return []
  const span = { start: Math.min(...live.map((e) => e.start)), end: Math.max(...live.map((e) => e.end)) }
  const busy = normalise(expandBlocks([block], span))
  return live.filter((e) => busy.some((b) => b.start < e.end && b.end > e.start)).map((e) => e.event)
}
