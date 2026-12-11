import { describe, expect, it } from 'vitest'
import type { Block } from '../../data/types'
import { ROUTINE_PRESETS, asNight, commonTimes, routineFromBlocks, setAllDays, routineToBlocks, type Routine } from './routine'

const weekly = (id: string, label: string, weekdays: number[], start: number, duration: number): Block => ({
  id,
  profile_id: 'p',
  label,
  color: 'green',
  kind: 'weekly',
  starts_at: null,
  ends_at: null,
  weekdays,
  start_minute: start,
  duration_minutes: duration,
})

describe('routineToBlocks', () => {
  it('makes one block per distinct time, skipping days off', () => {
    const r: Routine = {
      label: 'School',
      color: 'blue',
      days: [null, { start: 480, end: 900 }, { start: 480, end: 900 }, { start: 480, end: 900 }, { start: 480, end: 900 }, { start: 480, end: 780 }, null],
    }
    const blocks = routineToBlocks(r)
    expect(blocks.map((b) => [b.weekdays, b.start_minute, b.duration_minutes])).toEqual([
      [[1, 2, 3, 4], 480, 420],
      [[5], 480, 300],
    ])
    expect(blocks.every((b) => b.label === 'School' && b.color === 'blue' && b.kind === 'weekly')).toBe(true)
  })

  it('keeps overnight lengths', () => {
    const [weeknight, weekend] = routineToBlocks(ROUTINE_PRESETS.sleep)
    expect(weeknight).toMatchObject({ weekdays: [0, 1, 2, 3, 4], start_minute: 23 * 60, duration_minutes: 8 * 60 })
    expect(weekend).toMatchObject({ weekdays: [5, 6], start_minute: 23 * 60 + 30, duration_minutes: 9 * 60 + 30 })
  })

  it('makes nothing when every day is off', () => {
    expect(routineToBlocks({ label: 'Sleep', color: 'slate', days: Array(7).fill(null) })).toEqual([])
  })
})

describe('routineFromBlocks', () => {
  it('falls back to the preset when nothing is saved', () => {
    expect(routineFromBlocks([weekly('a', 'Gym', [1], 60, 60)], ROUTINE_PRESETS.school)).toBe(ROUTINE_PRESETS.school)
  })

  it('reads saved blocks with the same label, any case, and keeps their colour', () => {
    const r = routineFromBlocks([weekly('a', 'school ', [1, 2], 480, 420), weekly('b', 'School', [5], 480, 300), weekly('c', 'Gym', [3], 60, 60)], ROUTINE_PRESETS.school)
    expect(r.color).toBe('green')
    expect(r.days).toEqual([null, { start: 480, end: 900 }, { start: 480, end: 900 }, null, null, { start: 480, end: 780 }, null])
  })

  it('round-trips through routineToBlocks', () => {
    const saved = routineToBlocks(ROUTINE_PRESETS.sleep).map((f, i) => ({ id: String(i), profile_id: 'p', ...f }) as Block)
    expect(routineFromBlocks(saved, ROUTINE_PRESETS.sleep).days).toEqual(ROUTINE_PRESETS.sleep.days)
  })
})

describe('sleep that starts after midnight', () => {
  const fridayLate: Routine = {
    ...ROUTINE_PRESETS.sleep,
    days: ROUTINE_PRESETS.sleep.days.map((t, d) => (d === 5 ? { start: 24 * 60 + 60, end: 24 * 60 + 9 * 60 } : t)),
  }

  it("saves the night's block on the next weekday", () => {
    const late = routineToBlocks(fridayLate).find((b) => b.start_minute === 60)
    expect(late).toMatchObject({ weekdays: [6], start_minute: 60, duration_minutes: 8 * 60 })
  })

  it('wraps Saturday night into Sunday', () => {
    const r: Routine = { ...ROUTINE_PRESETS.sleep, days: [null, null, null, null, null, null, { start: 24 * 60 + 30, end: 24 * 60 + 600 }] }
    expect(routineToBlocks(r)).toMatchObject([{ weekdays: [0], start_minute: 30, duration_minutes: 570 }])
  })

  it('reads a morning start back as the night before', () => {
    const saved = routineToBlocks(fridayLate).map((f, i) => ({ id: String(i), profile_id: 'p', ...f }) as Block)
    expect(routineFromBlocks(saved, ROUTINE_PRESETS.sleep).days).toEqual(fridayLate.days)
  })

  it('leaves school times on their own day', () => {
    const r = routineFromBlocks([weekly('a', 'School', [1], 8 * 60, 7 * 60)], ROUTINE_PRESETS.school)
    expect(r.days[1]).toEqual({ start: 8 * 60, end: 15 * 60 })
  })
})

describe('asNight', () => {
  it('moves a morning start past midnight and keeps evening starts', () => {
    expect(asNight({ start: 60, end: 600 })).toEqual({ start: 1500, end: 2040 })
    expect(asNight({ start: 1380, end: 1860 })).toEqual({ start: 1380, end: 1860 })
  })
  it('brings an evening picked on the next day back', () => {
    expect(asNight({ start: 1440 + 1380, end: 1440 + 1860 })).toEqual({ start: 1380, end: 1860 })
  })
})

describe('all days at once', () => {
  const a = { start: 480, end: 900 }
  const b = { start: 480, end: 780 }

  it('finds the times most days share', () => {
    expect(commonTimes([null, a, a, a, a, b, null])).toEqual(a)
    expect(commonTimes([null, b, a, null, null, null, null])).toEqual(b)
    expect(commonTimes(Array(7).fill(null))).toBeNull()
  })

  it('sets every day that is on, leaving days off', () => {
    expect(setAllDays([null, a, b, null, a, a, null], b)).toEqual([null, b, b, null, b, b, null])
  })
})
