import type { Block, GroupEvent } from '../../data'
import { fromLocalMinutes, toLocalMinutes, type Interval } from '../../engine'

const DAY = 1440

/** Local minutes of 00:00 on the Monday of the week containing `date`, moved by `offsetWeeks`. */
export function weekStart(date: Date, offsetWeeks: number): number {
  const midnight = toLocalMinutes(new Date(date.getFullYear(), date.getMonth(), date.getDate()))
  const weekday = new Date(midnight * 60000).getUTCDay() // 0 = Sunday
  return midnight - ((weekday + 6) % 7) * DAY + offsetWeeks * 7 * DAY
}

export interface BusyItem {
  key: string
  kind: 'block' | 'event'
  label: string
  detail?: string
  start: number
  end: number
}

/** Concrete busy occurrences of blocks that touch [from, to). */
export function blockItems(blocks: Block[], from: number, to: number): BusyItem[] {
  const out: BusyItem[] = []
  for (const b of blocks) {
    const label = b.label.trim() || 'Blocked'
    if (b.kind === 'once') {
      const start = toLocalMinutes(b.starts_at)
      const end = toLocalMinutes(b.ends_at)
      if (end > from && start < to) out.push({ key: `${b.id}`, kind: 'block', label, start, end })
      continue
    }
    const lead = Math.ceil((b.start_minute + b.duration_minutes) / DAY)
    for (let day = Math.floor(from / DAY) - lead; day <= Math.floor(to / DAY); day++) {
      if (!b.weekdays.includes(new Date(day * DAY * 60000).getUTCDay())) continue
      const start = day * DAY + b.start_minute
      const end = start + b.duration_minutes
      if (end > from && start < to) out.push({ key: `${b.id}-${day}`, kind: 'block', label, start, end })
    }
  }
  return out
}

export function eventItems(events: GroupEvent[], groupNames: Map<string, string>, heading: (e: GroupEvent) => string, from: number, to: number): BusyItem[] {
  return events
    .map((e) => ({
      key: e.id,
      kind: 'event' as const,
      label: heading(e),
      detail: groupNames.get(e.group_id),
      start: toLocalMinutes(e.starts_at),
      end: toLocalMinutes(e.ends_at),
    }))
    .filter((i) => i.end > from && i.start < to)
}

export interface DaySlice {
  start: number // minutes into the day
  end: number
  continuesFromPrevious: boolean
  continuesToNext: boolean
}

/** The part of [start, end) that falls on the day beginning at `dayStart`, or null. */
export function sliceForDay(start: number, end: number, dayStart: number): DaySlice | null {
  const s = Math.max(start, dayStart)
  const e = Math.min(end, dayStart + DAY)
  if (e <= s) return null
  return { start: s - dayStart, end: e - dayStart, continuesFromPrevious: start < dayStart, continuesToNext: end > dayStart + DAY }
}

export const sliceIntervals = (list: Interval[], dayStart: number) =>
  list.flatMap((i) => {
    const s = sliceForDay(i.start, i.end, dayStart)
    return s ? [s] : []
  })

/** "YYYY-MM-DD" plus whole days. */
export function addDays(date: string, days: number): string {
  return fromLocalMinutes(toLocalMinutes(`${date}T00:00`) + days * DAY).slice(0, 10)
}

/** "HH:mm" end time on/after a start: at or before the start means the next day. */
export function endDateFor(date: string, start: string, end: string): string {
  return end <= start ? addDays(date, 1) : date
}

export const dateOf = (local: string) => local.slice(0, 10)
export const timeOf = (local: string) => local.slice(11, 16)
