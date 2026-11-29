alter table public.jp_culling_shared_sessions add column if not exists sync_key_hash text;
alter table public.jp_culling_shared_photos add column if not exists photo_key text;
alter table public.jp_culling_shared_photos add column if not exists source_path text;
alter table public.jp_culling_shared_photos add column if not exists local_identifier text;
alter table public.jp_culling_shared_photos add column if not exists lightroom_edit_time numeric;
create unique index if not exists jp_culling_shared_photos_session_photo_key_uq on public.jp_culling_shared_photos (session_id, photo_key);
create index if not exists jp_culling_shared_sessions_sync_key_idx on public.jp_culling_shared_sessions (id) where sync_key_hash is not null;
