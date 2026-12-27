-- Makes sure a pickup never stays unconfirmed.
-- Run this once in the Supabase SQL editor, AFTER safe_handover.sql. It is safe to run again.
-- (If you ever run safe_handover.sql again, run this one again after it.)
--
-- After the lender taps "I handed it over":
-- - the borrower is asked "Did you get it?" and told when it confirms by itself;
-- - the lender can send a reminder, once every 3 hours;
-- - with no answer, it is confirmed automatically after 24 hours, or at 6 PM on the return
--   date if that is sooner (but never less than 2 hours after the handover);
-- - if the borrower reports a problem first, that stops and an admin looks at it.

alter table public.loan_checkins
  add column if not exists auto_confirm_at timestamptz,          -- when it confirms by itself
  add column if not exists received_auto boolean not null default false, -- the borrower did not tap it
  add column if not exists pickup_problem_at timestamptz,        -- the borrower said "there's a problem"
  add column if not exists reminded_at timestamptz;              -- last reminder from the lender

-- New report reason: "I did not get the item".
alter table public.loan_reports drop constraint if exists loan_reports_reason_check;
alter table public.loan_reports add constraint loan_reports_reason_check check (reason in
  ('condition_mismatch', 'damaged', 'not_returned', 'no_show', 'return_not_confirmed', 'not_received', 'other'));

create or replace function public.pickup_deadline(p_request bigint)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select greatest(
    now() + interval '2 hours',
    least(now() + interval '24 hours',
          (r.end_date::date + time '18:00') at time zone 'Asia/Manila')
  )
  from public.borrow_requests r where r.id = p_request;
$$;

create or replace function public.manila_time(p_time timestamptz)
returns text
language sql
stable
set search_path = public
as $$
  select to_char(p_time at time zone 'Asia/Manila', 'Mon FMDD, FMHH12:MI AM');
$$;

-- When the borrower reported a problem that no admin has closed yet, or null.
create or replace function public.open_pickup_problem(p_request bigint)
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select min(lr.created_at)
  from public.loan_reports lr
  join public.borrow_requests r on r.id = lr.request_id
  where lr.request_id = p_request and lr.reporter_id = r.borrower_id and lr.status = 'open';
$$;

revoke all on function public.open_pickup_problem(bigint) from public, anon, authenticated;
revoke all on function public.pickup_deadline(bigint) from public, anon, authenticated;
revoke all on function public.manila_time(timestamptz) from public, anon, authenticated;

-- The same steps as in safe_handover.sql; only the handover step sets the time limit.
create or replace function public.loan_checkin(p_request bigint, p_step text)
returns public.loan_checkins
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parties record;
  v_row public.loan_checkins;
  v_has_agreement boolean;
begin
  select * into v_parties from public.loan_parties(p_request);
  if not found or not coalesce(auth.uid() in (v_parties.borrower_id, v_parties.lender_id), false) then
    raise exception 'This loan is not yours.';
  end if;
  if v_parties.status <> 'accepted' then
    raise exception 'This loan is not active.';
  end if;

  select exists (
    select 1 from public.agreements
    where request_id = p_request and status = 'accepted'
  ) into v_has_agreement;

  insert into public.loan_checkins (request_id) values (p_request)
  on conflict (request_id) do nothing;
  select * into v_row from public.loan_checkins where request_id = p_request for update;

  if p_step = 'handed_over' then
    if auth.uid() <> v_parties.lender_id then
      raise exception 'Only the lender can confirm the handover.';
    end if;
    if not v_has_agreement then
      raise exception 'The borrower has to accept the agreement before the handover.';
    end if;
    update public.loan_checkins set handed_over_at = coalesce(handed_over_at, now()),
           auto_confirm_at = coalesce(auto_confirm_at, public.pickup_deadline(p_request)),
           pickup_problem_at = coalesce(pickup_problem_at, public.open_pickup_problem(p_request)),
           updated_at = now()
     where request_id = p_request returning * into v_row;
    perform public.notify_safe(v_parties.borrower_id, 'pickup', 'Item handed over',
      'Did you get ' || v_parties.item_name || '? Check it and confirm. '
      || case when v_row.pickup_problem_at is null
              then 'It confirms by itself ' || public.manila_time(v_row.auto_confirm_at) || '.'
              else 'An admin is still looking at your report.' end, p_request);

  elsif p_step = 'received' then
    if auth.uid() <> v_parties.borrower_id then
      raise exception 'Only the borrower can confirm they received the item.';
    end if;
    if not v_has_agreement then
      raise exception 'Accept the agreement before picking up the item.';
    end if;
    update public.loan_checkins set received_at = coalesce(received_at, now()), updated_at = now()
     where request_id = p_request returning * into v_row;
    perform public.notify_safe(v_parties.lender_id, 'pickup', 'Pickup confirmed',
      'The borrower checked ' || v_parties.item_name || ' and confirmed it matches the agreement.', p_request);

  elsif p_step = 'returned' then
    if auth.uid() <> v_parties.borrower_id then
      raise exception 'Only the borrower can say they returned the item.';
    end if;
    if v_row.received_at is null then
      raise exception 'Confirm the pickup first.';
    end if;
    update public.loan_checkins set returned_claimed_at = coalesce(returned_claimed_at, now()), updated_at = now()
     where request_id = p_request returning * into v_row;
    perform public.notify_safe(v_parties.lender_id, 'return', 'Item returned',
      'The borrower says they returned ' || v_parties.item_name || '. Check it and confirm the return.', p_request);

  elsif p_step in ('return_ok', 'return_problem') then
    if auth.uid() <> v_parties.lender_id then
      raise exception 'Only the lender can check the returned item.';
    end if;
    update public.loan_checkins
       set return_checked_at = now(),
           return_condition_ok = (p_step = 'return_ok'),
           updated_at = now()
     where request_id = p_request returning * into v_row;

  else
    raise exception 'Unknown step.';
  end if;

  return v_row;
end;
$$;

revoke all on function public.loan_checkin(bigint, text) from public, anon;
grant execute on function public.loan_checkin(bigint, text) to authenticated;

-- The lender's "Remind" button.
create or replace function public.remind_pickup(p_request bigint)
returns public.loan_checkins
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parties record;
  v_row public.loan_checkins;
begin
  select * into v_parties from public.loan_parties(p_request);
  if not found or v_parties.lender_id is distinct from auth.uid() then
    raise exception 'Only the lender can send a reminder.';
  end if;
  select * into v_row from public.loan_checkins where request_id = p_request for update;
  if v_parties.status <> 'accepted' or v_row.handed_over_at is null
     or v_row.received_at is not null or v_row.pickup_problem_at is not null then
    raise exception 'There is nothing to remind them about.';
  end if;
  if v_row.reminded_at > now() - interval '3 hours' then
    raise exception 'You already sent a reminder. Try again in a few hours.';
  end if;

  update public.loan_checkins set reminded_at = now(), updated_at = now()
   where request_id = p_request returning * into v_row;
  perform public.notify_safe(v_parties.borrower_id, 'pickup', 'Did you get the item?',
    'Please confirm you received ' || v_parties.item_name || '. It confirms by itself '
    || public.manila_time(v_row.auto_confirm_at) || '.', p_request);
  return v_row;
end;
$$;

revoke all on function public.remind_pickup(bigint) from public, anon;
grant execute on function public.remind_pickup(bigint) to authenticated;

-- A report from the borrower before the pickup is confirmed stops the automatic confirmation.
create or replace function public.pause_pickup_on_report()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.loan_checkins c
     set pickup_problem_at = now(), updated_at = now()
    from public.loan_parties(new.request_id) p
   where c.request_id = new.request_id
     and p.borrower_id = new.reporter_id
     and c.handed_over_at is not null
     and c.received_at is null;
  return new;
end;
$$;

revoke all on function public.pause_pickup_on_report() from public, anon, authenticated;

drop trigger if exists pause_pickup_on_report on public.loan_reports;
create trigger pause_pickup_on_report
  after insert on public.loan_reports
  for each row execute function public.pause_pickup_on_report();

-- Confirms every pickup whose time is up and tells both students. It can only do what is
-- already due, so it is safe for any signed-in student's app to start it.
create or replace function public.confirm_due_pickups()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row record;
  v_parties record;
  v_count integer := 0;
begin
  for v_row in
    select c.request_id
    from public.loan_checkins c
    join public.borrow_requests r on r.id = c.request_id
    where r.status = 'accepted'
      and c.handed_over_at is not null
      and c.received_at is null
      and c.pickup_problem_at is null
      and c.auto_confirm_at <= now()
    for update of c skip locked
  loop
    update public.loan_checkins
       set received_at = now(), received_auto = true, updated_at = now()
     where request_id = v_row.request_id;

    select * into v_parties from public.loan_parties(v_row.request_id);
    perform public.notify_safe(v_parties.borrower_id, 'pickup', 'Pickup confirmed automatically',
      'You did not answer, so ' || v_parties.item_name || ' counts as received. If that is wrong, report a problem.',
      v_row.request_id);
    perform public.notify_safe(v_parties.lender_id, 'pickup', 'Pickup confirmed automatically',
      'The borrower did not answer, so ' || v_parties.item_name || ' counts as received.', v_row.request_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.confirm_due_pickups() from public, anon;
grant execute on function public.confirm_due_pickups() to authenticated;

-- Loans already waiting: a problem reported earlier still counts.
update public.loan_checkins
   set pickup_problem_at = public.open_pickup_problem(request_id)
 where handed_over_at is not null and received_at is null and pickup_problem_at is null;

-- The others get a full 24 hours from now, and the borrower is told.
do $$
declare
  v_row record;
begin
  for v_row in
    select c.request_id, p.borrower_id, p.item_name
    from public.loan_checkins c, public.loan_parties(c.request_id) p
    where p.status = 'accepted' and c.handed_over_at is not null
      and c.received_at is null and c.auto_confirm_at is null and c.pickup_problem_at is null
  loop
    update public.loan_checkins set auto_confirm_at = now() + interval '24 hours'
     where request_id = v_row.request_id;
    perform public.notify_safe(v_row.borrower_id, 'pickup', 'Did you get the item?',
      'Please confirm you received ' || v_row.item_name || '. It confirms by itself in 24 hours.', v_row.request_id);
  end loop;
end;
$$;

-- The app starts the check whenever a student opens it. If the pg_cron extension is on
-- (Database > Extensions), the database also checks by itself every 15 minutes.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('csulends-confirm-pickups', '*/15 * * * *', 'select public.confirm_due_pickups()');
  end if;
exception when others then
  raise notice 'Could not schedule the pickup check: %', sqlerrm;
end;
$$;
