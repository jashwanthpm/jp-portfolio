drop index if exists public.jp_culling_shared_photos_session_photo_key_uq;
create unique index if not exists jp_culling_shared_photos_session_photo_key_uq on public.jp_culling_shared_photos (session_id, photo_key);
