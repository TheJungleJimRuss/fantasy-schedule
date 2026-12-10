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
      throw new Error('This email has an older account that cannot sign in this way. Ask the app owner to reset it.')
    }
    throw signUp.error
  }
  if (!signUp.data.session) {
    throw new Error('Sign-up needs "Confirm email" turned off in Supabase.')
  }
}
