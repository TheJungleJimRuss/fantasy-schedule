import { describe, expect, it } from 'vitest'
import { MINUTES_PER_DAY, toLocalMinutes } from '../engine'
import { formatDuration as formatLength } from './format'
import { endChoices, endChoicesOnDay, endsLaterDay, firstAfter, foldTime, moveStart, nearest, nextHourRange, parseTimeOfDay, startChoices } from './timeOptions'

const at = (day: number, h: number, m = 0) => toLocalMinutes(`2026-12-${String(day).padStart(2, '0')}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)

describe('startChoices', () => {
  it('lists the whole day in 15-minute steps', () => {
    const c = startChoices(at(9, 13), at(9, 19))
    expect(c).toHaveLength(96)
    expect(c[0]).toBe(at(9, 0))
    expect(c[95]).toBe(at(9, 23, 45))
  })
  it('keeps an off-grid current value', () => {
    expect(startChoices(at(9, 0), at(9, 18, 47))).toContain(at(9, 18, 47))
  })
  it('stays inside the bounds and offers their off-grid start', () => {
    const c = startChoices(at(9, 0), at(9, 18, 47), { start: at(9, 18, 47), end: at(9, 20) })
    expect(c).toEqual([at(9, 18, 47), at(9, 19), at(9, 19, 15), at(9, 19, 30), at(9, 19, 45)])
  })
  it('can run from noon into the next morning, for a night', () => {
    for (const day of [at(9, 23), at(10, 0, 30)]) {
      const c = startChoices(day, day, undefined, 12 * 60)
      expect(c).toHaveLength(96)
      expect(c[0]).toBe(at(9, 12))
      expect(c).toContain(at(10, 0)) // past 11:45 PM
      expect(c[95]).toBe(at(10, 11, 45))
    }
  })
})

describe('endChoices', () => {
  it('covers the 24 hours after the start, including a full day', () => {
    const c = endChoices(at(9, 19), at(9, 21))
    expect(c[0]).toBe(at(9, 19, 15))
    expect(c[c.length - 1]).toBe(at(10, 19))
    expect(c).toHaveLength(96)
  })
  it('snaps an off-grid start to the next step', () => {
    expect(endChoices(at(9, 18, 47), at(9, 20))[0]).toBe(at(9, 19))
  })
  it('stops at the bounds end and offers it when off-grid', () => {
    const c = endChoices(at(9, 19), at(9, 19, 30), { start: at(9, 18), end: at(9, 20, 10) })
    expect(c).toEqual([at(9, 19, 15), at(9, 19, 30), at(9, 19, 45), at(9, 20), at(9, 20, 10)])
  })
  it('lists one later day for a multi-day range', () => {
    const c = endChoicesOnDay(at(9, 19), at(12, 9), at(12, 0))
    expect(c[0]).toBe(at(12, 0))
    expect(c[c.length - 1]).toBe(at(12, 23, 45))
  })
  it('on the start day, starts after the start', () => {
    expect(endChoicesOnDay(at(9, 19), at(9, 20), at(9, 0))[0]).toBe(at(9, 19, 15))
  })
})

describe('moveStart', () => {
  it('keeps the length', () => {
    expect(moveStart({ start: at(9, 19), end: at(9, 21) }, at(9, 20))).toEqual({ start: at(9, 20), end: at(9, 22) })
  })
  it('clamps the end to the bounds', () => {
    expect(moveStart({ start: at(9, 19), end: at(9, 21) }, at(9, 20), { start: at(9, 18), end: at(9, 21) })).toEqual({ start: at(9, 20), end: at(9, 21) })
  })
})

describe('helpers', () => {
  it('formats lengths', () => {
    expect(formatLength(45)).toBe('45 min')
    expect(formatLength(120)).toBe('2 h')
    expect(formatLength(90)).toBe('1 h 30 min')
    expect(formatLength(MINUTES_PER_DAY * 3 + 120)).toBe('3 days 2 h')
  })
  it('treats an end at midnight as the same day', () => {
    expect(endsLaterDay(at(9, 19), at(10, 0))).toBe(false)
    expect(endsLaterDay(at(9, 19), at(10, 0, 15))).toBe(true)
  })
  it('starts a new range at the next whole hour', () => {
    expect(nextHourRange(at(9, 18, 20))).toEqual({ start: at(9, 19), end: at(9, 20) })
  })
})

describe('parseTimeOfDay', () => {
  const p = (s: string) => parseTimeOfDay(s)
  it('reads common ways of writing a time, to the minute', () => {
    expect(p('7:23 pm')).toBe(19 * 60 + 23)
    expect(p('7:23p')).toBe(19 * 60 + 23)
    expect(p('7.23 P.M.')).toBe(19 * 60 + 23)
    expect(p('19:23')).toBe(19 * 60 + 23)
    expect(p('1923')).toBe(19 * 60 + 23)
    expect(p('723p')).toBe(19 * 60 + 23)
    expect(p('7p')).toBe(19 * 60)
    expect(p('12am')).toBe(0)
    expect(p('12pm')).toBe(12 * 60)
    expect(p('noon')).toBe(12 * 60)
    expect(p('0705')).toBe(7 * 60 + 5)
    expect(p('0')).toBe(0)
  })
  it('rejects things that are not times', () => {
    for (const s of ['', 'abc', '25:00', '7:60', '13pm', '0am', '12345']) expect(p(s)).toBeNull()
  })
  it('lets the caller pick the half of the day for a bare hour', () => {
    expect(parseTimeOfDay('7', nearest(18 * 60))).toBe(19 * 60)
    expect(parseTimeOfDay('7', nearest(9 * 60))).toBe(7 * 60)
    expect(parseTimeOfDay('9:30', firstAfter(19 * 60))).toBe(21 * 60 + 30)
    expect(parseTimeOfDay('7', firstAfter(23 * 60))).toBe(7 * 60)
  })
  it('folds labels and typing alike', () => {
    expect(foldTime('7:15 PM')).toBe('715p')
    expect(foldTime('715pm')).toBe('715p')
  })
})
