-- CSULends security audit. READ-ONLY: it changes nothing.
-- Run it in the Supabase SQL editor and copy the single "report" cell it returns.
-- It lists the access rules that live only in your database (not in this repo).
select jsonb_pretty(jsonb_build_object(
  'rls_off_tables', (
    select coalesce(jsonb_agg(c.relname order by c.relname), '[]')
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
  ),
  'policies', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'table', tablename, 'name', policyname, 'cmd', cmd, 'roles', roles,
      'using', qual, 'check', with_check) order by tablename, cmd, policyname), '[]')
    from pg_policies where schemaname = 'public'
  ),
  'storage_policies', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', policyname, 'cmd', cmd, 'roles', roles, 'using', qual, 'check', with_check)
      order by policyname), '[]')
    from pg_policies where schemaname = 'storage'
  ),
  'buckets', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'public', public, 'size_limit', file_size_limit, 'types', allowed_mime_types)), '[]')
    from storage.buckets
  ),
  'triggers', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'table', event_object_table, 'name', trigger_name,
      'when', action_timing, 'event', event_manipulation) order by event_object_table, trigger_name), '[]')
    from information_schema.triggers where trigger_schema = 'public'
  ),
  'auth_triggers', (
    select coalesce(jsonb_agg(tgname), '[]')
    from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal
  ),
  'functions', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', p.proname,
      'definer', p.prosecdef,
      'search_path_set', coalesce(array_to_string(p.proconfig, ',') like '%search_path%', false),
      'anon_can_run', has_function_privilege('anon', p.oid, 'execute'),
      'student_can_run', has_function_privilege('authenticated', p.oid, 'execute'))
      order by p.proname), '[]')
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
  ),
  'table_grants', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'table', table_name, 'role', grantee, 'rights', rights) order by table_name, grantee), '[]')
    from (
      select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type) as rights
      from information_schema.role_table_grants
      where table_schema = 'public' and grantee in ('anon', 'authenticated')
      group by table_name, grantee
    ) g
  )
)) as report;
