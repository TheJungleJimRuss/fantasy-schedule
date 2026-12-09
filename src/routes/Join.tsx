import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { joinGroup } from '../data'

const INVALID = 'This invite link is no longer valid. Ask the group creator for a new one.'

/** Runs under AppGate, so the user is signed in (and named) by the time this renders. */
export function Join() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    joinGroup(token)
      .then((groupId) => {
        if (!live) return
        if (groupId) navigate(`/g/${groupId}`, { replace: true })
        else setError(INVALID)
      })
      .catch(() => live && setError('Could not join the group. Check your connection and try again.'))
    return () => {
      live = false
    }
  }, [token, navigate])

  return (
    <main className="page">
      <h1>Joining group</h1>
      <hr className="divider" />
      {error ? (
        <>
          <p role="alert" className="error">
            {error}
          </p>
          <p>
            <Link to="/">Go to home</Link>
          </p>
        </>
      ) : (
        <p role="status">Joining…</p>
      )}
    </main>
  )
}
