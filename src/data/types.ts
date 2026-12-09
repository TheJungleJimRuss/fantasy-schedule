// Row types mirror supabase/migrations. Timestamps are local wall-clock strings
// ("YYYY-MM-DDTHH:mm:ss", no zone), exactly as Postgres `timestamp without time zone` returns them.
export type LocalDateTime = string

export interface Profile {
  id: string
  display_name: string | null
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

export type Block = {
  id: string
  profile_id: string
  label: string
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
