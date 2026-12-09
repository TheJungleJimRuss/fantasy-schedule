# 08: Events: book, edit, cancel

**What to build:** A member with booking permission books an Event from a window, choosing a start and end inside it, with an optional title and notes. The group page lists upcoming Events soonest first (past ones drop out). An Event without a title is shown by its date and time. Permitted members can edit and cancel (delete) Events. Others see Events without those controls. Home shows each group's next Event. Booked Events count as busy time for every member in all their other groups, using the security-definer busy-interval function.

**Blocked by:** 04

**Status:** done

- [x] Booking is limited to a sub-range inside the chosen window. Title and notes are optional.
- [x] Edit time, title and notes. Cancel deletes the Event.
- [x] Permission follows `booking_policy` (default `creator_only`), enforced by both the UI and RLS
- [x] The upcoming list is soonest first, with past Events hidden. Home shows the next Event per group.
- [x] An Event in group A removes those members' windows in group B, without leaking its title or notes
- [x] The my-availability view shows booked Events from all groups as busy (done in 06)
