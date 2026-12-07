// Move chains (連段) for the 3v3 trial (RELAY_3V3_PB_TRIAL_20261130, trial rules only).
//
// Owner 2026-11-30: 「研究招式有沒有辦法透過位移或冷卻時間打出一套連招 combo，看起來像在打格鬥遊戲」, then
// 「先把連段整個都做好再審查」. Read from the reference's public engine: a few moves, landed in full, name the next
// move, and the AI fires it at once (no attack wait) if it is ready and in reach, counting a combo; a finishing hit can
// launch the target, and a launched target can be hit in the air; a landed hit staggers 16-34 ticks.
//
// Ours, by move family instead of hand-named pairs (every partner's pool holds at least one route):
//   RUSH    dash, claw flurry, backstab   -> HEAVY, LAUNCH or AIR (the reference: a claw combo into a shot)
//   PULL    vortex pull, drag wave        -> RUSH or HEAVY
//   LAUNCH  the reference's launch hits   -> AIR or RUSH (catch it in the air)
//   ROOT    a rooting hit                 -> HEAVY or AIR (a sitting target)
//   HEAVY   leap / guard-break / grab slam, meteor, spikes, telekinesis -> LAUNCH or AIR (knocked away, shot)
//   AIR     beams, homing shots, volleys and any other shot: a follow-up only
// The original's own moves (and any damaging move outside these families) are read by their shape: a dash is RUSH,
// a shot or wave is AIR, a heavy area is HEAVY.
// A starter that lands stretches the stagger to CHAIN_RULES.stun and opens a link window; inside it the next move on
// the route may be started at once (its own recovery cancelled, no attack wait). At most three moves; the second deals
// x0.9, the third x0.8. A landed starter halves what is left of the cooldowns of the moves that can follow it, less
// half a second. After a chain the target cannot be started on again for `immune` seconds.
import { relayMove } from './dataArenaRelay.js';
import { PB324_BY_ID } from './dataArenaPb324Catalog.js';

export const CHAIN_RULES = Object.freeze({ window: 0.6, stun: 0.35, air: 0.7, juggle: 0.2, maxMoves: 3, proration: Object.freeze([1, 0.9, 0.8]), immune: 1, cooldownKeep: 0.5, cooldownCut: 0.5 });
export const CHAIN_ROUTES = Object.freeze({
  RUSH: Object.freeze(['HEAVY', 'LAUNCH', 'AIR']), PULL: Object.freeze(['RUSH', 'HEAVY']), LAUNCH: Object.freeze(['AIR', 'RUSH']),
  ROOT: Object.freeze(['HEAVY', 'AIR']), HEAVY: Object.freeze(['LAUNCH', 'AIR']), AIR: Object.freeze([])
});
// Which tag a move opens with when it could be several (a launching dash opens as LAUNCH).
const STARTER_ORDER = ['LAUNCH', 'PULL', 'ROOT', 'RUSH', 'HEAVY', 'AIR'];
const RUSH = new Set(['MULTI_DASH', 'FLURRY_COMBO', 'SHADOW_BACKSTAB']);
const PULL = new Set(['VORTEX_PULL', 'DRAG_WAVE']);
const HEAVY = new Set(['LEAP_SLAM', 'GUARD_BREAK_SLAM', 'GRAB_SLAM', 'METEOR_RAIN', 'GROUND_SPIKES', 'TELEKINESIS_SLAM']);
const AIR = new Set(['STREAM_BEAM', 'HOMING_ORB', 'VOLLEY_BARRAGE']);

const cache = new Map();
/** The chain tags of a move (empty for moves that do no damage or fit no route). */
export function chainTags(moveId) {
  if (cache.has(moveId)) return cache.get(moveId);
  const m = relayMove(moveId, false);
  const tags = [];
  if (m && (m.damage ?? 0) > 0) {
    const mech = String(m.mechanic ?? '').split(':').at(-1);
    if ((PB324_BY_ID[moveId]?.hitFeel?.launch ?? 0) > 0 && !m.noLaunch) tags.push('LAUNCH');
    if (PULL.has(mech)) tags.push('PULL');
    if (m.effect === 'ROOT') tags.push('ROOT');
    if (RUSH.has(mech)) tags.push('RUSH');
    if (HEAVY.has(mech)) tags.push('HEAVY');
    if (AIR.has(mech)) tags.push('AIR');
    if (!tags.length) {
      if (m.type === 'LUNGE' || m.type === 'BLINK') tags.push('RUSH');
      else if (['BOLT', 'LANCE', 'SPREAD', 'WAVE'].includes(m.type)) tags.push('AIR');
      else if (m.type === 'ZONE' && m.damage >= 25) tags.push('HEAVY');
    }
  }
  const out = Object.freeze(tags);
  cache.set(moveId, out);
  return out;
}
/** The tag a move opens a chain with, or null. */
export function chainStarterTag(moveId) {
  const tags = chainTags(moveId);
  return STARTER_ORDER.find((t) => tags.includes(t) && CHAIN_ROUTES[t].length) ?? null;
}
/** The tag this move links as after `previousTag`, or null when it is not on the route. */
export function chainLinkTag(previousTag, moveId) {
  const next = CHAIN_ROUTES[previousTag] ?? [];
  return chainTags(moveId).find((t) => next.includes(t)) ?? null;
}
