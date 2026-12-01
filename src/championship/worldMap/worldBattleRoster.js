// World map battle: which species a zone's bodies are (batch 2, 2026-11-30).
//
// Read-only: the species come from the hunt's own table for that map's biome
// (hunt/capture/nativeHuntSources.js productHuntCatalogForBiome), so a zone is home to
// the partners the player already meets there. Only species with an arena kit and art
// (the 3v3 roster) can stand in a field. Minions are the 成長期 ones, elites the 成熟期
// ones, and the boss the highest stage the map has.

import { nativeHuntSpeciesByIndex, productHuntCatalogForBiome } from '../hunt/capture/nativeHuntSources.js';
import { worldRosterEntry, worldSpeciesElement, worldSpeciesId } from './worldBattleMoves.js';
import { hashSeed } from './worldRandom.js';

// Biome of each hunt map: its day field's index in catalogs/hunt-scene.r1.json, halved.
export const WORLD_ZONE_BIOME = Object.freeze({
  hm01: 0, hm02: 1, hm03: 2, hm04: 3, hm05: 4, hm08: 5, hm06: 6, hm09: 7,
  hm10: 8, hm11: 9, hm13: 10, hm14: 11, hm15: 12, hm16: 13, hm17: 14, hm18: 15
});

// Used when a map's own table has nobody of a stage: the start meadow's regulars.
const FALLBACK = Object.freeze({ minions: ['species-036', 'species-038', 'species-044'], elites: ['species-072', 'species-093'] });
const cache = new Map();

/**
 * { minions: [speciesId], elites: [speciesId], bosses: [speciesId] } for a map. Each
 * entry also has a stable firing style, read with worldMinionStyle().
 */
export function worldZoneRoster(mapId) {
  if (cache.has(mapId)) return cache.get(mapId);
  const biome = WORLD_ZONE_BIOME[mapId];
  if (biome === undefined) throw new Error(`WORLD_BATTLE_UNKNOWN_ZONE ${mapId}`);
  const rows = productHuntCatalogForBiome(biome).map(row => {
    const speciesId = worldSpeciesId(row.speciesIndex);
    return worldRosterEntry(speciesId) ? { speciesId, generation: nativeHuntSpeciesByIndex(row.speciesIndex)?.generation ?? 3 } : null;
  }).filter(Boolean);
  const unique = list => [...new Set(list)];
  const ofStage = stage => unique(rows.filter(row => row.generation === stage).map(row => row.speciesId));
  const top = rows.reduce((best, row) => Math.max(best, row.generation), 3);
  let minions = ofStage(3), elites = ofStage(4);
  if (!minions.length) minions = elites.length ? elites.slice(0, 3) : [...FALLBACK.minions];
  if (!elites.length) elites = [...FALLBACK.elites];
  const bosses = top > 4 ? ofStage(top) : elites;
  const roster = Object.freeze({ minions: Object.freeze(minions), elites: Object.freeze(elites), bosses: Object.freeze(bosses) });
  cache.set(mapId, roster);
  return roster;
}

/** A minion species always fights the same way: most shoot, some close in. */
export function worldMinionStyle(speciesId, rushShare = 0.3) {
  const roll = (hashSeed(`style:${speciesId}`) % 1000) / 1000;
  return roll < rushShare ? 'RUSH' : 'KITE';
}

export { worldSpeciesElement };
