# 02: Group tabs with addresses

**What to build:** Opening a Group shows a compact header (← back to Groups, the Group's name) and a sticky section nav: Events · Free times · Heatmap · Members. Each section has its own address (`/g/:groupId/:tab`, tab one of `events | free | heatmap | members`), and Back moves between sections. A missing or unknown tab shows Events, and old `/g/:groupId` links keep working. Each section shows one of today's sections. Members holds the member list, invite link, group settings and Leave. See the spec's "Routing" and "Group page" decisions.

**Blocked by:** 01 (App navigation bar)

**Status:** ready-for-agent

- [ ] Pure helper `parseGroupTab(segment)` with Vitest tests: each valid tab, undefined, empty string and an unknown value (unknown → `events`)
- [ ] The Group shell owns data loading, the header, the section nav and the booking dialog; the four sections reuse the existing components
- [ ] The section nav is a `<nav aria-label="Group sections">` of links (not an ARIA tablist); current link has `aria-current="page"` and an underline drawn with a pseudo-element border that doesn't change its size
- [ ] Single row; when it overflows it scrolls sideways (hidden scrollbar), and the current link is scrolled into view with `container: 'nearest'`
- [ ] The header and nav stick below the top of the viewport while the section scrolls (and under the top bar on wide screens)
- [ ] Section changes push history (Back works); unknown tab falls back to Events
- [ ] Typecheck and tests green
