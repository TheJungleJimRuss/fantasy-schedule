import { useState } from 'react'
import { MINUTES_PER_DAY, fromLocalMinutes, splitLocal, toLocalMinutes } from '../engine'
import { formatClock, formatDuration as formatLength, formatSpan } from './format'
import { endChoices, endChoicesOnDay, endsLaterDay, moveStart, startChoices, type Bounds } from './timeOptions'

const dayStartOf = (m: number): number => Math.floor(m / MINUTES_PER_DAY) * MINUTES_PER_DAY
const dateOf = (m: number): string => splitLocal(fromLocalMinutes(m)).date
const parseDate = (d: string): number => toLocalMinutes(`${d}T00:00`)

interface Props {
  /** Prefix for the field ids. */
  id: string
  /** Start and end in engine local minutes. */
  value: Bounds
  onChange: (value: Bounds) => void
  /** Show a date field (off for weekly times, where only the time of day matters). */
  showDate?: boolean
  /** Offer "Ends on a later day" for ranges longer than 24 hours. */
  multiDay?: boolean
  /** The range must stay inside these. */
  bounds?: Bounds
}

/**
 * A day plus start and end lists in 15-minute steps. Each end option shows the length ("9:00 PM (2 h)"),
 * changing the start keeps the length, and a summary line reads the whole range back.
 */
export function TimeRangeFields({ id, value, onChange, showDate = true, multiDay = false, bounds }: Props) {
  const { start, end } = value
  const [laterDay, setLaterDay] = useState(multiDay && end - start > MINUTES_PER_DAY)

  const starts = startChoices(start, start, bounds)
  const ends = laterDay ? endChoicesOnDay(start, end, end, bounds) : endChoices(start, end, bounds)
  const endLabel = (v: number) => {
    const length = v > start ? ` (${formatLength(v - start)}${!laterDay && endsLaterDay(start, v) ? ', next day' : ''})` : ''
    return `${formatClock(v)}${length}`
  }

  function setDate(d: string) {
    if (!d) return
    const shift = parseDate(d) - dayStartOf(start)
    onChange({ start: start + shift, end: end + shift })
  }

  function setEndDate(d: string) {
    if (!d) return
    const next = parseDate(d) + (end - dayStartOf(end))
    onChange({ start, end: next > start ? next : start + 60 })
  }

  function toggleLaterDay(on: boolean) {
    setLaterDay(on)
    if (on && !endsLaterDay(start, end)) onChange({ start, end: end + MINUTES_PER_DAY })
    if (!on && end - start > MINUTES_PER_DAY) onChange({ start, end: start + ((end - start) % MINUTES_PER_DAY || MINUTES_PER_DAY) })
  }

  const dateMin = bounds && dateOf(bounds.start)
  const dateMax = bounds && dateOf(bounds.end - 1)
  return (
    <div className={laterDay ? 'when when-multi' : 'when'}>
      {showDate && (
        <div className="field when-date">
          <label htmlFor={`${id}-date`}>{laterDay ? 'Start date' : 'Date'}</label>
          <input id={`${id}-date`} type="date" required value={dateOf(start)} min={dateMin} max={dateMax} onChange={(e) => setDate(e.target.value)} />
        </div>
      )}
      <div className="field">
        <label htmlFor={`${id}-start`}>Start</label>
        <select id={`${id}-start`} value={start} onChange={(e) => onChange(moveStart(value, +e.target.value, bounds))}>
          {starts.map((v) => (
            <option key={v} value={v}>
              {formatClock(v)}
            </option>
          ))}
        </select>
      </div>
      {laterDay && (
        <div className="field when-date">
          <label htmlFor={`${id}-end-date`}>End date</label>
          <input id={`${id}-end-date`} type="date" required value={dateOf(end)} min={dateOf(start)} max={dateMax} onChange={(e) => setEndDate(e.target.value)} />
        </div>
      )}
      <div className="field">
        <label htmlFor={`${id}-end`}>End</label>
        <select id={`${id}-end`} value={end} onChange={(e) => onChange({ start, end: +e.target.value })}>
          {ends.map((v) => (
            <option key={v} value={v}>
              {endLabel(v)}
            </option>
          ))}
        </select>
      </div>
      {multiDay && (
        <label className="tl-check when-later">
          <input type="checkbox" checked={laterDay} onChange={(e) => toggleLaterDay(e.target.checked)} />
          Ends on a later day
        </label>
      )}
      {showDate && end > start && (
        <p className="muted when-summary" aria-live="polite">
          {formatSpan(start, end)} · {formatLength(end - start)}
        </p>
      )}
      {end <= start && <p className="error">The end must be after the start.</p>}
    </div>
  )
}
