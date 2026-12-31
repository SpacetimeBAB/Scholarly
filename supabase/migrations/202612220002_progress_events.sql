-- Account sync for the deciphering homepage: one row for each thing a student has done, once.
-- Applied to the live project on 2026-12-22 with the owner's approval.
-- `item` is a scrambled code (not a researcher's name or a search), `field` is which word list it counts towards.
create table if not exists public.progress_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  event text not null check (event in ('account', 'search', 'profile', 'paper_read', 'email', 'publish')),
  item text not null check (item ~ '^[0-9a-f]{8}$'),
  field text not null check (field in ('physics', 'biology', 'chemistry', 'computer science', 'mathematics', 'engineering', 'psychology', 'sociology', 'general')),
  created_at timestamptz not null default now(),
  primary key (user_id, event, item)
);

alter table public.progress_events enable row level security;

-- Students see and add only their own rows. Rows can't be edited or removed from the site.
drop policy if exists "Students read their progress" on public.progress_events;
create policy "Students read their progress" on public.progress_events
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Students add their progress" on public.progress_events;
create policy "Students add their progress" on public.progress_events
  for insert to authenticated with check ((select auth.uid()) = user_id);

revoke all on public.progress_events from anon, authenticated;
grant select, insert on public.progress_events to authenticated;

-- Stops one account filling the table: 200 rows each (the site itself uses a few dozen).
create or replace function public.cap_progress_events()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.progress_events where user_id = new.user_id and event = new.event and item = new.item)
    and (select count(*) from public.progress_events where user_id = new.user_id) >= 200 then
    raise exception 'progress limit reached' using errcode = 'SC201';
  end if;
  return new;
end;
$$;

revoke all on function public.cap_progress_events() from public, anon, authenticated;
drop trigger if exists cap_progress_events on public.progress_events;
create trigger cap_progress_events before insert on public.progress_events
  for each row execute function public.cap_progress_events();
