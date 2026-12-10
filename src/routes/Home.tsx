import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createGroup, listMyEvents, listMyGroups, type Group, type GroupEvent } from '../data'
import { fromLocalMinutes, toLocalMinutes } from '../engine'
import { eventHeading } from '../ui/events/eventTime'
import { formatSpan, nextEvents } from '../ui/format'
import { useAuth } from '../ui/AuthContext'
import { Modal } from '../ui/Modal'
import { errText } from '../ui/errors'

export function Home() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [events, setEvents] = useState<GroupEvent[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    listMyGroups()
      .then((g) => live && setGroups(g))
      .catch((e: Error) => live && setLoadError(e.message))
    // One batched query: Events across my groups (RLS-filtered) that have not ended yet.
    listMyEvents(fromLocalMinutes(toLocalMinutes(new Date())))
      .then((evs) => live && setEvents(evs))
      .catch(() => live && setEvents([]))
    return () => {
      live = false
    }
  }, [])

  const groupNames = useMemo(() => new Map((groups ?? []).map((g) => [g.id, g.name])), [groups])
  const upcoming = useMemo(() => (events ? nextEvents(events, new Date(), 3) : null), [events])

  function closeDialog() {
    setCreating(false)
    setName('')
    setCreateError(null)
    setBusy(false)
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setCreateError(null)
    try {
      const g = await createGroup(name, session!.user.id)
      navigate(`/g/${g.id}/events`)
    } catch (err) {
      setCreateError(errText(err, 'Could not create the group.'))
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <h1>Groups</h1>

      <h2>Upcoming</h2>
      {upcoming === null && <p role="status">Loading…</p>}
      {upcoming && upcoming.length === 0 && <p className="muted">No upcoming events.</p>}
      {upcoming && upcoming.length > 0 && (
        <ul className="plain cards" aria-label="Upcoming events">
          {upcoming.map((ev) => (
            <li key={ev.id}>
              <Link to={`/g/${ev.group_id}/events`} className="card-link">
                <span className="card-title">{eventHeading(ev)}</span>
                <span className="next-event">{formatSpan(ev.starts_at, ev.ends_at)}</span>
                <span className="next-event">{groupNames.get(ev.group_id) ?? 'Group'}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <h2>Your groups</h2>
      {loadError && (
        <p role="alert" className="error">
          {loadError}
        </p>
      )}
      {groups === null && !loadError && <p role="status">Loading…</p>}
      {groups && groups.length === 0 && (
        <p className="muted">You are not in any groups yet. Use New group to start one, or ask a friend for an invite link.</p>
      )}
      {groups && groups.length > 0 && (
        <ul className="plain cards" aria-label="Your groups">
          {groups.map((g) => (
            <li key={g.id}>
              <Link to={`/g/${g.id}/events`} className="card-link">
                <span className="card-title">{g.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <p>
        <button type="button" className="btn" onClick={() => setCreating(true)}>
          New group
        </button>
      </p>

      {creating && (
        <Modal title="New group" onClose={closeDialog}>
          <form onSubmit={onCreate} aria-label="New group">
            <div className="field">
              <label htmlFor="group-name">Group name</label>
              <input id="group-name" type="text" required maxLength={80} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            {createError && (
              <p role="alert" className="error">
                {createError}
              </p>
            )}
            <div className="row">
              <button type="submit" className="btn" disabled={busy || !name.trim()}>
                Create group
              </button>
              <button type="button" className="btn btn-secondary" onClick={closeDialog}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </main>
  )
}
