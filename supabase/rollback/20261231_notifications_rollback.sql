-- Undo 20261231_notifications.sql. Forgets every device that turned notifications on; people's settings stay in their own save.
begin;
select cron.unschedule('atlas-push') where exists (select 1 from cron.job where jobname = 'atlas-push');
drop trigger if exists push_on_message on public.group_messages;
drop trigger if exists member_state_travels on public.member_state;
drop function if exists public.push_ready(), public.push_claim(text, uuid), public.push_gone(text), public.push_save(text, text, text, text), public.push_drop(text), public.push_rate(int, text, text), public.my_news(), public.news_seen(timestamptz);
drop function if exists private.push_on_message(), private.push_tick(), private.push_wake(uuid), private.push_timed_due(timestamptz), private.push_chat_due(uuid), private.push_muted(uuid, uuid), private.push_on(uuid, text), private.push_name(uuid), private.friend_adds(uuid, timestamptz), private.log_travels(), private.travel_pairs(jsonb);
drop table if exists private.push_config, private.push_subs, private.push_user, private.push_chat, private.travel_log, private.country_names;
delete from vault.secrets where name in ('atlas_push_secret','atlas_push_public','atlas_push_private');
notify pgrst, 'reload schema';
commit;
