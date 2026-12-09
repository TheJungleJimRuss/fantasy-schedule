# 02: Scheduling engine: freeIntervals and groupWindows

**What to build:** The pure-TypeScript scheduling engine (no React or Supabase imports). It turns one person's weekly template, date add-ons, blocks and Events into free intervals, and turns several members into the windows when everyone is free. Interval helpers (normalise, merge, subtract, intersect, expand weekly ranges to dates) stay internal. Only `freeIntervals(profile, range)` and `groupWindows(members, range, minLength)` are exported for this ticket. Types for profile, ranges, blocks and Events match the spec's schema.

**Blocked by:** 01

**Status:** done

- [x] Precedence: (template ∪ add-ons) − (one-off blocks ∪ weekly blocks ∪ Events)
- [x] Wall-clock local time, precise to the minute, half-open intervals, sorted and merged output
- [x] Vitest covers: ranges crossing midnight; weekly ranges and blocks across weekday boundaries; multi-day one-off blocks; several weekdays on one weekly block; add-ons overlapping the template; blocks overlapping add-ons; touching ranges merging; minimum length exactly at the boundary; a member with no availability gives no windows; an Event in another group blocks a member; DST transition days give no off-by-an-hour ranges
- [x] Tests use only the public functions
