// Scheduling engine: pure TypeScript, no React or Supabase imports.
// Public API for now: freeIntervals, groupWindows, normalizeWeeklyRanges (+ types and time helpers).
// heatmap and eventConflicts are added by later tickets. Interval helpers stay
// internal (see intervals.ts). Time model: see the comment at the top of time.ts.
import { freeFor, intersect } from './intervals'
import type { Interval, Member, Profile, RangeInput } from './types'

export type * from './types'
export { normalizeWeeklyRanges } from './normalize'
export { fromLocalMinutes, localMinutesToDate, toLocalMinutes } from './time'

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
export * from './timeline'
export { heatmap, type HeatmapBucket } from './heatmap'
export { nextWindowsPage, type WindowsPage, type WindowsPageOptions } from './paging'
export { eventConflicts, type MemberConflict } from './conflicts'
