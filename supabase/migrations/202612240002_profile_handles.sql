-- Personal @name links for shared profile papers (scholarly.../@JeremiasB4821). Run after 202612220001.
-- A name, once used, is never given to anyone else: rows are kept, even after the account is deleted,
-- so an old link a professor saved can never start showing a different student.
create table if not exists public.profile_handles (
  handle text primary key check (handle ~ '^[a-z0-9_]{3,30}$'), -- lower case, so capitals don't matter
  display text not null check (lower(display) = handle),        -- as the student typed it
  user_id uuid references auth.users(id) on delete set null,
  is_current boolean not null default true,
  claimed_at timestamptz not null default now()
);

create unique index if not exists profile_handles_one_current on public.profile_handles (user_id) where is_current;
create index if not exists profile_handles_user on public.profile_handles (user_id);

alter table public.profile_handles enable row level security;

drop policy if exists "Students read their names" on public.profile_handles;
create policy "Students read their names" on public.profile_handles
  for select to authenticated using ((select auth.uid()) = user_id);

-- No direct writes: every name goes through claim_profile_handle, which holds the rules.
revoke all on public.profile_handles from anon, authenticated;
grant select on public.profile_handles to authenticated;

-- Picks or changes the signed-in student's name. Returns 'ok', 'invalid', 'reserved', 'taken' or 'too_soon'.
create or replace function public.claim_profile_handle(p_handle text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  wanted text := lower(p_handle);
  bare text := replace(lower(p_handle), '_', '');
  mine public.profile_handles%rowtype;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  -- Seven or more digits could be a phone number, which a paper may never show.
  if p_handle is null or p_handle !~ '^[A-Za-z0-9_]{3,30}$' or bare ~ '[0-9]{7}' then return 'invalid'; end if;
  if bare = '' or bare ~ '(scholarly|admin)' or bare = any (array[
    'about', 'api', 'auth', 'contact', 'dashboard', 'help', 'login', 'mod', 'moderator', 'official', 'paper', 'papers',
    'privacy', 'profile', 'research', 'researcher', 'researchers', 'root', 'security', 'settings', 'signin', 'signup',
    'staff', 'support', 'system', 'team', 'terms', 'www'
  ]) then return 'reserved'; end if;

  -- One change at a time per student.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  select * into mine from public.profile_handles where user_id = me and is_current;

  if mine.handle = wanted then -- only the capitals changed
    update public.profile_handles set display = p_handle where handle = wanted;
    return 'ok';
  end if;
  if mine.handle is not null and mine.claimed_at > now() - interval '30 days' then return 'too_soon'; end if;

  begin
    update public.profile_handles set is_current = false where user_id = me and is_current;
    insert into public.profile_handles as h (handle, display, user_id) values (wanted, p_handle, me)
      on conflict (handle) do update set display = excluded.display, is_current = true, claimed_at = now()
      where h.user_id = me; -- a student may return to a name of their own
    if not found then raise exception 'taken' using errcode = 'P0001'; end if;
  exception when raise_exception then
    return 'taken'; -- the block is undone, so the current name stays
  end;
  return 'ok';
end;
$$;

revoke all on function public.claim_profile_handle(text) from public, anon;
grant execute on function public.claim_profile_handle(text) to authenticated;

-- Returns one paper by @name, and only while that student's share link is on. An unknown name and a
-- link that is off look the same.
create or replace function public.get_shared_profile_by_handle(p_handle text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select s.content
  from public.profile_handles h
  join public.student_profiles s on s.user_id = h.user_id
  where h.handle = lower(p_handle) and h.is_current;
$$;

revoke all on function public.get_shared_profile_by_handle(text) from public;
grant execute on function public.get_shared_profile_by_handle(text) to anon, authenticated;
