import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { formatClock } from './format'
import { foldTime } from './timeOptions'

interface Props {
  id: string
  label: string
  /** The chosen time, engine local minutes. */
  value: number
  /** Quick picks for the list. */
  choices: number[]
  /** The text of a list option (defaults to the clock time). */
  optionLabel?: (v: number) => string
  /** Reads typed text as a time, or null when it isn't one. */
  parse: (text: string) => number | null
  onChange: (v: number) => void
}

/**
 * A time box you can type an exact time into ("7:23p", "1923") or pick from a list of quick times.
 * Typing filters the list, and the typed time itself is offered first. Follows the ARIA combobox pattern.
 */
export function TimeCombo({ id, label, value, choices, optionLabel = formatClock, parse, onChange }: Props) {
  const listId = useId()
  const [text, setText] = useState(formatClock(value))
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState(false) // the text was edited since the list opened
  const [active, setActive] = useState(0)
  const [invalid, setInvalid] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => setText(formatClock(value)), [value])

  const exact = typed ? parse(text) : null
  const matches = typed ? choices.filter((v) => foldTime(formatClock(v)).startsWith(foldTime(text))) : choices
  const items = exact !== null ? [exact, ...matches.filter((v) => v !== exact)] : matches

  // Keep the active option in view.
  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  function show() {
    setTyped(false)
    setActive(Math.max(0, choices.indexOf(value)))
    setOpen(true)
  }

  function commit(v: number) {
    setOpen(false)
    setInvalid(false)
    setText(formatClock(v))
    if (v !== value) onChange(v)
  }

  /** Leaving the box: take the typed time, or go back to the last good one. */
  function settle() {
    setOpen(false)
    if (!typed) return setText(formatClock(value))
    const v = parse(text)
    if (v === null) {
      setInvalid(true)
      setText(formatClock(value))
    } else commit(v)
    setTyped(false)
  }

  function onKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return show()
      const step = e.key === 'ArrowDown' ? 1 : -1
      setActive((a) => Math.min(Math.max(a + step, 0), items.length - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (open && items[active] !== undefined) commit(items[active])
      else settle()
      setTyped(false)
    } else if (e.key === 'Escape' && open) {
      e.preventDefault()
      e.stopPropagation() // close the list, not the dialog
      setOpen(false)
      setTyped(false)
      setText(formatClock(value))
    }
  }

  return (
    <div className="field combo">
      <label htmlFor={id}>{label}</label>
      <div className="combo-box">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && items[active] !== undefined ? `${listId}-${active}` : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${id}-hint` : undefined}
          autoComplete="off"
          value={text}
          onFocus={(e) => {
            e.target.select()
            setInvalid(false)
          }}
          onClick={() => !open && show()}
          onChange={(e) => {
            setText(e.target.value)
            setTyped(true)
            setInvalid(false)
            setActive(0)
            setOpen(true)
          }}
          onBlur={settle}
          onKeyDown={onKey}
        />
        <button type="button" className="combo-toggle" tabIndex={-1} aria-label={`Show ${label.toLowerCase()} times`} onMouseDown={(e) => e.preventDefault()} onClick={() => (open ? setOpen(false) : show())}>
          <svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true">
            <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </button>
        {open && items.length > 0 && (
          <ul id={listId} role="listbox" aria-label={`${label} times`} className="combo-list" ref={listRef}>
            {items.map((v, i) => (
              <li
                key={v}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={i === active}
                className={v === value ? 'combo-current' : undefined}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => commit(v)}
                onMouseMove={() => setActive(i)}
              >
                {optionLabel(v)}
              </li>
            ))}
          </ul>
        )}
      </div>
      {invalid && (
        <p id={`${id}-hint`} className="error combo-hint">
          Type a time like 7:23 pm or 19:23.
        </p>
      )}
    </div>
  )
}
