import { describe, expect, it } from 'vitest'
import { renderCalendar, type RenderEvent } from './icalRender'
import { parseCalendar } from './ical'
import { toLocalMinutes as m } from './time'

const APP = 'https://example.test/app/'
const NOW = Date.UTC(2026, 5, 1, 12, 0, 0)

function ev(over: Partial<RenderEvent> = {}): RenderEvent {
  return {
    id: 'evt-1',
    groupId: 'grp-1',
    groupName: 'Friday Night',
    title: 'Session 4',
    notes: null,
    start: m('2026-06-05T19:00'),
    end: m('2026-06-05T22:00'),
    ...over,
  }
}

const render = (events: RenderEvent[], timeZone = 'America/Denver') => renderCalendar(events, { timeZone, appUrl: APP, now: NOW })
/** Unfolded content lines. */
const lines = (text: string) => text.replace(/\r\n[ ]/g, '').split('\r\n')

describe('renderCalendar', () => {
  it('writes a CRLF VCALENDAR with the calendar properties and a refresh hint', () => {
    const text = render([ev()])
    expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(text).not.toMatch(/[^\r]\n/)
    const l = lines(text)
    expect(l).toContain('VERSION:2.0')
    expect(l.some((x) => x.startsWith('PRODID:'))).toBe(true)
    expect(l).toContain('X-WR-CALNAME:Fantasy Schedule')
    expect(l).toContain('X-WR-TIMEZONE:America/Denver')
    expect(l).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT1H')
    expect(l).toContain('X-PUBLISHED-TTL:PT1H')
  })

  it('is still a valid calendar with no Events', () => {
    const text = render([])
    expect(text).toContain('BEGIN:VCALENDAR')
    expect(text).not.toContain('BEGIN:VEVENT')
  })

  it('titles an Event "Group: title", or the Group name alone when untitled', () => {
    expect(lines(render([ev()]))).toContain('SUMMARY:Friday Night: Session 4')
    expect(lines(render([ev({ title: null })]))).toContain('SUMMARY:Friday Night')
    expect(lines(render([ev({ title: '  ' })]))).toContain('SUMMARY:Friday Night')
  })

  it('gives each Event a stable UID, a UTC DTSTAMP, zoned times, notes and a link to the Group', () => {
    const l = lines(render([ev({ notes: 'Bring dice' })]))
    expect(l).toContain('UID:evt-1@fantasy-schedule')
    expect(l).toContain('DTSTAMP:20260601T120000Z')
    expect(l).toContain('DTSTART;TZID=America/Denver:20260605T190000')
    expect(l).toContain('DTEND;TZID=America/Denver:20260605T220000')
    expect(l).toContain('DESCRIPTION:Bring dice')
    expect(l).toContain('URL:https://example.test/app/#/g/grp-1/events')
  })

  it('omits DESCRIPTION when there are no notes', () => {
    expect(render([ev({ notes: ' ' })])).not.toContain('DESCRIPTION')
  })

  it('escapes backslash, semicolon, comma and newlines in text', () => {
    const l = lines(render([ev({ groupName: 'A;B', title: 'x, y\\z', notes: 'one\r\ntwo\nthree' })]))
    expect(l).toContain('SUMMARY:A\\;B: x\\, y\\\\z')
    expect(l).toContain('DESCRIPTION:one\\ntwo\\nthree')
  })

  it('folds lines at 75 octets without splitting a multibyte character', () => {
    const text = render([ev({ notes: 'é'.repeat(100) + ' ' + '日本語'.repeat(30) + '😀'.repeat(20) })])
    const raw = text.split('\r\n')
    for (const line of raw) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    expect(raw.some((x) => x.startsWith(' '))).toBe(true)
    // Unfolding restores the text exactly (and every chunk is valid UTF-8, so no U+FFFD).
    const desc = lines(text).find((x) => x.startsWith('DESCRIPTION:'))!
    expect(desc).toBe('DESCRIPTION:' + 'é'.repeat(100) + ' ' + '日本語'.repeat(30) + '😀'.repeat(20))
    expect(text).not.toContain('�')
  })

  it('uses UTC times and no VTIMEZONE for the UTC zone', () => {
    const text = render([ev()], 'UTC')
    const l = lines(text)
    expect(text).not.toContain('VTIMEZONE')
    expect(l).toContain('DTSTART:20260605T190000Z')
    expect(l).toContain('DTEND:20260605T220000Z')
  })

  it('includes a VTIMEZONE for other zones', () => {
    const text = render([ev()])
    expect(text).toContain('BEGIN:VTIMEZONE')
    expect(lines(text)).toContain('TZID:America/Denver')
    expect(text).toContain('BEGIN:DAYLIGHT')
    expect(text).toContain('BEGIN:STANDARD')
  })

  describe('round trip through parseCalendar', () => {
    const roundTrip = (events: RenderEvent[], timeZone: string) =>
      parseCalendar(render(events, timeZone), { timeZone, from: m('2026-01-01T00:00'), to: m('2027-12-31T00:00') }).entries

    for (const zone of ['America/Denver', 'Europe/London', 'Australia/Lord_Howe', 'Asia/Kolkata', 'UTC']) {
      it(`keeps the same start and end in ${zone}`, () => {
        const e = ev({ start: m('2026-06-05T19:00'), end: m('2026-06-05T22:30') })
        const out = roundTrip([e], zone)
        expect(out).toHaveLength(1)
        expect(out[0]).toMatchObject({ start: e.start, end: e.end, title: 'Friday Night: Session 4' })
      })
    }

    it('keeps wall-clock times either side of a DST change (US spring forward, 2026-03-08)', () => {
      const before = ev({ id: 'a', start: m('2026-03-07T19:00'), end: m('2026-03-07T21:00') })
      const after = ev({ id: 'b', start: m('2026-03-09T19:00'), end: m('2026-03-09T21:00') })
      const out = roundTrip([before, after], 'America/Denver')
      expect(out.map((o) => [o.start, o.end])).toEqual([
        [before.start, before.end],
        [after.start, after.end],
      ])
    })

    it('keeps wall-clock times across the autumn change in the southern hemisphere', () => {
      const a = ev({ id: 'a', start: m('2026-04-03T10:00'), end: m('2026-04-03T11:00') })
      const b = ev({ id: 'b', start: m('2026-04-06T10:00'), end: m('2026-04-06T11:00') })
      const out = roundTrip([a, b], 'Australia/Sydney')
      expect(out.map((o) => [o.start, o.end])).toEqual([
        [a.start, a.end],
        [b.start, b.end],
      ])
    })

    it('gives each Event its own stable UID', () => {
      const out = roundTrip([ev({ id: 'a' }), ev({ id: 'b', start: m('2026-06-06T10:00'), end: m('2026-06-06T11:00') })], 'America/Denver')
      expect(out.map((o) => o.uid).sort()).toEqual(['a@fantasy-schedule', 'b@fantasy-schedule'])
    })
  })
})
