-- Counts clicks on the "Find a researcher" buttons in the free guides: how many times, per guide, per button, per day.
-- No account, IP address, device or time of day is stored, only the totals. Only Scholarly's server (service role) can touch it.
-- Safe to run again.
create table if not exists public.guide_clicks (
  day date not null,
  guide text not null check (guide ~ '^[a-z0-9-]{1,60}$'),
  target text not null check (target ~ '^[a-z0-9-]{1,30}$'),
  clicks integer not null check (clicks >= 0),
  primary key (day, guide, target)
);

alter table public.guide_clicks enable row level security;
revoke all on public.guide_clicks from anon, authenticated;
grant select, insert, update on public.guide_clicks to service_role;

-- Adds one click to today's total (UTC days)
create or replace function public.count_guide_click(p_guide text, p_target text)
returns void language sql set search_path = '' as $$
  insert into public.guide_clicks (day, guide, target, clicks)
  values ((now() at time zone 'utc')::date, p_guide, p_target, 1)
  on conflict (day, guide, target) do update set clicks = public.guide_clicks.clicks + 1;
$$;

revoke execute on function public.count_guide_click(text, text) from public, anon, authenticated;
grant execute on function public.count_guide_click(text, text) to service_role;
