import { useRef, useState, type PointerEvent } from 'react'
import { daySegments, dragToRange, pixelToMinute, type WeeklyRange } from '../../engine'
import { formatClock } from '../format'
import { describeRange } from './labels'

interface Props {
  weekday: number
  ranges: WeeklyRange[]
  disabled: boolean
  onCreate: (range: WeeklyRange) => void
  onOpen: (range: WeeklyRange) => void
}

const pct = (m: number) => `${(m / 1440) * 100}%`

/** One day as a vertical 24-hour track. Drag on empty space to sketch a range; blocks are buttons. */
export function DayTrack({ weekday, ranges, disabled, onCreate, onOpen }: Props) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null)
  const segments = daySegments(ranges, weekday)

  const minuteAt = (e: PointerEvent) => {
    const rect = trackRef.current!.getBoundingClientRect()
    return pixelToMinute(e.clientY - rect.top, rect.height)
  }

  function down(e: PointerEvent<HTMLDivElement>) {
    if (disabled || e.target !== e.currentTarget || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const m = minuteAt(e)
    setDrag({ from: m, to: m })
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (drag) setDrag({ ...drag, to: minuteAt(e) })
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (!drag) return
    const range = dragToRange(weekday, drag.from, minuteAt(e))
    setDrag(null)
    if (range) onCreate(range)
  }

  const preview = drag ? dragToRange(weekday, drag.from, drag.to) : null

  return (
    <div
      ref={trackRef}
      className="tl-track"
      data-weekday={weekday}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => setDrag(null)}
    >
      {segments.map((seg, i) => {
        const r = seg.range
        const long = seg.endMinute - seg.startMinute >= 45
        return (
          <button
            key={`${r.weekday}-${r.startMinute}-${i}`}
            type="button"
            className="tl-block"
            data-from-prev={seg.continuesFromPrevious || undefined}
            data-to-next={seg.continuesToNext || undefined}
            style={{ top: pct(seg.startMinute), height: pct(seg.endMinute - seg.startMinute) }}
            aria-label={describeRange(r)}
            title={describeRange(r)}
            disabled={disabled}
            onClick={() => onOpen(r)}
          >
            {long && (
              <span>
                {seg.continuesFromPrevious ? `until ${formatClock(seg.endMinute)}` : formatClock(seg.startMinute)}
                {seg.continuesToNext ? ' ↴' : ''}
              </span>
            )}
          </button>
        )
      })}
      {preview && (
        <div
          className="tl-ghost"
          aria-hidden="true"
          style={{ top: pct(preview.startMinute), height: pct(preview.durationMinutes) }}
        >
          {formatClock(preview.startMinute)} – {formatClock(preview.startMinute + preview.durationMinutes)}
        </div>
      )}
    </div>
  )
}
