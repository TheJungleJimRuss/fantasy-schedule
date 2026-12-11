import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  createLinkedCalendar,
  deleteLinkedCalendar,
  listLinkedCalendars,
  renameLinkedCalendar,
  syncLinkedCalendar,
  type LinkedCalendar,
} from '../../data'
import { useAuth } from '../AuthContext'
import { errText } from '../errors'
import { formatAgo } from '../format'
import { ConfirmDialog } from '../group/ConfirmDialog'
import { Modal } from '../Modal'

const ALLOWED_SCHEMES = ['http:', 'https:', 'webcal:']

/** Null when the address is acceptable, else a short reason. */
export function addressProblem(raw: string): string | null {
  const text = raw.trim()
  if (!text) return 'Paste the calendar address.'
  try {
    const url = new URL(text)
    if (!ALLOWED_SCHEMES.includes(url.protocol)) return 'The address must start with https, http or webcal.'
    if (!url.hostname) return 'That does not look like a calendar address.'
  } catch {
    return 'That does not look like a calendar address.'
  }
  return null
}

function lastUpdated(c: LinkedCalendar): string {
  return c.last_synced_at ? `Updated ${formatAgo(new Date(c.last_synced_at).getTime(), Date.now())}` : 'Not updated yet'
}

/** Settings → Calendars: the person's Linked calendars (their phone calendars' busy time). */
export function LinkedCalendars({ refreshKey = 0 }: { refreshKey?: number }) {
  const { session } = useAuth()
  const userId = session?.user.id ?? null
  const [calendars, setCalendars] = useState<LinkedCalendar[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState<Set<string>>(new Set())
  const [syncError, setSyncError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [renaming, setRenaming] = useState<LinkedCalendar | null>(null)
  const [removing, setRemoving] = useState<LinkedCalendar | null>(null)

  const reload = useCallback(async () => {
    try {
      setCalendars(await listLinkedCalendars())
      setLoadError(null)
    } catch (e) {
      setLoadError(errText(e, 'Could not load your linked calendars.'))
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload, refreshKey])

  async function sync(id: string) {
    setSyncing((s) => new Set(s).add(id))
    setSyncError(null)
    try {
      await syncLinkedCalendar(id)
    } catch (e) {
      setSyncError(errText(e, 'Could not update this calendar.'))
    } finally {
      setSyncing((s) => {
        const next = new Set(s)
        next.delete(id)
        return next
      })
      await reload()
    }
  }

  return (
    <div className="stack" aria-labelledby="linked-heading" role="group">
      <h3 id="linked-heading">Linked calendars</h3>
      <p className="muted">
        Link a calendar from your phone and its timed entries count as busy time, so your group sees when you are free. Only that you
        are busy is shared, never the titles.
      </p>
      {loadError && (
        <p role="alert" className="error">
          {loadError}
        </p>
      )}
      {calendars && calendars.length > 0 && (
        <ul className="lc-list">
          {calendars.map((c) => {
            const busy = syncing.has(c.id)
            return (
              <li key={c.id}>
                <h4 className="lc-name">
                  <span className="lc-swatch" aria-hidden="true" />
                  {c.name}
                </h4>
                <p className="lc-status muted" title={c.last_synced_at ? new Date(c.last_synced_at).toLocaleString() : undefined}>
                  {busy ? 'Updating…' : lastUpdated(c)}
                  {!busy && c.last_error && (
                    <>
                      <br />
                      <span className="error">Last update failed: {c.last_error}</span>
                    </>
                  )}
                </p>
                <div className="row">
                  <button type="button" className="btn btn-small" disabled={busy} aria-label={`Sync ${c.name} now`} onClick={() => void sync(c.id)}>
                    {busy ? 'Updating…' : 'Sync now'}
                  </button>
                  <button type="button" className="btn btn-secondary btn-small" aria-label={`Rename ${c.name}`} onClick={() => setRenaming(c)}>
                    Rename
                  </button>
                  <button type="button" className="btn btn-secondary btn-small" aria-label={`Remove ${c.name}`} onClick={() => setRemoving(c)}>
                    Remove
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {calendars && calendars.length === 0 && !loadError && <p className="muted">No calendars linked yet.</p>}
      {syncError && (
        <p role="alert" className="error">
          {syncError}
        </p>
      )}
      <div className="row">
        <button type="button" className="btn" disabled={!userId} onClick={() => setAdding(true)}>
          Add a calendar
        </button>
      </div>

      {adding && userId && (
        <AddDialog
          userId={userId}
          onClose={() => setAdding(false)}
          onAdded={async (c) => {
            setAdding(false)
            await reload()
            void sync(c.id)
          }}
        />
      )}
      {renaming && (
        <RenameDialog
          calendar={renaming}
          onClose={() => setRenaming(null)}
          onSaved={async () => {
            setRenaming(null)
            await reload()
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Remove this calendar?"
          confirmLabel="Remove calendar"
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await deleteLinkedCalendar(removing.id)
            await reload()
          }}
        >
          <p>
            “{removing.name}” stops counting as busy time and its entries are removed. Nothing changes on your phone.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}

function AddDialog({ userId, onClose, onAdded }: { userId: string; onClose: () => void; onAdded: (c: LinkedCalendar) => Promise<void> }) {
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [touched, setTouched] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const problem = addressProblem(address)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (problem || !name.trim()) return
    setBusy(true)
    setError(null)
    try {
      await onAdded(await createLinkedCalendar(userId, name, address))
    } catch (err) {
      setError(errText(err, 'Could not add the calendar.'))
      setBusy(false)
    }
  }

  return (
    <Modal title="Add a calendar" onClose={onClose}>
      <form className="stack" onSubmit={(e) => void submit(e)}>
        <div className="field">
          <label htmlFor="lc-name">Name</label>
          <input id="lc-name" type="text" required maxLength={60} placeholder="Work" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="lc-address">Calendar address</label>
          <input
            id="lc-address"
            type="url"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            required
            aria-invalid={touched && !!problem}
            aria-describedby="lc-address-hint lc-address-error"
            placeholder="https://…"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onBlur={() => setTouched(true)}
          />
          <p id="lc-address-error" role={touched && problem ? 'alert' : undefined} className="error">
            {touched && problem ? problem : null}
          </p>
        </div>
        <div id="lc-address-hint" className="muted">
          <p>Where to find it:</p>
          <ul className="lc-hint">
            <li>Google Calendar: Settings, then your calendar, then “Secret address in iCal format”. A Google Calendar share link also works if that calendar is public.</li>
            <li>iPhone or iCloud: Calendar app, tap the calendar’s info button, turn on Public Calendar, then Share Link. A Public calendar can be read by anyone who has the link; for something private, use Google Calendar’s secret address instead.</li>
          </ul>
          <p>Keep the address private: anyone who has it can read that calendar.</p>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button type="submit" className="btn" disabled={busy}>
            {busy ? 'Adding…' : 'Add calendar'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  )
}

function RenameDialog({ calendar, onClose, onSaved }: { calendar: LinkedCalendar; onClose: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(calendar.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await renameLinkedCalendar(calendar.id, name)
      await onSaved()
    } catch (err) {
      setError(errText(err, 'Could not rename the calendar.'))
      setBusy(false)
    }
  }

  return (
    <Modal title="Rename calendar" onClose={onClose}>
      <form className="stack" onSubmit={(e) => void submit(e)}>
        <div className="field">
          <label htmlFor="lc-rename">Name</label>
          <input id="lc-rename" type="text" required maxLength={60} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button type="submit" className="btn" disabled={busy || !name.trim()}>
            Save name
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  )
}
