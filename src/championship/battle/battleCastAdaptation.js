// Committed basic attacks, version 1 -- OWNER_APPROVED_ADAPTATION 2026-12-16.
//
// This is NOT original behaviour. In the original, every accepted hit releases
// the target's ordinary (action-object kind 0) launches (OVL19 02114E10) and
// puts the target in its hit reaction (state 23, notification 15). Measured on
// main before this change, a third of all basic attacks ended that way,
// mostly before their own contact: the wind-up showed and the attack vanished.
// Owner, 2026-12-16, after playing 幼年期 in the normal battle: 「閃一下就沒了，
// 技能都沒有完整放完的感覺就很趕時間」; approved 「照這三項改一般對戰」 for the
// proposal 「普攻出手後就打完：挨打照樣扣血，但招式不會消失」.
//
// What this layer may do, and nothing more, when a combatant that holds a live
// kind-0 launch takes a light or blocked hit it survives:
//   - HOLD, in the ordinary launch state (14): the hit still lands in full
//     (damage, sound, flash, hit timing, resource counters), but the launch is
//     not released and the hit reaction is not entered, so the attack plays
//     out and makes its own contact. A status that lands on that hit ends the
//     launch the original way;
//   - KEEP, in any other state (the attack pose is over and its shot is still
//     in the air): the hit and its reaction are the original ones, only the
//     launch is not released, so the shot still arrives.
// Nothing else. A knockout, a launching or shaking hit (kinds 2, 3, 4, 6, 10,
// 11, 12) and the kind-5 lift end the launch the original way. Skills (kind 1)
// and support (kind 2) were never released by a hit and are untouched.
// It changes no stat, damage, cost, cooldown, timer or victory rule, and both
// teams use it alike. ORIGINAL keeps the traced rule for parity fixtures,
// replays and the guided tutorial battle.
//
// Measured over 56 seeded battles per rule (幼年期 II to 覺醒體, 2026-12-16): basic
// attacks cut by a hit fall from 35-41 % to 6-9 % (all knockouts or launching
// hits), no launch is left stuck, each side still wins half, and because more
// attacks land a battle ends 0-25 % sooner.

export const BATTLE_CAST_ORIGINAL = 'ORIGINAL';
export const BATTLE_CAST_COMMITTED_V1 = 'COMMITTED_V1';
export const BATTLE_CAST_POLICIES = Object.freeze([BATTLE_CAST_ORIGINAL, BATTLE_CAST_COMMITTED_V1]);

/** The ordinary launch state (02116B24). */
const ORDINARY_LAUNCH_STATE = 14;
/** Hit kinds whose reaction lifts, launches or shakes the target (021148E0 table). */
const BREAKING_HIT_KINDS = Object.freeze([2, 3, 4, 5, 6, 10, 11, 12]);

/**
 * What a hit does to the target's launched basic attacks: 'HOLD' (no reaction, launches run on), 'KEEP'
 * (original reaction, launches run on) or null (the original rule). `ordinaryLaunches` counts the target's
 * live kind-0 launch objects.
 */
export function battleCastHoldsThroughHit({policy, state, currentHp, damage, blocked, hitKind, ordinaryLaunches}) {
  if (policy !== BATTLE_CAST_COMMITTED_V1) return null;
  if (!(ordinaryLaunches > 0)) return null;
  if (!(currentHp > 0) || currentHp - Math.max(0, damage | 0) <= 0) return null;
  if (hitKind === 5) return null;
  if (blocked !== true && BREAKING_HIT_KINDS.includes(hitKind)) return null;
  return state === ORDINARY_LAUNCH_STATE ? 'HOLD' : 'KEEP';
}
