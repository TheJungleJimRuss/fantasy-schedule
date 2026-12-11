// Row types mirror supabase/migrations. Timestamps are local wall-clock strings
// ("YYYY-MM-DDTHH:mm:ss", no zone), exactly as Postgres `timestamp without time zone` returns them.
export type LocalDateTime = string

export interface Profile {
  id: string
  display_name: string | null
  /** IANA zone name; null until first detected. Only loaded for your own profile. */
  time_zone?: string | null
}

export interface WeeklyRange {
  id: string
  profile_id: string
  weekday: number // 0-6
  start_minute: number
  duration_minutes: number
}

export interface DateAddon {
  id: string
  profile_id: string
  starts_at: LocalDateTime
  ends_at: LocalDateTime
}

/** The palette a block can be drawn in on My calendar; the DB check constraint lists the same names. */
export const BLOCK_COLORS = ['amber', 'rose', 'violet', 'blue', 'green', 'slate'] as const
export type BlockColor = (typeof BLOCK_COLORS)[number]

export type Block = {
  id: string
  profile_id: string
  label: string
  color: BlockColor
} & (
  | { kind: 'once'; starts_at: LocalDateTime; ends_at: LocalDateTime; weekdays: null; start_minute: null; duration_minutes: null }
  | { kind: 'weekly'; starts_at: null; ends_at: null; weekdays: number[]; start_minute: number; duration_minutes: number }
)

export type BookingPolicy = 'creator_only' | 'any_member'

export interface Group {
  id: string
  name: string
  creator_id: string
  booking_policy: BookingPolicy
}

export interface GroupMember {
  group_id: string
  profile_id: string
  joined_at: string
}

export interface GroupEvent {
  id: string
  group_id: string
  starts_at: LocalDateTime
  ends_at: LocalDateTime
  title: string | null
  notes: string | null
  created_by: string | null
}

export interface BusyEvent {
  profile_id: string
  starts_at: LocalDateTime
  ends_at: LocalDateTime
}

/** A phone calendar linked by its private address. The address itself is never readable by clients. */
export interface LinkedCalendar {
  id: string
  profile_id: string
  name: string
  /** ISO timestamp (timestamptz) of the last sync attempt, successful or not; null before the first. */
  last_synced_at: string | null // time of the last successful update only
  /** Short plain message from the last failed sync; null after a success. */
  last_error: string | null
  created_at: string
}

/** One of the caller's own imported entries (titles are visible only to the owner). */
export interface LinkedCalendarEntry {
  id: string
  linked_calendar_id: string
  uid: string
  title: string
  starts_at: LocalDateTime
  ends_at: LocalDateTime
}

/** An entry the caller marked "Ignore": it does not count as busy. */
export interface IgnoredCalendarEntry {
  linked_calendar_id: string
  uid: string
}
