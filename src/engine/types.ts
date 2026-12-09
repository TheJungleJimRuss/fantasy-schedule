/** Wall-clock local minutes since 1970-01-01T00:00 (see time.ts). */
export type LocalMinutes = number

/** Anything convertible to LocalMinutes: minutes, a "YYYY-MM-DDTHH:mm" string, or a Date. */
export type LocalTime = LocalMinutes | string | Date

/** Half-open interval [start, end) in local minutes. */
export interface Interval {
  start: LocalMinutes
  end: LocalMinutes
}

/** Query range, half-open. Accepts any LocalTime. */
export interface RangeInput {
  start: LocalTime
  end: LocalTime
}

/** Weekday is 0-6 with 0 = Sunday (matches JS Date.getDay()). */
export interface WeeklyRange {
  weekday: number
  startMinute: number
  durationMinutes: number
}

export interface DateAddon {
  start: LocalTime
  end: LocalTime
}

export interface OnceBlock {
  kind: 'once'
  label?: string
  start: LocalTime
  end: LocalTime
}

export interface WeeklyBlock {
  kind: 'weekly'
  label?: string
  weekdays: number[]
  startMinute: number
  durationMinutes: number
}

export type Block = OnceBlock | WeeklyBlock

/** A booked Event, counted as busy time. `id` lets callers exclude an Event from its own check. */
export interface BusyEvent {
  id: string
  start: LocalTime
  end: LocalTime
}

export interface Profile {
  weeklyRanges: WeeklyRange[]
  dateAddons: DateAddon[]
  blocks: Block[]
  events: BusyEvent[]
}

export interface Member extends Profile {
  id: string
}
