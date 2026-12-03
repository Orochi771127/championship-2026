// World map: fog of war for one zone (Owner 2026-11-30, 「有點像DoTA的畫面」).
//
// Three states per tile: never seen, seen before, in sight now. Sight is a circle
// around each watcher; walls do not block it in this version. The fog belongs to one
// trip: it is never saved (sixteen zones of fog would not fit the save's size cap).

import { WORLD_TILE, WORLD_ZONE_TILES } from './worldZoneTerrain.js';

export const WORLD_SIGHT_TILES = 18;
export const FOG_UNSEEN = 0, FOG_SEEN = 1, FOG_VISIBLE = 2;

export function createWorldFog({ size = WORLD_ZONE_TILES, sightTiles = WORLD_SIGHT_TILES } = {}) {
  const state = new Uint8Array(size * size);
  let revision = 0, visited = 0;
  return Object.freeze({
    size, state,
    get revision() { return revision; },
    /** Share of the zone seen so far, 0..1. */
    get explored() { return visited / state.length; },
    stateAt(x, y) {
      const tx = Math.floor(x / WORLD_TILE), ty = Math.floor(y / WORLD_TILE);
      return tx < 0 || ty < 0 || tx >= size || ty >= size ? FOG_UNSEEN : state[ty * size + tx];
    },
    visibleAt(x, y) { return this.stateAt(x, y) === FOG_VISIBLE; },
    /** Recompute what is in sight from the watchers' world positions. */
    update(watchers) {
      for (let i = 0; i < state.length; i++) if (state[i] === FOG_VISIBLE) state[i] = FOG_SEEN;
      const reach = sightTiles, limit = reach * reach;
      for (const watcher of watchers) {
        const cx = Math.floor(watcher.x / WORLD_TILE), cy = Math.floor(watcher.y / WORLD_TILE);
        for (let dy = -reach; dy <= reach; dy++) {
          const ty = cy + dy; if (ty < 0 || ty >= size) continue;
          for (let dx = -reach; dx <= reach; dx++) {
            const tx = cx + dx; if (tx < 0 || tx >= size || dx * dx + dy * dy > limit) continue;
            const i = ty * size + tx;
            if (state[i] === FOG_UNSEEN) visited++;
            state[i] = FOG_VISIBLE;
          }
        }
      }
      revision++;
    }
  });
}
