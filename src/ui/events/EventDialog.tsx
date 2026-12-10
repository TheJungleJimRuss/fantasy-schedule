import { useState, type FormEvent } from 'react'
import { createEvent, deleteEvent, updateEvent, type GroupEvent } from '../../data'
import { fromLocalMinutes, toLocalMinutes } from '../../engine'
import { errText } from '../errors'
import { formatSpan } from '../format'
import { Modal } from '../Modal'
import { TimeRangeFields } from '../TimeRangeFields'
import { eventHeading, validateEventTimes } from './eventTime'

export type EventDialogTarget =
  | { kind: 'book'; groupId: string; window: { start: number; end: number } }
  | { kind: 'edit'; event: GroupEvent }

export function EventDialog({ target, onClose, onSaved }: { target: EventDialogTarget; onClose: () => void; onSaved: () => void }) {
  const booking = target.kind === 'book'
  const ev = target.kind === 'edit' ? target.event : null
  const bounds = target.kind === 'book' ? target.window : undefined
  const [range, setRange] = useState(() =>
    bounds ? { start: bounds.start, end: Math.min(bounds.end, bounds.start + 120) } : { start: toLocalMinutes(ev!.starts_at), end: toLocalMinutes(ev!.ends_at) },
  )
  const start = fromLocalMinutes(range.start)
  const end = fromLocalMinutes(range.end)
  const [title, setTitle] = useState(ev?.title ?? '')
  const [notes, setNotes] = useState(ev?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const problem = validateEventTimes(start, end, bounds)
    if (problem) return setError(problem)
    setBusy(true)
    setError(null)
    const fields = { starts_at: start, ends_at: end, title: title.trim() || null, notes: notes.trim() || null }
    try {
      if (target.kind === 'book') await createEvent({ group_id: target.groupId, ...fields })
      else await updateEvent(target.event.id, fields)
      onSaved()
      onClose()
    } catch (err) {
      setError(errText(err))
      setBusy(false)
    }
  }

  return (
    <Modal title={booking ? 'Book this time' : 'Edit Event'} onClose={onClose}>
      <form onSubmit={submit} className="stack" noValidate>
        <TimeRangeFields id="ev" value={range} onChange={(v) => { setRange(v); setError(null) }} multiDay bounds={bounds} />
        <div className="field">
          <label htmlFor="ev-title">Title (optional)</label>
          <input id="ev-title" type="text" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ev-notes">Notes (optional)</label>
          <textarea id="ev-notes" rows={3} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button type="submit" className="btn" disabled={busy}>
            {booking ? 'Book' : 'Save'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  )
}

export function CancelEventDialog({ event, onClose, onDone }: { event: GroupEvent; onClose: () => void; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function confirm() {
    setBusy(true)
    try {
      await deleteEvent(event.id)
      onDone()
      onClose()
    } catch (err) {
      setError(errText(err))
      setBusy(false)
    }
  }
  return (
    <Modal title="Cancel this Event?" onClose={onClose}>
      <div className="stack">
        <p>
          {eventHeading(event)}
          <br />
          <span className="muted">{formatSpan(event.starts_at, event.ends_at)}</span>
        </p>
        <p>This deletes the Event for everyone in the group. It cannot be undone.</p>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button type="button" className="btn" disabled={busy} onClick={() => void confirm()}>
            Cancel Event
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Keep it
          </button>
        </div>
      </div>
    </Modal>
  )
}
