import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MINUTES_PER_DAY, groupWindows, nextWindowsPage, type Interval } from '../../engine'
import { errText } from '../errors'
import { formatClock, formatDay, formatDayHeading, formatDuration, formatWindowRange, groupWindowsByDay } from '../format'
import { loadMembersForRange, type GroupSnapshot } from '../groupData'

export const CHUNK_DAYS = 21
export const PAGE_SIZE = 20
/** 9 empty chunks of 21 days is about 6 months. */
export const MAX_EMPTY_CHUNKS = 9
const FIRST_SHOWN = 5
const SHOW_STEP = 10

interface PagerState {
  windows: Interval[]
  nextFrom: number
  exhausted: boolean
  loading: boolean
  error: string | null
}

/**
 * Windows when everyone is free, loaded a page at a time as the user scrolls. Paging restarts whenever the
 * snapshot (e.g. after a refetch on focus) or the minimum length changes.
 */
export function WindowsList({ snap, minLength, onBook }: { snap: GroupSnapshot; minLength: number; onBook?: (w: Interval) => void }) {
  const { group, names, range, canBook } = snap
  const ids = names.map((n) => n.id).join(',')
  const [pager, setPager] = useState<PagerState>({ windows: [], nextFrom: range.start, exhausted: false, loading: true, error: null })
  const gen = useRef(0) // bumped on reset; stale responses are ignored
  const busy = useRef(false)
  const pagerRef = useRef(pager)
  pagerRef.current = pager
  // Raw free windows per chunk, so changing the slider does not refetch.
  const cache = useRef(new Map<number, Interval[]>())
  const [shown, setShown] = useState(FIRST_SHOWN)

  const loadPage = useCallback(
    async (from: number, replace: boolean) => {
      if (busy.current) return
      busy.current = true
      const g = gen.current
      setPager((s) => ({ ...s, loading: true, error: null }))
      try {
        const page = await nextWindowsPage({
          from,
          minLength,
          pageSize: PAGE_SIZE,
          chunkDays: CHUNK_DAYS,
          maxEmptyChunks: MAX_EMPTY_CHUNKS,
          loadChunk: async (r) => {
            const hit = cache.current.get(r.start)
            if (hit) return hit
            const members = await loadMembersForRange(group.id, ids.split(','), r)
            const found = groupWindows(members, r, 1)
            cache.current.set(r.start, found)
            return found
          },
        })
        if (g !== gen.current) return
        setPager((s) => ({
          windows: replace ? page.windows : [...s.windows, ...page.windows],
          nextFrom: page.nextFrom,
          exhausted: page.exhausted,
          loading: false,
          error: null,
        }))
      } catch (e) {
        if (g !== gen.current) return
        setPager((s) => ({ ...s, loading: false, error: errText(e, 'Could not load windows.') }))
      } finally {
        busy.current = false
      }
    },
    [group.id, ids, minLength],
  )

  // The cache belongs to one snapshot.
  useEffect(() => {
    cache.current = new Map()
  }, [snap])

  // Reset on a new snapshot or slider value.
  useEffect(() => {
    gen.current++
    busy.current = false
    setShown(FIRST_SHOWN)
    setPager({ windows: [], nextFrom: range.start, exhausted: false, loading: true, error: null })
    void loadPage(range.start, true)
  }, [snap, loadPage, range.start])

  const loadMore = useCallback(() => {
    const s = pagerRef.current
    if (!s.loading && !s.exhausted && !s.error) void loadPage(s.nextFrom, false)
  }, [loadPage])

  function showMore() {
    const target = shown + SHOW_STEP
    setShown(target)
    if (pager.windows.length < target) loadMore()
  }

  const groups = useMemo(() => groupWindowsByDay(pager.windows.slice(0, shown)), [pager.windows, shown])

  const months = Math.max(1, Math.round((pager.nextFrom - range.start) / MINUTES_PER_DAY / 30.4))
  const first = pager.windows.length === 0

  let status = ''
  if (pager.loading) status = first ? 'Looking for windows…' : 'Loading more windows…'
  else if (pager.exhausted) status = first ? '' : `${pager.windows.length} ${pager.windows.length === 1 ? 'window' : 'windows'} found.`
  else status = `${pager.windows.length} ${pager.windows.length === 1 ? 'window' : 'windows'} so far, through ${formatDay(pager.nextFrom - 1)}.`

  return (
    <>
      <p className="muted" role="status">
        {status}
      </p>
      {first && pager.exhausted && !pager.loading && (
        <p>
          No times when everyone is free for at least {formatDuration(minLength)} in the next {months} months. Try a shorter minimum, or ask members to add
          availability.
        </p>
      )}
      {!first && (
        <div aria-label="Windows when everyone is free">
          {groups.map((g) => (
            <section key={g.day} className="window-day">
              <h3 className="window-day-h">{formatDayHeading(g.windows[0].start)}</h3>
              <ol className="plain windows">
                {g.windows.map((w) => (
                  <li key={w.start} className="window">
                    <span className="window-time">{formatWindowRange(w.start, w.end)}</span>
                    <span className="chip">{formatDuration(w.end - w.start)}</span>
                    {canBook && onBook && (
                      <button
                        type="button"
                        className="btn btn-small window-book"
                        onClick={() => onBook(w)}
                        aria-label={`Book ${formatDay(w.start)}, ${formatClock(w.start)} to ${formatClock(w.end)}`}
                      >
                        Book
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
      {pager.error && (
        <p role="alert" className="error">
          {pager.error}
        </p>
      )}
      {!first && pager.exhausted && !pager.loading && shown >= pager.windows.length && <p className="muted paging-end">No more windows found in the next {months} months.</p>}
      {(pager.error || (!first && (shown < pager.windows.length || !pager.exhausted))) && (
        <div className="paging-more">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={pager.error ? () => void loadPage(pager.nextFrom, first) : showMore}
            disabled={pager.loading}
          >
            {pager.error ? 'Try again' : pager.loading ? 'Loading…' : 'Show more'}
          </button>
        </div>
      )}
    </>
  )
}
