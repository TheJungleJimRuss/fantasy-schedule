import { createHashRouter } from 'react-router-dom'
import { AppGate } from './ui/AppGate'
import { Home } from './routes/Home'
import { Settings } from './routes/Settings'
import { Availability } from './routes/Availability'
import { Join } from './routes/Join'
import { GroupPage } from './routes/GroupPage'

// Hash routing works on GitHub Pages without a 404.html fallback.
// Every route sits under AppGate, which handles sign-in and display-name setup.
export const router = createHashRouter([
  {
    element: <AppGate />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/settings', element: <Settings /> },
      { path: '/availability', element: <Availability /> },
      // `focused` routes render without the app navigation bar (read by AppGate via useMatches).
      { path: '/join/:token', element: <Join />, handle: { focused: true } },
      { path: '/g/:groupId/:tab?', element: <GroupPage /> },
    ],
  },
])
