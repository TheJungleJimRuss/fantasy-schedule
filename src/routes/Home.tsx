import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createGroup, listMyEvents, listMyGroups, type Group, type GroupEvent } from '../data'
import { fromLocalMinutes, toLocalMinutes } from '../engine'
import { eventHeading } from '../ui/events/eventTime'
import { formatSpan } from '../ui/format'
import { useAuth } from '../ui/AuthContext'
import { errText } from '../ui/errors'

export function Home() {
  const { profile, session } = useAuth()
  const navigate = useNavigate()
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [nextEvents, setNextEvents] = useState<Map<string, GroupEvent> | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    listMyGroups()
      .then((g) => live && setGroups(g))
      .catch((e: Error) => live && setLoadError(e.message))
    // One batched query: Events across my groups (RLS-filtered), soonest first; keep the first per group.
    listMyEvents(fromLocalMinutes(toLocalMinutes(new Date())))
      .then((evs) => {
        const m = new Map<string, GroupEvent>()
        for (const e of evs) if (!m.has(e.group_id)) m.set(e.group_id, e)
        if (live) setNextEvents(m)
      })
      .catch(() => live && setNextEvents(new Map()))
    return () => {
      live = false
    }
  }, [])

  async function onCreate(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setCreateError(null)
    try {
      const g = await createGroup(name, session!.user.id)
      navigate(`/g/${g.id}`)
    } catch (err) {
      setCreateError(errText(err, 'Could not create the group.'))
      setBusy(false)
    }
  }

  return (
    <main className="page">
      <h1>Fantasy Schedule</h1>
      <hr className="divider" />
      <p>Welcome, {profile?.display_name}. Find a time when the whole party is free.</p>
      <p className="row">
        <Link to="/availability" className="btn btn-link">
          Edit availability
        </Link>
        <Link to="/settings">Your profile</Link>
      </p>

      <h2>Your groups</h2>
      {loadError && (
        <p role="alert" className="error">
          {loadError}
        </p>
      )}
      {groups === null && !loadError && <p role="status">Loading…</p>}
      {groups && groups.length === 0 && <p className="muted">You are not in any groups yet. Create one below, or open a join link from a friend.</p>}
      {groups && groups.length > 0 && (
        <ul className="plain cards" aria-label="Your groups">
          {groups.map((g) => {
            const next = nextEvents?.get(g.id)
            return (
              <li key={g.id}>
                <Link to={`/g/${g.id}`}>
                  {g.name}
                  {nextEvents && (
                    <span className="next-event">
                      {next ? `Next: ${eventHeading(next)}, ${formatSpan(next.starts_at, next.ends_at)}` : 'No upcoming events'}
                    </span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <hr className="divider" />
      <h2>Create group</h2>
      <form onSubmit={onCreate} className="stack" aria-label="Create group">
        <div className="field">
          <label htmlFor="group-name">Group name</label>
          <input id="group-name" type="text" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button type="submit" className="btn" disabled={busy || !name.trim()}>
          Create group
        </button>
        {createError && (
          <p role="alert" className="error">
            {createError}
          </p>
        )}
      </form>
    </main>
  )
}
