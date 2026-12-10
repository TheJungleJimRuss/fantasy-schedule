import { useState } from 'react'
import { EventsSection } from '../events/EventsSection'
import { formatDuration } from '../format'
import { WindowsList } from '../windows/WindowsList'
import { HeatmapSection } from '../heatmap/Heatmap'
import { GroupSettings } from './GroupSettings'
import { LeaveGroup } from './LeaveGroup'
import type { GroupSnapshot } from '../groupData'
import type { EventDialogTarget } from '../events/EventDialog'

export function EventsPanel({ snap, reload }: { snap: GroupSnapshot; reload: () => Promise<void> }) {
  return <EventsSection events={snap.events} canBook={snap.canBook} onChanged={() => void reload()} groupId={snap.group.id} names={snap.names} />
}

export function FreeTimesPanel({ snap, minLength, setMinLength, onBook }: { snap: GroupSnapshot; minLength: number; setMinLength: (n: number) => void; onBook: (t: EventDialogTarget) => void }) {
  return (
    <section aria-labelledby="windows-h">
      <h2 id="windows-h">When everyone is free</h2>
      <div className="field">
        <label htmlFor="min-length">Minimum length: {formatDuration(minLength)}</label>
        <input id="min-length" type="range" min={15} max={480} step={15} value={minLength} onChange={(e) => setMinLength(Number(e.target.value))} aria-valuetext={formatDuration(minLength)} />
      </div>
      <WindowsList snap={snap} minLength={minLength} onBook={(w) => onBook({ kind: 'book', groupId: snap.group.id, window: { start: w.start, end: w.end } })} />
    </section>
  )
}

export function HeatmapPanel({ snap }: { snap: GroupSnapshot }) {
  return <HeatmapSection groupId={snap.group.id} names={snap.names} version={snap} />
}

export function MembersPanel({ snap, reload }: { snap: GroupSnapshot; reload: () => Promise<void> }) {
  return (
    <>
      <section aria-labelledby="members-h">
        <h2 id="members-h">Members</h2>
        <ul className="plain chips">
          {snap.names.map((n) => (
            <li key={n.id}>{n.name}</li>
          ))}
        </ul>
      </section>
      {snap.joinToken && <ShareLink token={snap.joinToken} />}
      {snap.isCreator ? <GroupSettings snap={snap} onChanged={reload} /> : <LeaveGroup group={snap.group} />}
    </>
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
