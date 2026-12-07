// World map survival: what the mode keeps in the save (WORLD_SURVIVAL_20261130).
//
// Owner 2026-11-30. `progression.worldSurvival` holds only what outlives a trip: the
// records, the stock of the mode's two field items, and the zones ever visited. A trip
// in progress is never saved (its fog and its world are rolled anew each time), and
// nothing here touches a partner's stats.
//
// Pure rules. What a trip pays is worked out by worldMap/worldExtraction.js
// (worldTripPayout); the app applies Bits, items and experience through their own
// owners and writes this record in the same save.
//
// WORLD_TAMER_LOOK_20261207: `tamer` (0..15, absent until chosen) is which of the 16 Townspeople walkers
// (worldMap/worldTamerArt.js) the player walks as. It is a look only: it changes no rule.

import { deepFreeze } from './championshipContracts.js';

export const WORLD_SURVIVAL_RECORD = 'WORLD_SURVIVAL_20261130';
export const WORLD_SURVIVAL_MAPS = Object.freeze(['hm01', 'hm02', 'hm03', 'hm04', 'hm05', 'hm06', 'hm08', 'hm09', 'hm10', 'hm11', 'hm13', 'hm14', 'hm15', 'hm16', 'hm17', 'hm18']);
/** Field items that exist only in this mode. A trip takes some along and is charged for what it used. */
export const WORLD_SURVIVAL_KIT = deepFreeze({
  'field:medkit': { stockMax: 9, bring: 3 },
  'field:revive': { stockMax: 9, bring: 2 }
});
/** The supplement of the player's own that a trip may take along (contracts/productSupplements.js). */
export const WORLD_SURVIVAL_SUPPLY = deepFreeze({ id: 'supply:vigor', bring: 5 });
/** Raising medicines found on a trip, by shop record. */
export const WORLD_SURVIVAL_SHOP_LOOT = deepFreeze({ 'shop:wound': 2, 'shop:medicine': 3 });
export const WORLD_SURVIVAL_LIMITS = deepFreeze({ count: 999999, bits: 99999999, danger: 10, level: 20, tripId: 48 });

/** How many tamer looks there are (worldMap/worldTamerArt.js WORLD_TAMER_COUNT). */
export const WORLD_SURVIVAL_TAMERS = 16;
const tamerOf = value => (Number.isInteger(value) && value >= 0 && value < WORLD_SURVIVAL_TAMERS ? value : null);
const withTamer = (record, tamer) => (tamer === null ? record : { ...record, tamer });

const whole = (value, max) => (Number.isSafeInteger(value) && value > 0 ? Math.min(max, value) : 0);

export function createWorldSurvival() {
  return { version: 1, trips: 0, extractions: 0, defeats: 0, bossKills: 0, bestBits: 0, bestDanger: 0, bestLevel: 0, kit: {}, visited: [], lastTrip: null };
}

/** A well-formed record whatever was stored; null when there is nothing worth keeping. */
export function normalizeWorldSurvival(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const limits = WORLD_SURVIVAL_LIMITS, kit = {};
  if (value.kit && typeof value.kit === 'object' && !Array.isArray(value.kit)) {
    for (const [id, rule] of Object.entries(WORLD_SURVIVAL_KIT)) { const count = whole(value.kit[id], rule.stockMax); if (count) kit[id] = count; }
  }
  const visited = Array.isArray(value.visited) ? WORLD_SURVIVAL_MAPS.filter(mapId => value.visited.includes(mapId)) : [];
  const out = {
    version: 1,
    trips: whole(value.trips, limits.count), extractions: whole(value.extractions, limits.count), defeats: whole(value.defeats, limits.count),
    bossKills: whole(value.bossKills, limits.count), bestBits: whole(value.bestBits, limits.bits),
    bestDanger: whole(value.bestDanger, limits.danger), bestLevel: whole(value.bestLevel, limits.level),
    kit, visited,
    lastTrip: typeof value.lastTrip === 'string' && /^[\w:.-]{1,48}$/.test(value.lastTrip) ? value.lastTrip : null
  };
  const tamer = tamerOf(value.tamer);
  const empty = !out.trips && !out.extractions && !out.defeats && !out.bossKills && !visited.length && !Object.keys(kit).length && tamer === null;
  return empty ? null : withTamer(out, tamer);
}

/** The record with the player's chosen tamer look; null when the index is not one of the 16. */
export function chooseWorldSurvivalTamer(state, index) {
  const tamer = tamerOf(index);
  if (tamer === null) return null;
  return { ...(normalizeWorldSurvival(state) ?? createWorldSurvival()), tamer };
}

/**
 * What a trip may take along. vigorOwned: how many vigor drinks the player's bag holds.
 * The trip is charged only for what it uses (settleWorldSurvival's `spent`).
 */
export function worldSurvivalBring(state, { vigorOwned = 0 } = {}) {
  const record = normalizeWorldSurvival(state) ?? createWorldSurvival(), bring = {};
  const vigor = Math.min(WORLD_SURVIVAL_SUPPLY.bring, whole(vigorOwned, 99));
  if (vigor) bring[WORLD_SURVIVAL_SUPPLY.id] = vigor;
  for (const [id, rule] of Object.entries(WORLD_SURVIVAL_KIT)) { const count = Math.min(rule.bring, record.kit[id] ?? 0); if (count) bring[id] = count; }
  return bring;
}

/**
 * The record after one finished trip. payout: worldTripPayout(summary). Returns the new
 * record and what is owed outside it: { state, duplicate, bits, supplies: {id: +n or -n},
 * shop: {record: n}, kit: {id: change} }. A trip id already settled changes nothing.
 */
export function settleWorldSurvival(state, payout, { tripId = null, visited = [], danger = 0 } = {}) {
  const record = normalizeWorldSurvival(state) ?? createWorldSurvival();
  if (tripId !== null && record.lastTrip === tripId) return { state: record, duplicate: true, bits: 0, supplies: {}, shop: {}, kit: {} };
  const limits = WORLD_SURVIVAL_LIMITS, kit = { ...record.kit }, kitChange = {}, supplies = {}, shop = {};
  const spent = payout?.spent ?? {}, items = payout?.items ?? {};
  for (const [id, rule] of Object.entries(WORLD_SURVIVAL_KIT)) {
    const before = kit[id] ?? 0, after = Math.max(0, Math.min(rule.stockMax, before - whole(spent[id], 99) + whole(items[id], 99)));
    if (after) kit[id] = after; else delete kit[id];
    if (after !== before) kitChange[id] = after - before;
  }
  const vigor = whole(items[WORLD_SURVIVAL_SUPPLY.id], 99) - whole(spent[WORLD_SURVIVAL_SUPPLY.id], 99);
  if (vigor) supplies[WORLD_SURVIVAL_SUPPLY.id] = vigor;
  for (const [id, shopRecord] of Object.entries(WORLD_SURVIVAL_SHOP_LOOT)) { const count = whole(items[id], 99); if (count) shop[shopRecord] = count; }
  const bits = whole(payout?.bits, limits.bits), extracted = payout?.extracted === true;
  const seen = new Set([...record.visited, ...(Array.isArray(visited) ? visited : [])]);
  const next = {
    version: 1,
    trips: Math.min(limits.count, record.trips + 1),
    extractions: Math.min(limits.count, record.extractions + (extracted ? 1 : 0)),
    defeats: Math.min(limits.count, record.defeats + (extracted ? 0 : 1)),
    bossKills: Math.min(limits.count, record.bossKills + whole(payout?.battle?.bossKills, 99)),
    bestBits: Math.max(record.bestBits, bits),
    bestDanger: Math.max(record.bestDanger, whole(danger, limits.danger)),
    bestLevel: Math.max(record.bestLevel, whole(payout?.battle?.level, limits.level)),
    kit, visited: WORLD_SURVIVAL_MAPS.filter(mapId => seen.has(mapId)),
    lastTrip: typeof tripId === 'string' && /^[\w:.-]{1,48}$/.test(tripId) ? tripId : record.lastTrip
  };
  return { state: withTamer(next, tamerOf(record.tamer)), duplicate: false, bits, supplies, shop, kit: kitChange };
}
