export const GROUP_TABS = ['events', 'free', 'heatmap', 'members'] as const
export type GroupTab = (typeof GROUP_TABS)[number]

/** Maps a URL segment to a Group section; a missing or unknown segment means Events. */
export function parseGroupTab(segment: string | undefined): GroupTab {
  return GROUP_TABS.find((t) => t === segment) ?? 'events'
}
