import {
  getGroup,
  getJoinToken,
  listBlocks,
  listDateAddons,
  listGroupEvents,
  listGroupMembers,
  listProfiles,
  listSharedMemberBusyEvents,
  listSharedMemberCalendarBusy,
  type Block,
  type Group,
  type GroupEvent,
} from '../data'
import { MINUTES_PER_DAY, fromLocalMinutes, toLocalMinutes, type Block as EngineBlock, type Member } from '../engine'

export const WEEKS_AHEAD = 4

export interface GroupSnapshot {
  group: Group
  names: { id: string; name: string }[]
  members: Member[]
  /** Upcoming Events (not yet ended), soonest first. */
  events: GroupEvent[]
  /** Whether the caller may book, edit and cancel Events (mirrors the can_book_events RLS rule). */
  canBook: boolean
  isCreator: boolean
  /** Only for the creator. */
  joinToken: string | null
  /** The queried range, in engine local minutes. */
  range: { start: number; end: number }
}

const toEngineBlock = (b: Block): EngineBlock =>
  b.kind === 'once'
    ? { kind: 'once', label: b.label, start: b.starts_at, end: b.ends_at }
    : { kind: 'weekly', label: b.label, weekdays: b.weekdays, startMinute: b.start_minute, durationMinutes: b.duration_minutes }

type MemberRows = {
  addons: Awaited<ReturnType<typeof listDateAddons>>
  blocks: Awaited<ReturnType<typeof listBlocks>>
  groupEvents: GroupEvent[]
  sharedEvents: Awaited<ReturnType<typeof listSharedMemberBusyEvents>>
  /** Linked calendar entries (times only): busy like one-off blocks, so extra free dates override them. */
  calendarBusy: Awaited<ReturnType<typeof listSharedMemberCalendarBusy>>
}

function buildMembers(ids: string[], { addons, blocks, groupEvents, sharedEvents, calendarBusy }: MemberRows): Member[] {
  return ids.map((id) => ({
    id,
    dateAddons: addons.filter((a) => a.profile_id === id).map((a) => ({ start: a.starts_at, end: a.ends_at })),
    blocks: [
      ...blocks.filter((b) => b.profile_id === id).map(toEngineBlock),
      ...calendarBusy
        .filter((e) => e.profile_id === id)
        .map((e): EngineBlock => ({ kind: 'once', start: e.starts_at, end: e.ends_at })),
    ],
    // A booked Event in this group busies every member; Events in other groups only the member who is in them.
    events: [
      ...groupEvents.map((e) => ({ id: e.id, start: e.starts_at, end: e.ends_at })),
      ...sharedEvents
        .filter((e) => e.profile_id === id)
        .map((e) => ({ id: `shared-${e.starts_at}-${e.ends_at}`, start: e.starts_at, end: e.ends_at })),
    ],
  }))
}

/** Members' availability for an arbitrary range (the heatmap loads one week at a time). */
export async function loadMembersForRange(groupId: string, ids: string[], range: { start: number; end: number }): Promise<Member[]> {
  const startStr = fromLocalMinutes(range.start)
  const endStr = fromLocalMinutes(range.end)
  const [addons, blocks, groupEvents, sharedEvents, calendarBusy] = await Promise.all([
    listDateAddons(ids),
    listBlocks(ids),
    listGroupEvents(groupId, startStr),
    listSharedMemberBusyEvents(groupId, startStr, endStr),
    listSharedMemberCalendarBusy(groupId, startStr, endStr),
  ])
  return buildMembers(ids, { addons, blocks, groupEvents, sharedEvents, calendarBusy })
}

/** Load a group, its members and their availability for the next WEEKS_AHEAD weeks. Null if not found / no access. */
export async function loadGroupSnapshot(groupId: string, userId: string): Promise<GroupSnapshot | null> {
  const group = await getGroup(groupId)
  if (!group) return null

  const start = toLocalMinutes(new Date())
  const range = { start, end: start + WEEKS_AHEAD * 7 * MINUTES_PER_DAY }
  const startStr = fromLocalMinutes(range.start)
  const endStr = fromLocalMinutes(range.end)

  const memberRows = await listGroupMembers(groupId)
  const ids = memberRows.map((m) => m.profile_id)
  const [profiles, addons, blocks, groupEvents, sharedEvents, calendarBusy, joinToken] = await Promise.all([
    listProfiles(ids),
    listDateAddons(ids),
    listBlocks(ids),
    listGroupEvents(groupId, startStr),
    listSharedMemberBusyEvents(groupId, startStr, endStr),
    listSharedMemberCalendarBusy(groupId, startStr, endStr),
    group.creator_id === userId ? getJoinToken(groupId) : Promise.resolve(null),
  ])

  const members = buildMembers(ids, { addons, blocks, groupEvents, sharedEvents, calendarBusy })

  const names = ids.map((id) => ({
    id,
    name: profiles.find((p) => p.id === id)?.display_name?.trim() || 'Unnamed member',
  }))
  const canBook = group.creator_id === userId || group.booking_policy === 'any_member'
  return { group, names, members, events: groupEvents, canBook, isCreator: group.creator_id === userId, joinToken, range }
}
