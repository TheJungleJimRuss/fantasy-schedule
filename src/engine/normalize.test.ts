import { describe, expect, it } from 'vitest'
import { normalizeWeeklyRanges, type WeeklyRange } from './index'

const r = (weekday: number, startMinute: number, durationMinutes: number): WeeklyRange => ({
  weekday,
  startMinute,
  durationMinutes,
})
const H = 60

describe('normalizeWeeklyRanges', () => {
  it('returns an empty list for no ranges', () => {
    expect(normalizeWeeklyRanges([])).toEqual([])
  })

  it('sorts by weekday then start and leaves separate ranges alone', () => {
    expect(normalizeWeeklyRanges([r(2, 20 * H, 60), r(1, 18 * H, 60), r(1, 8 * H, 60)])).toEqual([
      r(1, 8 * H, 60),
      r(1, 18 * H, 60),
      r(2, 20 * H, 60),
    ])
  })

  it('merges overlapping ranges on one day', () => {
    expect(normalizeWeeklyRanges([r(1, 18 * H, 2 * H), r(1, 19 * H, 3 * H)])).toEqual([r(1, 18 * H, 4 * H)])
  })

  it('merges touching ranges (half-open edges)', () => {
    expect(normalizeWeeklyRanges([r(1, 9 * H, H), r(1, 10 * H, H)])).toEqual([r(1, 9 * H, 2 * H)])
  })

  it('keeps ranges with a one-minute gap apart', () => {
    expect(normalizeWeeklyRanges([r(1, 9 * H, H), r(1, 10 * H + 1, H)])).toHaveLength(2)
  })

  it('drops a range contained in another', () => {
    expect(normalizeWeeklyRanges([r(3, 9 * H, 8 * H), r(3, 10 * H, H)])).toEqual([r(3, 9 * H, 8 * H)])
  })

  it('merges a cross-midnight range with the next day range it touches', () => {
    // Fri 20:00 -> Sat 01:30, and Sat 01:00 -> 03:00
    expect(normalizeWeeklyRanges([r(5, 20 * H, 5 * H + 30), r(6, H, 2 * H)])).toEqual([r(5, 20 * H, 7 * H)])
  })

  it('merges across the Saturday to Sunday week boundary', () => {
    // Sat 23:00 -> Sun 01:00, and Sun 00:30 -> 02:00
    expect(normalizeWeeklyRanges([r(6, 23 * H, 2 * H), r(0, 30, 90)])).toEqual([r(6, 23 * H, 3 * H)])
  })

  it('merges a Sunday morning range into a Saturday night one that is listed second', () => {
    expect(normalizeWeeklyRanges([r(0, 0, H), r(6, 23 * H, H)])).toEqual([r(6, 23 * H, 2 * H)])
  })

  it('does not merge a cross-midnight range with the same day when only touching the day start', () => {
    // Mon 22:00 -> Tue 02:00 and Tue 05:00 -> 06:00 stay separate
    expect(normalizeWeeklyRanges([r(1, 22 * H, 4 * H), r(2, 5 * H, H)])).toHaveLength(2)
  })

  it('collapses a range covering the whole week to one full-week range', () => {
    expect(normalizeWeeklyRanges([r(1, 0, 7 * 24 * H)])).toEqual([r(0, 0, 7 * 24 * H)])
  })

  it('does not mutate its input', () => {
    const input = [r(1, 9 * H, H), r(1, 9 * H, 2 * H)]
    const copy = structuredClone(input)
    normalizeWeeklyRanges(input)
    expect(input).toEqual(copy)
  })

  it('ignores zero-length ranges', () => {
    expect(normalizeWeeklyRanges([r(1, 9 * H, 0)])).toEqual([])
  })
})
