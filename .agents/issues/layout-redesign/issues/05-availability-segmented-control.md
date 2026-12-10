# 05: Availability segmented control

**What to build:** Availability's four sections (Weekly, Add-ons, Blocks, Calendar) show as a full-width, phone-friendly segmented control within the new app frame. Behaviour is unchanged: it stays an ARIA tablist with the current roving tabindex and selection follows focus. The weekly editor keeps its own scroll box, sticky day headings and 8 AM opening.

**Blocked by:** 01 (App navigation bar)

**Status:** ready-for-agent

- [ ] The segmented control fits one row at 320px without wrapping; each segment is at least 44px tall on coarse pointers
- [ ] The selected segment is styled from `aria-selected` with a non-colour indicator (border-based, so it survives forced colours) that doesn't change the segment's size
- [ ] The weekly editor still scrolls inside its box and isn't hidden behind the bottom bar
- [ ] Typecheck and tests green
