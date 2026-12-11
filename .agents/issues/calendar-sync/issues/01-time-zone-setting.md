# 01: Time zone in Settings

**What to build:** Each person has a time zone. The first time they're signed in without one, it is set from their device. Settings gains a "Calendars" section (after Appearance) whose first part shows the time zone and lets them change it. See the spec's "Time zone" and "UI" decisions.

**Blocked by:** None (can start immediately)

**Status:** done

- [ ] Migration adds a nullable IANA time zone to profiles; owner can update it under existing profile RLS
- [ ] Signed-in app sets it from the device's resolved time zone when it is empty, once, without blocking render
- [ ] Settings → Calendars shows the zone with a select of IANA zones (searchable or grouped, usable at 375px); saving updates it
- [ ] Data-layer functions to get/set the time zone
- [ ] Theme tokens only, light and dark; typecheck and tests green
