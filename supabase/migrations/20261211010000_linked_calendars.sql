-- Linked calendars: a person's phone-calendar address (a secret) and the busy entries the
-- sync-calendars Edge Function reads from it. Entries count as the person's busy time for
-- groupmates (times only, never titles), like blocks do.

create table public.linked_calendars (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  url text not null check (char_length(url) <= 2048 and url ~* '^(https?|webcal)://[^[:space:]]+$'),
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index linked_calendars_profile_idx on public.linked_calendars (profile_id);

create table public.linked_calendar_entries (
  id uuid primary key default gen_random_uuid(),
  linked_calendar_id uuid not null references public.linked_calendars (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  uid text not null,
  title text not null default '',
  starts_at timestamp not null,
  ends_at timestamp not null,
  constraint linked_calendar_entries_order check (ends_at > starts_at),
  unique (linked_calendar_id, uid)
);
create index linked_calendar_entries_profile_idx on public.linked_calendar_entries (profile_id, starts_at);

-- ---------------------------------------------------------------- privileges
-- The address is a secret: clients can write it once but never read it back (the sync function,
-- running as service_role, reads it). Sync results and entries are written only by that function.
revoke all on public.linked_calendars, public.linked_calendar_entries from anon, authenticated;
grant select (id, profile_id, name, last_synced_at, last_error, created_at) on public.linked_calendars to authenticated;
grant insert (profile_id, name, url) on public.linked_calendars to authenticated;
grant update (name) on public.linked_calendars to authenticated;
grant delete on public.linked_calendars to authenticated;
grant select on public.linked_calendar_entries to authenticated;

alter table public.linked_calendars enable row level security;
alter table public.linked_calendar_entries enable row level security;

create policy linked_calendars_select on public.linked_calendars for select to authenticated
  using (profile_id = auth.uid());
create policy linked_calendars_insert on public.linked_calendars for insert to authenticated
  with check (profile_id = auth.uid());
create policy linked_calendars_update on public.linked_calendars for update to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy linked_calendars_delete on public.linked_calendars for delete to authenticated
  using (profile_id = auth.uid());

-- Owner reads their own entries (titles included). Groupmates use shared_member_calendar_busy().
create policy linked_calendar_entries_select on public.linked_calendar_entries for select to authenticated
  using (profile_id = auth.uid());

-- ---------------------------------------------------------------- functions

-- Busy intervals (no titles) from the Linked calendar entries of every member of p_group_id,
-- for members of that group. Ticket 05 excludes ignored entries here, with one more `and not exists`.
create function public.shared_member_calendar_busy(group_id uuid, range_start timestamp, range_end timestamp)
returns table (profile_id uuid, starts_at timestamp, ends_at timestamp)
language sql stable security definer set search_path = '' as $$
  select distinct en.profile_id, en.starts_at, en.ends_at
  from public.group_members gm
  join public.linked_calendar_entries en on en.profile_id = gm.profile_id
  where public.is_group_member(shared_member_calendar_busy.group_id)
    and gm.group_id = shared_member_calendar_busy.group_id
    and en.starts_at < range_end
    and en.ends_at > range_start;
$$;

-- Replace one Linked calendar's entries in a single transaction and record the sync result.
-- p_entries: [{ "uid": text, "title": text, "starts_at": "YYYY-MM-DDTHH:mm:ss", "ends_at": "..." }].
-- Called only by the sync function (service_role).
create function public.replace_linked_calendar_entries(p_calendar_id uuid, p_entries jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile uuid;
begin
  select profile_id into v_profile from public.linked_calendars where id = p_calendar_id for update;
  if v_profile is null then
    raise exception 'Linked calendar not found';
  end if;
  delete from public.linked_calendar_entries where linked_calendar_id = p_calendar_id;
  insert into public.linked_calendar_entries (linked_calendar_id, profile_id, uid, title, starts_at, ends_at)
  select p_calendar_id, v_profile, e.uid, coalesce(e.title, ''), e.starts_at, e.ends_at
  from jsonb_to_recordset(p_entries) as e(uid text, title text, starts_at timestamp, ends_at timestamp)
  on conflict (linked_calendar_id, uid) do nothing;
  update public.linked_calendars set last_synced_at = now(), last_error = null where id = p_calendar_id;
end $$;

revoke execute on function public.shared_member_calendar_busy(uuid, timestamp, timestamp),
  public.replace_linked_calendar_entries(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.shared_member_calendar_busy(uuid, timestamp, timestamp) to authenticated;
grant execute on function public.replace_linked_calendar_entries(uuid, jsonb) to service_role;
