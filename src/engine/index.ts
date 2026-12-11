// Scheduling engine: pure TypeScript, no React or Supabase imports.
// Public API: freeIntervals, groupWindows, heatmap, eventConflicts, nextWindowsPage, the calendar
// helpers (week and day math, expandBlocks, blockEventOverlaps) and the time helpers. Interval helpers stay internal (see intervals.ts). Time model: see the top of time.ts.
import { freeFor, intersect } from './intervals'
import type { Interval, Member, Profile, RangeInput } from './types'

export type * from './types'
export {
  MINUTES_PER_DAY,
  instantToLocal,
  validTimeZoneOrUtc,
  durationBetween,
  endMinuteOf,
  fromLocalMinutes,
  joinLocal,
  localMinutesToDate,
  sameLocalDay,
  splitLocal,
  toLocalMinutes,
} from './time'
export {
  addDays,
  blockEventOverlaps,
  endDateFor,
  expandBlocks,
  sliceByDay,
  startOfDay,
  weekStart,
  type BlockOccurrence,
  type DaySlice,
  type IdentifiedBlock,
} from './calendar'

/** One person's free intervals within `range`: sorted, merged, half-open, in local minutes. */
export function freeIntervals(profile: Profile, range: RangeInput): Interval[] {
  return freeFor(profile, range)
}

/** Intervals within `range` when every member is free, at least `minLength` minutes long, sorted by start. */
export function groupWindows(members: Member[], range: RangeInput, minLength: number): Interval[] {
  if (members.length === 0) return []
  const [first, ...rest] = members.map((m) => freeFor(m, range))
  return rest.reduce(intersect, first).filter((w) => w.end - w.start >= minLength)
}
export { heatmap, type HeatmapBucket } from './heatmap'
export { CHUNK_DAYS, HORIZON_DAYS, MAX_EMPTY_CHUNKS, nextWindowsPage, type WindowsPage, type WindowsPageOptions } from './paging'
export { eventConflicts, type MemberConflict } from './conflicts'
export { CalendarParseError, parseCalendar, type CalendarEntry, type ParseCalendarOptions } from './ical'
export { renderCalendar, type RenderCalendarOptions, type RenderEvent } from './icalRender'
export { normalizeCalendarAddress } from './calendarAddress'
