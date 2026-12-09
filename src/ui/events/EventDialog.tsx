import { useEffect, useRef, useState, type FormEvent } from 'react'
import { createEvent, deleteEvent, updateEvent, type GroupEvent } from '../../data'
import { fromLocalMinutes } from '../../engine'
import { eventHeading, eventRange, validateEventTimes } from './eventTime'

/** A modal built on the native <dialog>: focus trap, Escape to close, focus returns to the opener. */
function Modal({ labelId, onClose, children }: { labelId: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [])
  return (
    <dialog ref={ref} className="dialog" aria-labelledby={labelId} onCancel={(e) => { e.preventDefault(); onClose() }} onClose={onClose}>
      {children}
    </dialog>
  )
}

export type EventDialogTarget =
  | { kind: 'book'; groupId: string; window: { start: number; end: number } }
  | { kind: 'edit'; event: GroupEvent }

const errText = (e: unknown) => (e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Something went wrong.')

export function EventDialog({ target, onClose, onSaved }: { target: EventDialogTarget; onClose: () => void; onSaved: () => void }) {
  const booking = target.kind === 'book'
  const ev = target.kind === 'edit' ? target.event : null
  const bounds = target.kind === 'book' ? target.window : undefined
  const init = (isoOrMin: string | number | undefined) => (typeof isoOrMin === 'number' ? fromLocalMinutes(isoOrMin) : (isoOrMin ?? '').slice(0, 16))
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
    <Modal labelId="event-dialog-h" onClose={onClose}>
      <form onSubmit={submit} className="stack" noValidate>
        <h2 id="event-dialog-h">{booking ? 'Book this window' : 'Edit Event'}</h2>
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
    <Modal labelId="cancel-event-h" onClose={onClose}>
      <div className="stack">
        <h2 id="cancel-event-h">Cancel this Event?</h2>
        <p>
          {eventHeading(event)}
          <br />
          <span className="muted">{eventRange(event)}</span>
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
