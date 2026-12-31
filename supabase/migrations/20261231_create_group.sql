-- Signed-in people can start their own friend group: create_group('Name') makes the group, adds the creator, and makes its invite link, all or nothing.
-- Other people only ever get in by opening the link themselves (join_group). Nothing here adds anyone else.
-- Additive: no existing table, policy or function changes. Needs 20261229_invite_groups.sql and 20261231_group_cap_13.sql first. Safe to re-run.
-- Undo: supabase/rollback/20261231_create_group_rollback.sql
begin;

-- Who started which group. Only used for the limit below; the app cannot read it.
create table if not exists private.group_creations (
  group_id uuid primary key references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists group_creations_user on private.group_creations(user_id);
alter table private.group_creations enable row level security;
revoke all on private.group_creations from public, anon, authenticated;

-- {ok, id, name, code}, or {ok: false, reason: 'name' | 'limit'}
create or replace function public.create_group(p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); nm text; gid uuid; c text;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  nm := btrim(regexp_replace(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'), '[<>"`[:cntrl:]]', '', 'g')); -- the app never shows these characters
  if char_length(nm) not between 1 and 40 or nm !~ '[^\s\u00A0\u200B-\u200F\u2060\uFEFF]' then
    return jsonb_build_object('ok', false, 'reason', 'name'); end if;
  perform pg_advisory_xact_lock(hashtextextended('atlas.group.' || me::text, 0)); -- one at a time, so the limit holds
  if (select count(*) from private.group_creations x where x.user_id = me) >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'limit'); end if;
  insert into public.groups(name) values (nm) returning id into gid;
  insert into private.group_creations(group_id, user_id) values (gid, me);
  insert into public.group_members(group_id, user_id) values (gid, me);
  c := replace(gen_random_uuid()::text, '-', ''); -- 122 random bits
  insert into private.group_invites(code, group_id) values (c, gid);
  return jsonb_build_object('ok', true, 'id', gid, 'name', nm, 'code', c);
end $$;
revoke all on function public.create_group(text) from public, anon;
grant execute on function public.create_group(text) to authenticated;

notify pgrst, 'reload schema';
commit;
