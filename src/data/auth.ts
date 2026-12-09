import type { Session } from '@supabase/supabase-js'
import { supabase } from './client'

const INTENDED_PATH_KEY = 'fs.intendedPath'

/** Remember the hash route (e.g. "/join/abc") to resume after the magic link brings the user back. */
export function rememberIntendedPath(path: string) {
  localStorage.setItem(INTENDED_PATH_KEY, path)
}

/** Read and clear the remembered path. */
export function takeIntendedPath(): string | null {
  const p = localStorage.getItem(INTENDED_PATH_KEY)
  localStorage.removeItem(INTENDED_PATH_KEY)
  return p
}

/** Send a magic link. Returns to this origin + base path (the hash route is restored from localStorage). */
export async function sendMagicLink(email: string) {
  const redirectTo = window.location.origin + import.meta.env.BASE_URL
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
  })
  if (error) throw error
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function getSession(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  return data.session
}

export function onAuthChange(cb: (session: Session | null) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => cb(session))
  return () => data.subscription.unsubscribe()
}
