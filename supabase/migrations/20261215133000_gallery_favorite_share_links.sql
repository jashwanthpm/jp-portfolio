create table if not exists public.gallery_favorite_shares (
  id uuid primary key default gen_random_uuid(),
  share_token text not null unique,
  gallery_slug text not null,
  gallery_name text not null default '',
  list_name text not null,
  visitor_name text not null default '',
  email text,
  items jsonb not null default '[]'::jsonb,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists gallery_favorite_shares_token_idx
  on public.gallery_favorite_shares (share_token)
  where revoked = false;

alter table public.gallery_favorite_shares enable row level security;
revoke all on public.gallery_favorite_shares from anon, authenticated;
grant all on public.gallery_favorite_shares to service_role;
