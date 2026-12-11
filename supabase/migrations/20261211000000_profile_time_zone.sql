-- Each person's IANA time zone (e.g. 'Europe/London'), set from the device on first sign-in.
-- Loose check only: plausible length and characters. The existing profiles_update
-- policy (id = auth.uid()) already lets the owner change it.
alter table public.profiles
  add column time_zone text
  check (time_zone is null or (char_length(time_zone) between 1 and 64 and time_zone ~ '^[A-Za-z0-9_+./-]+$'));
