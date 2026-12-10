import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { MINUTES_PER_DAY, heatmap, localMinutesToDate, toLocalMinutes, weekStart as weekStartOf, type HeatmapBucket } from '../../engine'
import { errText } from '../errors'
import { formatClock, formatDay } from '../format'
import { loadMembersForRange } from '../groupData'
import { BUCKET, SLOTS_PER_DAY, visibleSlots } from './weekMath'

interface Props {
  groupId: string
  names: { id: string; name: string }[]
  /** Changes whenever the group data was reloaded (e.g. an Event was booked), so the week is refetched. */
  version: unknown
}

const dayHeader = (start: number) => localMinutesToDate(start).toLocaleDateString([], { weekday: 'short', day: 'numeric' })
const rangeLabel = (start: number) =>
  `${localMinutesToDate(start).toLocaleDateString([], { day: 'numeric', month: 'short' })} to ${localMinutesToDate(start + 6 * MINUTES_PER_DAY).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}`

export function HeatmapSection({ groupId, names, version }: Props) {
  const thisWeek = useMemo(() => weekStartOf(toLocalMinutes(new Date())), [])
  const [weekStart, setWeekStart] = useState(thisWeek)
  const [buckets, setBuckets] = useState<HeatmapBucket[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)
  const [selected, setSelected] = useState<number | null>(null) // bucket index
  const [focusIdx, setFocusIdx] = useState<number | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const headingId = useId()
  const total = names.length
  const nameOf = useMemo(() => new Map(names.map((n) => [n.id, n.name])), [names])
  const idsKey = names.map((n) => n.id).join(',')

  useEffect(() => {
    let cancelled = false
    const ids = idsKey ? idsKey.split(',') : []
    loadMembersForRange(groupId, ids, { start: weekStart, end: weekStart + 7 * MINUTES_PER_DAY })
      .then((members) => {
        if (cancelled) return
        setBuckets(heatmap(members, { start: weekStart, end: weekStart + 7 * MINUTES_PER_DAY }, BUCKET))
        setError(null)
      })
      .catch((e) => !cancelled && setError(errText(e, 'Could not load the heatmap.')))
    return () => {
      cancelled = true
    }
  }, [groupId, idsKey, weekStart, version])

  function go(delta: number) {
    setBuckets(null)
    setSelected(null)
    setFocusIdx(null)
    setWeekStart((w) => weekStartOf(w, delta))
  }

  // bucket index = day * SLOTS_PER_DAY + slot
  const rows = useMemo(() => {
    if (!buckets) return null
    const freeBySlot = Array.from({ length: SLOTS_PER_DAY }, (_, s) => buckets.some((b, i) => i % SLOTS_PER_DAY === s && b.freeCount > 0))
    const { first, last } = visibleSlots(freeBySlot, showAll)
    return Array.from({ length: last - first + 1 }, (_, k) => first + k)
  }, [buckets, showAll])

  const cellIndex = (day: number, slot: number) => day * SLOTS_PER_DAY + slot
  const tabIdx = focusIdx ?? selected ?? (rows ? cellIndex(0, rows[0]) : 0)

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!rows) return
    const cur = Number((e.target as HTMLElement).dataset.idx)
    if (Number.isNaN(cur)) return
    let day = Math.floor(cur / SLOTS_PER_DAY)
    let r = rows.indexOf(cur % SLOTS_PER_DAY)
    if (e.key === 'ArrowRight') day = Math.min(6, day + 1)
    else if (e.key === 'ArrowLeft') day = Math.max(0, day - 1)
    else if (e.key === 'ArrowDown') r = Math.min(rows.length - 1, r + 1)
    else if (e.key === 'ArrowUp') r = Math.max(0, r - 1)
    else if (e.key === 'Home') r = 0
    else if (e.key === 'End') r = rows.length - 1
    else return
    e.preventDefault()
    const next = cellIndex(day, rows[r])
    setFocusIdx(next)
    gridRef.current?.querySelector<HTMLElement>(`[data-idx="${next}"]`)?.focus()
  }

  const sel = selected !== null && buckets ? buckets[selected] : null
  const legendCounts = total <= 7 ? Array.from({ length: total + 1 }, (_, i) => i) : [0, Math.round(total / 4), Math.round(total / 2), Math.round((3 * total) / 4), total]

  return (
    <section aria-labelledby={headingId} className="hm">
      <h2 id={headingId}>Who is free, week by week</h2>
      <div className="hm-nav">
        <button type="button" className="btn btn-secondary hm-arrow" onClick={() => go(-1)} aria-label="Previous week">
          ‹
        </button>
        <div className="hm-nav-mid" role="status">
          <strong>{rangeLabel(weekStart)}</strong>
          {weekStart !== thisWeek && (
            <button type="button" className="btn btn-secondary btn-small" onClick={() => { setBuckets(null); setSelected(null); setFocusIdx(null); setWeekStart(thisWeek) }}>
              This week
            </button>
          )}
        </div>
        <button type="button" className="btn btn-secondary hm-arrow" onClick={() => go(1)} aria-label="Next week">
          ›
        </button>
      </div>

      <ul className="plain hm-legend" aria-label="Legend: shade shows how many members are free">
        {legendCounts.map((c, i) => (
          <li key={c}>
            <span className="hm-swatch" style={heat(c, total)} data-full={c === total && total > 0 ? '' : undefined} data-zero={c === 0 ? '' : undefined} aria-hidden="true">
              {c > 0 ? c : ''}
            </span>
            {(i === 0 || i === legendCounts.length - 1) && <span>{i === 0 ? '0 free' : `All ${total} free`}</span>}
          </li>
        ))}
      </ul>

      <label className="hm-toggle">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show all 24 hours
      </label>

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!buckets && !error && <p role="status">Loading…</p>}
      {buckets && rows && (
        <div className="hm-scroll">
          <div ref={gridRef} role="grid" aria-label={`Availability for ${rangeLabel(weekStart)}. Arrow keys move between times.`} className="hm-grid" onKeyDown={onKeyDown}>
            <div role="row" className="hm-row hm-head">
              <span role="columnheader" className="hm-corner">
                <span className="sr-only">Time</span>
              </span>
              {Array.from({ length: 7 }, (_, d) => (
                <span role="columnheader" key={d} className="hm-day" aria-label={formatDay(weekStart + d * MINUTES_PER_DAY)}>
                  {dayHeader(weekStart + d * MINUTES_PER_DAY)}
                </span>
              ))}
            </div>
            {rows.map((slot) => (
              <div role="row" className="hm-row" key={slot}>
                <span role="rowheader" className="hm-time">
                  <span className={slot % 2 === 0 ? undefined : 'sr-only'}>{formatClock(weekStart + slot * BUCKET)}</span>
                </span>
                {Array.from({ length: 7 }, (_, d) => {
                  const idx = cellIndex(d, slot)
                  const b = buckets[idx]
                  const full = total > 0 && b.freeCount === total
                  return (
                    <span role="gridcell" key={d} aria-selected={selected === idx}>
                      <button
                        type="button"
                        className="hm-cell"
                        data-idx={idx}
                        data-full={full ? '' : undefined}
                        data-zero={b.freeCount === 0 ? '' : undefined}
                        data-selected={selected === idx ? '' : undefined}
                        style={heat(b.freeCount, total)}
                        tabIndex={idx === tabIdx ? 0 : -1}
                        onClick={() => {
                          setSelected(idx)
                          setFocusIdx(idx)
                        }}
                        onFocus={() => setFocusIdx(idx)}
                        aria-label={`${formatDay(b.start)}, ${formatClock(b.start)} to ${formatClock(b.end)}: ${b.freeCount} of ${total} free`}
                      >
                        {b.freeCount > 0 ? b.freeCount : ''}
                      </button>
                    </span>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="hm-panel" role="region" aria-live="polite" aria-label="Selected time">
        {sel ? (
          <>
            <p className="hm-panel-time">
              <strong>
                {formatDay(sel.start)}, {formatClock(sel.start)} to {formatClock(sel.end)}
              </strong>
              <button type="button" className="hm-close" onClick={() => setSelected(null)} aria-label="Clear selection">
                Close
              </button>
            </p>
            <p>
              <strong>Free ({sel.freeCount}):</strong> {sel.freeIds.length ? sel.freeIds.map((id) => nameOf.get(id) ?? 'Unnamed member').join(', ') : 'nobody'}
            </p>
            <p>
              <strong>Busy ({sel.busyIds.length}):</strong> {sel.busyIds.length ? sel.busyIds.map((id) => nameOf.get(id) ?? 'Unnamed member').join(', ') : 'nobody'}
            </p>
          </>
        ) : (
          <p className="muted">Select a time to see who is free and who is busy.</p>
        )}
      </div>
    </section>
  )
}

/** Inline style: --r is the share of members free (0 to 1). */
function heat(count: number, total: number): React.CSSProperties {
  return { '--r': total > 0 ? count / total : 0 } as React.CSSProperties
}
