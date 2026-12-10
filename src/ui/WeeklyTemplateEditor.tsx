import { useEffect, useRef, useState } from 'react'
import { copyDay, daySegments, type WeeklyRange } from '../engine'
import { errText } from './errors'
import { WEEKDAY_NAMES, WEEK_ORDER, hourLabel } from './format'
import { CopyDialog } from './timeline/CopyDialog'
import { DayTrack } from './timeline/DayTrack'
import { RangeDialog } from './timeline/RangeDialog'
import { sameRange } from './timeline/labels'

// Drag timeline editor. Contract: current ranges in, the full next list out through onChange.
interface Props {
  ranges: WeeklyRange[]
  /** Receives the full next list (unmerged). Should throw on failure. */
  onChange: (next: WeeklyRange[]) => Promise<void>
}

type Dialog = { kind: 'range'; weekday: number; original: WeeklyRange | null } | { kind: 'copy'; from: number }

const WIDE = '(min-width: 64rem)'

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

const HOURS = Array.from({ length: 24 }, (_, h) => h)

export function WeeklyTemplateEditor({ ranges, onChange }: Props) {
  const wide = useWide()
  const [selected, setSelected] = useState(() => new Date().getDay())
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function apply(next: WeeklyRange[], closeDialog = true) {
    setBusy(true)
    setError(null)
    try {
      await onChange(next)
      if (closeDialog) setDialog(null)
    } catch (e) {
      setError(errText(e, 'Could not save.'))
    } finally {
      setBusy(false)
    }
  }

  const close = () => {
    setDialog(null)
    setError(null)
  }
  const gridRef = useRef<HTMLDivElement>(null)
  // Once on mount: scroll the grid's own scroll box so 8 AM sits just under the sticky day headings.
  // The page itself stays put, so the tabs and hint stay in view.
  useEffect(() => {
    const grid = gridRef.current
    const body = grid?.querySelector<HTMLElement>('.tl-body')
    if (!grid || !body) return
    // The headings are sticky, so scrolling by 8 hours of track puts 8 AM right under them.
    grid.scrollTop = (8 / 24) * body.clientHeight - 12 // a little slack so the 8 AM label is not clipped
  }, [])
  const days = wide ? WEEK_ORDER : [selected]

  return (
    <div className="tl">
      {!wide && (
        <div className="tl-tabs" role="group" aria-label="Day of the week">
          {WEEK_ORDER.map((d) => (
            <button
              key={d}
              type="button"
              className="tl-tab"
              aria-pressed={d === selected}
              aria-label={WEEKDAY_NAMES[d]}
              onClick={() => setSelected(d)}
            >
              {WEEKDAY_NAMES[d].slice(0, 3)}
            </button>
          ))}
        </div>
      )}
      <p className="muted tl-hint">
        {wide ? 'Drag on a day' : 'Drag on the day'} to sketch free time (snaps to 15 minutes), or select a block to type
        exact times. Ranges can cross midnight; overlapping ranges merge.
      </p>
      <div className="tl-grid" ref={gridRef} style={{ ['--tl-cols' as string]: days.length }}>
        <div className="tl-gutter" aria-hidden="true">
          <div className="tl-head-spacer" />
          <div className="tl-hours">
            {HOURS.map((h) => (
              <span key={h} style={{ top: `${(h / 24) * 100}%` }}>
                {h === 0 ? '' : hourLabel(h)}
              </span>
            ))}
          </div>
        </div>
        {days.map((weekday) => {
          const name = WEEKDAY_NAMES[weekday]
          const hasBlocks = daySegments(ranges, weekday).length > 0
          return (
            <section key={weekday} className="tl-day" aria-labelledby={`tl-day-${weekday}`}>
              <div className="tl-head">
                <h3 id={`tl-day-${weekday}`}>{name}</h3>
                <div className="tl-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    disabled={busy}
                    aria-label={`Add a range on ${name}`}
                    onClick={() => setDialog({ kind: 'range', weekday, original: null })}
                  >
                    Add range
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    disabled={busy}
                    aria-label={`Copy ${name} to other days`}
                    onClick={() => setDialog({ kind: 'copy', from: weekday })}
                  >
                    Copy to…
                  </button>
                </div>
              </div>
              <div className="tl-body">
                <div className="tl-lines" aria-hidden="true">
                  {HOURS.map((h) => (
                    <i key={h} style={{ top: `${(h / 24) * 100}%` }} />
                  ))}
                </div>
                <DayTrack
                  weekday={weekday}
                  ranges={ranges}
                  disabled={busy}
                  onCreate={(r) => void apply([...ranges, r], false)}
                  onOpen={(r) => {
                    setError(null)
                    setDialog({ kind: 'range', weekday: r.weekday, original: r })
                  }}
                />
              </div>
              {!hasBlocks && <p className="muted tl-empty">No free time on this day.</p>}
            </section>
          )
        })}
      </div>
      {error && !dialog && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {dialog?.kind === 'range' && (
        <RangeDialog
          weekday={dialog.weekday}
          original={dialog.original}
          busy={busy}
          error={error}
          onClose={close}
          onSave={(range) =>
            void apply([...ranges.filter((r) => !dialog.original || !sameRange(r, dialog.original)), range])
          }
          onDelete={() => void apply(ranges.filter((r) => !dialog.original || !sameRange(r, dialog.original)))}
        />
      )}
      {dialog?.kind === 'copy' && (
        <CopyDialog
          from={dialog.from}
          busy={busy}
          error={error}
          onClose={close}
          onCopy={(targets) => void apply(copyDay(ranges, dialog.from, targets))}
        />
      )}
    </div>
  )
}
