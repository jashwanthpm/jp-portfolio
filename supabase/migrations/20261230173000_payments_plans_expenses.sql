-- Payments & earnings: the agreed payment dates of each booking, and what the studio spends.
create table if not exists public.jp_pay_plans (
  quote_id text primary key,
  stages jsonb not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.jp_expenses (
  id uuid primary key default gen_random_uuid(),
  spent_on date not null,
  what text not null,
  kind text not null default 'other',
  amount numeric(12,2) not null check (amount > 0),
  quote_id text,          -- the booking it belongs to; empty = studio
  client_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists jp_expenses_spent_on on public.jp_expenses (spent_on desc);
-- only the jp-money function reads or writes these
alter table public.jp_pay_plans enable row level security;
alter table public.jp_expenses enable row level security;
revoke all on public.jp_pay_plans, public.jp_expenses from anon, authenticated;
