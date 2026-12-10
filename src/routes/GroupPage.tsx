import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { EventDialog, type EventDialogTarget } from '../ui/events/EventDialog'
import { EventsSection } from '../ui/events/EventsSection'
import { useAuth } from '../ui/AuthContext'
import { formatDuration } from '../ui/format'
import { WindowsList } from '../ui/windows/WindowsList'
import { HeatmapSection } from '../ui/heatmap/Heatmap'
import { GroupSettings } from '../ui/group/GroupSettings'
import { LeaveGroup } from '../ui/group/LeaveGroup'
import { loadGroupSnapshot, type GroupSnapshot } from '../ui/groupData'
import { errText } from '../ui/errors'

type State = { kind: 'loading' } | { kind: 'missing' } | { kind: 'error'; message: string } | { kind: 'ready'; snap: GroupSnapshot }

export function GroupPage() {
  const { groupId = '' } = useParams()
  const { session } = useAuth()
  const userId = session!.user.id
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [minLength, setMinLength] = useState(60) // component state only, never saved

  const load = useCallback(async () => {
    try {
      const snap = await loadGroupSnapshot(groupId, userId)
      setState(snap ? { kind: 'ready', snap } : { kind: 'missing' })
    } catch (e) {
      // Keep showing the last good data on a failed refresh.
      setState((s) => (s.kind === 'ready' ? s : { kind: 'error', message: errText(e, 'Could not load the group.') }))
    }
  }, [groupId, userId])

  useEffect(() => {
    setState({ kind: 'loading' })
    void load()
  }, [load])

  // Refresh when the tab regains focus.
  useEffect(() => {
    const onFocus = () => document.visibilityState === 'visible' && void load()
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [load])

  if (state.kind === 'loading') {
    return (
      <main className="page">
        <p role="status">Loading…</p>
      </main>
    )
  }
  if (state.kind === 'missing') {
    return (
      <main className="page">
        <h1>Group not found</h1>
        <hr className="divider" />
        <p role="alert">This group was not found, or you do not have access.</p>
      </main>
    )
  }
  if (state.kind === 'error') {
    return (
      <main className="page">
        <h1>Something went wrong</h1>
        <p role="alert" className="error">
          {state.message}
        </p>
      </main>
    )
  }
  return <GroupView snap={state.snap} reload={load} minLength={minLength} setMinLength={setMinLength} />
}

function GroupView({ snap, reload, minLength, setMinLength }: { snap: GroupSnapshot; reload: () => Promise<void>; minLength: number; setMinLength: (n: number) => void }) {
  const { group, names, joinToken, events, canBook } = snap
  const [booking, setBooking] = useState<EventDialogTarget | null>(null)
  const [view, setView] = useState<'times' | 'grid'>('times') // narrow screens only

  return (
    <main className="page">
      <h1>{group.name}</h1>
      <hr className="divider" />

      <section aria-labelledby="members-h">
        <h2 id="members-h">Members</h2>
        <ul className="plain chips">
          {names.map((n) => (
            <li key={n.id}>{n.name}</li>
          ))}
        </ul>
      </section>

      <EventsSection events={events} canBook={canBook} onChanged={() => void reload()} groupId={group.id} names={names} />

      {/* Narrow screens stack the two views; a switch shows one at a time so neither buries the other. */}
      <div className="view-switch" role="group" aria-label="Show">
        <button type="button" aria-pressed={view === 'times'} onClick={() => setView('times')}>
          Free times
        </button>
        <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>
          Who&rsquo;s free
        </button>
      </div>
      <div className="group-split" data-view={view}>
      <section aria-labelledby="windows-h" className="windows-col">
        <h2 id="windows-h">When everyone is free</h2>
        <div className="field">
          <label htmlFor="min-length">Minimum length: {formatDuration(minLength)}</label>
          <input
            id="min-length"
            type="range"
            min={15}
            max={480}
            step={15}
            value={minLength}
            onChange={(e) => setMinLength(Number(e.target.value))}
            aria-valuetext={formatDuration(minLength)}
          />
        </div>
        <WindowsList
          snap={snap}
          minLength={minLength}
          onBook={(w) => setBooking({ kind: 'book', groupId: group.id, window: { start: w.start, end: w.end } })}
        />
      </section>
      <HeatmapSection groupId={group.id} names={names} version={snap} />
      </div>

      <details className="settings-card">
        <summary>Invite &amp; settings</summary>
        <div className="settings-body">
          {joinToken && <ShareLink token={joinToken} />}
          {snap.isCreator ? <GroupSettings snap={snap} onChanged={reload} /> : <LeaveGroup group={group} />}
        </div>
      </details>
      {booking && <EventDialog target={booking} onClose={() => setBooking(null)} onSaved={() => void reload()} />}
    </main>
  )
}

function ShareLink({ token }: { token: string }) {
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null)
  const link = `${window.location.origin}${import.meta.env.BASE_URL}#/join/${token}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied('ok')
    } catch {
      setCopied('fail')
    }
  }

  return (
    <section aria-labelledby="share-h">
      <h2 id="share-h">Invite friends</h2>
      <div className="field">
        <label htmlFor="share-link">Join link</label>
        <input id="share-link" type="text" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
      </div>
      <div className="row share-row">
        <button type="button" className="btn btn-secondary" onClick={() => void copy()}>
          Copy link
        </button>
        <span role="status" className="muted">
          {copied === 'ok' && 'Link copied.'}
          {copied === 'fail' && 'Could not copy. Select the link and copy it manually.'}
        </span>
      </div>
    </section>
  )
}
