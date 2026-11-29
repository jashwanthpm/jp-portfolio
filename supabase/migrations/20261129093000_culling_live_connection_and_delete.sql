alter table public.jp_culling_shared_sessions
  add column if not exists last_seen_at timestamptz;

create index if not exists jp_culling_shared_sessions_last_seen_idx
  on public.jp_culling_shared_sessions (last_seen_at);
