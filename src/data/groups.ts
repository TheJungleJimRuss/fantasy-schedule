import { supabase } from './client'
import type { BookingPolicy, Group, GroupMember } from './types'
import { unwrap } from './util'

const GROUP_COLS = 'id, name, creator_id, booking_policy' // join_token is never selectable

export async function listMyGroups(): Promise<Group[]> {
  return unwrap(await supabase.from('groups').select(GROUP_COLS).order('name'))
}
export async function getGroup(id: string): Promise<Group | null> {
  return unwrap(await supabase.from('groups').select(GROUP_COLS).eq('id', id).maybeSingle())
}
/** The creator becomes the first member via a database trigger. */
export async function createGroup(name: string, creatorId: string): Promise<Group> {
  return unwrap(await supabase.from('groups').insert({ name: name.trim(), creator_id: creatorId }).select(GROUP_COLS).single())
}
export async function updateGroup(id: string, patch: { name?: string; booking_policy?: BookingPolicy }): Promise<Group> {
  return unwrap(await supabase.from('groups').update(patch).eq('id', id).select(GROUP_COLS).single())
}
export async function deleteGroup(id: string): Promise<void> {
  unwrap(await supabase.from('groups').delete().eq('id', id))
}

export async function listGroupMembers(groupId: string): Promise<GroupMember[]> {
  return unwrap(await supabase.from('group_members').select('*').eq('group_id', groupId))
}
/** Leave (own id) or, as creator, remove a member. */
export async function removeGroupMember(groupId: string, profileId: string): Promise<void> {
  unwrap(await supabase.from('group_members').delete().eq('group_id', groupId).eq('profile_id', profileId))
}

/** Idempotent. Returns the group id, or null when the token is unknown (never valid, or reset). */
export async function joinGroup(token: string): Promise<string | null> {
  return unwrap(await supabase.rpc('join_group', { token }))
}
/** Creator only. */
export async function getJoinToken(groupId: string): Promise<string> {
  return unwrap(await supabase.rpc('get_join_token', { p_group_id: groupId }))
}
/** Creator only. Returns the new token. */
export async function resetJoinToken(groupId: string): Promise<string> {
  return unwrap(await supabase.rpc('reset_join_token', { group_id: groupId }))
}
