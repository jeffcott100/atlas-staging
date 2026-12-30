-- Lets the signed-out invite page say which group a link is for: "You're invited to <group name>".
-- Read only. Someone holding an exact, active, unexpired code gets that group's name and nothing else; every other input gets null.
-- Additive: no table, policy or existing function changes. Safe to re-run.
-- Undo: supabase/rollback/20261230_invite_group_name_rollback.sql
begin;
create or replace function public.invite_group_name(p_code text) returns text
language sql stable security definer set search_path = '' as $$
  select g.name from private.group_invites i join public.groups g on g.id = i.group_id
  where i.code = p_code and i.active and (i.expires_at is null or i.expires_at > now()) $$;
revoke all on function public.invite_group_name(text) from public;
grant execute on function public.invite_group_name(text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
