alter table public.jp_culling_shared_sessions
  add column if not exists last_sync_at timestamptz,
  add column if not exists last_sync_error text;
