-- Lets the admin "Optimize photos" tool save a smaller photo or a blurry preview.
-- Run this once in the Supabase SQL editor, AFTER safe_handover.sql. It is safe to run again.
--
-- Only admins can use it, and it changes nothing but the photo link. Students still
-- cannot swap the photo of an item after it was approved.

create or replace function public.admin_set_item_photo(p_item text, p_url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin_user() then
    raise exception 'Admins only.';
  end if;
  if p_url is null or length(p_url) > 8000
     or p_url !~ '^https://[^/]+/storage/v1/object/public/item-photos/' then
    raise exception 'This is not an item photo link.';
  end if;

  update public.items set photo_url = p_url where id::text = p_item;
  if not found then
    raise exception 'This item no longer exists.';
  end if;
end;
$$;

revoke all on function public.admin_set_item_photo(text, text) from public, anon;
grant execute on function public.admin_set_item_photo(text, text) to authenticated;
