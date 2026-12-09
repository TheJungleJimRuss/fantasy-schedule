import { describe, expect, it } from 'vitest'
import {
  MINUTES_PER_DAY,
  addDays,
  blockEventOverlaps,
  durationBetween,
  endDateFor,
  endMinuteOf,
  expandBlocks,
  joinLocal,
  sameLocalDay,
  sliceByDay,
  splitLocal,
  startOfDay,
  toLocalMinutes as m,
  weekStart,
  type Block,
} from './index'

const night: Block = { kind: 'weekly', label: ' Night shift ', weekdays: [0], startMinute: 22 * 60, durationMinutes: 240 }

describe('week and day math', () => {
  it('weekStart is the Monday 00:00 of the containing week, moved by whole weeks', () => {
    expect(weekStart('2026-12-09T15:30')).toBe(m('2026-12-07T00:00')) // Wednesday
    expect(weekStart('2026-12-07T00:00')).toBe(m('2026-12-07T00:00')) // Monday itself
    expect(weekStart('2026-12-13T23:59')).toBe(m('2026-12-07T00:00')) // Sunday belongs to the week before the next Monday
    expect(weekStart('2026-12-09T15:30', 1)).toBe(m('2026-12-14T00:00'))
    expect(weekStart('2026-12-09T15:30', -2)).toBe(m('2026-11-23T00:00'))
  })
  it('weekStart accepts minutes and Dates as well as strings', () => {
    expect(weekStart(m('2026-12-09T15:30'), 0)).toBe(m('2026-12-07T00:00'))
    expect(weekStart(new Date(2026, 11, 9, 15, 30), 0)).toBe(m('2026-12-07T00:00'))
  })
  it('startOfDay drops the time of day', () => {
    expect(startOfDay('2026-12-09T15:30')).toBe(m('2026-12-09T00:00'))
  })
  it('addDays moves a YYYY-MM-DD date across month and year ends', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('endDateFor rolls an end at or before the start into the next day', () => {
    expect(endDateFor('2026-12-31', '22:00', '02:00')).toBe('2027-01-01')
    expect(endDateFor('2026-12-09', '18:00', '22:00')).toBe('2026-12-09')
    expect(endDateFor('2026-12-09', '18:00', '18:00')).toBe('2026-12-10')
  })
  it('sameLocalDay compares calendar days, not 24-hour spans', () => {
    expect(sameLocalDay(m('2026-12-09T00:00'), m('2026-12-09T23:59'))).toBe(true)
    expect(sameLocalDay(m('2026-12-09T23:59'), m('2026-12-10T00:00'))).toBe(false)
  })
  it('exposes MINUTES_PER_DAY', () => expect(MINUTES_PER_DAY).toBe(1440))
})

describe('duration and end minute', () => {
  it('durationBetween wraps midnight and treats equal times as 24 hours', () => {
    expect(durationBetween(18 * 60, 22 * 60)).toBe(240)
    expect(durationBetween(22 * 60, 2 * 60)).toBe(240)
    expect(durationBetween(0, 0)).toBe(1440)
    expect(durationBetween(18 * 60, 0)).toBe(360)
  })
  it('endMinuteOf is the minute of day a range ends at', () => {
    expect(endMinuteOf(22 * 60, 240)).toBe(2 * 60)
    expect(endMinuteOf(18 * 60, 240)).toBe(22 * 60)
    expect(endMinuteOf(600, 1440)).toBe(600)
  })
  it('round-trips', () => {
    for (const [s, e] of [[60, 600], [1380, 30], [0, 1200]]) expect(endMinuteOf(s, durationBetween(s, e))).toBe(e)
  })
})

describe('local strings', () => {
  it('splitLocal and joinLocal convert YYYY-MM-DDTHH:mm', () => {
    expect(splitLocal('2026-12-09T18:30')).toEqual({ date: '2026-12-09', time: '18:30' })
    expect(splitLocal('2026-12-09T18:30:00')).toEqual({ date: '2026-12-09', time: '18:30' })
    expect(joinLocal('2026-12-09', '18:30')).toBe('2026-12-09T18:30')
  })
})

describe('sliceByDay', () => {
  const d = m('2026-12-14T00:00')
  it('clips intervals to the day, in minutes into the day, and flags the cut ends', () => {
    const [s] = sliceByDay([{ start: d - 120, end: d + 60 }], d)
    expect(s).toMatchObject({ start: 0, end: 60, continuesFromPrevious: true, continuesToNext: false })
    const [t] = sliceByDay([{ start: d + 1400, end: d + 1500 }], d)
    expect(t).toMatchObject({ start: 1400, end: 1440, continuesFromPrevious: false, continuesToNext: true })
  })
  it('drops intervals outside the day and keeps the original item', () => {
    const item = { start: d + 2000, end: d + 2100, tag: 'x' }
    expect(sliceByDay([item], d)).toEqual([])
    const [hit] = sliceByDay([{ start: d + 10, end: d + 20, tag: 'y' }], d)
    expect(hit.item.tag).toBe('y')
  })
})

describe('expandBlocks', () => {
  it('expands a midnight-crossing weekly block, including the tail from the previous week', () => {
    const from = m('2026-12-07T00:00')
    const out = expandBlocks([{ ...night, id: 'b1' }], { start: from, end: from + 7 * MINUTES_PER_DAY })
    expect(out.map((i) => [i.start, i.end])).toEqual([
      [m('2026-12-06T22:00'), m('2026-12-07T02:00')],
      [m('2026-12-13T22:00'), m('2026-12-14T02:00')],
    ])
    expect(out.every((i) => i.label === 'Night shift' && i.id === 'b1')).toBe(true)
  })
  it('includes one-off blocks that touch the range and skips those that do not', () => {
    const once: Block = { kind: 'once', start: '2026-12-09T10:00', end: '2026-12-09T11:00' }
    const range = { start: '2026-12-09T10:30', end: '2026-12-10T00:00' }
    expect(expandBlocks([once], range)).toEqual([{ start: m('2026-12-09T10:00'), end: m('2026-12-09T11:00'), label: '' }])
    expect(expandBlocks([once], { start: '2026-12-09T11:00', end: '2026-12-10T00:00' })).toEqual([])
  })
})

describe('blockEventOverlaps', () => {
  const ev = (id: string, start: string, end: string) => ({ id, start, end })
  const weeklyTue: Block = { kind: 'weekly', weekdays: [2], startMinute: 19 * 60, durationMinutes: 120 }
  const tuesdayEvent = ev('e1', '2026-12-15T20:00', '2026-12-15T22:00') // a Tuesday

  it('returns the Events a weekly block lands on, expanding over the Events span', () => {
    expect(blockEventOverlaps(weeklyTue, [tuesdayEvent])).toEqual([tuesdayEvent])
    expect(blockEventOverlaps(weeklyTue, [ev('e2', '2026-12-16T20:00', '2026-12-16T22:00')])).toEqual([])
  })
  it('treats touching ends as no overlap', () => {
    expect(blockEventOverlaps(weeklyTue, [ev('e3', '2026-12-15T21:00', '2026-12-15T23:00')])).toEqual([])
  })
  it('checks one-off blocks', () => {
    const once: Block = { kind: 'once', start: '2026-12-15T21:30', end: '2026-12-15T23:00' }
    expect(blockEventOverlaps(once, [tuesdayEvent])).toEqual([tuesdayEvent])
  })
  it('ignores Events that already ended before `notBefore`', () => {
    const past = ev('p', '2026-12-01T20:00', '2026-12-01T22:00') // a Tuesday
    const now = m('2026-12-09T12:00')
    expect(blockEventOverlaps(weeklyTue, [past, tuesdayEvent], now)).toEqual([tuesdayEvent])
    expect(blockEventOverlaps(weeklyTue, [past], now)).toEqual([])
    expect(blockEventOverlaps(weeklyTue, [past])).toEqual([past])
  })
  it('returns nothing without Events', () => expect(blockEventOverlaps(weeklyTue, [])).toEqual([]))
})
