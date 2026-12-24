-- 007: two gaps in the friend list that only the server can close. No row is changed or removed. Needs 001 and 004.
--
-- 1. Two players add each other in the same instant: the second one now gets "friends" instead of an error.
-- 2. pick_ladder_opponents hands any signed-in caller the battle teams of up to ten strangers. Its only screen (quick
--    match) is hidden wherever accounts are on (roomOnly in main.js), so on the official site nobody needs it. Players lose
--    the right to call it. Undo: grant execute on function public.pick_ladder_opponents(int) to authenticated;

begin;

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
  for v_try in 1..2 loop
    select * into v_existing from public.friendships
      where least(requester_id, addressee_id) = least(v_uid, v_other) and greatest(requester_id, addressee_id) = greatest(v_uid, v_other);
    if found then
      if v_existing.status = 'pending' and v_existing.addressee_id = v_uid then
        update public.friendships set status = 'accepted' where id = v_existing.id;
        return jsonb_build_object('ok', true, 'status', 'accepted', 'friendshipId', v_existing.id);
      end if;
      return jsonb_build_object('ok', true, 'status', v_existing.status, 'friendshipId', v_existing.id);
    end if;
    if (select count(*) from public.friendships where requester_id = v_uid and status = 'pending') >= 50 then
      return jsonb_build_object('ok', false, 'reason', 'TOO_MANY_PENDING');
    end if;
    begin
      insert into public.friendships (requester_id, addressee_id) values (v_uid, v_other) returning * into v_existing;
      return jsonb_build_object('ok', true, 'status', 'pending', 'friendshipId', v_existing.id);
    exception when unique_violation then null; -- the other player's request arrived first: read it and answer it
    end;
  end loop;
  return jsonb_build_object('ok', false, 'reason', 'TRY_AGAIN');
end;
$$;

revoke all on function public.send_friend_request(text) from public, anon;
grant execute on function public.send_friend_request(text) to authenticated;
revoke execute on function public.pick_ladder_opponents(int) from public, anon, authenticated;

commit;
