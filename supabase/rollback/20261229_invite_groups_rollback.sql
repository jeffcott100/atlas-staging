-- Puts the database back exactly as it was before 20261229_invite_groups.sql.
-- Deletes groups, memberships and invite codes. Does not touch app_state, profiles or trips rows.
-- This also brings back the old, looser permissions. Put the previous app version back first.
begin;
drop trigger if exists app_state_share on public.app_state;
drop function if exists public.join_group(text), public.my_groups();
drop table if exists public.member_state, public.group_members cascade;
drop table if exists private.group_invites, private.join_failures;
drop table if exists public.groups cascade;
drop function if exists private.sync_member_state(), private.shared_state(jsonb), private.in_group(uuid), private.shares_group(uuid);
drop schema if exists private;

drop policy if exists p_read on public.profiles;
create policy p_read on public.profiles for select to authenticated using (true);
grant execute on function public.are_friends(uuid, uuid) to public, authenticated;
drop policy if exists t_read on public.trips;
create policy t_read on public.trips for select to authenticated using (user_id = auth.uid() or are_friends(auth.uid(), user_id));
grant insert, update on public.friendships to authenticated;
drop policy if exists f_ins on public.friendships;
create policy f_ins on public.friendships for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
drop policy if exists f_upd on public.friendships;
create policy f_upd on public.friendships for update to authenticated using (friend_id = auth.uid()) with check (friend_id = auth.uid());
drop policy if exists av_read on storage.objects;
create policy av_read on storage.objects for select to public using (bucket_id = 'avatars');
grant truncate, references, trigger, maintain on public.app_state, public.baselines, public.friendships, public.profiles, public.trips to anon, authenticated;
notify pgrst, 'reload schema';
commit;
