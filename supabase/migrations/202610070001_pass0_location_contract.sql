alter table public.profiles
  add column if not exists location_geohash text,
  add column if not exists location_label text,
  add column if not exists location_consent_at timestamptz;

alter table public.profiles
  drop constraint if exists profiles_location_geohash_precision_check,
  add constraint profiles_location_geohash_precision_check
    check (location_geohash is null or length(location_geohash) = 5);

grant select, update on public.profiles to authenticated;

comment on column public.profiles.location_consent_at is
  'Timestamp for the user consent that allowed coarse location storage.';
