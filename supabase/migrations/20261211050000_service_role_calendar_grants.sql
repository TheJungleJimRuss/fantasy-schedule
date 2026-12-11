-- The calendar Edge Functions use the service_role key. Hosted Supabase no longer gives
-- service_role read/write on public tables by default (local still does), so grant exactly
-- what sync-calendars and calendar-link use. Entry writes go through the security-definer
-- replace_linked_calendar_entries RPC.

-- sync-calendars: list calendars and record a failed sync.
grant select on public.linked_calendars to service_role;
grant update (last_error) on public.linked_calendars to service_role;
grant select on public.profiles to service_role;

-- calendar-link: find the token's owner, their Groups and those Groups' Events.
grant select on public.calendar_links, public.group_members, public.groups, public.events to service_role;
