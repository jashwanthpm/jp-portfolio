-- The equipment list behind the private link. This repository is public, so neither the list nor the key is ever written here.
create table if not exists public.jp_kit (
  id text primary key check (id = 'kit'),
  key text not null check (key ~ '^[A-Za-z0-9]{22}$'),
  shared boolean not null default true,
  data jsonb not null default '{"items":[]}'::jsonb,
  rev bigint not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.jp_kit enable row level security;
revoke all on public.jp_kit from anon, authenticated;

-- Visitors: the whole list for the exact key, nothing for anything else.
create or replace function public.jp_kit_view(p_key text) returns jsonb
language sql stable security definer set search_path = '' as
$$ select data from public.jp_kit where id = 'kit' and shared and key = p_key $$;
revoke all on function public.jp_kit_view(text) from public;
grant execute on function public.jp_kit_view(text) to anon, authenticated, service_role;
