import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { removeGroupMember, type Group } from '../../data'
import { useAuth } from '../AuthContext'
import { ConfirmDialog } from './ConfirmDialog'

/** Non-creators only. The creator cannot leave (the database refuses to remove them). */
export function LeaveGroup({ group }: { group: Group }) {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  return (
    <section aria-labelledby="leave-h">
      <h2 id="leave-h">Leave group</h2>
      <p>You will stop counting in this group's free windows. You can rejoin with a join link.</p>
      <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>
        Leave group
      </button>
      {open && (
        <ConfirmDialog
          title={`Leave "${group.name}"?`}
          confirmLabel="Leave group"
          cancelLabel="Stay"
          onClose={() => setOpen(false)}
          onConfirm={async () => {
            await removeGroupMember(group.id, session!.user.id)
            navigate('/', { replace: true })
          }}
        >
          <p>Your availability will no longer count towards this group's windows, and you will lose access to it.</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
