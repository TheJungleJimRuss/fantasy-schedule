# 03: Availability editor fixes

**What to build:** Spec item 7. Remove the duplicated instructions on the weekly template tab (keep one short line). Label a block covering the whole day "All day" instead of "until 12:00 AM". Hide "No free time starts on this day" when the day is covered by a block carried from the previous day. Scroll the day grid to 8 AM on open (scroll the grid's own container, or the window if the grid isn't a scroll box). Apply the 01 card/button style to the tabs and panels.

**Blocked by:** 01

**Status:** done

- [x] One instruction line per tab
- [x] Full-day blocks read "All day"
- [x] No misleading "No free time starts" note
- [x] Grid opens at 8 AM
- [x] `npm run typecheck` and `npm test` pass
