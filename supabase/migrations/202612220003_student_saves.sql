-- Account saving for a signed-in student's research interests and profile paper draft.
-- One row per student per kind: 'research' (areas, active area, note) and 'paper' (the profile draft and its pictures).
-- Owner-only: nobody else can read a row. Share links are separate (student_profiles) and unchanged.
create table if not exists public.student_saves (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('research', 'paper')),
  content jsonb not null check (octet_length(content::text) <= 3000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);

alter table public.student_saves enable row level security;

drop policy if exists "Students read their saves" on public.student_saves;
create policy "Students read their saves" on public.student_saves
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Students create their saves" on public.student_saves;
create policy "Students create their saves" on public.student_saves
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Students update their saves" on public.student_saves;
create policy "Students update their saves" on public.student_saves
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Students delete their saves" on public.student_saves;
create policy "Students delete their saves" on public.student_saves
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.student_saves from anon, authenticated;
grant select, insert, update, delete on public.student_saves to authenticated;
