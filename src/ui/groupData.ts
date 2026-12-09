import {
  getGroup,
  getJoinToken,
  listBlocks,
  listDateAddons,
  listGroupEvents,
  listGroupMembers,
  listProfiles,
  listSharedMemberBusyEvents,
  listWeeklyRanges,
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
  weekly: Awaited<ReturnType<typeof listWeeklyRanges>>
  addons: Awaited<ReturnType<typeof listDateAddons>>
  blocks: Awaited<ReturnType<typeof listBlocks>>
  groupEvents: GroupEvent[]
  sharedEvents: Awaited<ReturnType<typeof listSharedMemberBusyEvents>>
}

function buildMembers(ids: string[], { weekly, addons, blocks, groupEvents, sharedEvents }: MemberRows): Member[] {
  return ids.map((id) => ({
    id,
    weeklyRanges: weekly
      .filter((r) => r.profile_id === id)
      .map((r) => ({ weekday: r.weekday, startMinute: r.start_minute, durationMinutes: r.duration_minutes })),
    dateAddons: addons.filter((a) => a.profile_id === id).map((a) => ({ start: a.starts_at, end: a.ends_at })),
    blocks: blocks.filter((b) => b.profile_id === id).map(toEngineBlock),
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
  const [weekly, addons, blocks, groupEvents, sharedEvents] = await Promise.all([
    listWeeklyRanges(ids),
    listDateAddons(ids),
    listBlocks(ids),
    listGroupEvents(groupId, startStr),
    listSharedMemberBusyEvents(groupId, startStr, endStr),
  ])
  return buildMembers(ids, { weekly, addons, blocks, groupEvents, sharedEvents })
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
  const [profiles, weekly, addons, blocks, groupEvents, sharedEvents, joinToken] = await Promise.all([
    listProfiles(ids),
    listWeeklyRanges(ids),
    listDateAddons(ids),
    listBlocks(ids),
    listGroupEvents(groupId, startStr),
    listSharedMemberBusyEvents(groupId, startStr, endStr),
    group.creator_id === userId ? getJoinToken(groupId) : Promise.resolve(null),
  ])

  const members = buildMembers(ids, { weekly, addons, blocks, groupEvents, sharedEvents })

  const names = ids.map((id) => ({
    id,
    name: profiles.find((p) => p.id === id)?.display_name?.trim() || 'Unnamed member',
  }))
  const canBook = group.creator_id === userId || group.booking_policy === 'any_member'
  return { group, names, members, events: groupEvents, canBook, isCreator: group.creator_id === userId, joinToken, range }
}
