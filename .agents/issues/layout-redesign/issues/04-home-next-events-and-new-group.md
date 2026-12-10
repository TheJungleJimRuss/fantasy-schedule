# 04: Home: next Events, groups list, New group dialog

**What to build:** Home (titled "Groups") shows up to 3 upcoming Events across all your Groups (day, time, Group name). Tapping one opens that Group's Events section. Your Groups list follows, then a "New group" button that opens a dialog. Creating a Group lands in its Events section. Empty states cover no upcoming Events and no Groups (point to New group or an invite link). No data-layer changes: use the existing "list my events" call and the groups list.

**Blocked by:** 02 (Group tabs with addresses)

**Status:** ready-for-agent

- [ ] Pure helper `nextEvents(events, now, limit)` with Vitest tests: past, ongoing and future Events, ties, a limit larger than the list, and an empty list (keeps Events whose end is after `now`, sorted by start)
- [ ] Upcoming Events link to `/g/:groupId/events`
- [ ] The inline Create group form is gone; "New group" opens the existing native-`<dialog>` Modal (named via `aria-labelledby`, `autofocus` on the name field, no hand-rolled focus trap)
- [ ] Empty states for no upcoming Events and no Groups
- [ ] Typecheck and tests green
