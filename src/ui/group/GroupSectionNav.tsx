import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { GroupTab } from '../groupTab'

const SECTIONS: { tab: GroupTab; label: string }[] = [
  { tab: 'events', label: 'Events' },
  { tab: 'free', label: 'Free times' },
  { tab: 'heatmap', label: 'Heatmap' },
  { tab: 'members', label: 'Members' },
]

/** Page navigation between a Group's sections: links, not an ARIA tablist, because each section has its own address. */
export function GroupSectionNav({ groupId, current }: { groupId: string; current: GroupTab }) {
  const ref = useRef<HTMLElement>(null)

  useEffect(() => {
    // `container` keeps the page itself from scrolling; only the nav row moves.
    ref.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' } as ScrollIntoViewOptions)
  }, [current])

  return (
    <nav ref={ref} className="group-nav" aria-label="Group sections">
      {SECTIONS.map(({ tab, label }) => (
        // NavLink would only mark an exact URL match, but the bare /g/:id address also shows Events, so mark the link from the parsed tab.
        <Link key={tab} to={`/g/${groupId}/${tab}`} aria-current={tab === current ? 'page' : undefined} className="group-nav-link">
          {label}
        </Link>
      ))}
    </nav>
  )
}
