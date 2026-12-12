-- "Delete my account" from Settings.
-- Run this once in the Supabase SQL editor, AFTER item_delete_and_availability.sql.
-- It is safe to run again.
--
-- The account is anonymized rather than removed row by row, so other students
-- keep their loan history, receipts and ratings (shown as "Deleted user"),
-- while everything that identifies the student is removed and they can no
-- longer sign in. Signing in again with the same Google account later creates
-- a brand-new, empty account.

alter table public.items add column if not exists deleted_at timestamptz;
alter table public.profiles add column if not exists deleted_at timestamptz;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Please log in again, then try once more.';
  end if;

  -- Never leave someone without their item or their borrower without an answer.
  if exists (
    select 1
    from public.borrow_requests r
    join public.items i on i.id = r.item_id
    where r.status = 'accepted'
      and (r.borrower_id = v_uid or i.owner_id = v_uid)
  ) then
    raise exception 'You have a loan that is still active. Finish it and mark the item as returned before deleting your account.';
  end if;

  -- Close requests that are still waiting, so the other students are told.
  update public.borrow_requests r
     set status = 'declined'
    from public.items i
   where i.id = r.item_id
     and i.owner_id = v_uid
     and r.status = 'pending';

  update public.borrow_requests
     set status = 'cancelled'
   where borrower_id = v_uid
     and status = 'pending';

  -- Hide all listings.
  update public.items
     set deleted_at = now()
   where owner_id = v_uid
     and deleted_at is null;

  -- Remove private records.
  delete from public.notifications where user_id = v_uid;
  delete from public.push_subscriptions where user_id = v_uid;
  delete from public.verification_requests where user_id = v_uid;

  -- Anonymize the public profile.
  update public.profiles
     set full_name = 'Deleted user',
         program = null,
         bio = null,
         avatar_url = null,
         deleted_at = now()
   where id = v_uid;

  -- Kept separate: some projects guard this column with their own trigger.
  begin
    update public.profiles set is_verified = false where id = v_uid;
  exception when others then
    null;
  end;

  -- Sign out everywhere, remove the ways to sign in, and block the login.
  delete from auth.refresh_tokens where user_id = v_uid::text;
  delete from auth.sessions where user_id = v_uid;
  delete from auth.identities where user_id = v_uid;
  update auth.users
     set email = 'deleted-' || v_uid || '@deleted.invalid',
         phone = null,
         encrypted_password = '',
         raw_user_meta_data = '{}'::jsonb,
         banned_until = now() + interval '100 years'
   where id = v_uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
