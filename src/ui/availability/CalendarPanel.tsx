import { useEffect, useMemo, useState } from 'react'
import type { Block, DateAddon, GroupEvent } from '../../data'
import { freeIntervals, localMinutesToDate, type WeeklyRange } from '../../engine'
import { eventHeading } from '../events/eventTime'
import { WEEKDAY_NAMES, formatClock } from '../format'
import { type BusyItem, blockItems, eventItems, sliceForDay, sliceIntervals, weekStart } from './calendar'

interface Props {
  weekly: WeeklyRange[]
  addons: DateAddon[]
  blocks: Block[]
  events: GroupEvent[]
  groupNames: Map<string, string>
}

const WIDE = '(min-width: 64rem)'
const HOURS = Array.from({ length: 24 }, (_, h) => h)
const hourLabel = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: 'numeric' })
const pct = (m: number) => `${(m / 1440) * 100}%`
const clock = (m: number) => formatClock(m === 1440 ? 1440 : m)

function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches)
  useEffect(() => {
    const mq = window.matchMedia(WIDE)
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

/** Greedy side-by-side lanes so overlapping busy items stay readable. */
function lanes(items: { start: number; end: number }[]): { lane: number; count: number }[] {
  const order = items.map((_, i) => i).sort((a, b) => items[a].start - items[b].start)
  const ends: number[] = []
  const lane = new Array<number>(items.length).fill(0)
  for (const i of order) {
    let l = ends.findIndex((e) => e <= items[i].start)
    if (l === -1) l = ends.length
    ends[l] = items[i].end
    lane[i] = l
  }
  return items.map((_, i) => ({ lane: lane[i], count: Math.max(1, ends.length) }))
}

export function CalendarPanel({ weekly, addons, blocks, events, groupNames }: Props) {
  const wide = useWide()
  const [offset, setOffset] = useState(0)
  const start = weekStart(new Date(), offset)
  const end = start + 7 * 1440
  const todayStart = weekStart(new Date(), 0) + ((new Date().getDay() + 6) % 7) * 1440
  const [selected, setSelected] = useState((new Date().getDay() + 6) % 7) // 0 = Monday

  const { free, busy } = useMemo(() => {
    const bs = blockItems(blocks, start, end)
    const es = eventItems(events, groupNames, eventHeading, start, end)
    const free = freeIntervals(
      {
        weeklyRanges: weekly,
        dateAddons: addons.map((a) => ({ start: a.starts_at, end: a.ends_at })),
        blocks: blocks.map((b) =>
          b.kind === 'once'
            ? { kind: 'once' as const, label: b.label, start: b.starts_at, end: b.ends_at }
            : { kind: 'weekly' as const, label: b.label, weekdays: b.weekdays, startMinute: b.start_minute, durationMinutes: b.duration_minutes },
        ),
        events: events.map((e) => ({ id: e.id, start: e.starts_at, end: e.ends_at })),
      },
      { start, end },
    )
    return { free, busy: [...bs, ...es] as BusyItem[] }
  }, [weekly, addons, blocks, events, groupNames, start, end])

  const dayIndexes = wide ? [0, 1, 2, 3, 4, 5, 6] : [selected]
  const dayName = (i: number) => WEEKDAY_NAMES[(i + 1) % 7]
  const dayDate = (i: number) => localMinutesToDate(start + i * 1440).toLocaleDateString([], { day: 'numeric', month: 'short' })
  const weekLabel = `${dayDate(0)} to ${dayDate(6)}`

  return (
    <div className="tl cal">
      <div className="cal-nav row">
        <button type="button" className="btn btn-secondary btn-small" onClick={() => setOffset(offset - 1)}>
          Previous week
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={() => setOffset(0)} disabled={offset === 0}>
          This week
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={() => setOffset(offset + 1)}>
          Next week
        </button>
        <strong role="status" aria-live="polite" className="cal-week">
          {weekLabel}
        </strong>
      </div>
      {!wide && (
        <div className="tl-tabs" role="group" aria-label="Day of the week">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <button key={i} type="button" className="tl-tab" aria-pressed={i === selected} aria-label={`${dayName(i)} ${dayDate(i)}`} onClick={() => setSelected(i)}>
              {dayName(i).slice(0, 3)}
            </button>
          ))}
        </div>
      )}
      <p className="muted cal-legend">
        <span className="cal-key cal-key-free" aria-hidden="true" /> Free
        <span className="cal-key cal-key-busy" aria-hidden="true" /> Busy (blocks and booked Events)
      </p>
      <div className="tl-grid" style={{ ['--tl-cols' as string]: dayIndexes.length }}>
        <div className="tl-gutter" aria-hidden="true">
          <div className="cal-head-spacer" />
          <div className="tl-hours">
            {HOURS.map((h) => (
              <span key={h} style={{ top: pct(h * 60) }}>
                {h === 0 ? '' : hourLabel(h)}
              </span>
            ))}
          </div>
        </div>
        {dayIndexes.map((i) => {
          const dayStart = start + i * 1440
          const freeSlices = sliceIntervals(free, dayStart)
          const busySlices = busy.flatMap((b) => {
            const s = sliceForDay(b.start, b.end, dayStart)
            return s ? [{ item: b, ...s }] : []
          })
          const lay = lanes(busySlices)
          const isToday = dayStart === todayStart
          return (
            <section key={i} className="tl-day" aria-labelledby={`cal-day-${i}`}>
              <div className="cal-head">
                <h3 id={`cal-day-${i}`}>
                  {dayName(i).slice(0, 3)} {dayDate(i)}
                  {isToday && <span className="cal-today"> (today)</span>}
                </h3>
              </div>
              <div className="tl-body">
                <div className="tl-lines" aria-hidden="true">
                  {HOURS.map((h) => (
                    <i key={h} style={{ top: pct(h * 60) }} />
                  ))}
                </div>
                {freeSlices.map((s, k) => (
                  <div key={k} className="cal-free" aria-hidden="true" style={{ top: pct(s.start), height: pct(s.end - s.start) }} />
                ))}
                {busySlices.map((s, k) => {
                  const { lane, count } = lay[k]
                  const text = `${s.item.label}${s.item.detail ? ` (${s.item.detail})` : ''}, ${clock(s.start)} to ${clock(s.end)}`
                  return (
                    <div
                      key={`${s.item.key}-${k}`}
                      className="cal-busy"
                      data-kind={s.item.kind}
                      title={text}
                      style={{ top: pct(s.start), height: pct(s.end - s.start), left: `${(lane / count) * 100}%`, width: `${100 / count}%` }}
                    >
                      {s.end - s.start >= 30 && (
                        <span>
                          {s.item.label}
                          {s.item.detail && <small> {s.item.detail}</small>}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
              <ul className="cal-list">
                {freeSlices.length === 0 && busySlices.length === 0 && <li className="muted">Nothing here.</li>}
                {freeSlices.map((s, k) => (
                  <li key={`f${k}`}>
                    <strong>Free</strong> {clock(s.start)} to {clock(s.end)}
                  </li>
                ))}
                {busySlices.map((s, k) => (
                  <li key={`b${k}`}>
                    <strong>{s.item.kind === 'event' ? 'Event' : 'Blocked'}</strong> {s.item.label}
                    {s.item.detail ? ` (${s.item.detail})` : ''}, {clock(s.start)} to {clock(s.end)}
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
