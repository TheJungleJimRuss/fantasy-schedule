import { useState, type FormEvent } from 'react'
import { MINUTES_PER_DAY, durationBetween, endMinuteOf, type WeeklyRange } from '../../engine'
import { WEEKDAY_NAMES, minuteToTimeInput, timeInputToMinute } from '../format'
import { Modal } from '../Modal'
import { describeRange } from './labels'

interface Props {
  weekday: number
  /** The range being edited, or null when adding. */
  original: WeeklyRange | null
  busy: boolean
  error: string | null
  onSave: (range: WeeklyRange) => void
  onDelete: () => void
  onClose: () => void
}

/** Exact-time editor (to the minute) for one range. Used for tap-to-edit and the keyboard "Add range". */
export function RangeDialog({ weekday, original, busy, error, onSave, onDelete, onClose }: Props) {
  const tooLong = original !== null && original.durationMinutes > MINUTES_PER_DAY
  const [start, setStart] = useState(original ? minuteToTimeInput(original.startMinute) : '18:00')
  const [end, setEnd] = useState(
    original ? minuteToTimeInput(endMinuteOf(original.startMinute, original.durationMinutes)) : '22:00',
  )
  const [local, setLocal] = useState<string | null>(null)
  const s = timeInputToMinute(start)
  const e = timeInputToMinute(end)

  function submit(ev: FormEvent) {
    ev.preventDefault()
    if (s === null || e === null) {
      setLocal('Enter a start and an end time.')
      return
    }
    onSave({ weekday, startMinute: s, durationMinutes: durationBetween(s, e) })
  }

  const title = original ? `Edit ${WEEKDAY_NAMES[weekday]} range` : `Add ${WEEKDAY_NAMES[weekday]} range`
  return (
    <Modal title={title} onClose={onClose}>
      {tooLong ? (
        <p className="muted">
          This range merged into a stretch longer than a day ({describeRange(original)}), so it can only be deleted here.
          Delete it and add smaller ranges to change it.
        </p>
      ) : (
        <form onSubmit={submit} className="tl-form">
          <div className="field">
            <label htmlFor="tl-start">Start time</label>
            <input id="tl-start" type="time" required step={60} value={start} onChange={(ev) => setStart(ev.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="tl-end">End time</label>
            <input id="tl-end" type="time" required step={60} value={end} onChange={(ev) => setEnd(ev.target.value)} />
          </div>
          {s !== null && e !== null && e <= s && (
            <p className="muted">{e === 0 ? 'Ends at midnight.' : `Ends the next day (${WEEKDAY_NAMES[(weekday + 1) % 7]}).`}</p>
          )}
          {(local || error) && (
            <p role="alert" className="error">
              {local ?? error}
            </p>
          )}
          <div className="row">
            <button type="submit" className="btn btn-small" disabled={busy}>
              Save range
            </button>
            {original && (
              <button type="button" className="btn btn-secondary btn-small" onClick={onDelete} disabled={busy}>
                Delete
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-small" onClick={onClose} disabled={busy}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {tooLong && (
        <div className="row">
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button type="button" className="btn btn-small" onClick={onDelete} disabled={busy}>
            Delete
          </button>
          <button type="button" className="btn btn-secondary btn-small" onClick={onClose}>
            Cancel
          </button>
        </div>
      )}
    </Modal>
  )
}
