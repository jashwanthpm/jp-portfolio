-- The studio admin can look up a member's password. It is stored encrypted by the "team" function,
-- and only when the member was told so on the sign-in page (or the admin set it).
alter table public.team_members add column if not exists pass_box text;
