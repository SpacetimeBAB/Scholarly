-- Follow-up reminder emails: who turned them on, and which reminders have already gone out. Safe to run again.
-- What a student emailed stays in student_saves: nothing is copied here but the researcher's public id.
-- Both tables empty themselves when the account is deleted.

-- One row per student who has ever ticked "Email me when a follow-up is due". Turning reminders off keeps the row,
-- so the token in every stop link ever sent stays good: an old link still stops them.
create table if not exists public.email_reminders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stop_token uuid not null default gen_random_uuid() unique,
  is_on boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.email_reminders add column if not exists is_on boolean not null default true; -- if an earlier copy of this file was run
alter table public.email_reminders enable row level security;

drop policy if exists "Students see their reminder choice" on public.email_reminders;
create policy "Students see their reminder choice" on public.email_reminders
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Students turn reminders on" on public.email_reminders;
create policy "Students turn reminders on" on public.email_reminders
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Students change their reminder choice" on public.email_reminders;
create policy "Students change their reminder choice" on public.email_reminders
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Students turn reminders off" on public.email_reminders; -- students can't delete the row, or old links would stop working

revoke all on public.email_reminders from anon, authenticated, service_role;
grant select (user_id, is_on, created_at), insert (user_id), update (is_on) on public.email_reminders to authenticated;
grant select, update on public.email_reminders to service_role;

-- One row per reminder sent, so a researcher is only ever reminded about once. Only Scholarly's server can touch it.
create table if not exists public.email_reminders_sent (
  user_id uuid not null references auth.users(id) on delete cascade,
  researcher_id text not null check (char_length(researcher_id) <= 40),
  sent_at timestamptz not null default now(),
  primary key (user_id, researcher_id)
);
alter table public.email_reminders_sent enable row level security;
revoke all on public.email_reminders_sent from anon, authenticated;
grant select, insert, delete on public.email_reminders_sent to service_role;
