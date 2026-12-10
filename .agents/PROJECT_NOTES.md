# Project notes

## Status
2026-12-09: Hosted Supabase set up (project `ifkoohbayfkolwavgpru`, us-west-2), migrations applied, Auth URLs and repo variables set, Pages on. Deployed via `pages.yml` (642c7b6, starter static.yml removed); the live home page loads with no errors. Signed-in live E2E pending (blocked by the email rate limit).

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
- Auth uses the PKCE flow (the implicit flow's hash tokens clash with the hash router): magic links must be opened in the browser that requested them.
- The join token isn't client-readable; only the creator gets it via `get_join_token`. `join_group` returns null for a bad token.
- The creator can't leave a group (no ownership transfer in the MVP). Nobody can delete a group (no delete RLS policy; migration `20261209020000_no_group_delete.sql`).
- Hosted Supabase: project ref `ifkoohbayfkolwavgpru` (free org "TheJungleJimRuss's Org"). Repo variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the publishable `sb_publishable_…` key; legacy anon keys retire in 2027).
- Calendar/time math lives in the engine (`src/engine/calendar.ts`, `time.ts`); UI uses `src/ui/Modal.tsx`, `src/ui/errors.ts`, `src/ui/format.ts`.

## Gotchas
- The repo path contains a space: quote it in shell commands.
- Repo is owned by TheJungleJimRuss (GitHub MCP account); local git/gh push as collaborator TheJungleJimRuss-Agent.
- Magic-link redirect URLs in Supabase must include the Pages URL and the local dev URL.
- Vitest only picks up `src/**/*.test.ts` (node environment).
- Supabase CLI 3.5 uses `supabase/config.jsonc` (not config.toml). RLS check: `node supabase/tests/rls-check.mjs`.
- Hosted migrations were applied in the dashboard SQL editor, with rows added to `supabase_migrations.schema_migrations` by hand, so `supabase db push` only applies newer files. Typing into the SQL editor mangles SQL (auto-indent and auto-close): set the Monaco model value and check its hash first.
- Hosted Supabase uses the built-in mailer: about 2 auth emails an hour, sent only to org members. Real users need custom SMTP. The magic link must be opened in the browser that requested it (PKCE); opening it in a mail app's browser silently fails. A magic link works once: if anything opens it first (a click elsewhere, a link scanner), the pasted copy gets `otp_expired`. Copy the link without clicking it. Auth error redirects (`?error=…#error=…`) are stripped in `src/boot.ts` before the hash router mounts, and SignIn shows the message.
- Local mail: Mailpit at http://127.0.0.1:54324.
- Playwright MCP is denied in `~/.claude/settings.json` (it opened focus-stealing windows); browser checks use the built-in browser pane.

## Next steps
- Open decisions: magic link only works in the requesting browser (PKCE); creator leave / ownership transfer.
- Ticket 12: commit and push `.github/workflows/pages.yml`, watch the Actions run, then the live end-to-end pass at 375px and 1280px.
