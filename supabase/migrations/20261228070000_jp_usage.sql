-- The last usage check, kept so the studio does not ask every service again each time it opens.
create table if not exists public.jp_usage (id text primary key, data jsonb not null, at timestamptz not null default now());
alter table public.jp_usage enable row level security;
revoke all on public.jp_usage from anon, authenticated;
grant select, insert, update on public.jp_usage to service_role;

create or replace function public.jp_usage_local() returns jsonb
language sql stable security definer set search_path = '' as
$$ select jsonb_build_object('db', pg_catalog.pg_database_size(pg_catalog.current_database()), 'files', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects)) $$;
revoke all on function public.jp_usage_local() from public, anon, authenticated;
grant execute on function public.jp_usage_local() to service_role;
