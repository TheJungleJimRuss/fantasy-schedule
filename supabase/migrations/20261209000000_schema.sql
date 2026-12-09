-- Group Scheduler MVP schema.
-- Times are wall-clock in the browser's zone, stored as `timestamp without time zone`.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(btrim(display_name)) between 1 and 60),
  created_at timestamptz not null default now()
);

create table public.weekly_ranges (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_minute integer not null check (start_minute between 0 and 1439),
  duration_minutes integer not null check (duration_minutes > 0 and duration_minutes <= 10080)
);
create index weekly_ranges_profile_idx on public.weekly_ranges (profile_id);

create table public.date_addons (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  starts_at timestamp without time zone not null,
  ends_at timestamp without time zone not null,
  check (ends_at > starts_at)
);
create index date_addons_profile_idx on public.date_addons (profile_id, starts_at);

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  label text not null default '',
  kind text not null check (kind in ('once', 'weekly')),
  starts_at timestamp without time zone,
  ends_at timestamp without time zone,
  weekdays smallint[],
  start_minute integer,
  duration_minutes integer,
  constraint blocks_once_fields check (
    kind <> 'once' or (
      starts_at is not null and ends_at is not null and ends_at > starts_at
      and weekdays is null and start_minute is null and duration_minutes is null)
  ),
  constraint blocks_weekly_fields check (
    kind <> 'weekly' or (
      starts_at is null and ends_at is null
      and weekdays is not null and cardinality(weekdays) between 1 and 7
      and weekdays <@ array[0,1,2,3,4,5,6]::smallint[]
      and start_minute between 0 and 1439
      and duration_minutes > 0 and duration_minutes <= 10080)
  )
);
create index blocks_profile_idx on public.blocks (profile_id);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  booking_policy text not null default 'creator_only' check (booking_policy in ('creator_only', 'any_member')),
  join_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);
create index groups_creator_idx on public.groups (creator_id);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, profile_id)
);
create index group_members_profile_idx on public.group_members (profile_id);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  starts_at timestamp without time zone not null,
  ends_at timestamp without time zone not null,
  title text,
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  check (ends_at > starts_at)
);
create index events_group_idx on public.events (group_id, starts_at);

-- ---------------------------------------------------------------- triggers

-- A profile row appears on signup; display_name stays null until the user sets it.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- The creator is the first member of a new group.
create function public.add_creator_as_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.group_members (group_id, profile_id) values (new.id, new.creator_id)
  on conflict do nothing;
  return new;
end $$;
create trigger on_group_created after insert on public.groups
  for each row execute function public.add_creator_as_member();

-- Stop edits to immutable group fields (join_token is not client-updatable: no column grant).
create function public.groups_lock_fields() returns trigger
language plpgsql as $$
begin
  if new.creator_id <> old.creator_id then raise exception 'creator_id is immutable'; end if;
  return new;
end $$;
create trigger groups_lock_fields before update on public.groups
  for each row execute function public.groups_lock_fields();

-- Events: created_by is the caller; group_id cannot change.
create function public.events_guard() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
  elsif new.group_id <> old.group_id then
    raise exception 'group_id is immutable';
  else
    new.created_by := old.created_by;
  end if;
  return new;
end $$;
create trigger events_guard before insert or update on public.events
  for each row execute function public.events_guard();

-- ---------------------------------------------------------------- helpers
-- Security definer so policies on group_members do not recurse into themselves.

create function public.is_group_member(p_group_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group_id and profile_id = auth.uid());
$$;

create function public.is_group_creator(p_group_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.groups where id = p_group_id and creator_id = auth.uid());
$$;

-- True when the caller is a member and may create/edit/cancel Events in the group.
create function public.can_book_events(p_group_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.groups g
    join public.group_members m on m.group_id = g.id and m.profile_id = auth.uid()
    where g.id = p_group_id
      and (g.creator_id = auth.uid() or g.booking_policy = 'any_member'));
$$;

-- True when the caller and p_profile_id are in at least one common group (or are the same user).
create function public.shares_group_with(p_profile_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p_profile_id = auth.uid() or exists (
    select 1
    from public.group_members me
    join public.group_members them on them.group_id = me.group_id
    where me.profile_id = auth.uid() and them.profile_id = p_profile_id);
$$;

-- ---------------------------------------------------------------- RPCs

create function public.join_group(token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select id into gid from public.groups where join_token = token;
  if gid is null then raise exception 'invalid join link' using errcode = 'P0002'; end if;
  insert into public.group_members (group_id, profile_id) values (gid, auth.uid())
  on conflict do nothing;
  return gid;
end $$;

-- Creator-only: read the current join token (the column itself is hidden from clients).
create function public.get_join_token(p_group_id uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare t text;
begin
  select join_token into t from public.groups where id = p_group_id and creator_id = auth.uid();
  if t is null then raise exception 'not allowed' using errcode = '42501'; end if;
  return t;
end $$;

create function public.reset_join_token(group_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare t text := replace(gen_random_uuid()::text, '-', '');
begin
  update public.groups g set join_token = t where g.id = reset_join_token.group_id and g.creator_id = auth.uid();
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
  return t;
end $$;

-- Busy intervals (no title or notes) from Events in OTHER groups, for members of p_group_id.
create function public.shared_member_busy_events(group_id uuid, range_start timestamp, range_end timestamp)
returns table (profile_id uuid, starts_at timestamp, ends_at timestamp)
language sql stable security definer set search_path = '' as $$
  select distinct gm_here.profile_id, e.starts_at, e.ends_at
  from public.group_members gm_here
  join public.group_members gm_there on gm_there.profile_id = gm_here.profile_id
  join public.events e on e.group_id = gm_there.group_id
  where public.is_group_member(shared_member_busy_events.group_id)
    and gm_here.group_id = shared_member_busy_events.group_id
    and e.group_id <> shared_member_busy_events.group_id
    and e.starts_at < range_end
    and e.ends_at > range_start;
$$;

-- ---------------------------------------------------------------- privileges

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.weekly_ranges, public.date_addons, public.blocks to authenticated;
-- groups: join_token is not readable by clients (use get_join_token / reset_join_token).
grant select (id, name, creator_id, booking_policy, created_at) on public.groups to authenticated;
grant insert (name, creator_id, booking_policy) on public.groups to authenticated;
grant update (name, booking_policy) on public.groups to authenticated;
grant delete on public.groups to authenticated;
grant select, delete on public.group_members to authenticated;
grant select, insert, update, delete on public.events to authenticated;

grant execute on function
  public.is_group_member(uuid), public.is_group_creator(uuid), public.can_book_events(uuid),
  public.shares_group_with(uuid), public.join_group(text), public.get_join_token(uuid),
  public.reset_join_token(uuid), public.shared_member_busy_events(uuid, timestamp, timestamp)
to authenticated;

-- ---------------------------------------------------------------- RLS

alter table public.profiles enable row level security;
alter table public.weekly_ranges enable row level security;
alter table public.date_addons enable row level security;
alter table public.blocks enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.events enable row level security;

-- profiles: own row, plus fellow group members (to show names).
create policy profiles_select on public.profiles for select to authenticated
  using (public.shares_group_with(id));
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- availability: owner reads/writes; fellow members read.
create policy weekly_ranges_select on public.weekly_ranges for select to authenticated
  using (public.shares_group_with(profile_id));
create policy weekly_ranges_write on public.weekly_ranges for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy date_addons_select on public.date_addons for select to authenticated
  using (public.shares_group_with(profile_id));
create policy date_addons_write on public.date_addons for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy blocks_select on public.blocks for select to authenticated
  using (public.shares_group_with(profile_id));
create policy blocks_write on public.blocks for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- groups: members read; anyone signed in creates their own; creator edits/deletes.
create policy groups_select on public.groups for select to authenticated
  using (public.is_group_member(id) or creator_id = auth.uid());
create policy groups_insert on public.groups for insert to authenticated
  with check (creator_id = auth.uid());
create policy groups_update on public.groups for update to authenticated
  using (creator_id = auth.uid()) with check (creator_id = auth.uid());
create policy groups_delete on public.groups for delete to authenticated
  using (creator_id = auth.uid());

-- group_members: members read the roster. Joining goes through join_group(); the creator is
-- added by trigger. Members may leave; the creator may remove others; nobody removes the creator.
create policy group_members_select on public.group_members for select to authenticated
  using (public.is_group_member(group_id));
create policy group_members_delete on public.group_members for delete to authenticated
  using (
    (profile_id = auth.uid() or public.is_group_creator(group_id))
    and not exists (select 1 from public.groups g where g.id = group_id and g.creator_id = profile_id));

-- events: members read; booking rights decide writes.
create policy events_select on public.events for select to authenticated
  using (public.is_group_member(group_id));
create policy events_insert on public.events for insert to authenticated
  with check (public.can_book_events(group_id));
create policy events_update on public.events for update to authenticated
  using (public.can_book_events(group_id)) with check (public.can_book_events(group_id));
create policy events_delete on public.events for delete to authenticated
  using (public.can_book_events(group_id));
