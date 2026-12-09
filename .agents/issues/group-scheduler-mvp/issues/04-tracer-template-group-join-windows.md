# 04: Tracer bullet: template, group, join, windows

**What to build:** The first end-to-end slice. A signed-in user adds weekly-template ranges with exact start/end time inputs (no drag yet), sees a home page listing their groups with a link to edit availability, creates a group, copies its join link, and a second user opens the link (signing in first if needed) and joins. The group page shows the member list and a ranked list of windows when everyone is free (date, start, end, length), filtered by a minimum-length slider kept only in component state. Data refreshes when the page loads or regains focus.

**Blocked by:** 02, 03

**Status:** done

- [x] Add, edit and delete weekly ranges. Overlapping or touching ranges merge.
- [x] Home lists the user's groups, with "Create group" and "Edit availability"
- [x] The join link works for signed-in users (instant) and signed-out users (sign in, then join)
- [x] Non-members can't see a group's members, availability or Events
- [x] The window list uses `groupWindows` over the next few weeks, soonest first. The slider filters it without saving.
- [x] Verified in a browser with two users at phone and desktop widths, with zero console errors
