import { useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { rememberIntendedPath, signInWithUsername, getAuthRedirectError, clearAuthRedirectError } from '../data'
import { errText } from '../ui/errors'

export function SignIn() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [username, setUsername] = useState('')
  const [busy, setBusy] = useState(false)
  const [linkError, setLinkError] = useState(() => getAuthRedirectError()?.message ?? null)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setLinkError(null)
    clearAuthRedirectError()
    try {
      // Keep the requested route (e.g. a join link) so it resumes after sign-in.
      const here = location.pathname + location.search
      if (here !== '/') rememberIntendedPath(here)
      await signInWithUsername(username)
    } catch (err) {
      setError(errText(err, 'Could not sign in. Try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <h1>Fantasy Schedule</h1>
      <hr className="divider" />
      {linkError && (
        <p role="alert" className="error">
          {linkError}
        </p>
      )}
      {open ? (
        <form onSubmit={onSubmit} className="stack" aria-labelledby="signin-h">
          <h2 id="signin-h">Sign in / Sign up</h2>
          <p className="muted">Just pick a username. No password, no email.</p>
          <div className="field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-describedby={error ? 'username-error' : undefined}
            />
          </div>
          {error && (
            <p id="username-error" role="alert" className="error">
              {error}
            </p>
          )}
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Signing in…' : 'Continue'}
          </button>
        </form>
      ) : (
        <>
          <p>Find a time when the whole party is free.</p>
          <button type="button" className="btn" onClick={() => setOpen(true)}>
            Sign in / Sign up
          </button>
        </>
      )}
    </main>
  )
}
