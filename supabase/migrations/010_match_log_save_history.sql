-- 010: online matches leave a record, cloud saves keep earlier copies, and the back office can read the matches.
--
-- SERVER_RECORDS_20261224 (Owner 2026-12-24).
-- Needs 001, 002 and 004. It adds three tables, triggers and functions; no existing table is altered. The only existing rows
-- it changes are statistics from before the opening: they get the label "internal" (section 3). Safe to run again.
--
--   1. online_match_log          one row per side of every online match (3v3 by room number, auto battle by room number).
--   2. tamer_cloud_save_history  at most two earlier copies of a cloud save, out of the player's sight: yesterday's, and the
--                                one another device replaced. The Free plan has no backups, and an upload replaces the
--                                only copy there was.
--   3. ops_own_people            the team's own browsers and accounts, so that nobody takes our tests for players.
--   4. get_ops_online_matches    the back office's search and figures; playtest_ops_admins only.
--      get_ops_player_activity   one line per player who agreed to the statistics (with the 8 characters the game shows), and how many
--                                accounts are empty: who really plays, who only looked, who keeps starting again.
--   5. Daily clean-up at 03:17 Taipei, when pg_cron can be switched on: records older than 180 days, dead rooms.
--
-- A trigger that fails only writes a warning: a record is never worth a lost result or a refused save.
--
-- Undo: drop triggers pvp_matches_log on pvp_matches, tamer_cloud_saves_keep and tamer_cloud_saves_forget on tamer_cloud_saves,
--   tamer_profiles_forget on tamer_profiles, playtest_events_own on playtest_events, playtest_feedback_own on playtest_feedback;
--   select cron.unschedule('championship-prune-records'), cron.unschedule('championship-expire-rooms');

begin;

-- ---------------------------------------------------------------------------
-- 1. Online matches
-- ---------------------------------------------------------------------------
create table if not exists public.online_match_log (
  match_key   text not null check (match_key ~ '^(a3|ab):[0-9a-z-]{6,60}$'),
  side        smallint not null check (side in (0, 1)),
  mode        text not null check (mode in ('arena_3v3', 'auto_battle')),
  user_id     uuid references auth.users (id) on delete cascade, -- null: 3v3 needs no account
  outcome     text not null check (outcome in ('win', 'lose', 'draw', 'none')), -- what this side reported
  end_reason  text not null check (end_reason in ('KO', 'TIME', 'GIVE_UP', 'LEFT', 'LOST', 'LOAD', 'END', 'DISPUTED', 'UNREPORTED')),
  seconds     integer check (seconds between 0 and 7200),
  team        text[] not null default '{}' check (cardinality(team) <= 5),
  rival_team  text[] not null default '{}' check (cardinality(rival_team) <= 5),
  app_version text not null default '' check (char_length(app_version) <= 48),
  created_at  timestamptz not null default now(),
  primary key (match_key, side)
);
create index if not exists online_match_log_created_idx on public.online_match_log (created_at desc);
create index if not exists online_match_log_user_idx on public.online_match_log (user_id, created_at desc);
alter table public.online_match_log enable row level security;
revoke all on public.online_match_log from public, anon, authenticated;

-- 3v3: the room server knows no accounts, so each side reports its own row. A statistic and a help for support, not a
-- referee: two rows that contradict each other are shown as such.
create or replace function public.log_arena_match(
  p_match_key text, p_side int, p_outcome text, p_end_reason text, p_seconds int,
  p_team text[], p_rival_team text[], p_app_version text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_team text[] := coalesce(p_team, '{}');
  v_rival text[] := coalesce(p_rival_team, '{}');
begin
  if coalesce(p_match_key, '') !~ '^a3:[0-9a-z-]{6,60}$' or p_side is null or p_side not in (0, 1)
    or coalesce(p_outcome, '') not in ('win', 'lose', 'draw')
    or coalesce(p_end_reason, '') not in ('KO', 'TIME', 'GIVE_UP', 'LEFT', 'LOST', 'LOAD')
    or cardinality(v_team) > 3 or cardinality(v_rival) > 3
    or exists (select 1 from unnest(v_team || v_rival) as t(id) where t.id is null or t.id !~ '^[a-z0-9-]{1,48}$') then
    return jsonb_build_object('ok', false, 'reason', 'INVALID_MATCH');
  end if;
  -- One player: 60 an hour. Everybody without an account together: 300 an hour, so that a script cannot fill the database.
  if (select count(*) from public.online_match_log l where l.created_at > now() - interval '1 hour' and l.user_id is not distinct from v_uid
      and l.mode = 'arena_3v3') >= (case when v_uid is null then 300 else 60 end) then
    return jsonb_build_object('ok', false, 'reason', 'TOO_MANY');
  end if;
  insert into public.online_match_log (match_key, side, mode, user_id, outcome, end_reason, seconds, team, rival_team, app_version)
    values (p_match_key, p_side, 'arena_3v3', v_uid, p_outcome, p_end_reason, least(7200, greatest(0, coalesce(p_seconds, 0))),
      v_team, v_rival, left(coalesce(p_app_version, ''), 48))
    on conflict (match_key, side) do nothing;
  return jsonb_build_object('ok', true);
end;
$$;

-- Auto battle: the room row already holds what both sides reported and is deleted a day later. Kept here when it ends.
create or replace function public.online_match_outcome(p_result jsonb, p_user uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_result is null then 'none' when nullif(p_result ->> 'winnerId', '') is null then 'draw'
    when p_result ->> 'winnerId' = p_user::text then 'win' else 'lose' end;
$$;

create or replace function public.log_auto_battle_match()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- What a side says about the end: GIVE_UP, or PEER_GONE for a friend who was away too long.
  v_said text[] := array[new.host_result ->> 'reason', new.guest_result ->> 'reason'];
  v_reason text := case when new.status = 'disputed' then 'DISPUTED' when 'GIVE_UP' = any (v_said) then 'GIVE_UP'
    when 'PEER_GONE' = any (v_said) then 'LEFT' when new.status = 'finished' then 'END' else 'UNREPORTED' end;
  v_seconds int;
begin
  -- set_pvp_ready gives a starting battle 30 minutes, so its start is 30 minutes before it would expire.
  if new.status <> 'expired' then
    v_seconds := least(7200, greatest(0, extract(epoch from now() - (old.expires_at - interval '30 minutes'))::int));
  end if;
  insert into public.online_match_log (match_key, side, mode, user_id, outcome, end_reason, seconds)
    values ('ab:' || new.id::text, 0, 'auto_battle', new.host_id, public.online_match_outcome(new.host_result, new.host_id), v_reason, v_seconds),
           ('ab:' || new.id::text, 1, 'auto_battle', new.guest_id, public.online_match_outcome(new.guest_result, new.guest_id), v_reason, v_seconds)
    on conflict (match_key, side) do nothing;
  return null;
exception when others then
  raise warning 'online_match_log skipped: %', sqlerrm;
  return null;
end;
$$;

drop trigger if exists pvp_matches_log on public.pvp_matches;
create trigger pvp_matches_log after update of status on public.pvp_matches
  for each row when (old.status = 'playing' and new.status in ('finished', 'disputed', 'expired') and new.guest_id is not null)
  execute function public.log_auto_battle_match();

-- ---------------------------------------------------------------------------
-- 2. Earlier copies of a cloud save
-- ---------------------------------------------------------------------------
create table if not exists public.tamer_cloud_save_history (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  -- day: the last save of an earlier day; replaced: overwritten from another device, by an older game or by another game. One of each is kept.
  kind            text not null check (kind in ('day', 'replaced')),
  server_revision integer not null,
  content_sha256  text not null,
  game_revision   integer not null,
  save_schema     text not null default '',
  summary_json    jsonb not null default '{}'::jsonb,
  payload         text not null,
  device_label    text not null default '',
  saved_at        timestamptz not null,
  kept_at         timestamptz not null default now()
);
create index if not exists tamer_cloud_save_history_user_idx on public.tamer_cloud_save_history (user_id, kind, id desc);
alter table public.tamer_cloud_save_history enable row level security;
revoke all on public.tamer_cloud_save_history from public, anon, authenticated;

create or replace function public.keep_cloud_save_copy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_kind text; v_other_game boolean := false;
begin
  begin -- flags.saveId is the game's own fixed id: two games on two computers can carry the same device label
    v_other_game := (old.payload::jsonb #>> '{flags,saveId}') is distinct from (new.payload::jsonb #>> '{flags,saveId}');
  exception when others then v_other_game := false; end;
  v_kind := case when v_other_game or new.game_revision < old.game_revision or new.device_label is distinct from old.device_label then 'replaced'
    when (old.updated_at at time zone 'Asia/Taipei')::date <> (now() at time zone 'Asia/Taipei')::date then 'day' end;
  if v_kind is null then return null; end if;
  insert into public.tamer_cloud_save_history (user_id, kind, server_revision, content_sha256, game_revision, save_schema, summary_json, payload, device_label, saved_at)
    values (old.user_id, v_kind, old.server_revision, old.content_sha256, old.game_revision, old.save_schema, old.summary_json, old.payload, old.device_label, old.updated_at);
  delete from public.tamer_cloud_save_history h where h.id in (
    select k.id from public.tamer_cloud_save_history k where k.user_id = old.user_id and k.kind = v_kind
      order by k.id desc offset 1);
  return null;
exception when others then
  raise warning 'cloud save copy skipped: %', sqlerrm;
  return null;
end;
$$;

drop trigger if exists tamer_cloud_saves_keep on public.tamer_cloud_saves;
create trigger tamer_cloud_saves_keep after update of payload on public.tamer_cloud_saves
  for each row when (old.content_sha256 is distinct from new.content_sha256)
  execute function public.keep_cloud_save_copy();

-- "Delete my online data" (delete_my_online_data) and a hand-made deletion take the copies and the matches along.
create or replace function public.forget_player_records()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.tamer_cloud_save_history where user_id = old.user_id;
  if tg_table_name = 'tamer_profiles' then delete from public.online_match_log where user_id = old.user_id; end if;
  return null;
end;
$$;
drop trigger if exists tamer_cloud_saves_forget on public.tamer_cloud_saves;
create trigger tamer_cloud_saves_forget after delete on public.tamer_cloud_saves
  for each row execute function public.forget_player_records();
drop trigger if exists tamer_profiles_forget on public.tamer_profiles;
create trigger tamer_profiles_forget after delete on public.tamer_profiles
  for each row execute function public.forget_player_records();

-- Support, from the SQL editor only. List first:
--   select h.id, h.kind, h.saved_at, h.device_label, h.summary_json from public.tamer_cloud_save_history h
--     join public.tamer_profiles p using (user_id) where p.tamer_code = '123456789' order by h.id desc;
-- then put one back. The copy it replaces is kept as well, and the player's device asks which save to use.
create or replace function public.restore_cloud_save_copy(p_tamer_code text, p_history_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_copy public.tamer_cloud_save_history; v_revision int;
begin
  select h.* into v_copy from public.tamer_cloud_save_history h join public.tamer_profiles p on p.user_id = h.user_id
    where h.id = p_history_id and p.tamer_code = regexp_replace(coalesce(p_tamer_code, ''), '[^0-9]', '', 'g');
  if not found then return jsonb_build_object('ok', false, 'reason', 'COPY_NOT_FOUND'); end if;
  update public.tamer_cloud_saves set server_revision = server_revision + 1, content_sha256 = v_copy.content_sha256, game_revision = v_copy.game_revision,
    save_schema = v_copy.save_schema, summary_json = v_copy.summary_json, payload = v_copy.payload, device_label = 'support'
    where user_id = v_copy.user_id returning server_revision into v_revision;
  return jsonb_build_object('ok', v_revision is not null, 'serverRevision', v_revision, 'savedAt', v_copy.saved_at);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Test accounts, kept apart from players (Owner 2026-12-24)
-- ---------------------------------------------------------------------------
-- The statistics count players from this moment on. To move the opening, change the time and run this function again.
create or replace function public.championship_opened_at()
returns timestamptz language sql stable set search_path = '' as $$ select timestamptz '2026-12-24 12:00:00+08' $$;

create table if not exists public.ops_own_people (
  id             bigint generated always as identity primary key,
  anon_player_id text unique check (anon_player_id ~ '^[a-f0-9]{32}$'),
  user_id        uuid unique references auth.users (id) on delete cascade,
  note           text not null default '' check (char_length(note) <= 60),
  added_at       timestamptz not null default now(),
  check (num_nonnulls(anon_player_id, user_id) = 1)
);
alter table public.ops_own_people enable row level security;
revoke all on public.ops_own_people from public, anon, authenticated;

-- A browser on the list: what it sent before counts as internal too, and as a player again when it is taken off -- but never
-- what it sent before the opening.
create or replace function public.relabel_own_browser()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.playtest_events set traffic_class = 'internal' where anon_player_id = new.anon_player_id and traffic_class <> 'internal';
    update public.playtest_feedback set traffic_class = 'internal' where anon_player_id = new.anon_player_id and traffic_class <> 'internal';
  else
    update public.playtest_events set traffic_class = 'public_player' where anon_player_id = old.anon_player_id and received_at >= public.championship_opened_at();
    update public.playtest_feedback set traffic_class = 'public_player' where anon_player_id = old.anon_player_id and created_at >= public.championship_opened_at();
  end if;
  return null;
end;
$$;
drop trigger if exists ops_own_people_relabel on public.ops_own_people;
create trigger ops_own_people_relabel after insert or delete on public.ops_own_people
  for each row execute function public.relabel_own_browser();

-- New statistics: ours when the browser is on the list, and nobody's visit counts before the opening. Somebody who waits for
-- the opening is not put on the list: from that moment on the visits count.
create or replace function public.label_own_statistics()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if now() < public.championship_opened_at() or exists (select 1 from public.ops_own_people o where o.anon_player_id = new.anon_player_id) then
    new.traffic_class := 'internal';
  end if;
  return new;
exception when others then
  raise warning 'own label skipped: %', sqlerrm;
  return new;
end;
$$;
drop trigger if exists playtest_events_own on public.playtest_events;
create trigger playtest_events_own before insert on public.playtest_events for each row execute function public.label_own_statistics();
drop trigger if exists playtest_feedback_own on public.playtest_feedback;
create trigger playtest_feedback_own before insert on public.playtest_feedback for each row execute function public.label_own_statistics();

-- Everybody who was here when this ran the first time was testing. Later runs leave the list as the back office made it.
do $$
begin
  if exists (select 1 from public.ops_own_people) then return; end if;
  insert into public.ops_own_people (user_id, note) select u.id, '開服前來過' from auth.users u order by u.created_at;
  insert into public.ops_own_people (anon_player_id, note)
    select e.anon_player_id, '開服前來過' from public.playtest_events e
      group by e.anon_player_id order by max(e.received_at);
end $$;

create or replace function public.is_own_account(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.ops_own_people o where o.user_id = p_user)
    or exists (select 1 from public.playtest_ops_admins a where a.user_id = p_user);
$$;

-- The back office marks one: the 8 characters under Settings → Data & Account, or a 9-digit tamer code.
create or replace function public.ops_mark_own(p_code text, p_own boolean default true)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text := lower(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g'));
  v_user uuid; v_browsers text[]; v_kind text;
begin
  if auth.uid() is null or not exists (select 1 from public.playtest_ops_admins a where a.user_id = auth.uid()) then
    raise exception 'OPS_ADMIN_REQUIRED';
  end if;
  if v_code ~ '^[0-9]{9}$' then
    v_kind := 'account';
    select p.user_id into v_user from public.tamer_profiles p where p.tamer_code = v_code;
    if v_user is null then return jsonb_build_object('ok', false, 'reason', 'TAMER_NOT_FOUND'); end if;
    if p_own then insert into public.ops_own_people (user_id, note) values (v_user, '後台標記') on conflict do nothing;
    else delete from public.ops_own_people where user_id = v_user; end if;
  elsif v_code ~ '^[a-f0-9]{8}$' or v_code ~ '^[a-f0-9]{32}$' then
    v_kind := 'browser';
    select array_agg(distinct e.anon_player_id) into v_browsers from public.playtest_events e where left(e.anon_player_id, length(v_code)) = v_code;
    if v_browsers is null then return jsonb_build_object('ok', false, 'reason', 'BROWSER_NOT_FOUND'); end if;
    if cardinality(v_browsers) > 1 then return jsonb_build_object('ok', false, 'reason', 'MORE_THAN_ONE'); end if;
    if p_own then insert into public.ops_own_people (anon_player_id, note) values (v_browsers[1], '後台標記') on conflict do nothing;
    else delete from public.ops_own_people where anon_player_id = v_browsers[1]; end if;
  else
    return jsonb_build_object('ok', false, 'reason', 'BAD_CODE');
  end if;
  -- An account that runs the back office stays ours whatever was asked.
  return jsonb_build_object('ok', true, 'kind', v_kind, 'own', p_own or public.is_own_account(v_user));
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Back office: find a match, and what the matches say together
-- ---------------------------------------------------------------------------
create or replace function public.get_ops_online_matches(
  p_days int default 30, p_mode text default null, p_tamer_code text default null, p_limit int default 50
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since timestamptz := now() - make_interval(days => greatest(1, least(180, coalesce(p_days, 30))));
  v_limit int := greatest(1, least(200, coalesce(p_limit, 50)));
  v_code text := regexp_replace(coalesce(p_tamer_code, ''), '[^0-9]', '', 'g');
  v_user uuid;
  v_result jsonb;
begin
  if auth.uid() is null or not exists (select 1 from public.playtest_ops_admins a where a.user_id = auth.uid()) then
    raise exception 'OPS_ADMIN_REQUIRED';
  end if;
  if v_code <> '' then
    select p.user_id into v_user from public.tamer_profiles p where p.tamer_code = v_code;
    if v_user is null then return jsonb_build_object('ok', false, 'reason', 'TAMER_NOT_FOUND'); end if;
  end if;

  with sides as (
    select l.*, coalesce(public.is_own_account(l.user_id), false) as own from public.online_match_log l
    where l.created_at >= v_since and (coalesce(p_mode, '') = '' or l.mode = p_mode)
      and (v_user is null or exists (select 1 from public.online_match_log m where m.match_key = l.match_key and m.user_id = v_user))
  ), matches as (
    select s.match_key, min(s.created_at) < public.championship_opened_at() or bool_and(s.own) as own, min(s.mode) as mode, min(s.created_at) as at, max(s.seconds) as seconds, count(*) as sides,
      -- A side that lost its line says LOST whatever the other one saw: the better informed word comes first.
      (array_agg(s.end_reason order by array_position(array['DISPUTED', 'UNREPORTED', 'LOAD', 'GIVE_UP', 'LEFT', 'LOST', 'TIME', 'KO', 'END'], s.end_reason)))[1] as end_reason,
      -- Two sides that do not fit together: both won, both lost, or a draw against a result.
      bool_or(s.outcome <> 'none') and count(*) filter (where s.outcome <> 'none') = 2
        and not (count(*) filter (where s.outcome = 'draw') = 2
          or (count(*) filter (where s.outcome = 'win') = 1 and count(*) filter (where s.outcome = 'lose') = 1)) as contradicts
    from sides s group by s.match_key
  ), counted as ( -- the figures leave our own matches out, unless one player was asked for
    select * from matches m where v_user is not null or not m.own
  )
  select jsonb_build_object(
    'ok', true, 'generated_at', now(), 'days', greatest(1, least(180, coalesce(p_days, 30))), 'mode', nullif(p_mode, ''), 'tamer_code', nullif(v_code, ''),
    'own_matches', (select count(*) from matches m where m.own),
    'summary', coalesce((select jsonb_agg(to_jsonb(x) order by x.mode) from (
      select m.mode, count(*) as matches,
        count(*) filter (where m.end_reason in ('KO', 'TIME', 'END')) as played_out,
        count(*) filter (where m.end_reason = 'GIVE_UP') as given_up,
        count(*) filter (where m.end_reason in ('LEFT', 'LOST', 'UNREPORTED')) as broken_off,
        count(*) filter (where m.end_reason = 'LOAD') as load_failed,
        count(*) filter (where m.contradicts or m.end_reason = 'DISPUTED') as contradicting,
        percentile_cont(0.5) within group (order by m.seconds) as median_seconds,
        (select count(distinct s.user_id) from sides s join counted c using (match_key) where s.mode = m.mode and (v_user is not null or not s.own)) as players
      from counted m group by m.mode) x), '[]'::jsonb),
    'by_hour', coalesce((select jsonb_agg(to_jsonb(x) order by x.hour) from (
      select extract(hour from m.at at time zone 'Asia/Taipei')::int as hour, count(*) as matches from counted m group by 1) x), '[]'::jsonb),
    'partners', coalesce((select jsonb_agg(to_jsonb(x) order by x.used desc, x.partner) from (
      select s.mode, t.id as partner, count(*) as used, count(*) filter (where s.outcome = 'win') as wins, count(*) filter (where s.outcome = 'lose') as losses
      from sides s join counted c using (match_key) cross join lateral unnest(s.team) as t(id)
      where s.end_reason in ('KO', 'TIME', 'END') and (v_user is null or s.user_id = v_user)
      group by s.mode, t.id order by used desc, t.id limit 40) x), '[]'::jsonb),
    'matches', coalesce((select jsonb_agg(jsonb_build_object('match_key', m.match_key, 'mode', m.mode, 'at', m.at, 'seconds', m.seconds,
        'end_reason', m.end_reason, 'contradicts', m.contradicts, 'own', m.own, 'sides', (
          select jsonb_agg(jsonb_build_object('side', s.side, 'own', s.own, 'tamer_code', p.tamer_code, 'tamer_name', p.tamer_name, 'outcome', s.outcome,
            'end_reason', s.end_reason, 'team', s.team, 'rival_team', s.rival_team, 'app_version', s.app_version) order by s.side)
          from sides s left join public.tamer_profiles p on p.user_id = s.user_id where s.match_key = m.match_key)) order by m.at desc)
      from (select * from matches order by at desc limit v_limit) m), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

-- Who really plays. The kinds (regular, real, restarting, tried, glanced) and their lines live in tools/ops-console/opsReport.js.
create or replace function public.get_ops_player_activity(p_traffic_class text default 'public_player', p_app_version text default null, p_days int default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since date := (now() at time zone 'Asia/Taipei')::date - (greatest(1, least(180, coalesce(p_days, 30))) - 1);
begin
  if auth.uid() is null or not exists (select 1 from public.playtest_ops_admins a where a.user_id = auth.uid()) then
    raise exception 'OPS_ADMIN_REQUIRED';
  end if;
  return jsonb_build_object(
    'ok', true, 'generated_at', now(), 'opened_at', public.championship_opened_at(),
    'database_mb', pg_database_size(current_database()) / 1048576,
    'own', jsonb_build_object('browsers', (select count(o.anon_player_id) from public.ops_own_people o), 'accounts', (select count(o.user_id) from public.ops_own_people o),
      'list', coalesce((select jsonb_agg(jsonb_build_object('kind', case when x.user_id is null then 'browser' else 'account' end,
          'code', coalesce(left(x.anon_player_id, 8), x.tamer_code), 'note', x.note, 'added_at', x.added_at) order by x.id desc)
        from (select o.*, p.tamer_code from public.ops_own_people o left join public.tamer_profiles p on p.user_id = o.user_id
          where o.anon_player_id is not null or o.note <> '開服前來過' order by o.id desc limit 60) x), '[]'::jsonb)),
    'players', coalesce((select jsonb_agg(to_jsonb(x)) from (
      select left(e.anon_player_id, 8) as code, min(e.device_class) as device, bool_or(e.display_mode = 'standalone') as installed, max(substring(e.params ->> 'page_location' from '^https?://([^/?]+)')) as site, min(e.taipei_day) as first_day, max(e.taipei_day) as last_day, count(distinct e.taipei_day) as days, count(distinct e.session_id) as sessions,
        count(*) filter (where e.event_name = 'session_heartbeat') as minutes, count(*) filter (where e.event_name = 'new_game_start') as new_games,
        min(e.player_origin) as origin,
        coalesce(array_agg(distinct e.event_name) filter (where e.event_name in ('first_hatch', 'first_hunt_start', 'first_capture_success', 'first_battle_start',
          'first_battle_complete', 'first_evolution', 'core_loop_complete', 'second_battle_start')), '{}') as reached
      from public.playtest_events e
      where e.taipei_day >= v_since and (coalesce(p_traffic_class, 'all') = 'all' or e.traffic_class = p_traffic_class)
        and (coalesce(p_app_version, '') = '' or e.app_version = p_app_version)
      group by e.anon_player_id order by max(e.taipei_day) desc limit 5000) x), '[]'::jsonb),
    'accounts', (select jsonb_build_object('own', (select count(*) from public.ops_own_people o where o.user_id is not null), 'linked', count(*) filter (where not g.is_anonymous), 'guests', count(*) filter (where g.is_anonymous),
        'with_save', count(*) filter (where g.has_save),
        'empty_guests', count(*) filter (where g.is_anonymous and not g.has_save and not g.has_played and g.created_at < now() - interval '1 hour' and g.seen_at - g.created_at < interval '10 minutes'))
      from (select coalesce(u.is_anonymous, false) as is_anonymous, u.created_at, s.user_id is not null as has_save,
          coalesce(p.last_seen_at, u.last_sign_in_at, u.created_at) as seen_at,
          exists (select 1 from public.online_match_log l where l.user_id = u.id) or exists (select 1 from public.pvp_matches m where u.id in (m.host_id, m.guest_id))
            or exists (select 1 from public.friendships f where u.id in (f.requester_id, f.addressee_id)) as has_played
        from auth.users u left join public.tamer_profiles p on p.user_id = u.id left join public.tamer_cloud_saves s on s.user_id = u.id
        where u.created_at >= v_since::timestamp at time zone 'Asia/Taipei' and not public.is_own_account(u.id)) g)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Who may call what (new functions in public start out callable by everybody)
-- ---------------------------------------------------------------------------
revoke all on function public.log_arena_match(text, int, text, text, int, text[], text[], text), public.online_match_outcome(jsonb, uuid),
  public.log_auto_battle_match(), public.keep_cloud_save_copy(), public.forget_player_records(),
  public.restore_cloud_save_copy(text, bigint), public.get_ops_online_matches(int, text, text, int),
  public.get_ops_player_activity(text, text, int), public.championship_opened_at(), public.relabel_own_browser(), public.label_own_statistics(),
  public.is_own_account(uuid), public.ops_mark_own(text, boolean) from public, anon, authenticated;
grant execute on function public.log_arena_match(text, int, text, text, int, text[], text[], text) to anon, authenticated;
grant execute on function public.get_ops_online_matches(int, text, text, int), public.get_ops_player_activity(text, text, int),
  public.ops_mark_own(text, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Daily clean-up. The privacy page promises 180 days for the play records; until now nobody ran that by itself.
-- ---------------------------------------------------------------------------
do $$
begin
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('championship-prune-records', '17 19 * * *', $job$
    select public.prune_old_playtest_events(180);
    delete from public.online_match_log where created_at < now() - interval '180 days';
    delete from cron.job_run_details where end_time < now() - interval '7 days';
  $job$);
  perform cron.schedule('championship-expire-rooms', '*/10 * * * *', $job$
    update public.pvp_matches set status = 'expired' where status in ('open','joined','ready','playing') and expires_at < now();
    delete from public.pvp_matches where status in ('finished','disputed','expired','cancelled') and updated_at < now() - interval '1 day';
  $job$);
exception when others then
  raise notice 'pg_cron schedule skipped (%).', sqlerrm;
end $$;

commit;
