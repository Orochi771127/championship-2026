-- 005：玩家代碼一律由伺服器發（2026-12-17 程式碼審查 S13）。
-- 在 001、003、004 之後執行；可以重複執行。只換一個函式，不動任何資料，已有名片的代碼不變。
--
-- 之前：遊戲會把本機算出的代碼帶上來，沒人用過就沿用。代碼會印在炫耀卡上，
-- 所以看到卡片的人可以搶先用一個新帳號註冊同一個代碼，朋友照卡片加好友就會加到冒牌的人。
-- 現在：帶上來的代碼一律不看，伺服器自己抽一個沒人用的。

begin;

create or replace function public.ensure_tamer_profile(
  p_tamer_name text default '',
  p_rank_title text default '',
  p_preferred_code text default null,
  p_ace_partner jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
  v_row public.tamer_profiles;
  v_anon boolean := coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true);
  v_try int := 0;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED' using errcode = '42501'; end if;
  select * into v_row from public.tamer_profiles where user_id = v_uid;
  if not found then
    -- 代碼一律由伺服器發（p_preferred_code 只為了相容舊版遊戲而保留，不再使用）。
    loop
      v_code := public.championship_random_tamer_code();
      exit when not exists (select 1 from public.tamer_profiles where tamer_code = v_code);
      v_try := v_try + 1;
      if v_try > 20 then raise exception 'TAMER_CODE_EXHAUSTED'; end if;
    end loop;
    -- A re-created card keeps its first-bind flag: the ledger outlives the card.
    insert into public.tamer_profiles (user_id, tamer_code, tamer_name, rank_title, ace_partner_json, is_anonymous, bind_reward_claimed)
    values (v_uid, v_code, left(coalesce(p_tamer_name, ''), 24), left(coalesce(p_rank_title, ''), 32), coalesce(p_ace_partner, '{}'::jsonb), v_anon,
            exists (select 1 from public.bind_reward_claims c where c.user_id = v_uid))
    returning * into v_row;
  else
    update public.tamer_profiles
      set tamer_name = left(coalesce(nullif(p_tamer_name, ''), tamer_name), 24),
          rank_title = left(coalesce(nullif(p_rank_title, ''), rank_title), 32),
          ace_partner_json = coalesce(p_ace_partner, ace_partner_json),
          is_anonymous = v_anon,
          last_seen_at = now()
      where user_id = v_uid
      returning * into v_row;
  end if;
  return jsonb_build_object('userId', v_row.user_id, 'tamerCode', v_row.tamer_code, 'tamerName', v_row.tamer_name,
    'rankTitle', v_row.rank_title, 'acePartner', v_row.ace_partner_json, 'isAnonymous', v_row.is_anonymous,
    'hasDefenseTeam', v_row.defense_team_json <> '{}'::jsonb, 'lastSeenAt', v_row.last_seen_at,
    'bindRewardClaimed', v_row.bind_reward_claimed);
end;
$$;

revoke all on function public.ensure_tamer_profile(text, text, text, jsonb) from public, anon;
grant execute on function public.ensure_tamer_profile(text, text, text, jsonb) to authenticated, service_role;

commit;
