# 07: Group heatmap

**What to build:** The engine's `heatmap(members, range, bucketMinutes)` and a heatmap calendar on the group page. It's browsable week by week with no end date, shaded by how many members are free, and tapping a cell shows who is free and who isn't. On desktop the heatmap and window list sit side by side. On phones they stack.

**Blocked by:** 04

**Status:** done

- [x] `heatmap` is exported and tested: a member counts as free in a bucket only if free for the whole bucket (including partial-bucket cases)
- [x] Week navigation with no end date
- [x] Shading scales with the free count and is distinguishable at WCAG AA. Includes a legend.
- [x] Tapping or focusing a cell shows who is free and busy, and is reachable by keyboard
- [x] Side by side on desktop, stacked on phones
