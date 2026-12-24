create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  pass_hash text not null,
  pass_salt text not null,
  pass_iter integer not null default 600000,
  status text not null default 'pending' check (status in ('pending','active','revoked')),
  perms text[] not null default '{}',
  must_change boolean not null default false,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  last_login timestamptz
);
create table if not exists public.team_sessions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.team_members(id) on delete cascade,
  token_hash text not null unique,
  device text,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists team_sessions_member_idx on public.team_sessions(member_id);
create table if not exists public.team_events (
  id bigserial primary key,
  at timestamptz not null default now(),
  member_id uuid references public.team_members(id) on delete set null,
  email text,
  kind text not null,
  device text,
  ok boolean not null default true
);
create index if not exists team_events_at_idx on public.team_events(at desc);
create table if not exists public.team_attempts (
  id bigserial primary key,
  key text not null,
  at timestamptz not null default now()
);
create index if not exists team_attempts_key_idx on public.team_attempts(key, at);
create table if not exists public.team_secrets (
  k text primary key,
  v text not null,
  updated_at timestamptz not null default now()
);
-- Only the server-side function (service role) can read or write these.
alter table public.team_members  enable row level security;
alter table public.team_sessions enable row level security;
alter table public.team_events   enable row level security;
alter table public.team_attempts enable row level security;
alter table public.team_secrets  enable row level security;
revoke all on public.team_members, public.team_sessions, public.team_events, public.team_attempts, public.team_secrets from anon, authenticated;
revoke all on sequence public.team_events_id_seq, public.team_attempts_id_seq from anon, authenticated;
