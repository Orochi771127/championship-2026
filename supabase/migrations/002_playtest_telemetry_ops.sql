-- =============================================================================
-- Cyber Partner: Tournament — Phase 01 Web Playtest Telemetry & Ops Console
-- Migration: 002_playtest_telemetry_ops.sql (idempotent, additive to 001)
--
-- Security & Privacy Contract:
--   1. Anonymous clients (anon / authenticated) can ONLY write via strict
--      SECURITY DEFINER RPCs (ingest_playtest_events, submit_playtest_feedback)
--      with event-name allowlist, field checks, event_id idempotent dedup,
--      and per-player rate limiting.
--   2. Anonymous clients have ZERO SELECT/UPDATE/DELETE access to raw tables.
--   3. Only Owner/ops accounts listed in public.playtest_ops_admins may invoke
--      get_playtest_ops_dashboard().
--   4. Retention: raw events pruned after 180 days via prune_old_playtest_events().
-- =============================================================================

create table if not exists public.playtest_events (
  event_id uuid primary key,
  anon_player_id text not null check (anon_player_id ~ '^[a-f0-9]{32}$'),
  session_id uuid not null,
  app_version text not null check (char_length(app_version) between 1 and 48),
  event_name text not null check (char_length(event_name) between 1 and 40),
  event_ts timestamptz not null,
  taipei_day date not null,
  traffic_class text not null check (traffic_class in ('public_player', 'friends_playtest', 'internal')),
  player_origin text null check (player_origin is null or player_origin in ('new_after_consent', 'existing_save')),
  locale text not null default 'zh-Hant' check (locale in ('zh-Hant', 'zh-Hans', 'en', 'ja', 'th', 'vi')),
  display_mode text not null default 'browser' check (display_mode in ('browser', 'standalone')),
  device_class text not null default 'mobile' check (device_class in ('mobile', 'tablet', 'desktop')),
  params jsonb not null default '{}'::jsonb,
  received_at timestamptz not null default now()
);

create index if not exists idx_playtest_events_day_traffic on public.playtest_events (taipei_day, traffic_class);
create index if not exists idx_playtest_events_player_event on public.playtest_events (anon_player_id, event_name);
create index if not exists idx_playtest_events_session on public.playtest_events (session_id, event_ts);
create index if not exists idx_playtest_events_version on public.playtest_events (app_version, taipei_day);

create table if not exists public.playtest_feedback (
  event_id uuid primary key,
  anon_player_id text null check (anon_player_id is null or anon_player_id ~ '^[a-f0-9]{32}$'),
  session_id uuid null,
  app_version text not null default 'source' check (char_length(app_version) between 1 and 48),
  taipei_day date not null default ((now() at time zone 'Asia/Taipei')::date),
  traffic_class text not null default 'public_player' check (traffic_class in ('public_player', 'friends_playtest', 'internal')),
  locale text not null default 'zh-Hant' check (locale in ('zh-Hant', 'zh-Hans', 'en', 'ja', 'th', 'vi')),
  rating smallint not null check (rating between 1 and 5),
  category text not null check (category in ('fun', 'ui', 'bug', 'difficulty', 'other')),
  stage_context text not null default 'settings' check (char_length(stage_context) between 1 and 40),
  note text not null default '' check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);

create index if not exists idx_playtest_feedback_day on public.playtest_feedback (taipei_day desc, traffic_class);

create table if not exists public.playtest_ops_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text not null default '',
  granted_at timestamptz not null default now()
);

alter table public.playtest_events enable row level security;
alter table public.playtest_feedback enable row level security;
alter table public.playtest_ops_admins enable row level security;

-- Revoke direct table privileges from anon/authenticated; access only via RPCs.
revoke all on table public.playtest_events from anon, authenticated;
revoke all on table public.playtest_feedback from anon, authenticated;
revoke all on table public.playtest_ops_admins from anon, authenticated;

-- ---- Event allowlist helper ----
create or replace function public.playtest_event_name_allowed(p_name text)
returns boolean
language sql
immutable
as $$
  select p_name in (
    'game_open', 'new_game_start', 'egg_selected', 'first_hatch', 'tutorial_complete',
    'first_hunt_start', 'first_capture_success', 'first_evolution', 'first_battle_start',
    'first_battle_complete', 'core_loop_complete', 'second_battle_start', 'session_end',
    'save_success', 'save_error', 'runtime_error', 'feedback_submitted', 'purchase_interest',
    'analytics_consent', 'game_continue', 'page_view', 'mode_enter', 'mode_exit',
    'session_heartbeat', 'tutorial_offer', 'tutorial_begin', 'tutorial_progress',
    'tutorial_skip', 'screen_load_complete', 'load_error'
  );
$$;

-- ---- Anonymous batch event ingest (idempotent by event_id, rate-limited) ----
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

grant execute on function public.ingest_playtest_events(jsonb) to anon, authenticated;

-- ---- Anonymous player feedback ingest (idempotent, rate-limited, no PII) ----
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

grant execute on function public.submit_playtest_feedback(jsonb) to anon, authenticated;

-- ---- Privacy retention cleanup (180 days raw event TTL) ----
create or replace function public.prune_old_playtest_events(p_days int default 180)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days int := greatest(30, least(365, coalesce(p_days, 180)));
  v_deleted_events int := 0;
  v_deleted_feedback int := 0;
begin
  if auth.uid() is not null and not exists (
    select 1 from public.playtest_ops_admins where user_id = auth.uid()
  ) then
    raise exception 'OPS_ADMIN_REQUIRED';
  end if;
  delete from public.playtest_events where event_ts < now() - make_interval(days => v_days);
  get diagnostics v_deleted_events = row_count;
  delete from public.playtest_feedback where created_at < now() - make_interval(days => v_days);
  get diagnostics v_deleted_feedback = row_count;
  return jsonb_build_object('deleted_events', v_deleted_events, 'deleted_feedback', v_deleted_feedback);
end;
$$;

-- ---- Ops Console Admin Read RPC (All 10 KPI Panels; never fakes data) ----
create or replace function public.get_playtest_ops_dashboard(
  p_traffic_class text default 'public_player',
  p_app_version text default null,
  p_days int default 30
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_days int := greatest(1, least(180, coalesce(p_days, 30)));
  v_today date := (now() at time zone 'Asia/Taipei')::date;
  v_since date := v_today - (v_days - 1);
  v_result jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.playtest_ops_admins where user_id = auth.uid()
  ) then
    raise exception 'OPS_ADMIN_REQUIRED';
  end if;

  with scoped as (
    select *
    from public.playtest_events
    where taipei_day >= v_since
      and (p_traffic_class = 'all' or traffic_class = p_traffic_class)
      and (p_app_version is null or p_app_version = '' or app_version = p_app_version)
  ),
  player_first as (
    select
      anon_player_id,
      min(taipei_day) as first_day,
      bool_or(player_origin = 'existing_save') as is_existing_save,
      (array_agg(app_version order by event_ts asc))[1] as first_version
    from public.playtest_events
    where (p_traffic_class = 'all' or traffic_class = p_traffic_class)
    group by anon_player_id
  ),
  new_players as (
    select pf.*
    from player_first pf
    where pf.first_day >= v_since
      and not pf.is_existing_save
      and (p_app_version is null or p_app_version = '' or pf.first_version = p_app_version)
  ),
  sessions as (
    select
      anon_player_id,
      session_id,
      min(event_ts) as started_at,
      max(event_ts) as ended_at,
      min(taipei_day) as session_day,
      (array_agg(app_version order by event_ts asc))[1] as app_version,
      max(case when event_name in ('session_end', 'session_heartbeat')
        and (params->>'active_seconds') ~ '^\d+$'
        then (params->>'active_seconds')::int else 0 end) as reported_sec,
      least(1800, greatest(0, extract(epoch from (max(event_ts) - min(event_ts)))::int)) as span_sec,
      bool_or(event_name = 'session_heartbeat') as has_heartbeat,
      bool_or(event_name = 'session_end') as has_session_end,
      bool_or(event_name = 'runtime_error') as has_runtime_error
    from scoped
    group by anon_player_id, session_id
  ),
  first_sessions as (
    select distinct on (s.anon_player_id)
      s.anon_player_id,
      greatest(s.reported_sec, s.span_sec) as effective_sec,
      s.has_heartbeat,
      s.has_session_end
    from sessions s
    join new_players np on np.anon_player_id = s.anon_player_id
    order by s.anon_player_id, s.started_at asc
  ),
  funnel_counts as (
    select
      (select count(*) from new_players) as new_players,
      count(distinct case when s.event_name = 'new_game_start' then s.anon_player_id end) as new_game_start,
      count(distinct case when s.event_name = 'egg_selected' then s.anon_player_id end) as egg_selected,
      count(distinct case when s.event_name = 'first_hatch' then s.anon_player_id end) as first_hatch,
      count(distinct case when s.event_name = 'first_hunt_start' then s.anon_player_id end) as first_hunt_start,
      count(distinct case when s.event_name = 'first_capture_success' then s.anon_player_id end) as first_capture_success,
      count(distinct case when s.event_name = 'tutorial_complete' then s.anon_player_id end) as tutorial_complete,
      count(distinct case when s.event_name = 'first_battle_start' then s.anon_player_id end) as first_battle_start,
      count(distinct case when s.event_name = 'first_battle_complete' then s.anon_player_id end) as first_battle_complete,
      count(distinct case when s.event_name = 'core_loop_complete' then s.anon_player_id end) as core_loop_complete,
      count(distinct case when s.event_name = 'second_battle_start' then s.anon_player_id end) as second_battle_start,
      count(distinct case when s.event_name = 'first_evolution' then s.anon_player_id end) as first_evolution
    from scoped s
  ),
  cohorts as (
    select
      np.first_day as cohort_day,
      count(distinct np.anon_player_id) as cohort_size,
      (v_today >= np.first_day + 1) as d1_mature,
      (v_today >= np.first_day + 7) as d7_mature,
      count(distinct case when e.taipei_day = np.first_day + 1 then np.anon_player_id end) as d1_retained,
      count(distinct case when e.taipei_day = np.first_day + 7 then np.anon_player_id end) as d7_retained
    from new_players np
    left join public.playtest_events e
      on e.anon_player_id = np.anon_player_id
      and e.taipei_day in (np.first_day + 1, np.first_day + 7)
      and (p_traffic_class = 'all' or e.traffic_class = p_traffic_class)
    group by np.first_day
    order by np.first_day desc
  ),
  modes as (
    select
      params->>'game_mode' as game_mode,
      count(distinct anon_player_id) as unique_players,
      count(distinct session_id) as sessions,
      percentile_cont(0.5) within group (
        order by case when event_name = 'mode_exit' and (params->>'active_seconds') ~ '^\d+$'
          then (params->>'active_seconds')::numeric else null end
      ) as median_seconds
    from scoped
    where event_name in ('mode_enter', 'mode_exit')
      and params ? 'game_mode'
    group by params->>'game_mode'
    order by unique_players desc
  ),
  save_stats as (
    select
      count(*) filter (where event_name = 'save_success') as save_success,
      count(*) filter (where event_name = 'save_error') as save_error
    from scoped
  ),
  top_errors as (
    select
      event_name,
      coalesce(params->>'load_area', '-') as area,
      coalesce(params->>'error_code', 'OTHER') as error_code,
      count(*) as hits,
      count(distinct anon_player_id) as affected_players
    from scoped
    where event_name in ('runtime_error', 'save_error', 'load_error')
    group by event_name, coalesce(params->>'load_area', '-'), coalesce(params->>'error_code', 'OTHER')
    order by hits desc
    limit 12
  ),
  offers as (
    select
      coalesce(params->>'offer_id', 'unknown') as offer_id,
      count(*) as clicks,
      count(distinct anon_player_id) as unique_players
    from scoped
    where event_name = 'purchase_interest'
    group by coalesce(params->>'offer_id', 'unknown')
    order by unique_players desc
  ),
  fb_scoped as (
    select *
    from public.playtest_feedback
    where taipei_day >= v_since
      and (p_traffic_class = 'all' or traffic_class = p_traffic_class)
      and (p_app_version is null or p_app_version = '' or app_version = p_app_version)
  ),
  versions as (
    select
      s.app_version,
      count(distinct s.anon_player_id) as active_players,
      count(distinct np.anon_player_id) as new_players,
      count(distinct case when s.event_name = 'tutorial_complete' then s.anon_player_id end) as tutorial_complete,
      count(distinct case when s.event_name = 'core_loop_complete' then s.anon_player_id end) as core_loop_complete,
      count(distinct case when s.event_name = 'runtime_error' then s.session_id end) as error_sessions,
      count(distinct s.session_id) as total_sessions,
      count(*) filter (where s.event_name = 'save_success') as save_ok,
      count(*) filter (where s.event_name = 'save_error') as save_err
    from public.playtest_events s
    left join new_players np on np.anon_player_id = s.anon_player_id and np.first_version = s.app_version
    where s.taipei_day >= v_since
      and (p_traffic_class = 'all' or s.traffic_class = p_traffic_class)
    group by s.app_version
    order by active_players desc
  )
  select jsonb_build_object(
    'generated_at', now(),
    'window_days', v_days,
    'traffic_class', p_traffic_class,
    'app_version', p_app_version,
    'overview', jsonb_build_object(
      'new_players', (select count(*) from new_players),
      'active_players', (select count(distinct anon_player_id) from scoped),
      'dau_today', (select count(distinct anon_player_id) from scoped where taipei_day = v_today),
      'wau_7d', (select count(distinct anon_player_id) from scoped where taipei_day >= v_today - 6),
      'total_sessions', (select count(*) from sessions),
      'total_events', (select count(*) from scoped)
    ),
    'first_session', (
      select jsonb_build_object(
        'sample_size', count(*),
        'median_active_seconds', percentile_cont(0.5) within group (order by effective_sec),
        'heartbeat_coverage_rate', case when count(*) > 0 then round(avg(case when has_heartbeat or has_session_end then 1.0 else 0.0 end)::numeric, 4) else null end
      ) from first_sessions
    ),
    'funnel', (select to_jsonb(funnel_counts) from funnel_counts),
    'retention_cohorts', coalesce((select jsonb_agg(to_jsonb(cohorts)) from cohorts), '[]'::jsonb),
    'mode_usage', coalesce((select jsonb_agg(to_jsonb(modes)) from modes), '[]'::jsonb),
    'stability', jsonb_build_object(
      'total_sessions', (select count(*) from sessions),
      'sessions_with_runtime_error', (select count(*) from sessions where has_runtime_error),
      'save_success', (select save_success from save_stats),
      'save_error', (select save_error from save_stats),
      'top_errors', coalesce((select jsonb_agg(to_jsonb(top_errors)) from top_errors), '[]'::jsonb)
    ),
    'monetization_interest', coalesce((select jsonb_agg(to_jsonb(offers)) from offers), '[]'::jsonb),
    'feedback', jsonb_build_object(
      'total_count', (select count(*) from fb_scoped),
      'avg_rating', (select round(avg(rating)::numeric, 2) from fb_scoped),
      'recent', coalesce((
        select jsonb_agg(jsonb_build_object(
          'taipei_day', taipei_day, 'rating', rating, 'category', category,
          'stage_context', stage_context, 'note', note, 'app_version', app_version, 'locale', locale
        ) order by created_at desc)
        from (select * from fb_scoped order by created_at desc limit 50) recent_rows
      ), '[]'::jsonb)
    ),
    'version_comparison', coalesce((select jsonb_agg(to_jsonb(versions)) from versions), '[]'::jsonb),
    'available_versions', coalesce((select jsonb_agg(distinct app_version) from public.playtest_events where taipei_day >= v_since), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.prune_old_playtest_events(int) from public, anon, authenticated;
revoke all on function public.get_playtest_ops_dashboard(text, text, int) from public, anon;
grant execute on function public.get_playtest_ops_dashboard(text, text, int) to authenticated;
