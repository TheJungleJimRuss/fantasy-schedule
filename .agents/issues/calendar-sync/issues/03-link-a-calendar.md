# 03: Link a calendar and Sync now

**What to build:** In Settings → Calendars a person adds a Linked calendar (name + private address), sees it listed, can rename or remove it, and taps "Sync now". The sync function fetches and parses it and stores its busy entries, which then count as that person's busy time everywhere groupmates look (Free times, Heatmap, conflict warnings), with extra free dates still overriding them. See the spec's "Server side", "Schema" and "Busy time for groupmates".

**Blocked by:** 01, 02

**Status:** ready-for-agent

- [ ] Migration: Linked calendars and their entries tables with owner-only RLS; the address is never readable by anyone else; only the sync function writes entries
- [ ] Sync Edge Function: authenticated "Sync now" for one of the caller's Linked calendars; webcal→https; timeout and size cap; parses with the engine function using the owner's time zone; replaces that calendar's entries in one step; records last-synced time; on failure keeps entries and records the error
- [ ] Busy-time path for groupmates includes this person's entries (times only, no titles); removing a Linked calendar removes its entries
- [ ] Settings: list, Add dialog (name, address, hint for Google secret address and iCloud public link; rejects non http/https/webcal), Rename, Remove (confirm), Sync now with busy state
- [ ] Engine/free-time tests show imported busy entries behave like blocks and extra free dates override them
- [ ] RLS check script extended: another user can't read the address or entries
- [ ] Verified locally in the browser with a real-looking .ics served locally: busy time shows up in a Group's Free times
