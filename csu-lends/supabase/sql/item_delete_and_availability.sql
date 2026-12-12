-- Deleting listings + showing when a borrowed item is available again.
-- Run this once in the Supabase SQL editor. It is safe to run again.

-- 1. Listings are "soft deleted": the row stays so old requests, receipts and
--    reviews that point at it keep working, but the app hides it everywhere.
alter table public.items add column if not exists deleted_at timestamptz;

-- 2. The owner deletes one of their listings.
--    Refuses while a loan is accepted (lent out or booked) and not returned yet.
--    Requests still waiting for a reply are declined, so borrowers are told.
create or replace function public.delete_my_item(p_item text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item public.items%rowtype;
begin
  select * into v_item from public.items where id::text = p_item for update;

  if not found or v_item.owner_id is distinct from auth.uid() then
    raise exception 'You can only delete your own listings.';
  end if;

  if v_item.deleted_at is not null then
    return; -- already deleted
  end if;

  if exists (
    select 1 from public.borrow_requests
    where item_id = v_item.id and status = 'accepted'
  ) then
    raise exception 'This item has an accepted loan that is not returned yet. Finish it on your Requests page before deleting.';
  end if;

  update public.borrow_requests
     set status = 'declined'
   where item_id = v_item.id and status = 'pending';

  update public.items set deleted_at = now() where id = v_item.id;
end;
$$;

revoke all on function public.delete_my_item(text) from public, anon;
grant execute on function public.delete_my_item(text) to authenticated;

-- 3. Nobody can send a new request for a deleted listing
--    (for example from a Browse page that was open before the delete).
create or replace function public.block_requests_on_deleted_items()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.items
    where id = new.item_id and deleted_at is not null
  ) then
    raise exception 'This item is no longer available.';
  end if;
  return new;
end;
$$;

drop trigger if exists borrow_requests_item_not_deleted on public.borrow_requests;
create trigger borrow_requests_item_not_deleted
  before insert on public.borrow_requests
  for each row execute function public.block_requests_on_deleted_items();

-- 4. Accepted, not-yet-returned loans of the given items: dates only, never who
--    borrowed. Browse uses this to show "Borrowed · available again <date>".
--    Only approved listings (or your own) are answered.
create or replace function public.item_loans(p_items text[])
returns table (item_id text, start_date date, end_date date)
language sql
stable
security definer
set search_path = public
as $$
  select r.item_id::text, r.start_date, r.end_date
  from public.borrow_requests r
  join public.items i on i.id = r.item_id
  where r.item_id::text = any (p_items[1:200])
    and r.status = 'accepted'
    and i.deleted_at is null
    and (i.status = 'approved' or i.owner_id = auth.uid())
  order by r.start_date;
$$;

revoke all on function public.item_loans(text[]) from public;
grant execute on function public.item_loans(text[]) to anon, authenticated;
