-- CSULends: notify the other person when a chat message arrives (in-app + phone push).
-- Safe to run more than once.
--
-- One notification per chat, not one per message:
-- - First message: a notification is created, so the phone gets a push.
-- - More messages within 10 minutes while it is still unread: the same notification
--   is updated with the newest text, with no extra push.
-- - Once the student opens the chat (the app marks it read), or after 10 quiet
--   minutes, the next message pushes again.
-- Agreement and system messages already send their own notifications, so only
-- text and photo messages are handled here.

create or replace function public.notify_chat_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  conv record;
  v_to uuid;
  v_request bigint;
  v_name text;
  v_item text;
  v_preview text;
  v_existing_id bigint;
  v_existing_at timestamptz;
begin
  if new.kind not in ('text', 'image') then
    return new;
  end if;

  select * into conv from public.conversations where id = new.conversation_id;
  if not found then
    return new;
  end if;

  v_to := case when new.sender_id = conv.lender_id then conv.borrower_id else conv.lender_id end;
  if v_to is null or v_to = new.sender_id then
    return new;
  end if;

  v_request := (to_jsonb(conv) ->> 'request_id')::bigint;

  select split_part(coalesce(nullif(trim(p.full_name), ''), 'Your classmate'), ' ', 1)
    into v_name
    from public.profiles p where p.id = new.sender_id;

  select i.name into v_item
    from public.borrow_requests r join public.items i on i.id = r.item_id
   where r.id = v_request;

  v_preview := case when new.kind = 'image' then 'Sent a photo' else left(new.body, 140) end;

  select n.id, n.created_at into v_existing_id, v_existing_at
    from public.notifications n
   where n.user_id = v_to
     and n.kind = 'message'
     and n.request_id is not distinct from v_request
     and n.read_at is null
   order by n.created_at desc
   limit 1;

  -- Still unread and recent: just show the newest text, no new push.
  if v_existing_id is not null and v_existing_at > now() - interval '10 minutes' then
    update public.notifications set body = left(v_preview, 300) where id = v_existing_id;
    return new;
  end if;

  -- Old unread one: replace it, so the bell never piles up per chat.
  if v_existing_id is not null then
    delete from public.notifications where id = v_existing_id;
  end if;

  insert into public.notifications (user_id, kind, title, body, link, request_id)
  values (
    v_to,
    'message',
    left(coalesce(v_name, 'Your classmate') || coalesce(' · ' || v_item, ''), 120),
    left(v_preview, 300),
    case when v_request is null then '/chats' else '/chats?open=' || v_request end,
    v_request
  );

  return new;
exception when others then
  -- A notification problem must never stop a message from being sent.
  return new;
end;
$$;

revoke all on function public.notify_chat_message() from public, anon, authenticated;

drop trigger if exists notify_chat_message_trigger on public.messages;
create trigger notify_chat_message_trigger
  after insert on public.messages
  for each row execute function public.notify_chat_message();
