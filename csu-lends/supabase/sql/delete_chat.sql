-- Delete a chat from the app, once the loan is over.
-- Run this once in the Supabase SQL editor, AFTER safe_handover.sql. It is safe to run again.
--
-- - Either student can delete the chat when its item is no longer borrowed.
-- - It disappears only for the student who deleted it. The other one is notified,
--   can still read it, and can no longer send messages in it.
-- - The messages themselves are still removed by the normal cleanup, 24 hours after the
--   return, so a chat cannot be wiped before the other student can report a problem.

create table if not exists public.chat_deletions (
  conversation_id text not null,
  user_id uuid not null,
  deleted_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

-- No policies on purpose: the app only goes through the functions below.
alter table public.chat_deletions enable row level security;
revoke all on public.chat_deletions from anon, authenticated;

create or replace function public.delete_my_chat(p_conversation text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  conv record;
  v_other uuid;
  v_request bigint;
  v_status text;
  v_item text;
  v_name text;
begin
  select * into conv from public.conversations where id::text = p_conversation;
  if not found or v_uid is null
     or not coalesce(v_uid in (conv.borrower_id, conv.lender_id), false) then
    raise exception 'This chat is not yours.';
  end if;

  v_request := (to_jsonb(conv) ->> 'request_id')::bigint;
  select status, item_name into v_status, v_item from public.loan_parties(v_request);
  if v_status in ('pending', 'accepted') then
    raise exception 'You can delete this chat after the item is returned.';
  end if;

  insert into public.chat_deletions (conversation_id, user_id)
  values (p_conversation, v_uid)
  on conflict do nothing;
  if not found then
    return; -- already deleted, so the other student was already told
  end if;

  delete from public.notifications
   where user_id = v_uid and kind = 'message' and request_id = v_request;

  v_other := case when v_uid = conv.lender_id then conv.borrower_id else conv.lender_id end;
  if exists (
    select 1 from public.chat_deletions
    where conversation_id = p_conversation and user_id = v_other
  ) then
    return; -- they deleted it too, nothing left to tell them
  end if;

  select split_part(coalesce(nullif(trim(full_name), ''), 'Your classmate'), ' ', 1)
    into v_name from public.profiles where id = v_uid;

  begin
    insert into public.notifications (user_id, kind, title, body, link, request_id)
    values (
      v_other, 'chat_deleted',
      left(coalesce(v_name, 'Your classmate') || ' deleted your chat', 120),
      left('About ' || coalesce(v_item, 'your loan') || '. You can still read it for now.', 300),
      '/chats?open=' || v_request, v_request
    );
  exception when others then
    null; -- a notification problem must not stop the delete; the chat shows the notice too
  end;
end;
$$;

revoke all on function public.delete_my_chat(text) from public, anon;
grant execute on function public.delete_my_chat(text) to authenticated;

-- Which of my chats were deleted, and by whom.
create or replace function public.my_chat_deletions()
returns table (conversation_id text, by_me boolean)
language sql
stable
security definer
set search_path = public
as $$
  select d.conversation_id, d.user_id = auth.uid()
  from public.chat_deletions d
  join public.conversations c on c.id::text = d.conversation_id
  where auth.uid() in (c.borrower_id, c.lender_id);
$$;

revoke all on function public.my_chat_deletions() from public, anon;
grant execute on function public.my_chat_deletions() to authenticated;

-- No new messages once either student deleted the chat: nobody would read them.
create or replace function public.block_deleted_chat_messages()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.kind in ('text', 'image') and exists (
    select 1 from public.chat_deletions where conversation_id = new.conversation_id::text
  ) then
    raise exception 'This chat was deleted, so you can no longer send messages.';
  end if;
  return new;
end;
$$;

revoke all on function public.block_deleted_chat_messages() from public, anon, authenticated;

drop trigger if exists block_deleted_chat_messages on public.messages;
create trigger block_deleted_chat_messages
  before insert on public.messages
  for each row execute function public.block_deleted_chat_messages();

-- When the cleanup removes a conversation, its deletion records go too.
create or replace function public.forget_chat_deletions()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.chat_deletions where conversation_id = old.id::text;
  return old;
end;
$$;

revoke all on function public.forget_chat_deletions() from public, anon, authenticated;

drop trigger if exists forget_chat_deletions on public.conversations;
create trigger forget_chat_deletions
  after delete on public.conversations
  for each row execute function public.forget_chat_deletions();
