-- Follow-up reminder emails: who turned them on, and which reminders have already gone out. Safe to run again.
-- What a student emailed stays in student_saves: nothing is copied here but the researcher's public id.
-- Both tables empty themselves when the account is deleted.

-- One row per student who ticked "Email me when a follow-up is due". The token is what the stop link carries.
create table if not exists public.email_reminders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stop_token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now()
);
alter table public.email_reminders enable row level security;

drop policy if exists "Students see their reminder choice" on public.email_reminders;
create policy "Students see their reminder choice" on public.email_reminders
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Students turn reminders on" on public.email_reminders;
create policy "Students turn reminders on" on public.email_reminders
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Students turn reminders off" on public.email_reminders;
create policy "Students turn reminders off" on public.email_reminders
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.email_reminders from anon, authenticated;
grant select (user_id, created_at), insert (user_id), delete on public.email_reminders to authenticated;
grant select, delete on public.email_reminders to service_role;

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
