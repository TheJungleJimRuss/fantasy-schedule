import type { Session } from '@supabase/supabase-js'
import { supabase } from './client'
import { signInWithEmailUsing } from './emailSignIn'

const INTENDED_PATH_KEY = 'fs.intendedPath'

/** Remember the hash route (e.g. "/join/abc") to resume once the user is signed in. */
export function rememberIntendedPath(path: string) {
  localStorage.setItem(INTENDED_PATH_KEY, path)
}

/** Read and clear the remembered path. */
export function takeIntendedPath(): string | null {
  const p = localStorage.getItem(INTENDED_PATH_KEY)
  localStorage.removeItem(INTENDED_PATH_KEY)
  return p
}

export function signInWithEmail(email: string): Promise<void> {
  return signInWithEmailUsing(supabase.auth, email)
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
