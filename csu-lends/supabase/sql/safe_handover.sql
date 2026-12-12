-- Safe handover: condition review, pickup and return check-ins, loan problem reports.
-- Run this once in the Supabase SQL editor. It is safe to run again.
--
-- The loan steps become:
--   1. Lender sends an agreement. Condition notes are required; photos are optional.
--   2. Borrower reviews the condition and confirms it  -> only then can they accept.
--   3. Pickup: lender confirms the handover, borrower inspects the item in person
--      and confirms it matches (or reports a problem).
--   4. Return: borrower says "I returned it", lender checks the condition and
--      confirms (or reports a problem). Marking the request "returned" works as before.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Who is who in a loan.
create or replace function public.loan_parties(p_request bigint)
returns table (borrower_id uuid, lender_id uuid, item_name text, status text)
language sql
stable
security definer
set search_path = public
as $$
  select r.borrower_id, i.owner_id, i.name::text, r.status::text
  from public.borrow_requests r
  join public.items i on i.id = r.item_id
  where r.id = p_request;
$$;

revoke all on function public.loan_parties(bigint) from public, anon;

create or replace function public.is_admin_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Notifications never block a loan step: if one cannot be saved, the step still happens.
create or replace function public.notify_safe(
  p_user uuid, p_kind text, p_title text, p_body text, p_request bigint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.notifications (user_id, kind, title, body, link, request_id)
  values (p_user, p_kind, p_title, p_body, '/requests', p_request);
exception when others then
  null;
end;
$$;

revoke all on function public.notify_safe(uuid, text, text, text, bigint) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1 + 2. Agreement: condition photos and the borrower's condition review
-- ---------------------------------------------------------------------------

alter table public.agreements
  add column if not exists condition_photos text[] not null default '{}',
  add column if not exists condition_reviewed_at timestamptz;

create or replace function public.agreements_condition_rules()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if coalesce(length(trim(new.condition_notes)), 0) < 5 then
      raise exception 'Describe the condition of the item, so the borrower knows what to expect.';
    end if;
    new.condition_reviewed_at := null;
    return new;
  end if;

  -- The borrower must review the condition before accepting.
  if old.status = 'proposed' and new.status = 'accepted'
     and new.condition_reviewed_at is null then
    raise exception 'Review the item''s condition first, then accept the agreement.';
  end if;

  -- Once answered, the condition record cannot change.
  if old.status <> 'proposed' and (
       new.condition_photos is distinct from old.condition_photos
    or new.condition_notes is distinct from old.condition_notes
    or new.condition_reviewed_at is distinct from old.condition_reviewed_at
  ) then
    raise exception 'This agreement is final and cannot be changed.';
  end if;

  return new;
end;
$$;

drop trigger if exists agreements_condition_rules on public.agreements;
create trigger agreements_condition_rules
  before insert or update on public.agreements
  for each row execute function public.agreements_condition_rules();

-- Lender attaches condition photos to an agreement that is still waiting.
create or replace function public.set_agreement_photos(p_agreement text, p_paths text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agreement public.agreements%rowtype;
  v_parties record;
  v_path text;
begin
  select * into v_agreement from public.agreements where id::text = p_agreement for update;
  if not found then
    raise exception 'This agreement no longer exists.';
  end if;

  select * into v_parties from public.loan_parties(v_agreement.request_id);
  if v_parties.lender_id is distinct from auth.uid() then
    raise exception 'Only the lender can add condition photos.';
  end if;
  if v_agreement.status <> 'proposed' then
    raise exception 'This agreement was already answered.';
  end if;
  if coalesce(cardinality(p_paths), 0) > 4 then
    raise exception 'Add at most 4 photos.';
  end if;
  foreach v_path in array coalesce(p_paths, '{}') loop
    if v_path not like v_agreement.request_id::text || '/%' then
      raise exception 'A photo is not part of this loan.';
    end if;
  end loop;

  -- New photos mean the borrower has to look again.
  update public.agreements
     set condition_photos = coalesce(p_paths, '{}'),
         condition_reviewed_at = null
   where id = v_agreement.id;
end;
$$;

revoke all on function public.set_agreement_photos(text, text[]) from public, anon;
grant execute on function public.set_agreement_photos(text, text[]) to authenticated;

-- Borrower confirms they reviewed the condition notes and photos.
create or replace function public.review_agreement_condition(p_agreement text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_agreement public.agreements%rowtype;
  v_parties record;
  v_now timestamptz := now();
begin
  select * into v_agreement from public.agreements where id::text = p_agreement for update;
  if not found then
    raise exception 'This agreement no longer exists.';
  end if;

  select * into v_parties from public.loan_parties(v_agreement.request_id);
  if v_parties.borrower_id is distinct from auth.uid() then
    raise exception 'Only the borrower can confirm the condition review.';
  end if;
  if v_agreement.status <> 'proposed' then
    raise exception 'This agreement was already answered.';
  end if;

  update public.agreements set condition_reviewed_at = v_now where id = v_agreement.id;

  perform public.notify_safe(
    v_parties.lender_id, 'agreement_condition',
    'Condition reviewed',
    'The borrower reviewed the condition of ' || v_parties.item_name || '.',
    v_agreement.request_id
  );
  return v_now;
end;
$$;

revoke all on function public.review_agreement_condition(text) from public, anon;
grant execute on function public.review_agreement_condition(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3 + 4. Pickup and return check-ins
-- ---------------------------------------------------------------------------

create table if not exists public.loan_checkins (
  request_id bigint primary key references public.borrow_requests (id) on delete cascade,
  handed_over_at timestamptz,       -- lender: "I handed it over"
  received_at timestamptz,          -- borrower: "I checked it in person and it matches"
  returned_claimed_at timestamptz,  -- borrower: "I returned it"
  return_checked_at timestamptz,    -- lender: checked the item that came back
  return_condition_ok boolean,      -- lender: same condition as the agreement?
  updated_at timestamptz not null default now()
);

alter table public.loan_checkins enable row level security;

drop policy if exists "Loan parties and admins read check-ins" on public.loan_checkins;
create policy "Loan parties and admins read check-ins"
  on public.loan_checkins for select
  to authenticated
  using (
    exists (
      select 1 from public.loan_parties(request_id) p
      where auth.uid() in (p.borrower_id, p.lender_id)
    )
    or public.is_admin_user()
  );
-- No insert/update policies: changes only go through loan_checkin() below.

-- p_step: handed_over | received | returned | return_ok | return_problem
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
    update public.loan_checkins set handed_over_at = coalesce(handed_over_at, now()), updated_at = now()
     where request_id = p_request returning * into v_row;
    perform public.notify_safe(v_parties.borrower_id, 'pickup', 'Item handed over',
      'Check ' || v_parties.item_name || ' against the agreement, then confirm you received it.', p_request);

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

-- ---------------------------------------------------------------------------
-- 5. Loan problem reports
-- ---------------------------------------------------------------------------

create table if not exists public.loan_reports (
  id bigint generated always as identity primary key,
  request_id bigint not null references public.borrow_requests (id) on delete cascade,
  reporter_id uuid not null default auth.uid(),
  reason text not null check (reason in
    ('condition_mismatch', 'damaged', 'not_returned', 'no_show', 'return_not_confirmed', 'other')),
  details text not null check (length(details) between 5 and 1000),
  photo_paths text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'resolved')),
  admin_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid
);

alter table public.loan_reports enable row level security;

drop policy if exists "Reporters and admins read loan reports" on public.loan_reports;
create policy "Reporters and admins read loan reports"
  on public.loan_reports for select
  to authenticated
  using (reporter_id = auth.uid() or public.is_admin_user());

create or replace function public.report_loan_problem(
  p_request bigint, p_reason text, p_details text, p_photos text[]
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_parties record;
  v_id bigint;
  v_path text;
  v_admin uuid;
begin
  select * into v_parties from public.loan_parties(p_request);
  if not found or not coalesce(auth.uid() in (v_parties.borrower_id, v_parties.lender_id), false) then
    raise exception 'This loan is not yours.';
  end if;
  if v_parties.status not in ('accepted', 'returned') then
    raise exception 'You can only report a loan that was accepted.';
  end if;
  if coalesce(cardinality(p_photos), 0) > 3 then
    raise exception 'Add at most 3 photos.';
  end if;
  foreach v_path in array coalesce(p_photos, '{}') loop
    if v_path not like p_request::text || '/%' then
      raise exception 'A photo is not part of this loan.';
    end if;
  end loop;
  if exists (
    select 1 from public.loan_reports
    where request_id = p_request and reporter_id = auth.uid() and status = 'open'
  ) then
    raise exception 'You already have an open report for this loan. An admin will contact you.';
  end if;

  insert into public.loan_reports (request_id, reporter_id, reason, details, photo_paths)
  values (p_request, auth.uid(), p_reason, trim(p_details), coalesce(p_photos, '{}'))
  returning id into v_id;

  for v_admin in select id from public.profiles where is_admin loop
    perform public.notify_safe(v_admin, 'loan_report', 'New loan problem report',
      'A student reported a problem with ' || v_parties.item_name || '.', p_request);
  end loop;

  return v_id;
end;
$$;

revoke all on function public.report_loan_problem(bigint, text, text, text[]) from public, anon;
grant execute on function public.report_loan_problem(bigint, text, text, text[]) to authenticated;

-- Everything an admin needs to judge a report, in one row.
create or replace function public.admin_loan_reports(p_status text)
returns table (
  id bigint, request_id bigint, reason text, details text, photo_paths text[],
  status text, admin_note text, created_at timestamptz, resolved_at timestamptz,
  reporter_name text, reporter_role text,
  item_name text, borrower_name text, lender_name text,
  start_date date, end_date date, request_status text,
  receipt_code text, condition_notes text, condition_photos text[], condition_reviewed_at timestamptz,
  handed_over_at timestamptz, received_at timestamptz, returned_claimed_at timestamptz,
  return_checked_at timestamptz, return_condition_ok boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin_user() then
    raise exception 'Admins only.';
  end if;

  return query
  select lr.id, lr.request_id, lr.reason, lr.details, lr.photo_paths,
         lr.status, lr.admin_note, lr.created_at, lr.resolved_at,
         rp.full_name::text,
         case when lr.reporter_id = r.borrower_id then 'borrower' else 'lender' end,
         i.name::text, bp.full_name::text, lp.full_name::text,
         r.start_date::date, r.end_date::date, r.status::text,
         a.receipt_code::text, a.condition_notes::text, a.condition_photos, a.condition_reviewed_at,
         c.handed_over_at, c.received_at, c.returned_claimed_at,
         c.return_checked_at, c.return_condition_ok
  from public.loan_reports lr
  join public.borrow_requests r on r.id = lr.request_id
  join public.items i on i.id = r.item_id
  left join public.profiles rp on rp.id = lr.reporter_id
  left join public.profiles bp on bp.id = r.borrower_id
  left join public.profiles lp on lp.id = i.owner_id
  left join lateral (
    select * from public.agreements ag
    where ag.request_id = r.id and ag.status = 'accepted'
    order by ag.id desc limit 1
  ) a on true
  left join public.loan_checkins c on c.request_id = r.id
  where lr.status = p_status
  order by case when p_status = 'open' then lr.created_at end asc,
           lr.resolved_at desc nulls last
  limit 100;
end;
$$;

revoke all on function public.admin_loan_reports(text) from public, anon;
grant execute on function public.admin_loan_reports(text) to authenticated;

create or replace function public.resolve_loan_report(p_report bigint, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report public.loan_reports%rowtype;
begin
  if not public.is_admin_user() then
    raise exception 'Admins only.';
  end if;
  update public.loan_reports
     set status = 'resolved', admin_note = nullif(trim(p_note), ''),
         resolved_at = now(), resolved_by = auth.uid()
   where id = p_report and status = 'open'
  returning * into v_report;
  if not found then
    raise exception 'This report was already resolved.';
  end if;

  perform public.notify_safe(v_report.reporter_id, 'loan_report', 'Your report was reviewed',
    coalesce('Admin note: ' || v_report.admin_note, 'An admin reviewed your loan report.'),
    v_report.request_id);
end;
$$;

revoke all on function public.resolve_loan_report(bigint, text) from public, anon;
grant execute on function public.resolve_loan_report(bigint, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Private storage for condition and report photos: loan-photos/<request id>/...
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('loan-photos', 'loan-photos', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.is_loan_party(p_folder text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case when p_folder ~ '^[0-9]+$' then exists (
    select 1 from public.loan_parties(p_folder::bigint) p
    where auth.uid() in (p.borrower_id, p.lender_id)
  ) else false end;
$$;

drop policy if exists "Loan parties upload loan photos" on storage.objects;
create policy "Loan parties upload loan photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'loan-photos'
    and public.is_loan_party((storage.foldername(name))[1])
  );

drop policy if exists "Loan parties and admins view loan photos" on storage.objects;
create policy "Loan parties and admins view loan photos"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'loan-photos'
    and (public.is_loan_party((storage.foldername(name))[1]) or public.is_admin_user())
  );

drop policy if exists "Uploaders delete their loan photos" on storage.objects;
create policy "Uploaders delete their loan photos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'loan-photos' and owner = auth.uid());
