-- The newest published website content. Visitors read it for the short time GitHub Pages needs to rebuild.
create table if not exists public.jp_live (
  id text primary key,
  rev bigint not null default 0,
  data json,
  synced boolean not null default true,   -- true once GitHub holds this version too
  git_sha text,                            -- blob sha of content.json in GitHub at that moment
  updated_at timestamptz not null default now()
);
alter table public.jp_live enable row level security;
revoke all on public.jp_live from anon, authenticated;

create or replace function public.jp_live_head() returns bigint
language sql stable security definer set search_path = '' as
$$ select rev from public.jp_live where id = 'content' $$;

create or replace function public.jp_live_content() returns json
language sql stable security definer set search_path = '' as
$$ select data from public.jp_live where id = 'content' $$;

revoke all on function public.jp_live_head(), public.jp_live_content() from public;
grant execute on function public.jp_live_head(), public.jp_live_content() to anon, authenticated, service_role;
