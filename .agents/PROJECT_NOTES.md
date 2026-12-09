# Project notes

## Status
2026-12-09: MVP (tickets 01–11) committed. Review fixes done on branch `review-fixes` (100 tests, build, RLS check pass), not yet committed. Ticket 12 (deploy) remains.

## Current goal
Group Scheduler MVP (spec and tickets in `.agents/issues/group-scheduler-mvp/`). All MVP features are built against local Supabase; next is committing the review fixes and the GitHub Pages + hosted Supabase deploy.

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
- Calendar/time math lives in the engine (`src/engine/calendar.ts`, `time.ts`); UI uses `src/ui/Modal.tsx`, `src/ui/errors.ts`, `src/ui/format.ts`.

## Gotchas
- The repo path contains a space: quote it in shell commands.
- Magic-link redirect URLs in Supabase must include the Pages URL and the local dev URL.
- Vitest only picks up `src/**/*.test.ts` (node environment).
- Supabase CLI 3.5 uses `supabase/config.jsonc` (not config.toml). RLS check: `node supabase/tests/rls-check.mjs`.
- Local mail: Mailpit at http://127.0.0.1:54324.
- Playwright MCP is denied in `~/.claude/settings.json` (it opened focus-stealing windows); browser checks use the built-in browser pane.

## Next steps
- Commit the review fixes on `review-fixes` once the user approves.
- Open decisions: magic link only works in the requesting browser (PKCE); creator leave / ownership transfer.
- Ticket 12: hosted Supabase project, Pages URL in Site URL and redirect URLs, VITE_BASE in the Pages build.
