import { describe, expect, it } from 'vitest'
import { copyDay, daySegments, dragToRange, pixelToMinute, snapMinute } from './timeline'

describe('timeline helpers', () => {
  it('snaps to 15 minutes', () => {
    expect(snapMinute(7)).toBe(0)
    expect(snapMinute(8)).toBe(15)
    expect(snapMinute(1117)).toBe(1110)
  })

  it('maps pixels to clamped minutes', () => {
    expect(pixelToMinute(480, 960)).toBe(720)
    expect(pixelToMinute(-5, 960)).toBe(0)
    expect(pixelToMinute(2000, 960)).toBe(1440)
  })

  it('turns a drag into a snapped range, in either direction', () => {
    expect(dragToRange(5, 1110, 1380)).toEqual({ weekday: 5, startMinute: 1110, durationMinutes: 270 })
    expect(dragToRange(5, 1383, 1112)).toEqual({ weekday: 5, startMinute: 1110, durationMinutes: 270 })
    expect(dragToRange(5, 600, 606)).toBeNull()
    expect(dragToRange(5, 1300, 5000)).toEqual({ weekday: 5, startMinute: 1305, durationMinutes: 135 })
  })

  it('draws a midnight-crossing range on both days', () => {
    const r = { weekday: 5, startMinute: 1200, durationMinutes: 330 } // Fri 20:00 -> Sat 01:30
    expect(daySegments([r], 5)).toEqual([
      { range: r, startMinute: 1200, endMinute: 1440, continuesFromPrevious: false, continuesToNext: true },
    ])
    expect(daySegments([r], 6)).toEqual([
      { range: r, startMinute: 0, endMinute: 90, continuesFromPrevious: true, continuesToNext: false },
    ])
    expect(daySegments([r], 4)).toEqual([])
  })

  it('wraps Saturday night onto Sunday', () => {
    const r = { weekday: 6, startMinute: 1380, durationMinutes: 120 }
    const sun = daySegments([r], 0)
    expect(sun).toHaveLength(1)
    expect(sun[0]).toMatchObject({ startMinute: 0, endMinute: 60, continuesFromPrevious: true })
  })

  it('copies a day over the target days only', () => {
    const fri = { weekday: 5, startMinute: 1200, durationMinutes: 330 }
    const mon = { weekday: 1, startMinute: 60, durationMinutes: 60 }
    const tue = { weekday: 2, startMinute: 600, durationMinutes: 30 }
    const next = copyDay([fri, mon, tue], 5, [1, 3, 5])
    expect(next).toContainEqual(tue)
    expect(next).not.toContainEqual(mon)
    expect(next).toContainEqual({ ...fri, weekday: 1 })
    expect(next).toContainEqual({ ...fri, weekday: 3 })
    expect(next.filter((r) => r.weekday === 5)).toEqual([fri])
  })

  it('copying an empty day clears the targets', () => {
    const mon = { weekday: 1, startMinute: 60, durationMinutes: 60 }
    expect(copyDay([mon], 2, [1])).toEqual([])
  })
})
