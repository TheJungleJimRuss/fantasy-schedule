# 02: Calendar reading in the engine

**What to build:** A pure engine function that turns the text of a phone calendar's iCal feed into the busy entries a Linked calendar contributes, in the person's time zone and within the horizon. It must run unchanged in Node (Vitest) and Deno (Edge Functions). See the spec's "Engine" and "Testing Decisions".

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] `parseCalendar(text, { timeZone, from, to })` returns entries with a stable uid (feed UID plus recurrence id), title, start and end as local wall-clock minutes (the engine's existing time representation)
- [ ] Uses a maintained iCalendar library for parsing, recurrence (RRULE, RDATE, EXDATE, RECURRENCE-ID overrides) and VTIMEZONE handling; no hand-rolled RRULE
- [ ] Skips all-day entries, TRANSP:TRANSPARENT and STATUS:CANCELLED; clips to the window
- [ ] Non-calendar input throws a typed error
- [ ] Vitest cases from the spec: UTC, TZID, floating, DST crossing, all-day/transparent/cancelled skipped, weekly RRULE with EXDATE and a moved occurrence, edge clipping, garbage input, uid stability
- [ ] No React or Supabase imports; typecheck and tests green
