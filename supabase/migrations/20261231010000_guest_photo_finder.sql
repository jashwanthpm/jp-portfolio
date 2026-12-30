-- Guest photo finder: number codes of faces in a gallery, so a guest can find their own photos.
-- Only the jp-faces edge function can read or write these.
create extension if not exists vector with schema extensions;

create table public.jp_face_sets (
  slug text primary key,
  key text not null unique,
  is_on boolean not null default false,
  can_download boolean not null default true,
  skip_folders text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.jp_face_photos (
  slug text not null references public.jp_face_sets(slug) on delete cascade,
  photo text not null,
  faces int not null default 0,
  primary key (slug, photo)
);
create table public.jp_faces (
  id bigint generated always as identity primary key,
  slug text not null,
  photo text not null,
  v extensions.halfvec(128) not null,
  foreign key (slug, photo) references public.jp_face_photos(slug, photo) on delete cascade
);
create index jp_faces_photo on public.jp_faces (slug, photo);

alter table public.jp_face_sets enable row level security;
alter table public.jp_face_photos enable row level security;
alter table public.jp_faces enable row level security;
revoke all on public.jp_face_sets, public.jp_face_photos, public.jp_faces from anon, authenticated;

create function public.jp_face_find(p_slug text, p_v text, p_min real)
returns table (photo text, score real) language sql stable set search_path = '' as $$
  select f.photo, max(-(f.v operator(extensions.<#>) p_v::extensions.halfvec))::real as score
  from public.jp_faces f where f.slug = p_slug
  group by f.photo
  having max(-(f.v operator(extensions.<#>) p_v::extensions.halfvec)) >= p_min
  order by score desc limit 1000
$$;
revoke all on function public.jp_face_find(text, text, real) from public, anon, authenticated;
grant execute on function public.jp_face_find(text, text, real) to service_role;
