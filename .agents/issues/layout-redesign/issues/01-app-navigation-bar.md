# 01: App navigation bar

**What to build:** Every signed-in screen shows the app navigation (Groups · Availability · Profile, with an icon and a label each) as a fixed bar at the bottom on phones and a slim top bar from 48rem wide. It replaces today's header. Sign-in, display-name setup and the Join page show no bar. See the spec's "App shell" and "Screens without navigation" decisions.

**Blocked by:** None (can start immediately)

**Status:** done

- [ ] One navigation component renders the bottom bar below 48rem and the top bar from 48rem (switched by CSS); the old header and its `body:has(...)` width rules are gone
- [ ] Items: Groups (home), Availability, Profile (settings); inline SVG icons with `aria-hidden`, the label is the accessible name
- [ ] Current item has `aria-current="page"` and a non-colour indicator at 3:1 contrast or better
- [ ] Viewport meta has `viewport-fit=cover`; the bar pads by the safe-area insets; items are at least 44×44px on coarse pointers
- [ ] The root `scroll-padding-bottom` (top bar: `-top`) and the page's bottom padding clear the bar, so the last content and focused controls are never hidden
- [ ] No bar on sign-in, display-name setup or Join (Join opts out through route config, not a URL check)
- [ ] Look unchanged otherwise (palette, serif headings); typecheck and tests green; no overflow at 320px
