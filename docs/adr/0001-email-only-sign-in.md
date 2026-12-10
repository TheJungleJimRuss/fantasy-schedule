# 1. Email-only sign-in, with no ownership check

Date: 2026-12-09
Status: Accepted

## Context

The MVP signed in with Supabase magic links (PKCE). On hosted Supabase this hit three problems:
the built-in mailer sends about 2 emails an hour to org members only, a PKCE link works only in
the browser that requested it, and a link works once, so anything that opens it first (a click in
another browser, a mail link scanner) makes it fail.

## Decision

The user types an email and is signed in at once, with no email sent. The app uses Supabase
password auth with a password derived from the email (`src/data/emailSignIn.ts`): sign-in is
tried first, and an unknown email gets a new account. "Confirm email" is turned off in the
Supabase project so sign-up returns a session.

## Consequences

- There is no security: anyone who types someone's email signs in as them and can change their
  groups, availability and events. Acceptable only while the app is a private test among friends.
- No emails, so no mailer rate limit and no custom SMTP needed for sign-in.
- Accounts made by magic link have no matching password; they need their password set in SQL
  (or the account deleted) to sign in this way.
- To add real security later, move to an emailed 6-digit code (`signInWithOtp` + `verifyOtp`) or
  real passwords; existing accounts keep their emails.
