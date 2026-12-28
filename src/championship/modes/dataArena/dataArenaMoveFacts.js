// What a 3v3 move does, read off the rules it is fought with (Owner 2026-12-29 「招式說明也要講清楚」). The line in
// dataArenaPb324Text.js says what is special about a move; these say what every player asks first: from how far, what
// happens to the one it strikes, and whether its charge holds.
import { relayMove } from "./dataArenaRelay.js";
import { pb324Move, FIRE_BREATH, PB_GRIP_COMBOS, PB_GRIP_SECONDS, PUSHING_STREAMS, relayHeldBeam, relayWindup } from "./dataArenaPb324Catalog.js";
import { chainStarterTag } from "./dataArenaChain.js";
import { calibrateV2Move, resolveMoveSpecV2 } from "./dataArenaMoveCatalogV2.js";
import { BRAWLER_COMBAT_RULES } from "./dataArenaCombatFeel.js";

const { armour: ARMOUR } = BRAWLER_COMBAT_RULES;
const cache = new Map();

/** `{ kind, power, reach, facts }`: attack or special attack, the damage of the whole move, how far it reaches, and what it
 *  does, in the order it is read. */
export function moveFacts(moveId) {
  if (cache.has(moveId)) return cache.get(moveId);
  const move = pb324Move(moveId) ? relayMove(moveId, false) : null;
  let out = { kind: null, power: 0, reach: null, facts: Object.freeze([]) };
  if (move) {
    const damage = move.damage ?? 0, { category, reach } = pb324Move(moveId);
    if (!(damage > 0)) out = { ...out, kind: "SUPPORT" };
    else {
      const facts = [];
      const launches = chainStarterTag(moveId) === "LAUNCH", breaks = Boolean(resolveMoveSpecV2(moveId, move)?.guardBreak || move.guardBreak);
      const grabs = PB_GRIP_COMBOS.has(moveId) || Boolean(PB_GRIP_SECONDS[moveId]), sleeps = Boolean(move.onHit?.sleep);
      // The heaviest single blow: a combo, a volley and a field of several beats share the damage among theirs.
      const shares = move.comboHits?.map((hit) => hit.share ?? 1) ?? move.hitShares ?? [1 / Math.max(1, move.burstShots?.count ?? 1, move.count ?? 1, move.zoneHits ?? 1)];
      const blow = damage * Math.max(...shares);
      const stream = relayHeldBeam(move) || FIRE_BREATH.has(moveId) || PUSHING_STREAMS.has(moveId);
      facts.push(move.absoluteCold ? "DOWN" : grabs ? "GRAB" : launches ? "LAUNCH" : PUSHING_STREAMS.has(moveId) ? "PUSH" : stream ? "BURN_IN" : "STAGGER");
      if (relayWindup(calibrateV2Move(moveId, move)) >= ARMOUR.windup - 1e-6 && damage >= ARMOUR.damage) facts.push("ARMOUR");
      if (launches || breaks || grabs || sleeps || blow >= ARMOUR.breakerDamage) facts.push("BREAKS");
      out = { kind: category === "spec" ? "SPECIAL" : "ATTACK", power: move.absoluteCold ? 0 : Math.round(damage), reach: { close: "NEAR", mid: "MIDDLE" }[reach] ?? "LONG", facts: Object.freeze(facts) };
    }
  }
  cache.set(moveId, Object.freeze(out));
  return out;
}
