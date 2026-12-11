# 05: Imported entries on My calendar, with Ignore

**What to build:** My calendar shows the person's imported entries in a dedicated colour, labelled with the Linked calendar's name and the entry title (visible only to them). Tapping one opens a read-only dialog with Ignore / Count as busy. Ignored entries are drawn faded, don't count as busy for anyone, and stay ignored across syncs while they still exist in the feed. See the spec's "Schema" (ignored entries) and "UI".

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Migration: ignored entries table (owner read/write) keyed by Linked calendar and uid; sync prunes ignores whose uid vanished
- [ ] Busy-time path for groupmates excludes ignored entries
- [ ] New imported-entry colour token for light and dark themes; faded style for ignored
- [ ] Dialog shows calendar name, title, time; Ignore / Count as busy toggles
- [ ] Verified in the browser at 375 and 1440: ignore an entry and the Group's Free times change; resync keeps it ignored
