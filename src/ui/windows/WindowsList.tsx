import { useCallback, useEffect, useRef, useState } from 'react'
import { groupWindows, nextWindowsPage, type Interval } from '../../engine'
import { formatClockAt, formatDay, formatDuration } from '../format'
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
  const [st, setSt] = useState<PagerState>({ windows: [], nextFrom: range.start, exhausted: false, loading: true, error: null })
  const gen = useRef(0) // bumped on reset; stale responses are ignored
  const busy = useRef(false)
  const stRef = useRef(st)
  stRef.current = st
  // Raw free windows per chunk, so changing the slider does not refetch.
  const cache = useRef(new Map<number, Interval[]>())
  const sentinel = useRef<HTMLDivElement>(null)

  const loadPage = useCallback(
    async (from: number, replace: boolean) => {
      if (busy.current) return
      busy.current = true
      const g = gen.current
      setSt((s) => ({ ...s, loading: true, error: null }))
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
        setSt((s) => ({
          windows: replace ? page.windows : [...s.windows, ...page.windows],
          nextFrom: page.nextFrom,
          exhausted: page.exhausted,
          loading: false,
          error: null,
        }))
      } catch (e) {
        if (g !== gen.current) return
        setSt((s) => ({ ...s, loading: false, error: e instanceof Error ? e.message : 'Could not load windows.' }))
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
    setSt({ windows: [], nextFrom: range.start, exhausted: false, loading: true, error: null })
    void loadPage(range.start, true)
  }, [snap, loadPage, range.start])

  const loadMore = useCallback(() => {
    const s = stRef.current
    if (!s.loading && !s.exhausted && !s.error) void loadPage(s.nextFrom, false)
  }, [loadPage])

  // Load the next page when the end of the list scrolls into view.
  useEffect(() => {
    const el = sentinel.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && loadMore(), { rootMargin: '300px' })
    io.observe(el)
    return () => io.disconnect()
  }, [loadMore, st.windows.length, st.exhausted, st.loading, st.error])

  const months = Math.max(1, Math.round((st.nextFrom - range.start) / 1440 / 30.4))
  const first = st.windows.length === 0

  let status = ''
  if (st.loading) status = first ? 'Looking for windows…' : 'Loading more windows…'
  else if (st.exhausted) status = first ? '' : `${st.windows.length} ${st.windows.length === 1 ? 'window' : 'windows'} found.`
  else status = `${st.windows.length} ${st.windows.length === 1 ? 'window' : 'windows'} so far, through ${formatDay(st.nextFrom - 1)}.`

  return (
    <>
      <p className="muted" role="status">
        {status}
      </p>
      {first && st.exhausted && !st.loading && (
        <p>
          No times when everyone is free for at least {formatDuration(minLength)} in the next {months} months. Try a shorter minimum, or ask members to add
          availability.
        </p>
      )}
      {!first && (
        <ol className="plain windows" aria-label="Windows when everyone is free">
          {st.windows.map((w) => (
            <li key={w.start} className={canBook ? 'window can-book' : 'window'}>
              <strong>{formatDay(w.start)}</strong>
              <span>
                {formatClockAt(w.start)} to {formatClockAt(w.end)}
                {Math.floor(w.start / 1440) !== Math.floor((w.end - 1) / 1440) && ` (${formatDay(w.end - 1)})`}
              </span>
              <span className="muted">{formatDuration(w.end - w.start)}</span>
              {canBook && onBook && (
                <button
                  type="button"
                  className="btn btn-small window-book"
                  onClick={() => onBook(w)}
                  aria-label={`Book ${formatDay(w.start)}, ${formatClockAt(w.start)} to ${formatClockAt(w.end)}`}
                >
                  Book
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
      {st.error && (
        <p role="alert" className="error">
          {st.error}
        </p>
      )}
      {!first && st.exhausted && !st.loading && <p className="muted paging-end">No more windows found in the next {months} months.</p>}
      {!st.exhausted && (
        <div ref={sentinel} className="paging-more">
          <button type="button" className="btn btn-secondary" onClick={st.error ? () => void loadPage(st.nextFrom, first) : loadMore} disabled={st.loading}>
            {st.error ? 'Try again' : st.loading ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </>
  )
}
