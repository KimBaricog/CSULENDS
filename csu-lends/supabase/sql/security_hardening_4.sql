-- CSULends security hardening, part 4: item photos, and a private way to read your own profile.
-- Run AFTER security_hardening_3.sql. Safe to run at any time, and more than once.
-- No student data is changed or deleted. Every row of the result should say "ok".

begin;

-- ---------------------------------------------------------------------------
-- 1. The photo of a listing stays the one the admin reviewed.
--    Before, a student could delete it and upload another picture under the same name.
--    Photos can still be deleted once the listing is deleted, or if it was never saved.
-- ---------------------------------------------------------------------------
create or replace function public.item_photo_in_use(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.items
    where deleted_at is null
      and split_part(photo_url, '#', 1) like '%/item-photos/%'
      and split_part(split_part(photo_url, '#', 1), '/item-photos/', 2) = p_name
  );
$$;

revoke all on function public.item_photo_in_use(text) from public, anon;
grant execute on function public.item_photo_in_use(text) to authenticated;

drop policy if exists "users delete own photos" on storage.objects;
create policy "users delete own photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'item-photos'
    and (
      public.is_admin()
      or ((storage.foldername(name))[1] = (select auth.uid())::text
          and not public.item_photo_in_use(name))
    )
  );

-- A listing's photo must be a file in the student's own folder here, not a link to
-- another website (where the picture could be changed later).
create or replace function public.guard_item_photo()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('authenticated', 'anon') or new.photo_url is null then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.photo_url is not distinct from old.photo_url or public.is_admin_user() then
      return new;
    end if;
  end if;
  if new.photo_url !~ (
    '^https://nupnpoxrrqjuqzeuqsgm\.supabase\.co/storage/v1/object/public/item-photos/'
    || auth.uid()::text || '/[A-Za-z0-9_-]+\.[A-Za-z0-9]+(#blur=[a-z]+,[A-Za-z0-9+/]+=*)?$'
  ) then
    raise exception 'The photo must be uploaded through CSULends.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists zz_guard_item_photo on public.items;
create trigger zz_guard_item_photo
  before insert or update on public.items
  for each row execute function public.guard_item_photo();

-- ---------------------------------------------------------------------------
-- 2. Everything in your own profile, and nobody else's. The website uses this, so that
--    part 5 can hide the private columns.
-- ---------------------------------------------------------------------------
create or replace function public.my_profile()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select to_jsonb(p) from public.profiles p where p.id = auth.uid();
$$;

revoke all on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;

commit;

-- CHECK (read-only)
select 'photos in use cannot be deleted' as rule,
  case when (select qual from pg_policies where schemaname = 'storage' and policyname = 'users delete own photos')
    like '%item_photo_in_use%' then 'ok' else 'PROBLEM' end as result
union all
select 'no other rule lets students change item photos',
  case when exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
      and cmd in ('UPDATE', 'DELETE', 'ALL') and policyname <> 'users delete own photos'
      and (coalesce(qual, '') like '%item-photos%' or coalesce(qual, '') not like '%bucket_id%'))
    then 'PROBLEM' else 'ok' end
union all
select 'photo links are checked',
  case when exists (select 1 from pg_trigger where tgname = 'zz_guard_item_photo' and tgenabled <> 'D')
    then 'ok' else 'PROBLEM' end
union all
select 'my_profile is ready',
  case when has_function_privilege('authenticated', 'public.my_profile()', 'execute')
    and not has_function_privilege('anon', 'public.my_profile()', 'execute') then 'ok' else 'PROBLEM' end;
