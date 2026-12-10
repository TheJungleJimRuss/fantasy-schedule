import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { GroupEvent } from '../../data'
import { CancelEventDialog, EventDialog } from './EventDialog'
import { formatSpan } from '../format'
import { eventHeading } from './eventTime'
import { useEventConflicts } from './useEventConflicts'

/** Upcoming Events, soonest first. Edit and Cancel only when `canBook`. */
export function EventsSection({ events, canBook, onChanged, groupId, names }: { events: GroupEvent[]; canBook: boolean; onChanged: () => void; groupId: string; names: { id: string; name: string }[] }) {
  const conflicts = useEventConflicts(groupId, names, events)
  const [editing, setEditing] = useState<GroupEvent | null>(null)
  const [cancelling, setCancelling] = useState<GroupEvent | null>(null)
  return (
    <section aria-labelledby="events-h">
      <h2 id="events-h">Upcoming events</h2>
      {events.length === 0 ? (
        <div className="events-empty">
          <p className="muted">No upcoming events yet. Pick one of the group's Free times to book the first one.</p>
          <Link to={`/g/${groupId}/free`} className="btn btn-link">
            Find a time
          </Link>
        </div>
      ) : (
        <ul className="plain events" aria-label="Upcoming events">
          {events.map((e) => (
            <li key={e.id} className="event-card">
              <h3>{eventHeading(e)}</h3>
              <p>{formatSpan(e.starts_at, e.ends_at)}</p>
              {conflicts.get(e.id) && (
                <ul className="plain ab-warn event-conflicts" role="status" aria-label={`Conflicts for ${eventHeading(e)}`}>
                  {conflicts.get(e.id)!.map((l, i) => (
                    <li key={i}>
                      <span role="img" aria-label="Warning">⚠</span> {l}
                    </li>
                  ))}
                </ul>
              )}
              {e.notes && <p className="muted event-notes">{e.notes}</p>}
              {canBook && (
                <div className="row">
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => setEditing(e)} aria-label={`Edit ${eventHeading(e)}`}>
                    Edit
                  </button>
                  <button type="button" className="btn btn-secondary btn-small" onClick={() => setCancelling(e)} aria-label={`Cancel ${eventHeading(e)}`}>
                    Cancel
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && <EventDialog target={{ kind: 'edit', event: editing }} onClose={() => setEditing(null)} onSaved={onChanged} />}
      {cancelling && <CancelEventDialog event={cancelling} onClose={() => setCancelling(null)} onDone={onChanged} />}
    </section>
  )
}
