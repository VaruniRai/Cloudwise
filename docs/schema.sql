-- Run once in the Supabase SQL Editor. No public database access.
create table if not exists public.scenarios (
  id uuid primary key,
  name text not null check (length(name) between 1 and 80),
  workload jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists scenarios_created_at_idx on public.scenarios(created_at desc);
alter table public.scenarios enable row level security;
revoke all on public.scenarios from anon, authenticated;
grant select, insert on public.scenarios to service_role;
-- Only Vercel serverless functions use the service role key.
