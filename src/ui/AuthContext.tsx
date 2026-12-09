import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getProfile, getSession, onAuthChange, updateDisplayName, type Profile } from '../data'

interface AuthState {
  /** True until the stored session (and profile) have been read. */
  loading: boolean
  session: Session | null
  profile: Profile | null
  /** Surfaced when the profile could not be loaded. */
  error: string | null
  saveDisplayName: (name: string) => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [sessionLoaded, setSessionLoaded] = useState(false)
  const [profileLoaded, setProfileLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    getSession()
      .then((s) => live && setSession(s))
      .catch(() => {})
      .finally(() => live && setSessionLoaded(true))
    const off = onAuthChange((s) => {
      setSession(s)
      setSessionLoaded(true)
    })
    return () => {
      live = false
      off()
    }
  }, [])

  const userId = session?.user.id ?? null
  useEffect(() => {
    if (!sessionLoaded) return
    if (!userId) {
      setProfile(null)
      setProfileLoaded(true)
      return
    }
    let live = true
    setProfileLoaded(false)
    getProfile(userId)
      .then((p) => {
        if (!live) return
        setProfile(p)
        setError(null)
      })
      .catch((e: Error) => live && setError(e.message))
      .finally(() => live && setProfileLoaded(true))
    return () => {
      live = false
    }
  }, [sessionLoaded, userId])

  async function saveDisplayName(name: string) {
    if (!userId) return
    setProfile(await updateDisplayName(userId, name))
  }

  const value: AuthState = { loading: !sessionLoaded || !profileLoaded, session, profile, error, saveDisplayName }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
