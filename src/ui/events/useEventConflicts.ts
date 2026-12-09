import { useEffect, useState } from 'react'
import type { GroupEvent } from '../../data'
import { eventConflicts, toLocalMinutes } from '../../engine'
import { loadMembersForRange } from '../groupData'
import { describeConflict } from './conflictText'

/** Conflict lines per Event id ("Sam is busy 7:00–8:15 PM"). One members load spans all given Events; reruns when `events` changes (every group reload). */
export function useEventConflicts(groupId: string, names: { id: string; name: string }[], events: GroupEvent[]): Map<string, string[]> {
  const [lines, setLines] = useState<Map<string, string[]>>(new Map())
  useEffect(() => {
    if (events.length === 0) {
      setLines(new Map())
      return
    }
    let stale = false
    const spans = events.map((e) => ({ id: e.id, start: toLocalMinutes(e.starts_at), end: toLocalMinutes(e.ends_at) }))
    const range = { start: Math.min(...spans.map((s) => s.start)), end: Math.max(...spans.map((s) => s.end)) }
    loadMembersForRange(groupId, names.map((n) => n.id), range)
      .then((members) => {
        if (stale) return
        const next = new Map<string, string[]>()
        for (const ev of spans) {
          const out: string[] = []
          for (const c of eventConflicts(ev, members)) {
            const name = names.find((n) => n.id === c.memberId)?.name ?? 'A member'
            for (const i of c.intervals) out.push(describeConflict(name, i, ev.start))
          }
          if (out.length) next.set(ev.id, out)
        }
        setLines(next)
      })
      .catch(() => !stale && setLines(new Map())) // warnings are advisory; stay quiet on a failed refresh
    return () => {
      stale = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, events])
  return lines
}
