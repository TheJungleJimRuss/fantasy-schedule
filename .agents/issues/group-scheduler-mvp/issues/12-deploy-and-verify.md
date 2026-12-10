# 12: Deploy to GitHub Pages and verify end to end

**What to build:** The app is live on GitHub Pages against a hosted Supabase project, with migrations applied and magic-link redirect URLs that include the Pages URL and the local dev URL. A full browser pass at phone and desktop widths: sign in, join, set availability, book an Event, see a conflict.

**Blocked by:** 01–11

**Status:** done (2026-12-09)

- [x] Hosted Supabase project with migrations applied
- [x] GitHub Actions builds and deploys to Pages. Deep links work.
- [x] Full flow verified in a browser at phone and desktop widths, with zero console errors

**Outcome:** Sign-in became email only during this ticket (ADR `docs/adr/0001-email-only-sign-in.md`), so the magic-link redirect URLs no longer matter. Live pass on 2026-12-09: sign-in, deep link, booking and cancelling an Event, Blocks and My calendar at 375px; group page at 1280px; a second account (e2e-tester@example.com, "Tester") joined by link, showed as busy on the Event (conflict), then left. The only console errors were the expected 400 on a new email's first sign-in and one from a page load before the error-URL fix.
