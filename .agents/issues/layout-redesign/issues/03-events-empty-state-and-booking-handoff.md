# 03: Events empty state and booking hand-off

**What to build:** A Group with no upcoming Events shows a short prompt and a "Find a time" link to its Free times section. Booking a Free time saves the Event, reloads the Group and goes to the Events section, where the new Event is listed.

**Blocked by:** 02 (Group tabs with addresses)

**Status:** ready-for-agent

- [ ] Empty Events shows a plain-language prompt and a "Find a time" link to `/g/:groupId/free`
- [ ] Saving the booking dialog from Free times goes to the Events section and the new Event shows there
- [ ] Copy says "Free times", never "windows"
- [ ] Typecheck and tests green
