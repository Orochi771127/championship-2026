-- 003：玩家代碼改成全數字（Owner 2026-12-16）
--
-- 代碼從 TM-XXXX-XXXX 改成 9 位數字（第一位不是 0），畫面上顯示成「482 916 035」。
-- 前端的同一條規則在 src/championship/contracts/tamerCode.js。
-- 在 001 之後執行；可以重複執行。函式沿用 001 的權限（create or replace 不會改變 grant）。

begin;

alter table public.tamer_profiles drop constraint if exists tamer_profiles_code_format;

-- 密碼學亂數；7 bytes 取餘數，偏差小於千萬分之一。
create or replace function public.championship_random_tamer_code()
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_bytes bytea := extensions.gen_random_bytes(7);
  v_number bigint := 0;
  i int;
begin
  for i in 0..6 loop v_number := v_number * 256 + get_byte(v_bytes, i); end loop;
  return (100000000 + (v_number % 900000000))::text;
end;
$$;

create or replace function public.championship_is_tamer_code(p_code text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_code ~ '^[1-9][0-9]{8}$';
$$;

-- 已經有舊格式代碼的名片（正式庫目前沒有）換成新的數字代碼。
do $$
declare
  v_row record;
  v_code text;
begin
  for v_row in select user_id from public.tamer_profiles where not public.championship_is_tamer_code(tamer_code) loop
    loop
      v_code := public.championship_random_tamer_code();
      exit when not exists (select 1 from public.tamer_profiles where tamer_code = v_code);
    end loop;
    update public.tamer_profiles set tamer_code = v_code where user_id = v_row.user_id;
  end loop;
end $$;

alter table public.tamer_profiles
  add constraint tamer_profiles_code_format check (public.championship_is_tamer_code(tamer_code));

-- 查名片與加好友：玩家輸入的空格和連字號不影響結果。
create or replace function public.find_tamer_by_code(p_code text)
returns jsonb
language sql
security definer
stable
set search_path = ''
as $$
  select case when auth.uid() is null then null else (
    select jsonb_build_object('userId', t.user_id, 'tamerCode', t.tamer_code, 'tamerName', t.tamer_name,
      'rankTitle', t.rank_title, 'acePartner', t.ace_partner_json, 'lastSeenAt', t.last_seen_at,
      'hasDefenseTeam', t.defense_team_json <> '{}'::jsonb)
    from public.tamer_profiles t where t.tamer_code = regexp_replace(coalesce(p_code, ''), '[^0-9]', '', 'g') and t.user_id <> auth.uid()
  ) end;
$$;

create or replace function public.send_friend_request(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_other uuid;
  v_existing public.friendships;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select user_id into v_other from public.tamer_profiles where tamer_code = regexp_replace(coalesce(p_code, ''), '[^0-9]', '', 'g');
  if v_other is null then return jsonb_build_object('ok', false, 'reason', 'TAMER_NOT_FOUND'); end if;
  if v_other = v_uid then return jsonb_build_object('ok', false, 'reason', 'CANNOT_FRIEND_SELF'); end if;
  select * into v_existing from public.friendships
    where least(requester_id, addressee_id) = least(v_uid, v_other) and greatest(requester_id, addressee_id) = greatest(v_uid, v_other);
  if found then
    if v_existing.status = 'accepted' then return jsonb_build_object('ok', true, 'status', 'accepted', 'friendshipId', v_existing.id); end if;
    if v_existing.addressee_id = v_uid then
      update public.friendships set status = 'accepted' where id = v_existing.id;
      return jsonb_build_object('ok', true, 'status', 'accepted', 'friendshipId', v_existing.id);
    end if;
    return jsonb_build_object('ok', true, 'status', 'pending', 'friendshipId', v_existing.id);
  end if;
  if (select count(*) from public.friendships where requester_id = v_uid and status = 'pending') >= 50 then
    return jsonb_build_object('ok', false, 'reason', 'TOO_MANY_PENDING');
  end if;
  insert into public.friendships (requester_id, addressee_id) values (v_uid, v_other) returning * into v_existing;
  return jsonb_build_object('ok', true, 'status', 'pending', 'friendshipId', v_existing.id);
end;
$$;

-- create or replace 保留原本的權限；這裡再收一次，避免單獨執行本檔時留下 PUBLIC 執行權。
revoke all on function public.championship_random_tamer_code() from public, anon, authenticated;
revoke all on function public.find_tamer_by_code(text) from public, anon;
revoke all on function public.send_friend_request(text) from public, anon;
grant execute on function public.find_tamer_by_code(text) to authenticated;
grant execute on function public.send_friend_request(text) to authenticated;

commit;
