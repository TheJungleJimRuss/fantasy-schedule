# 3. Server-side calendar sync

Date: 2026-12-11
Status: Accepted

## Context

People want their phone calendar's busy time counted (Linked calendars) and their Events on their
phone (Calendar link). A web page can't touch the phone's calendar, browsers can't fetch
third-party iCal addresses (no CORS), and a phone subscription needs a stable URL that serves
fresh data. Until now the app was a static Pages build talking straight to Supabase, with no server
code of its own.

## Decision

Add two Supabase Edge Functions: one fetches and parses Linked calendars into stored busy entries,
run hourly by `pg_cron` + `pg_net` and on "Sync now"; one serves a person's Calendar link
(`text/calendar`) by a random, resettable token. Parsing and rendering live in the pure engine and
are imported by the functions, so there is one implementation and it is unit-tested with Vitest.

Rejected: .ics file upload and per-Event .ics download (no server, but one-off snapshots that go
stale, and iPhone Calendar can't export .ics); Google Calendar OAuth (Google-only, app verification,
most work).

## Consequences

- The project now deploys functions and a cron job to hosted Supabase, not just migrations.
- Linked calendar addresses are secrets stored server-side; with today's username-only sign-in
  (ADR 0002) anyone who signs in as someone could read them. Real sign-in security matters more now.
- The engine module must run in both Node and Deno.
