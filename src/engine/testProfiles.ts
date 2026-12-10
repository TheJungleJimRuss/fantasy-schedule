// Test-only helper (not exported from index): lets tests state free time as weekly ranges, the way
// people used to, by turning everything outside those ranges into weekly blocks.
import { normalise, subtract } from './intervals'
import { MINUTES_PER_DAY } from './time'
import type { Profile, WeeklyBlock } from './types'

const WEEK = 7 * MINUTES_PER_DAY

/** Weekday is 0-6 with 0 = Sunday. Ranges may cross midnight. */
export interface FreeRange {
  weekday: number
  startMinute: number
  durationMinutes: number
}

/** Weekly blocks covering the whole week except `ranges`. */
export function blocksOutside(ranges: FreeRange[]): WeeklyBlock[] {
  const free = ranges.flatMap((r) => {
    if (r.durationMinutes <= 0) return []
    const start = r.weekday * MINUTES_PER_DAY + r.startMinute
    const end = start + Math.min(r.durationMinutes, WEEK)
    return end <= WEEK ? [{ start, end }] : [{ start, end: WEEK }, { start: 0, end: end - WEEK }]
  })
  return subtract([{ start: 0, end: WEEK }], normalise(free)).map((g) => ({
    kind: 'weekly',
    weekdays: [Math.floor(g.start / MINUTES_PER_DAY)],
    startMinute: g.start % MINUTES_PER_DAY,
    durationMinutes: g.end - g.start,
  }))
}

export type TestProfile = Partial<Profile> & { freeWeekly?: FreeRange[] }

/** A Profile; with `freeWeekly`, free only in those weekly ranges (plus add-ons). */
export function profile({ freeWeekly, ...p }: TestProfile = {}): Profile {
  return {
    dateAddons: [],
    events: [],
    ...p,
    blocks: [...(freeWeekly ? blocksOutside(freeWeekly) : []), ...(p.blocks ?? [])],
  }
}
