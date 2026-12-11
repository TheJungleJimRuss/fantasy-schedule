import { describe, expect, it } from 'vitest'
import { CalendarParseError, parseCalendar } from './ical'
import { toLocalMinutes } from './time'

const m = (s: string) => toLocalMinutes(s)
const cal = (...lines: string[]) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//test//EN', ...lines, 'END:VCALENDAR'].join('\r\n')
const ev = (...lines: string[]) => ['BEGIN:VEVENT', 'DTSTAMP:20260101T000000Z', ...lines, 'END:VEVENT'].join('\r\n')
const WIDE = { from: m('2026-01-01T00:00'), to: m('2027-01-01T00:00') }

const NY_TZ = [
  'BEGIN:VTIMEZONE',
  'TZID:America/New_York',
  'BEGIN:DAYLIGHT',
  'TZOFFSETFROM:-0500',
  'TZOFFSETTO:-0400',
  'TZNAME:EDT',
  'DTSTART:20070311T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'TZOFFSETFROM:-0400',
  'TZOFFSETTO:-0500',
  'TZNAME:EST',
  'DTSTART:20071104T020000',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
].join('\r\n')

describe('parseCalendar: single entries', () => {
  it('reads a UTC entry into the person zone', () => {
    const text = cal(ev('UID:a@x', 'SUMMARY:Dentist', 'DTSTART:20260615T140000Z', 'DTEND:20260615T150000Z'))
    const { entries } = parseCalendar(text, { timeZone: 'America/New_York', ...WIDE })
    expect(entries).toEqual([{ uid: 'a@x', title: 'Dentist', start: m('2026-06-15T10:00'), end: m('2026-06-15T11:00') }])
  })

  it('reads a TZID entry using the feed VTIMEZONE and converts to the person zone', () => {
    const text = cal(
      NY_TZ,
      ev('UID:b@x', 'SUMMARY:Call', 'DTSTART;TZID=America/New_York:20260615T090000', 'DTEND;TZID=America/New_York:20260615T100000'),
    )
    const { entries } = parseCalendar(text, { timeZone: 'Europe/London', ...WIDE })
    expect(entries).toHaveLength(1)
    expect(entries[0].start).toBe(m('2026-06-15T14:00'))
    expect(entries[0].end).toBe(m('2026-06-15T15:00'))
  })

  it('falls back to the IANA zone name when the feed has no VTIMEZONE', () => {
    const text = cal(ev('UID:c@x', 'SUMMARY:Call', 'DTSTART;TZID=America/New_York:20260615T090000', 'DTEND;TZID=America/New_York:20260615T100000'))
    const { entries } = parseCalendar(text, { timeZone: 'Europe/London', ...WIDE })
    expect(entries[0].start).toBe(m('2026-06-15T14:00'))
    expect(entries[0].end).toBe(m('2026-06-15T15:00'))
  })

  it('takes floating times as already in the person zone', () => {
    const text = cal(ev('UID:d@x', 'SUMMARY:Lunch', 'DTSTART:20260615T120000', 'DTEND:20260615T130000'))
    const { entries } = parseCalendar(text, { timeZone: 'Asia/Tokyo', ...WIDE })
    expect(entries[0].start).toBe(m('2026-06-15T12:00'))
    expect(entries[0].end).toBe(m('2026-06-15T13:00'))
  })

  it('converts a UTC entry across a BST change', () => {
    const text = cal(
      ev('UID:w@x', 'SUMMARY:Winter', 'DTSTART:20260328T090000Z', 'DTEND:20260328T100000Z'),
      ev('UID:s@x', 'SUMMARY:Summer', 'DTSTART:20260330T090000Z', 'DTEND:20260330T100000Z'),
    )
    const { entries } = parseCalendar(text, { timeZone: 'Europe/London', ...WIDE })
    expect(entries.map((e) => [e.title, e.start])).toEqual([
      ['Winter', m('2026-03-28T09:00')],
      ['Summer', m('2026-03-30T10:00')],
    ])
  })

  it('uses DURATION when DTEND is missing and drops zero-length entries', () => {
    const text = cal(
      ev('UID:e@x', 'SUMMARY:Dur', 'DTSTART:20260615T120000Z', 'DURATION:PT90M'),
      ev('UID:f@x', 'SUMMARY:Zero', 'DTSTART:20260615T120000Z'),
    )
    const { entries } = parseCalendar(text, { timeZone: 'UTC', ...WIDE })
    expect(entries).toEqual([{ uid: 'e@x', title: 'Dur', start: m('2026-06-15T12:00'), end: m('2026-06-15T13:30') }])
  })
})

describe('parseCalendar: skipped entries', () => {
  it('skips all-day, transparent and cancelled entries', () => {
    const text = cal(
      ev('UID:1', 'SUMMARY:Allday', 'DTSTART;VALUE=DATE:20260615', 'DTEND;VALUE=DATE:20260616'),
      ev('UID:2', 'SUMMARY:Free', 'DTSTART:20260615T100000Z', 'DTEND:20260615T110000Z', 'TRANSP:TRANSPARENT'),
      ev('UID:3', 'SUMMARY:Gone', 'DTSTART:20260615T100000Z', 'DTEND:20260615T110000Z', 'STATUS:CANCELLED'),
      ev('UID:4', 'SUMMARY:Kept', 'DTSTART:20260615T100000Z', 'DTEND:20260615T110000Z', 'TRANSP:OPAQUE', 'STATUS:CONFIRMED'),
    )
    const { entries } = parseCalendar(text, { timeZone: 'UTC', ...WIDE })
    expect(entries.map((e) => e.title)).toEqual(['Kept'])
  })
})

describe('parseCalendar: recurrence', () => {
  const weekly = [
    'UID:r@x',
    'SUMMARY:Standup',
    'DTSTART:20260601T090000Z',
    'DTEND:20260601T093000Z',
    'RRULE:FREQ=WEEKLY;COUNT=5',
    'EXDATE:20260608T090000Z',
  ]

  it('expands a weekly RRULE honouring EXDATE', () => {
    const text = cal(ev(...weekly))
    const { entries } = parseCalendar(text, { timeZone: 'UTC', ...WIDE })
    expect(entries.map((e) => e.start)).toEqual([
      m('2026-06-01T09:00'),
      m('2026-06-15T09:00'),
      m('2026-06-22T09:00'),
      m('2026-06-29T09:00'),
    ])
    expect(new Set(entries.map((e) => e.uid)).size).toBe(4)
  })

  it('applies a moved occurrence (RECURRENCE-ID) and drops a cancelled one', () => {
    const text = cal(
      ev(...weekly),
      ev('UID:r@x', 'SUMMARY:Standup (moved)', 'RECURRENCE-ID:20260615T090000Z', 'DTSTART:20260616T130000Z', 'DTEND:20260616T133000Z'),
      ev('UID:r@x', 'SUMMARY:Standup', 'RECURRENCE-ID:20260622T090000Z', 'DTSTART:20260622T090000Z', 'DTEND:20260622T093000Z', 'STATUS:CANCELLED'),
    )
    const { entries } = parseCalendar(text, { timeZone: 'UTC', ...WIDE })
    expect(entries.map((e) => [e.title, e.start])).toEqual([
      ['Standup', m('2026-06-01T09:00')],
      ['Standup (moved)', m('2026-06-16T13:00')],
      ['Standup', m('2026-06-29T09:00')],
    ])
  })

  it('expands RDATE extras', () => {
    const text = cal(ev('UID:rd@x', 'SUMMARY:Extra', 'DTSTART:20260601T090000Z', 'DTEND:20260601T100000Z', 'RDATE:20260603T090000Z'))
    const { entries } = parseCalendar(text, { timeZone: 'UTC', ...WIDE })
    expect(entries.map((e) => e.start)).toEqual([m('2026-06-01T09:00'), m('2026-06-03T09:00')])
  })

  it('keeps a New York 9:00 weekly entry at 9:00 wall clock across the March DST change', () => {
    const text = cal(
      NY_TZ,
      ev(
        'UID:ny@x',
        'SUMMARY:Weekly',
        'DTSTART;TZID=America/New_York:20260302T090000',
        'DTEND;TZID=America/New_York:20260302T100000',
        'RRULE:FREQ=WEEKLY;COUNT=3',
      ),
    )
    const { entries } = parseCalendar(text, { timeZone: 'America/New_York', ...WIDE })
    expect(entries.map((e) => e.start)).toEqual([m('2026-03-02T09:00'), m('2026-03-09T09:00'), m('2026-03-16T09:00')])
    expect(entries.every((e) => e.end - e.start === 60)).toBe(true)
    // Viewed from London the shift is visible: 14:00 before the US change, 13:00 after (UK is still on GMT until 29 March).
    const london = parseCalendar(text, { timeZone: 'Europe/London', ...WIDE })
    expect(london.entries.map((e) => e.start)).toEqual([m('2026-03-02T14:00'), m('2026-03-09T13:00'), m('2026-03-16T13:00')])
  })

  it('stops an endless rule at the window end', () => {
    const text = cal(ev('UID:inf@x', 'SUMMARY:Daily', 'DTSTART:20200101T090000Z', 'DTEND:20200101T093000Z', 'RRULE:FREQ=DAILY'))
    const { entries } = parseCalendar(text, { timeZone: 'UTC', from: m('2026-06-01T00:00'), to: m('2026-06-04T00:00') })
    expect(entries.map((e) => e.start)).toEqual([m('2026-06-01T09:00'), m('2026-06-02T09:00'), m('2026-06-03T09:00')])
  })
})

describe('parseCalendar: window clipping', () => {
  const text = cal(
    ev('UID:edge1', 'SUMMARY:Start edge', 'DTSTART:20260615T080000Z', 'DTEND:20260615T120000Z'),
    ev('UID:edge2', 'SUMMARY:End edge', 'DTSTART:20260616T080000Z', 'DTEND:20260616T120000Z'),
    ev('UID:out', 'SUMMARY:Outside', 'DTSTART:20260620T080000Z', 'DTEND:20260620T090000Z'),
    ev('UID:touch', 'SUMMARY:Touching', 'DTSTART:20260615T060000Z', 'DTEND:20260615T100000Z'),
  )

  it('clips entries to the window and drops those outside or empty after clipping', () => {
    const { entries } = parseCalendar(text, { timeZone: 'UTC', from: m('2026-06-15T10:00'), to: m('2026-06-16T10:00') })
    expect(entries.map((e) => [e.title, e.start, e.end])).toEqual([
      ['Start edge', m('2026-06-15T10:00'), m('2026-06-15T12:00')],
      ['End edge', m('2026-06-16T08:00'), m('2026-06-16T10:00')],
    ])
  })
})

describe('parseCalendar: errors and stability', () => {
  it('throws CalendarParseError for non-calendar input', () => {
    for (const bad of ['', 'hello world', '<html><body>Sign in</body></html>', '{"a":1}', 'BEGIN:VEVENT\r\nEND:VEVENT']) {
      expect(() => parseCalendar(bad, { timeZone: 'UTC', ...WIDE })).toThrow(CalendarParseError)
    }
  })

  it('returns no entries for an empty calendar', () => {
    expect(parseCalendar(cal(), { timeZone: 'UTC', ...WIDE }).entries).toEqual([])
  })

  it('gives the same uids on repeated parses', () => {
    const text = cal(
      ev('UID:one@x', 'SUMMARY:One', 'DTSTART:20260601T090000Z', 'DTEND:20260601T100000Z'),
      ev('UID:rec@x', 'SUMMARY:Rec', 'DTSTART:20260601T090000Z', 'DTEND:20260601T100000Z', 'RRULE:FREQ=DAILY;COUNT=3'),
    )
    const a = parseCalendar(text, { timeZone: 'UTC', ...WIDE }).entries.map((e) => e.uid)
    const b = parseCalendar(text, { timeZone: 'Asia/Tokyo', ...WIDE }).entries.map((e) => e.uid)
    expect(a).toEqual(b)
    expect(a[0]).toBe('one@x')
    expect(new Set(a).size).toBe(4)
    expect(a.filter((u) => u.startsWith('rec@x#'))).toHaveLength(3)
  })
})

describe('parseCalendar: long-running series', () => {
  const W = { from: m('2026-06-01T00:00'), to: m('2026-06-08T00:00') }

  it('still imports a daily series that started in 2000', () => {
    const text = cal(ev('UID:old@x', 'SUMMARY:Old', 'DTSTART:20000101T090000Z', 'DTEND:20000101T100000Z', 'RRULE:FREQ=DAILY'))
    const { entries } = parseCalendar(text, { timeZone: 'UTC', ...W })
    expect(entries).toHaveLength(7)
    expect(entries[0].start).toBe(m('2026-06-01T09:00'))
  })

  it('still imports a weekday 9-5 series that started in 2005', () => {
    const text = cal(
      ev('UID:wk@x', 'SUMMARY:Work', 'DTSTART:20050103T090000Z', 'DTEND:20050103T170000Z', 'RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'),
    )
    const { entries } = parseCalendar(text, { timeZone: 'UTC', ...W })
    expect(entries).toHaveLength(5) // Mon 1 Jun to Fri 5 Jun 2026
  })

  it('stops an all-day daily series quickly and yields nothing', () => {
    const text = cal(ev('UID:ad@x', 'SUMMARY:Holiday', 'DTSTART;VALUE=DATE:20260101', 'RRULE:FREQ=DAILY'))
    const t0 = Date.now()
    expect(parseCalendar(text, { timeZone: 'UTC', ...W }).entries).toEqual([])
    expect(Date.now() - t0).toBeLessThan(1000)
  })
})
