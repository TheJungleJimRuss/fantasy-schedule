import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { signOut } from '../data'
import { useAuth } from '../ui/AuthContext'
import { errText } from '../ui/errors'

export function Settings() {
  const { session, profile, saveDisplayName } = useAuth()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      await saveDisplayName(name)
      setMessage({ kind: 'ok', text: 'Saved.' })
    } catch (err) {
      setMessage({ kind: 'error', text: errText(err, 'Could not save.') })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <p>
        <Link to="/">Back to home</Link>
      </p>
      <h1>Your profile</h1>
      <hr className="divider" />
      <p className="muted">Signed in as {session?.user.email}</p>
      <form onSubmit={onSubmit} className="stack" aria-label="Change display name">
        <div className="field">
          <label htmlFor="display-name">Display name</label>
          <input
            id="display-name"
            type="text"
            autoComplete="nickname"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="row">
          <button type="submit" className="btn" disabled={busy || !name.trim()}>
            Save name
          </button>
        </div>
        {message && (
          <p role={message.kind === 'error' ? 'alert' : 'status'} className={message.kind === 'error' ? 'error' : 'muted'}>
            {message.text}
          </p>
        )}
      </form>
      <hr className="divider" />
      <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
        Sign out
      </button>
    </main>
  )
}
