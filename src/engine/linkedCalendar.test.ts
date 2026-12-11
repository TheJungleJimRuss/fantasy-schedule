import { describe, expect, it } from 'vitest'
import { eventConflicts, freeIntervals, fromLocalMinutes, groupWindows, parseCalendar, toLocalMinutes, type Block, type Member } from './index'

// Linked calendar entries reach the engine as one-off blocks (see buildMembers in src/ui/groupData.ts),
// stored as local "YYYY-MM-DDTHH:mm:ss" strings exactly as the sync function writes them.
const m = toLocalMinutes
const iv = (a: string, b: string) => ({ start: m(a), end: m(b) })
const day = iv('2026-06-01T00:00', '2026-06-02T00:00')

const FEED = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//test//EN',
  'BEGIN:VEVENT',
  'UID:shift@x',
  'DTSTAMP:20260101T000000Z',
  'SUMMARY:Shift',
  'DTSTART:20260601T130000Z',
  'DTEND:20260601T170000Z',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n')

/** The same path as production: feed text, parsed in the person's zone, stored as strings, read back as one-off blocks. */
function importedBlocks(text: string, timeZone: string): Block[] {
  const { entries } = parseCalendar(text, { timeZone, from: m('2026-05-01T00:00'), to: m('2026-07-01T00:00') })
  return entries.map((e) => ({
    kind: 'once',
    start: fromLocalMinutes(e.start) + ':00',
    end: fromLocalMinutes(e.end) + ':00',
  }))
}

describe('Linked calendar entries as busy time', () => {
  // 13:00-17:00 UTC is 09:00-13:00 in New York (EDT).
  const blocks = importedBlocks(FEED, 'America/New_York')

  it('block the time they cover, like one-off blocks', () => {
    expect(blocks).toEqual([{ kind: 'once', start: '2026-06-01T09:00:00', end: '2026-06-01T13:00:00' }])
    expect(freeIntervals({ dateAddons: [], events: [], blocks }, day)).toEqual([
      iv('2026-06-01T00:00', '2026-06-01T09:00'),
      iv('2026-06-01T13:00', '2026-06-02T00:00'),
    ])
  })

  it('are overridden by extra free dates', () => {
    const p = { dateAddons: [{ start: '2026-06-01T10:00:00', end: '2026-06-01T11:00:00' }], events: [], blocks }
    expect(freeIntervals(p, day)).toEqual([
      iv('2026-06-01T00:00', '2026-06-01T09:00'),
      iv('2026-06-01T10:00', '2026-06-01T11:00'),
      iv('2026-06-01T13:00', '2026-06-02T00:00'),
    ])
  })

  it('lose to booked Events (Events > extra free dates > busy)', () => {
    const p = {
      dateAddons: [{ start: '2026-06-01T10:00:00', end: '2026-06-01T11:00:00' }],
      events: [{ id: 'e1', start: '2026-06-01T10:30:00', end: '2026-06-01T11:30:00' }],
      blocks,
    }
    expect(freeIntervals(p, iv('2026-06-01T09:00', '2026-06-01T12:00'))).toEqual([iv('2026-06-01T10:00', '2026-06-01T10:30')])
  })

  it('shrink the group free times of the person they belong to', () => {
    const busy: Member = { id: 'busy', dateAddons: [], events: [], blocks }
    const other: Member = { id: 'other', dateAddons: [], events: [], blocks: [] }
    expect(groupWindows([busy, other], day, 60)).toEqual([
      iv('2026-06-01T00:00', '2026-06-01T09:00'),
      iv('2026-06-01T13:00', '2026-06-02T00:00'),
    ])
  })

  it('raise an Event conflict for that person only', () => {
    const busy: Member = { id: 'busy', dateAddons: [], events: [], blocks }
    const other: Member = { id: 'other', dateAddons: [], events: [], blocks: [] }
    const conflicts = eventConflicts({ id: 'new', start: '2026-06-01T12:00', end: '2026-06-01T14:00' }, [busy, other])
    expect(conflicts).toEqual([{ memberId: 'busy', intervals: [iv('2026-06-01T12:00', '2026-06-01T13:00')] }])
  })
})
