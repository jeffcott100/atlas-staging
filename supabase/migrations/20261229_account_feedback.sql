-- Atlas: delete my account, and feedback.
-- Needs supabase/migrations/20261229_invite_groups.sql first (it creates the private schema and the group tables).
-- Safe to re-run. Undo: supabase/rollback/20261229_account_feedback_rollback.sql
begin;

-- ---------- feedback: people can add their own, and nobody can read, change or remove any through the app ----------
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  message text not null check (char_length(message) <= 1000 and message ~ '\S'),
  created_at timestamptz not null default now()
);
create index if not exists feedback_user on public.feedback(user_id, created_at);
alter table public.feedback enable row level security;
revoke all on public.feedback from public, anon, authenticated;
grant insert (message) on public.feedback to authenticated; -- who and when are filled in by the database, never by the app
drop policy if exists fb_ins on public.feedback;
create policy fb_ins on public.feedback for insert to authenticated with check (user_id = (select auth.uid()));

-- At most 5 an hour and 20 a day for each person.
create or replace function private.feedback_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('atlas.feedback.' || new.user_id::text, 0)); -- one at a time, so the limit holds
  if (select count(*) from public.feedback f where f.user_id = new.user_id and f.created_at > now() - interval '1 hour') >= 5
  or (select count(*) from public.feedback f where f.user_id = new.user_id and f.created_at > now() - interval '1 day') >= 20 then
    raise exception 'feedback limit reached' using errcode = 'PT429'; -- reaches the app as HTTP 429
  end if;
  return new;
end $$;
revoke all on function private.feedback_limit() from public, anon, authenticated;
drop trigger if exists feedback_limit on public.feedback;
create trigger feedback_limit before insert on public.feedback for each row execute function private.feedback_limit();

-- ---------- delete my account ----------
-- Takes no account id: it can only ever act on the signed-in caller. Every table is cleared by name, then the login itself.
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

notify pgrst, 'reload schema';
commit;
