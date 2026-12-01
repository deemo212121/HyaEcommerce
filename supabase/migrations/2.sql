-- 2 · Live chat (messages disappear 24 hours after they are sent)
-- Run in Supabase Dashboard → SQL Editor after 1.sql.

create table public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.profiles (id) on delete cascade,
  last_message_at timestamptz,
  last_sender text check (last_sender in ('customer', 'admin')),
  customer_read_at timestamptz not null default now(),
  admin_read_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index chat_threads_last_idx on public.chat_threads (last_message_at desc);

create table public.chat_messages (
  id bigint generated always as identity primary key,
  thread_id uuid not null references public.chat_threads (id) on delete cascade,
  sender text not null check (sender in ('customer', 'admin')),
  sender_id uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index chat_messages_thread_idx on public.chat_messages (thread_id, created_at);
create index chat_messages_created_idx on public.chat_messages (created_at);

-- Keep thread summary up to date + simple flood protection
create or replace function public.on_chat_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.sender = 'customer' and (
    select count(*) from public.chat_messages
     where thread_id = new.thread_id and sender = 'customer' and created_at > now() - interval '1 minute'
  ) >= 10 then
    raise exception 'Slow down a little ♡';
  end if;
  new.sender_id := auth.uid();
  new.created_at := now();
  update public.chat_threads
     set last_message_at = now(),
         last_sender = new.sender,
         customer_read_at = case when new.sender = 'customer' then now() else customer_read_at end,
         admin_read_at = case when new.sender = 'admin' then now() else admin_read_at end
   where id = new.thread_id;
  return new;
end $$;
create trigger chat_messages_before_insert before insert on public.chat_messages
  for each row execute function public.on_chat_message();

-- The signed-in customer's thread (created on first use)
create or replace function public.my_chat_thread()
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to chat'; end if;
  select id into v_id from public.chat_threads where customer_id = auth.uid();
  if v_id is null then
    insert into public.chat_threads (customer_id) values (auth.uid())
    on conflict (customer_id) do update set customer_id = excluded.customer_id
    returning id into v_id;
  end if;
  return v_id;
end $$;
revoke all on function public.my_chat_thread() from public, anon;
grant execute on function public.my_chat_thread() to authenticated;

-- Mark a thread as read by whoever is looking
create or replace function public.mark_chat_read(p_thread uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    update public.chat_threads set admin_read_at = now() where id = p_thread;
  else
    update public.chat_threads set customer_read_at = now() where id = p_thread and customer_id = auth.uid();
  end if;
end $$;
revoke all on function public.mark_chat_read(uuid) from public, anon;
grant execute on function public.mark_chat_read(uuid) to authenticated;

-- Disappearing messages: delete anything older than 24 hours, every 15 minutes
create or replace function public.clear_old_chats()
returns void language sql security definer set search_path = public as $$
  delete from public.chat_messages where created_at < now() - interval '24 hours';
  update public.chat_threads t set last_message_at = null, last_sender = null
   where last_message_at is not null
     and not exists (select 1 from public.chat_messages m where m.thread_id = t.id);
$$;
revoke all on function public.clear_old_chats() from public, anon, authenticated;
select cron.schedule('hya-clear-chats', '*/15 * * * *', $$select public.clear_old_chats()$$);

-- RLS
alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;

create policy "own thread" on public.chat_threads for select
  using (customer_id = auth.uid() or public.is_admin());

create policy "read messages" on public.chat_messages for select using (
  public.is_admin()
  or exists (select 1 from public.chat_threads t where t.id = thread_id and t.customer_id = auth.uid())
);
create policy "customer sends" on public.chat_messages for insert with check (
  sender = 'customer'
  and exists (select 1 from public.chat_threads t where t.id = thread_id and t.customer_id = auth.uid())
);
create policy "admin sends" on public.chat_messages for insert with check (sender = 'admin' and public.is_admin());
create policy "admin deletes" on public.chat_messages for delete using (public.is_admin());

-- Realtime
alter publication supabase_realtime add table public.chat_messages, public.chat_threads;
