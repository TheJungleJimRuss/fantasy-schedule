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
