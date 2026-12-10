import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'

const svg = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false } as const

const ITEMS: { to: string; label: string; end?: boolean; icon: ReactNode }[] = [
  {
    to: '/',
    label: 'Groups',
    end: true,
    icon: (
      <svg {...svg}>
        <circle cx="9" cy="8" r="3" />
        <path d="M3 20v-1a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v1" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M17 14a4 4 0 0 1 4 4v2" />
      </svg>
    ),
  },
  {
    to: '/availability',
    label: 'Availability',
    icon: (
      <svg {...svg}>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M3 10h18M8 3v4M16 3v4" />
      </svg>
    ),
  },
  {
    to: '/settings',
    label: 'Profile',
    icon: (
      <svg {...svg}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
      </svg>
    ),
  },
]

/** App navigation: a fixed bottom bar on phones, a slim top bar from 48rem (switched by CSS). */
export function AppNav() {
  const { pathname } = useLocation()
  // Groups is the current page on Home, and the current section (aria-current="true") inside a Group.
  const current = (item: (typeof ITEMS)[number]): 'page' | 'true' | undefined => {
    if (item.end) return pathname === item.to ? 'page' : item.to === '/' && pathname.startsWith('/g/') ? 'true' : undefined
    return pathname === item.to || pathname.startsWith(`${item.to}/`) ? 'page' : undefined
  }
  return (
    <nav className="app-nav" aria-label="Main">
      <ul className="app-nav-list plain">
        {ITEMS.map((item) => (
          <li key={item.to}>
            <Link to={item.to} aria-current={current(item)} className="app-nav-link">
              {item.icon}
              <span className="app-nav-label">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
