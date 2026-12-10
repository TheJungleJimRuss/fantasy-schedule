---
status: approved (2026-12-09)
---

Status: ready-for-agent

# Layout redesign

## Problem Statement

On a phone, Fantasy Schedule feels like a website, not an app. Navigation sits in a top header that's out of thumb reach. A Group is one long scroll that stacks Members, Events, Free times, the Heatmap, the invite link, group settings and Leave, so finding the one thing you came for means scrolling past everything else. Home mixes a greeting, a groups list and an inline Create group form, and never shows what's coming up next.

## Solution

A phone-first app structure in the current look (warm off-white, dark ink, serif headings, deep teal):

- A **bottom tab bar** with icon and label (Groups · Availability · Profile) on every signed-in screen. Above 48rem wide it becomes a slim top bar with the same three destinations. Sign-in, display-name setup and the Join page have no bar.
- **Home (Groups)** shows your next 3 Events across all Groups first. Tapping one opens that Group's Events tab. Your Groups list sits below, and a "New group" button opens a dialog.
- A **Group** has a compact header (← back to Groups, group name) and a sticky tab row: **Events · Free times · Heatmap · Members**. Each tab has its own URL, Events is the default, and tabs are used at every screen width.
- **Events** with nothing upcoming shows a short prompt and a "Find a time" button that opens Free times. Booking from a Free time saves the Event and then switches to the Events tab.
- **Members** holds the member list, the invite link, group settings and Leave.
- **Availability** keeps its four sections (Weekly, Add-ons, Blocks, Calendar), restyled as a phone-friendly segmented control.

## User Stories

1. As a Member on a phone, I want the main navigation at the bottom of the screen, so that I can switch areas with my thumb.
2. As a Member, I want each bottom-bar item to show an icon and a label, so that I recognise destinations at a glance.
3. As a Member, I want the current destination marked in the bar (visibly and as the current page for screen readers), so that I know where I am.
4. As a Member on a laptop, I want the same three destinations in a slim top bar, so that the app feels natural on a wide screen.
5. As a Member, I want the bar to stay put while I scroll, so that navigation is always one tap away.
6. As a Member, I want page content never hidden behind the bottom bar or the phone's home indicator, so that I can reach the last item on every page.
7. As a new user signing in, I want a focused screen with no app navigation, so that I'm not distracted before I'm set up.
8. As a new user choosing my display name, I want a focused screen with no app navigation, so that I finish setup first.
9. As someone opening an invite link, I want a focused Join screen, so that joining is the only thing to do.
10. As a Member opening the app, I want Home to show my next 3 Events across all my Groups, so that I see what's coming without opening each Group.
11. As a Member, I want each upcoming Event on Home to show its day, time and Group name, so that I know when and with whom.
12. As a Member, I want to tap an upcoming Event on Home and land on that Group's Events tab, so that I can see its details.
13. As a Member with no upcoming Events, I want Home to say so plainly, so that an empty space doesn't look broken.
14. As a Member, I want my Groups listed on Home below the upcoming Events, so that I can open any Group quickly.
15. As a Member, I want a "New group" button that opens a dialog, so that creating a Group doesn't clutter Home.
16. As a Member creating a Group, I want to land in the new Group after creating it, so that I can invite friends right away.
17. As a Member with no Groups, I want Home to point me to "New group" or to ask for an invite link, so that I know how to start.
18. As a Member inside a Group, I want a compact header with a back arrow and the Group's name, so that I know where I am and can return to Groups.
19. As a Member inside a Group, I want tabs for Events, Free times, Heatmap and Members, so that each part of the Group is a short screen.
20. As a Member, I want the Group's tab row to stick under the header as I scroll, so that I can switch tabs from anywhere.
21. As a Member on a narrow phone, I want the tab row to fit or scroll sideways without wrapping, so that it stays one tidy row.
22. As a Member, I want a Group to open on Events by default, so that I see what's booked first.
23. As a Member, I want each tab to have its own address, so that Back moves between tabs and shared links open the right tab.
24. As a Member following an address with an unknown tab, I want to land on Events, so that a bad link still works.
25. As a keyboard or screen-reader user, I want the Group tabs announced as a section navigation with the current section marked, and reachable with Tab, so that they're usable without a mouse.
26. As a Member, I want the Events tab to list the Group's upcoming Events, so that I know the plan.
27. As a Member of a Group with no upcoming Events, I want a prompt with a "Find a time" button, so that I can go straight to booking.
28. As a Member, I want the Free times tab to list Free times grouped by day, as it does now, so that I can pick one.
29. As a Member who can book, I want booking a Free time to take me to the Events tab once it's saved, so that I can see that it worked.
30. As a Member, I want the Heatmap on its own tab with room to breathe, so that it's readable on a phone.
31. As a Member, I want the Members tab to list the Group's Members, so that I know who's in.
32. As the creator, I want the invite link and group settings on the Members tab, so that admin things are together and out of the way.
33. As a Member who isn't the creator, I want Leave on the Members tab, so that I can find it when I need it.
34. As a Member, I want Availability to show its four sections as a segmented control that fits a phone, so that I can switch sections easily.
35. As a Member, I want the weekly editor to keep working within the new frame (its own scroll box, sticky day headings, opening at 8 AM), so that the redesign doesn't break editing.
36. As a Member, I want my Profile reachable from the bar, so that I can change my display name or sign out.
37. As a Member on a phone, I want every page title to fit without horizontal scrolling, so that the app feels native.
38. As a Member using system dark mode or large text, I want the new navigation to stay readable and meet WCAG AA, so that it's accessible.

## Implementation Decisions

- **No data, engine or Supabase changes.** Home's upcoming Events use the existing "list my events" data call and the existing groups list for Group names.
- **App shell.** The signed-in layout (rendered by the auth gate) gets a new navigation component that replaces today's app header. It renders a fixed bottom bar on phones and a top bar from 48rem up: one component, switched by CSS. Destinations are Groups (home route), Availability and Profile (the settings route). Icons are small inline SVGs with `aria-hidden`; the label is the accessible name. The current item uses `aria-current="page"`, styled from that attribute with a shape (not colour alone) at 3:1 contrast or better. The viewport meta gains `viewport-fit=cover`. The bar pads itself by `env(safe-area-inset-bottom/left/right)` (top bar: `-top`), each item is at least 44×44px on coarse pointers (24px otherwise), and the root sets `scroll-padding-bottom` (top bar: `scroll-padding-top`) to the bar's height plus the inset, so focused elements never hide behind it. Page content gets matching bottom padding. No `overflow-x: hidden` on `html` or `body`.
- **Screens without navigation.** Sign-in, display-name setup and Join render without the bar. Join drops it because its route is marked as a focused screen in the layout, not because of a URL check.
- **Routing.** Group routes become `/g/:groupId/:tab?`, where the tab is one of `events | free | heatmap | members`. A missing or unknown tab shows Events. Tab changes are navigations (replace is not used), so Back moves between tabs. Old `/g/:groupId` links keep working.
- **Group page.** It splits into a Group shell (data loading, compact header, sticky tab row, booking dialog) and four tab panels that reuse today's sections: the events section, the free-times list, the heatmap section, and members + invite + group settings + leave. Because each tab changes the URL, the tab row is page navigation, not an ARIA tablist: a `<nav aria-label="Group sections">` of links, the current one marked with `aria-current="page"` and an underline drawn with a border on a pseudo-element (not colour alone, and not box-shadow or background, which forced-colours mode removes). The underline must not change the tab's size. The row stays a single line. When it doesn't fit, it scrolls sideways (`overflow-x: auto`, tabs `flex: none`, hidden scrollbar), and the current tab is scrolled into view with `scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' })`. Edge fades are optional polish.
- **Booking flow.** When the booking dialog saves, the Group reloads and navigates to its Events tab.
- **Empty Events.** The events section gains an empty state with a "Find a time" link to the Free times tab.
- **Home.** Order: upcoming Events (up to 3), then Your groups, then a "New group" button that opens the existing Modal with the name field and goes to the new Group's Events tab on success. The greeting heading is dropped or folded into the page title "Groups".
- **New pure helpers** (in the UI helpers module, beside the existing format helpers):
  - `nextEvents(events, now, limit)`: returns Events whose end is after `now`, sorted by start time, capped at `limit`.
  - `parseGroupTab(segment)`: returns the matching tab id, or `events` for a missing or unknown segment.
- **Availability.** Its sections are local state with no URL, so they stay a real ARIA tablist (current roving-tabindex code, selection follows focus). They're restyled as a full-width segmented control with a non-colour selected indicator driven by `aria-selected`. No behaviour change, and no `focusgroup` (it would need a polyfill).
- **New group dialog.** It reuses the existing native-`<dialog>` Modal (`showModal()`): named by its heading via `aria-labelledby`, `autofocus` on the name field, and no hand-rolled focus trap or Esc handling.
- **Theme.** All new tokens (bar height, safe-area padding) live in the theme stylesheet. The `body:has(...)` rules that widen today's header are replaced by the new shell's own width rules.
- The 150-line edit limit and the existing look (palette, serif headings, `.divider`) apply.

## Testing Decisions

- A good test checks behaviour through the public function only: given Events and a time, which come back. No React render tests and no new test tooling (per the user's choice).
- Unit tests (Vitest, `src/**/*.test.ts`, node environment) for `nextEvents` cover past, ongoing and future Events, ties, a limit larger than the list, and an empty list. Tests for `parseGroupTab` cover each valid tab, undefined, an empty string and an unknown value. Prior art: `format.test.ts` and `labels.test.ts`.
- The engine tests must stay green and untouched.
- Browser verification (web-runtime-verification, built-in browser pane, local dev server) at phone (375px), tablet (768px) and desktop widths checks: the bar's position and switch to a top bar, the current item, no content under the bar, sticky Group tabs, tab addresses and Back, unknown-tab fallback, the empty-Events "Find a time" link, booking then landing on Events, Home's upcoming Events linking to the right Group, the New group dialog, no bar on sign-in, name setup or Join, focused controls never hidden behind the bar (Tab through a long page), nothing overflowing at 320px, zero console errors and no horizontal overflow.

## Out of Scope

- Visual identity changes (palette, typography, ornament).
- Any change to scheduling logic, data access, RLS or the database.
- Events in the past or event history.
- Creator ownership transfer, deleting Groups, or sign-in security (ADR 0001 stands).
- A separate desktop layout for a Group (for example a side-by-side Free times + Heatmap view).
- Offline, installable or PWA behaviour.

## Further Notes

- Builds on the committed UI refresh (`.agents/issues/ui-refresh/`, commit 5d196ba). Its shared header is replaced. Its Free-times grouping, heatmap and availability-editor fixes are kept as-is.
- New vocabulary is recorded in `GLOSSARY.md` (Group, Member, Availability, Free time, Event, Heatmap). User-facing copy says "Free times", never "windows".
