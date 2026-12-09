# 11: Window list that keeps loading

**What to build:** The window list loads later windows as the user scrolls, with no fixed limit. It computes forward in chunks of a few weeks until a page is full, and stops after a long run of empty chunks with a "no more windows found in the next N months" message.

**Blocked by:** 04

**Status:** done

- [x] Scrolling to the end loads the next page
- [x] The empty-run cutoff shows the "next N months" message
- [x] Changing the slider resets paging correctly
- [x] The paging logic (chunking, cutoff) is unit-tested
