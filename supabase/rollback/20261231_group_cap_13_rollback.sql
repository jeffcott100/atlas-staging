-- Undoes 20261231_group_cap_13.sql. Nobody is removed: a group that already has 13 people keeps them and is simply full.
begin;
update public.groups set max_members = 12 where max_members = 13;
alter table public.groups drop constraint if exists groups_max_members_check;
alter table public.groups add constraint groups_max_members_check check (max_members between 1 and 12);
alter table public.groups alter column max_members set default 12;
commit;
