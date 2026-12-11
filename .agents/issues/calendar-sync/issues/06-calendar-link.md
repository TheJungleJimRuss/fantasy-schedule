# 06: Calendar link

**What to build:** Settings → Calendars gives each person a Calendar link: an "Add to calendar" webcal link and "Copy link". Subscribing in a phone calendar shows the Events of all their current Groups as "Group name: Event title" (Group name alone when untitled), with notes and a link back to the Group's Events page, in their time zone, updating as Events change. "Reset link" (with a confirm warning that the phone subscription will stop updating) replaces the address. See the spec's "Calendar link function" and `renderCalendar`.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Engine `renderCalendar(events, { timeZone, appUrl, now })` with stable UIDs, VTIMEZONE, escaping and 75-octet folding, refresh hint; Vitest cases including round-trip through `parseCalendar` if ticket 02 has landed (otherwise parse back with the same library)
- [ ] Migration: Calendar links table (one per person, random token) with owner read; reset RPC replaces the token
- [ ] Public Edge Function: GET by token → `text/calendar` of Events in the owner's current Groups from a short past window to the horizon; unknown token → 404; exposes nothing else
- [ ] Settings card: get-or-create link, Add to calendar (webcal), Copy link, Reset link with ConfirmDialog
- [ ] Verified locally: fetch the feed, it parses, contains a booked Event; leaving a Group drops its Events; reset makes the old token 404
