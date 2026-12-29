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

const LAUNCH = new Set(['pb-257']); // the uppercut: drawn as one from the start, so the foe it sends up is up

const cache = new Map();
/** The chain tags of a move (empty for moves that do no damage or fit no route). `boss`: as in a gatekeeper's fight. */
export function chainTags(moveId, boss = false) {
  const key = boss && LAUNCH.has(moveId) ? `${moveId}:boss` : moveId;
  if (cache.has(key)) return cache.get(key);
  const m = relayMove(moveId, false);
  const tags = [];
  if (m && (m.damage ?? 0) > 0) {
    const mech = String(m.mechanic ?? '').split(':').at(-1);
    if ((LAUNCH.has(moveId) && !boss) || ((PB324_BY_ID[moveId]?.hitFeel?.launch ?? 0) > 0 && !m.noLaunch)) tags.push('LAUNCH');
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
  cache.set(key, out);
  return out;
}
/** The tag a move opens a chain with, or null. */
export function chainStarterTag(moveId, boss = false) {
  const tags = chainTags(moveId, boss);
  return STARTER_ORDER.find((t) => tags.includes(t) && CHAIN_ROUTES[t].length) ?? null;
}
/** The tag this move links as after `previousTag`, or null when it is not on the route. */
export function chainLinkTag(previousTag, moveId, boss = false) {
  const next = CHAIN_ROUTES[previousTag] ?? [];
  return chainTags(moveId, boss).find((t) => next.includes(t)) ?? null;
}

/** The tag a link leaves behind for the next one: a launcher stays a launcher, whatever route it came by. */
const tagAfter = (link, moveId) => (chainStarterTag(moveId) === 'LAUNCH' ? 'LAUNCH' : link);
/** Every combo a set of moves can play, longest first, as lists of move ids (2 or 3 long). */
function combos(moveIds) {
  const found = [];
  for (const first of moveIds) {
    const start = chainStarterTag(first);
    if (!start) continue;
    for (const second of moveIds) {
      const link = second === first ? null : chainLinkTag(start, second);
      if (!link) continue;
      const thirds = moveIds.filter((id) => id !== first && id !== second && chainLinkTag(tagAfter(link, second), id));
      if (thirds.length) for (const third of thirds) found.push([first, second, third]);
      else found.push([first, second]);
    }
  }
  return found.sort((a, b) => b.length - a.length);
}
const worth = (moveId, element) => {
  const move = relayMove(moveId, false);
  return (move?.damage ?? 0) * (element && PB324_BY_ID[moveId]?.element === element ? 1.2 : 1);
};
// These land late (under the ground, out of the sky): the combo has closed before the move after them can start.
const LANDS_LATE = new Set(['BURROW_AMBUSH', 'METEOR_RAIN']);
const late = (moveId) => LANDS_LATE.has(String(relayMove(moveId, false)?.mechanic ?? '').split(':').at(-1));
const costOf = (route) => route.reduce((sum, id) => sum + (relayMove(id, false)?.energy ?? 0), 0);
/** The combo a kit plays best, as slot numbers in the order to press them; empty when no move follows another. */
export function kitCombo(moveIds) {
  const ids = [...new Set((moveIds ?? []).filter(Boolean))];
  return (combos(ids)[0] ?? []).map((id) => moveIds.indexOf(id));
}
/**
 * The kit to suggest from a partner's moves: its best combo in slots 1-2-3, then the strongest move left. A combo is
 * better when it is three long, hits hard, can be opened often and does not empty the TP bar before its last blow.
 * `keep`: the move the partner is known by (its own sword, its song); it stays, in the last slot when no combo uses it.
 */
export function suggestedKit(pool, { size = 4, element = null, keep = null } = {}) {
  const ids = [...new Set((pool ?? []).filter(Boolean))];
  const wait = (id) => relayMove(id, false)?.cooldown ?? 0;
  const value = (route) => route.length * 60 + route.reduce((sum, id, i) => sum + worth(id, element) * CHAIN_RULES.proration[i], 0)
    - wait(route[0]) * 4 - Math.max(0, costOf(route) - 70) * 2
    - route.slice(0, -1).filter(late).length * 80;
  let best = [], top = -Infinity;
  for (const route of combos(ids)) if (value(route) > top) { top = value(route); best = route; }
  const rest = ids.filter((id) => !best.includes(id)).sort((a, b) => Number(b === keep) - Number(a === keep) || (worth(b, element) - wait(b) * 2) - (worth(a, element) - wait(a) * 2));
  return [...best, ...rest].slice(0, size);
}
