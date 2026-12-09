# Spec: Group Scheduler MVP

Status: ready-for-agent

## Problem Statement

Getting a friend group together (a D&D campaign, a board-game night, a five-a-side team) means a long back-and-forth in a group chat: "Who's free Saturday?", "I can do after 7", "I'm away the 20th". Everyone's schedule has a regular weekly shape with exceptions, nobody can see the whole picture at once, and people in more than one group get double-booked. Existing polling tools make you re-enter availability for every poll and don't understand recurring commitments.

## Solution

A web app that works on phones and desktops, served from a link. Each person signs in with their email and keeps **one availability profile** that is shared by every group they belong to:

- A **weekly template** of exact, to-the-minute time ranges when they're usually free.
- **Date add-ons**: extra free time on one specific date.
- **Blocks**: time that is taken away from availability. A block is either one-off (with a label, and it can span several days) or weekly (repeating on chosen weekdays).

A group page combines everyone's availability. It shows a **ranked list of windows when every member is free**, filtered by a minimum-length slider, alongside a **heatmap calendar** of how many members are free at each time. Members with permission book a window as an **Event**, which can have an optional title and notes. A booked Event automatically blocks those members' time in their other groups. If a member later becomes busy during a booked Event, the Event shows a warning.

The app isn't specific to D&D. Its style is clean with a very light fantasy touch.

## User Stories

### Accounts and profile
1. As a new visitor, I want a single "Sign in / Sign up" button, so that I don't have to work out whether I already have an account.
2. As a visitor, I want to enter my email and receive a sign-in link, so that I never need a password.
3. As a first-time user, I want to be asked for a display name after signing in for the first time, so that my groups know who I am.
4. As a user, I want to change my display name later, so that I can fix typos or use a nickname.
5. As a user, I want to stay signed in on my device until I sign out, so that I don't have to request a link every visit.
6. As a user, I want to sign out, so that I can use a shared device safely.
7. As a user on a second device, I want to sign in with the same email and see the same profile, so that my availability follows me.

### Home
8. As a signed-in user, I want a home page listing my groups, so that I can jump into any of them.
9. As a signed-in user, I want each group on the home page to show its next booked Event, so that I can see what's coming up at a glance.
10. As a signed-in user, I want a link from home to edit my availability, so that I can update it without opening a particular group.
11. As a signed-in user, I want a "Create group" action on the home page, so that I can start a new group.

### Groups and membership
12. As a user, I want to create a group with a name, so that I can start scheduling with friends.
13. As a group creator, I want a shareable join link for the group, so that I can invite friends through any chat app.
14. As an invited friend who isn't signed in, I want the join link to sign me in or up and then add me to the group, so that joining takes one flow.
15. As a signed-in friend, I want opening the join link to add me to the group straight away, so that joining is instant.
16. As a member, I want to see the group's member list, so that I know whose availability is being counted.
17. As a member, I want to leave a group, so that it stops counting me.
18. As a group creator, I want to remove a member, so that people who left the group don't block every window.
19. As a group creator, I want to rename the group, so that the name stays accurate.
20. As a group creator, I want a setting for who can book Events, either "Creator only" (the default) or "Any member", so that each group can choose how much control the organiser keeps.
21. As a group creator, I want to reset the join link, so that a link that was shared too widely stops working.
22. As a non-member, I want to be unable to see a group's members, availability or Events, so that groups stay private.

### Weekly availability template
23. As a user, I want to add time ranges to each weekday of my weekly template, so that I can describe when I'm usually free.
24. As a user, I want to sketch a range by dragging on a day timeline that snaps to 15 minutes, so that entering it is quick.
25. As a user, I want to tap a range and type exact start and end times to the minute, so that I can be precise (e.g. 6:47pm–11:15pm).
26. As a user, I want a range to be able to cross midnight (e.g. Friday 8:00pm to Saturday 1:30am), so that late-night plans are possible.
27. As a user, I want several ranges on the same day, so that I can be free in the morning and again in the evening.
28. As a user, I want to edit and delete ranges, so that I can keep my template current.
29. As a user, I want overlapping or touching ranges I enter to merge, so that my availability stays tidy.
30. As a user, I want to copy one day's ranges to other weekdays, so that I don't have to enter the same evening five times.

### Date add-ons
31. As a user, I want to add extra free time on a specific date, so that a one-off day off shows up.
32. As a user, I want to edit and delete date add-ons, so that I can correct them.
33. As a user, I want date add-ons to also support exact minutes and crossing midnight, so that they behave like my weekly ranges.

### Blocks
34. As a user, I want to add a one-off block with a start, an end and a label, so that commitments like "Dentist" or "Work trip" remove availability.
35. As a user, I want a one-off block to be able to span several days, so that a trip is one entry rather than many.
36. As a user, I want to add a weekly block on one or more weekdays with a start and end time and a label, so that commitments like "Bowling, Mon and Wed 7:00–9:30pm" repeat automatically.
37. As a user, I want weekly blocks to be able to cross midnight, so that night shifts work.
38. As a user, I want to edit and delete blocks, so that I can keep them current.
39. As a user, I want blocks to always win over my weekly template and date add-ons, so that being busy always removes time.
40. As a user, I want my blocks to apply in every group I'm in, so that I only enter them once.
41. As a user adding a block that overlaps an Event I'm booked into, I want a warning that names the Event, so that I know I'm creating a conflict.

### Seeing my own availability
42. As a user, I want a calendar view of my combined availability (template, plus add-ons, minus blocks, minus booked Events), so that I can check it's right.
43. As a user, I want my booked Events from all groups to appear as busy time in my view, so that I can see why time is missing.

### Finding a time
44. As a member, I want a ranked list of upcoming windows when every member is free, soonest first, so that I can pick a time quickly.
45. As a member, I want each window to show its date, start, end and length, so that I can judge it.
46. As a member, I want a minimum-length slider that filters the list, so that short gaps don't clutter it.
47. As a member, I want the slider setting to be personal and not change what other members see, so that I can explore freely.
48. As a member, I want the window list to keep loading later windows as I scroll, with no fixed limit on how far ahead, so that I can plan far ahead.
49. As a member, I want a heatmap calendar that I can browse week by week with no end date, so that I can see the overall pattern.
50. As a member, I want the heatmap shaded by how many members are free, so that near-misses are visible.
51. As a member, I want to tap a heatmap time and see who is free and who isn't, so that I can ask the right person to move something.
52. As a member, I want windows to treat a member's Events in other groups as busy, so that we don't suggest times when someone is already committed.
53. As a member, I want changes other members make to their availability to show up when I reload, so that results stay current.

### Events
54. As a member with booking permission, I want to book a window from the list as an Event, so that the group has a plan.
55. As a member with booking permission, I want to choose a start and end inside a window rather than taking the whole window, so that the Event is only as long as we need.
56. As a member with booking permission, I want to add an optional title to the Event, so that it has a name (e.g. "Session 12: The Sunken Keep").
57. As a member with booking permission, I want to add optional notes to the Event, so that I can share details (e.g. "Bring snacks").
58. As a member, I want an Event without a title to be shown by its date and time, so that the card still makes sense.
59. As a member with booking permission, I want to edit an Event's time, title and notes, so that I can move or update it.
60. As a member with booking permission, I want to cancel an Event, so that the group knows it isn't happening.
61. As a member without booking permission, I want to see Events without booking, edit or cancel controls, so that I'm not confused by actions I can't take.
62. As a member, I want the group page to show upcoming Events, soonest first, so that I know what's planned.
63. As a member, I want past Events to drop out of the upcoming list, so that the page stays focused.
64. As a member, I want a booked Event to count as busy time for me in every other group I'm in, so that I can't be double-booked.
65. As a member, I want an Event card to warn when a member is no longer free during it, naming who and when (e.g. "Sam is busy 7:00–8:15pm"), so that the group can decide whether to move it.
66. As a member, I want an Event to stay booked even when a conflict appears, so that one change doesn't silently cancel the plan.

### Look and usability
67. As a phone user, I want every screen to work well on a small touchscreen, so that I can update availability on the go.
68. As a desktop user, I want the heatmap and list shown side by side, so that I can use the extra space.
69. As any user, I want a clean, readable interface with a light fantasy touch, so that it feels friendly without being niche.
70. As any user, I want keyboard and screen-reader access to forms and lists, so that everyone can use the app.

## Implementation Decisions

**Stack and hosting**
- React, Vite and TypeScript, built as a static app and deployed to GitHub Pages.
- Supabase provides Postgres, Auth and row-level security. The app talks to Supabase directly from the browser, and security comes from row-level security (RLS) rules.
- Routing has to work on GitHub Pages, either with hash routing or with a 404.html that falls back to the app.
- The Supabase magic-link redirect URLs must include the GitHub Pages URL and the local dev URL.

**Time model**
- There is one time zone for the whole app: the browser's local zone. All data is stored as wall-clock times in that zone. Weekly ranges store a weekday, a start time in minutes after midnight, and a length in minutes. One-off items store start and end as local datetimes.
- Times are precise to the minute. Ranges are half-open (start inclusive, end exclusive). A length can push a range past midnight into the next day.
- Precedence when working out free time: (weekly template ∪ date add-ons) − (one-off blocks ∪ weekly blocks ∪ the person's Events in every group).

**Modules**
1. **Scheduling engine** (pure TypeScript, with no React or Supabase dependencies). This is the deep module that holds all the time logic. Its interface:
   - `freeIntervals(profile, range)`: takes one person's template, add-ons, blocks and Events, and returns their free intervals within a date range as a sorted, merged list.
   - `groupWindows(members, range, minLength)`: returns the intervals when every member is free that are at least `minLength` long, sorted by start. Callers fetch further date ranges to page through windows indefinitely.
   - `heatmap(members, range, bucketMinutes)`: returns, for each time bucket, the number of members free plus the free and busy member ids. It's used for drawing and for tap-to-see-who. The count stays exact to the minute, because a member only counts as free in a bucket if they're free for the whole bucket. The UI chooses the bucket size.
   - `eventConflicts(event, members)`: returns, for each member, the sub-intervals of the Event when that member isn't free. The member's own Event is left out when checking.
   - Interval helpers (normalise, merge, subtract, intersect, expand weekly to concrete dates) stay internal.
2. **Data access layer**: typed functions over Supabase that load a group's members along with their full availability data for a date range, and that run create, update and delete for profiles, ranges, add-ons, blocks, groups, memberships and Events. It has no time logic.
3. **UI**: screens for sign-in, display-name setup, home, the availability editor (weekly template, add-ons and blocks on a drag timeline with editing to the minute), the group page (window list with slider, heatmap, Events, members, settings) and Event booking and editing.

**Schema (Supabase)**
- `profiles`: id (= auth user id), display_name.
- `weekly_ranges`: profile_id, weekday, start_minute, duration_minutes.
- `date_addons`: profile_id, starts_at, ends_at (local datetimes).
- `blocks`: profile_id, label, kind (`once` | `weekly`). For `once`: starts_at, ends_at. For `weekly`: weekdays (array), start_minute, duration_minutes.
- `groups`: id, name, creator_id, booking_policy (`creator_only` | `any_member`), join_token.
- `group_members`: group_id, profile_id, joined_at.
- `events`: id, group_id, starts_at, ends_at, title (nullable), notes (nullable), created_by.
- RLS rules:
  - A user reads and writes only their own availability rows.
  - Members of a group can read their fellow members' availability rows, so that windows can be computed.
  - Group data and Events can be read only by members.
  - Creating, editing and cancelling an Event requires membership plus either being the creator or the group's `any_member` policy.
  - Group settings and member removal are for the creator only.
  - Joining needs a matching `join_token`, checked by a security-definer function.
- Cancelling an Event deletes it (no history is kept in the MVP).
- An Event blocks a member in other groups by membership: every member of the Event's group at the time of the check is treated as attending. There's no RSVP in the MVP.
- A member must be able to read Events from other groups that affect a fellow member's availability, without seeing the other group's details. A security-definer function will return only the busy intervals (no title or notes) of Events belonging to the members of a group the caller shares with them.

**Interactions**
- Drag on the day timeline snaps to 15 minutes. Tapping a range opens exact-time fields.
- The window list is paged by date range: the app computes forward in chunks of a few weeks until the page is full, and stops after a long run of empty chunks with a "no more windows found in the next N months" message.
- The minimum-length slider lives in component state and is never saved.
- Data refreshes when the page loads or regains focus. Live push updates aren't part of the MVP.

**Look**
- A neutral, clean layout with a very light fantasy touch: warm off-white background, serif headings and a subtle ornamental accent. No heavy textures or imagery. The design is mobile-first and meets WCAG AA contrast.

## Testing Decisions

- **One seam: the scheduling engine.** It gets heavy unit tests (Vitest) against its public functions only (`freeIntervals`, `groupWindows`, `heatmap`, `eventConflicts`), with plain data in and plain data out. The tests check observable results, not internal helpers.
- Cases to cover:
  - ranges crossing midnight
  - weekly ranges and blocks that span weekday boundaries
  - multi-day one-off blocks
  - several weekdays on one weekly block
  - add-ons overlapping the template
  - blocks overlapping add-ons
  - touching ranges merging, with half-open edges
  - minimum length filtering exactly at the boundary
  - a member with no availability, which gives no windows
  - an Event in another group blocking a member
  - an Event not conflicting with itself
  - partial conflicts naming the right sub-intervals
  - heatmap buckets where a member is free for only part of the bucket
  - DST transition days in the local zone, where the time model must not produce off-by-an-hour ranges
- **Not unit-tested**: Supabase RLS and the UI. They're checked by running the app in a real browser (sign in, join, set availability, book an Event, see a conflict) at phone and desktop widths, with zero console errors, as in the `web-runtime-verification` skill.
- Prior art: none. This is a new project.

## Out of Scope

- Notifications of any kind (email, push, Discord).
- Calendar export (.ics) and calendar import (Google Calendar or other external calendars).
- Multiple time zones.
- Sign-in with passwords, Google or other OAuth providers.
- RSVPs and per-Event attendance. Every member is assumed to attend.
- Optional or required member roles and quorum. Every member must be free.
- Blocks that repeat in other patterns, such as every other week or monthly.
- Saved minimum length per group.
- Live real-time updates.
- Event history and recurring Events.
- Per-group themes, colours or custom names for Events.

## Further Notes

- The app is generic group scheduling. The project folder is named "Fantasy Schedule", but nothing in the app is D&D-specific.
- The repo needs initialising first: git, the Vite scaffold, a Supabase project, and the GitHub Pages deployment.
- The Supabase free tier pauses inactive projects. That's acceptable for a friend group, but worth noting.
- Recommended first tracer-bullet slice: sign in, set a weekly template, create a group, join through the link, and see the window list. Blocks, the heatmap, Events and conflicts come after.
