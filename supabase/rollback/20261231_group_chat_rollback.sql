-- Undoes 20261231_group_chat.sql. This DELETES every chat message and reaction: take a copy first if they matter.
-- Put the app version from before group chat back first.
begin;
-- account deletion as it was before chat
create or replace function public.delete_my_account(p_confirm text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_confirm is distinct from 'DELETE' then raise exception 'not confirmed' using errcode = '22023'; end if;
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

drop function if exists public.chat_react(uuid, text), public.chat_read(uuid, timestamptz), public.chat_unread();
drop table if exists public.message_reactions, public.chat_reads, public.group_messages; -- also leaves live delivery
drop function if exists private.chat_limit();

notify pgrst, 'reload schema';
commit;
