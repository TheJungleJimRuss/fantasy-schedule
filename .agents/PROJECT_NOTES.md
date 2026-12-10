# Project notes

## Status
2026-12-09: Hosted Supabase set up (project `ifkoohbayfkolwavgpru`, us-west-2), migrations applied, Auth URLs and repo variables set, Pages on. Deployed via `pages.yml` (642c7b6, starter static.yml removed); the live home page loads with no errors. Sign-in switched to email only (no email sent); signed-in live E2E pending.

## Current goal
Group Scheduler MVP (spec and tickets in `.agents/issues/group-scheduler-mvp/`). All MVP features are built against local Supabase; next is the GitHub Pages + hosted Supabase deploy.

## Active decisions
- Stack: Vite + React + TypeScript, static build deployed to GitHub Pages; Supabase (Postgres, Auth, RLS) accessed from the browser.
- Hash routing (`createHashRouter` in `src/router.tsx`), so no 404.html fallback is needed on Pages.
- Vite `base` comes from the `VITE_BASE` env var (default `/`); set it to the repo subpath for Pages builds.
- Dev backend: local Supabase via `npx supabase` + Docker.
- The scheduling engine (`src/engine/`) is pure TypeScript with no React or Supabase imports. It is the only unit-test seam (Vitest); RLS and UI are checked in a real browser.
- Layout: `src/engine/` (logic), `src/data/` (Supabase access), `src/routes/` (screens), `src/styles/theme.css` (all theme tokens).
- Look: warm off-white, dark ink, system serif headings, system sans body, deep teal accent, `.divider` ornament. Mobile-first, WCAG AA.
- Scripts: `npm run dev | build | typecheck | test` (`test` is `vitest run`).
- Times are wall-clock local minutes since the epoch (Date.UTC arithmetic, DST-safe); DB stores `timestamp without time zone`.
- Sign-in is email only, with no ownership check (ADR `docs/adr/0001-email-only-sign-in.md`): Supabase password auth with a password derived from the email (`src/data/emailSignIn.ts`). Needs "Confirm email" off in Supabase. Only fit for a private test. The PKCE client config and `src/boot.ts` (strips auth error redirects) remain from the magic-link era.
- The join token isn't client-readable; only the creator gets it via `get_join_token`. `join_group` returns null for a bad token.
- The creator can't leave a group (no ownership transfer in the MVP). Nobody can delete a group (no delete RLS policy; migration `20261209020000_no_group_delete.sql`).
- Hosted Supabase: project ref `ifkoohbayfkolwavgpru` (free org "TheJungleJimRuss's Org"). Repo variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the publishable `sb_publishable_…` key; legacy anon keys retire in 2027).
- Calendar/time math lives in the engine (`src/engine/calendar.ts`, `time.ts`); UI uses `src/ui/Modal.tsx`, `src/ui/errors.ts`, `src/ui/format.ts`.

## Gotchas
- The repo path contains a space: quote it in shell commands.
- Repo is owned by TheJungleJimRuss (GitHub MCP account); local git/gh push as collaborator TheJungleJimRuss-Agent.
- Vitest only picks up `src/**/*.test.ts` (node environment).
- Supabase CLI 3.5 uses `supabase/config.jsonc` (not config.toml). RLS check: `node supabase/tests/rls-check.mjs`.
- Hosted migrations were applied in the dashboard SQL editor, with rows added to `supabase_migrations.schema_migrations` by hand, so `supabase db push` only applies newer files. Typing into the SQL editor mangles SQL (auto-indent and auto-close): set the Monaco model value and check its hash first.
- Hosted Supabase's built-in mailer sends about 2 auth emails an hour, to org members only; that is why sign-in sends no email. Accounts created by the old magic link need their password set to the derived one (SQL on `auth.users` with `extensions.crypt`) before they can sign in.
- A first sign-in with a new email logs one expected 400 in the console (the sign-in attempt before sign-up).
- Local mail: Mailpit at http://127.0.0.1:54324.
- Playwright MCP is denied in `~/.claude/settings.json` (it opened focus-stealing windows); browser checks use the built-in browser pane.

## Next steps
- Open decisions: real sign-in security before sharing beyond friends (ADR 0001); creator leave / ownership transfer.
- Ticket 12: commit and push `.github/workflows/pages.yml`, watch the Actions run, then the live end-to-end pass at 375px and 1280px.
