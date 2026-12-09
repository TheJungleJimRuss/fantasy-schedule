import { describe, expect, it } from 'vitest'
import { toLocalMinutes } from '../../engine'
import { validateEventTimes } from './eventTime'

const win = { start: toLocalMinutes('2027-01-08T18:00'), end: toLocalMinutes('2027-01-08T22:00') }
describe('validateEventTimes', () => {
  it('accepts a sub-range', () => expect(validateEventTimes('2027-01-08T19:00', '2027-01-08T20:00', win)).toBeNull())
  it('accepts the whole window', () => expect(validateEventTimes('2027-01-08T18:00', '2027-01-08T22:00', win)).toBeNull())
  it('rejects end <= start', () => expect(validateEventTimes('2027-01-08T20:00', '2027-01-08T20:00')).not.toBeNull())
  it('rejects outside the window', () => {
    expect(validateEventTimes('2027-01-08T17:45', '2027-01-08T20:00', win)).not.toBeNull()
    expect(validateEventTimes('2027-01-08T19:00', '2027-01-08T22:15', win)).not.toBeNull()
  })
  it('does not bound edits without a window', () => expect(validateEventTimes('2027-02-01T10:00', '2027-02-01T11:00')).toBeNull())
  it('rejects empty', () => expect(validateEventTimes('', '2027-01-08T20:00')).not.toBeNull())
})
