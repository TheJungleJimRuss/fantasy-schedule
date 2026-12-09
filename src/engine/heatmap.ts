import { freeFor, toRange } from './intervals'
import type { Interval, LocalMinutes, Member, RangeInput } from './types'

export interface HeatmapBucket {
  start: LocalMinutes
  end: LocalMinutes
  freeCount: number
  freeIds: string[]
  busyIds: string[]
}

/**
 * Buckets of `bucketMinutes` starting at the range start (the last one is clipped to the range end).
 * A member is free in a bucket only if free for the whole bucket. Id lists keep `members` order.
 */
export function heatmap(members: Member[], range: RangeInput, bucketMinutes: number): HeatmapBucket[] {
  if (!(bucketMinutes > 0)) throw new Error('bucketMinutes must be positive')
  const { start, end } = toRange(range)
  const free: Interval[][] = members.map((mem) => freeFor(mem, range))
  const cursor = members.map(() => 0)
  const out: HeatmapBucket[] = []
  for (let s = start; s < end; s += bucketMinutes) {
    const e = Math.min(s + bucketMinutes, end)
    const freeIds: string[] = []
    const busyIds: string[] = []
    members.forEach((mem, i) => {
      const list = free[i]
      while (cursor[i] < list.length && list[cursor[i]].end < e) cursor[i]++
      const iv = list[cursor[i]]
      if (iv && iv.start <= s && iv.end >= e) freeIds.push(mem.id)
      else busyIds.push(mem.id)
    })
    out.push({ start: s, end: e, freeCount: freeIds.length, freeIds, busyIds })
  }
  return out
}
