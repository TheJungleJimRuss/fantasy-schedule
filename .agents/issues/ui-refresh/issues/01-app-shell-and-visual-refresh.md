# 01: App shell and visual refresh

**What to build:** Spec items 1, 2, 3 and the shared parts of 8. A slim sticky header on every signed-in screen (app name links home; "Availability" and the profile on the right, current page marked with `aria-current`), replacing every "Back to home" link. Refresh `src/styles/theme.css`: white cards with a soft shadow on the off-white page, tighter type scale, clearer section headings, hover/pressed states, a disabled button style that looks disabled (grey), consistent button rows (links beside buttons line up). Home: one tappable card per group (name + next event), compact create-group form under the list.

**Blocked by:** None

**Status:** done

- [x] Header renders on Home, Group, Availability, Settings, Join; not on SignIn / DisplayName / loading
- [x] No "Back to home" links remain
- [x] Theme stays in `theme.css` tokens; same palette and fonts; AA contrast
- [x] Disabled buttons look disabled
- [x] Home cards are fully tappable; create-group form is compact
- [x] `npm run typecheck` and `npm test` pass
