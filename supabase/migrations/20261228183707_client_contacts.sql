-- A permanent address book. Deleting a gallery never touches it.
create table if not exists public.client_contacts (
  id uuid primary key default gen_random_uuid(),
  name text, phone text, email text, note text,
  galleries jsonb not null default '[]'::jsonb,
  source text not null default 'gallery',
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.client_contacts enable row level security;
revoke all on public.client_contacts from anon, authenticated;
create index if not exists client_contacts_email on public.client_contacts (lower(email));
create index if not exists client_contacts_phone on public.client_contacts (right(regexp_replace(coalesce(phone,''),'\D','','g'),10));

create or replace function public.client_contact_add(p_name text,p_phone text,p_email text,p_slug text,p_gallery text,p_at timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare k text := right(regexp_replace(coalesce(p_phone,''),'\D','','g'),10); m text := nullif(lower(trim(p_email)),''); c public.client_contacts; g jsonb;
begin
  p_name := nullif(trim(p_name),''); p_phone := nullif(trim(p_phone),'');
  if m is null and p_phone is null then return; end if;
  if length(k) < 10 then k := null; end if;
  perform pg_advisory_xact_lock(hashtext('client_contacts'));
  select * into c from public.client_contacts x
   where (k is not null and right(regexp_replace(coalesce(x.phone,''),'\D','','g'),10) = k) or (m is not null and lower(x.email) = m)
   order by x.first_seen limit 1;
  g := case when p_slug is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('slug',p_slug,'name',coalesce(nullif(trim(p_gallery),''),p_slug),'at',p_at)) end;
  if c.id is null then
    insert into public.client_contacts(name,phone,email,galleries,first_seen,last_seen) values (p_name,p_phone,m,g,p_at,p_at);
  else
    update public.client_contacts set name = coalesce(name,p_name), phone = coalesce(phone,p_phone), email = coalesce(email,m),
      galleries = case when exists (select 1 from jsonb_array_elements(galleries) e where e->>'slug' = p_slug) then galleries else galleries || g end,
      first_seen = least(first_seen,p_at), last_seen = greatest(last_seen,p_at), updated_at = now() where id = c.id;
  end if;
end $$;
revoke all on function public.client_contact_add(text,text,text,text,text,timestamptz) from public, anon, authenticated;

create or replace function public.client_contact_from_email() returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    perform public.client_contact_add(new.visitor_name,new.phone,new.email,new.gallery_slug,new.gallery_name,case when tg_op='INSERT' then coalesce(new.created_at,now()) else now() end);
  exception when others then raise warning 'client contact not saved: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public.client_contact_from_email() from public, anon, authenticated;
drop trigger if exists client_contact_keep on public.gallery_emails;
create trigger client_contact_keep after insert or update on public.gallery_emails for each row execute function public.client_contact_from_email();

do $$ declare r record; begin
  for r in select * from public.gallery_emails order by created_at loop
    perform public.client_contact_add(r.visitor_name,r.phone,r.email,r.gallery_slug,r.gallery_name,r.created_at);
  end loop;
end $$;
