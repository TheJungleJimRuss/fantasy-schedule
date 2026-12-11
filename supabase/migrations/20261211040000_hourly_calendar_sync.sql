-- Hourly sync of every Linked calendar (calendar-sync spec, "Hourly schedule").
-- pg_cron runs public.sync_linked_calendars() at minute 0 of every hour; that function reads two
-- secrets from Supabase Vault and POSTs { "all": true } to the sync-calendars Edge Function with
-- pg_net. Nothing secret is committed. If the secrets are not set yet the job logs a notice and does
-- nothing, so this migration is safe to apply anywhere.
--
-- Setting the secrets (run once per project, in the SQL editor or psql; never in a migration):
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--   select vault.create_secret('<cron secret>', 'cron_secret');
-- To change one later:  select vault.update_secret(id, '<new value>') from vault.secrets where name = 'cron_secret';
--
-- The function accepts the bearer if it equals either its SUPABASE_SERVICE_ROLE_KEY env var or its
-- CRON_SECRET env var. On hosted, make 'cron_secret' a long random string and give the function the same
-- value:  npx supabase secrets set CRON_SECRET=<same string> --project-ref <ref>
-- (A hosted project's sb_secret_ keys are not what the function sees in SUPABASE_SERVICE_ROLE_KEY, so a
-- dedicated secret is the dependable choice.) Locally the service-role key from `supabase status` works.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create or replace function public.sync_linked_calendars()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_url text;
  secret text;
begin
  select decrypted_secret into base_url from vault.decrypted_secrets where name = 'project_url' limit 1;
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'cron_secret' limit 1;
  if base_url is null or secret is null then
    raise notice 'sync_linked_calendars: vault secrets project_url / cron_secret are not set; skipping';
    return;
  end if;
  perform net.http_post(
    url := rtrim(base_url, '/') || '/functions/v1/sync-calendars',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || secret),
    body := '{"all": true}'::jsonb,
    timeout_milliseconds := 120000
  );
end;
$$;

-- It reads Vault secrets with definer rights: only the database owner and the cron job may run it.
revoke all on function public.sync_linked_calendars() from public, anon, authenticated;

-- Idempotent: drop any earlier schedule of the same name, then schedule it.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'sync-linked-calendars') then
    perform cron.unschedule('sync-linked-calendars');
  end if;
  perform cron.schedule('sync-linked-calendars', '0 * * * *', 'select public.sync_linked_calendars()');
end;
$$;
