import { describe, expect, it } from 'vitest'
import {
  freeIntervals,
  fromLocalMinutes,
  groupWindows,
  toLocalMinutes,
  type Member,
} from './index'
import { profile as prof, type TestProfile } from './testProfiles'

const m = toLocalMinutes
const iv = (a: string, b: string) => ({ start: m(a), end: m(b) })
const H = 60
// 2026-06-01 is a Monday (weekday 1); 2026-06-07 is a Sunday (0).
const week = iv('2026-06-01T00:00', '2026-06-08T00:00')

describe('time conversion', () => {
  it('round-trips ISO local strings and Dates', () => {
    expect(fromLocalMinutes(m('2026-06-01T18:47'))).toBe('2026-06-01T18:47')
    expect(m(new Date(2026, 5, 1, 18, 47))).toBe(m('2026-06-01T18:47'))
    expect(m('2026-06-01T00:00') - m('2026-05-31T23:59')).toBe(1)
  })
})

describe('freeIntervals', () => {
  it('expands a weekly range to its weekday, clipped to the range', () => {
    const p = prof({ freeWeekly: [{ weekday: 1, startMinute: 18 * H, durationMinutes: 4 * H }] })
    expect(freeIntervals(p, week)).toEqual([iv('2026-06-01T18:00', '2026-06-01T22:00')])
    expect(freeIntervals(p, iv('2026-06-01T20:00', '2026-06-01T21:00'))).toEqual([
      iv('2026-06-01T20:00', '2026-06-01T21:00'),
    ])
  })

  it('repeats weekly across several weeks', () => {
    const p = prof({ freeWeekly: [{ weekday: 1, startMinute: 9 * H, durationMinutes: H }] })
    const r = freeIntervals(p, iv('2026-06-01T00:00', '2026-06-16T00:00'))
    expect(r).toEqual([
      iv('2026-06-01T09:00', '2026-06-01T10:00'),
      iv('2026-06-08T09:00', '2026-06-08T10:00'),
      iv('2026-06-15T09:00', '2026-06-15T10:00'),
    ])
  })

  it('carries a weekly range across midnight into the next day', () => {
    // Friday 20:00 for 5.5h -> Saturday 01:30
    const p = prof({ freeWeekly: [{ weekday: 5, startMinute: 20 * H, durationMinutes: 330 }] })
    expect(freeIntervals(p, week)).toEqual([iv('2026-06-05T20:00', '2026-06-06T01:30')])
  })

  it('carries a Sunday range over the week boundary into Monday', () => {
    const p = prof({ freeWeekly: [{ weekday: 0, startMinute: 23 * H, durationMinutes: 2 * H }] })
    expect(freeIntervals(p, iv('2026-06-08T00:00', '2026-06-09T00:00'))).toEqual([
      iv('2026-06-08T00:00', '2026-06-08T01:00'),
    ])
  })

  it('includes the tail of a range that started before the query range', () => {
    const p = prof({ freeWeekly: [{ weekday: 5, startMinute: 20 * H, durationMinutes: 330 }] })
    expect(freeIntervals(p, iv('2026-06-06T00:00', '2026-06-06T12:00'))).toEqual([
      iv('2026-06-06T00:00', '2026-06-06T01:30'),
    ])
  })

  it('merges touching ranges and overlapping ranges', () => {
    const p = prof({
      freeWeekly: [
        { weekday: 1, startMinute: 9 * H, durationMinutes: H },
        { weekday: 1, startMinute: 10 * H, durationMinutes: H },
        { weekday: 1, startMinute: 10 * H + 30, durationMinutes: 2 * H },
      ],
    })
    expect(freeIntervals(p, week)).toEqual([iv('2026-06-01T09:00', '2026-06-01T12:30')])
  })

  it('keeps half-open edges: a gap of zero minutes merges, one minute does not', () => {
    const p = prof({
      freeWeekly: [
        { weekday: 1, startMinute: 9 * H, durationMinutes: H },
        { weekday: 1, startMinute: 10 * H + 1, durationMinutes: H },
      ],
    })
    expect(freeIntervals(p, week)).toHaveLength(2)
  })

  it('adds date add-ons, including ones overlapping free time and crossing midnight', () => {
    const p = prof({
      freeWeekly: [{ weekday: 1, startMinute: 18 * H, durationMinutes: 2 * H }],
      dateAddons: [
        { start: '2026-06-01T19:00', end: '2026-06-01T23:00' },
        { start: '2026-06-03T22:00', end: '2026-06-04T01:00' },
      ],
    })
    expect(freeIntervals(p, week)).toEqual([
      iv('2026-06-01T18:00', '2026-06-01T23:00'),
      iv('2026-06-03T22:00', '2026-06-04T01:00'),
    ])
  })

  it('subtracts one-off blocks, including multi-day blocks', () => {
    const p = prof({
      freeWeekly: [1, 2, 3, 4].map((weekday) => ({ weekday, startMinute: 9 * H, durationMinutes: 8 * H })),
      blocks: [{ kind: 'once', label: 'Trip', start: '2026-06-02T12:00', end: '2026-06-04T10:00' }],
    })
    expect(freeIntervals(p, week)).toEqual([
      iv('2026-06-01T09:00', '2026-06-01T17:00'),
      iv('2026-06-02T09:00', '2026-06-02T12:00'),
      iv('2026-06-04T10:00', '2026-06-04T17:00'),
    ])
  })

  it('subtracts a weekly block on several weekdays', () => {
    const p = prof({
      freeWeekly: [1, 2, 3].map((weekday) => ({ weekday, startMinute: 18 * H, durationMinutes: 6 * H })),
      blocks: [{ kind: 'weekly', label: 'Bowling', weekdays: [1, 3], startMinute: 19 * H, durationMinutes: 150 }],
    })
    expect(freeIntervals(p, week)).toEqual([
      iv('2026-06-01T18:00', '2026-06-01T19:00'),
      iv('2026-06-01T21:30', '2026-06-02T00:00'),
      iv('2026-06-02T18:00', '2026-06-03T00:00'),
      iv('2026-06-03T18:00', '2026-06-03T19:00'),
      iv('2026-06-03T21:30', '2026-06-04T00:00'),
    ])
  })

  it('applies a weekly block that crosses midnight across the weekday boundary', () => {
    const p = prof({
      freeWeekly: [{ weekday: 6, startMinute: 0, durationMinutes: 24 * H }],
      blocks: [{ kind: 'weekly', label: 'Night shift', weekdays: [5], startMinute: 22 * H, durationMinutes: 4 * H }],
    })
    // Friday 22:00 -> Saturday 02:00 removes the start of Saturday
    expect(freeIntervals(p, week)).toEqual([iv('2026-06-06T02:00', '2026-06-07T00:00')])
  })

  it('lets add-ons win over blocks', () => {
    const p = prof({
      dateAddons: [{ start: '2026-06-02T11:00', end: '2026-06-02T12:00' }],
      blocks: [{ kind: 'once', label: 'Work', start: '2026-06-02T09:00', end: '2026-06-02T17:00' }],
    })
    expect(freeIntervals(p, week)).toEqual([
      iv('2026-06-01T00:00', '2026-06-02T09:00'),
      iv('2026-06-02T11:00', '2026-06-02T12:00'),
      iv('2026-06-02T17:00', '2026-06-08T00:00'),
    ])
  })

  it('lets booked Events win over add-ons', () => {
    const p = prof({
      freeWeekly: [],
      dateAddons: [{ start: '2026-06-02T18:00', end: '2026-06-02T22:00' }],
      events: [{ id: 'e1', start: '2026-06-02T19:00', end: '2026-06-02T20:00' }],
    })
    expect(freeIntervals(p, week)).toEqual([
      iv('2026-06-02T18:00', '2026-06-02T19:00'),
      iv('2026-06-02T20:00', '2026-06-02T22:00'),
    ])
  })

  it('subtracts busy Events', () => {
    const p = prof({
      freeWeekly: [{ weekday: 1, startMinute: 18 * H, durationMinutes: 4 * H }],
      events: [{ id: 'e1', start: '2026-06-01T19:00', end: '2026-06-01T20:00' }],
    })
    expect(freeIntervals(p, week)).toEqual([
      iv('2026-06-01T18:00', '2026-06-01T19:00'),
      iv('2026-06-01T20:00', '2026-06-01T22:00'),
    ])
  })

  it('is free the whole time when there are no blocks', () => {
    expect(freeIntervals(prof(), week)).toEqual([week])
  })

  it('is never free when blocked the whole time', () => {
    expect(freeIntervals(prof({ freeWeekly: [] }), week)).toEqual([])
  })

  it('subtracts a block from otherwise free time', () => {
    const p = prof({ blocks: [{ kind: 'weekly', label: 'Sleep', weekdays: [0, 1, 2, 3, 4, 5, 6], startMinute: 23 * H, durationMinutes: 8 * H }] })
    expect(freeIntervals(p, iv('2026-06-01T00:00', '2026-06-02T00:00'))).toEqual([iv('2026-06-01T07:00', '2026-06-01T23:00')])
  })

  it('ignores zero-length and inverted inputs', () => {
    const p = prof({
      freeWeekly: [{ weekday: 1, startMinute: 9 * H, durationMinutes: 0 }],
      dateAddons: [{ start: '2026-06-02T10:00', end: '2026-06-02T09:00' }],
    })
    expect(freeIntervals(p, week)).toEqual([])
  })
})

describe('DST days', () => {
  // The model is wall-clock, so these days are exactly like any other.
  const range = (a: string, b: string) => iv(a, b)
  const weekly = (weekday: number) =>
    prof({ freeWeekly: [{ weekday, startMinute: 1 * H, durationMinutes: 3 * H }] })

  it('Europe spring forward 2026-03-29 (Sunday): 1:00-4:00 stays 180 minutes', () => {
    const r = freeIntervals(weekly(0), range('2026-03-28T00:00', '2026-03-31T00:00'))
    expect(r).toEqual([iv('2026-03-29T01:00', '2026-03-29T04:00')])
    expect(r[0].end - r[0].start).toBe(180)
  })

  it('US spring forward 2026-03-08 (Sunday): 1:00-4:00 stays 180 minutes', () => {
    const r = freeIntervals(weekly(0), range('2026-03-07T00:00', '2026-03-10T00:00'))
    expect(r).toEqual([iv('2026-03-08T01:00', '2026-03-08T04:00')])
    expect(r[0].end - r[0].start).toBe(180)
  })

  it('fall back 2026-11-01 (US) and 2026-10-25 (EU): ranges land on the right dates', () => {
    expect(freeIntervals(weekly(0), range('2026-10-31T00:00', '2026-11-03T00:00'))).toEqual([
      iv('2026-11-01T01:00', '2026-11-01T04:00'),
    ])
    expect(freeIntervals(weekly(0), range('2026-10-24T00:00', '2026-10-27T00:00'))).toEqual([
      iv('2026-10-25T01:00', '2026-10-25T04:00'),
    ])
  })

  it('keeps a midnight-crossing range and a weekly cadence across the DST week intact', () => {
    const p = prof({ freeWeekly: [{ weekday: 6, startMinute: 23 * H, durationMinutes: 3 * H }] })
    expect(freeIntervals(p, range('2026-03-28T00:00', '2026-04-03T00:00'))).toEqual([
      iv('2026-03-28T23:00', '2026-03-29T02:00'),
    ])
    const q = prof({ freeWeekly: [{ weekday: 1, startMinute: 9 * H, durationMinutes: H }] })
    expect(freeIntervals(q, range('2026-03-23T00:00', '2026-04-07T00:00'))).toEqual([
      iv('2026-03-23T09:00', '2026-03-23T10:00'),
      iv('2026-03-30T09:00', '2026-03-30T10:00'),
      iv('2026-04-06T09:00', '2026-04-06T10:00'),
    ])
  })

  it('a full wall-clock day across DST is 1440 minutes', () => {
    const p = prof({ freeWeekly: [{ weekday: 0, startMinute: 0, durationMinutes: 24 * H }] })
    const [r] = freeIntervals(p, range('2026-03-29T00:00', '2026-03-30T00:00'))
    expect(r.end - r.start).toBe(1440)
  })
})

describe('groupWindows', () => {
  const member = (id: string, p: TestProfile): Member => ({ id, ...prof(p) })
  const evening = (weekday: number, startH: number, hours: number) => ({
    weekday,
    startMinute: startH * H,
    durationMinutes: hours * H,
  })

  it('returns the intersection of all members, sorted by start', () => {
    const a = member('a', { freeWeekly: [evening(1, 18, 5), evening(2, 9, 8)] })
    const b = member('b', { freeWeekly: [evening(1, 20, 4), evening(2, 12, 2)] })
    expect(groupWindows([a, b], week, 0)).toEqual([
      iv('2026-06-01T20:00', '2026-06-01T23:00'),
      iv('2026-06-02T12:00', '2026-06-02T14:00'),
    ])
  })

  it('filters by minimum length, keeping a window exactly at the boundary', () => {
    const a = member('a', { freeWeekly: [evening(1, 18, 2), evening(2, 18, 3)] })
    expect(groupWindows([a], week, 120)).toHaveLength(2)
    expect(groupWindows([a], week, 121)).toEqual([iv('2026-06-02T18:00', '2026-06-02T21:00')])
    expect(groupWindows([a], week, 181)).toEqual([])
  })

  it('gives no windows when a member is blocked the whole time', () => {
    const a = member('a', { freeWeekly: [evening(1, 18, 5)] })
    expect(groupWindows([a, member('b', { freeWeekly: [] })], week, 0)).toEqual([])
  })

  it('treats a member with no blocks as always free', () => {
    const a = member('a', { freeWeekly: [evening(1, 18, 5)] })
    expect(groupWindows([a, member('b', {})], week, 0)).toEqual([iv('2026-06-01T18:00', '2026-06-01T23:00')])
  })

  it('gives no windows for an empty group', () => {
    expect(groupWindows([], week, 0)).toEqual([])
  })

  it('treats an Event from another group as busy for that member', () => {
    const a = member('a', { freeWeekly: [evening(1, 18, 5)] })
    const b = member('b', {
      freeWeekly: [evening(1, 18, 5)],
      events: [{ id: 'other-group', start: '2026-06-01T19:00', end: '2026-06-01T21:00' }],
    })
    expect(groupWindows([a, b], week, 0)).toEqual([
      iv('2026-06-01T18:00', '2026-06-01T19:00'),
      iv('2026-06-01T21:00', '2026-06-01T23:00'),
    ])
  })

  it('treats touching availability from different members as no overlap', () => {
    const a = member('a', { freeWeekly: [evening(1, 9, 1)] })
    const b = member('b', { freeWeekly: [evening(1, 10, 1)] })
    expect(groupWindows([a, b], week, 0)).toEqual([])
  })

  it('works across DST days with minute precision', () => {
    const a = member('a', { freeWeekly: [{ weekday: 0, startMinute: 60, durationMinutes: 180 }] })
    const b = member('b', { freeWeekly: [{ weekday: 0, startMinute: 120, durationMinutes: 240 }] })
    expect(groupWindows([a, b], iv('2026-03-29T00:00', '2026-03-30T00:00'), 120)).toEqual([
      iv('2026-03-29T02:00', '2026-03-29T04:00'),
    ])
  })
})
