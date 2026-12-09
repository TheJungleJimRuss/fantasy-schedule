import { useId, useState, type FormEvent } from 'react'
import { removeGroupMember, resetJoinToken, updateGroup, type BookingPolicy } from '../../data'
import type { GroupSnapshot } from '../groupData'
import { ConfirmDialog } from './ConfirmDialog'

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')

/** Creator-only settings: rename, booking policy, reset join link, remove members. RLS enforces the same rules. */
export function GroupSettings({ snap, onChanged }: { snap: GroupSnapshot; onChanged: () => Promise<void> }) {
  const { group, names } = snap
  const uid = useId()
  const [name, setName] = useState(group.name)
  const [policy, setPolicy] = useState<BookingPolicy>(group.booking_policy)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [confirm, setConfirm] = useState<'reset' | { id: string; name: string } | null>(null)

  const trimmed = name.trim()
  const dirty = trimmed !== group.name || policy !== group.booking_policy

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!trimmed) {
      setStatus({ kind: 'error', text: 'Enter a group name.' })
      return
    }
    setSaving(true)
    setStatus(null)
    try {
      await updateGroup(group.id, { name: trimmed, booking_policy: policy })
      await onChanged()
      setName(trimmed)
      setStatus({ kind: 'ok', text: 'Settings saved.' })
    } catch (err) {
      setStatus({ kind: 'error', text: errText(err) })
    } finally {
      setSaving(false)
    }
  }

  const others = names.filter((n) => n.id !== group.creator_id)

  return (
    <section aria-labelledby="settings-h" className="group-settings">
      <h2 id="settings-h">Group settings</h2>
      <form onSubmit={(e) => void save(e)} noValidate className="stack">
        <div className="field">
          <label htmlFor={`${uid}-name`}>Group name</label>
          <input
            id={`${uid}-name`}
            type="text"
            value={name}
            required
            maxLength={80}
            aria-invalid={!trimmed || undefined}
            aria-describedby={status?.kind === 'error' ? `${uid}-status` : undefined}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <fieldset className="field policy-fieldset">
          <legend>Who can book Events</legend>
          <label className="policy-option">
            <input type="radio" name={`${uid}-policy`} checked={policy === 'creator_only'} onChange={() => setPolicy('creator_only')} />
            Creator only
          </label>
          <label className="policy-option">
            <input type="radio" name={`${uid}-policy`} checked={policy === 'any_member'} onChange={() => setPolicy('any_member')} />
            Any member
          </label>
        </fieldset>
        <div className="row share-row">
          <button type="submit" className="btn" disabled={saving || !dirty}>
            {saving ? 'Saving…' : 'Save settings'}
          </button>
          <span role="status" id={`${uid}-status`} className={status?.kind === 'error' ? 'error' : 'muted'}>
            {status?.text}
          </span>
        </div>
      </form>

      <h3>Join link</h3>
      <p>Resetting the link makes the current one stop working. Existing members stay in the group.</p>
      <button type="button" className="btn btn-secondary" onClick={() => setConfirm('reset')}>
        Reset join link
      </button>

      <h3>Manage members</h3>
      {others.length === 0 ? (
        <p className="muted">No one else has joined yet.</p>
      ) : (
        <ul className="plain member-list">
          {others.map((m) => (
            <li key={m.id}>
              <span>{m.name}</span>
              <button type="button" className="btn btn-secondary btn-small" aria-label={`Remove ${m.name}`} onClick={() => setConfirm(m)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="muted">As the creator you cannot leave this group.</p>

      {confirm === 'reset' && (
        <ConfirmDialog
          title="Reset the join link?"
          confirmLabel="Reset link"
          cancelLabel="Keep current link"
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await resetJoinToken(group.id)
            await onChanged()
          }}
        >
          <p>The old link will stop working for anyone who has not joined yet. You will get a new link to share.</p>
        </ConfirmDialog>
      )}
      {confirm && confirm !== 'reset' && (
        <ConfirmDialog
          title={`Remove ${confirm.name}?`}
          confirmLabel="Remove"
          cancelLabel="Keep member"
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            await removeGroupMember(group.id, confirm.id)
            await onChanged()
          }}
        >
          <p>{confirm.name} will no longer count in this group's windows and will lose access. They can rejoin with a valid join link.</p>
        </ConfirmDialog>
      )}
    </section>
  )
}
