-- Calendar link: a person's private, resettable subscription address token. The calendar-link Edge
-- Function (public, service role) looks the token up and serves that person's Events as text/calendar.

create table public.calendar_links (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now()
);

revoke all on public.calendar_links from anon, authenticated;
grant select on public.calendar_links to authenticated;
alter table public.calendar_links enable row level security;
create policy calendar_links_select on public.calendar_links for select to authenticated
  using (profile_id = auth.uid());

-- The caller's token, created on first use.
create function public.get_or_create_calendar_link()
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  insert into public.calendar_links (profile_id) values (auth.uid()) on conflict (profile_id) do nothing;
  select token into v_token from public.calendar_links where profile_id = auth.uid();
  return v_token;
end $$;

-- Replace the caller's token; the old address stops working at once.
create function public.reset_calendar_link()
returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  insert into public.calendar_links (profile_id, token) values (auth.uid(), v_token)
    on conflict (profile_id) do update set token = excluded.token, created_at = now();
  return v_token;
end $$;

revoke execute on function public.get_or_create_calendar_link(), public.reset_calendar_link() from public, anon;
grant execute on function public.get_or_create_calendar_link(), public.reset_calendar_link() to authenticated;
