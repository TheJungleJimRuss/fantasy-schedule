import { useState, type FormEvent } from 'react'
import { BLOCK_COLORS, createBlock, deleteBlock, updateBlock, type Block, type BlockColor, type GroupEvent } from '../../data'
import { MINUTES_PER_DAY, blockEventOverlaps, fromLocalMinutes, toLocalMinutes } from '../../engine'
import { errText } from '../errors'
import { eventHeading } from '../events/eventTime'
import { WEEKDAY_NAMES, WEEK_ORDER, formatClock, formatSpan } from '../format'
import { Modal } from '../Modal'
import { TimeRangeFields } from '../TimeRangeFields'
import { nextHourRange } from '../timeOptions'
import { draftToEngineBlock } from './calendar'
import { ROUTINE_PRESETS, NIGHT_SPLIT, asNight, commonTimes, routineBlocks, setAllDays, routineFromBlocks, routineToBlocks, type DayTimes, type Routine } from './routine'

type BlockFields = Omit<Block, 'id' | 'profile_id'>

/** Names an upcoming booked Event that the block overlaps (story 41). Events that have already ended are ignored. */
function eventConflict(fields: BlockFields, events: GroupEvent[]): string | null {
  const candidates = events.map((event) => ({ event, start: event.starts_at, end: event.ends_at }))
  const [hit] = blockEventOverlaps(draftToEngineBlock(fields), candidates, toLocalMinutes(new Date()))
  return hit ? `This overlaps your Event "${eventHeading(hit.event)}".` : null
}

function ColorPicker({ value, onChange }: { value: BlockColor; onChange: (c: BlockColor) => void }) {
  return (
    <fieldset className="block-colors">
      <legend>Colour</legend>
      {BLOCK_COLORS.map((c) => (
        <label key={c} className="block-color">
          <input type="radio" name="bl-color" value={c} checked={value === c} onChange={() => onChange(c)} />
          <span className="block-swatch" data-color={c} aria-hidden="true" />
          {COLOR_NAMES[c]}
        </label>
      ))}
    </fieldset>
  )
}

const COLOR_NAMES: Record<BlockColor, string> = { amber: 'Amber', rose: 'Rose', violet: 'Violet', blue: 'Blue', green: 'Green', slate: 'Slate' }

export function describeBlock(b: Block): string {
  if (b.kind === 'once') return formatSpan(b.starts_at, b.ends_at)
  const days = WEEK_ORDER.filter((d) => b.weekdays.includes(d)).map((d) => WEEKDAY_NAMES[d].slice(0, 3))
  const end = b.start_minute + b.duration_minutes
  return `Every ${days.join(', ')}, ${formatClock(b.start_minute)} to ${formatClock(end)}${end > MINUTES_PER_DAY ? ' (next day)' : ''}`
}

interface Props {
  userId: string
  blocks: Block[]
  /** The user's booked Events, to warn about conflicts. */
  events: GroupEvent[]
  onChanged: () => Promise<void>
}

type Draft = { original: Block | null; kind: 'once' | 'weekly' }

export function BlocksPanel({ userId, blocks, events, onChanged }: Props) {
  const [dialog, setDialog] = useState<Draft | null>(null)
  const [routine, setRoutine] = useState<Routine | null>(null)
  const routineButton = (preset: Routine) => {
    const saved = routineBlocks(blocks, preset.label).length > 0
    return (
      <button type="button" className="btn btn-secondary btn-small" onClick={() => setRoutine(preset)}>
        {saved ? 'Edit' : 'Add'} {preset.label.toLowerCase()}
      </button>
    )
  }
  const sorted = [...blocks].sort((a, b) => a.label.localeCompare(b.label))
  return (
    <div className="ab">
      <p className="muted">
        Blocks are your busy time, in every group. You count as free whenever you aren't blocked, unless an extra free date says otherwise.
      </p>
      <div className="row">
        <button type="button" className="btn btn-small" onClick={() => setDialog({ original: null, kind: 'once' })}>
          Add one-off block
        </button>
        <button type="button" className="btn btn-small" onClick={() => setDialog({ original: null, kind: 'weekly' })}>
          Add weekly block
        </button>
        {routineButton(ROUTINE_PRESETS.sleep)}
        {routineButton(ROUTINE_PRESETS.school)}
      </div>
      {sorted.length === 0 ? (
        <p className="muted">No blocks yet.</p>
      ) : (
        <ul className="ab-list">
          {sorted.map((b) => (
            <li key={b.id} className="ab-item">
              <span className="block-swatch" data-color={b.color} aria-hidden="true" />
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
      {routine && (
        <RoutineDialog userId={userId} preset={routine} blocks={blocks} events={events} onClose={() => setRoutine(null)} onChanged={onChanged} />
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
  const [color, setColor] = useState<BlockColor>(original?.color ?? 'amber')
  const [span, setSpan] = useState(() =>
    once ? { start: toLocalMinutes(once.starts_at), end: toLocalMinutes(once.ends_at) } : nextHourRange(toLocalMinutes(new Date())),
  )
  const [days, setDays] = useState<Set<number>>(new Set(weekly?.weekdays ?? []))
  // Weekly times as a range on day 0, so the same picker works without a date.
  const [times, setTimes] = useState(() =>
    weekly ? { start: weekly.start_minute, end: weekly.start_minute + weekly.duration_minutes } : { start: 19 * 60, end: 21 * 60 + 30 },
  )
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

  const conflict = (fields: BlockFields) => eventConflict(fields, events)

  function submit(ev: FormEvent) {
    ev.preventDefault()
    if (!label.trim()) return setError('Give the block a label.')
    let fields: BlockFields
    if (kind === 'once') {
      if (span.end <= span.start) return setError('The end must be after the start.')
      fields = { kind: 'once', label: label.trim(), color, starts_at: fromLocalMinutes(span.start), ends_at: fromLocalMinutes(span.end), weekdays: null, start_minute: null, duration_minutes: null }
    } else {
      if (days.size === 0) return setError('Choose at least one weekday.')
      if (times.end <= times.start) return setError('The end must be after the start.')
      fields = { kind: 'weekly', label: label.trim(), color, starts_at: null, ends_at: null, weekdays: [...days].sort(), start_minute: times.start, duration_minutes: times.end - times.start }
    }
    const hit = conflict(fields)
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
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="tl-form" noValidate>
        <div className="field">
          <label htmlFor="bl-label">Label</label>
          <input id="bl-label" required maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Dentist" />
        </div>
        <ColorPicker value={color} onChange={setColor} />
        {kind === 'once' ? (
          <TimeRangeFields id="bl" value={span} onChange={(v) => { setSpan(v); setWarning(null) }} multiDay />
        ) : (
          <>
            <fieldset className="day-pills">
              <legend>Weekdays</legend>
              <div className="day-pills-row">
                {WEEK_ORDER.map((d) => (
                  <label key={d} className="day-pill" title={WEEKDAY_NAMES[d]}>
                    <input type="checkbox" className="sr-only" checked={days.has(d)} onChange={() => toggle(d)} />
                    <span aria-hidden="true">{WEEKDAY_NAMES[d][0]}</span>
                    <span className="sr-only">{WEEKDAY_NAMES[d]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <TimeRangeFields id="bl" value={times} onChange={(v) => { setTimes(v); setWarning(null) }} showDate={false} />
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

/**
 * Sleep or School with its own times for each day (a later night before the weekend, an early finish on Friday).
 * Saved as one weekly block per distinct time; saving again replaces the blocks with the same label.
 */
function RoutineDialog({ userId, preset, blocks, events, onClose, onChanged }: { userId: string; preset: Routine; blocks: Block[]; events: GroupEvent[]; onClose: () => void; onChanged: () => Promise<void> }) {
  const saved = routineBlocks(blocks, preset.label)
  const [start] = useState(() => routineFromBlocks(blocks, preset))
  const [color, setColor] = useState<BlockColor>(start.color)
  const [days, setDays] = useState(start.days)
  // The times a day gets when switched back on: what it had, else the last time shown.
  const [remembered, setRemembered] = useState<(DayTimes | null)[]>(start.days)
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const name = preset.label.toLowerCase()

  function setDay(d: number, input: DayTimes | null) {
    const t = input && preset.nights ? asNight(input) : input
    setDays((p) => p.map((v, i) => (i === d ? t : v)))
    if (t) setRemembered((p) => p.map((v, i) => (i === d ? t : v)))
    setWarning(null)
  }
  const fallback = (d: number): DayTimes => remembered[d] ?? commonTimes(days) ?? preset.days.find((t) => t)!
  const shared = commonTimes(days)
  const dayFrom = preset.nights ? NIGHT_SPLIT : 0
  const differ = shared !== null && days.some((t) => t && (t.start !== shared.start || t.end !== shared.end))
  const oddDays = WEEK_ORDER.filter((d) => days[d] && shared && (days[d]!.start !== shared.start || days[d]!.end !== shared.end)).map((d) => WEEKDAY_NAMES[d])
  const [openDiff] = useState(differ)
  function setAll(input: DayTimes) {
    const t = preset.nights ? asNight(input) : input
    setDays((p) => setAllDays(p, t))
    setRemembered((p) => p.map(() => t))
    setWarning(null)
  }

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

  // New blocks go in before the old ones go, so a failed save never loses the routine.
  const replace = (fields: BlockFields[]) => async () => {
    for (const f of fields) await createBlock({ profile_id: userId, ...f } as Omit<Block, 'id'>)
    for (const b of saved) await deleteBlock(b.id)
  }

  function submit(ev: FormEvent) {
    ev.preventDefault()
    if (days.some((t) => t && t.end <= t.start)) return setError('Each end must be after its start.')
    const fields = routineToBlocks({ label: preset.label, color, days })
    if (fields.length === 0) return setError(`Choose at least one day, or remove ${name}.`)
    const hit = fields.map((f) => eventConflict(f, events)).find(Boolean) ?? null
    if (hit && hit !== warning) {
      setWarning(hit) // warn once; saving again confirms
      return
    }
    void run(replace(fields))
  }

  return (
    <Modal title={`${saved.length ? 'Edit' : 'Add'} ${name}`} onClose={onClose}>
      <form onSubmit={submit} className="tl-form" noValidate>
        <p className="muted">
          Pick the days, set the times for all of them, then change any day that differs.{preset.nights && ' A start in the morning hours means after midnight.'}
        </p>
        <ColorPicker value={color} onChange={setColor} />
        <fieldset className="day-pills">
          <legend>Days</legend>
          <div className="day-pills-row">
            {WEEK_ORDER.map((d) => (
              <label key={d} className="day-pill" title={WEEKDAY_NAMES[d]}>
                <input type="checkbox" className="sr-only" checked={days[d] !== null} onChange={(e) => setDay(d, e.target.checked ? fallback(d) : null)} />
                <span aria-hidden="true">{WEEKDAY_NAMES[d][0]}</span>
                <span className="sr-only">{WEEKDAY_NAMES[d]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {shared && (
          <fieldset className="routine-day">
            <legend>All days</legend>
            <TimeRangeFields id="rt-all" value={shared} onChange={setAll} showDate={false} dayFrom={dayFrom} />
            {differ && <p className="muted routine-note">{oddDays.join(', ')} {oddDays.length === 1 ? 'differs' : 'differ'}. Changing these times sets every day.</p>}
          </fieldset>
        )}
        {shared && (
          <details className="routine-diff" open={openDiff || undefined}>
            <summary>Different times on some days</summary>
            {WEEK_ORDER.filter((d) => days[d]).map((d) => {
              const t = days[d]!
              const odd = t.start !== shared.start || t.end !== shared.end
              return (
                <fieldset key={d} className={`routine-day${odd ? ' routine-odd' : ''}`}>
                  <legend>{WEEKDAY_NAMES[d]}</legend>
                  <TimeRangeFields id={`rt-${d}`} value={t} onChange={(v) => setDay(d, v)} showDate={false} dayFrom={dayFrom} />
                  {t.start >= MINUTES_PER_DAY && <p className="muted routine-note">Starts after midnight, early {WEEKDAY_NAMES[(d + 1) % 7]}.</p>}
                </fieldset>
              )
            })}
          </details>
        )}
        {warning && (
          <p role="alert" className="ab-warn">
            {warning} Save again to keep it anyway.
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
          {saved.length > 0 && (
            <button type="button" className="btn btn-secondary btn-small" disabled={busy} onClick={() => void run(async () => { for (const b of saved) await deleteBlock(b.id) })}>
              Remove {name}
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
