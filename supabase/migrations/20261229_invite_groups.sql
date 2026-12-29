-- Atlas invite groups + tightened permissions.
-- Everyone who joins with the same invite code sees each other's maps, scores and rankings. Nobody else can read them.
-- Safe to re-run. No invite code is stored in this file: see supabase/new_invite_group.sql.
-- Undo: supabase/rollback/20261229_invite_groups_rollback.sql
begin;

-- Helpers live in a schema the API does not expose.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ---------- tables ----------
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  max_members int not null default 12 check (max_members between 1 and 12), -- the app shows up to 12
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user on public.group_members(user_id);
create table if not exists private.group_invites (
  code text primary key check (char_length(code) between 6 and 64),
  group_id uuid not null references public.groups(id) on delete cascade,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists private.join_failures (
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists join_failures_user on private.join_failures(user_id, at);
-- The only copy of a person's travels other members can read. Built by the server from their own save; never holds email, username or settings.
create table if not exists public.member_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.member_state enable row level security;
alter table private.group_invites enable row level security;
alter table private.join_failures enable row level security;

revoke all on public.groups, public.group_members, public.member_state from public, anon, authenticated;
revoke all on private.group_invites, private.join_failures from public, anon, authenticated;
grant select on public.groups, public.group_members, public.member_state to authenticated; -- read only: joining goes through join_group()

-- ---------- membership checks (only ever about the caller) ----------
create or replace function private.in_group(g uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members m where m.group_id = g and m.user_id = (select auth.uid())) $$;
create or replace function private.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members a join public.group_members b using (group_id)
                 where a.user_id = (select auth.uid()) and b.user_id = other) $$;

drop policy if exists g_read on public.groups;
create policy g_read on public.groups for select to authenticated using (private.in_group(id));
drop policy if exists gm_read on public.group_members;
create policy gm_read on public.group_members for select to authenticated using (private.in_group(group_id));
drop policy if exists ms_read on public.member_state;
create policy ms_read on public.member_state for select to authenticated
  using (user_id = (select auth.uid()) or private.shares_group(user_id));

-- ---------- what members share ----------
create or replace function private.shared_state(st jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare p jsonb; me jsonb; nm text; rt jsonb;
begin
  p := (st->>'passport.v2')::jsonb;
  if jsonb_typeof(p) is distinct from 'object' then return null; end if;
  select u into me from jsonb_array_elements(case when jsonb_typeof(p->'users')='array' then p->'users' else '[]' end) u where u->>'id' = 'jeff' limit 1; -- 'jeff' is the app's id for the account owner
  nm := left(btrim(split_part(coalesce(me->>'name',''), '@', 1)), 40); -- never pass on an email typed as a name
  if nm in ('', 'You', 'Me') then nm := 'Explorer'; end if;
  begin rt := (st->>'atlas.ratings')::jsonb; exception when others then rt := null; end;
  return jsonb_strip_nulls(jsonb_build_object(
    'name', nm, 'color', me->>'color', 'born', me->>'born', 'bornTerr', me->>'bornTerr', 'bio', left(me->>'bio', 35),
    'avatar', st->>'atlas.avatar', 'extra', p->'extra', 'cgeo', p->'cgeo', 'ratings', rt,
    'trips', coalesce((select jsonb_agg((select coalesce(jsonb_object_agg(k, v), '{}') from jsonb_each(t) e(k, v)
        where k in ('id','country','start','end','weeks','year','ord','places','lived','current','still','city','terr','n','bornSpan','outL')))
      from jsonb_array_elements(case when jsonb_typeof(p->'trips')='array' then p->'trips' else '[]' end) t
      where jsonb_typeof(t)='object' and t->>'user' = 'jeff'), '[]')));
exception when others then return null; -- a malformed save must never block saving
end $$;
create or replace function private.sync_member_state() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d jsonb;
begin
  d := private.shared_state(new.state);
  if d is not null then
    insert into public.member_state(user_id, data, updated_at) values (new.user_id, d, now())
    on conflict (user_id) do update set data = excluded.data, updated_at = excluded.updated_at;
  end if;
  return new;
end $$;
drop trigger if exists app_state_share on public.app_state;
create trigger app_state_share after insert or update on public.app_state for each row execute function private.sync_member_state();
insert into public.member_state(user_id, data) -- existing accounts
  select user_id, d from (select user_id, private.shared_state(state) d from public.app_state) x where d is not null
  on conflict (user_id) do update set data = excluded.data, updated_at = now();

-- ---------- joining ----------
create or replace function public.join_group(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); gid uuid; g public.groups;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if (select count(*) from private.join_failures f where f.user_id = me and f.at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'reason', 'rate'); end if;
  select i.group_id into gid from private.group_invites i
    where i.code = btrim(p_code) and i.active and (i.expires_at is null or i.expires_at > now());
  if gid is null then
    insert into private.join_failures(user_id) values (me);
    return jsonb_build_object('ok', false, 'reason', 'invalid'); end if;
  select * into g from public.groups where id = gid for update; -- one join at a time, so the limit holds
  if not exists (select 1 from public.group_members m where m.group_id = gid and m.user_id = me) then
    if (select count(*) from public.group_members m where m.group_id = gid) >= g.max_members then
      return jsonb_build_object('ok', false, 'reason', 'full', 'name', g.name); end if;
    insert into public.group_members(group_id, user_id) values (gid, me) on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true, 'id', g.id, 'name', g.name);
end $$;
-- My groups, with the invite code only for groups I am already in.
create or replace function public.my_groups() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name,
      'code', (select i.code from private.group_invites i where i.group_id = g.id and i.active and (i.expires_at is null or i.expires_at > now()) order by i.created_at desc limit 1),
      'members', (select jsonb_agg(m.user_id order by m.joined_at) from public.group_members m where m.group_id = g.id)) order by mine.joined_at), '[]')
  from public.group_members mine join public.groups g on g.id = mine.group_id where mine.user_id = auth.uid() $$;

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.in_group(uuid), private.shares_group(uuid) to authenticated; -- used by the policies above
revoke all on function public.join_group(text), public.my_groups() from public, anon;
grant execute on function public.join_group(text), public.my_groups() to authenticated;

-- ---------- tighten what was already there ----------
-- Any signed-in account could read every profile.
drop policy if exists p_read on public.profiles;
create policy p_read on public.profiles for select to authenticated using (id = (select auth.uid()));
-- Friend requests: the receiver could rewrite a request to name someone who never agreed, then read their trips. The app does not use this table.
drop policy if exists t_read on public.trips; -- t_all still covers your own trips
drop policy if exists f_ins on public.friendships;
drop policy if exists f_upd on public.friendships;
revoke insert, update on public.friendships from authenticated;
revoke all on function public.are_friends(uuid, uuid) from public, anon, authenticated;
-- Anyone could list the avatars bucket, which is organised by account id. Public image links still work.
drop policy if exists av_read on storage.objects;
create policy av_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- Leftover table rights that row security does not cover (truncate and similar).
revoke all on public.app_state, public.baselines, public.friendships, public.profiles, public.trips from anon;
revoke truncate, references, trigger, maintain on public.app_state, public.baselines, public.friendships, public.profiles, public.trips from authenticated;

notify pgrst, 'reload schema';
commit;
