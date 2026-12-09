# 05: Drag timeline availability editor

**What to build:** Replace the plain range inputs with a day timeline: drag to sketch a range (snapping to 15 minutes), tap a range to type exact times to the minute, show ranges crossing midnight correctly, and copy one day's ranges to other weekdays. Works by touch on phones and with the keyboard.

**Blocked by:** 04

**Status:** done

- [x] Dragging creates a range that snaps to 15 minutes. Tapping opens exact-minute fields.
- [x] Ranges crossing midnight (e.g. Fri 8:00pm → Sat 1:30am) are drawn and saved correctly
- [x] Several ranges per day. Edit and delete. Overlapping ranges merge.
- [x] Copy a day to chosen weekdays
- [x] Ranges can be created and edited with keyboard-only controls, and are labelled for screen readers
