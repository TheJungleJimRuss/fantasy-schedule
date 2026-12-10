import { describe, expect, it } from 'vitest'
import { parseGroupTab } from './groupTab'

describe('parseGroupTab', () => {
  it.each(['events', 'free', 'heatmap', 'members'] as const)('returns %s for its own segment', (tab) => {
    expect(parseGroupTab(tab)).toBe(tab)
  })
  it('falls back to events for undefined', () => {
    expect(parseGroupTab(undefined)).toBe('events')
  })
  it('falls back to events for an empty string', () => {
    expect(parseGroupTab('')).toBe('events')
  })
  it('falls back to events for an unknown value', () => {
    expect(parseGroupTab('settings')).toBe('events')
    expect(parseGroupTab('Events')).toBe('events')
  })
})
