import { useState, type FormEvent } from 'react'
import { accountLabel, changeUsername, signOut } from '../data'
import { CalendarsSection } from '../ui/calendars/CalendarsSection'
import { useAuth } from '../ui/AuthContext'
import { errText } from '../ui/errors'
import { readThemePref, setThemePref, THEME_PREFS, type ThemePref } from '../ui/theme'

const THEME_LABELS: Record<ThemePref, string> = { system: 'System', light: 'Light', dark: 'Dark' }

export function Settings() {
  const { session, profile, saveDisplayName } = useAuth()
  const [name, setName] = useState(profile?.display_name ?? '')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  const [username, setUsername] = useState(() => {
    const label = accountLabel(session?.user.email)
    return label.includes('@') ? '' : label
  })
  const [userBusy, setUserBusy] = useState(false)
  const [themePref, setThemePrefState] = useState<ThemePref>(readThemePref)
  const [userMessage, setUserMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  async function onUsernameSubmit(e: FormEvent) {
    e.preventDefault()
    setUserBusy(true)
    setUserMessage(null)
    try {
      await changeUsername(username)
      setUserMessage({ kind: 'ok', text: 'Username changed. Sign in with it from now on.' })
    } catch (err) {
      setUserMessage({ kind: 'error', text: errText(err, 'Could not change your username.') })
    } finally {
      setUserBusy(false)
    }
  }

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
      <h1>Your profile</h1>
      <hr className="divider" />
      <p className="muted">Signed in as {accountLabel(session?.user.email)}</p>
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
      <form onSubmit={onUsernameSubmit} className="stack" aria-label="Change username">
        <div className="field">
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            maxLength={30}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div className="row">
          <button
            type="submit"
            className="btn"
            disabled={userBusy || !username.trim() || username.trim().toLowerCase() === accountLabel(session?.user.email)}
          >
            Change username
          </button>
        </div>
        {userMessage && (
          <p role={userMessage.kind === 'error' ? 'alert' : 'status'} className={userMessage.kind === 'error' ? 'error' : 'muted'}>
            {userMessage.text}
          </p>
        )}
      </form>
      <fieldset className="choice-row">
        <legend>Appearance</legend>
        {THEME_PREFS.map((pref) => (
          <label key={pref} className="choice">
            <input
              type="radio"
              name="theme"
              value={pref}
              checked={themePref === pref}
              onChange={() => {
                setThemePrefState(pref)
                setThemePref(pref)
              }}
            />
            {THEME_LABELS[pref]}
          </label>
        ))}
      </fieldset>
      <p className="muted">System follows your device's light or dark setting.</p>
      <CalendarsSection />
      <hr className="divider" />
      <button type="button" className="btn btn-secondary" onClick={() => void signOut()}>
        Sign out
      </button>
    </main>
  )
}
