import { useState, type FormEvent } from 'react'
import { createDateAddon, deleteDateAddon, updateDateAddon, type DateAddon } from '../../data'
import { fromLocalMinutes, startOfDay, toLocalMinutes } from '../../engine'
import { errText } from '../errors'
import { formatSpan } from '../format'
import { Modal } from '../Modal'
import { TimeRangeFields } from '../TimeRangeFields'

interface Props {
  userId: string
  addons: DateAddon[]
  onChanged: () => Promise<void>
}

export function AddonsPanel({ userId, addons, onChanged }: Props) {
  const [dialog, setDialog] = useState<{ original: DateAddon | null } | null>(null)
  const sorted = [...addons].sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  return (
    <div className="ab">
      <p className="muted">
        Free time on one specific date that overrides your blocks, for example a day off work. It can run past midnight
        into the next day.
      </p>
      <p>
        <button type="button" className="btn btn-small" onClick={() => setDialog({ original: null })}>
          Add extra free date
        </button>
      </p>
      {sorted.length === 0 ? (
        <p className="muted">No extra free dates yet.</p>
      ) : (
        <ul className="ab-list">
          {sorted.map((a) => (
            <li key={a.id} className="ab-item">
              <span className="ab-text">{formatSpan(a.starts_at, a.ends_at)}</span>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                aria-label={`Edit extra free time ${formatSpan(a.starts_at, a.ends_at)}`}
                onClick={() => setDialog({ original: a })}
              >
                Edit
              </button>
            </li>
          ))}
        </ul>
      )}
      {dialog && (
        <AddonDialog userId={userId} original={dialog.original} onClose={() => setDialog(null)} onChanged={onChanged} />
      )}
    </div>
  )
}

function AddonDialog({ userId, original, onClose, onChanged }: { userId: string; original: DateAddon | null; onClose: () => void; onChanged: () => Promise<void> }) {
  const [range, setRange] = useState(() => {
    if (original) return { start: toLocalMinutes(original.starts_at), end: toLocalMinutes(original.ends_at) }
    const today = startOfDay(new Date())
    return { start: today + 18 * 60, end: today + 22 * 60 }
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      await onChanged()
      onClose()
    } catch (e) {
      setError(errText(e))
      setBusy(false)
    }
  }

  function submit(ev: FormEvent) {
    ev.preventDefault()
    if (range.end <= range.start) return setError('The end must be after the start.')
    const fields = { starts_at: fromLocalMinutes(range.start), ends_at: fromLocalMinutes(range.end) }
    void run(() => (original ? updateDateAddon(original.id, fields) : createDateAddon({ profile_id: userId, ...fields })))
  }

  return (
    <Modal title={original ? 'Edit extra free date' : 'Add extra free date'} onClose={onClose}>
      <form onSubmit={submit} className="tl-form" noValidate>
        <TimeRangeFields id="ad" value={range} onChange={setRange} />
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button type="submit" className="btn btn-small" disabled={busy}>
            Save
          </button>
          {original && (
            <button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => void run(() => deleteDateAddon(original.id))}>
              Delete
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-small" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  )
}
