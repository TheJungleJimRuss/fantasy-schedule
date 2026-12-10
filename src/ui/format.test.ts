import { describe, expect, it } from 'vitest'
import { MINUTES_PER_DAY, toLocalMinutes } from '../engine'
import { formatWindowRange, groupWindowsByDay } from './format'

const at = (day: number, h: number, m = 0) => toLocalMinutes(`2026-12-${String(day).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)

describe('formatWindowRange', () => {
  it('has no suffix for a same-day window', () => {
    const t = formatWindowRange(at(9, 18), at(9, 21))
    expect(t).toContain('→')
    expect(t).not.toMatch(/next day|Mon|Tue|Wed|Thu|Fri|Sat|Sun/)
  })
  it('treats an end at midnight as the same day', () => {
    expect(formatWindowRange(at(9, 18), at(10, 0))).not.toContain('next day')
  })
  it('says "next day" when it ends the following day', () => {
    expect(formatWindowRange(at(9, 21, 30), at(10, 14, 15))).toMatch(/→ .+ next day$/)
  })
  it('adds the weekday when it ends 2 to 6 days later', () => {
    // Dec 9 2026 is a Wednesday; ends Sat Dec 12 in the en-US locale
    const t = formatWindowRange(at(9, 21, 30), at(12, 19))
    expect(t).not.toContain('next day')
    expect(t).toMatch(/Sat|\bsa\b/i)
  })
  it('adds the date when it ends 7+ days later', () => {
    const t = formatWindowRange(at(9, 21), at(16, 19))
    expect(t).toMatch(/16/)
    expect(t).toContain(',')
  })
})

describe('groupWindowsByDay', () => {
  it('groups by start day in order', () => {
    const ws = [{ start: at(9, 9) }, { start: at(9, 20) }, { start: at(10, 8) }]
    const g = groupWindowsByDay(ws)
    expect(g.map((x) => x.windows.length)).toEqual([2, 1])
    expect(g[1].day).toBe(Math.floor(ws[2].start / MINUTES_PER_DAY))
  })
})
