import { useState, type FormEvent } from 'react'
import { createDateAddon, deleteDateAddon, updateDateAddon, type DateAddon } from '../../data'
import { toLocalMinutes } from '../../engine'
import { formatClockAt, formatDay } from '../format'
import { Modal } from '../timeline/Modal'
import { dateOf, endDateFor, timeOf } from './calendar'

const errText = (e: unknown) => (e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Something went wrong.')

export function describeSpan(starts: string, ends: string): string {
  const s = toLocalMinutes(starts)
  const e = toLocalMinutes(ends)
  const same = Math.floor(s / 1440) === Math.floor(e / 1440)
  return `${formatDay(s)}, ${formatClockAt(s)} to ${same ? '' : `${formatDay(e)}, `}${formatClockAt(e)}`
}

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
        Extra free time on one specific date, on top of your weekly template. If the end is at or before the start it
        runs past midnight into the next day. Blocks still win over extra free dates.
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
              <span className="ab-text">{describeSpan(a.starts_at, a.ends_at)}</span>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                aria-label={`Edit extra free time ${describeSpan(a.starts_at, a.ends_at)}`}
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
  const [date, setDate] = useState(original ? dateOf(original.starts_at) : '')
  const [start, setStart] = useState(original ? timeOf(original.starts_at) : '18:00')
  const [end, setEnd] = useState(original ? timeOf(original.ends_at) : '22:00')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const crosses = !!date && !!start && !!end && end <= start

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
    if (!date) return setError('Choose a date.')
    if (!start || !end) return setError('Enter a start and an end time.')
    const fields = { starts_at: `${date}T${start}`, ends_at: `${endDateFor(date, start, end)}T${end}` }
    void run(() => (original ? updateDateAddon(original.id, fields) : createDateAddon({ profile_id: userId, ...fields })))
  }

  return (
    <Modal title={original ? 'Edit extra free date' : 'Add extra free date'} onClose={onClose}>
      <form onSubmit={submit} className="tl-form" noValidate>
        <div className="field">
          <label htmlFor="ad-date">Date</label>
          <input id="ad-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ad-start">Start time</label>
          <input id="ad-start" type="time" required step={60} value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ad-end">End time</label>
          <input id="ad-end" type="time" required step={60} value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        {crosses && <p className="muted">Ends the next day ({formatDay(toLocalMinutes(`${endDateFor(date, start, end)}T00:00`))}).</p>}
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
