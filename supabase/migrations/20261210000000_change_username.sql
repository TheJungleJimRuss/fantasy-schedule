-- Rename the signed-in account (ADR 0002). Supabase's own updateUser holds an email change for
-- confirmation, so this sets the new placeholder email and its derived password in one step.
-- The email and password formats match usernameToEmail / emailOnlyPassword in src/data/emailSignIn.ts.
create or replace function public.change_username(new_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  name text := lower(trim(new_username));
  new_email text;
begin
  if uid is null then
    raise exception 'Not signed in.' using errcode = '28000';
  end if;
  if name !~ '^[a-z0-9_.-]{3,30}$' then
    raise exception 'A username is 3–30 letters, numbers, dots, dashes or underscores, with no spaces.'
      using errcode = '22023';
  end if;
  new_email := 'fs.user.' || name || '@example.com';

  if exists (select 1 from auth.users where lower(email) = new_email and id <> uid) then
    raise exception 'That username is taken.' using errcode = '23505';
  end if;

  update auth.users
     set email = new_email,
         encrypted_password = extensions.crypt('fantasy-schedule:' || new_email, extensions.gen_salt('bf')),
         email_change = '',
         email_change_token_new = '',
         email_change_token_current = '',
         email_change_confirm_status = 0,
         updated_at = now()
   where id = uid;

  update auth.identities
     set identity_data = identity_data || jsonb_build_object('email', new_email),
         updated_at = now()
   where user_id = uid and provider = 'email';
end;
$$;

revoke all on function public.change_username(text) from public, anon;
grant execute on function public.change_username(text) to authenticated;
