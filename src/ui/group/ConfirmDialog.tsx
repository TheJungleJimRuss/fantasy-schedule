import { useId, useState, type ReactNode } from 'react'
import { errText } from '../errors'
import { Modal } from '../Modal'

/** Confirmation built on the shared Modal. Runs onConfirm, shows its error inline, closes on success. */
export function ConfirmDialog({
  title,
  confirmLabel,
  cancelLabel = 'Keep it',
  onConfirm,
  onClose,
  children,
}: {
  title: string
  confirmLabel: string
  cancelLabel?: string
  onConfirm: () => Promise<void>
  onClose: () => void
  children: ReactNode
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const errId = useId()
  async function confirm() {
    setBusy(true)
    setError(null)
    try {
      await onConfirm()
      onClose()
    } catch (e) {
      setError(errText(e, 'Something went wrong. Try again.'))
      setBusy(false)
    }
  }
  return (
    <Modal title={title} onClose={onClose}>
      <div className="stack">
        {children}
        {error && (
          <p role="alert" id={errId} className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button type="button" className="btn" disabled={busy} onClick={() => void confirm()}>
            {confirmLabel}
          </button>
          <button type="button" className="btn btn-secondary" autoFocus onClick={onClose}>
            {cancelLabel}
          </button>
        </div>
      </div>
    </Modal>
  )
}
