-- join_group: an unknown or reset token returns null instead of raising (clean client-side handling).
create or replace function public.join_group(token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  select id into gid from public.groups where join_token = token;
  if gid is null then return null; end if;
  insert into public.group_members (group_id, profile_id) values (gid, auth.uid())
  on conflict do nothing;
  return gid;
end $$;
