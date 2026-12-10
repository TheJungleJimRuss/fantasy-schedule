# 02: Group page order, free times list, heatmap

**What to build:** Spec items 4, 5 and 6. Group page order: name + members → Upcoming events → When everyone is free → Who is free (heatmap) → a collapsed `<details>` "Invite & settings" at the bottom holding invite link, group settings, reset link, manage members and leave group. Free times grouped under day headings; each row "9:30 PM → 2:15 PM next day" (or "→ 7:00 PM Mon" when more than one day later), length as a chip, Book on the right; 5 shown by default with "Show more" (which also triggers the existing load-more paging when needed). Heatmap week nav on one row: ‹ button, "This week"/date range, › button; legend "0 free … all N free".

**Blocked by:** 01

**Status:** done

- [x] Order as above; settings collapsed by default
- [x] Free times grouped by day with readable overnight labels
- [x] Heatmap nav fits one row at 375 px
- [x] `npm run typecheck` and `npm test` pass
