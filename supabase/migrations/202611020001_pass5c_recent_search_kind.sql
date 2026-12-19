-- Run this file in the Supabase Dashboard SQL Editor for the project.
begin;

delete from public.recent_searches as rs
using public.recent_searches as dup
where rs.id < dup.id
  and rs.user_id = dup.user_id
  and rs.query = dup.query;

alter table public.recent_searches
  add column if not exists kind text not null default 'paper';

alter table public.recent_searches
  drop constraint if exists recent_searches_kind_check;

alter table public.recent_searches
  add constraint recent_searches_kind_check
  check (kind in ('paper', 'topic', 'researcher'));

alter table public.recent_searches
  drop constraint if exists recent_searches_user_kind_query_key;

alter table public.recent_searches
  add constraint recent_searches_user_kind_query_key unique (user_id, kind, query);

commit;
