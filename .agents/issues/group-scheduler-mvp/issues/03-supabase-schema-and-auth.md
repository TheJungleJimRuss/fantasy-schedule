# 03: Supabase schema and magic-link auth

**What to build:** A local Supabase backend (Supabase CLI, `supabase start`), with migrations in the repo for every table in the spec (profiles, weekly_ranges, date_addons, blocks, groups, group_members, events) and all the RLS rules. A user can press a single "Sign in / Sign up" button, enter an email, follow the magic link (read from the local Inbucket/Mailpit), set a display name on first sign-in, change it later, stay signed in, and sign out. A typed data-access module wraps Supabase, with no time logic.

**Blocked by:** 01

**Status:** done

- [x] Migrations create every table, plus RLS: own availability is read/write; fellow members can read availability; group data and Events are readable by members only; Event writes need membership plus creator or the `any_member` policy; group settings and member removal are creator-only
- [x] Security-definer function `join_group(token)`
- [x] Security-definer function that returns only the busy intervals (no title or notes) of other-group Events for members of groups the caller shares
- [x] Magic-link sign-in works against local Supabase. Redirect URLs include the local dev URL.
- [x] First sign-in asks for a display name. It can be renamed later. Session persists. Sign out works.
- [x] The Supabase URL and anon key come from env vars, with a committed `.env.example`
