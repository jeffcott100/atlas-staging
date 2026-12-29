-- Create a group and its invite link. Replace both values, run once in the SQL editor, and do not commit the real code.
-- Use a long random code, for example:  select 'explorers-' || encode(gen_random_bytes(9), 'hex');
with g as (insert into public.groups(name) values ('GROUP NAME') returning id)
insert into private.group_invites(code, group_id) select 'REPLACE-WITH-RANDOM-CODE', id from g;
-- Switch a link off later:  update private.group_invites set active = false where code = '...';
