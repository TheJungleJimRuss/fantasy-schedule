import { describe, expect, it } from 'vitest'
import { nextEvents } from './format'

const ev = (id: string, starts_at: string, ends_at: string) => ({ id, starts_at, ends_at })
const now = '2026-12-09T18:00'

describe('nextEvents', () => {
  it('drops past Events, keeps ongoing and future ones, sorted by start', () => {
    const past = ev('past', '2026-12-09T10:00', '2026-12-09T12:00')
    const ended = ev('ended-now', '2026-12-09T16:00', '2026-12-09T18:00')
    const ongoing = ev('ongoing', '2026-12-09T17:00', '2026-12-09T19:00')
    const later = ev('later', '2026-12-12T19:00', '2026-12-12T21:00')
    const soon = ev('soon', '2026-12-10T19:00', '2026-12-10T21:00')
    expect(nextEvents([later, past, soon, ended, ongoing], now, 10).map((e) => e.id)).toEqual(['ongoing', 'soon', 'later'])
  })
  it('keeps input order for equal starts', () => {
    const a = ev('a', '2026-12-10T19:00', '2026-12-10T20:00')
    const b = ev('b', '2026-12-10T19:00', '2026-12-10T21:00')
    const c = ev('c', '2026-12-10T19:00', '2026-12-10T22:00')
    expect(nextEvents([b, c, a], now, 10).map((e) => e.id)).toEqual(['b', 'c', 'a'])
  })
  it('caps at the limit', () => {
    const list = ['10', '11', '12', '13'].map((d) => ev(d, `2026-12-${d}T19:00`, `2026-12-${d}T20:00`))
    expect(nextEvents(list, now, 3).map((e) => e.id)).toEqual(['10', '11', '12'])
  })
  it('returns everything when the limit exceeds the list', () => {
    expect(nextEvents([ev('x', '2026-12-10T19:00', '2026-12-10T20:00')], now, 5)).toHaveLength(1)
  })
  it('handles an empty list and does not mutate the input', () => {
    expect(nextEvents([], now, 3)).toEqual([])
    const input = [ev('b', '2026-12-11T19:00', '2026-12-11T20:00'), ev('a', '2026-12-10T19:00', '2026-12-10T20:00')]
    nextEvents(input, now, 3)
    expect(input.map((e) => e.id)).toEqual(['b', 'a'])
  })
})
