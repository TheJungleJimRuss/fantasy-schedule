import { describe, expect, it } from 'vitest'
import { nextWindowsPage } from './index'
import type { Interval } from './index'

const D = 1440
// A fake world of free intervals; loadChunk clips them to the asked range, like groupWindows would.
const world = (free: Interval[]) => {
  const calls: Interval[] = []
  const loadChunk = (r: { start: number | string | Date; end: number | string | Date }) => {
    const [s, e] = [r.start as number, r.end as number]
    calls.push({ start: s, end: e })
    return free.filter((w) => w.end > s && w.start < e).map((w) => ({ start: Math.max(w.start, s), end: Math.min(w.end, e) }))
  }
  return { loadChunk, calls }
}
const base = { from: 0, minLength: 60, pageSize: 3, chunkDays: 1, maxEmptyChunks: 5 }
const win = (day: number, h1: number, h2: number): Interval => ({ start: day * D + h1 * 60, end: day * D + h2 * 60 })

describe('nextWindowsPage', () => {
  it('pages continuously with no gaps or duplicates', async () => {
    const free = Array.from({ length: 10 }, (_, i) => win(i, 9, 11))
    const { loadChunk } = world(free)
    const seen: Interval[] = []
    let from = 0
    for (let i = 0; i < 10; i++) {
      const p = await nextWindowsPage({ ...base, from, loadChunk })
      seen.push(...p.windows)
      from = p.nextFrom
      if (p.exhausted) break
    }
    expect(seen).toEqual(free)
  })

  it('returns at most pageSize windows and resumes at the next unreturned window', async () => {
    const free = [win(0, 9, 10), win(0, 12, 14), win(0, 15, 17), win(0, 18, 20)]
    const p = await nextWindowsPage({ ...base, loadChunk: world(free).loadChunk })
    expect(p.windows).toEqual(free.slice(0, 3))
    expect(p.exhausted).toBe(false)
    expect(p.nextFrom).toBe(free[3].start)
  })

  it('merges a window that ends at a chunk end with one starting at the next chunk start', async () => {
    const free = [{ start: 0 * D + 22 * 60, end: 1 * D + 3 * 60 }, win(3, 9, 10)]
    const p = await nextWindowsPage({ ...base, loadChunk: world(free).loadChunk })
    expect(p.windows).toEqual(free)
  })

  it('ends a window that never closes at the search horizon instead of looping forever', async () => {
    const free = [{ start: 0, end: 10_000 * D }] // always free, e.g. a group whose members have no blocks
    const { loadChunk, calls } = world(free)
    const p = await nextWindowsPage({ ...base, loadChunk })
    expect(calls.length).toBe(base.maxEmptyChunks)
    expect(p.windows).toEqual([{ start: 0, end: base.maxEmptyChunks * D }])
    expect(p.exhausted).toBe(false)
    expect(p.nextFrom).toBe(base.maxEmptyChunks * D)
    const p2 = await nextWindowsPage({ ...base, from: p.nextFrom, loadChunk })
    expect(p2.windows).toEqual([{ start: base.maxEmptyChunks * D, end: 2 * base.maxEmptyChunks * D }])
  })

  it('merges across several chunks', async () => {
    const free = [{ start: 22 * 60, end: 3 * D + 2 * 60 }]
    const p = await nextWindowsPage({ ...base, loadChunk: world(free).loadChunk })
    expect(p.windows).toEqual(free)
  })

  it('does not split or duplicate a merged window across pages', async () => {
    const free = [win(0, 9, 10), win(1, 9, 10), { start: 2 * D + 22 * 60, end: 3 * D + 3 * 60 }, win(5, 9, 10)]
    const p1 = await nextWindowsPage({ ...base, pageSize: 3, loadChunk: world(free).loadChunk })
    const p2 = await nextWindowsPage({ ...base, pageSize: 3, from: p1.nextFrom, loadChunk: world(free).loadChunk })
    expect([...p1.windows, ...p2.windows]).toEqual(free)
  })

  it('applies minLength after merging', async () => {
    // 40 min before midnight + 40 min after: each half is under 60, merged is 80.
    const free = [{ start: D - 40, end: D + 40 }]
    const p = await nextWindowsPage({ ...base, loadChunk: world(free).loadChunk })
    expect(p.windows).toEqual(free)
  })

  it('drops windows shorter than minLength', async () => {
    const free = [win(0, 9, 9.5 as number), win(1, 9, 11)]
    const p = await nextWindowsPage({ ...base, loadChunk: world(free).loadChunk })
    expect(p.windows).toEqual([win(1, 9, 11)])
  })

  it('stops after maxEmptyChunks empty chunks in a row and reports the empty span', async () => {
    const { loadChunk, calls } = world([win(0, 9, 11)])
    const p = await nextWindowsPage({ ...base, loadChunk })
    expect(p.windows).toEqual([win(0, 9, 11)])
    expect(p.exhausted).toBe(true)
    expect(p.emptySpanDays).toBe(5)
    expect(calls).toHaveLength(6)
    expect(p.nextFrom).toBe(6 * D)
  })

  it('an empty run that is not yet at the cutoff does not stop the search', async () => {
    const free = [win(4, 9, 11)]
    const p = await nextWindowsPage({ ...base, loadChunk: world(free).loadChunk })
    expect(p.windows).toEqual(free)
    expect(p.exhausted).toBe(true)
  })

  it('counts chunks with only too-short windows as empty', async () => {
    const free = Array.from({ length: 20 }, (_, i) => win(i, 9, 9.5 as number))
    const p = await nextWindowsPage({ ...base, loadChunk: world(free).loadChunk })
    expect(p.windows).toEqual([])
    expect(p.exhausted).toBe(true)
    expect(p.emptySpanDays).toBe(5)
  })

  it('accepts an async loadChunk', async () => {
    const free = [win(0, 9, 11)]
    const w = world(free)
    const p = await nextWindowsPage({ ...base, loadChunk: async (r) => w.loadChunk(r) })
    expect(p.windows).toEqual(free)
  })
})
