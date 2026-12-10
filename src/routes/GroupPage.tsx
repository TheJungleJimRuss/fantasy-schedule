import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EventDialog, type EventDialogTarget } from '../ui/events/EventDialog'
import { useAuth } from '../ui/AuthContext'
import { GroupSectionNav } from '../ui/group/GroupSectionNav'
import { EventsPanel, FreeTimesPanel, HeatmapPanel, MembersPanel } from '../ui/group/GroupPanels'
import { parseGroupTab, type GroupTab } from '../ui/groupTab'
import { loadGroupSnapshot, type GroupSnapshot } from '../ui/groupData'
import { errText } from '../ui/errors'

type State = { kind: 'loading' } | { kind: 'missing' } | { kind: 'error'; message: string } | { kind: 'ready'; snap: GroupSnapshot }

export function GroupPage() {
  const { groupId = '', tab } = useParams()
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
  return <GroupView snap={state.snap} tab={parseGroupTab(tab)} reload={load} minLength={minLength} setMinLength={setMinLength} />
}

function GroupView({ snap, tab, reload, minLength, setMinLength }: { snap: GroupSnapshot; tab: GroupTab; reload: () => Promise<void>; minLength: number; setMinLength: (n: number) => void }) {
  const { group } = snap
  const navigate = useNavigate()
  const [booking, setBooking] = useState<EventDialogTarget | null>(null)

  return (
    <main className="page group-page">
      <div className="group-head">
        <div className="group-title">
          <Link to="/" className="group-back" aria-label="Back to groups">
            <span aria-hidden="true">←</span>
          </Link>
          <h1>{group.name}</h1>
        </div>
        <GroupSectionNav groupId={group.id} current={tab} />
      </div>
      {tab === 'events' && <EventsPanel snap={snap} reload={reload} />}
      {tab === 'free' && <FreeTimesPanel snap={snap} minLength={minLength} setMinLength={setMinLength} onBook={setBooking} />}
      {tab === 'heatmap' && <HeatmapPanel snap={snap} />}
      {tab === 'members' && <MembersPanel snap={snap} reload={reload} />}
      {booking && (
        <EventDialog
          target={booking}
          onClose={() => setBooking(null)}
          onSaved={() => {
            void reload()
            navigate(`/g/${group.id}/events`) // a push, so Back returns to Free times
          }}
        />
      )}
    </main>
  )
}
