# 07: Hosted rollout

**What to build:** The live site and hosted Supabase run calendar sync: migrations applied, both Edge Functions deployed, hourly job scheduled with its secret, the Pages build deployed, and a live end-to-end check passed. Changes the live site, so it needs the user's go-ahead.

**Blocked by:** 01, 02, 03, 04, 05, 06

**Status:** ready-for-human

- [ ] New migrations applied on hosted (dashboard process from PROJECT_NOTES gotchas) and recorded in schema_migrations
- [ ] Edge Functions deployed; Calendar link function allows unauthenticated GET
- [ ] Hourly job scheduled on hosted with the service-role secret stored server-side
- [ ] Pages deployed; live E2E: link a calendar, busy time appears in Free times; Calendar link feed downloads and contains an Event
- [ ] PROJECT_NOTES updated
