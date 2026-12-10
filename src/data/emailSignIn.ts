import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Email-only sign-in (docs/adr/0001-email-only-sign-in.md): there is no check that the person owns
 * the email. The password is derived from the email, so the same email always reaches the same
 * account, and an unknown email gets a new account on the spot. Needs "Confirm email" off in
 * Supabase so sign-up returns a session without sending an email.
 */
export function emailOnlyPassword(email: string): string {
  return `fantasy-schedule:${normalizeEmail(email)}`
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

/**
 * Usernames sign in as a hidden placeholder email, since Supabase auth needs one (ADR 0002).
 * example.com is reserved, so no mail can ever reach it; hosted Supabase accepts it.
 */
const USERNAME_PREFIX = 'fs.user.'
const USERNAME_DOMAIN = '@example.com'
const USERNAME_RE = /^[a-z0-9_.-]{3,30}$/

/** The auth email for what the user typed: a username, or an email for an older account. */
export function usernameToEmail(raw: string): string {
  const typed = raw.trim().toLowerCase()
  if (typed.includes('@')) return normalizeEmail(typed)
  if (!USERNAME_RE.test(typed)) {
    throw new Error('A username is 3–30 letters, numbers, dots, dashes or underscores, with no spaces.')
  }
  return `${USERNAME_PREFIX}${typed}${USERNAME_DOMAIN}`
}

/** What to show as the signed-in account: the username, or the email for an older account. */
export function accountLabel(email: string | undefined): string {
  if (!email) return ''
  if (email.startsWith(USERNAME_PREFIX) && email.endsWith(USERNAME_DOMAIN)) {
    return email.slice(USERNAME_PREFIX.length, -USERNAME_DOMAIN.length)
  }
  return email
}

export type PasswordAuth = Pick<SupabaseClient['auth'], 'signInWithPassword' | 'signUp'>

export async function signInWithEmailUsing(auth: PasswordAuth, rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail)
  const password = emailOnlyPassword(email)
  const signIn = await auth.signInWithPassword({ email, password })
  if (!signIn.error) return
  if (signIn.error.code !== 'invalid_credentials') throw signIn.error

  const signUp = await auth.signUp({ email, password })
  if (signUp.error) {
    if (signUp.error.code === 'user_already_exists') {
      throw new Error('This is an older account that cannot sign in this way. Ask the app owner to reset it.')
    }
    throw signUp.error
  }
  if (!signUp.data.session) {
    throw new Error('Sign-up needs "Confirm email" turned off in Supabase.')
  }
}

/** The two calls a username change needs: the rename itself, then a fresh sign-in. */
export interface UsernameChanger {
  rename(username: string): Promise<{ error: { message: string; code?: string } | null }>
  signInWithPassword: PasswordAuth['signInWithPassword']
}

/**
 * Move the signed-in account to a new username. The rename runs in the database
 * (`change_username`, which also sets the derived password), because Supabase's updateUser holds
 * an email change for confirmation. A fresh sign-in then puts the new username in the session.
 */
export async function changeUsernameUsing(api: UsernameChanger, rawUsername: string): Promise<void> {
  if (rawUsername.includes('@')) throw new Error('Pick a username, not an email.')
  const email = usernameToEmail(rawUsername)
  const username = accountLabel(email)
  const renamed = await api.rename(username)
  if (renamed.error) {
    if (renamed.error.code === '23505') throw new Error('That username is taken.')
    throw new Error(renamed.error.message)
  }
  const signIn = await api.signInWithPassword({ email, password: emailOnlyPassword(email) })
  if (signIn.error) throw signIn.error
}
