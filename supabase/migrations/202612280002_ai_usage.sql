-- Counts AI answers per day, so the limits survive restarts: a few per student, and a cap for everyone together
-- so a few accounts can't spend the month's budget. Only Scholarly's server (service role) can touch this.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade, -- deleting the account removes its rows
  day date not null,
  used integer not null check (used >= 0),
  primary key (user_id, day)
);

-- Everyone together, with no account on it, so deleting an account doesn't give the day's answers back.
create table if not exists public.ai_usage_total (
  day date primary key,
  used integer not null check (used >= 0)
);

alter table public.ai_usage enable row level security;
alter table public.ai_usage_total enable row level security;
revoke all on public.ai_usage, public.ai_usage_total from anon, authenticated;
grant select, insert, update, delete on public.ai_usage, public.ai_usage_total to service_role;

-- Takes one answer: 'ok', or which limit is used up ('user' or 'everyone'). Days are UTC.
create or replace function public.take_ai_answer(p_user uuid, p_user_limit integer, p_total_limit integer)
returns text language plpgsql set search_path = '' as $$
declare
  today date := (now() at time zone 'utc')::date;
begin
  perform pg_advisory_xact_lock(hashtext('take_ai_answer')); -- one at a time, so two requests can't both take the last one
  delete from public.ai_usage where day <= today - 30; -- kept for 30 days
  delete from public.ai_usage_total where day <= today - 30;
  if coalesce((select used from public.ai_usage where user_id = p_user and day = today), 0) >= p_user_limit then
    return 'user';
  end if;
  if coalesce((select used from public.ai_usage_total where day = today), 0) >= p_total_limit then
    return 'everyone';
  end if;
  insert into public.ai_usage (user_id, day, used) values (p_user, today, 1)
    on conflict (user_id, day) do update set used = public.ai_usage.used + 1;
  insert into public.ai_usage_total (day, used) values (today, 1)
    on conflict (day) do update set used = public.ai_usage_total.used + 1;
  return 'ok';
end $$;

-- Gives an answer back to the student. The shared count is only given back when nothing was spent.
create or replace function public.return_ai_answer(p_user uuid, p_unspent boolean)
returns void language sql set search_path = '' as $$
  update public.ai_usage set used = used - 1
    where user_id = p_user and day = (now() at time zone 'utc')::date and used > 0;
  update public.ai_usage_total set used = used - 1
    where p_unspent and day = (now() at time zone 'utc')::date and used > 0;
$$;

revoke execute on function public.take_ai_answer(uuid, integer, integer) from public, anon, authenticated;
revoke execute on function public.return_ai_answer(uuid, boolean) from public, anon, authenticated;
grant execute on function public.take_ai_answer(uuid, integer, integer) to service_role;
grant execute on function public.return_ai_answer(uuid, boolean) to service_role;
