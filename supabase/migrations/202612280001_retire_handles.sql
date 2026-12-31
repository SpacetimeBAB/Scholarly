-- Old and deleted @names are kept only as scrambled codes (SHA-256), so they can't be read back but still
-- can't be taken by anyone else. Run after 202612240002. Safe to run again.
create table if not exists public.retired_handles (
  fingerprint text primary key check (fingerprint ~ '^[0-9a-f]{64}$'),
  user_id uuid references auth.users(id) on delete set null, -- lets a student take back a name of their own
  retired_at timestamptz not null default now()
);
create index if not exists retired_handles_user on public.retired_handles (user_id);

-- Only the functions below touch this table.
alter table public.retired_handles enable row level security;
revoke all on public.retired_handles from anon, authenticated;

create or replace function public.handle_fingerprint(p_handle text)
returns text language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(lower(p_handle), 'UTF8')), 'hex'); $$;

-- Same rules as before (202612240002); a changed name is now scrambled instead of kept.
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
    if mine.handle is not null then
      insert into public.retired_handles (fingerprint, user_id) values (public.handle_fingerprint(mine.handle), me)
        on conflict (fingerprint) do nothing;
      delete from public.profile_handles where handle = mine.handle;
    end if;
    insert into public.profile_handles (handle, display, user_id) values (wanted, p_handle, me)
      on conflict (handle) do nothing;
    if not found then raise exception 'taken' using errcode = 'P0001'; end if;
    -- Checked after the insert, so a name being retired at this same moment is seen too.
    if exists (select 1 from public.retired_handles
               where fingerprint = public.handle_fingerprint(wanted) and user_id is distinct from me) then
      raise exception 'taken' using errcode = 'P0001';
    end if;
    delete from public.retired_handles where fingerprint = public.handle_fingerprint(wanted);
  exception when raise_exception then
    return 'taken'; -- the block is undone, so the current name stays
  end;
  return 'ok';
end;
$$;

revoke all on function public.claim_profile_handle(text) from public, anon;
grant execute on function public.claim_profile_handle(text) to authenticated;

-- A deleted account's names are scrambled, however the account is deleted.
create or replace function public.retire_handles_of_deleted_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.retired_handles (fingerprint)
    select public.handle_fingerprint(handle) from public.profile_handles where user_id = old.id
    on conflict (fingerprint) do nothing;
  delete from public.profile_handles where user_id = old.id;
  return old;
end;
$$;

revoke all on function public.retire_handles_of_deleted_user() from public, anon, authenticated;
revoke all on function public.handle_fingerprint(text) from public, anon, authenticated;

drop trigger if exists retire_handles_on_delete on auth.users;
create trigger retire_handles_on_delete before delete on auth.users
  for each row execute function public.retire_handles_of_deleted_user();

-- Names already left behind: changed away from, or their account deleted.
insert into public.retired_handles (fingerprint, user_id)
  select public.handle_fingerprint(handle), user_id from public.profile_handles where user_id is null or not is_current
  on conflict (fingerprint) do nothing;
delete from public.profile_handles where user_id is null or not is_current;
