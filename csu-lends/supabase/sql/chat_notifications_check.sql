-- READ-ONLY check for chat notifications. Changes nothing.
-- Run it in the Supabase SQL editor and copy the single "report" cell back.
select jsonb_pretty(jsonb_build_object(
  -- Does sending a message create a notification (which is what triggers a push)?
  'send_message_source', (
    select string_agg(pg_get_functiondef(p.oid), E'\n\n')
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'send_message'
  ),
  -- The helper that writes notifications, and the push hook.
  'notify_source', (
    select string_agg(pg_get_functiondef(p.oid), E'\n\n')
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('notify', 'notify_push')
  ),
  -- Any trigger on messages (besides photo cleanup) that might notify.
  'message_triggers', (
    select coalesce(jsonb_agg(trigger_name || ' ' || action_timing || ' ' || event_manipulation), '[]')
    from information_schema.triggers
    where trigger_schema = 'public' and event_object_table = 'messages'
  ),
  -- Tables with live updates (Realtime) turned on.
  'realtime_tables', (
    select coalesce(jsonb_agg(tablename order by tablename), '[]')
    from pg_publication_tables where pubname = 'supabase_realtime'
  ),
  -- How notifications are labeled today, to match chat ones to the same style.
  'notification_kinds', (
    select coalesce(jsonb_agg(distinct kind), '[]') from public.notifications
  )
)) as report;
