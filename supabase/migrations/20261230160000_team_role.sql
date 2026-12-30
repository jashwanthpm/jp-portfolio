-- What each team member does (Photographer, Editor…). Only a label: what they can open is still in perms.
alter table public.team_members add column if not exists role text not null default '';
