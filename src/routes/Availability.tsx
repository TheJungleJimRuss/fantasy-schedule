import { useCallback, useEffect, useState } from 'react'
import {
  ignoreCalendarEntry,
  listBlocks,
  listLinkedCalendars,
  listMyCalendarEntries,
  listMyIgnoredEntries,
  unignoreCalendarEntry,
  listDateAddons,
  listMyEvents,
  listMyGroups,
  type Block,
  type DateAddon,
  type GroupEvent,
} from '../data'
import { useAuth } from '../ui/AuthContext'
import { AddonsPanel } from '../ui/availability/AddonsPanel'
import { BlocksPanel } from '../ui/availability/BlocksPanel'
import { CalendarPanel } from '../ui/availability/CalendarPanel'
import { toImportedEntries, type ImportedEntry } from '../ui/availability/calendar'
import { errText } from '../ui/errors'

const TABS = [
  { id: 'blocks', label: 'Blocks' },
  { id: 'addons', label: 'Extra free dates' },
  { id: 'calendar', label: 'My calendar' },
] as const
type TabId = (typeof TABS)[number]['id']

export function Availability() {
  const { session } = useAuth()
  const userId = session!.user.id
  const [addons, setAddons] = useState<DateAddon[] | null>(null)
  const [blocks, setBlocks] = useState<Block[] | null>(null)
  const [events, setEvents] = useState<GroupEvent[]>([])
  const [groupNames, setGroupNames] = useState<Map<string, string>>(new Map())
  const [imported, setImported] = useState<ImportedEntry[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [tab, setTab] = useState<TabId>('blocks')

  const load = useCallback(async () => {
    try {
      const [a, b, ev, groups, cals, entries, ignores] = await Promise.all([
        listDateAddons([userId]),
        listBlocks([userId]),
        listMyEvents(),
        listMyGroups(),
        listLinkedCalendars(),
        listMyCalendarEntries(),
        listMyIgnoredEntries(),
      ])
      setAddons(a)
      setBlocks(b)
      setEvents(ev)
      setGroupNames(new Map(groups.map((g) => [g.id, g.name])))
      setImported(toImportedEntries(entries, new Map(cals.map((c) => [c.id, c.name])), ignores))
      setLoadError(null)
    } catch (e) {
      setLoadError(errText(e, 'Could not load your availability.'))
    }
  }, [userId])

  const setIgnored = useCallback(
    async (entry: ImportedEntry, ignored: boolean) => {
      if (ignored) await ignoreCalendarEntry(userId, entry.linked_calendar_id, entry.uid)
      else await unignoreCalendarEntry(entry.linked_calendar_id, entry.uid)
      setImported((list) => list.map((e) => (e.id === entry.id ? { ...e, ignored } : e)))
    },
    [userId],
  )

  useEffect(() => {
    void load()
  }, [load])

  return (
    <main className="page">
      <h1>Your availability</h1>
      <p className="muted">You count as free any time you haven't blocked. Add blocks for work, sleep and plans.</p>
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
        {addons === null || blocks === null ? (
          loadError ? null : <p role="status">Loading…</p>
        ) : tab === 'addons' ? (
          <AddonsPanel userId={userId} addons={addons} onChanged={load} />
        ) : tab === 'blocks' ? (
          <BlocksPanel userId={userId} blocks={blocks} events={events} onChanged={load} />
        ) : (
          <CalendarPanel addons={addons} blocks={blocks} events={events} groupNames={groupNames} imported={imported} onSetIgnored={setIgnored} />
        )}
      </div>
    </main>
  )
}
