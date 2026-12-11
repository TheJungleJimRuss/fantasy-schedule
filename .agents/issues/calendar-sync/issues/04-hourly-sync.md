# 04: Hourly sync and sync status

**What to build:** Every Linked calendar refreshes hourly without anyone opening the app, and Settings shows each one's "Last synced …" or the error from its last failed attempt, while busy time from the last good sync stays in place. See the spec's "Hourly schedule".

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Migration schedules an hourly job (pg_cron + pg_net) calling the sync function for all Linked calendars with the service role; the secret comes from a vault/setting, not committed
- [ ] The sync function's all-calendars mode isolates failures (one bad feed doesn't stop the rest)
- [ ] Settings shows relative last-synced time and, when the last attempt failed, the error in plain words
- [ ] Verified locally: break a feed URL, run the job, entries kept and error shown; fix it, error clears
