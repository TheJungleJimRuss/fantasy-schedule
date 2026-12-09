# 10: Group management

**What to build:** Members can leave a group. The creator can rename the group, remove members, change the booking policy ("Creator only" / "Any member") and reset the join link so that the old link stops working.

**Blocked by:** 04

**Status:** done

- [x] Leave group, after which the user no longer counts in windows
- [x] Creator-only: rename, remove member, booking policy, reset join token. Enforced by RLS as well as the UI.
- [x] An old join link fails with a clear message after a reset
