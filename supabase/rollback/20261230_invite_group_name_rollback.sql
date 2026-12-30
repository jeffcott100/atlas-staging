-- Undoes 20261230_invite_group_name.sql. No data is involved. The invite page goes back to its general heading by itself.
begin;
drop function if exists public.invite_group_name(text);
notify pgrst, 'reload schema';
commit;
