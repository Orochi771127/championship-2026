// The game's own world map for the trip server (WORLD_ONLINE_20261218): the same modules the one-person trip runs on a
// device. `expansions` is the hunt map catalogue (src/data/championship/catalogs/hunt-art-expansions-20261023.json): the
// Worker bundles it, the tests read it from disk.
import { buildTripWorld } from '../../src/championship/worldMap/worldLayoutPlanner.js';
import { createWorldZoneTerrain } from '../../src/championship/worldMap/worldZoneTerrain.js';
import { createWorldTrip } from '../../src/championship/worldMap/worldTrip.js';
import { worldRosterEntry } from '../../src/championship/worldMap/worldBattleMoves.js';

const LOCALES = new Set(['zh-Hant', 'zh-Hans', 'ja', 'en']);

/** makeTrip({ seed, worldSeed, people, locale }) for createTripRoom. The device builds the same world from worldSeed. */
export function tripMaker(expansions, { rules } = {}) {
  return ({ seed, worldSeed, people, locale = 'zh-Hant' }) => {
    const world = buildTripWorld(expansions, { seed: worldSeed });
    const terrains = new Map();
    const terrainOf = zone => {
      if (!terrains.has(zone.mapId)) terrains.set(zone.mapId, createWorldZoneTerrain(expansions.environments[zone.fieldId]));
      return terrains.get(zone.mapId);
    };
    return createWorldTrip({ world, terrainOf, seed, people, locale: LOCALES.has(locale) ? locale : 'zh-Hant', ...(rules ? { rules } : {}) });
  };
}

/** May this partner come on a trip (does the world map know its moves)? */
export const partnerOk = speciesId => typeof speciesId === 'string' && worldRosterEntry(speciesId) !== null;
