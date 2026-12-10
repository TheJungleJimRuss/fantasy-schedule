# Notes archive

History of finished milestones, newest first. Read only when needed.

## 2026-12-09: Layout redesign (tickets 01–05)
- Replaced `AppHeader` with `AppNav` (bottom bar on phones, top bar on desktop); Group page split into four URL-addressed sections; Home reworked around upcoming Events; Availability sections as a segmented control.
- Verification fixes (1df7e09): Groups marked current inside a Group; `.plain` reset was overriding the desktop bar's centring; long segment labels wrap at 375px.
- Local test DB got a "Test party" group with one Event.

## 2026-12-09: Group Scheduler MVP deployed (ticket 12)
- Hosted Supabase project `ifkoohbayfkolwavgpru` set up through the dashboard; migrations applied in the SQL editor with history rows added by hand.
- GitHub Pages deploy via `.github/workflows/pages.yml` (642c7b6); starter `static.yml` removed.
- Magic-link sign-in failed live: the built-in mailer allows about 2 emails an hour, PKCE links work only in the requesting browser, and a link is single-use (something opened it first, so the paste got `otp_expired`). The resulting `#error=…` URL crashed the hash router; fixed in cb40beb (`src/boot.ts`).
- Switched to email-only sign-in with no ownership check (b7daf5b, ADR 0001); "Confirm email" off on hosted; the old magic-link account got the derived password via SQL.
- Live E2E passed at 375px and 1280px, including join and conflict with a test account `e2e-tester@example.com` (left the group; the account still exists in Supabase).
