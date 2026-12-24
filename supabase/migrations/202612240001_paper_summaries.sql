-- Shared AI summaries of papers, one row per paper, so each paper is only summarized once.
-- Only the server (service role) reads or writes it: there are no policies, so browsers have no access.
create table if not exists public.paper_summaries (
  paper_id text primary key check (paper_id ~ '^W[0-9]{1,15}$'),
  summary text not null check (char_length(summary) between 1 and 20000),
  source text not null check (source in ('full', 'abstract')),
  model text not null,
  created_at timestamptz not null default now()
);

alter table public.paper_summaries enable row level security;

revoke all on public.paper_summaries from anon, authenticated;
grant select, insert, update on public.paper_summaries to service_role;
