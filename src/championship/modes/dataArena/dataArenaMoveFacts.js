// What a 3v3 move does, read off the rules it is fought with (Owner 2026-12-29 「招式說明也要講清楚」). The line in
// dataArenaPb324Text.js says what is special about a move; these say what every player asks first: from how far, what
// happens to the one it strikes, and whether its charge holds.
import { relayMove } from "./dataArenaRelay.js";
import { pb324Move, FIRE_BREATH, PB_GRIP_COMBOS, PB_GRIP_SECONDS, PUSHING_STREAMS, relayHeldBeam } from "./dataArenaPb324Catalog.js";
import { chainStarterTag } from "./dataArenaChain.js";
import { resolveMoveSpecV2 } from "./dataArenaMoveCatalogV2.js";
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
      const blow = damage * Math.max(...(move.comboHits ?? [{ share: 1 }]).map((hit) => hit.share ?? 1));
      const stream = relayHeldBeam(move) || FIRE_BREATH.has(moveId) || PUSHING_STREAMS.has(moveId);
      facts.push(PB_GRIP_COMBOS.has(moveId) || PB_GRIP_SECONDS[moveId] ? "GRAB" : launches ? "LAUNCH" : PUSHING_STREAMS.has(moveId) ? "PUSH" : stream ? "BURN_IN" : "STAGGER");
      if ((move.windup ?? 0) >= ARMOUR.windup - 1e-6 && damage >= ARMOUR.damage) facts.push("ARMOUR");
      if (launches || breaks || blow >= ARMOUR.breakerDamage) facts.push("BREAKS");
      out = { kind: category === "spec" ? "SPECIAL" : "ATTACK", power: Math.round(damage), reach: { close: "NEAR", mid: "MIDDLE" }[reach] ?? "LONG", facts: Object.freeze(facts) };
    }
  }
  cache.set(moveId, Object.freeze(out));
  return out;
}
