import type { Block, BlockColor, GroupEvent } from '../../data'
import { expandBlocks, toLocalMinutes, type Block as EngineBlock, type IdentifiedBlock } from '../../engine'

/** A data row as an engine block. */
export function toEngineBlock(b: Block): IdentifiedBlock {
  const common = { id: b.id, label: b.label }
  return b.kind === 'once'
    ? { ...common, kind: 'once', start: b.starts_at, end: b.ends_at }
    : { ...common, kind: 'weekly', weekdays: b.weekdays, startMinute: b.start_minute, durationMinutes: b.duration_minutes }
}

/** An unsaved block's fields as an engine block. */
export const draftToEngineBlock = (fields: Omit<Block, 'id' | 'profile_id'>): EngineBlock => toEngineBlock({ id: 'draft', profile_id: '', ...fields } as Block)

export interface BusyItem {
  key: string
  kind: 'block' | 'event'
  label: string
  detail?: string
  /** Blocks only: the colour the user picked. */
  color?: BlockColor
  start: number
  end: number
}

/** Busy occurrences of blocks that touch [from, to), labelled for display. */
export function blockItems(blocks: Block[], from: number, to: number): BusyItem[] {
  const colors = new Map(blocks.map((b) => [b.id, b.color]))
  return expandBlocks(blocks.map(toEngineBlock), { start: from, end: to }).map((o) => ({
    key: `${o.id}-${o.start}`,
    kind: 'block',
    label: o.label || 'Blocked',
    color: o.id === undefined ? undefined : colors.get(o.id),
    start: o.start,
    end: o.end,
  }))
}

export function eventItems(events: GroupEvent[], groupNames: Map<string, string>, heading: (e: GroupEvent) => string, from: number, to: number): BusyItem[] {
  return events
    .map((e) => ({
      key: e.id,
      kind: 'event' as const,
      label: heading(e),
      detail: groupNames.get(e.group_id),
      start: toLocalMinutes(e.starts_at),
      end: toLocalMinutes(e.ends_at),
    }))
    .filter((i) => i.end > from && i.start < to)
}
