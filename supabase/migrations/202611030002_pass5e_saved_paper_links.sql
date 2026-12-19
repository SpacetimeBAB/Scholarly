-- Run in the Supabase Dashboard SQL Editor. Do not apply automatically.
begin;
alter table public.saved_papers add column if not exists links jsonb not null default '{}'::jsonb;
commit;
