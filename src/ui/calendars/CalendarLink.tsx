import { useCallback, useEffect, useState } from 'react'
import { calendarLinkUrl, calendarLinkWebcalUrl, getOrCreateCalendarLinkToken, resetCalendarLinkToken } from '../../data'
import { errText } from '../errors'
import { ConfirmDialog } from '../group/ConfirmDialog'

/** Settings → Calendars: the person's Calendar link (their Events on their phone). */
export function CalendarLink() {
  const [token, setToken] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [resetting, setResetting] = useState(false)

  const load = useCallback(async () => {
    try {
      setToken(await getOrCreateCalendarLinkToken())
      setLoadError(null)
    } catch (e) {
      setLoadError(errText(e, 'Could not load your calendar link.'))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function copy() {
    if (!token) return
    const url = calendarLinkUrl(token)
    try {
      await navigator.clipboard.writeText(url)
      setStatus('Link copied.')
    } catch {
      setStatus(`Could not copy automatically. Select and copy this address: ${url}`)
    }
  }

  return (
    <div className="stack" role="group" aria-labelledby="calendar-link-heading">
      <h3 id="calendar-link-heading">Calendar link</h3>
      <div className="cl-card stack">
        <p className="muted">
          Add this link to your phone calendar and the Events from all your groups show up there, and stay up to date.
        </p>
        {loadError && (
          <p role="alert" className="error">
            {loadError}
          </p>
        )}
        {token && (
          <div className="row">
            <a className="btn btn-link" href={calendarLinkWebcalUrl(token)}>
              Add to calendar
            </a>
            <button type="button" className="btn btn-secondary" onClick={() => void copy()}>
              Copy link
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setResetting(true)}>
              Reset link
            </button>
          </div>
        )}
        {status && (
          <p role="status" className="muted" style={{ overflowWrap: 'anywhere' }}>
            {status}
          </p>
        )}
      </div>
      {resetting && (
        <ConfirmDialog
          title="Reset your calendar link?"
          confirmLabel="Reset link"
          onConfirm={async () => {
            setToken(await resetCalendarLinkToken())
            setStatus('Link reset. Add the new link to your calendar.')
          }}
          onClose={() => setResetting(false)}
        >
          <p>
            The link you added to your phone will stop updating. You will need to add the new link to your calendar again.
          </p>
        </ConfirmDialog>
      )}
    </div>
  )
}
