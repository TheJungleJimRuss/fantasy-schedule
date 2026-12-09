import { useState, type FormEvent } from 'react'
import { createBlock, deleteBlock, updateBlock, type Block, type GroupEvent } from '../../data'
import { toLocalMinutes } from '../../engine'
import { eventHeading } from '../events/eventTime'
import { WEEKDAY_NAMES, WEEK_ORDER, formatClock, minuteToTimeInput, timeInputToMinute } from '../format'
import { Modal } from '../timeline/Modal'
import { durationOf } from '../timeline/labels'
import { describeSpan } from './AddonsPanel'
import { blockItems } from './calendar'

const errText = (e: unknown) => (e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Something went wrong.')

export function describeBlock(b: Block): string {
  if (b.kind === 'once') return describeSpan(b.starts_at, b.ends_at)
  const days = WEEK_ORDER.filter((d) => b.weekdays.includes(d)).map((d) => WEEKDAY_NAMES[d].slice(0, 3))
  const end = b.start_minute + b.duration_minutes
  return `Every ${days.join(', ')}, ${formatClock(b.start_minute)} to ${formatClock(end)}${end > 1440 ? ' (next day)' : ''}`
}

interface Props {
  userId: string
  blocks: Block[]
  /** The user's booked Events, to warn about conflicts. */
  events: GroupEvent[]
  onChanged: () => Promise<void>
}

/** Concrete busy spans of an unsaved block across the span of the given Events. */
function blockSpans(fields: Omit<Block, 'id' | 'profile_id'>, events: GroupEvent[]): { start: number; end: number }[] {
  if (events.length === 0) return []
  const from = Math.min(...events.map((e) => toLocalMinutes(e.starts_at)))
  const to = Math.max(...events.map((e) => toLocalMinutes(e.ends_at)))
  return blockItems([{ id: 'draft', profile_id: '', ...fields } as Block], from, to)
}

type Draft = { original: Block | null; kind: 'once' | 'weekly' }

export function BlocksPanel({ userId, blocks, events, onChanged }: Props) {
  const [dialog, setDialog] = useState<Draft | null>(null)
  const sorted = [...blocks].sort((a, b) => a.label.localeCompare(b.label))
  return (
    <div className="ab">
      <p className="muted">
        Blocks are busy time that always wins over your template and extra free dates, in every group.
      </p>
      <div className="row">
        <button type="button" className="btn btn-small" onClick={() => setDialog({ original: null, kind: 'once' })}>
          Add one-off block
        </button>
        <button type="button" className="btn btn-small" onClick={() => setDialog({ original: null, kind: 'weekly' })}>
          Add weekly block
        </button>
      </div>
      {sorted.length === 0 ? (
        <p className="muted">No blocks yet.</p>
      ) : (
        <ul className="ab-list">
          {sorted.map((b) => (
            <li key={b.id} className="ab-item">
              <span className="ab-text">
                <strong>{b.label || 'Blocked'}</strong>
                <span className="muted ab-sub">
                  {b.kind === 'once' ? 'One-off' : 'Weekly'}: {describeBlock(b)}
                </span>
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                aria-label={`Edit block ${b.label || 'Blocked'}`}
                onClick={() => setDialog({ original: b, kind: b.kind })}
              >
                Edit
              </button>
            </li>
          ))}
        </ul>
      )}
      {dialog && <BlockDialog userId={userId} draft={dialog} events={events} onClose={() => setDialog(null)} onChanged={onChanged} />}
    </div>
  )
}

function BlockDialog({ userId, draft, events, onClose, onChanged }: { userId: string; draft: Draft; events: GroupEvent[]; onClose: () => void; onChanged: () => Promise<void> }) {
  const { original, kind } = draft
  const once = original?.kind === 'once' ? original : null
  const weekly = original?.kind === 'weekly' ? original : null
  const [label, setLabel] = useState(original?.label ?? '')
  const [from, setFrom] = useState(once ? once.starts_at.slice(0, 16) : '')
  const [to, setTo] = useState(once ? once.ends_at.slice(0, 16) : '')
  const [days, setDays] = useState<Set<number>>(new Set(weekly?.weekdays ?? []))
  const [start, setStart] = useState(weekly ? minuteToTimeInput(weekly.start_minute) : '19:00')
  const [end, setEnd] = useState(weekly ? minuteToTimeInput((weekly.start_minute + weekly.duration_minutes) % 1440) : '21:30')
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
      await onChanged()
      onClose()
    } catch (e) {
      setError(errText(e))
      setBusy(false)
    }
  }

  /** Names a booked Event that the block overlaps (story 41). Weekly blocks are expanded over the Events' span. */
  function conflict(spans: { start: number; end: number }[]): string | null {
    const hit = events.find((ev) => {
      const es = toLocalMinutes(ev.starts_at)
      const ee = toLocalMinutes(ev.ends_at)
      return spans.some((sp) => sp.start < ee && sp.end > es)
    })
    return hit ? `This overlaps your Event "${eventHeading(hit)}".` : null
  }

  function submit(ev: FormEvent) {
    ev.preventDefault()
    if (!label.trim()) return setError('Give the block a label.')
    let fields: Omit<Block, 'id' | 'profile_id'>
    if (kind === 'once') {
      if (!from || !to) return setError('Choose a start and an end.')
      if (toLocalMinutes(to) <= toLocalMinutes(from)) return setError('The end must be after the start.')
      fields = { kind: 'once', label: label.trim(), starts_at: from, ends_at: to, weekdays: null, start_minute: null, duration_minutes: null }
    } else {
      if (days.size === 0) return setError('Choose at least one weekday.')
      const s = timeInputToMinute(start)
      const e = timeInputToMinute(end)
      if (s === null || e === null) return setError('Enter a start and an end time.')
      fields = { kind: 'weekly', label: label.trim(), starts_at: null, ends_at: null, weekdays: [...days].sort(), start_minute: s, duration_minutes: durationOf(s, e) }
    }
    const hit = conflict(blockSpans(fields, events))
    if (hit && hit !== warning) {
      setWarning(hit) // warn once; saving again confirms
      return
    }
    void run(() => (original ? updateBlock(original.id, fields) : createBlock({ profile_id: userId, ...fields } as Omit<Block, 'id'>)))
  }

  const toggle = (d: number) =>
    setDays((p) => {
      const n = new Set(p)
      if (n.has(d)) n.delete(d)
      else n.add(d)
      return n
    })

  const title = `${original ? 'Edit' : 'Add'} ${kind === 'once' ? 'one-off' : 'weekly'} block`
  const first = days.size ? WEEK_ORDER.find((d) => days.has(d)) : undefined
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="tl-form" noValidate>
        <div className="field">
          <label htmlFor="bl-label">Label</label>
          <input id="bl-label" required maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Dentist" />
        </div>
        {kind === 'once' ? (
          <>
            <div className="field">
              <label htmlFor="bl-from">Starts</label>
              <input id="bl-from" type="datetime-local" required step={60} value={from} onChange={(e) => { setFrom(e.target.value); setWarning(null) }} />
            </div>
            <div className="field">
              <label htmlFor="bl-to">Ends</label>
              <input id="bl-to" type="datetime-local" required step={60} value={to} onChange={(e) => { setTo(e.target.value); setWarning(null) }} />
            </div>
          </>
        ) : (
          <>
            <fieldset className="tl-days">
              <legend>Weekdays</legend>
              {WEEK_ORDER.map((d) => (
                <label key={d} className="tl-check">
                  <input type="checkbox" checked={days.has(d)} onChange={() => toggle(d)} />
                  {WEEKDAY_NAMES[d]}
                </label>
              ))}
            </fieldset>
            <div className="field">
              <label htmlFor="bl-start">Start time</label>
              <input id="bl-start" type="time" required step={60} value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="bl-end">End time</label>
              <input id="bl-end" type="time" required step={60} value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
            {first !== undefined && start && end && end <= start && (
              <p className="muted">{end === '00:00' ? 'Ends at midnight.' : 'Ends the next day.'}</p>
            )}
          </>
        )}
        {warning && (
          <p role="alert" className="ab-warn">
            {warning} Save again to keep the block anyway.
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="row">
          <button type="submit" className="btn btn-small" disabled={busy}>
            {warning ? 'Save anyway' : 'Save'}
          </button>
          {original && (
            <button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => void run(() => deleteBlock(original.id))}>
              Delete
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-small" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  )
}
