// Weather on the hunt maps (HUNT_WEATHER_20261223, Owner 2026-12-23: 「天氣不一樣的時候可能會出現不一樣的夥伴」).
//
// Every map has its usual sky and two weathers of its own. The sky changes every two hours of real time, the same for
// every player, and never stays the same twice in a row. In a weather the partners of the fitting elements come more
// often, and on five maps one partner that no hunt offers otherwise may come (hunt/capture/productHuntWeather.js).
// Pure: nothing here reads a clock, a save or the native RNG. The world map mode has no weather.
import { deepFreeze } from '../contracts/championshipContracts.js';

export const HUNT_WEATHER_SLOT_MS = 2 * 60 * 60 * 1000;

/** A weather and the elements that like it. */
export const HUNT_WEATHERS = deepFreeze({
  RAIN: { elements: ['WATER', 'WOOD'] },
  STORM: { elements: ['THUNDER', 'WIND'] },
  FOG: { elements: ['MOON'] },
  SNOW: { elements: ['ICE'] },
  SUN: { elements: ['SUN', 'FIRE'] },
  SAND: { elements: ['EARTH', 'WIND'] },
  ASH: { elements: ['FIRE', 'METAL'] },
  DUST: { elements: ['EARTH', 'METAL'] }
});

/** The two weathers of every map, and the partner (species index) that comes in one of them only. */
export const HUNT_WEATHER_BY_BIOME = deepFreeze({
  Grass: { weathers: ['RAIN', 'FOG'] },
  Savanna: { weathers: ['STORM', 'SAND'] },
  Forest: { weathers: ['RAIN', 'FOG'] },
  Jungle: { weathers: ['RAIN', 'FOG'] },
  Damp: { weathers: ['RAIN', 'FOG'] },
  Seaside: { weathers: ['RAIN', 'STORM'] },
  Canyon: { weathers: ['STORM', 'SAND'], only: { weather: 'STORM', speciesIndex: 134 } },
  Mine: { weathers: ['DUST', 'FOG'] },
  Factory: { weathers: ['RAIN', 'STORM'] },
  Sewer: { weathers: ['RAIN', 'FOG'] },
  Ice: { weathers: ['SNOW', 'FOG'], only: { weather: 'SNOW', speciesIndex: 130 } },
  Crag: { weathers: ['STORM', 'SAND'] },
  Volcano: { weathers: ['ASH', 'SUN'], only: { weather: 'ASH', speciesIndex: 135 } },
  Desert: { weathers: ['SAND', 'SUN'] },
  Oasis: { weathers: ['SUN', 'RAIN'], only: { weather: 'SUN', speciesIndex: 125 } },
  Ruins: { weathers: ['FOG', 'STORM'], only: { weather: 'FOG', speciesIndex: 126 } }
});

// Five slots of two hours: ten hours do not divide a day, so nobody who plays at the same hour meets the same sky every
// day. Each row begins with the usual sky and ends with a weather, so no sky follows itself, not even from row to row.
// Over all rows: usual 40 %, each weather 30 %. 0 = the usual sky, 1 and 2 = the map's weathers.
const ROWS = deepFreeze([[0, 1, 0, 2, 1], [0, 2, 0, 1, 2], [0, 1, 2, 0, 1], [0, 2, 1, 0, 2], [0, 1, 0, 1, 2], [0, 2, 0, 2, 1]]);

function hash(text, n) {
  let h = 2166136261 ^ n;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

function shape(biomeId, id, endsAtMs) {
  const only = HUNT_WEATHER_BY_BIOME[biomeId].only;
  return Object.freeze({ id, endsAtMs, elements: id ? HUNT_WEATHERS[id].elements : Object.freeze([]),
    onlySpeciesIndex: id && only?.weather === id ? only.speciesIndex : null });
}

/**
 * The sky over a map at a moment: { id, endsAtMs, elements, onlySpeciesIndex }, id null for the usual sky.
 * Null for a map without weather (the lesson, an unknown map) or without a readable time.
 */
export function huntWeatherAt(biomeId, nowMs) {
  const own = Object.hasOwn(HUNT_WEATHER_BY_BIOME, biomeId ?? '') ? HUNT_WEATHER_BY_BIOME[biomeId] : null;
  if (!own || !Number.isFinite(nowMs) || nowMs < 0) return null;
  // Maps do not turn together: each has its own place in the five slots.
  const slot = Math.floor(nowMs / HUNT_WEATHER_SLOT_MS), moved = slot + hash(biomeId, 7) % ROWS[0].length, row = Math.floor(moved / ROWS[0].length);
  const pick = ROWS[hash(biomeId, row) % ROWS.length][moved % ROWS[0].length];
  return shape(biomeId, pick ? own.weathers[pick - 1] : null, (slot + 1) * HUNT_WEATHER_SLOT_MS);
}

/** The same shape for a weather chosen by hand (local review and tests). Null for a weather the map does not have. */
export function huntWeatherOf(biomeId, id, endsAtMs = 0) {
  const own = Object.hasOwn(HUNT_WEATHER_BY_BIOME, biomeId ?? '') ? HUNT_WEATHER_BY_BIOME[biomeId] : null;
  return own && (id === null || own.weathers.includes(id)) ? shape(biomeId, id, endsAtMs) : null;
}
