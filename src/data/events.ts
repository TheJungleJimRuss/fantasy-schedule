import { supabase } from './client'
import type { BusyEvent, GroupEvent, LocalDateTime } from './types'
import { unwrap } from './util'

type NewEvent = Pick<GroupEvent, 'group_id' | 'starts_at' | 'ends_at' | 'title' | 'notes'>

/** Events of a group overlapping [rangeStart, rangeEnd) (local datetimes). */
export async function listGroupEvents(groupId: string, rangeStart?: LocalDateTime, rangeEnd?: LocalDateTime): Promise<GroupEvent[]> {
  let q = supabase.from('events').select('*').eq('group_id', groupId).order('starts_at')
  if (rangeStart) q = q.gt('ends_at', rangeStart)
  if (rangeEnd) q = q.lt('starts_at', rangeEnd)
  return unwrap(await q)
}
/** Events across every group the caller belongs to (RLS-filtered). */
export async function listMyEvents(rangeStart?: LocalDateTime): Promise<GroupEvent[]> {
  let q = supabase.from('events').select('*').order('starts_at')
  if (rangeStart) q = q.gt('ends_at', rangeStart)
  return unwrap(await q)
}
export async function createEvent(e: NewEvent): Promise<GroupEvent> {
  return unwrap(await supabase.from('events').insert(e).select().single())
}
export async function updateEvent(id: string, e: Partial<Omit<NewEvent, 'group_id'>>): Promise<GroupEvent> {
  return unwrap(await supabase.from('events').update(e).eq('id', id).select().single())
}
export async function deleteEvent(id: string): Promise<void> {
  unwrap(await supabase.from('events').delete().eq('id', id))
}

/** Busy intervals (no titles) of group members' Events in other groups. */
export async function listSharedMemberBusyEvents(groupId: string, rangeStart: LocalDateTime, rangeEnd: LocalDateTime): Promise<BusyEvent[]> {
  return unwrap(
    await supabase.rpc('shared_member_busy_events', { group_id: groupId, range_start: rangeStart, range_end: rangeEnd }),
  )
}
