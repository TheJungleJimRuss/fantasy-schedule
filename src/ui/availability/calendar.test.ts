import { describe, expect, it } from 'vitest'
import type { Block } from '../../data'
import { toLocalMinutes } from '../../engine'
import { addDays, blockItems, endDateFor, sliceForDay } from './calendar'

const weekly = (weekdays: number[], start_minute: number, duration_minutes: number): Block => ({
  id: 'b', profile_id: 'p', label: 'Night shift', kind: 'weekly', starts_at: null, ends_at: null, weekdays, start_minute, duration_minutes,
})

describe('availability calendar helpers', () => {
  it('rolls an end at or before the start into the next day', () => {
    expect(endDateFor('2026-12-31', '22:00', '02:00')).toBe('2027-01-01')
    expect(endDateFor('2026-12-09', '18:00', '22:00')).toBe('2026-12-09')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('expands a midnight-crossing weekly block, including the tail from the previous week', () => {
    // Mon 2026-12-07 .. Mon 2026-12-14; block Sunday 22:00 + 4h spills into Monday 02:00.
    const from = toLocalMinutes('2026-12-07T00:00')
    const items = blockItems([weekly([0], 22 * 60, 240)], from, from + 7 * 1440)
    expect(items.map((i) => [i.start, i.end])).toEqual([
      [toLocalMinutes('2026-12-06T22:00'), toLocalMinutes('2026-12-07T02:00')], // tail of the previous Sunday
      [toLocalMinutes('2026-12-13T22:00'), toLocalMinutes('2026-12-14T02:00')],
    ])
  })
  it('slices an interval per day', () => {
    const d = toLocalMinutes('2026-12-14T00:00')
    expect(sliceForDay(d - 120, d + 60, d)).toEqual({ start: 0, end: 60, continuesFromPrevious: true, continuesToNext: false })
    expect(sliceForDay(d + 2000, d + 2100, d)).toBeNull()
  })
})
