import { describe, expect, it } from 'vitest'
import { formatClock } from '../format'
import { segmentLabel } from './labels'

const seg = (startMinute: number, endMinute: number, continuesFromPrevious = false, continuesToNext = false) => ({
  startMinute,
  endMinute,
  continuesFromPrevious,
  continuesToNext,
})

describe('segmentLabel', () => {
  it('calls a full-day block All day', () => {
    expect(segmentLabel(seg(0, 1440))).toBe('All day')
    expect(segmentLabel(seg(0, 1440, true, true))).toBe('All day')
  })
  it('calls a carried block ending at midnight All day', () => {
    expect(segmentLabel(seg(0, 1440, true))).toBe('All day')
  })
  it('says until for a carried block ending mid-day', () => {
    expect(segmentLabel(seg(0, 480, true))).toBe(`until ${formatClock(480)}`)
  })
  it('says from midnight instead of 12:00 AM', () => {
    expect(segmentLabel(seg(0, 600))).toBe('from midnight')
  })
  it('shows the start time and a continue arrow', () => {
    expect(segmentLabel(seg(1200, 1440, false, true))).toBe(`${formatClock(1200)} ↴`)
  })
})
