-- CSULends security hardening.
-- Run AFTER safe_handover.sql (it uses public.is_admin_user()).
-- Safe to run more than once.
--
-- The browser talks to the database directly with the public key, so anyone can send
-- their own requests and skip the app's screens. These guards make the database refuse
-- the dangerous ones, whatever the existing row-level policies say.
--
-- How they tell the two apart: a request straight from a student runs as the
-- "authenticated" role. The app's own server functions (security definer RPCs such as
-- loan_checkin, review_verification, delete_my_account) run as their owner, so these
-- guards never get in their way.
--
-- The triggers are named "zz_..." so they run after any other BEFORE trigger and check
-- the final values.

-- ---------------------------------------------------------------------------
-- 1. Profiles: a student can edit their name, program, bio and avatar only.
--    Blocks: making yourself an admin, marking yourself verified, lifting a chat
--    block, or un-deleting an account.
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') and (
       new.id is distinct from old.id
    or new.is_admin is distinct from old.is_admin
    or new.is_verified is distinct from old.is_verified
    or new.verified_at is distinct from old.verified_at
    or new.chat_blocked_until is distinct from old.chat_blocked_until
    or new.deleted_at is distinct from old.deleted_at
  ) then
    raise exception 'You cannot change that part of a profile.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists zz_guard_profile_update on public.profiles;
create trigger zz_guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------------
-- 2. Items: new listings always wait for an admin, and only admins approve.
--    Blocks: posting an item as "approved", approving your own item, posting an
--    item under someone else's name, or moving an item to another owner.
-- ---------------------------------------------------------------------------
create or replace function public.guard_item_write()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon') or public.is_admin_user() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.owner_id is distinct from auth.uid() then
      raise exception 'You can only list items as yourself.' using errcode = '42501';
    end if;
    if new.status is distinct from 'pending' then
      raise exception 'New items must wait for an admin to review them.' using errcode = '42501';
    end if;
    new.reviewed_by := null;
    new.reviewed_at := null;
    return new;
  end if;

  -- UPDATE by a student (owners delete through delete_my_item instead).
  if new.owner_id is distinct from old.owner_id
    or new.status is distinct from old.status
    or new.reviewed_by is distinct from old.reviewed_by
    or new.reviewed_at is distinct from old.reviewed_at
    or new.rejection_reason is distinct from old.rejection_reason
    or new.deleted_at is distinct from old.deleted_at then
    raise exception 'Only an admin can change the review status of an item.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists zz_guard_item_write on public.items;
create trigger zz_guard_item_write
  before insert or update on public.items
  for each row execute function public.guard_item_write();

-- ---------------------------------------------------------------------------
-- 3. Borrow requests: only the allowed moves, by the right person.
--    Borrower: pending -> cancelled.
--    Owner:    pending -> accepted or declined, accepted -> returned.
--    Blocks: accepting your own request, requesting as someone else, requesting
--    your own or an unapproved item, or changing the dates after the fact.
-- ---------------------------------------------------------------------------
create or replace function public.guard_borrow_request()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_owner uuid;
  v_item_status text;
  v_me uuid := auth.uid();
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  select i.owner_id, i.status into v_owner, v_item_status
  from public.items i
  where i.id = new.item_id;

  if tg_op = 'INSERT' then
    if new.borrower_id is distinct from v_me then
      raise exception 'You can only send requests as yourself.' using errcode = '42501';
    end if;
    if v_owner = v_me then
      raise exception 'You cannot borrow your own item.' using errcode = '42501';
    end if;
    if v_item_status is distinct from 'approved' then
      raise exception 'This item is not available to borrow.' using errcode = '42501';
    end if;
    if new.status is distinct from 'pending' then
      raise exception 'New requests start as pending.' using errcode = '42501';
    end if;
    return new;
  end if;

  -- UPDATE
  if new.item_id is distinct from old.item_id
    or new.borrower_id is distinct from old.borrower_id
    or new.start_date is distinct from old.start_date
    or new.end_date is distinct from old.end_date then
    raise exception 'The details of a request cannot be changed.' using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    if v_me = old.borrower_id and old.status = 'pending' and new.status = 'cancelled' then
      return new;
    end if;
    if v_me = v_owner and (
         (old.status = 'pending' and new.status in ('accepted', 'declined'))
      or (old.status = 'accepted' and new.status = 'returned')
    ) then
      return new;
    end if;
    raise exception 'You cannot move this request from % to %.', old.status, new.status
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists zz_guard_borrow_request on public.borrow_requests;
create trigger zz_guard_borrow_request
  before insert or update on public.borrow_requests
  for each row execute function public.guard_borrow_request();

-- ---------------------------------------------------------------------------
-- 4. Notifications: a student can only mark their own as read.
-- ---------------------------------------------------------------------------
create or replace function public.guard_notification_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') and (
       to_jsonb(new) - 'read_at' is distinct from to_jsonb(old) - 'read_at'
    or old.user_id is distinct from auth.uid()
  ) then
    raise exception 'You can only mark your own notifications as read.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists zz_guard_notification_update on public.notifications;
create trigger zz_guard_notification_update
  before update on public.notifications
  for each row execute function public.guard_notification_update();

-- ---------------------------------------------------------------------------
-- 5. Reviews: editing a rating can change the stars and comment, nothing else.
-- ---------------------------------------------------------------------------
create or replace function public.guard_review_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') and (
    to_jsonb(new) - 'rating' - 'comment' - 'updated_at'
      is distinct from to_jsonb(old) - 'rating' - 'comment' - 'updated_at'
  ) then
    raise exception 'Only the stars and comment of a rating can be edited.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists zz_guard_review_update on public.reviews;
create trigger zz_guard_review_update
  before update on public.reviews
  for each row execute function public.guard_review_update();

-- ---------------------------------------------------------------------------
-- 6. Logged-out visitors see only what the public Browse page needs from a
--    profile: no admin flag, no "last seen" time, no chat blocks, no bio.
--    Logged-in students are not affected.
-- ---------------------------------------------------------------------------
revoke select on public.profiles from anon;
grant select (id, full_name, program, avatar_url, is_verified) on public.profiles to anon;
