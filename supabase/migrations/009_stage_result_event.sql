-- 009: the play-test tables accept `stage_result`, and the back office can read it per stage.
--
-- STAGE_RESULT_20261222. The game sends one row for every finished fight of the main line's 36 stages, only from
-- players who agreed to play analytics. Until this has run, ingest_playtest_events() skips those rows one by one;
-- every other event in the same batch is still stored.
--
-- No row is changed or removed, and no table is altered. It replaces one helper function and adds one read function
-- that only an entry in playtest_ops_admins can call. Run it once in the SQL editor (it is safe to run again).
-- Rerunning 002 puts the old list back: run 009 again after 002.
--
-- Check afterwards:
--   select public.playtest_event_name_allowed('stage_result');  -- true

begin;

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
    'tutorial_skip', 'screen_load_complete', 'load_error', 'stage_result'
  );
$$;

create or replace function public.get_playtest_stage_results(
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
  v_since date := (now() at time zone 'Asia/Taipei')::date - (v_days - 1);
  v_result jsonb;
begin
  if auth.uid() is null or not exists (
    select 1 from public.playtest_ops_admins where user_id = auth.uid()
  ) then
    raise exception 'OPS_ADMIN_REQUIRED';
  end if;

  select coalesce(jsonb_agg(to_jsonb(s) order by s.stage_id, s.tier_order), '[]'::jsonb) into v_result
  from (
    select
      params->>'stage_id' as stage_id,
      params->>'stage_tier' as stage_tier,
      array_position(array['NORMAL', 'HARD', 'HELL', 'APEX'], params->>'stage_tier') as tier_order,
      count(*) as fights,
      count(*) filter (where params->>'battle_outcome' = 'win') as wins,
      count(distinct anon_player_id) as players,
      count(distinct anon_player_id) filter (where params->>'battle_outcome' = 'win') as winners,
      percentile_cont(0.5) within group (order by (params->>'active_seconds')::numeric) as median_seconds
    from public.playtest_events
    where event_name = 'stage_result'
      and taipei_day >= v_since
      and (p_traffic_class = 'all' or traffic_class = p_traffic_class)
      and (p_app_version is null or p_app_version = '' or app_version = p_app_version)
      and params->>'stage_id' ~ '^[1-6]-[1-6]$'
      and params->>'stage_tier' in ('NORMAL', 'HARD', 'HELL', 'APEX')
      and params->>'active_seconds' ~ '^[0-9]{1,6}$'
    group by 1, 2
  ) s;

  return v_result;
end;
$$;

revoke all on function public.get_playtest_stage_results(text, text, int) from public, anon;
grant execute on function public.get_playtest_stage_results(text, text, int) to authenticated;

commit;
