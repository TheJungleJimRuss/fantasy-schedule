import { useState, type FormEvent } from 'react'
import { signOut } from '../data'
import { useAuth } from '../ui/AuthContext'
import { errText } from '../ui/errors'

export function DisplayNameScreen() {
  const { saveDisplayName } = useAuth()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await saveDisplayName(name)
    } catch (err) {
      setError(errText(err, 'Could not save your name.'))
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <h1>Welcome</h1>
      <hr className="divider" />
      <form onSubmit={onSubmit} className="stack" aria-labelledby="name-h">
        <h2 id="name-h">What should your groups call you?</h2>
        <div className="field">
          <label htmlFor="display-name">Display name</label>
          <input
            id="display-name"
            name="display-name"
            type="text"
            autoComplete="nickname"
            required
            maxLength={60}
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-describedby={error ? 'name-error' : undefined}
          />
        </div>
        {error && (
          <p id="name-error" role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button type="submit" className="btn" disabled={busy || !name.trim()}>
            Continue
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </form>
    </main>
  )
}
