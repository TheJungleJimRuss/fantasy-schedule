import { freeFor, subtract, normalise, toRange } from './intervals'
import type { Interval, Member, RangeInput } from './types'

export interface MemberConflict {
  memberId: string
  /** Sub-intervals of the Event when the member is not free: sorted, merged, half-open, local minutes. */
  intervals: Interval[]
}

/**
 * For each member, the sub-intervals of `event` when they are not free. The Event itself
 * (matched by id) is ignored in that member's busy Events. Members with no conflicts are
 * omitted, so an empty result means no conflicts. Order follows `members`.
 */
export function eventConflicts(event: { id: string } & RangeInput, members: Member[]): MemberConflict[] {
  const range = toRange(event)
  const out: MemberConflict[] = []
  for (const member of members) {
    const others = { ...member, events: member.events.filter((e) => e.id !== event.id) }
    const intervals = subtract(normalise([range]), freeFor(others, event))
    if (intervals.length > 0) out.push({ memberId: member.id, intervals })
  }
  return out
}
