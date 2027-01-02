-- Client PIN for client galleries, and the photos a client hides from guests.
-- Only the jp-client function reads or writes these tables.
create table if not exists public.gallery_client_pins (
  id uuid primary key,                       -- the gallery's own id (content.json: clients[].cpin), so renaming a gallery changes nothing
  pin_salt text not null,
  pin_hash text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.gallery_hidden (
  id uuid not null,
  file text not null,
  created_at timestamptz not null default now(),
  primary key (id, file)
);
create table if not exists public.gallery_pin_tries (
  key text primary key,
  n integer not null default 0,
  since timestamptz not null default now()
);
alter table public.gallery_client_pins enable row level security;
alter table public.gallery_hidden enable row level security;
alter table public.gallery_pin_tries enable row level security;
revoke all on public.gallery_client_pins, public.gallery_hidden, public.gallery_pin_tries from anon, authenticated;
