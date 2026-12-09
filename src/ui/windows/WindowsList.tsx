import { useCallback, useEffect, useRef, useState } from 'react'
import { MINUTES_PER_DAY, groupWindows, nextWindowsPage, sameLocalDay, type Interval } from '../../engine'
import { errText } from '../errors'
import { formatClock, formatDay, formatDuration } from '../format'
import { loadMembersForRange, type GroupSnapshot } from '../groupData'

export const CHUNK_DAYS = 21
export const PAGE_SIZE = 20
/** 9 empty chunks of 21 days is about 6 months. */
export const MAX_EMPTY_CHUNKS = 9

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
  const sentinel = useRef<HTMLDivElement>(null)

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
    setPager({ windows: [], nextFrom: range.start, exhausted: false, loading: true, error: null })
    void loadPage(range.start, true)
  }, [snap, loadPage, range.start])

  const loadMore = useCallback(() => {
    const s = pagerRef.current
    if (!s.loading && !s.exhausted && !s.error) void loadPage(s.nextFrom, false)
  }, [loadPage])

  // Load the next page when the end of the list scrolls into view.
  useEffect(() => {
    const el = sentinel.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && loadMore(), { rootMargin: '300px' })
    io.observe(el)
    return () => io.disconnect()
  }, [loadMore, pager.windows.length, pager.exhausted, pager.loading, pager.error])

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
        <ol className="plain windows" aria-label="Windows when everyone is free">
          {pager.windows.map((w) => (
            <li key={w.start} className={canBook ? 'window can-book' : 'window'}>
              <strong>{formatDay(w.start)}</strong>
              <span>
                {formatClock(w.start)} to {formatClock(w.end)}
                {!sameLocalDay(w.start, w.end - 1) && ` (${formatDay(w.end - 1)})`}
              </span>
              <span className="muted">{formatDuration(w.end - w.start)}</span>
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
      )}
      {pager.error && (
        <p role="alert" className="error">
          {pager.error}
        </p>
      )}
      {!first && pager.exhausted && !pager.loading && <p className="muted paging-end">No more windows found in the next {months} months.</p>}
      {!pager.exhausted && (
        <div ref={sentinel} className="paging-more">
          <button type="button" className="btn btn-secondary" onClick={pager.error ? () => void loadPage(pager.nextFrom, first) : loadMore} disabled={pager.loading}>
            {pager.error ? 'Try again' : pager.loading ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </>
  )
}
