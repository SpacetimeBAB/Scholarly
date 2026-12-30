-- The tables that were first made by hand in Supabase, so a new project can be built from these files and a backup restored.
-- Every part is skipped if it already exists: on the live project this file changes nothing.
begin;

do $$
begin
  -- Research areas students can pick
  if to_regclass('public.research_interests') is null then
    create table public.research_interests (
      id uuid primary key default gen_random_uuid(),
      slug text not null unique,
      label text not null,
      image_url text,
      sort_order integer not null default 0,
      created_at timestamptz not null default now()
    );
    alter table public.research_interests enable row level security;
    create policy "Authenticated users can view research interests" on public.research_interests
      for select to authenticated using (true);
    revoke all on public.research_interests from anon, authenticated;
    grant select on public.research_interests to authenticated;
    grant all on public.research_interests to service_role;
  end if;

  -- One row per account (later files add the location columns' checks)
  if to_regclass('public.profiles') is null then
    create table public.profiles (
      id uuid primary key references auth.users(id) on delete cascade,
      name text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now(),
      active_interest_id uuid references public.research_interests(id) on delete set null,
      custom_interest text,
      has_completed_onboarding boolean not null default false,
      location_geohash text,
      location_label text,
      location_consent_at timestamptz,
      radius_km integer
    );
    alter table public.profiles enable row level security;
    create policy "Users can view their own profile" on public.profiles
      for select to authenticated using ((select auth.uid()) = id);
    create policy "Users can create their own profile" on public.profiles
      for insert to authenticated with check ((select auth.uid()) = id);
    create policy "Users can update their own profile" on public.profiles
      for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
    create policy "Users can delete their own profile" on public.profiles
      for delete to authenticated using ((select auth.uid()) = id);
    revoke all on public.profiles from anon, authenticated;
    grant select, insert, update, delete on public.profiles to authenticated;
    grant all on public.profiles to service_role;
  end if;

  if to_regclass('public.user_interests') is null then
    create table public.user_interests (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users(id) on delete cascade,
      interest_id uuid references public.research_interests(id) on delete cascade,
      custom_label text,
      created_at timestamptz not null default now(),
      constraint user_interests_has_interest check (interest_id is not null or nullif(trim(both from custom_label), '') is not null)
    );
    create index user_interests_user_id_idx on public.user_interests (user_id);
    alter table public.user_interests enable row level security;
    create policy "Users can manage their own interests" on public.user_interests
      for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
    revoke all on public.user_interests from anon, authenticated;
    grant select, insert, update, delete on public.user_interests to authenticated;
    grant all on public.user_interests to service_role;
  end if;

  if to_regclass('public.saved_papers') is null then
    create table public.saved_papers (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users(id) on delete cascade,
      openalex_id text not null,
      title text not null,
      url text not null,
      authors text,
      publication_year integer,
      venue text,
      created_at timestamptz not null default now(),
      links jsonb not null default '{}'::jsonb,
      unique (user_id, openalex_id)
    );
    create index saved_papers_user_id_created_at_idx on public.saved_papers (user_id, created_at desc);
    alter table public.saved_papers enable row level security;
    create policy "Users can manage their own saved papers" on public.saved_papers
      for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
    revoke all on public.saved_papers from anon, authenticated;
    grant select, insert, update, delete on public.saved_papers to authenticated;
    grant all on public.saved_papers to service_role;
  end if;

  -- Gives every new account its profile row
  if to_regprocedure('public.handle_new_user()') is null then
    create function public.handle_new_user() returns trigger
    language plpgsql security definer set search_path = '' as $fn$
    begin
      insert into public.profiles (id, name)
      values (new.id, new.raw_user_meta_data ->> 'name')
      on conflict (id) do nothing;
      return new;
    end;
    $fn$;
    revoke all on function public.handle_new_user() from public, anon, authenticated;
    create trigger on_auth_user_created after insert on auth.users
      for each row execute function public.handle_new_user();
  end if;
end $$;

commit;
