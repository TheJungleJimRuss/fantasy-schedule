---
status: approved (2026-12-09)
---

# UI/UX refresh

## Goal
Make the app quicker to read and use on phone and desktop, with a fresher look in the same palette (warm off-white, dark ink, serif headings, deep teal). No data, engine or Supabase changes.

## What was seen (live site, 2026-12-09)
- No shared header: every screen starts with a bare "Back to home" link. Home has a button beside a plain link that doesn't line up with it.
- Group page is one 6,000 px column on a phone. The creator's settings (group settings, reset join link, manage members) come *before* events, free times and the heatmap.
- Free times list: 20 cards, each "9:30 PM to 2:15 PM (Thu, Dec 10) · 16 h 45 min · Book". Overnight spans are hard to read, and nothing groups them by day.
- Heatmap week nav wraps onto two rows on a phone; the cells show a bare "1" with no meaning at a glance.
- Availability editor: the same instructions twice; full-day blocks are labelled "until 12:00 AM"; under each day it says "No free time starts on this day" even when the whole day is free; the grid is 24 h tall with no default scroll to the waking hours.
- Disabled primary buttons are a pale teal that reads as broken.

## Changes
1. **App shell** (every signed-in screen): a slim sticky header with the app name (links home), and on the right "Availability" and the profile. Replaces the "Back to home" links. The current page is marked.
2. **Visual refresh** (`theme.css` only, plus class names): white cards with a soft shadow on the off-white page, a tighter type scale, clearer section headings, stronger hover/pressed states, a disabled style that looks disabled (grey, not faded teal), and consistent button rows. Same colours and fonts; WCAG AA kept.
3. **Home**: group cards show the name, member count if available, and next event as one tappable card; "Create group" becomes a compact inline form under the list.
4. **Group page**, reordered: header (name + members) → Upcoming events → When everyone is free → Who is free (heatmap) → **Invite & settings** in a collapsed `<details>` section at the bottom (creator-only items inside; Leave group for others).
5. **Free times list**: grouped under day headings; each row is "9:30 PM → 2:15 PM next day" with the length as a chip and Book on the right; shows 5 by default with "Show more".
6. **Heatmap**: week nav on one row as ‹ This week › with the date range between; legend reads "0 free … all N free"; cells keep the counts.
7. **Availability editor**: drop the duplicated instructions; label all-day blocks "All day"; hide the misleading "No free time starts" note when the day is covered; scroll the grid to 8 AM on open.
8. **Mobile**: check every screen at 375 px: no horizontal overflow, tap targets ≥ 44 px, sticky header doesn't hide content, dialogs fit.

## Out of scope
New features, dark mode, routing changes, data or RLS changes, real sign-in security.

## Done when
- `npm run typecheck` and `npm test` pass.
- Every screen checked in the browser at 375, 768 and 1280 px with no console errors and no horizontal overflow; screenshots before and after for Home, Group and Availability.
