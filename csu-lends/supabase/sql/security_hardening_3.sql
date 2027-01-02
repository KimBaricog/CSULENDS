-- CSULends security hardening, part 3 (fixes from the January 2027 security check).
-- Run AFTER security_hardening_2.sql and pickup_confirm.sql. Safe to run more than once.
-- It changes access rules only: no student data is changed or deleted.
-- The last statement is a read-only check: every row should say "ok".

begin;

-- ---------------------------------------------------------------------------
-- 1. Students could call loan_parties() with any loan number and see who borrowed
--    what from whom. Only the database's own functions need it. The check-ins rule
--    now uses is_loan_party(), which only answers "is this loan mine?".
-- ---------------------------------------------------------------------------
drop policy if exists "Loan parties and admins read check-ins" on public.loan_checkins;
create policy "Loan parties and admins read check-ins"
  on public.loan_checkins for select
  to authenticated
  using (public.is_loan_party(request_id::text) or public.is_admin_user());

revoke all on function public.loan_parties(bigint) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Logged-out visitors could list every student. Now they only see students who
--    have an item on the public Browse page. Logged-in students are not affected.
-- ---------------------------------------------------------------------------
create or replace function public.has_live_item(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.items
    where owner_id = p_user and status = 'approved' and deleted_at is null
  );
$$;

revoke all on function public.has_live_item(uuid) from public;
grant execute on function public.has_live_item(uuid) to anon, authenticated;

-- Logged-in students keep their own rule; made again here in case it was removed.
drop policy if exists "profiles readable by signed-in users" on public.profiles;
create policy "profiles readable by signed-in users"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Public can view profiles" on public.profiles;
drop policy if exists "visitors view lenders" on public.profiles;
create policy "visitors view lenders"
  on public.profiles for select
  to anon
  using (public.has_live_item(id));

-- ---------------------------------------------------------------------------
-- 3. "Only verified students" must be RESTRICTIVE: required on top of the other rule.
--    A normal (permissive) rule is only an alternative, so it would stop nobody.
-- ---------------------------------------------------------------------------
drop policy if exists "Only verified students can borrow" on public.borrow_requests;
create policy "Only verified students can borrow"
  on public.borrow_requests as restrictive for insert
  to authenticated
  with check (public.is_verified_user());

drop policy if exists "Only verified students can lend" on public.items;
create policy "Only verified students can lend"
  on public.items as restrictive for insert
  to authenticated
  with check (public.is_verified_user());

-- ---------------------------------------------------------------------------
-- 4. Visitors already get no rows from these tables. Remove the permission too, so a
--    future policy mistake can't open them.
-- ---------------------------------------------------------------------------
revoke select on public.borrow_requests, public.loan_checkins, public.loan_reports,
  public.push_subscriptions from anon;

commit;

-- ---------------------------------------------------------------------------
-- CHECK (read-only)
-- ---------------------------------------------------------------------------
select 'students cannot look up other loans' as rule,
  case when has_function_privilege('authenticated', 'public.loan_parties(bigint)', 'execute')
    then 'PROBLEM' else 'ok' end as result
union all
select 'visitors only see lenders',
  case when exists (
    select 1 from pg_policies where schemaname = 'public' and tablename = 'profiles'
      and roles && array['anon', 'public']::name[] and cmd in ('SELECT', 'ALL')
      and policyname <> 'visitors view lenders')
    then 'PROBLEM' else 'ok' end
union all
select 'only verified students: ' || tablename,
  case when permissive = 'RESTRICTIVE' then 'ok' else 'PROBLEM' end
from pg_policies
where schemaname = 'public'
  and policyname in ('Only verified students can borrow', 'Only verified students can lend')
union all
select 'admins only: ' || p.proname,
  case when pg_get_functiondef(p.oid) ilike '%is_admin%' then 'ok' else 'PROBLEM: no admin check found' end
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and (p.proname like 'admin\_%' or p.proname in (
    'review_verification', 'review_message_report', 'clear_verification_files', 'resolve_loan_report'))
order by 2 desc, 1;
