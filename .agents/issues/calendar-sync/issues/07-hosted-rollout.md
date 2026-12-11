# 07: Hosted rollout

**What to build:** The live site and hosted Supabase run calendar sync: migrations applied, both Edge Functions deployed, hourly job scheduled with its secret, the Pages build deployed, and a live end-to-end check passed. Changes the live site, so it needs the user's go-ahead.

**Blocked by:** 01, 02, 03, 04, 05, 06

**Status:** ready-for-human

- [ ] New migrations applied on hosted (dashboard process from PROJECT_NOTES gotchas) and recorded in schema_migrations
- [ ] Edge Functions deployed; Calendar link function allows unauthenticated GET
- [ ] Hourly job scheduled on hosted with the service-role secret stored server-side
- [ ] Pages deployed; live E2E: link a calendar, busy time appears in Free times; Calendar link feed downloads and contains an Event
- [ ] PROJECT_NOTES updated

## Notes (from tickets 03–06)

- Apply migrations 20261211000000 … 20261211040000 in the dashboard SQL editor (enable pg_cron and pg_net first), adding rows to `supabase_migrations.schema_migrations`.
- Pick a long random `S`: `npx supabase secrets set CRON_SECRET=<S> --project-ref ifkoohbayfkolwavgpru`.
- Deploy: `npx supabase functions deploy sync-calendars --project-ref ifkoohbayfkolwavgpru` and `npx supabase functions deploy calendar-link --no-verify-jwt --project-ref ifkoohbayfkolwavgpru` (sync-calendars also has verify_jwt false in config; it checks callers itself).
- Vault: `select vault.create_secret('https://ifkoohbayfkolwavgpru.supabase.co','project_url');` and `select vault.create_secret('<S>','cron_secret');`.
- Test: `select public.sync_linked_calendars();` then `net._http_response` and `cron.job_run_details`.
- Optional `APP_URL` secret for calendar-link (defaults to the Pages URL).
