-- CSULends: no two active students may use the same name.
-- Names are compared ignoring capitals and extra spaces, so "Juan  Dela Cruz" = "juan dela cruz".
-- Safe to run more than once.
--
-- Enforced when a student CHANGES their name (profile edit). New sign-ups are checked by the
-- sign-up form through name_is_taken(); the database does not block them, so a Google sign-in
-- with a common name still works instead of failing with an error.
-- Existing duplicates are left alone; the "check" at the end lists them.

-- The comparable form of a name.
create or replace function public.name_key(p_name text)
returns text
language sql
immutable
as $$
  select lower(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'));
$$;

create index if not exists profiles_name_key_idx
  on public.profiles (public.name_key(full_name))
  where deleted_at is null;

-- Used by the sign-up and profile forms to warn before saving.
create or replace function public.name_is_taken(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.deleted_at is null
      and public.name_key(p.full_name) = public.name_key(p_name)
      and p.id is distinct from auth.uid()
  );
$$;

revoke all on function public.name_is_taken(text) from public;
grant execute on function public.name_is_taken(text) to anon, authenticated;

-- Refuses a name change to a name another active student already uses.
create or replace function public.guard_unique_name()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Only students' own edits; the app's server functions (e.g. delete_my_account) are exempt.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if public.name_key(new.full_name) = public.name_key(old.full_name) then
    return new;
  end if;
  if exists (
    select 1 from public.profiles p
    where p.id <> new.id
      and p.deleted_at is null
      and public.name_key(p.full_name) = public.name_key(new.full_name)
  ) then
    raise exception 'That name is already used by another student.'
      using errcode = '23505', hint = 'name_taken';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_unique_name_trigger on public.profiles;
create trigger guard_unique_name_trigger
  before update of full_name on public.profiles
  for each row execute function public.guard_unique_name();

-- CHECK (read-only): names already shared by more than one active student.
select p.full_name, p.id
from public.profiles p
where p.deleted_at is null
  and exists (
    select 1 from public.profiles q
    where q.id <> p.id
      and q.deleted_at is null
      and public.name_key(q.full_name) = public.name_key(p.full_name)
  )
order by public.name_key(p.full_name);
