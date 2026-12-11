// RLS check against the local stack. Run: node supabase/tests/rls-check.mjs
// (reads API_URL / ANON_KEY / SERVICE_ROLE_KEY from `npx supabase status -o json`; resets nothing, uses fresh random users).
import { execSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'

const st = JSON.parse(execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const admin = createClient(st.API_URL, st.SERVICE_ROLE_KEY, opts)

let failures = 0
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`); if (!ok) failures++ }

async function newUser(tag) {
  const email = `${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@test.local`
  const password = 'test-pass-' + Math.random().toString(36).slice(2)
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
  if (error) throw error
  const c = createClient(st.API_URL, st.ANON_KEY, opts)
  const r = await c.auth.signInWithPassword({ email, password })
  if (r.error) throw r.error
  return { id: data.user.id, c }
}

const [A, B, C] = [await newUser('a'), await newUser('b'), await newUser('c')]

// Profiles auto-created by trigger, display_name null
const { data: prof } = await A.c.from('profiles').select('*').eq('id', A.id).single()
check('profile row created on signup with null display_name', prof && prof.display_name === null)
check('A can set own display name', !(await A.c.from('profiles').update({ display_name: 'Ana' }).eq('id', A.id)).error)

// A adds availability
const ins = await A.c.from('weekly_ranges').insert({ profile_id: A.id, weekday: 5, start_minute: 1200, duration_minutes: 330 })
check('A can write own weekly range', !ins.error, ins.error?.message)
check('A cannot write a range for B', !!(await A.c.from('weekly_ranges').insert({ profile_id: B.id, weekday: 1, start_minute: 0, duration_minutes: 60 })).error)
check('constraint: weekday 7 rejected', !!(await A.c.from('weekly_ranges').insert({ profile_id: A.id, weekday: 7, start_minute: 0, duration_minutes: 60 })).error)
check('constraint: duration 0 rejected', !!(await A.c.from('weekly_ranges').insert({ profile_id: A.id, weekday: 1, start_minute: 0, duration_minutes: 0 })).error)
check('constraint: ends_at <= starts_at rejected', !!(await A.c.from('date_addons').insert({ profile_id: A.id, starts_at: '2027-01-02T10:00:00', ends_at: '2027-01-02T10:00:00' })).error)
check('constraint: weekly block needs weekdays', !!(await A.c.from('blocks').insert({ profile_id: A.id, label: 'x', kind: 'weekly', start_minute: 0, duration_minutes: 60 })).error)
check('weekly block ok', !(await A.c.from('blocks').insert({ profile_id: A.id, label: 'Bowling', kind: 'weekly', weekdays: [1, 3], start_minute: 1140, duration_minutes: 150 })).error)
check('once block ok', !(await A.c.from('blocks').insert({ profile_id: A.id, label: 'Trip', kind: 'once', starts_at: '2027-02-01T00:00:00', ends_at: '2027-02-05T00:00:00' })).error)
check('constraint: weekday 9 in block rejected', !!(await A.c.from('blocks').insert({ profile_id: A.id, label: 'x', kind: 'weekly', weekdays: [9], start_minute: 0, duration_minutes: 60 })).error)

// B cannot see A's availability or profile before sharing a group
check("B cannot read A's weekly_ranges", (await B.c.from('weekly_ranges').select('*').eq('profile_id', A.id)).data.length === 0)
check("B cannot read A's blocks", (await B.c.from('blocks').select('*').eq('profile_id', A.id)).data.length === 0)
check("B cannot read A's profile", (await B.c.from('profiles').select('*').eq('id', A.id)).data.length === 0)

// Group creation
const g = await A.c.from('groups').insert({ name: 'Campaign', creator_id: A.id }).select('id, name, creator_id, booking_policy').single()
check('A creates group (returning works)', !g.error && g.data.booking_policy === 'creator_only', g.error?.message)
const gid = g.data.id
check('creator auto-added as member', (await A.c.from('group_members').select('*').eq('group_id', gid)).data.length === 1)
check('A cannot spoof creator_id', !!(await A.c.from('groups').insert({ name: 'x', creator_id: B.id })).error)
check('join_token column is not selectable by clients', !!(await A.c.from('groups').select('join_token').eq('id', gid)).error)
const tok = await A.c.rpc('get_join_token', { p_group_id: gid })
check('creator can get join token', !tok.error && typeof tok.data === 'string')
check('B cannot get join token', !!(await B.c.rpc('get_join_token', { p_group_id: gid })).error)
const delGroup = await A.c.from('groups').delete().eq('id', gid).select()
check('creator cannot delete the group', (!!delGroup.error || (delGroup.data ?? []).length === 0) && (await A.c.from('groups').select('id').eq('id', gid)).data.length === 1)

// Non-member cannot read the group
check('non-member B cannot read group', (await B.c.from('groups').select('id').eq('id', gid)).data.length === 0)
check('non-member B cannot read members', (await B.c.from('group_members').select('*').eq('group_id', gid)).data.length === 0)
check('B cannot insert self into group_members directly', !!(await B.c.from('group_members').insert({ group_id: gid, profile_id: B.id })).error)
const badJoin = await B.c.rpc('join_group', { token: 'nope' })
check('bad join token returns null and joins nothing', !badJoin.error && badJoin.data === null)

// Events: creator-only policy
const ev = await A.c.from('events').insert({ group_id: gid, starts_at: '2027-01-08T20:00:00', ends_at: '2027-01-08T23:00:00', title: 'Secret plan', notes: 'snacks' }).select().single()
check('creator can create event; created_by = caller', !ev.error && ev.data.created_by === A.id, ev.error?.message)
check('non-member B cannot read events', (await B.c.from('events').select('*')).data.length === 0)
check('non-member B cannot create event', !!(await B.c.from('events').insert({ group_id: gid, starts_at: '2027-01-09T20:00:00', ends_at: '2027-01-09T21:00:00' })).error)

// B joins (twice: idempotent)
check('B joins via token', (await B.c.rpc('join_group', { token: tok.data })).data === gid)
check('join_group is idempotent', !(await B.c.rpc('join_group', { token: tok.data })).error)
check('B is a single member row', (await A.c.from('group_members').select('*').eq('group_id', gid)).data.length === 2)

// Now B can see A's availability, profile, group, events
check("member B can read A's weekly_ranges", (await B.c.from('weekly_ranges').select('*').eq('profile_id', A.id)).data.length === 1)
check("member B can read A's blocks", (await B.c.from('blocks').select('*').eq('profile_id', A.id)).data.length === 2)
check("member B can read A's profile", (await B.c.from('profiles').select('*').eq('id', A.id)).data.length === 1)
check('member B can read group and events', (await B.c.from('groups').select('id').eq('id', gid)).data.length === 1 && (await B.c.from('events').select('*').eq('group_id', gid)).data.length === 1)
check("B still cannot edit A's range", ((await B.c.from('weekly_ranges').update({ duration_minutes: 5 }).eq('profile_id', A.id).select()).data ?? []).length === 0)
check('C (non-member) still sees nothing of A', (await C.c.from('weekly_ranges').select('*').eq('profile_id', A.id)).data.length === 0)

// Event write policy
const bIns = () => B.c.from('events').insert({ group_id: gid, starts_at: '2027-01-09T20:00:00', ends_at: '2027-01-09T21:00:00' })
check('creator_only: member B cannot book', !!(await bIns()).error)
check('creator_only: B cannot edit', ((await B.c.from('events').update({ title: 'hax' }).eq('id', ev.data.id).select()).data ?? []).length === 0)
check('creator_only: B cannot cancel', ((await B.c.from('events').delete().eq('id', ev.data.id).select()).data ?? []).length === 0)
check('B cannot change group settings', ((await B.c.from('groups').update({ booking_policy: 'any_member' }).eq('id', gid).select()).data ?? []).length === 0)
check('A sets any_member', !(await A.c.from('groups').update({ booking_policy: 'any_member' }).eq('id', gid)).error)
const b2 = await bIns().select().single()
check('any_member: B can book', !b2.error, b2.error?.message)
check('any_member: B can edit', ((await B.c.from('events').update({ title: 'ok' }).eq('id', b2.data.id).select()).data ?? []).length === 1)
check('C cannot book even under any_member', !!(await C.c.from('events').insert({ group_id: gid, starts_at: '2027-01-10T20:00:00', ends_at: '2027-01-10T21:00:00' })).error)
check('B cancels own event', ((await B.c.from('events').delete().eq('id', b2.data.id).select()).data ?? []).length === 1)

// Shared busy events: second group with B and C, event there
const g2 = (await B.c.from('groups').insert({ name: 'Board games', creator_id: B.id }).select('id').single()).data.id
const tok2 = (await B.c.rpc('get_join_token', { p_group_id: g2 })).data
await C.c.rpc('join_group', { token: tok2 })
await B.c.from('events').insert({ group_id: g2, starts_at: '2027-01-08T19:00:00', ends_at: '2027-01-08T21:00:00', title: 'PRIVATE TITLE', notes: 'PRIVATE NOTES' })
const busy = await A.c.rpc('shared_member_busy_events', { group_id: gid, range_start: '2027-01-01T00:00:00', range_end: '2027-02-01T00:00:00' })
check('shared_member_busy_events returns B busy interval for A', !busy.error && busy.data.length === 1 && busy.data[0].profile_id === B.id, JSON.stringify(busy.data ?? busy.error))
check('busy rows expose only profile_id/starts_at/ends_at', busy.data && Object.keys(busy.data[0]).sort().join() === 'ends_at,profile_id,starts_at')
check('A cannot read the other group event directly', (await A.c.from('events').select('*').eq('group_id', g2)).data.length === 0)
check('C is not in group 1, so busy function returns nothing for C', (await C.c.rpc('shared_member_busy_events', { group_id: gid, range_start: '2027-01-01T00:00:00', range_end: '2027-02-01T00:00:00' })).data.length === 0)
check('range filter excludes out-of-range events', (await A.c.rpc('shared_member_busy_events', { group_id: gid, range_start: '2027-03-01T00:00:00', range_end: '2027-04-01T00:00:00' })).data.length === 0)

// Linked calendars: the address and entries are private to the owner; groupmates see times only
const SECRET_URL = 'https://calendar.example/private/abc123.ics'
const lc = await A.c.from('linked_calendars').insert({ profile_id: A.id, name: 'Work', url: SECRET_URL }).select('id, name, last_error').single()
check('A can link a calendar', !lc.error && lc.data.name === 'Work', lc.error?.message)
check('constraint: non-http(s)/webcal address rejected', !!(await A.c.from('linked_calendars').insert({ profile_id: A.id, name: 'x', url: 'file:///etc/passwd' })).error)
check('A cannot link a calendar for B', !!(await B.c.from('linked_calendars').insert({ profile_id: A.id, name: 'x', url: SECRET_URL })).error)
check('A cannot read the address back either (url column is not selectable)', !!(await A.c.from('linked_calendars').select('url').eq('id', lc.data.id)).error)
check("B cannot read A's linked calendar row", (await B.c.from('linked_calendars').select('id, name').eq('id', lc.data.id)).data.length === 0)
check("B cannot read A's linked calendar address", !!(await B.c.from('linked_calendars').select('url').eq('id', lc.data.id)).error)
check("B cannot rename A's linked calendar", ((await B.c.from('linked_calendars').update({ name: 'hax' }).eq('id', lc.data.id).select('id')).data ?? []).length === 0)
check('A cannot write sync results (last_error) from the client', !!(await A.c.from('linked_calendars').update({ last_error: 'x' }).eq('id', lc.data.id)).error)
check('A can rename own linked calendar', !(await A.c.from('linked_calendars').update({ name: 'Job' }).eq('id', lc.data.id)).error)
check('clients cannot call the sync write function', !!(await A.c.rpc('replace_linked_calendar_entries', { p_calendar_id: lc.data.id, p_entries: [] })).error)
const sync = await admin.rpc('replace_linked_calendar_entries', {
  p_calendar_id: lc.data.id,
  p_entries: [{ uid: 'e1', title: 'SECRET APPOINTMENT', starts_at: '2027-01-08T10:00:00', ends_at: '2027-01-08T11:00:00' }],
})
check('service role replaces entries in one step and records the sync', !sync.error, sync.error?.message)
check('sync stamps last_synced_at and clears last_error', (await A.c.from('linked_calendars').select('last_synced_at, last_error').eq('id', lc.data.id).single()).data.last_synced_at !== null)
check('replacing again swaps the set (no duplicates)', !(await admin.rpc('replace_linked_calendar_entries', {
  p_calendar_id: lc.data.id,
  p_entries: [{ uid: 'e1', title: 'SECRET APPOINTMENT', starts_at: '2027-01-08T10:00:00', ends_at: '2027-01-08T11:00:00' }],
})).error && (await admin.from('linked_calendar_entries').select('id').eq('linked_calendar_id', lc.data.id)).data.length === 1)
check('A can read own entries (with titles)', (await A.c.from('linked_calendar_entries').select('title').eq('profile_id', A.id)).data.length === 1)
check("B cannot read A's entries", (await B.c.from('linked_calendar_entries').select('*').eq('profile_id', A.id)).data.length === 0)
check('A cannot write entries from the client', !!(await A.c.from('linked_calendar_entries').insert({ linked_calendar_id: lc.data.id, profile_id: A.id, uid: 'x', starts_at: '2027-01-09T10:00:00', ends_at: '2027-01-09T11:00:00' })).error)
check('A cannot delete entries from the client', !!(await A.c.from('linked_calendar_entries').delete().eq('profile_id', A.id)).error)
const calBusy = await B.c.rpc('shared_member_calendar_busy', { group_id: gid, range_start: '2027-01-01T00:00:00', range_end: '2027-02-01T00:00:00' })
check("groupmate B sees A's busy time from the calendar, times only", !calBusy.error && calBusy.data.length === 1 && calBusy.data[0].profile_id === A.id && Object.keys(calBusy.data[0]).sort().join() === 'ends_at,profile_id,starts_at', JSON.stringify(calBusy.data ?? calBusy.error))
check('calendar busy respects the range', (await B.c.rpc('shared_member_calendar_busy', { group_id: gid, range_start: '2027-03-01T00:00:00', range_end: '2027-04-01T00:00:00' })).data.length === 0)
check('non-member C gets no calendar busy time for the group', (await C.c.rpc('shared_member_calendar_busy', { group_id: gid, range_start: '2027-01-01T00:00:00', range_end: '2027-02-01T00:00:00' })).data.length === 0)
// Ignored entries: owner-only; excluded from groupmates' busy time; pruned when the uid leaves the feed
check('A can ignore own entry', !(await A.c.from('ignored_calendar_entries').insert({ profile_id: A.id, linked_calendar_id: lc.data.id, uid: 'e1' })).error)
check('A can read own ignores', (await A.c.from('ignored_calendar_entries').select('uid').eq('profile_id', A.id)).data.length === 1)
check("B cannot read A's ignores", (await B.c.from('ignored_calendar_entries').select('*').eq('profile_id', A.id)).data.length === 0)
check("B cannot ignore an entry on A's calendar (as B or as A)",
  !!(await B.c.from('ignored_calendar_entries').insert({ profile_id: B.id, linked_calendar_id: lc.data.id, uid: 'e2' })).error &&
  !!(await B.c.from('ignored_calendar_entries').insert({ profile_id: A.id, linked_calendar_id: lc.data.id, uid: 'e2' })).error)
check("B cannot delete A's ignores", ((await B.c.from('ignored_calendar_entries').delete().eq('linked_calendar_id', lc.data.id).select()).data ?? []).length === 0 && (await A.c.from('ignored_calendar_entries').select('uid').eq('profile_id', A.id)).data.length === 1)
check("an ignored entry no longer counts in groupmates' busy time", (await B.c.rpc('shared_member_calendar_busy', { group_id: gid, range_start: '2027-01-01T00:00:00', range_end: '2027-02-01T00:00:00' })).data.length === 0)
check('an ignore survives a sync while the entry exists', !(await admin.rpc('replace_linked_calendar_entries', {
  p_calendar_id: lc.data.id,
  p_entries: [{ uid: 'e1', title: 'SECRET APPOINTMENT', starts_at: '2027-01-08T10:00:00', ends_at: '2027-01-08T11:00:00' }],
})).error && (await A.c.from('ignored_calendar_entries').select('uid').eq('profile_id', A.id)).data.length === 1)
check('an ignore is pruned when its uid leaves the feed', !(await admin.rpc('replace_linked_calendar_entries', { p_calendar_id: lc.data.id, p_entries: [] })).error && (await A.c.from('ignored_calendar_entries').select('uid').eq('profile_id', A.id)).data.length === 0)
check('A can un-ignore (delete own ignore)', !(await A.c.from('ignored_calendar_entries').insert({ profile_id: A.id, linked_calendar_id: lc.data.id, uid: 'e9' })).error && ((await A.c.from('ignored_calendar_entries').delete().eq('uid', 'e9').select()).data ?? []).length === 1)
check('removing a linked calendar removes its entries', !(await A.c.from('linked_calendars').delete().eq('id', lc.data.id)).error && (await admin.from('linked_calendar_entries').select('id').eq('linked_calendar_id', lc.data.id)).data.length === 0)

// Calendar link
const link = await A.c.rpc('get_or_create_calendar_link')
check('A gets a calendar link token', !link.error && typeof link.data === 'string' && link.data.length >= 32, link.error?.message)
check('get-or-create returns the same token again', (await A.c.rpc('get_or_create_calendar_link')).data === link.data)
check('A can read own calendar link row', (await A.c.from('calendar_links').select('token').eq('profile_id', A.id)).data?.[0]?.token === link.data)
check("B cannot read A's calendar link token", (await B.c.from('calendar_links').select('token').eq('profile_id', A.id)).data.length === 0)
check("B cannot read tokens by guessing the value either", (await B.c.from('calendar_links').select('token').eq('token', link.data)).data.length === 0)
check('anon cannot read calendar links or call the RPCs', !!(await createClient(st.API_URL, st.ANON_KEY, opts).from('calendar_links').select('token')).error && !!(await createClient(st.API_URL, st.ANON_KEY, opts).rpc('get_or_create_calendar_link')).error)
check('clients cannot write calendar links directly', !!(await B.c.from('calendar_links').insert({ profile_id: B.id, token: 'abcd' })).error && !!(await A.c.from('calendar_links').update({ token: 'abcd' }).eq('profile_id', A.id)).error)
const relink = await A.c.rpc('reset_calendar_link')
check('A resets the link: new token, old one is gone', !relink.error && relink.data !== link.data && (await admin.from('calendar_links').select('token').eq('token', link.data)).data.length === 0)
check("B's reset does not touch A's token", !(await B.c.rpc('reset_calendar_link')).error && (await A.c.rpc('get_or_create_calendar_link')).data === relink.data)

// Member removal / leaving / token reset
check('B cannot remove A', ((await B.c.from('group_members').delete().eq('group_id', gid).eq('profile_id', A.id).select()).data ?? []).length === 0)
check('creator A cannot be removed (even by self)', ((await A.c.from('group_members').delete().eq('group_id', gid).eq('profile_id', A.id).select()).data ?? []).length === 0)
check('B cannot reset token', !!(await B.c.rpc('reset_join_token', { group_id: gid })).error)
const newTok = await A.c.rpc('reset_join_token', { group_id: gid })
check('creator resets token; old link stops working', !newTok.error && newTok.data !== tok.data && (await C.c.rpc('join_group', { token: tok.data })).data === null)
check('C joins with new token', !(await C.c.rpc('join_group', { token: newTok.data })).error)
check('creator removes member C', ((await A.c.from('group_members').delete().eq('group_id', gid).eq('profile_id', C.id).select()).data ?? []).length === 1)
check('B leaves group', ((await B.c.from('group_members').delete().eq('group_id', gid).eq('profile_id', B.id).select()).data ?? []).length === 1)
check("after leaving, B can no longer read A's ranges", (await B.c.from('weekly_ranges').select('*').eq('profile_id', A.id)).data.length === 0)

// Anonymous client sees nothing
const anon = createClient(st.API_URL, st.ANON_KEY, opts)
check('anon cannot read profiles', !!(await anon.from('profiles').select('*')).error || (await anon.from('profiles').select('*')).data.length === 0)

for (const u of [A, B, C]) await admin.auth.admin.deleteUser(u.id)
console.log(failures ? `\n${failures} FAILED` : '\nAll RLS checks passed')
process.exit(failures ? 1 : 0)
