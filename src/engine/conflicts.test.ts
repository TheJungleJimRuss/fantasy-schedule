import { describe, expect, it } from 'vitest'
import { eventConflicts, toLocalMinutes, type Member } from './index'

const m = toLocalMinutes
const H = 60
// 2026-06-01 is a Monday (weekday 1).
const mem = (id: string, p: Partial<Member> = {}): Member => ({
  id,
  weeklyRanges: [{ weekday: 1, startMinute: 0, durationMinutes: 24 * H }],
  dateAddons: [],
  blocks: [],
  events: [],
  ...p,
})
const ev = { id: 'e1', start: '2026-06-01T19:00', end: '2026-06-01T21:00' }
const iv = (s: string, e: string) => ({ start: m(s), end: m(e) })

describe('eventConflicts', () => {
  it('does not conflict with itself, and omits members without conflicts', () => {
    const a = mem('a', { events: [{ id: 'e1', start: ev.start, end: ev.end }] })
    expect(eventConflicts(ev, [a])).toEqual([])
  })

  it('returns the exact partial sub-interval', () => {
    const a = mem('a', { blocks: [{ kind: 'once', start: '2026-06-01T20:15', end: '2026-06-01T23:00' }] })
    expect(eventConflicts(ev, [a, mem('b')])).toEqual([{ memberId: 'a', intervals: [iv('2026-06-01T20:15', '2026-06-01T21:00')] }])
  })

  it('counts another-group Event as busy', () => {
    const a = mem('a', { events: [{ id: 'other', start: '2026-06-01T18:00', end: '2026-06-01T19:30' }] })
    expect(eventConflicts(ev, [a])).toEqual([{ memberId: 'a', intervals: [iv('2026-06-01T19:00', '2026-06-01T19:30')] }])
  })

  it('counts a template gap and a weekly block', () => {
    const gap = mem('g', { weeklyRanges: [{ weekday: 1, startMinute: 8 * H, durationMinutes: 11 * H + 30 }] }) // free until 19:30
    const wk = mem('w', { blocks: [{ kind: 'weekly', weekdays: [1], startMinute: 20 * H, durationMinutes: 60 }] })
    expect(eventConflicts(ev, [gap, wk])).toEqual([
      { memberId: 'g', intervals: [iv('2026-06-01T19:30', '2026-06-01T21:00')] },
      { memberId: 'w', intervals: [iv('2026-06-01T20:00', '2026-06-01T21:00')] },
    ])
  })

  it('returns multiple sub-intervals', () => {
    const a = mem('a', {
      blocks: [
        { kind: 'once', start: '2026-06-01T19:15', end: '2026-06-01T19:30' },
        { kind: 'once', start: '2026-06-01T20:00', end: '2026-06-01T20:10' },
      ],
    })
    expect(eventConflicts(ev, [a])[0].intervals).toEqual([iv('2026-06-01T19:15', '2026-06-01T19:30'), iv('2026-06-01T20:00', '2026-06-01T20:10')])
  })

  it('handles an Event crossing midnight', () => {
    const night = { id: 'n', start: '2026-06-01T23:00', end: '2026-06-02T01:00' }
    // Monday-only template: free until midnight, not free on Tuesday.
    const a = mem('a')
    expect(eventConflicts(night, [a])).toEqual([{ memberId: 'a', intervals: [iv('2026-06-02T00:00', '2026-06-02T01:00')] }])
  })
})
