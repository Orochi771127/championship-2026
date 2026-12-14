// World map battle: a partner's body, kit and burst, read from the 3v3's own data (batch 2).
//
// Read-only. This mode invents no stat conversion: life, strength, guard, speed and
// energy are the arena profile's multipliers (contracts/productArenaProfile.js), times
// the one `power` scalar the 3v3 also uses (Sync level and mood, applied by the caller).
// Moves are the species' 3v3 kit (dataArenaRelay.relayKit) with the same damage,
// cooldown and energy; only reaches are scaled to a field (rules.arenaDistance).

import { RELAY_ROSTER } from '../modes/dataArena/dataArenaRelayRoster.js';
import { relayHeldBeam, relayKit, relayMove } from '../modes/dataArena/dataArenaRelay.js';
import { relayOwnMoveInfo } from '../modes/dataArena/dataArenaRelayKits.js';
import { pb324MoveName } from '../modes/dataArena/dataArenaPb324Catalog.js';
import { arenaPartnerProfile } from '../contracts/productArenaProfile.js';
import { speciesTaxonomyForId } from '../contracts/speciesTaxonomy.js';
import { BURST_RULES, burstFormsFor, burstHpRatio, burstMultiplier } from '../contracts/productBurstEvolution.js';
import { battleMoveName } from '../text/battleMoveNames.js';
import { speciesNameForId } from '../text/zhHant.js';
import { WORLD_BATTLE_RULES } from './worldBattleRules.js';

const bySpecies = new Map(RELAY_ROSTER.map(entry => [entry.speciesId, entry]));
export const worldSpeciesId = speciesIndex => `species-${String(speciesIndex).padStart(3, '0')}`;
/** The 3v3 roster entry of a species, or null when it has no arena kit. */
export const worldRosterEntry = speciesId => bySpecies.get(speciesId) ?? null;
export const worldSpeciesElement = speciesId => speciesTaxonomyForId(speciesId)?.element ?? null;

/** A move's display name in the 3v3's own words, or null for a basic attack (the HUD shows its own label). */
export function worldMoveName(id, locale = undefined) {
  if (id.startsWith('pb-')) return pb324MoveName(id, locale) ?? null;
  const own = relayOwnMoveInfo(id);
  return own ? battleMoveName(own.record) ?? null : null;
}

function statusOf(move) {
  if (move.onHit?.burn || move.effect === 'IGNITE') return 'burn';
  if (move.pb324?.hitFeel?.status) return move.pb324.hitFeel.status;
  if (move.effect === 'ROOT' && move.type === 'ZONE') return 'root';
  if (move.onHit?.slow || move.effect === 'SLOW' || move.effect === 'ROOT') return 'slow';
  return null;
}

/**
 * One 3v3 move as the field fight reads it. `shape` says how it reaches:
 * SHOT (travels to one foe), CONE, DASH (the caster lunges along a line), LINE, NOVA
 * (round the caster), ZONE (a circle that lands after `delay`), BLINK, SHIELD.
 */
export function worldMove(id, { ultimate = false, slot = 'MOVE', rules = WORLD_BATTLE_RULES } = {}) {
  const move = relayMove(id, ultimate);
  if (!move) return null;
  const k = rules.arenaDistance, px = value => (Number.isFinite(value) ? value * k : 0);
  const shape = { BOLT: 'SHOT', SPREAD: 'CONE', LUNGE: 'DASH', LANCE: 'LINE', WAVE: 'LINE', NOVA: 'NOVA', ZONE: 'ZONE', BLINK: 'BLINK', BARRIER: 'SHIELD' }[move.type] ?? 'SHOT';
  const out = {
    id, slot, type: move.type, shape, melee: move.type === 'LUNGE' || move.type === 'BLINK',
    damage: move.damage ?? 0, cooldown: move.cooldown ?? 1, energy: move.energy ?? 0,
    windup: move.windup ?? 0.2, recovery: move.recovery ?? 0.25, status: statusOf(move), heavy: ultimate || (move.damage ?? 0) >= 60,
    range: 0, radius: 0, length: 0, halfWidth: 0, spread: 0, speed: 0, delay: 0, count: move.count ?? 1,
    // Drawn as a held beam, as in the 3v3: the same rule picks the moves. It lands as a shot here all the same.
    beam: shape === 'SHOT' && relayHeldBeam(move)
  };
  if (shape === 'SHOT') { out.range = px(move.range ?? 520); out.speed = px(move.speed ?? 700); out.radius = 8; }
  else if (shape === 'CONE') { out.range = px(move.range ?? 380); out.radius = out.range; out.spread = Math.max(0.3, (move.spread ?? 0.4) * Math.max(1, (out.count - 1) / 2)); }
  else if (shape === 'DASH') { out.length = px(move.distance ?? move.range ?? 120); out.halfWidth = Math.max(12, px(move.width ?? 70) / 2); out.range = out.length + 6; out.speed = px(move.speed ?? 700); }
  else if (shape === 'LINE') { out.length = px(move.range ?? 520); out.halfWidth = Math.max(10, px(move.width ?? 60) / 2); out.range = out.length; }
  else if (shape === 'NOVA') { out.radius = Math.max(34, px(move.radius ?? 110)); out.range = out.radius * 0.8; }
  else if (shape === 'ZONE') { out.radius = Math.max(34, px(move.radius ?? 110)); out.range = px(move.range ?? 520); out.delay = move.delay ?? 0.72; }
  else if (shape === 'BLINK') { out.range = px(move.range ?? 420); out.radius = 30; }
  else if (shape === 'SHIELD') { out.range = 0; out.delay = 4; }
  return Object.freeze(out);
}

function kitOf(entry, rules) {
  const kit = relayKit(entry.id);
  return {
    basic: worldMove(entry.action.basic, { slot: 'BASIC', rules }),
    moves: kit.moves.map(id => worldMove(id, { rules })).filter(Boolean),
    ultimate: kit.ultimate ? worldMove(kit.ultimate, { ultimate: true, slot: 'ULTIMATE', rules }) : null
  };
}

/**
 * Everything the fight needs to know about one partner.
 * partner: { speciesId, profile?, power?, burst? } where profile is an arena profile
 * (app.getArenaPartnerProfile), power is syncArenaPower * moodArenaPower (default 1) and
 * burst is { form: speciesIndex, tier } for a partner that may burst (the caller decides
 * which form is unlocked), or null.
 */
export function resolveWorldPartner(partner, { rules = WORLD_BATTLE_RULES } = {}) {
  const entry = worldRosterEntry(partner?.speciesId);
  if (!entry) throw new Error(`WORLD_BATTLE_PARTNER_HAS_NO_KIT ${partner?.speciesId}`);
  const profile = partner.profile ?? arenaPartnerProfile({ fields: null, generation: entry.generationIndex });
  const power = Number.isFinite(partner.power) && partner.power > 0 ? partner.power : 1;
  const stats = {
    maxHp: Math.round(entry.hp * rules.partner.hpScale * profile.life * power),
    speed: entry.speed * rules.partner.speedScale * profile.speed,
    melee: profile.melee * power, ranged: profile.ranged * power, guard: profile.guard,
    energyMax: Math.round(rules.partner.energyMax * profile.energy), energyRegen: rules.partner.energyRegen
  };
  let burst = null;
  const form = partner.burst ? worldRosterEntry(worldSpeciesId(partner.burst.form)) : null;
  if (form) {
    const tier = partner.burst.tier ?? 1;
    burst = Object.freeze({
      speciesId: form.speciesId, name: speciesNameForId(form.speciesId), tier, multiplier: burstMultiplier(tier),
      hpRatio: burstHpRatio(entry.speciesIndex, form.speciesIndex), seconds: BURST_RULES.durationSeconds,
      weakSeconds: BURST_RULES.weaknessSeconds, weakMultiplier: BURST_RULES.weaknessMultiplier, gaugeMax: BURST_RULES.gaugeMaximum,
      element: worldSpeciesElement(form.speciesId), ...kitOf(form, rules)
    });
  }
  return Object.freeze({
    speciesId: entry.speciesId, name: speciesNameForId(entry.speciesId), element: worldSpeciesElement(entry.speciesId),
    generation: entry.generationIndex, stats: Object.freeze(stats), ...kitOf(entry, rules), burst
  });
}

/** The move ids a resolved kit can cast (its moves, its ultimate and its burst form's), for loading their art. */
export function worldKitMoveIds(kit) {
  const ids = [];
  for (const part of [kit, kit?.burst]) for (const move of [...(part?.moves ?? []), part?.ultimate]) if (move?.id) ids.push(move.id);
  return ids;
}

/** The first burst form a species has in the 3v3's data, for an AI tamer's partner. */
export function worldDefaultBurst(speciesId) {
  const entry = worldRosterEntry(speciesId);
  const form = entry ? burstFormsFor(entry.speciesIndex).find(plan => worldRosterEntry(worldSpeciesId(plan.form))) : null;
  return form ? { form: form.form, tier: form.tier } : null;
}
