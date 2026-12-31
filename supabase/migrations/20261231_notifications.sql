-- Atlas notifications: who gets told what, and when. The database decides; supabase/functions/push only encrypts and sends.
-- Settings live in the person's own save (app_state): pp_notif_group, pp_notif_friends, pp_notif_rate = '0' turns one off, pp_mute_<group id> = '1' mutes a group.
-- Needs 20261231_group_chat.sql first. Safe to re-run. Undo: supabase/rollback/20261231_notifications_rollback.sql
-- Nothing is sent until private.push_config has a url and the vault holds the keys: see supabase/functions/push/README.md
begin;

create table if not exists private.push_config (one boolean primary key default true check (one), url text);
insert into private.push_config(one) values (true) on conflict do nothing;
-- One row per browser that said yes. The address is a secret: whoever has it and the keys can only be written to by us, but it is never readable through the API.
create table if not exists private.push_subs (
  endpoint text primary key check (char_length(endpoint) <= 1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null check (char_length(p256dh) between 80 and 100), auth text not null check (char_length(auth) between 16 and 40),
  tz text not null default 'UTC', created_at timestamptz not null default now(), seen_at timestamptz not null default now()
);
create index if not exists push_subs_user on private.push_subs(user_id);
create table if not exists private.push_user (
  user_id uuid primary key references auth.users(id) on delete cascade,
  daily_at timestamptz, -- friends' travels last looked at for a push
  rate_at timestamptz, rate_n int not null default 0, rate_c text, rate_place text, rate_since timestamptz,
  news_seen timestamptz not null default now()
);
create table if not exists private.push_chat (
  user_id uuid not null references auth.users(id) on delete cascade, group_id uuid not null references public.groups(id) on delete cascade,
  notified_at timestamptz not null, primary key (user_id, group_id)
);
-- What friends added and when, worked out from each save. place '' is the country itself.
create table if not exists private.travel_log (
  user_id uuid not null references auth.users(id) on delete cascade, country text not null, place text not null default '',
  added_at timestamptz not null default now(), gone boolean not null default false, primary key (user_id, country, place)
);
create index if not exists travel_log_when on private.travel_log(user_id, added_at);
create table if not exists private.country_names (code text primary key, name text not null);
alter table private.push_config enable row level security; alter table private.push_subs enable row level security; alter table private.push_user enable row level security;
alter table private.push_chat enable row level security; alter table private.travel_log enable row level security; alter table private.country_names enable row level security;
revoke all on private.push_config, private.push_subs, private.push_user, private.push_chat, private.travel_log, private.country_names from public, anon, authenticated;
insert into private.country_names(code, name) values ('ABW','Aruba'),('AFG','Afghanistan'),('AGO','Angola'),('AIA','Anguilla'),('ALB','Albania'),('ALD','Åland Islands'),('AND','Andorra'),('ARE','United Arab Emirates'),('ARG','Argentina'),('ARM','Armenia'),('ASM','American Samoa'),('ATA','Antarctica'),('ATC','Ashmore and Cartier Islands'),('ATF','French Southern and Antarctic Lands'),('ATG','Antigua and Barbuda'),('AUS','Australia'),('AUT','Austria'),('AZE','Azerbaijan'),('BDI','Burundi'),('BEL','Belgium'),('BEN','Benin'),('BFA','Burkina Faso'),('BGD','Bangladesh'),('BGR','Bulgaria'),('BHR','Bahrain'),('BHS','Bahamas'),('BIH','Bosnia and Herzegovina'),('BLM','Saint Barthélemy'),('BLR','Belarus'),('BLZ','Belize'),('BMU','Bermuda'),('BOL','Bolivia'),('BRA','Brazil'),('BRB','Barbados'),('BRN','Brunei'),('BTN','Bhutan'),('BWA','Botswana'),('CAF','Central African Republic'),('CAN','Canada'),('CHE','Switzerland'),('CHL','Chile'),('CHN','China'),('CIV','Côte d''Ivoire'),('CMR','Cameroon'),('COD','Democratic Republic of the Congo'),('COG','Republic of the Congo'),('COK','Cook Islands'),('COL','Colombia'),('COM','Comoros'),('CPV','Cabo Verde'),('CRI','Costa Rica'),('CUB','Cuba'),('CUW','Curaçao'),('CYM','Cayman Islands'),('CYN','Northern Cyprus'),('CYP','Cyprus'),('CZE','Czechia'),('DEU','Germany'),('DJI','Djibouti'),('DMA','Dominica'),('DNK','Denmark'),('DOM','Dominican Republic'),('DZA','Algeria'),('ECU','Ecuador'),('EGY','Egypt'),('ERI','Eritrea'),('ESP','Spain'),('EST','Estonia'),('ETH','Ethiopia'),('FIN','Finland'),('FJI','Fiji'),('FLK','Falkland Islands'),('FRA','France'),('FRO','Faroe Islands'),('FSM','Micronesia'),('GAB','Gabon'),('GBR','United Kingdom'),('GEO','Georgia'),('GGY','Guernsey'),('GHA','Ghana'),('GIB','Gibraltar'),('GIN','Guinea'),('GMB','Gambia'),('GNB','Guinea-Bissau'),('GNQ','Equatorial Guinea'),('GRC','Greece'),('GRD','Grenada'),('GRL','Greenland'),('GTM','Guatemala'),('GUM','Guam'),('GUY','Guyana'),('HKG','Hong Kong'),('HMD','Heard Island and McDonald Islands'),('HND','Honduras'),('HRV','Croatia'),('HTI','Haiti'),('HUN','Hungary'),('IDN','Indonesia'),('IMN','Isle of Man'),('IND','India'),('IOA','Indian Ocean Territories'),('IOT','British Indian Ocean Territory'),('IRL','Ireland'),('IRN','Iran'),('IRQ','Iraq'),('ISL','Iceland'),('ISR','Israel'),('ITA','Italy'),('JAM','Jamaica'),('JEY','Jersey'),('JOR','Jordan'),('JPN','Japan'),('KAS','Siachen Glacier'),('KAZ','Kazakhstan'),('KEN','Kenya'),('KGZ','Kyrgyzstan'),('KHM','Cambodia'),('KIR','Kiribati'),('KNA','Saint Kitts and Nevis'),('KOR','South Korea'),('KOS','Kosovo'),('KWT','Kuwait'),('LAO','Laos'),('LBN','Lebanon'),('LBR','Liberia'),('LBY','Libya'),('LCA','Saint Lucia'),('LIE','Liechtenstein'),('LKA','Sri Lanka'),('LSO','Lesotho'),('LTU','Lithuania'),('LUX','Luxembourg'),('LVA','Latvia'),('MAC','Macao'),('MAF','Saint Martin'),('MAR','Morocco'),('MCO','Monaco'),('MDA','Moldova'),('MDG','Madagascar'),('MDV','Maldives'),('MEX','Mexico'),('MHL','Marshall Islands'),('MKD','North Macedonia'),('MLI','Mali'),('MLT','Malta'),('MMR','Myanmar'),('MNE','Montenegro'),('MNG','Mongolia'),('MNP','Northern Mariana Islands'),('MOZ','Mozambique'),('MRT','Mauritania'),('MSR','Montserrat'),('MUS','Mauritius'),('MWI','Malawi'),('MYS','Malaysia'),('NAM','Namibia'),('NCL','New Caledonia'),('NER','Niger'),('NFK','Norfolk Island'),('NGA','Nigeria'),('NIC','Nicaragua'),('NIU','Niue'),('NLD','Netherlands'),('NOR','Norway'),('NPL','Nepal'),('NRU','Nauru'),('NZL','New Zealand'),('OMN','Oman'),('PAK','Pakistan'),('PAN','Panama'),('PCN','Pitcairn Islands'),('PER','Peru'),('PHL','Philippines'),('PLW','Palau'),('PNG','Papua New Guinea'),('POL','Poland'),('PRI','Puerto Rico'),('PRK','North Korea'),('PRT','Portugal'),('PRY','Paraguay'),('PSX','Palestine'),('PYF','French Polynesia'),('QAT','Qatar'),('ROU','Romania'),('RUS','Russia'),('RWA','Rwanda'),('SAH','Western Sahara'),('SAU','Saudi Arabia'),('SDN','Sudan'),('SDS','South Sudan'),('SEN','Senegal'),('SGP','Singapore'),('SGS','South Georgia and the South Sandwich Islands'),('SHN','Saint Helena'),('SLB','Solomon Islands'),('SLE','Sierra Leone'),('SLV','El Salvador'),('SMR','San Marino'),('SOL','Somaliland'),('SOM','Somalia'),('SPM','Saint Pierre and Miquelon'),('SRB','Serbia'),('STP','São Tomé and Principe'),('SUR','Suriname'),('SVK','Slovakia'),('SVN','Slovenia'),('SWE','Sweden'),('SWZ','Eswatini'),('SXM','Sint Maarten'),('SYC','Seychelles'),('SYR','Syria'),('TCA','Turks and Caicos Islands'),('TCD','Chad'),('TGO','Togo'),('THA','Thailand'),('TJK','Tajikistan'),('TKM','Turkmenistan'),('TLS','Timor-Leste'),('TON','Tonga'),('TTO','Trinidad and Tobago'),('TUN','Tunisia'),('TUR','Turkey'),('TUV','Tuvalu'),('TWN','Taiwan'),('TZA','Tanzania'),('UGA','Uganda'),('UKR','Ukraine'),('URY','Uruguay'),('USA','United States'),('UZB','Uzbekistan'),('VAT','Vatican'),('VCT','Saint Vincent and the Grenadines'),('VEN','Venezuela'),('VGB','British Virgin Islands'),('VIR','United States Virgin Islands'),('VNM','Vietnam'),('VUT','Vanuatu'),('WLF','Wallis and Futuna'),('WSM','Samoa'),('YEM','Yemen'),('ZAF','South Africa'),('ZMB','Zambia'),('ZWE','Zimbabwe')
  on conflict (code) do update set name = excluded.name;

-- ---------- what friends add ----------
create or replace function private.travel_pairs(d jsonb) returns table(country text, place text)
language sql immutable set search_path = '' as $$
  with t as (select x from jsonb_array_elements(case when jsonb_typeof(d->'trips')='array' then d->'trips' else '[]' end) x
             where x->>'country' ~ '^[A-Z]{2,3}$' and x->'bornSpan' is null and x->'outL' is null)
  select x->>'country', '' from t
  union select x->>'country', left(p #>> '{}', 120) from t, jsonb_array_elements(case when jsonb_typeof(x->'places')='array' then x->'places' else '[]' end) p where jsonb_typeof(p)='string' and p #>> '{}' <> ''
  union select split_part(k,'|',1), left(p #>> '{}', 120) from jsonb_each(case when jsonb_typeof(d->'extra')='object' then d->'extra' else '{}' end) e(k,v), jsonb_array_elements(case when jsonb_typeof(v)='array' then v else '[]' end) p
    where k ~ '^[A-Z]{2,3}\|' and jsonb_typeof(p)='string' and p #>> '{}' <> '' $$;
create or replace function private.log_travels() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then delete from private.travel_log where user_id = old.user_id; return old; end if; -- a cleared profile starts over
  if tg_op = 'UPDATE' and new.data->'trips' is not distinct from old.data->'trips' and new.data->'extra' is not distinct from old.data->'extra' then return new; end if;
  insert into private.travel_log(user_id, country, place) select new.user_id, p.country, p.place from private.travel_pairs(new.data) p
    on conflict (user_id, country, place) do update set gone = false where private.travel_log.gone; -- taken off and put back is not news
  update private.travel_log l set gone = true where l.user_id = new.user_id and not l.gone
    and not exists (select 1 from private.travel_pairs(new.data) p where p.country = l.country and p.place = l.place);
  return new;
exception when others then return coalesce(new, old); -- never in the way of saving
end $$;
do $$ begin -- people who are already here: what they have so far is not news
  if not exists (select 1 from pg_trigger where tgname = 'member_state_travels') then
    insert into private.travel_log(user_id, country, place, added_at) select m.user_id, p.country, p.place, '-infinity' from public.member_state m, private.travel_pairs(m.data) p on conflict do nothing;
    create trigger member_state_travels after insert or update or delete on public.member_state for each row execute function private.log_travels();
  end if; end $$;
-- Friends' additions after p_since. Friends: anyone sharing a group now; only what was added since both were in it together.
create or replace function private.friend_adds(p_user uuid, p_since timestamptz) returns table(friend uuid, country text, places int, one text, at timestamptz)
language sql stable security definer set search_path = '' as $$
  with f as (select b.user_id, min(greatest(a.joined_at, b.joined_at)) since from public.group_members a join public.group_members b using (group_id)
             where a.user_id = p_user and b.user_id <> p_user group by 1)
  select l.user_id, l.country, count(*) filter (where l.place <> '')::int, min(l.place) filter (where l.place <> ''), max(l.added_at)
  from f join private.travel_log l on l.user_id = f.user_id and not l.gone and l.added_at > greatest(p_since, f.since) group by 1, 2 $$;

-- ---------- wording ----------
create or replace function private.push_name(p_user uuid) returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select nullif(btrim(left(m.data->>'name', 40)), '') from public.member_state m where m.user_id = p_user), 'Someone') $$;
create or replace function private.push_on(p_user uuid, p_key text) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.state->>p_key from public.app_state s where s.user_id = p_user), '1') <> '0' $$;
create or replace function private.push_muted(p_user uuid, p_group uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select s.state->>('pp_mute_' || p_group) from public.app_state s where s.user_id = p_user), '0') = '1' $$;

-- ---------- what to send now. Each claim marks it as sent, so two runs at once can't send it twice ----------
create or replace function private.push_chat_due(p_group uuid) returns table(user_id uuid, payload jsonb)
language plpgsql security definer set search_path = '' as $$
declare r record; g text; who text[]; n int; last timestamptz; k int;
begin
  perform pg_advisory_xact_lock(hashtextextended('atlas.push.' || p_group::text, 0));
  select name into g from public.groups where id = p_group;
  for r in select gm.user_id uid, greatest(gm.joined_at, cr.read_at) since, pc.notified_at from public.group_members gm
      left join public.chat_reads cr on cr.group_id = gm.group_id and cr.user_id = gm.user_id
      left join private.push_chat pc on pc.group_id = gm.group_id and pc.user_id = gm.user_id
      where gm.group_id = p_group and exists (select 1 from private.push_subs s where s.user_id = gm.user_id)
        and private.push_on(gm.user_id, 'pp_notif_group') and not private.push_muted(gm.user_id, p_group) loop
    -- unread and not written by this person. Having the chat open marks messages read, on any device
    select count(*), max(m.created_at) into n, last from public.group_messages m where m.group_id = p_group and m.user_id <> r.uid and m.created_at > r.since;
    if n = 0 or last <= coalesce(r.notified_at, '-infinity') or last < now() - interval '10 minutes' then continue; end if;
    select array_agg(private.push_name(x.user_id) order by x.at desc) into who from (select m.user_id, max(m.created_at) at from public.group_messages m
      where m.group_id = p_group and m.user_id <> r.uid and m.created_at > r.since group by 1) x;
    k := array_length(who, 1);
    insert into private.push_chat values (r.uid, p_group, last) on conflict on constraint push_chat_pkey do update set notified_at = excluded.notified_at;
    user_id := r.uid;
    payload := jsonb_build_object('t', g, 'tag', 'chat-' || p_group, 'u', '#/chat/' || p_group, 'b',
      case k when 1 then who[1] when 2 then who[1] || ' and ' || who[2] when 3 then who[1] || ', ' || who[2] || ' and 1 other' else who[1] || ', ' || who[2] || ' and ' || (k - 2) || ' others' end
      || case when n = 1 then ' sent a message' else ' sent ' || n || ' messages' end);
    return next;
  end loop;
end $$;
-- Once a day around 6 in the evening, and at most once in 7 days around 11 in the morning, on the person's own clock.
create or replace function private.push_timed_due(p_now timestamptz default now()) returns table(user_id uuid, payload jsonb)
language plpgsql security definer set search_path = '' as $$
declare r record; f record; l timestamp; nf int; txt text;
begin
  perform pg_advisory_xact_lock(hashtextextended('atlas.push.timed', 0));
  insert into private.push_user(user_id) select distinct s.user_id from private.push_subs s on conflict do nothing;
  for r in select pu.*, (select s.tz from private.push_subs s where s.user_id = pu.user_id order by s.seen_at desc limit 1) tz from private.push_user pu
      where exists (select 1 from private.push_subs s where s.user_id = pu.user_id) loop
    l := p_now at time zone r.tz;
    if extract(hour from l) between 18 and 20 and (r.daily_at is null or (r.daily_at at time zone r.tz)::date < l::date) then
      update private.push_user pu set daily_at = p_now where pu.user_id = r.user_id; -- looked at today, whether or not there was anything to say
      if private.push_on(r.user_id, 'pp_notif_friends') then
        select a.friend, sum(a.places)::int places, count(*)::int countries, min(a.country) c, min(a.one) one into f
          from private.friend_adds(r.user_id, greatest(r.daily_at, r.news_seen, p_now - interval '48 hours')) a group by 1 order by 2 desc, 3 desc, 1 limit 1;
        if found then
          select count(distinct a.friend) into nf from private.friend_adds(r.user_id, greatest(r.daily_at, r.news_seen, p_now - interval '48 hours')) a;
          txt := private.push_name(f.friend) || ' added ' || case when f.places = 1 then f.one when f.places > 1 then f.places || ' places' else '' end
            || case when f.places > 0 then ' in ' else '' end
            || case when f.countries = 1 then coalesce((select c.name from private.country_names c where c.code = f.c), f.c) else f.countries || ' countries' end;
          if nf > 1 then txt := txt || '. ' || (nf - 1) || case when nf = 2 then ' more friend' else ' more friends' end || ' added travels too'; end if;
          user_id := r.user_id; payload := jsonb_build_object('t', 'Friends’ travels', 'b', txt, 'tag', 'travels', 'u', case when nf = 1 then '#/profile/' || f.friend else '#/whatsnew' end); return next;
        end if;
      end if;
    end if;
    if extract(hour from l) between 11 and 19 and r.rate_n > 0 and r.rate_since < p_now - interval '1 day' and (r.rate_at is null or r.rate_at <= p_now - interval '7 days')
       and private.push_on(r.user_id, 'pp_notif_rate') then
      update private.push_user pu set rate_at = p_now where pu.user_id = r.user_id;
      user_id := r.user_id; payload := jsonb_build_object('t', 'How was ' || r.rate_place || '?', 'tag', 'rate', 'u', '#/rate/' || r.rate_c || '/' || r.rate_place,
        'b', case r.rate_n when 1 then 'Rate it when you have a moment' when 2 then 'Rate it when you have a moment. 1 more place is waiting' else 'Rate it when you have a moment. ' || (r.rate_n - 1) || ' more places are waiting' end); return next;
    end if;
  end loop;
end $$;

-- ---------- only for the sender (service role plus the shared secret) ----------
create or replace function public.push_claim(p_secret text, p_group uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k jsonb; j jsonb;
begin
  select jsonb_object_agg(name, decrypted_secret) into k from vault.decrypted_secrets where name in ('atlas_push_secret','atlas_push_public','atlas_push_private');
  if p_secret is null or k->>'atlas_push_secret' is null or p_secret <> k->>'atlas_push_secret' then raise exception 'no' using errcode = '42501'; end if;
  select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'payload', d.payload)) into j
    from (select * from private.push_chat_due(p_group) where p_group is not null union all select * from private.push_timed_due() where p_group is null) d join private.push_subs s on s.user_id = d.user_id;
  return jsonb_build_object('public', k->>'atlas_push_public', 'private', k->>'atlas_push_private', 'jobs', coalesce(j, '[]'));
end $$;
create or replace function public.push_gone(p_endpoint text) returns void language sql security definer set search_path = '' as $$ delete from private.push_subs where endpoint = p_endpoint $$;
revoke all on function public.push_claim(text, uuid), public.push_gone(text) from public, anon, authenticated;
grant execute on function public.push_claim(text, uuid), public.push_gone(text) to service_role;

-- ---------- for the app: only ever about the caller ----------
create or replace function public.push_save(p_endpoint text, p_p256dh text, p_auth text, p_tz text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); z text := 'UTC';
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  -- only real push services, so the sender can't be pointed anywhere else
  if p_endpoint !~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|web\.push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/[^\s]+$' then raise exception 'unknown push service' using errcode = '22023'; end if;
  if exists (select 1 from pg_catalog.pg_timezone_names where name = p_tz) then z := p_tz; end if;
  insert into private.push_subs(endpoint, user_id, p256dh, auth, tz) values (p_endpoint, me, p_p256dh, p_auth, z)
    on conflict (endpoint) do update set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, tz = z, seen_at = now(); -- one browser, one account: the last to sign in
  delete from private.push_subs s where s.user_id = me and s.endpoint not in (select x.endpoint from private.push_subs x where x.user_id = me order by x.seen_at desc limit 10);
  insert into private.push_user(user_id) values (me) on conflict do nothing;
end $$;
create or replace function public.push_drop(p_endpoint text) returns void language sql security definer set search_path = '' as $$ delete from private.push_subs where endpoint = p_endpoint and user_id = auth.uid() $$;
-- How many of my places wait for a rating, and the one a reminder should open. The app works this out.
create or replace function public.push_rate(p_n int, p_country text, p_place text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); n int := greatest(0, least(coalesce(p_n, 0), 100000));
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if n > 0 and (p_country is null or p_country !~ '^[A-Z]{2,3}$' or coalesce(p_place, '') = '' or char_length(p_place) > 120) then raise exception 'bad place' using errcode = '22023'; end if;
  insert into private.push_user(user_id, rate_n, rate_c, rate_place, rate_since) values (me, n, p_country, p_place, case when n > 0 then now() end)
    on conflict (user_id) do update set rate_n = n, rate_c = p_country, rate_place = p_place, rate_since = case when n = 0 then null else coalesce(private.push_user.rate_since, now()) end;
end $$;
-- Friends' additions of the last 14 days, newest first; new: since I last looked
create or replace function public.my_news() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('u', a.friend, 'c', a.country, 'n', a.places, 'p', a.one, 'at', a.at, 'new', a.at > coalesce((select news_seen from private.push_user where user_id = auth.uid()), now() - interval '7 days')) order by a.at desc), '[]')
  from private.friend_adds(auth.uid(), now() - interval '14 days') a $$;
create or replace function public.news_seen(p_at timestamptz) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_at is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into private.push_user(user_id, news_seen) values (auth.uid(), least(p_at, now())) on conflict (user_id) do update set news_seen = greatest(private.push_user.news_seen, excluded.news_seen);
end $$;
-- Is the sender switched on? Until then the app doesn't offer notifications.
create or replace function public.push_ready() returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from private.push_config where url is not null) $$;
revoke all on function public.push_ready(), public.push_save(text, text, text, text), public.push_drop(text), public.push_rate(int, text, text), public.my_news(), public.news_seen(timestamptz) from public, anon;
grant execute on function public.push_ready(), public.push_save(text, text, text, text), public.push_drop(text), public.push_rate(int, text, text), public.my_news(), public.news_seen(timestamptz) to authenticated;

-- ---------- wake the sender ----------
create extension if not exists pg_net;
create extension if not exists pg_cron;
create or replace function private.push_wake(p_group uuid) returns void language plpgsql security definer set search_path = '' as $$
declare u text; s text;
begin
  select url into u from private.push_config; if u is null then return; end if;
  select decrypted_secret into s from vault.decrypted_secrets where name = 'atlas_push_secret'; if s is null then return; end if;
  perform net.http_post(url := u, body := jsonb_build_object('group', p_group), headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', s), timeout_milliseconds := 20000);
end $$;
create or replace function private.push_on_message() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.group_members gm join private.push_subs s on s.user_id = gm.user_id where gm.group_id = new.group_id and gm.user_id <> new.user_id) then perform private.push_wake(new.group_id); end if;
  return null;
exception when others then return null; -- a message always goes through
end $$;
drop trigger if exists push_on_message on public.group_messages;
create trigger push_on_message after insert on public.group_messages for each row execute function private.push_on_message();
create or replace function private.push_tick() returns void language plpgsql security definer set search_path = '' as $$
begin if exists (select 1 from private.push_subs) then perform private.push_wake(null); end if; end $$;
select cron.schedule('atlas-push', '*/15 * * * *', 'select private.push_tick()');

revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.in_group(uuid), private.shares_group(uuid) to authenticated;
notify pgrst, 'reload schema';
commit;
