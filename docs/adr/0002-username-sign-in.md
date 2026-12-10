# 2. Username sign-in

Date: 2026-12-10
Status: Accepted (amends 0001)

## Context

Sign-in asked for an email (ADR 0001), but no email is ever sent, so an email adds nothing but
friction and exposes people's addresses.

## Decision

The user types a username (3–30 of `a-z 0-9 . _ -`, case ignored). Supabase auth still needs an
email, so a username maps to a hidden placeholder, `fs.user.<username>@example.com`
(`usernameToEmail` in `src/data/emailSignIn.ts`), with the password derived from it as in 0001.
Anything typed with an `@` is used as an email, so accounts made before this change still sign in.
The profile page can change the username. Supabase's `updateUser` holds an email change for
confirmation (and would change the password at once, locking the account out), so the rename runs
in a database function, `change_username` (migration `20261210000000_change_username.sql`), which
sets the new placeholder email and its derived password together; the app then signs in again.

## Consequences

- Still no security, as in 0001: anyone who types a username signs in as that person.
- A rename frees the old username; anyone can then claim it as a new account.
- The placeholder format lives in two places, `src/data/emailSignIn.ts` and the migration; change
  them together.
- example.com is reserved, so no mail can reach these addresses.
