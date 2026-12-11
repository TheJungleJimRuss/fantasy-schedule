import type { Block, BlockColor } from '../../data/types'

/** A day's times in minutes from that day's midnight; the end may pass midnight (up to the next day). */
export type DayTimes = { start: number; end: number }
/** Times per weekday, indexed 0 (Sunday) to 6; null means the day is off. */
export type RoutineDays = (DayTimes | null)[]

export interface Routine {
  label: string
  color: BlockColor
  days: RoutineDays
}

type WeeklyFields = Omit<Extract<Block, { kind: 'weekly' }>, 'id' | 'profile_id'>

const h = (hours: number, minutes = 0) => hours * 60 + minutes
const night = { start: h(23), end: h(24 + 7) }
const lateNight = { start: h(23, 30), end: h(24 + 9) }
const schoolDay = { start: h(8), end: h(15) }

/** Starting points for the Sleep and School buttons: a late night before the weekend, school Monday to Friday. */
export const ROUTINE_PRESETS = {
  sleep: { label: 'Sleep', color: 'slate', days: [night, night, night, night, night, lateNight, lateNight] },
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
    for (const d of b.weekdays) days[d] ??= { start: b.start_minute, end: b.start_minute + b.duration_minutes }
  }
  return { label: preset.label, color: own[0].color, days }
}

/** One weekly block per distinct time, covering every day that has it; days off get none. */
export function routineToBlocks(r: Routine): WeeklyFields[] {
  const groups = new Map<string, { times: DayTimes; weekdays: number[] }>()
  r.days.forEach((t, d) => {
    if (!t) return
    const key = `${t.start}-${t.end}`
    const g = groups.get(key) ?? { times: t, weekdays: [] }
    g.weekdays.push(d)
    groups.set(key, g)
  })
  return [...groups.values()].map(({ times, weekdays }) => ({
    kind: 'weekly',
    label: r.label,
    color: r.color,
    starts_at: null,
    ends_at: null,
    weekdays,
    start_minute: times.start,
    duration_minutes: times.end - times.start,
  }))
}
