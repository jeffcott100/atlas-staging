-- Friend groups hold up to 13 (was 12), matching the app's 13 member colors.
-- Raises groups still on the old default of 12; a group set lower on purpose keeps its limit. No members change. Safe to re-run.
-- Undo: supabase/rollback/20261231_group_cap_13_rollback.sql
begin;
alter table public.groups drop constraint if exists groups_max_members_check;
alter table public.groups add constraint groups_max_members_check check (max_members between 1 and 13);
alter table public.groups alter column max_members set default 13;
update public.groups set max_members = 13 where max_members = 12;
commit;
