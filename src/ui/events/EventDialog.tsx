import { useState, type FormEvent } from 'react'
import { createEvent, deleteEvent, updateEvent, type GroupEvent } from '../../data'
import { fromLocalMinutes, toLocalMinutes } from '../../engine'
import { errText } from '../errors'
import { formatSpan } from '../format'
import { Modal } from '../Modal'
import { eventHeading, validateEventTimes } from './eventTime'

export type EventDialogTarget =
  | { kind: 'book'; groupId: string; window: { start: number; end: number } }
  | { kind: 'edit'; event: GroupEvent }

export function EventDialog({ target, onClose, onSaved }: { target: EventDialogTarget; onClose: () => void; onSaved: () => void }) {
  const booking = target.kind === 'book'
  const ev = target.kind === 'edit' ? target.event : null
  const bounds = target.kind === 'book' ? target.window : undefined
  const init = (isoOrMin: string | number | undefined) => (isoOrMin === undefined ? '' : fromLocalMinutes(toLocalMinutes(isoOrMin)))
  const [start, setStart] = useState(init(bounds?.start ?? ev?.starts_at))
  const [end, setEnd] = useState(init(bounds?.end ?? ev?.ends_at))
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
    <Modal title={booking ? 'Book this window' : 'Edit Event'} onClose={onClose}>
      <form onSubmit={submit} className="stack" noValidate>
        <div className="field">
          <label htmlFor="ev-start">Start</label>
          <input id="ev-start" type="datetime-local" required value={start} min={bounds && fromLocalMinutes(bounds.start)} max={bounds && fromLocalMinutes(bounds.end)} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ev-end">End</label>
          <input id="ev-end" type="datetime-local" required value={end} min={bounds && fromLocalMinutes(bounds.start)} max={bounds && fromLocalMinutes(bounds.end)} onChange={(e) => setEnd(e.target.value)} />
        </div>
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
