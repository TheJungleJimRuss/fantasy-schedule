---
status: approved (2026-12-11)
---

Status: ready-for-agent

# Calendar sync: Linked calendars and Calendar link

## Problem Statement

People already keep their lives in their phone calendar, but Fantasy Schedule doesn't know about it. To make Free times accurate they have to re-enter work shifts and appointments as blocks by hand, and they forget, so the group books sessions when someone is actually busy. In the other direction, booked Events live only inside the app: nothing reminds you on your phone, and if an Event moves you have to notice it yourself.

## Solution

A new **Calendars** section in Settings with two parts:

- **Linked calendars.** Paste the private iCal address of a phone calendar (Google Calendar's "secret address in iCal format"; on iPhone, an iCloud calendar shared as a public link), give it a name such as "Work", and its timed busy entries count as your busy time. You can link several. They refresh every hour on their own, and "Sync now" refreshes at once. Imported entries appear on My calendar in their own colour, labelled with the linked calendar's name. They can't be edited in the app (change them on your phone), but any single entry can be marked "Ignore" so it doesn't count as busy. Entry titles are visible only to you; groupmates just see you as busy, as with blocks. If a feed fails, the last good copy stays and the section shows when it last synced and why it failed.
- **Calendar link.** One personal subscription address ("Add to calendar", a `webcal://` link plus Copy) that puts the Events from all your Groups into your phone calendar and keeps them up to date: new Events appear, moved ones move, deleted ones vanish on the phone's next refresh. Each shows as "Group name: Event title", with the notes and a link back to that Group's Events page. "Reset link" makes the old address stop working.

Both use your **time zone**, detected from your device the first time and shown (and changeable) in the same section.

## User Stories

1. As a Member, I want to link my phone calendar by pasting its private address, so that my busy time is counted without typing it in again.
2. As a Member, I want to name each Linked calendar, so that I can tell "Work" from "Family".
3. As a Member, I want to link more than one calendar, so that all my commitments count.
4. As a Member, I want to remove a Linked calendar, so that its busy time stops counting and its entries disappear.
5. As a Member, I want to rename a Linked calendar, so that its label stays meaningful.
6. As a Member, I want Linked calendars to refresh hourly without me opening the app, so that my groupmates see current availability.
7. As a Member, I want a "Sync now" button, so that a change I just made on my phone counts immediately.
8. As a Member, I want to see when each Linked calendar last synced, so that I know whether it is current.
9. As a Member, I want to see a clear error when a feed can't be read, so that I can fix a wrong or revoked address.
10. As a Member, I want the last good copy kept when a sync fails, so that I don't suddenly look free when I'm not.
11. As a Member, I want only timed entries to count, so that birthdays and holidays don't block whole days.
12. As a Member, I want entries marked Free/Available on my phone to be skipped, so that tentative or informational entries don't block me.
13. As a Member, I want recurring entries (e.g. every weekday 9–5) to count on every occurrence, including moved or cancelled occurrences handled correctly, so that my regular commitments are right.
14. As a Member, I want entries up to about 6 months ahead imported, matching how far Free times look, so that long-range planning is accurate.
15. As a Member, I want imported entries shown on My calendar in a distinct colour with the calendar's name, so that I can tell them from my own blocks.
16. As a Member, I want to tap an imported entry and mark it "Ignore", so that a meeting I'll skip doesn't block a session.
17. As a Member, I want to un-ignore an entry, so that I can undo a mistake.
18. As a Member, I want an ignored entry to stay ignored across syncs, as long as it still exists in the feed, so that I don't have to repeat myself every hour.
19. As a Member, I want imported entry titles visible only to me, so that my private appointments stay private from my Group.
20. As a Member, I want my Linked calendar addresses to be readable only by me (and the sync job), so that nobody else can read my whole calendar.
21. As a Member, I want imported busy time to affect Free times, the Heatmap and Event conflict warnings exactly like blocks do, so that every view agrees.
22. As a Member, I want extra free dates (add-ons) to still override imported busy time, as they do blocks, so that I can say "I'm free despite this".
23. As a Member, I want an obviously wrong address (not http/https/webcal, or not a calendar) rejected when I add it, so that I learn right away.
24. As a Member, I want a short hint on where to find the address in Google Calendar and iCloud, so that I can set it up from my phone.
25. As a Member, I want a personal Calendar link I can add to my phone calendar, so that my Events show up next to everything else.
26. As a Member, I want the Calendar link to include Events from all my Groups, so that I need only one subscription.
27. As a Member, I want each Event titled "Group name: Event title", so that I know which group it is for.
28. As a Member, I want an Event without a title to show as the Group name alone, so that it still reads well.
29. As a Member, I want an Event's notes in the phone entry, so that I see details without opening the app.
30. As a Member, I want a link back to the Group's Events page in the phone entry, so that I can jump into the app.
31. As a Member, I want moved Events to move in my phone calendar and deleted ones to disappear, so that my phone stays accurate.
32. As a Member, I want Events from a Group I've left to drop out of my Calendar link, so that it only shows what's relevant.
33. As a Member, I want a one-tap "Add to calendar" (webcal) link and a "Copy link" button, so that I can subscribe on iPhone, Android or a desktop.
34. As a Member, I want to reset my Calendar link, so that a leaked address stops working.
35. As a Member, I want a warning before resetting that my phone subscription will stop updating, so that I re-add it.
36. As a Member, I want my time zone detected automatically, so that imported and exported times are right without setup.
37. As a Member, I want to see and change my time zone in Settings, so that I can fix it if detection was wrong or I've moved.
38. As a Member, I want exported Events stamped with my time zone, so that my phone shows them at the right clock time.
39. As a Member whose Linked calendar also contains my subscribed Calendar link (Events), I want nothing to break, so that double-counting an Event as busy is harmless.
40. As a Member on a phone, I want the Calendars section usable at 375px with large tap targets, so that I can set it up on the device that has the calendar.

## Implementation Decisions

- **Terms**: "Linked calendar" (import) and "Calendar link" (export), as in the glossary. Never "export", "feed" or "sync integration" in UI copy, except "Sync now".
- **Server side is new**: the app gains two Supabase Edge Functions; the static Pages build is unchanged otherwise. Browsers can't fetch third-party iCal URLs (CORS) and phones need a stable URL to subscribe to, so both directions need a server.
  - **Sync function**: given one Linked calendar (via "Sync now", authenticated as its owner) or all of them (scheduled, service role), fetches each address (webcal → https), parses it, writes the resulting busy entries in one replace-all step per Linked calendar, and records last-sync time and last error. On fetch or parse failure, existing entries are kept and only the error/time are updated. Fetch timeout and a response size cap guard against slow or huge feeds.
  - **Calendar link function**: public GET by token; looks up the token's owner, loads Events of all their current Groups (from today minus a short past window to the free-times horizon), returns `text/calendar`. Unknown token → 404. No other data exposed.
  - **Hourly schedule**: `pg_cron` + `pg_net` calling the sync function with the service role; applied as a migration (and by hand on hosted, per the existing hosted-migration process).
- **Schema** (new migration):
  - `profiles.time_zone` (IANA name, nullable until first detection).
  - `linked_calendars`: id, profile_id, name, url, last_synced_at, last_error, created_at. RLS: owner-only for all operations; URL never readable by others.
  - `linked_calendar_entries`: id, linked_calendar_id, profile_id, uid (feed UID + recurrence id, stable across syncs), title, starts_at, ends_at (local wall-clock, like other tables). Owner can read; only the sync function writes.
  - `ignored_calendar_entries`: profile_id, linked_calendar_id, uid. Owner read/write. Kept separate so a replace-all sync doesn't lose ignores; rows whose uid vanishes from the feed are pruned on sync.
  - `calendar_links`: profile_id (unique), token (random, unguessable), created_at. Owner can read; reset via an RPC that replaces the token.
- **Busy time for groupmates**: the existing busy-time path that gives groupmates `profile_id + starts_at + ends_at` (no labels) is extended to include non-ignored Linked calendar entries, so Free times, Heatmap and conflict checks need no new code paths. Precedence stays as today: Events > extra free dates > busy (blocks and Linked calendar entries).
- **Engine** (pure TS, no Supabase/React), new calendar-interchange module:
  - `parseCalendar(text, { timeZone, from, to }) → { entries: { uid, title, start, end }[] }`: expands recurrences (RRULE, RDATE, EXDATE, RECURRENCE-ID overrides), skips all-day entries, `TRANSP:TRANSPARENT` and `STATUS:CANCELLED`, converts every time into the person's time zone as local wall-clock minutes, clips to the window (now to ~6 months, matching `MAX_EMPTY_CHUNKS` horizon). Throws a typed error for non-calendar input.
  - `renderCalendar(events, { timeZone, appUrl, now }) → string`: one VEVENT per Event with stable UID (Event id), DTSTAMP, DTSTART/DTEND with TZID plus a VTIMEZONE, SUMMARY "Group: title" (escaped, folded at 75 octets), DESCRIPTION notes, URL to the Group's Events page; calendar name "Fantasy Schedule"; refresh hint (`REFRESH-INTERVAL`/`X-PUBLISHED-TTL` 1 hour).
  - Use a maintained iCalendar library (e.g. `ical.js`) for parsing and recurrence/zone expansion rather than hand-rolling RRULE; it must run in both Node (Vitest) and Deno (Edge Functions). Edge Functions import the engine module directly so there is one implementation.
- **Time zone**: on sign-in, if `time_zone` is null, set it from `Intl.DateTimeFormat().resolvedOptions().timeZone`. Settings shows it with a select of IANA zones.
- **UI**:
  - Settings → new "Calendars" section (after Appearance): time zone; Linked calendars list (name, colour swatch, "Last synced …" or error, Sync now, Rename, Remove) and an "Add a calendar" dialog (name + address, with a hint for Google and iCloud); Calendar link card ("Add to calendar" webcal link, Copy link, Reset link with a confirm dialog). Reuse `Modal`, `ConfirmDialog` and error helpers.
  - My calendar (Availability) draws non-ignored imported entries in a new dedicated block colour token (light and dark), labelled with the calendar name; ignored ones drawn faded. Tapping an imported entry opens a small read-only dialog with Ignore / Count as busy.
- **Data layer**: new functions in the data module for linked calendars (list, add, rename, remove, syncNow), entries (list for me), ignore/unignore, calendar link (get-or-create, reset), and time zone (get/set).
- **ADR**: record "server-side calendar sync via Supabase Edge Functions and pg_cron" (first server code in a static-hosted app; alternatives were .ics upload/download and Google OAuth).

## Testing Decisions

- One seam, the existing engine seam (Vitest, node environment). Tests assert inputs → outputs only: feed text in, busy entries out; Events in, calendar text out (parsed back and compared, not string-snapshotted except for escaping/folding).
- `parseCalendar` cases: single timed entry in UTC, with TZID, and floating; conversion across a DST change; all-day skipped; TRANSPARENT and CANCELLED skipped; weekly RRULE with EXDATE and a moved RECURRENCE-ID; entries straddling the window edges clipped; garbage input → typed error; stable uids across two parses of the same text.
- `renderCalendar` cases: title formatting with and without Event title; notes and URL present; special characters escaped and long lines folded; round-trip through `parseCalendar` yields the same times in the same zone.
- Free-time precedence: extend the existing `freeFor` / engine tests so Linked calendar busy entries behave like blocks and extra free dates override them; ignored entries are excluded before they reach the engine.
- Prior art: `src/engine/engine.test.ts`, `calendar.test.ts`, `conflicts.test.ts`, `testProfiles.ts` helpers.
- Edge Functions, RLS and UI are checked end-to-end in a real browser against local Supabase (and `supabase/tests/rls-check.mjs` extended for the new tables: another user can't read a Linked calendar URL, entries or ignores), then once on hosted. No Deno unit tests.

## Out of Scope

- Reading or writing the phone calendar directly (needs a native app).
- Google/Microsoft OAuth calendar APIs, and .ics file upload or per-Event .ics download.
- All-day entries counting as busy; choosing per entry which ones count (beyond Ignore).
- Editing imported entries, or writing anything back to a Linked calendar.
- Exporting blocks or Free times; per-Group choice of which Events the Calendar link includes.
- Push sync more often than hourly; webhooks.
- Showing imported entry titles to groupmates.
- Per-Group time zones or showing Events in each viewer's own zone elsewhere in the app (the app stays wall-clock).

## Further Notes

- iPhone's built-in Calendar can't hand out a private address for an iCloud calendar; the hint must explain "Share calendar → Public calendar" (which makes it readable by anyone with the link) or using Google Calendar.
- Hosted Supabase free tier supports Edge Functions, `pg_cron` and `pg_net`; the hourly job's load is one fetch per Linked calendar per hour.
- Sign-in security is still a private-test design (ADR 0001/0002). Linked calendar URLs are sensitive, so this feature raises the stakes of the open "real sign-in security" decision; note it before sharing beyond friends.
- Glossary updated with Linked calendar and Calendar link (2026-12-11).
