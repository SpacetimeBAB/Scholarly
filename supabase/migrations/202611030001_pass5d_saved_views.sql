-- Run this file once in the Supabase Dashboard SQL Editor for the project.
-- It is intentionally not applied by this repository.
begin;

-- UPDATE needs a SELECT policy; the existing policies already use (select auth.uid()).
drop policy if exists "Users can update their recent searches" on public.recent_searches;
create policy "Users can update their recent searches"
  on public.recent_searches for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can read their user interests" on public.user_interests;

create index if not exists saved_researchers_user_saved_idx
  on public.saved_researchers (user_id, saved_at desc);
create index if not exists saved_papers_user_created_idx
  on public.saved_papers (user_id, created_at desc);
create index if not exists recent_searches_user_kind_created_idx
  on public.recent_searches (user_id, kind, created_at desc);

create or replace function public.trim_recent_searches()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  delete from public.recent_searches
  where user_id = new.user_id
    and id not in (
      select id
      from public.recent_searches
      where user_id = new.user_id
      order by created_at desc, id desc
      limit 10
    );
  return new;
end;
$$;

drop trigger if exists recent_searches_trim_trigger on public.recent_searches;
create trigger recent_searches_trim_trigger
  after insert or update of created_at on public.recent_searches
  for each row execute function public.trim_recent_searches();

create or replace function public.enforce_saved_item_cap()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  item_count integer;
  item_table text := tg_table_name;
  already_saved boolean;
begin
  if item_table = 'saved_papers' then
    select exists (
      select 1 from public.saved_papers
      where user_id = new.user_id and openalex_id = new.openalex_id
    ), count(*)::integer
    into already_saved, item_count
    from public.saved_papers where user_id = new.user_id;
  else
    select exists (
      select 1 from public.saved_researchers
      where user_id = new.user_id and researcher_id = new.researcher_id
    ), count(*)::integer
    into already_saved, item_count
    from public.saved_researchers where user_id = new.user_id;
  end if;

  if not already_saved and item_count >= 200 then
    raise exception using
      errcode = 'P0001',
      message = 'You can save up to 200 items. Remove one before saving another.';
  end if;
  return new;
end;
$$;

drop trigger if exists saved_papers_cap_trigger on public.saved_papers;
create trigger saved_papers_cap_trigger
  before insert on public.saved_papers
  for each row execute function public.enforce_saved_item_cap();

drop trigger if exists saved_researchers_cap_trigger on public.saved_researchers;
create trigger saved_researchers_cap_trigger
  before insert on public.saved_researchers
  for each row execute function public.enforce_saved_item_cap();

commit;

-- Owner verification (run after the migration, replacing the test user id):
-- 1. Insert 12 recent searches for one user: select count(*) ... where user_id = '...'; -- 10
-- 2. Upsert the same recent search: count for that query remains 1.
-- 3. Insert a new 201st paper/researcher: expect the cap error above.
-- 4. Upsert/re-save an item already owned at 200: it remains allowed.
