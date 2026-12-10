import { describe, expect, it } from 'vitest'
import { heatmap, toLocalMinutes, type Member } from './index'
import { profile, type TestProfile } from './testProfiles'

const m = toLocalMinutes
const H = 60
// 2026-06-01 is a Monday (weekday 1).
const mem = (id: string, p: TestProfile = {}): Member => ({ id, ...profile({ freeWeekly: [], ...p }) })
const monday = (id: string, startH: number, hours: number) =>
  mem(id, { freeWeekly: [{ weekday: 1, startMinute: startH * H, durationMinutes: hours * H }] })

describe('heatmap', () => {
  it('returns one bucket per step with start, end and counts', () => {
    const r = heatmap([monday('a', 9, 2)], { start: '2026-06-01T08:00', end: '2026-06-01T12:00' }, 60)
    expect(r).toHaveLength(4)
    expect(r[0]).toEqual({ start: m('2026-06-01T08:00'), end: m('2026-06-01T09:00'), freeCount: 0, freeIds: [], busyIds: ['a'] })
    expect(r.map((b) => b.freeCount)).toEqual([0, 1, 1, 0])
    expect(r[1].freeIds).toEqual(['a'])
  })

  it('counts a member free only if free for the whole bucket', () => {
    // a is free 09:15-10:00: partial in the 09:00 bucket, full in the 09:30 bucket.
    const a = mem('a', { freeWeekly: [{ weekday: 1, startMinute: 9 * H + 15, durationMinutes: 45 }] })
    const r = heatmap([a], { start: '2026-06-01T09:00', end: '2026-06-01T10:00' }, 30)
    expect(r.map((b) => b.freeCount)).toEqual([0, 1])
    // a one-minute busy block inside a bucket makes the member busy for it
    const blocked = mem('b', {
      freeWeekly: [{ weekday: 1, startMinute: 9 * H, durationMinutes: H }],
      blocks: [{ kind: 'once', start: '2026-06-01T09:10', end: '2026-06-01T09:11' }],
    })
    expect(heatmap([blocked], { start: '2026-06-01T09:00', end: '2026-06-01T10:00' }, 30).map((b) => b.freeCount)).toEqual([0, 1])
  })

  it('splits members into free and busy ids, keeping member order', () => {
    const r = heatmap([monday('a', 9, 1), monday('b', 10, 1), monday('c', 9, 2)], { start: '2026-06-01T09:00', end: '2026-06-01T11:00' }, 60)
    expect(r[0]).toMatchObject({ freeCount: 2, freeIds: ['a', 'c'], busyIds: ['b'] })
    expect(r[1]).toMatchObject({ freeCount: 2, freeIds: ['b', 'c'], busyIds: ['a'] })
  })

  it('handles no members and empty ranges', () => {
    const r = heatmap([], { start: '2026-06-01T09:00', end: '2026-06-01T10:00' }, 30)
    expect(r).toEqual([
      { start: m('2026-06-01T09:00'), end: m('2026-06-01T09:30'), freeCount: 0, freeIds: [], busyIds: [] },
      { start: m('2026-06-01T09:30'), end: m('2026-06-01T10:00'), freeCount: 0, freeIds: [], busyIds: [] },
    ])
    expect(heatmap([monday('a', 9, 1)], { start: '2026-06-01T09:00', end: '2026-06-01T09:00' }, 30)).toEqual([])
  })

  it('keeps cross-midnight availability across buckets', () => {
    const night = mem('a', { freeWeekly: [{ weekday: 1, startMinute: 23 * H, durationMinutes: 2 * H }] }) // Mon 23:00-Tue 01:00
    const r = heatmap([night], { start: '2026-06-01T22:00', end: '2026-06-02T02:00' }, 60)
    expect(r.map((b) => b.freeCount)).toEqual([0, 1, 1, 0])
    expect(r[2].start).toBe(m('2026-06-02T00:00'))
  })

  it('stays exact on DST days (every day is 1440 minutes)', () => {
    // 2026-03-08 is the US spring-forward Sunday (weekday 0).
    const a = mem('a', { freeWeekly: [{ weekday: 0, startMinute: H, durationMinutes: 3 * H }] })
    const r = heatmap([a], { start: '2026-03-08T00:00', end: '2026-03-09T00:00' }, 60)
    expect(r).toHaveLength(24)
    expect(r.map((b) => b.freeCount).join('')).toBe('011100000000000000000000')
    expect(r[3].start).toBe(m('2026-03-08T03:00'))
  })

  it('clips the last bucket to a range end that is not aligned', () => {
    const r = heatmap([monday('a', 9, 2)], { start: '2026-06-01T09:00', end: '2026-06-01T10:45' }, 60)
    expect(r).toHaveLength(2)
    expect(r[1]).toMatchObject({ start: m('2026-06-01T10:00'), end: m('2026-06-01T10:45'), freeCount: 1 })
  })

  it('starts buckets at an unaligned range start', () => {
    const r = heatmap([monday('a', 9, 2)], { start: '2026-06-01T09:20', end: '2026-06-01T10:20' }, 30)
    expect(r.map((b) => [b.start, b.end])).toEqual([
      [m('2026-06-01T09:20'), m('2026-06-01T09:50')],
      [m('2026-06-01T09:50'), m('2026-06-01T10:20')],
    ])
    expect(r.map((b) => b.freeCount)).toEqual([1, 1])
  })

  it('rejects a non-positive bucket size', () => {
    expect(() => heatmap([], { start: 0, end: 60 }, 0)).toThrow()
  })
})
