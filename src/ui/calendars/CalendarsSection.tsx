import { useState } from 'react'
import { listLinkedCalendars, syncLinkedCalendar } from '../../data'
import { useAuth } from '../AuthContext'
import { errText } from '../errors'
import { CalendarLink } from './CalendarLink'
import { LinkedCalendars } from './LinkedCalendars'
import { timeZoneOptions } from './timeZones'

/** Settings → Calendars. Time zone, then Linked calendars, then the Calendar link. */
export function CalendarsSection() {
  // Bumped when background updates finish, so the Linked calendars list reloads.
  const [refreshKey, setRefreshKey] = useState(0)

  /** Stored entries are in the old zone; update every Linked calendar so they match the new one. Fire and forget. */
  function updateAllCalendars() {
    void (async () => {
      try {
        const calendars = await listLinkedCalendars()
        await Promise.allSettled(calendars.map((c) => syncLinkedCalendar(c.id)))
      } catch {
        // The list shows each calendar's own status; the hourly update will catch up.
      }
      setRefreshKey((k) => k + 1)
    })()
  }

  return (
    <section className="stack" aria-labelledby="calendars-heading">
      <hr className="divider" />
      <h2 id="calendars-heading">Calendars</h2>
      <TimeZoneField onSaved={updateAllCalendars} />
      <LinkedCalendars refreshKey={refreshKey} />
      <CalendarLink />
    </section>
  )
}

function TimeZoneField({ onSaved }: { onSaved: () => void }) {
  const { profile, saveTimeZone } = useAuth()
  const zone = profile?.time_zone ?? ''
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  async function onChange(next: string) {
    setBusy(true)
    setMessage(null)
    try {
      await saveTimeZone(next)
      setMessage({ kind: 'ok', text: 'Time zone saved.' })
      onSaved()
    } catch (err) {
      setMessage({ kind: 'error', text: errText(err, 'Could not save your time zone.') })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="field">
      <label htmlFor="time-zone">Time zone</label>
      <select
        id="time-zone"
        value={zone}
        disabled={busy}
        aria-describedby="time-zone-hint"
        onChange={(e) => void onChange(e.target.value)}
      >
        {!zone && (
          <option value="" disabled>
            Detecting…
          </option>
        )}
        {timeZoneOptions(zone).map((z) => (
          <option key={z} value={z}>
            {z.replace(/_/g, ' ')}
          </option>
        ))}
      </select>
      <p id="time-zone-hint" className="muted">
        Set from your device the first time. Used for your calendars.
      </p>
      {message && (
        <p role={message.kind === 'error' ? 'alert' : 'status'} className={message.kind === 'error' ? 'error' : 'muted'}>
          {message.text}
        </p>
      )}
    </div>
  )
}
