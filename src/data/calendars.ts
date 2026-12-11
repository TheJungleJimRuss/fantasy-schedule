import { normalizeCalendarAddress } from '../engine'
import { supabase } from './client'
import type { BusyEvent, IgnoredCalendarEntry, LinkedCalendar, LinkedCalendarEntry, LocalDateTime } from './types'
import { unwrap } from './util'

// The address (`url`) is write-only for clients: it is never selected, so these queries name columns.
const COLUMNS = 'id, profile_id, name, last_synced_at, last_error, created_at'

export async function listLinkedCalendars(): Promise<LinkedCalendar[]> {
  return unwrap(await supabase.from('linked_calendars').select(COLUMNS).order('created_at'))
}

export async function createLinkedCalendar(profileId: string, name: string, url: string): Promise<LinkedCalendar> {
  return unwrap(
    await supabase.from('linked_calendars').insert({ profile_id: profileId, name: name.trim(), url: normalizeCalendarAddress(url) }).select(COLUMNS).single(),
  )
}

export async function renameLinkedCalendar(id: string, name: string): Promise<LinkedCalendar> {
  return unwrap(await supabase.from('linked_calendars').update({ name: name.trim() }).eq('id', id).select(COLUMNS).single())
}

/** Removing a Linked calendar also removes its entries (cascade). */
export async function deleteLinkedCalendar(id: string): Promise<void> {
  unwrap(await supabase.from('linked_calendars').delete().eq('id', id))
}

/** Fetch and store the calendar's busy entries now. Throws with the function's short message on failure. */
export async function syncLinkedCalendar(id: string): Promise<void> {
  const { error, response } = await supabase.functions.invoke('sync-calendars', { body: { linkedCalendarId: id } })
  if (!error) return
  let message = 'Could not update this calendar.'
  try {
    const body = await response?.clone().json()
    if (typeof body?.error === 'string') message = body.error
  } catch {
    // keep the generic message
  }
  throw new Error(message)
}

/** Busy intervals (no titles) of group members' Linked calendar entries. */
export async function listSharedMemberCalendarBusy(groupId: string, rangeStart: LocalDateTime, rangeEnd: LocalDateTime): Promise<BusyEvent[]> {
  return unwrap(
    await supabase.rpc('shared_member_calendar_busy', { group_id: groupId, range_start: rangeStart, range_end: rangeEnd }),
  )
}

/** My own Linked calendar entries (RLS limits this to the caller; the calendar's name is joined in by the UI). */
export async function listMyCalendarEntries(): Promise<LinkedCalendarEntry[]> {
  return unwrap(
    await supabase.from('linked_calendar_entries').select('id, linked_calendar_id, uid, title, starts_at, ends_at').order('starts_at'),
  )
}

export async function listMyIgnoredEntries(): Promise<IgnoredCalendarEntry[]> {
  return unwrap(await supabase.from('ignored_calendar_entries').select('linked_calendar_id, uid'))
}

export async function ignoreCalendarEntry(profileId: string, linkedCalendarId: string, uid: string): Promise<void> {
  unwrap(
    await supabase
      .from('ignored_calendar_entries')
      .upsert({ profile_id: profileId, linked_calendar_id: linkedCalendarId, uid }, { onConflict: 'linked_calendar_id,uid', ignoreDuplicates: true }),
  )
}

export async function unignoreCalendarEntry(linkedCalendarId: string, uid: string): Promise<void> {
  unwrap(await supabase.from('ignored_calendar_entries').delete().eq('linked_calendar_id', linkedCalendarId).eq('uid', uid))
}
