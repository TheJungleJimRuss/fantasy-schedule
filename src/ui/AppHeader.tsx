import { NavLink } from 'react-router-dom'
import { useAuth } from './AuthContext'

/** Slim sticky header shown on every signed-in screen. NavLink marks the current page with aria-current. */
export function AppHeader() {
  const { profile } = useAuth()
  return (
    <header className="app-header">
      <nav className="app-header-inner" aria-label="Main">
        <NavLink to="/" end className="app-brand">
          Fantasy Schedule
        </NavLink>
        <div className="app-nav">
          <NavLink to="/availability" className="app-link">
            Availability
          </NavLink>
          <NavLink to="/settings" className="app-link app-profile">
            <span className="app-profile-name">{profile?.display_name}</span>
          </NavLink>
        </div>
      </nav>
    </header>
  )
}
