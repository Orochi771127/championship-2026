-- 004：連線功能加固（2026-12-17 程式碼審查）。
-- 在 001、003 之後執行；可以重複執行。只收緊權限與補檢查，不刪任何玩家的名片、存檔或好友。
--
-- 1. 首次綁定禮包還沒開放：伺服器端也關掉（之前只有遊戲畫面不顯示）。
-- 2. 雲端存檔與好友只能透過函式寫入，不能直接改資料表。
-- 3. 房號一律 6 碼；亂猜房號、亂猜引繼碼有次數上限，而且刪除資料也清不掉計數。
-- 4. 結束的房間會被清掉；每人每小時最多開 30 間。
-- 5. 已結束的房間不能再被改回「對戰中」，結果也不能事後改。
-- 6. 兌換引繼碼不再先覆蓋自己的雲端存檔：玩家選了「用這份」之後才由遊戲上傳。

begin;

-- ---------------------------------------------------------------------------
-- 1. 禮包：開放那天再 grant 回來（grant execute on function public.claim_bind_reward(text) to authenticated;）
-- ---------------------------------------------------------------------------
revoke execute on function public.claim_bind_reward(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. 資料表直接寫入權限
-- ---------------------------------------------------------------------------
revoke insert, update, delete on public.tamer_cloud_saves from authenticated;
revoke insert on public.friendships from authenticated;
-- Supabase 預設把新資料表的全部權限給登入者；清空（TRUNCATE）不受 RLS 管，雖然 API 碰不到，還是收掉。
revoke truncate, references, trigger on public.tamer_profiles, public.tamer_cloud_saves, public.friendships, public.pvp_matches, public.bind_reward_claims
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. 猜錯次數：放在玩家碰不到、delete_my_online_data 也不會清的表
-- ---------------------------------------------------------------------------
create table if not exists public.player_throttles (
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('transfer_redeem', 'room_join')),
  failures   integer not null default 0,
  window_at  timestamptz not null default now(),
  primary key (user_id, kind)
);
alter table public.player_throttles enable row level security;
revoke all on public.player_throttles from public, anon, authenticated;

-- 現在是否被擋。
create or replace function public.championship_throttled(p_kind text, p_limit int)
returns boolean
language sql
security definer
stable
set search_path = ''
as $$
  select exists (select 1 from public.player_throttles t
    where t.user_id = auth.uid() and t.kind = p_kind and t.failures >= p_limit and t.window_at > now() - interval '10 minutes');
$$;

-- 記一次失敗（10 分鐘一個視窗）。
create or replace function public.championship_throttle_miss(p_kind text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.player_throttles (user_id, kind, failures, window_at) values (auth.uid(), p_kind, 1, now())
  on conflict (user_id, kind) do update set
    failures = case when public.player_throttles.window_at <= now() - interval '10 minutes' then 1 else public.player_throttles.failures + 1 end,
    window_at = case when public.player_throttles.window_at <= now() - interval '10 minutes' then now() else public.player_throttles.window_at end;
$$;
revoke all on function public.championship_throttled(text, int) from public, anon, authenticated;
revoke all on function public.championship_throttle_miss(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. 房間
-- ---------------------------------------------------------------------------
create index if not exists pvp_matches_updated_idx on public.pvp_matches (updated_at);

create or replace function public.create_pvp_room(p_invite_code text, p_code_length int default 4, p_mode text default 'room')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_row public.pvp_matches;
  v_try int := 0;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if p_invite_code is null or octet_length(p_invite_code) > 50000 then return jsonb_build_object('ok', false, 'reason', 'INVITE_CODE_REQUIRED'); end if;
  -- 過期房自動收掉；結束超過一小時的房間刪掉（自己的），超過一天的全部刪掉。
  update public.pvp_matches set status = 'expired' where host_id = v_uid and status in ('open', 'joined', 'ready', 'playing') and expires_at < now();
  delete from public.pvp_matches
    where status in ('finished', 'disputed', 'expired', 'cancelled')
      and ((host_id = v_uid and updated_at < now() - interval '1 hour') or updated_at < now() - interval '1 day');
  -- 每人最多 3 個活房，每小時最多開 30 間。
  if (select count(*) from public.pvp_matches where host_id = v_uid and status in ('open', 'joined', 'ready', 'playing')) >= 3
     or (select count(*) from public.pvp_matches where host_id = v_uid and created_at > now() - interval '1 hour') >= 30 then
    return jsonb_build_object('ok', false, 'reason', 'TOO_MANY_OPEN_ROOMS');
  end if;
  loop
    -- 一律 6 碼（p_code_length 只為了相容舊版遊戲而保留，不再使用）。
    v_code := lpad(floor(random() * 1000000)::bigint::text, 6, '0');
    -- 這個號碼上過期沒收的房間先收掉，號碼才不會被死房佔住。
    update public.pvp_matches set status = 'expired' where room_code = v_code and status in ('open', 'joined', 'ready', 'playing') and expires_at < now();
    exit when not exists (select 1 from public.pvp_matches where room_code = v_code and status in ('open', 'joined', 'ready', 'playing'));
    v_try := v_try + 1;
    if v_try > 30 then return jsonb_build_object('ok', false, 'reason', 'ROOM_CODES_BUSY'); end if;
  end loop;
  insert into public.pvp_matches (room_code, mode, host_id, seed, invite_code)
    values (v_code, case when p_mode in ('room', 'ladder', 'spar') then p_mode else 'room' end, v_uid,
            floor(random() * 2147483647)::bigint, p_invite_code)
    returning * into v_row;
  return jsonb_build_object('ok', true, 'matchId', v_row.id, 'roomCode', v_row.room_code, 'seed', v_row.seed,
    'status', v_row.status, 'expiresAt', v_row.expires_at);
end;
$$;

create or replace function public.join_pvp_room(p_room_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.pvp_matches;
  v_host public.tamer_profiles;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  -- 10 分鐘內猜錯 10 次就先擋住：房號不能被一個帳號掃過一遍。
  if public.championship_throttled('room_join', 10) then return jsonb_build_object('ok', false, 'reason', 'ROOM_JOIN_THROTTLED'); end if;
  select * into v_row from public.pvp_matches
    where room_code = trim(p_room_code) and status = 'open' and expires_at > now() for update;
  if not found then
    perform public.championship_throttle_miss('room_join');
    return jsonb_build_object('ok', false, 'reason', 'ROOM_NOT_FOUND');
  end if;
  if v_row.host_id = v_uid then return jsonb_build_object('ok', false, 'reason', 'CANNOT_JOIN_OWN_ROOM'); end if;
  update public.pvp_matches set guest_id = v_uid, status = 'joined', expires_at = now() + interval '10 minutes'
    where id = v_row.id returning * into v_row;
  select * into v_host from public.tamer_profiles where user_id = v_row.host_id;
  return jsonb_build_object('ok', true, 'matchId', v_row.id, 'roomCode', v_row.room_code, 'seed', v_row.seed,
    'status', v_row.status, 'inviteCode', v_row.invite_code, 'expiresAt', v_row.expires_at,
    'host', jsonb_build_object('tamerCode', v_host.tamer_code, 'tamerName', v_host.tamer_name, 'rankTitle', v_host.rank_title));
end;
$$;

create or replace function public.set_pvp_ready(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_row public.pvp_matches;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_row from public.pvp_matches where id = p_match_id and v_uid in (host_id, guest_id) for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'MATCH_NOT_FOUND'); end if;
  -- 已經開打：照實回報，不改任何欄位。結束、取消、過期的房間不能再被叫回來。
  if v_row.status = 'playing' then return jsonb_build_object('ok', true, 'status', v_row.status, 'hostReady', v_row.host_ready, 'guestReady', v_row.guest_ready); end if;
  if v_row.status = 'open' then return jsonb_build_object('ok', false, 'reason', 'REPLY_PENDING'); end if; -- 還沒有人進來
  if v_row.status not in ('joined', 'ready') then return jsonb_build_object('ok', false, 'reason', 'MATCH_NOT_JOINABLE'); end if;
  if v_row.reply_code is null then return jsonb_build_object('ok', false, 'reason', 'REPLY_PENDING'); end if;
  if v_row.host_id = v_uid then v_row.host_ready := true; else v_row.guest_ready := true; end if;
  update public.pvp_matches set host_ready = v_row.host_ready, guest_ready = v_row.guest_ready,
    status = case when v_row.host_ready and v_row.guest_ready then 'playing' else 'ready' end,
    expires_at = case when v_row.host_ready and v_row.guest_ready then now() + interval '30 minutes' else expires_at end
    where id = v_row.id returning * into v_row;
  return jsonb_build_object('ok', true, 'status', v_row.status, 'hostReady', v_row.host_ready, 'guestReady', v_row.guest_ready);
end;
$$;

create or replace function public.report_pvp_result(p_match_id uuid, p_result jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_row public.pvp_matches; v_winner uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_row from public.pvp_matches where id = p_match_id and v_uid in (host_id, guest_id) for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'MATCH_NOT_FOUND'); end if;
  -- 已有結論：回報原結論，不再改。只有對戰中的房間收結果，而且每邊只收一次。
  if v_row.status in ('finished', 'disputed') then return jsonb_build_object('ok', true, 'status', v_row.status, 'winnerId', v_row.winner_id); end if;
  if v_row.status <> 'playing' then return jsonb_build_object('ok', false, 'reason', 'MATCH_NOT_PLAYING'); end if;
  if v_row.host_id = v_uid then v_row.host_result := coalesce(v_row.host_result, p_result); else v_row.guest_result := coalesce(v_row.guest_result, p_result); end if;
  if v_row.host_result is not null and v_row.guest_result is not null then
    if (v_row.host_result ->> 'winnerId') is not distinct from (v_row.guest_result ->> 'winnerId') then
      v_winner := nullif(v_row.host_result ->> 'winnerId', '')::uuid;
      update public.pvp_matches set host_result = v_row.host_result, guest_result = v_row.guest_result, winner_id = v_winner, status = 'finished'
        where id = v_row.id returning * into v_row;
    else
      update public.pvp_matches set host_result = v_row.host_result, guest_result = v_row.guest_result, status = 'disputed'
        where id = v_row.id returning * into v_row;
    end if;
  else
    update public.pvp_matches set host_result = v_row.host_result, guest_result = v_row.guest_result where id = v_row.id returning * into v_row;
  end if;
  return jsonb_build_object('ok', true, 'status', v_row.status, 'winnerId', v_row.winner_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. 引繼碼：猜錯計數搬到 player_throttles；兌換只回傳那份存檔，不覆蓋自己的雲端存檔。
-- ---------------------------------------------------------------------------
create or replace function public.redeem_transfer_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := translate(upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')), 'OIL', '011');
  v_src public.tamer_cloud_saves;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  if not exists (select 1 from public.tamer_profiles where user_id = v_uid) then return jsonb_build_object('ok', false, 'reason', 'PROFILE_REQUIRED'); end if;
  if public.championship_throttled('transfer_redeem', 5) then return jsonb_build_object('ok', false, 'reason', 'TRANSFER_THROTTLED'); end if;
  select * into v_src from public.tamer_cloud_saves
    where v_clean ~ '^[0-9A-HJKMNP-TV-Z]{6}$'
      and transfer_code_hash = encode(extensions.digest(v_clean, 'sha256'), 'hex') and transfer_expires_at > now() for update;
  if not found then
    perform public.championship_throttle_miss('transfer_redeem');
    return jsonb_build_object('ok', false, 'reason', 'TRANSFER_CODE_INVALID');
  end if;
  if v_src.user_id = v_uid then return jsonb_build_object('ok', false, 'reason', 'SAME_ACCOUNT'); end if;
  -- 一組碼只能用一次。
  update public.tamer_cloud_saves set transfer_code_hash = null, transfer_expires_at = null where user_id = v_src.user_id;
  -- 不帶 serverRevision：這不是兌換者帳號的雲端存檔，遊戲在玩家選定後才上傳。
  return jsonb_build_object('ok', true, 'contentSha256', v_src.content_sha256, 'gameRevision', v_src.game_revision,
    'summary', v_src.summary_json, 'payload', v_src.payload, 'updatedAt', v_src.updated_at);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. 函式權限（create or replace 會保留原本的權限；這裡再明確設一次）
-- ---------------------------------------------------------------------------
do $$
declare fn text;
begin
  foreach fn in array array[
    'public.create_pvp_room(text, int, text)', 'public.join_pvp_room(text)', 'public.set_pvp_ready(uuid)',
    'public.report_pvp_result(uuid, jsonb)', 'public.redeem_transfer_code(text)'
  ] loop
    execute format('revoke all on function %s from public, anon', fn);
    execute format('grant execute on function %s to authenticated, service_role', fn);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 7. 有 pg_cron 的話，排程也順便刪掉結束超過一天的房間。
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('championship-expire-rooms', '*/10 * * * *', $job$
      update public.pvp_matches set status = 'expired' where status in ('open','joined','ready','playing') and expires_at < now();
      delete from public.pvp_matches where status in ('finished','disputed','expired','cancelled') and updated_at < now() - interval '1 day';
    $job$);
  end if;
exception when others then
  raise notice 'pg_cron schedule skipped (%).', sqlerrm;
end $$;

commit;
