import { useState, type FormEvent } from 'react'
import { WEEKDAY_NAMES, WEEK_ORDER } from '../format'
import { Modal } from '../Modal'

interface Props {
  from: number
  busy: boolean
  error: string | null
  onCopy: (targets: number[]) => void
  onClose: () => void
}

/** Pick weekdays to receive this day's ranges (their existing ranges are replaced). */
export function CopyDialog({ from, busy, error, onCopy, onClose }: Props) {
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const toggle = (d: number) =>
    setPicked((p) => {
      const n = new Set(p)
      if (n.has(d)) n.delete(d)
      else n.add(d)
      return n
    })
  function submit(ev: FormEvent) {
    ev.preventDefault()
    if (picked.size > 0) onCopy([...picked])
  }
  return (
    <Modal title={`Copy ${WEEKDAY_NAMES[from]} to…`} onClose={onClose}>
      <form onSubmit={submit} className="tl-form">
        <fieldset className="tl-days">
          <legend className="muted">Their current ranges will be replaced.</legend>
          {WEEK_ORDER.filter((d) => d !== from).map((d) => (
            <label key={d} className="tl-check">
              <input type="checkbox" checked={picked.has(d)} onChange={() => toggle(d)} />
              {WEEKDAY_NAMES[d]}
            </label>
          ))}
        </fieldset>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button type="submit" className="btn btn-small" disabled={busy || picked.size === 0}>
            Copy
          </button>
          <button type="button" className="btn btn-secondary btn-small" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  )
}
