-- Counts paper searches ("Anything on your mind?") per day, so the limits survive restarts and are the same on every server:
-- a few per account, a few per network for signed-out visitors only (a school shares one network, so signed-in students
-- never count against it), and a cap for the whole site
-- (OpenAlex's free $1 a day covers every call the site makes; the app sets the numbers). Only Scholarly's server (service role) can touch these tables.
-- The "who" column holds a scrambled code, never an account id or an IP address; rows are deleted after 2 days.
create table if not exists public.search_usage (
  who text not null,
  day date not null,
  used integer not null check (used >= 0),
  primary key (who, day)
);
create index if not exists search_usage_day_idx on public.search_usage (day);

create table if not exists public.search_usage_total (
  day date primary key,
  used integer not null check (used >= 0)
);

alter table public.search_usage enable row level security;
alter table public.search_usage_total enable row level security;
revoke all on public.search_usage, public.search_usage_total from anon, authenticated;
grant select, insert, update, delete on public.search_usage, public.search_usage_total to service_role;

-- Takes one search: 'ok', or which limit is used up ('user', 'ip', 'anonymous' = all signed-out visitors together, or 'everyone'). Days are UTC.
-- p_user is null when signed out: only then does the network limit apply and count. Signed-in students are limited
-- by their own account alone, whatever their network has used. Nothing is counted unless all the limits have room.
create or replace function public.take_search(p_user text, p_user_limit integer, p_ip text, p_ip_limit integer, p_anon_limit integer, p_total_limit integer)
returns text language plpgsql set search_path = '' as $$
declare
  today date := (now() at time zone 'utc')::date;
begin
  perform pg_advisory_xact_lock(hashtext('take_search')); -- one at a time, so two requests can't both take the last one
  delete from public.search_usage where day <= today - 2;
  delete from public.search_usage_total where day <= today - 2;
  if p_user is not null and coalesce((select used from public.search_usage where who = p_user and day = today), 0) >= p_user_limit then
    return 'user';
  end if;
  if p_user is null and coalesce((select used from public.search_usage where who = p_ip and day = today), 0) >= p_ip_limit then
    return 'ip';
  end if;
  -- all signed-out visitors together, so bots can't use up the searches signed-in students need
  if p_user is null and coalesce((select used from public.search_usage where who = 'anon:all' and day = today), 0) >= p_anon_limit then
    return 'anonymous';
  end if;
  if coalesce((select used from public.search_usage_total where day = today), 0) >= p_total_limit then
    return 'everyone';
  end if;
  if p_user is not null then
    insert into public.search_usage (who, day, used) values (p_user, today, 1)
      on conflict (who, day) do update set used = public.search_usage.used + 1;
  end if;
  if p_user is null then
    insert into public.search_usage (who, day, used) values (p_ip, today, 1)
      on conflict (who, day) do update set used = public.search_usage.used + 1;
    insert into public.search_usage (who, day, used) values ('anon:all', today, 1)
      on conflict (who, day) do update set used = public.search_usage.used + 1;
  end if;
  insert into public.search_usage_total (day, used) values (today, 1)
    on conflict (day) do update set used = public.search_usage_total.used + 1;
  return 'ok';
end $$;

-- Gives a search back, for a try that gave the student nothing.
create or replace function public.return_search(p_user text, p_ip text)
returns void language sql set search_path = '' as $$
  update public.search_usage set used = used - 1
    where (who = coalesce(p_user, p_ip) or (p_user is null and who = 'anon:all')) and day = (now() at time zone 'utc')::date and used > 0;
  update public.search_usage_total set used = used - 1
    where day = (now() at time zone 'utc')::date and used > 0;
$$;

revoke execute on function public.take_search(text, integer, text, integer, integer, integer) from public, anon, authenticated;
revoke execute on function public.return_search(text, text) from public, anon, authenticated;
grant execute on function public.take_search(text, integer, text, integer, integer, integer) to service_role;
grant execute on function public.return_search(text, text) to service_role;
