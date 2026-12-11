-- Ignored Linked calendar entries: an entry the person marked "Ignore" does not count as busy.
-- Kept apart from linked_calendar_entries so the replace-all sync does not lose them; the sync
-- prunes ignores whose uid is no longer in the feed.

create table public.ignored_calendar_entries (
  profile_id uuid not null references public.profiles (id) on delete cascade,
  linked_calendar_id uuid not null references public.linked_calendars (id) on delete cascade,
  uid text not null,
  created_at timestamptz not null default now(),
  primary key (linked_calendar_id, uid)
);
create index ignored_calendar_entries_profile_idx on public.ignored_calendar_entries (profile_id);

revoke all on public.ignored_calendar_entries from anon, authenticated;
grant select, insert, delete on public.ignored_calendar_entries to authenticated;
alter table public.ignored_calendar_entries enable row level security;

create policy ignored_calendar_entries_select on public.ignored_calendar_entries for select to authenticated
  using (profile_id = auth.uid());
-- Only for the person's own Linked calendar.
create policy ignored_calendar_entries_insert on public.ignored_calendar_entries for insert to authenticated
  with check (
    profile_id = auth.uid()
    and exists (select 1 from public.linked_calendars lc where lc.id = linked_calendar_id and lc.profile_id = auth.uid())
  );
create policy ignored_calendar_entries_delete on public.ignored_calendar_entries for delete to authenticated
  using (profile_id = auth.uid());

-- Busy intervals now skip ignored entries.
create or replace function public.shared_member_calendar_busy(group_id uuid, range_start timestamp, range_end timestamp)
returns table (profile_id uuid, starts_at timestamp, ends_at timestamp)
language sql stable security definer set search_path = '' as $$
  select distinct en.profile_id, en.starts_at, en.ends_at
  from public.group_members gm
  join public.linked_calendar_entries en on en.profile_id = gm.profile_id
  where public.is_group_member(shared_member_calendar_busy.group_id)
    and gm.group_id = shared_member_calendar_busy.group_id
    and en.starts_at < range_end
    and en.ends_at > range_start
    and not exists (
      select 1 from public.ignored_calendar_entries ig
      where ig.linked_calendar_id = en.linked_calendar_id and ig.uid = en.uid
    );
$$;

-- Same as before, plus: drop ignores whose uid is no longer in the calendar.
create or replace function public.replace_linked_calendar_entries(p_calendar_id uuid, p_entries jsonb)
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
  delete from public.ignored_calendar_entries ig
  where ig.linked_calendar_id = p_calendar_id
    and not exists (
      select 1 from public.linked_calendar_entries en
      where en.linked_calendar_id = p_calendar_id and en.uid = ig.uid
    );
  update public.linked_calendars set last_synced_at = now(), last_error = null where id = p_calendar_id;
end $$;
