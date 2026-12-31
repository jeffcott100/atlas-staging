-- Undoes 20261231_create_group.sql: nobody can start a new group from the app.
-- Groups people already made stay, with their members, chats and invite links. Put the previous app version back first.
begin;
drop function if exists public.create_group(text);
drop table if exists private.group_creations;
notify pgrst, 'reload schema';
commit;
