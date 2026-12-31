-- Atlas group chat: messages, reactions and what each person has read.
-- Only people in a group right now can read or post in it. The check runs in the database on every read, every post and every live delivery.
-- Needs 20261229_invite_groups.sql and 20261229_account_feedback.sql first. Safe to re-run. Undo: supabase/rollback/20261231_group_chat_rollback.sql
begin;

create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(), -- the app may choose it, so a retry after a lost answer can't post twice
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(body) <= 500 and body ~ '\S'),
  created_at timestamptz not null default now()
);
create index if not exists group_messages_page on public.group_messages(group_id, created_at desc, id desc);
create index if not exists group_messages_user on public.group_messages(user_id, created_at);
-- One reaction per person per message. Taking it back empties the emoji: live updates obey row security, live deletes don't.
create table if not exists public.message_reactions (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.group_messages(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) <= 16 and emoji !~ '[<>&"[:space:][:alnum:]]'),
  unique (message_id, user_id)
);
create index if not exists message_reactions_user on public.message_reactions(user_id);
create table if not exists public.chat_reads (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null,
  primary key (group_id, user_id)
);
create index if not exists chat_reads_user on public.chat_reads(user_id);

alter table public.group_messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.chat_reads enable row level security;
revoke all on public.group_messages, public.message_reactions, public.chat_reads from public, anon, authenticated;
grant select on public.group_messages, public.message_reactions to authenticated;
grant insert (id, group_id, body) on public.group_messages to authenticated; -- who and when are filled in by the database

drop policy if exists msg_read on public.group_messages;
create policy msg_read on public.group_messages for select to authenticated using (private.in_group(group_id));
drop policy if exists msg_post on public.group_messages;
create policy msg_post on public.group_messages for insert to authenticated
  with check (user_id = (select auth.uid()) and private.in_group(group_id));
drop policy if exists react_read on public.message_reactions;
create policy react_read on public.message_reactions for select to authenticated
  using (exists (select 1 from public.group_messages m where m.id = message_id and private.in_group(m.group_id)));

-- At most 30 messages a minute and 1000 a day for each person.
create or replace function private.chat_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('atlas.chat.' || new.user_id::text, 0));
  if (select count(*) from public.group_messages m where m.user_id = new.user_id and m.created_at > now() - interval '1 minute') >= 30
  or (select count(*) from public.group_messages m where m.user_id = new.user_id and m.created_at > now() - interval '1 day') >= 1000 then
    raise exception 'chat limit reached' using errcode = 'PT429';
  end if;
  return new;
end $$;
revoke all on function private.chat_limit() from public, anon, authenticated;
drop trigger if exists chat_limit on public.group_messages;
create trigger chat_limit before insert on public.group_messages for each row execute function private.chat_limit();

-- Set, change or (with an empty emoji) take back my reaction.
create or replace function public.chat_react(p_message uuid, p_emoji text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); g uuid;
begin
  select m.group_id into g from public.group_messages m where m.id = p_message;
  if me is null or g is null or not private.in_group(g) then raise exception 'not in this group' using errcode = '42501'; end if;
  insert into public.message_reactions(message_id, user_id, emoji) values (p_message, me, coalesce(p_emoji, ''))
  on conflict (message_id, user_id) do update set emoji = excluded.emoji;
end $$;
-- I have read this group up to here. Never moves backwards or into the future.
create or replace function public.chat_read(p_group uuid, p_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or p_at is null or not private.in_group(p_group) then raise exception 'not in this group' using errcode = '42501'; end if;
  insert into public.chat_reads(group_id, user_id, read_at) values (p_group, me, least(p_at, now()))
  on conflict (group_id, user_id) do update set read_at = greatest(public.chat_reads.read_at, excluded.read_at);
end $$;
-- {group id: messages from other people since I last read it, or since I joined}
create or replace function public.chat_unread() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(gm.group_id, (select count(*) from public.group_messages m
      where m.group_id = gm.group_id and m.user_id <> gm.user_id and m.created_at > greatest(gm.joined_at, r.read_at))), '{}')
  from public.group_members gm left join public.chat_reads r on r.group_id = gm.group_id and r.user_id = gm.user_id
  where gm.user_id = auth.uid() $$;
revoke all on function public.chat_react(uuid, text), public.chat_read(uuid, timestamptz), public.chat_unread() from public, anon;
grant execute on function public.chat_react(uuid, text), public.chat_read(uuid, timestamptz), public.chat_unread() to authenticated;

-- Live delivery: the server checks the read policies above for each person before sending them a row.
do $$ declare t text; begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
  foreach t in array array['group_messages','message_reactions'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t); end if;
  end loop; end $$;

-- Delete my account: same as before, plus chat.
create or replace function public.delete_my_account(p_confirm text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_confirm is distinct from 'DELETE' then raise exception 'not confirmed' using errcode = '22023'; end if;
  delete from public.message_reactions where user_id = me;
  delete from public.group_messages where user_id = me; -- other people's reactions to them go too
  delete from public.chat_reads where user_id = me;
  delete from public.feedback where user_id = me;
  delete from public.member_state where user_id = me;
  delete from public.group_members where user_id = me;
  delete from private.join_failures where user_id = me;
  delete from public.friendships where user_id = me or friend_id = me;
  delete from public.trips where user_id = me;
  delete from public.baselines where user_id = me;
  delete from public.app_state where user_id = me;
  delete from public.profiles where id = me;
  delete from auth.users where id = me; -- also ends every session
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;

notify pgrst, 'reload schema';
commit;
