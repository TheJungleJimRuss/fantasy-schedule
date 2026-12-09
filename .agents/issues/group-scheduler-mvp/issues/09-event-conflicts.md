# 09: Event conflict warnings

**What to build:** The engine's `eventConflicts(event, members)`, and warnings shown on Event cards when a member is no longer free during a booked Event, naming who and when (e.g. "Sam is busy 7:00–8:15pm"). The Event stays booked. Adding a block that overlaps a booked Event warns and names the Event.

**Blocked by:** 06, 08

**Status:** done

- [x] `eventConflicts` is exported and tested: an Event doesn't conflict with itself; partial conflicts return the right sub-intervals
- [x] Event cards show per-member conflict warnings, and the Event stays booked
- [x] A block that overlaps a booked Event warns and names it, before or after saving
