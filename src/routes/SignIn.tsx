import { useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { rememberIntendedPath, sendMagicLink, getAuthRedirectError, clearAuthRedirectError } from '../data'
import { errText } from '../ui/errors'

export function SignIn() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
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
      // Keep the requested route (e.g. a join link) so it resumes after the magic link.
      const here = location.pathname + location.search
      if (here !== '/') rememberIntendedPath(here)
      await sendMagicLink(email.trim())
      setSentTo(email.trim())
    } catch (err) {
      setError(errText(err, 'Could not send the link. Try again.'))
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
      {sentTo ? (
        <section aria-labelledby="sent-h" role="status">
          <h2 id="sent-h">Check your email</h2>
          <p>
            We sent a sign-in link to <strong>{sentTo}</strong>. Open it in this browser to continue.
          </p>
          <button type="button" className="btn btn-secondary" onClick={() => setSentTo(null)}>
            Use a different email
          </button>
        </section>
      ) : open ? (
        <form onSubmit={onSubmit} className="stack" aria-labelledby="signin-h">
          <h2 id="signin-h">Sign in / Sign up</h2>
          <p className="muted">No password needed. We will email you a link.</p>
          <div className="field">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-describedby={error ? 'email-error' : undefined}
            />
          </div>
          {error && (
            <p id="email-error" role="alert" className="error">
              {error}
            </p>
          )}
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Sending…' : 'Email me a link'}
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
