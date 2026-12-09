import { MINUTES_PER_DAY, dayOf, toLocalMinutes, weekdayOfDay } from './time'
import type { Block, Interval, Profile, RangeInput, WeeklyRange } from './types'

/** Sort, drop empty/inverted intervals, merge overlapping and touching ones. */
export function normalise(list: Interval[]): Interval[] {
  const sorted = list.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start)
  const out: Interval[] = []
  for (const i of sorted) {
    const last = out[out.length - 1]
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end)
    else out.push({ start: i.start, end: i.end })
  }
  return out
}

/** a minus b; both must be normalised. */
export function subtract(a: Interval[], b: Interval[]): Interval[] {
  const out: Interval[] = []
  let j = 0
  for (const x of a) {
    let cur = x.start
    while (j < b.length && b[j].end <= cur) j++
    for (let k = j; k < b.length && b[k].start < x.end; k++) {
      if (b[k].start > cur) out.push({ start: cur, end: b[k].start })
      cur = Math.max(cur, b[k].end)
    }
    if (cur < x.end) out.push({ start: cur, end: x.end })
  }
  return out
}

/** a intersect b; both must be normalised. */
export function intersect(a: Interval[], b: Interval[]): Interval[] {
  const out: Interval[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    const start = Math.max(a[i].start, b[j].start)
    const end = Math.min(a[i].end, b[j].end)
    if (end > start) out.push({ start, end })
    if (a[i].end < b[j].end) i++
    else j++
  }
  return out
}

export const toRange = (r: RangeInput): Interval => ({
  start: toLocalMinutes(r.start),
  end: toLocalMinutes(r.end),
})

/** Concrete intervals for weekly ranges that touch `range`. Ranges may cross midnight. */
export function expandWeekly(
  items: { weekdays: number[]; startMinute: number; durationMinutes: number }[],
  range: Interval,
): Interval[] {
  const out: Interval[] = []
  const lastDay = dayOf(range.end)
  for (const it of items) {
    if (it.durationMinutes <= 0) continue
    const firstDay = dayOf(range.start) - Math.ceil((it.startMinute + it.durationMinutes) / MINUTES_PER_DAY)
    for (let day = firstDay; day <= lastDay; day++) {
      if (!it.weekdays.includes(weekdayOfDay(day))) continue
      const start = day * MINUTES_PER_DAY + it.startMinute
      out.push({ start, end: start + it.durationMinutes })
    }
  }
  return out
}

const weeklyItems = (r: WeeklyRange[]) =>
  r.map((x) => ({ weekdays: [x.weekday], startMinute: x.startMinute, durationMinutes: x.durationMinutes }))

/** Concrete busy intervals of each block touching `range`, tagged with the index of the block they came from. */
export function blockOccurrences(blocks: Block[], range: Interval): (Interval & { block: number })[] {
  return blocks.flatMap((b, block) =>
    (b.kind === 'once'
      ? [{ start: toLocalMinutes(b.start), end: toLocalMinutes(b.end) }]
      : expandWeekly([b], range)
    )
      .filter((i) => i.end > range.start && i.start < range.end)
      .map((i) => ({ ...i, block })),
  )
}

const blockIntervals = (blocks: Block[], range: Interval): Interval[] =>
  blockOccurrences(blocks, range).map(({ start, end }) => ({ start, end }))

/** Free intervals for one profile within `range`: (template + add-ons) - (blocks + Events). */
export function freeFor(profile: Profile, rangeInput: RangeInput): Interval[] {
  const range = toRange(rangeInput)
  const available = normalise([
    ...expandWeekly(weeklyItems(profile.weeklyRanges), range),
    ...profile.dateAddons.map((a) => ({ start: toLocalMinutes(a.start), end: toLocalMinutes(a.end) })),
  ])
  const busy = normalise([
    ...blockIntervals(profile.blocks, range),
    ...profile.events.map((e) => ({ start: toLocalMinutes(e.start), end: toLocalMinutes(e.end) })),
  ])
  return intersect(subtract(available, busy), normalise([range]))
}
