import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  createWeeklyRange,
  deleteWeeklyRange,
  listBlocks,
  listDateAddons,
  listMyEvents,
  listMyGroups,
  listWeeklyRanges,
  type Block,
  type DateAddon,
  type GroupEvent,
  type WeeklyRange as WeeklyRow,
} from '../data'
import { normalizeWeeklyRanges, type WeeklyRange } from '../engine'
import { useAuth } from '../ui/AuthContext'
import { AddonsPanel } from '../ui/availability/AddonsPanel'
import { BlocksPanel } from '../ui/availability/BlocksPanel'
import { CalendarPanel } from '../ui/availability/CalendarPanel'
import { WeeklyTemplateEditor } from '../ui/WeeklyTemplateEditor'
import { errText } from '../ui/errors'

const TABS = [
  { id: 'weekly', label: 'Weekly template' },
  { id: 'addons', label: 'Extra free dates' },
  { id: 'blocks', label: 'Blocks' },
  { id: 'calendar', label: 'My calendar' },
] as const
type TabId = (typeof TABS)[number]['id']

const toEngine = (r: WeeklyRow): WeeklyRange => ({
  weekday: r.weekday,
  startMinute: r.start_minute,
  durationMinutes: r.duration_minutes,
})
const key = (r: WeeklyRange) => `${r.weekday}:${r.startMinute}:${r.durationMinutes}`

export function Availability() {
  const { session } = useAuth()
  const userId = session!.user.id
  const [rows, setRows] = useState<WeeklyRow[] | null>(null)
  const [addons, setAddons] = useState<DateAddon[] | null>(null)
  const [blocks, setBlocks] = useState<Block[] | null>(null)
  const [events, setEvents] = useState<GroupEvent[]>([])
  const [groupNames, setGroupNames] = useState<Map<string, string>>(new Map())
  const [loadError, setLoadError] = useState<string | null>(null)
  const [tab, setTab] = useState<TabId>('weekly')

  const load = useCallback(async () => {
    try {
      const [w, a, b, ev, groups] = await Promise.all([
        listWeeklyRanges([userId]),
        listDateAddons([userId]),
        listBlocks([userId]),
        listMyEvents(),
        listMyGroups(),
      ])
      setRows(w)
      setAddons(a)
      setBlocks(b)
      setEvents(ev)
      setGroupNames(new Map(groups.map((g) => [g.id, g.name])))
      setLoadError(null)
    } catch (e) {
      setLoadError(errText(e, 'Could not load your availability.'))
    }
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  /** Merge, then store only the difference from what is saved. */
  async function save(next: WeeklyRange[]) {
    const wanted = normalizeWeeklyRanges(next)
    const current = rows ?? []
    const wantedKeys = new Set(wanted.map(key))
    const currentKeys = new Set(current.map((r) => key(toEngine(r))))
    try {
      await Promise.all(current.filter((r) => !wantedKeys.has(key(toEngine(r)))).map((r) => deleteWeeklyRange(r.id)))
      await Promise.all(
        wanted
          .filter((r) => !currentKeys.has(key(r)))
          .map((r) =>
            createWeeklyRange({
              profile_id: userId,
              weekday: r.weekday,
              start_minute: r.startMinute,
              duration_minutes: r.durationMinutes,
            }),
          ),
      )
    } finally {
      await load()
    }
  }

  return (
    <main className="page">
      <p>
        <Link to="/">Back to home</Link>
      </p>
      <h1>Your availability</h1>
      <hr className="divider" />
      {loadError && (
        <p role="alert" className="error">
          {loadError}
        </p>
      )}
      <div className="ab-tabs" role="tablist" aria-label="Availability sections">
        {TABS.map((t, i) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className="ab-tab"
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => {
              const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
              if (!step) return
              e.preventDefault()
              const next = TABS[(i + step + TABS.length) % TABS.length].id
              setTab(next)
              document.getElementById(`tab-${next}`)?.focus()
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="ab-panel">
        {rows === null || addons === null || blocks === null ? (
          loadError ? null : <p role="status">Loading…</p>
        ) : tab === 'weekly' ? (
          <>
            <p className="muted">
              Drag on a day to sketch the times you are usually free each week, or use Add range for exact times. Ranges
              can cross midnight. Overlapping or touching ranges merge.
            </p>
            <WeeklyTemplateEditor ranges={rows.map(toEngine)} onChange={save} />
          </>
        ) : tab === 'addons' ? (
          <AddonsPanel userId={userId} addons={addons} onChanged={load} />
        ) : tab === 'blocks' ? (
          <BlocksPanel userId={userId} blocks={blocks} events={events} onChanged={load} />
        ) : (
          <CalendarPanel weekly={rows.map(toEngine)} addons={addons} blocks={blocks} events={events} groupNames={groupNames} />
        )}
      </div>
    </main>
  )
}
