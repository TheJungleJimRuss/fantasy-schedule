import type { Block, BlockColor } from '../../data/types'

/**
 * A day's times in minutes from that day's midnight; the end may pass midnight. For a routine of nights the start may
 * pass midnight too (a start of 25:00 is 1 AM after that day), and the block is saved on the next weekday.
 */
export type DayTimes = { start: number; end: number }
/** Times per weekday, indexed 0 (Sunday) to 6; null means the day is off. */
export type RoutineDays = (DayTimes | null)[]

export interface Routine {
  label: string
  color: BlockColor
  days: RoutineDays
  /** Each day is a night: a start after midnight still belongs to the evening before. */
  nights?: boolean
}

const DAY = 24 * 60
/** A saved night block that starts before this (minutes into its weekday) is read as the night before's. */
export const NIGHT_SPLIT = 12 * 60

/** Keeps a night's start between noon and the next noon, so a morning start means after midnight. */
export function asNight(t: DayTimes): DayTimes {
  const shift = t.start < NIGHT_SPLIT ? DAY : t.start >= DAY + NIGHT_SPLIT ? -DAY : 0
  return { start: t.start + shift, end: t.end + shift }
}

type WeeklyFields = Omit<Extract<Block, { kind: 'weekly' }>, 'id' | 'profile_id'>

const h = (hours: number, minutes = 0) => hours * 60 + minutes
const night = { start: h(23), end: h(24 + 7) }
const lateNight = { start: h(23, 30), end: h(24 + 9) }
const schoolDay = { start: h(8), end: h(15) }

/** Starting points for the Sleep and School buttons: a late night before the weekend, school Monday to Friday. */
export const ROUTINE_PRESETS = {
  sleep: { label: 'Sleep', color: 'slate', nights: true, days: [night, night, night, night, night, lateNight, lateNight] },
  school: { label: 'School', color: 'blue', days: [null, schoolDay, schoolDay, schoolDay, schoolDay, schoolDay, null] },
} satisfies Record<string, Routine>

const sameLabel = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The user's weekly blocks that make up a routine (matched by label). */
export function routineBlocks(blocks: Block[], label: string): Block[] {
  return blocks.filter((b) => b.kind === 'weekly' && sameLabel(b.label, label))
}

/** Reads a routine back from its saved weekly blocks, or the preset when there are none. */
export function routineFromBlocks(blocks: Block[], preset: Routine): Routine {
  const own = routineBlocks(blocks, preset.label)
  if (own.length === 0) return preset
  const days: RoutineDays = Array(7).fill(null)
  for (const b of own) {
    if (b.kind !== 'weekly') continue
    const late = preset.nights && b.start_minute < NIGHT_SPLIT
    const start = b.start_minute + (late ? DAY : 0)
    for (const d of b.weekdays) days[late ? (d + 6) % 7 : d] ??= { start, end: start + b.duration_minutes }
  }
  return { ...preset, color: own[0].color, days }
}

/** One weekly block per distinct time, covering every day that has it; days off get none. */
export function routineToBlocks(r: Routine): WeeklyFields[] {
  const groups = new Map<string, { times: DayTimes; weekdays: number[] }>()
  r.days.forEach((t, d) => {
    if (!t) return
    // A start after midnight is saved on the next weekday, as the database keeps a start within its day.
    const shift = t.start >= DAY ? DAY : 0
    const times = { start: t.start - shift, end: t.end - shift }
    const key = `${times.start}-${times.end}`
    const g = groups.get(key) ?? { times, weekdays: [] }
    g.weekdays.push(shift ? (d + 1) % 7 : d)
    groups.set(key, g)
  })
  return [...groups.values()].map(({ times, weekdays }) => ({
    kind: 'weekly',
    label: r.label,
    color: r.color,
    starts_at: null,
    ends_at: null,
    weekdays: weekdays.sort((a, b) => a - b),
    start_minute: times.start,
    duration_minutes: times.end - times.start,
  }))
}

/** The times most days share (the earliest day wins a tie), or null when every day is off. */
export function commonTimes(days: RoutineDays): DayTimes | null {
  const counts = new Map<string, { times: DayTimes; n: number }>()
  for (const t of days) {
    if (!t) continue
    const key = `${t.start}-${t.end}`
    const c = counts.get(key) ?? { times: t, n: 0 }
    c.n++
    counts.set(key, c)
  }
  let best: { times: DayTimes; n: number } | null = null
  for (const c of counts.values()) if (!best || c.n > best.n) best = c
  return best?.times ?? null
}

/** Gives every day that is on the same times; days off stay off. */
export const setAllDays = (days: RoutineDays, times: DayTimes): RoutineDays => days.map((t) => (t ? times : null))
