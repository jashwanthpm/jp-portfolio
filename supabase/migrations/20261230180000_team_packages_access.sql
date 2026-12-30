-- Packages is now its own section in Team access. Whoever had Quotations keeps the same level for Packages.
update public.team_members set perms = perms || case when 'quotes' = any(perms) then array['packages'] else array['packages:view'] end
where ('quotes' = any(perms) or 'quotes:view' = any(perms)) and not ('packages' = any(perms) or 'packages:view' = any(perms));
