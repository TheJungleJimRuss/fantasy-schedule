import { toLocalMinutes } from '../../engine'

export const DAY = 1440
export const BUCKET = 30
export const SLOTS_PER_DAY = DAY / BUCKET

/** Local minutes of the Monday 00:00 starting the week that contains `date`. */
export function mondayOf(date: Date): number {
  const back = (date.getDay() + 6) % 7
  return toLocalMinutes(new Date(date.getFullYear(), date.getMonth(), date.getDate() - back))
}

/**
 * Slot rows to show: from the first to the last slot where anyone is free in the week, padded by an hour;
 * a default evening span when nobody is free. Always a contiguous run, never fewer than 4 hours.
 */
export function visibleSlots(freeBySlot: boolean[], showAll: boolean): { first: number; last: number } {
  if (showAll) return { first: 0, last: SLOTS_PER_DAY - 1 }
  const used = freeBySlot.flatMap((f, i) => (f ? [i] : []))
  if (used.length === 0) return { first: 16, last: 43 } // 8 AM to 10 PM
  const first = Math.max(0, Math.min(...used) - 2)
  const last = Math.min(SLOTS_PER_DAY - 1, Math.max(...used) + 2)
  const need = 8 - (last - first + 1)
  return need > 0 ? { first: Math.max(0, first - Math.ceil(need / 2)), last: Math.min(SLOTS_PER_DAY - 1, last + Math.floor(need / 2)) } : { first, last }
}
