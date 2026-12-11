import { MINUTES_PER_DAY, toLocalMinutes } from './time.ts'
import type { Interval, LocalTime } from './types.ts'

/** Free times paging: chunk size in days. */
export const CHUNK_DAYS = 21
/** Free times paging gives up after this many empty chunks in a row (about 6 months). */
export const MAX_EMPTY_CHUNKS = 9
/** How far ahead Free times can look, and so how far Linked calendars and the Calendar link cover. */
export const HORIZON_DAYS = CHUNK_DAYS * MAX_EMPTY_CHUNKS

export interface WindowsPageOptions {
  /** Where to start looking (the `nextFrom` of the previous page, or "now"). */
  from: LocalTime
  /** Windows shorter than this are dropped. Applied after merging across chunk boundaries. */
  minLength: number
  /** Stop once this many windows are found. */
  pageSize: number
  chunkDays: number
  /** Give up after this many chunks in a row that add no qualifying window. */
  maxEmptyChunks: number
  /**
   * Free windows of any length inside `range` (half-open, local minutes), sorted. Must NOT apply a minimum
   * length: that happens here, after merging.
   */
  loadChunk: (range: { start: number; end: number }) => Interval[] | Promise<Interval[]>
}

export interface WindowsPage {
  windows: Interval[]
  /** Pass as `from` to get the next page. */
  nextFrom: number
  /** True when `maxEmptyChunks` empty chunks in a row were hit: no more windows worth looking for. */
  exhausted: boolean
  /** Length of the trailing empty run, in days (0 unless exhausted). */
  emptySpanDays: number
}

/**
 * One page of "everyone is free" windows, computed forward chunk by chunk. A window that ends exactly at a
 * chunk end is merged with one starting at the next chunk start, so windows are never split or duplicated
 * between chunks or between pages (a page never ends inside a window: the next page starts at the first
 * window not returned).
 */
export async function nextWindowsPage(o: WindowsPageOptions): Promise<WindowsPage> {
  const chunk = o.chunkDays * MINUTES_PER_DAY
  const ok = (w: Interval) => w.end - w.start >= o.minLength
  const done: Interval[] = []
  let pos = toLocalMinutes(o.from)
  let pending: Interval | null = null // touches the end of the last chunk, may continue
  let emptyRun = 0
  let openRun = 0 // chunks in a row that only stretched the pending window

  while (done.length < o.pageSize && emptyRun < o.maxEmptyChunks) {
    // A window that has stayed open for maxEmptyChunks chunks may never close (someone free all the time):
    // end it at the search horizon and let the next page carry on from there.
    if (pending && openRun >= o.maxEmptyChunks) {
      done.push({ start: pending.start, end: pos })
      return { windows: done, nextFrom: pos, exhausted: false, emptySpanDays: 0 }
    }
    const range = { start: pos, end: pos + chunk }
    const found = await o.loadChunk(range)
    pos = range.end
    const before = done.length
    for (const w of found) {
      if (pending && w.start === range.start) {
        pending = { start: pending.start, end: w.end }
      } else {
        if (pending && ok(pending)) done.push(pending)
        pending = w
      }
      if (pending.end < range.end) {
        if (ok(pending)) done.push(pending)
        pending = null
      }
    }
    // An empty chunk ends a pending window where it ended.
    if (pending && found.length === 0) {
      if (ok(pending)) done.push(pending)
      pending = null
    }
    const progressing = done.length > before || (pending !== null && ok(pending))
    emptyRun = progressing ? 0 : emptyRun + 1
    openRun = pending !== null && done.length === before ? openRun + 1 : 0
  }

  if (done.length > o.pageSize) {
    const rest = done[o.pageSize]
    return { windows: done.slice(0, o.pageSize), nextFrom: rest.start, exhausted: false, emptySpanDays: 0 }
  }
  if (done.length === o.pageSize && o.pageSize > 0) {
    // Page is full; resume at the unfinished window (if any) so it is rediscovered whole.
    return { windows: done, nextFrom: pending ? pending.start : pos, exhausted: false, emptySpanDays: 0 }
  }
  return { windows: done, nextFrom: pos, exhausted: true, emptySpanDays: emptyRun * o.chunkDays }
}
