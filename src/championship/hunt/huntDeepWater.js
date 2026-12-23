// Deep water on a hunt map -- OWNER_APPROVED_ADAPTATION 2026-12-23 (HUNT_DEEP_WATER_20261223).
// Owner: 「這個水可以做成是深水嗎？就是水屬性或者冰屬性的夥伴可以在裡面游泳的那種」.
//
// The one owner of the rule. The map data knows a single kind of water (terrain 2, walkable); a mask
// (huntDeepWaterMasks.js) says which of those tiles are deep.
//   - Water and ice partners swim: the deep is ordinary ground to them, as it was for everybody before.
//   - In a hunt a wild of another element keeps to land and shallows: for it a deep tile reads as blocked
//     (huntLandEnvironment), so it strolls, flees and is pushed like at a shore. One that stands in the deep all
//     the same (pulled in on a rope) walks out to the nearest shallows (huntShoreGoal).
//   - The world map keeps its walking rules: everybody crosses. Only the look reads this module there.
// A map without a mask has no deep water: every function here then answers null or hands back what it was given.
// No RNG, no DOM, no save.

import { speciesTaxonomy, speciesTaxonomyForId } from '../contracts/speciesTaxonomy.js';
import { HUNT_DEEP_WATER_MASKS } from './huntDeepWaterMasks.js';

const TILE_NATIVE = 8, TILE_WORLD = 16;
export const HUNT_SWIM_ELEMENTS = Object.freeze(['WATER', 'ICE']);
// A partner of two elements swims when either one fits. The second element is the one its own original moves give it
// (relaySecondElement, dataArenaRelayKits.js, live since 2026-12-22). These are the species that swim by it alone;
// kept as a list so that a hunt does not load the arena's move tables, and pinned to that function by a test.
export const HUNT_SWIM_BY_SECOND_ELEMENT = Object.freeze([41, 53, 65, 89, 104, 126, 148, 159, 166, 183, 188, 196, 204, 213, 221]);

const swims = entry => entry !== null && (HUNT_SWIM_ELEMENTS.includes(entry.element) || HUNT_SWIM_BY_SECOND_ELEMENT.includes(entry.speciesIndex));
/** Does this species swim? By species index (the hunt) or by species id (the drawing); no species never swims. */
export const huntSpeciesSwims = speciesIndex => swims(speciesTaxonomy(speciesIndex));
export const huntSpeciesIdSwims = speciesId => swims(speciesTaxonomyForId(speciesId));

/** Read a mask's rows ("first+count first+count ..."); throws when a stretch or the tile count is wrong. */
export function readDeepWaterRows({ width, height, tiles, rows }) {
  const cells = new Uint8Array(width * height);
  let count = 0;
  if (rows.length !== height) throw new Error('HUNT_DEEP_WATER_ROWS');
  rows.forEach((row, y) => {
    let from = 0;
    for (const run of row ? row.split(' ') : []) {
      const [first, length] = run.split('+').map(Number);
      if (!Number.isInteger(first) || !Number.isInteger(length) || first < from || length < 1 || first + length > width) throw new Error(`HUNT_DEEP_WATER_RUN:${y}:${run}`);
      cells.fill(1, y * width + first, y * width + first + length);
      count += length; from = first + length;
    }
  });
  if (count !== tiles) throw new Error(`HUNT_DEEP_WATER_TILES:${count}`);
  return cells;
}

function createDeepWater(mapKey, mask) {
  const { width, height } = mask, cells = readDeepWaterRows(mask);
  const at = (x, y) => (x >= 0 && y >= 0 && x < width && y < height ? cells[y * width + x] : 0);
  return Object.freeze({
    mapKey, width, height, tiles: mask.tiles,
    isDeepTile: (tileX, tileY) => at(tileX, tileY) === 1,
    /** Hunt positions in Q12 native pixels. */
    isDeepQ12: position => at(Math.floor(position[0] / 32768), Math.floor(position[1] / 32768)) === 1,
    /** How deep it is at a world point, 0 shallow or dry to 1 deep: it eases over one tile, so no edge shows. */
    shareAt(worldX, worldY) {
      const u = worldX / TILE_WORLD - 0.5, v = worldY / TILE_WORLD - 0.5, x = Math.floor(u), y = Math.floor(v), fx = u - x, fy = v - y;
      const t = (at(x, y) * (1 - fx) + at(x + 1, y) * fx) * (1 - fy) + (at(x, y + 1) * (1 - fx) + at(x + 1, y + 1) * fx) * fy;
      return t * t * (3 - 2 * t);
    }
  });
}

const byMap = new Map();
/** The deep water of a map ("hm06"), or null. */
export function huntDeepWaterForMap(mapKey) {
  if (!Object.hasOwn(HUNT_DEEP_WATER_MASKS, mapKey ?? '')) return null;
  if (!byMap.has(mapKey)) byMap.set(mapKey, createDeepWater(mapKey, HUNT_DEEP_WATER_MASKS[mapKey]));
  return byMap.get(mapKey);
}
/** The deep water of a hunt field ("field_hm06_01") whose grid has the mask's size, or null. */
export function huntDeepWaterForField(fieldId, width, height) {
  for (const [mapKey, mask] of Object.entries(HUNT_DEEP_WATER_MASKS))
    if (mask.fields.includes(fieldId)) return mask.width === width && mask.height === height ? huntDeepWaterForMap(mapKey) : null;
  return null;
}

const landByEnvironment = new WeakMap();
/**
 * The same field as a wild that cannot swim uses it: a deep tile is blocked and is no way out of the map.
 * An environment without deep water is returned as it is.
 */
export function huntLandEnvironment(environment) {
  const deep = environment?.deepWater;
  if (!deep) return environment;
  if (landByEnvironment.has(environment)) return landByEnvironment.get(environment);
  const closed = new Map();   // palette cell -> the same cell without its exits
  const land = Object.freeze({ ...environment,
    readTerrain: (x, y) => (deep.isDeepTile(x, y) ? 1 : environment.readTerrain(x, y)),
    isBlocked: (x, y) => deep.isDeepTile(x, y) || environment.isBlocked(x, y),
    readDirectionCell(x, y) {
      const cell = environment.readDirectionCell(x, y);
      if (!deep.isDeepTile(x, y) || (!cell.escapeAnchor && !cell.escapeBoundary)) return cell;
      if (!closed.has(cell)) closed.set(cell, Object.freeze({ ...cell, escapeAnchor: false, escapeBoundary: false }));
      return closed.get(cell);
    }
  });
  landByEnvironment.set(environment, land);
  return land;
}

/**
 * Where a wild that cannot swim leaves the deep: the middle (Q12) of the nearest open tile with no deep tile beside
 * it, so that it comes out of the edge and does not stop on it. Null when there is none.
 */
export function huntShoreGoal(environment, position) {
  const { width, height, deepWater: deep } = environment, open = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height || deep.isDeepTile(x, y)) return false;
    return !environment.isBlocked(x, y);
  };
  const cx = Math.floor(position[0] / 32768), cy = Math.floor(position[1] / 32768);
  let best = null, gap = Infinity;
  // Rings outwards; once one is found, on to the ring that could still hold a nearer tile (a corner is √2 as far).
  for (let r = 1; r <= Math.max(width, height) && r <= gap; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r) {
    const x = cx + dx, y = cy + dy, d = Math.hypot(dx, dy);
    if (d >= gap || !open(x, y)) continue;
    if (deep.isDeepTile(x + 1, y) || deep.isDeepTile(x - 1, y) || deep.isDeepTile(x, y + 1) || deep.isDeepTile(x, y - 1)) continue;
    gap = d; best = [(x * TILE_NATIVE + 4) * 4096, (y * TILE_NATIVE + 4) * 4096, 0];
  }
  return best;
}
