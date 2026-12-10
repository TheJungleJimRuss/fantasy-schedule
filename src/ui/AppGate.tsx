import { useEffect } from 'react'
import { Outlet, useLocation, useMatches, useNavigate } from 'react-router-dom'
import { takeIntendedPath } from '../data'
import { useAuth } from './AuthContext'
import { AppNav } from './AppNav'
import { SignIn } from '../routes/SignIn'
import { DisplayNameScreen } from '../routes/DisplayName'

/**
 * Route guard. Signed-out users see the sign-in page at the requested hash route (the route is
 * remembered by SignIn before the link is sent). Signed-in users without a display name see the
 * name screen. Once ready, a remembered route is resumed.
 */
export function AppGate() {
  const { loading, session, profile, error } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // A route marked `handle: { focused: true }` renders without the navigation bar.
  const focused = useMatches().some((m) => (m.handle as { focused?: boolean } | undefined)?.focused)
  const ready = !loading && !!session && !!profile?.display_name

  useEffect(() => {
    if (!ready) return
    const intended = takeIntendedPath()
    if (intended && intended !== location.pathname + location.search) {
      navigate(intended, { replace: true })
    }
    // Only on becoming ready; later navigation must not be hijacked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  if (loading) {
    return (
      <main className="page">
        <p role="status">Loading…</p>
      </main>
    )
  }
  if (!session) return <SignIn />
  if (error) {
    return (
      <main className="page">
        <h1>Something went wrong</h1>
        <p role="alert">{error}</p>
      </main>
    )
  }
  if (!profile?.display_name) return <DisplayNameScreen />
  return (
    <>
      {!focused && <AppNav />}
      <div className={focused ? undefined : 'app-content'}>
        <Outlet />
      </div>
    </>
  )
}
