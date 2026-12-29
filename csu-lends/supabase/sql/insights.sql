-- Numbers for Admin > Insights: the steps to a first loan, the most requested items, and
-- searches that found nothing.
-- Run this once in the Supabase SQL editor. It is safe to run again.
--
-- Steps and requests are only counted from records the app already keeps.
-- Searches are sent by the app only if the student agreed, and are saved without who
-- searched: one row per word and day, with a count. They are deleted after 90 days.

create table if not exists public.missed_searches (
  day date not null default current_date,
  term text not null check (char_length(term) between 3 and 40),
  times integer not null default 1,
  primary key (day, term)
);

alter table public.missed_searches enable row level security;
revoke all on public.missed_searches from public, anon, authenticated;
-- No policies: it is only reached through the two functions below.

create or replace function public.log_missed_search(p_term text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_term text := lower(trim(regexp_replace(coalesce(p_term, ''), '\s+', ' ', 'g')));
begin
  if auth.uid() is null then
    return;
  end if;
  -- Skip anything that could be an email address, phone number or student number.
  if char_length(v_term) not between 3 and 40
     or v_term like '%@%'
     or char_length(regexp_replace(v_term, '\D', '', 'g')) >= 5 then
    return;
  end if;

  delete from public.missed_searches where day < current_date - 90;

  -- At most 300 different searches a day, so nobody can fill the table.
  if (select count(*) from public.missed_searches where day = current_date) >= 300
     and not exists (select 1 from public.missed_searches where day = current_date and term = v_term) then
    return;
  end if;

  insert into public.missed_searches (day, term) values (current_date, v_term)
  on conflict (day, term) do update set times = missed_searches.times + 1;
end;
$$;

revoke all on function public.log_missed_search(text) from public, anon;
grant execute on function public.log_missed_search(text) to authenticated;

-- p_days: only students who joined, and requests made, in the last p_days. null = all time.
create or replace function public.admin_insights(p_days integer default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_since timestamptz := case when p_days is null then '-infinity' else now() - make_interval(days => p_days) end;
  v_result jsonb;
begin
  if not public.is_admin_user() then
    raise exception 'Admins only.';
  end if;

  with students as (
    select p.id, coalesce(p.is_verified, false) as verified
    from public.profiles p
    join auth.users u on u.id = p.id
    where u.created_at >= v_since
      and to_jsonb(p) ->> 'deleted_at' is null -- the column exists once delete_account.sql has run
  ),
  progress as (
    select s.id, s.verified,
           count(r.id) > 0 as requested,
           coalesce(bool_or(r.status in ('accepted', 'returned')), false) as accepted,
           coalesce(bool_or(r.status = 'returned'), false) as finished
    from students s
    left join public.borrow_requests r on r.borrower_id = s.id
    group by s.id, s.verified
  ),
  wanted as (
    select lower(trim(i.name)) as key, i.name, i.category, r.borrower_id
    from public.borrow_requests r
    join public.items i on i.id = r.item_id
    where r.created_at >= v_since
  ),
  live as (
    select lower(trim(name)) as key, category
    from public.items
    where status = 'approved' and deleted_at is null
  )
  select jsonb_build_object(
    'steps', (
      -- Someone who got further also counts for the steps before it.
      select jsonb_build_object(
        'joined', count(*),
        'verified', count(*) filter (where verified or requested),
        'requested', count(*) filter (where requested),
        'accepted', count(*) filter (where accepted),
        'finished', count(*) filter (where finished)
      ) from progress
    ),
    'items', coalesce((
      select jsonb_agg(to_jsonb(t)) from (
        select min(w.name) as name, count(*) as requests, count(distinct w.borrower_id) as students,
               (select count(*) from live l where l.key = w.key) as listed
        from wanted w
        group by w.key
        order by count(*) desc, min(w.name)
        limit 8
      ) t
    ), '[]'::jsonb),
    'categories', coalesce((
      select jsonb_agg(to_jsonb(t)) from (
        select w.category as name, count(*) as requests,
               (select count(*) from live l where l.category = w.category) as listed
        from wanted w
        group by w.category
        order by count(*) desc, w.category
      ) t
    ), '[]'::jsonb),
    'missed', coalesce((
      select jsonb_agg(to_jsonb(t)) from (
        select term, sum(times) as times
        from public.missed_searches
        where day >= current_date - least(coalesce(p_days, 90), 90)
        group by term
        order by sum(times) desc, term
        limit 12
      ) t
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

revoke all on function public.admin_insights(integer) from public, anon;
grant execute on function public.admin_insights(integer) to authenticated;
