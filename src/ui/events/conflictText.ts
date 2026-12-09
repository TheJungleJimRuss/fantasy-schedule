import type { Interval } from '../../engine'
import { formatClockAt, formatDay } from '../format'

/** "7:00–8:15 PM" (the shared AM/PM is written once); "Sat 12 Dec, " is prefixed when the interval is on another day than `eventStart`. */
export function describeConflict(name: string, i: Interval, eventStart: number): string {
  const a = formatClockAt(i.start)
  const b = formatClockAt(i.end)
  const suffix = /\s?[AaPp]\.?[Mm]\.?$/.exec(a)?.[0]
  const range = suffix && b.endsWith(suffix) ? `${a.slice(0, -suffix.length)}–${b}` : `${a}–${b}`
  const otherDay = Math.floor(i.start / 1440) !== Math.floor(eventStart / 1440)
  return `${name} is busy ${otherDay ? `${formatDay(i.start)}, ` : ''}${range}`
}
