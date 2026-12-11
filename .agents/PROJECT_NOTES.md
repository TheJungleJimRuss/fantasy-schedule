# Project notes

## Status
2026-12-09: Layout redesign (spec `.agents/issues/layout-redesign/`, tickets 01–05) built, verified locally at 375/768/1440 and committed; not yet deployed. Group Scheduler MVP is live at https://thejunglejimruss.github.io/fantasy-schedule/ (hosted Supabase `ifkoohbayfkolwavgpru`); ticket 12 done, live E2E passed. History in `NOTES_ARCHIVE.md`.

## Current goal
Group Scheduler MVP (spec and tickets in `.agents/issues/group-scheduler-mvp/`). MVP built and deployed. Next goal not chosen yet.

## Active decisions
- Stack: Vite + React + TypeScript, static build deployed to GitHub Pages; Supabase (Postgres, Auth, RLS) accessed from the browser.
- Hash routing (`createHashRouter` in `src/router.tsx`), so no 404.html fallback is needed on Pages.
- Vite `base` comes from the `VITE_BASE` env var (default `/`); set it to the repo subpath for Pages builds.
- Dev backend: local Supabase via `npx supabase` + Docker.
- The scheduling engine (`src/engine/`) is pure TypeScript with no React or Supabase imports. It is the only unit-test seam (Vitest); RLS and UI are checked in a real browser.
- Layout: `src/engine/` (logic), `src/data/` (Supabase access), `src/routes/` (screens), `src/styles/theme.css` (all theme tokens).
- Look: faint lavender page, plum ink, system serif headings, system sans body, royal purple accent (`--color-accent`) with red highlights (`--color-highlight`: current nav item, today, everyone-free heatmap cells), `.divider` ornament. Mobile-first, WCAG AA.
- Colour scheme: light (above) and dark (deep aubergine, light purple and light red) token sets in theme.css; `:root[data-theme="dark"]` overrides, plus dark block colours. Preference System/Light/Dark in Settings → Appearance, stored in localStorage `fs.theme` (`src/ui/theme.ts`); an inline script in index.html sets `data-theme` before first paint. Use tokens, never hardcoded colours, so both schemes stay in step.
- Scripts: `npm run dev | build | typecheck | test` (`test` is `vitest run`).
- Times are wall-clock local minutes since the epoch (Date.UTC arithmetic, DST-safe); DB stores `timestamp without time zone`.
- Sign-in is by username, with no ownership check (ADRs `docs/adr/0001-email-only-sign-in.md`, `0002-username-sign-in.md`): a username maps to the hidden email `fs.user.<name>@example.com` and Supabase password auth uses a password derived from it (`src/data/emailSignIn.ts`). Typed emails still reach pre-username accounts. Username changes go through the `change_username` RPC (not `updateUser`, which waits for email confirmation); hosted needs migration `20261210000000_change_username.sql` applied (applied on hosted 2026-12-10). Needs "Confirm email" off in Supabase. Only fit for a private test. The PKCE client config and `src/boot.ts` (strips auth error redirects) remain from the magic-link era.
- The join token isn't client-readable; only the creator gets it via `get_join_token`. `join_group` returns null for a bad token.
- The creator can't leave a group (no ownership transfer in the MVP). Nobody can delete a group (no delete RLS policy; migration `20261209020000_no_group_delete.sql`).
- Hosted Supabase: project ref `ifkoohbayfkolwavgpru` (free org "TheJungleJimRuss's Org"). Repo variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the publishable `sb_publishable_…` key; legacy anon keys retire in 2027).
- Calendar/time math lives in the engine (`src/engine/calendar.ts`, `time.ts`); UI uses `src/ui/Modal.tsx`, `src/ui/errors.ts`, `src/ui/format.ts`.

- Signed-in screens share `AppNav` (rendered by AppGate): a fixed bottom bar below 48rem, a sticky top bar from 48rem. Routes with `handle: { focused: true }` (Join) hide it. Groups is `aria-current="true"` inside a Group.
- Group page is a shell with four sections, each its own URL `/g/:groupId/:tab?` (events, free, heatmap, members; `parseGroupTab` falls back to events). Section nav is a link nav, not an ARIA tablist; Availability keeps a real tablist styled as a segmented control.
- Home shows the next 3 Events (`nextEvents` in `src/ui/format.ts`), the groups list and a New group dialog. Booking jumps to the group's Events section.
- UI copy follows `GLOSSARY.md` (say "Free time", never "windows").
- Availability = free all the time minus blocks; extra free dates (add-ons) override blocks; Events win over everything (`freeFor` in `src/engine/intervals.ts`). The weekly template and its drag editor are gone (2026-12-09); the `weekly_ranges` table still exists but nothing reads it. Engine tests state free time via `freeWeekly` in `src/engine/testProfiles.ts`.
- Blocks have a `color` from a fixed palette (`BLOCK_COLORS` in `src/data/types.ts`, matching a DB check; CSS tokens per `data-color` in theme.css), shown on My calendar and in the blocks list. Applied on hosted 2026-12-10 and deployed.
- Time entry: every dialog (Events, one-off and weekly blocks, extra free dates) uses `src/ui/TimeRangeFields.tsx`: a date plus Start/End `TimeCombo` boxes (`src/ui/TimeCombo.tsx`, ARIA combobox). Times are exact to the minute: type "7:23p", "1923", "7" (a bare hour takes the half of the day nearest the start, or first after it for the end), or pick from a 15-min list that typing filters. End options show the length; changing the start keeps the length; "Ends on a later day" for multi-day ranges. Parsing and option math in `src/ui/timeOptions.ts` (tested). Weekly block weekdays are a row of initial pills. Booking defaults to the window start, at most 2 h.
- Free-times paging ends a window that stays open for `MAX_EMPTY_CHUNKS` chunks (about 6 months) at that horizon; Show more continues from there. Without this, an always-free group (no blocks) looped forever.
- Free-times list shows 5 Free times grouped by day, "Show more" pages in 10s (helpers in `src/ui/format.ts`).

## Gotchas
- The repo path contains a space: quote it in shell commands.
- Repo is owned by TheJungleJimRuss (GitHub MCP account); local git/gh push as collaborator TheJungleJimRuss-Agent.
- Vitest only picks up `src/**/*.test.ts` (node environment).
- Supabase CLI 3.5 uses `supabase/config.jsonc` (not config.toml). RLS check: `node supabase/tests/rls-check.mjs`.
- Hosted migrations were applied in the dashboard SQL editor, with rows added to `supabase_migrations.schema_migrations` by hand, so `supabase db push` only applies newer files. Typing into the SQL editor mangles SQL (auto-indent and auto-close): set the Monaco model value and check its hash first.
- Hosted Supabase's built-in mailer sends about 2 auth emails an hour, to org members only; that is why sign-in sends no email. Accounts created by the old magic link need their password set to the derived one (SQL on `auth.users` with `extensions.crypt`) before they can sign in.
- A first sign-in with a new username logs one expected 400 in the console (the sign-in attempt before sign-up).
- Local mail: Mailpit at http://127.0.0.1:54324.
- Local browser checks: `.claude/launch.json` has a `dev` config; a Vite server may already be running on 5173 (Vite's command lock refuses a second one).
- Playwright MCP is denied in `~/.claude/settings.json` (it opened focus-stealing windows); browser checks use the built-in browser pane.

## Next steps
- Open decisions: real sign-in security before sharing beyond friends (ADR 0001); creator leave / ownership transfer.
- Test account `e2e-tester@example.com` exists on hosted Supabase; delete it in the dashboard if unwanted.
