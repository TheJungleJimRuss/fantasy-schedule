import { describe, expect, it } from 'vitest'
import { normalizeCalendarAddress } from './calendarAddress'

const ICS = 'https://calendar.google.com/calendar/ical/me%40gmail.com/public/basic.ics'

describe('normalizeCalendarAddress', () => {
  it('turns webcal into https', () => {
    expect(normalizeCalendarAddress(' webcal://example.com/a.ics ')).toBe('https://example.com/a.ics')
  })
  it('leaves a Google secret ical address alone', () => {
    const u = 'https://calendar.google.com/calendar/ical/me%40gmail.com/private-abc123/basic.ics'
    expect(normalizeCalendarAddress(u)).toBe(u)
  })
  it('converts an add-calendar link with a base64 cid', () => {
    expect(normalizeCalendarAddress(`https://calendar.google.com/calendar/r?cid=${btoa('me@gmail.com').replace(/=+$/, '')}`)).toBe(ICS)
    expect(normalizeCalendarAddress(`https://calendar.google.com/calendar/u/0?cid=${btoa('me@gmail.com')}`)).toBe(ICS)
  })
  it('converts a plain-email cid and an embed src', () => {
    expect(normalizeCalendarAddress('https://calendar.google.com/calendar/r?cid=me@gmail.com')).toBe(ICS)
    expect(normalizeCalendarAddress('https://calendar.google.com/calendar/embed?src=me%40gmail.com&ctz=UTC')).toBe(ICS)
  })
  it('leaves other addresses and Google pages without an id alone', () => {
    expect(normalizeCalendarAddress('https://example.com/x.ics')).toBe('https://example.com/x.ics')
    expect(normalizeCalendarAddress('https://calendar.google.com/calendar/r')).toBe('https://calendar.google.com/calendar/r')
    expect(normalizeCalendarAddress('not a url')).toBe('not a url')
  })
})
