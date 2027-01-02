-- CSULends security hardening, part 5: private profile columns.
--
-- !! Run this only AFTER security_hardening_4.sql AND after the website version that uses
-- !! my_profile() is live. With an older website, every student would look unverified.
-- !! To undo: grant select on public.profiles to authenticated;
--
-- Logged-in students could read each other's last active time, admin status and chat
-- blocks. Now they can only read what the app shows. Your own full profile comes from
-- my_profile(), and admins use admin_users().
-- A new column in profiles stays private until you add it to the list below.
-- Safe to run more than once. Every row of the result should say "ok".

begin;

do $$
begin
  if to_regprocedure('public.my_profile()') is null then
    raise exception 'Run security_hardening_4.sql first.';
  end if;
end;
$$;

revoke select on public.profiles from authenticated;
grant select (id, full_name, program, bio, avatar_url, is_verified)
  on public.profiles to authenticated;

commit;

-- CHECK (read-only)
select column_name as profile_column,
  case
    when column_name in ('id', 'full_name', 'program', 'bio', 'avatar_url', 'is_verified')
      = has_column_privilege('authenticated', 'public.profiles', column_name, 'select')
    then 'ok' else 'PROBLEM' end as result
from information_schema.columns
where table_schema = 'public' and table_name = 'profiles'
order by 2 desc, 1;
