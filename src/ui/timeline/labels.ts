import { MINUTES_PER_DAY, type WeeklyRange } from '../../engine'
import { WEEKDAY_NAMES, formatClock } from '../format'

/** "Friday 8:00 PM to Saturday 1:30 AM"; same-day ranges read "Friday 6:47 PM to 11:15 PM". */
export function describeRange(r: WeeklyRange): string {
  const end = r.startMinute + r.durationMinutes
  const shift = Math.floor((end - 1) / MINUTES_PER_DAY)
  const start = `${WEEKDAY_NAMES[r.weekday]} ${formatClock(r.startMinute)}`
  const endDay = shift > 0 ? `${WEEKDAY_NAMES[(r.weekday + shift) % 7]} ` : ''
  return `${start} to ${endDay}${formatClock(end)}`
}

export const sameRange = (a: WeeklyRange, b: WeeklyRange) =>
  a.weekday === b.weekday && a.startMinute === b.startMinute && a.durationMinutes === b.durationMinutes

/** Text inside a day-column block. `endMinute` may be 1440 (midnight). Empty when the block is too short to label. */
export function segmentLabel(seg: {
  startMinute: number
  endMinute: number
  continuesFromPrevious: boolean
  continuesToNext: boolean
}): string {
  const wholeDay = seg.startMinute <= 0 && seg.endMinute >= MINUTES_PER_DAY
  const toMidnight = seg.endMinute >= MINUTES_PER_DAY
  const arrow = seg.continuesToNext && !wholeDay ? ' ↴' : ''
  if (wholeDay || (seg.continuesFromPrevious && toMidnight)) return 'All day'
  if (seg.continuesFromPrevious) return `until ${formatClock(seg.endMinute)}${arrow}`
  if (seg.startMinute <= 0) return `from midnight${arrow}`
  return `${formatClock(seg.startMinute)}${arrow}`
}
