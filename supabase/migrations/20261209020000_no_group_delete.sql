-- Groups are not deletable from the client (no delete feature in the MVP): drop the creator delete policy and the grant.
drop policy if exists groups_delete on public.groups;
revoke delete on public.groups from authenticated;
