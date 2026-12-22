-- Share links for student profile papers. Applied to the live project on 2026-12-22 at the owner's request.
-- A row exists only while a student has a share link on; turning the link off deletes it.
create table if not exists public.student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  share_token text not null unique check (share_token ~ '^[0-9a-f]{32}$'),
  content jsonb not null check (octet_length(content::text) <= 3000000),
  updated_at timestamptz not null default now()
);

alter table public.student_profiles enable row level security;

drop policy if exists "Students read their shared paper" on public.student_profiles;
create policy "Students read their shared paper" on public.student_profiles
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Students create their shared paper" on public.student_profiles;
create policy "Students create their shared paper" on public.student_profiles
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Students update their shared paper" on public.student_profiles;
create policy "Students update their shared paper" on public.student_profiles
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Students delete their shared paper" on public.student_profiles;
create policy "Students delete their shared paper" on public.student_profiles
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.student_profiles from anon, authenticated;
grant select, insert, update, delete on public.student_profiles to authenticated;

-- Visitors can't read the table. This returns one paper, and only to someone who has its exact token.
create or replace function public.get_shared_profile(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select content from public.student_profiles where share_token = p_token;
$$;

revoke all on function public.get_shared_profile(text) from public;
grant execute on function public.get_shared_profile(text) to anon, authenticated;
