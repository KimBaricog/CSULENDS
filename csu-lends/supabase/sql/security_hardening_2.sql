-- CSULends security hardening, part 2 (fixes from the security audit).
-- Run AFTER security_hardening.sql. Safe to run more than once.
-- The last statement is a read-only check: its result is shown at the end.

-- ---------------------------------------------------------------------------
-- 1. Owners delete items only through delete_my_item(), which refuses while a
--    loan is active and keeps the loan history. Only admins may hard-delete.
-- ---------------------------------------------------------------------------
drop policy if exists "owner or admin deletes item" on public.items;
drop policy if exists "admins delete items" on public.items;
create policy "admins delete items"
  on public.items for delete
  to authenticated
  using (public.is_admin_user());

-- ---------------------------------------------------------------------------
-- 2. Avatars: pictures only, at most 2 MB (the drawn avatar is a small PNG).
-- ---------------------------------------------------------------------------
update storage.buckets
set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'],
    file_size_limit = 2097152
where id = 'avatars';

-- ---------------------------------------------------------------------------
-- 3. A student can never create a profile that is already admin or verified.
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.id is distinct from auth.uid() then
      raise exception 'You can only create your own profile.' using errcode = '42501';
    end if;
    new.is_admin := false;
    new.is_verified := false;
    new.verified_at := null;
    new.chat_blocked_until := null;
    new.deleted_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists zz_guard_profile_insert on public.profiles;
create trigger zz_guard_profile_insert
  before insert on public.profiles
  for each row execute function public.guard_profile_insert();

-- ---------------------------------------------------------------------------
-- 4. Remove permissions nobody uses, so a future policy mistake can't open them.
--    - Nobody empties tables with TRUNCATE from the app.
--    - Logged-out visitors never write anything (sign-up uses a server trigger).
--    - Check-ins and loan reports change only through loan_checkin() and
--      report_loan_problem(), so students only need to read them.
-- ---------------------------------------------------------------------------
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
revoke insert, update, delete on all tables in schema public from anon;
revoke insert, update, delete on public.loan_checkins from authenticated;
revoke insert, update, delete on public.loan_reports from authenticated;

-- ---------------------------------------------------------------------------
-- 5. Logged-out visitors: approved items that have not been deleted.
--    (Logged-in students keep seeing deleted items in their own loan history.)
-- ---------------------------------------------------------------------------
drop policy if exists "Anyone can view approved items" on public.items;
drop policy if exists "Public can view approved items" on public.items;
drop policy if exists "visitors view live approved items" on public.items;
create policy "visitors view live approved items"
  on public.items for select
  to anon
  using (status = 'approved' and deleted_at is null);

-- ---------------------------------------------------------------------------
-- CHECK (read-only): admin-only functions that students are allowed to call.
-- Each should mention is_admin in its code. Any row saying "NO CHECK FOUND"
-- needs a look. Copy this result back if anything is flagged.
-- ---------------------------------------------------------------------------
select
  p.proname as function_name,
  case
    when pg_get_functiondef(p.oid) ilike '%is_admin%' then 'ok: checks for admin'
    else 'NO CHECK FOUND'
  end as admin_check
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (p.proname like 'admin\_%' or p.proname in (
    'review_verification', 'review_message_report', 'clear_verification_files',
    'resolve_loan_report'))
  and has_function_privilege('authenticated', p.oid, 'execute')
order by 2 desc, 1;
