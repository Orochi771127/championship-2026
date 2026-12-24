-- 011: the two play-test tables take only so much from everybody together.
--
-- INTAKE_CAPS_20261225 (Owner 2026-12-25). Needs 002, 006 and 009. The per-sender limits stay as they are; this adds a
-- total, the way log_arena_match (010) already has one:
--
--   play-test events    20,000 an hour, and nothing more once the table takes 250 MB (half of the Free plan's database).
--   play-test feedback  200 an hour.
--
-- The cloud saves live in the same database, and a full database takes no saves: statistics must never fill it. The
-- busiest hour before this had 269 events, so players do not meet these numbers.
--
-- No table is altered and no row is changed. It adds two indexes and one helper, and replaces two functions whose text is
-- 002's plus the marked check. Safe to run again. Rerunning 002 puts the versions without a total back: run 009 and 011 after it.
--
-- Check afterwards (both false):
--   select public.playtest_intake_full('events'), public.playtest_intake_full('feedback');
-- Undo: rerun the two functions from 002.

begin;

create index if not exists idx_playtest_events_received on public.playtest_events (received_at desc);
create index if not exists idx_playtest_feedback_created on public.playtest_feedback (created_at desc);

create or replace function public.playtest_intake_full(p_kind text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'events' then pg_catalog.pg_total_relation_size('public.playtest_events'::regclass) >= 250 * 1024 * 1024
      or (select count(*) from (select 1 from public.playtest_events e where e.received_at > now() - interval '1 hour' limit 20000) as hour) >= 20000
    when 'feedback' then
      (select count(*) from (select 1 from public.playtest_feedback f where f.created_at > now() - interval '1 hour' limit 200) as hour) >= 200
    else true end;
$$;
revoke all on function public.playtest_intake_full(text) from public, anon, authenticated;

create or replace function public.ingest_playtest_events(p_events jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_inserted int := 0;
  v_skipped int := 0;
  v_recent_count int := 0;
  v_event_id uuid;
  v_session_id uuid;
  v_anon_id text;
  v_name text;
  v_ts timestamptz;
  v_day date;
  v_traffic text;
  v_origin text;
  v_version text;
  v_locale text;
  v_display text;
  v_device text;
  v_params jsonb;
begin
  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    raise exception 'INVALID_EVENTS_PAYLOAD';
  end if;
  if jsonb_array_length(p_events) > 50 then
    raise exception 'EVENTS_BATCH_TOO_LARGE';
  end if;

  -- Everybody together (011). The answer keeps its shape, so the game drops the batch instead of sending it again.
  if public.playtest_intake_full('events') then
    return jsonb_build_object('ok', true, 'inserted', 0, 'skipped', jsonb_array_length(p_events), 'reason', 'TOO_MANY');
  end if;

  for v_item in select * from jsonb_array_elements(p_events)
  loop
    begin
      v_event_id := (v_item->>'event_id')::uuid;
      v_session_id := (v_item->>'session_id')::uuid;
      v_anon_id := coalesce(v_item->>'anon_player_id', '');
      v_name := coalesce(v_item->>'event_name', '');
      v_ts := coalesce((v_item->>'event_ts')::timestamptz, now());
      -- Clamp future/stale timestamps to prevent forged retention cohorts.
      if v_ts > now() + interval '10 minutes' or v_ts < now() - interval '7 days' then
        v_ts := now();
      end if;
      v_day := (v_ts at time zone 'Asia/Taipei')::date;
      v_traffic := coalesce(v_item->>'traffic_class', 'public_player');
      v_origin := v_item->>'player_origin';
      v_version := left(coalesce(v_item->>'app_version', 'source'), 48);
      v_locale := coalesce(v_item->>'locale', 'zh-Hant');
      v_display := coalesce(v_item->>'display_mode', 'browser');
      v_device := coalesce(v_item->>'device_class', 'mobile');
      v_params := case when jsonb_typeof(v_item->'params') = 'object' then v_item->'params' else '{}'::jsonb end;

      if v_anon_id !~ '^[a-f0-9]{32}$'
        or not public.playtest_event_name_allowed(v_name)
        or v_traffic not in ('public_player', 'friends_playtest', 'internal')
        or (v_origin is not null and v_origin not in ('new_after_consent', 'existing_save'))
        or v_locale not in ('zh-Hant', 'zh-Hans', 'en', 'ja', 'th', 'vi')
        or v_display not in ('browser', 'standalone')
        or v_device not in ('mobile', 'tablet', 'desktop')
        or octet_length(v_params::text) > 2048 then
        v_skipped := v_skipped + 1;
        continue;
      end if;

      -- Per-player burst guard: max 60 accepted events per rolling minute.
      select count(*) into v_recent_count
      from public.playtest_events
      where anon_player_id = v_anon_id
        and received_at > now() - interval '1 minute';
      if v_recent_count >= 60 then
        v_skipped := v_skipped + 1;
        continue;
      end if;

      insert into public.playtest_events (
        event_id, anon_player_id, session_id, app_version, event_name, event_ts,
        taipei_day, traffic_class, player_origin, locale, display_mode, device_class, params
      ) values (
        v_event_id, v_anon_id, v_session_id, v_version, v_name, v_ts,
        v_day, v_traffic, v_origin, v_locale, v_display, v_device, v_params
      )
      on conflict (event_id) do nothing;

      if found then
        v_inserted := v_inserted + 1;
      else
        v_skipped := v_skipped + 1;
      end if;
    exception when others then
      v_skipped := v_skipped + 1;
    end;
  end loop;

  return jsonb_build_object('ok', true, 'inserted', v_inserted, 'skipped', v_skipped);
end;
$$;

create or replace function public.submit_playtest_feedback(p_feedback jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_event_id uuid;
  v_session_id uuid;
  v_anon_id text;
  v_rating smallint;
  v_category text;
  v_stage text;
  v_note text;
  v_version text;
  v_traffic text;
  v_locale text;
  v_day date := (now() at time zone 'Asia/Taipei')::date;
  v_recent int := 0;
begin
  if p_feedback is null or jsonb_typeof(p_feedback) <> 'object' then
    raise exception 'INVALID_FEEDBACK_PAYLOAD';
  end if;
  v_event_id := coalesce((p_feedback->>'event_id')::uuid, gen_random_uuid());
  v_session_id := nullif(p_feedback->>'session_id', '')::uuid;
  v_anon_id := nullif(p_feedback->>'anon_player_id', '');
  v_rating := (p_feedback->>'rating')::smallint;
  v_category := coalesce(p_feedback->>'category', 'other');
  v_stage := left(coalesce(nullif(p_feedback->>'stage_context', ''), 'settings'), 40);
  v_note := left(trim(coalesce(p_feedback->>'note', '')), 300);
  v_version := left(coalesce(nullif(p_feedback->>'app_version', ''), 'source'), 48);
  v_traffic := coalesce(nullif(p_feedback->>'traffic_class', ''), 'public_player');
  v_locale := coalesce(nullif(p_feedback->>'locale', ''), 'zh-Hant');

  if v_rating < 1 or v_rating > 5
    or v_category not in ('fun', 'ui', 'bug', 'difficulty', 'other')
    or v_traffic not in ('public_player', 'friends_playtest', 'internal')
    or v_locale not in ('zh-Hant', 'zh-Hans', 'en', 'ja', 'th', 'vi')
    or (v_anon_id is not null and v_anon_id !~ '^[a-f0-9]{32}$') then
    raise exception 'INVALID_FEEDBACK_FIELDS';
  end if;

  -- Everybody together (011): the check below only knows senders who name themselves.
  if public.playtest_intake_full('feedback') then
    return jsonb_build_object('ok', false, 'reason', 'RATE_LIMITED');
  end if;

  if v_anon_id is not null then
    select count(*) into v_recent
    from public.playtest_feedback
    where anon_player_id = v_anon_id
      and created_at > now() - interval '1 hour';
    if v_recent >= 5 then
      return jsonb_build_object('ok', false, 'reason', 'RATE_LIMITED');
    end if;
  end if;

  insert into public.playtest_feedback (
    event_id, anon_player_id, session_id, app_version, taipei_day,
    traffic_class, locale, rating, category, stage_context, note
  ) values (
    v_event_id, v_anon_id, v_session_id, v_version, v_day,
    v_traffic, v_locale, v_rating, v_category, v_stage, v_note
  )
  on conflict (event_id) do nothing;

  return jsonb_build_object('ok', true, 'event_id', v_event_id);
end;
$$;

grant execute on function public.ingest_playtest_events(jsonb) to anon, authenticated;
grant execute on function public.submit_playtest_feedback(jsonb) to anon, authenticated;

commit;
