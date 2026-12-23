// World map: where the player is during one trip (batch 1, 2026-11-30).
//
// A trip is one world (worldLayoutPlanner.buildTripWorld): the player walks a zone, steps on an exit
// strip to cross to the neighbouring zone, or on a warp point to reach the other piece of a map that
// cliffs split. This module only answers "where": which zone, where the tamer enters, which zones
// have been visited. Battle, items and rewards are other modules' (see WORLD_MAP_WORK_SPLIT).
// Pure: no DOM, no Pixi, no save. The trip is not saved; only visited zones may be kept by batch 3.

import { WORLD_TILE, WORLD_ZONE_SIZE, WORLD_ZONE_TILES, worldReachable } from './worldZoneTerrain.js';

const SIZE = WORLD_ZONE_TILES;
const OPPOSITE = Object.freeze({ N: 'S', S: 'N', W: 'E', E: 'W' });
export const EXIT_DEPTH_TILES = 1.5;   // how far in from the border an exit strip reaches
export const ENTRY_INSET_TILES = 4;    // where a tamer arriving through an exit stands
export const WARP_RADIUS = 14;         // world px from a warp end that triggers it

/** Centre of an exit strip, `inset` tiles in from its border, in world px. */
export function exitPoint(exit, inset = ENTRY_INSET_TILES) {
  const mid = ((exit.from + exit.to) / 2 + 0.5) * WORLD_TILE, edge = inset * WORLD_TILE;
  if (exit.side === 'N') return { x: mid, y: edge };
  if (exit.side === 'S') return { x: mid, y: SIZE * WORLD_TILE - edge };
  if (exit.side === 'W') return { x: edge, y: mid };
  return { x: SIZE * WORLD_TILE - edge, y: mid };
}

/** Is a world point on an exit strip? */
export function onExit(exit, x, y) {
  const depth = EXIT_DEPTH_TILES * WORLD_TILE, size = SIZE * WORLD_TILE;
  const along = exit.side === 'N' || exit.side === 'S' ? x : y;
  if (along < exit.from * WORLD_TILE || along > (exit.to + 1) * WORLD_TILE) return false;
  if (exit.side === 'N') return y <= depth;
  if (exit.side === 'S') return y >= size - depth;
  if (exit.side === 'W') return x <= depth;
  return x >= size - depth;
}

/**
 * A roomy spot near the middle of a zone, away from every pack: where a trip starts. ground: the zone's terrain.
 * away: other people's start spots in the same zone (a shared trip), kept at least `spread` px off.
 */
export function worldStartSpot(zone, ground, { away = [], spread = 360 } = {}) {
  const packs = zone.spawns?.packs ?? [], reachable = worldReachable(zone, ground);
  let best = null, score = -Infinity;
  for (let ty = 30; ty < 150; ty += 6) for (let tx = 30; tx < 150; tx += 6) {
    const x = tx * WORLD_TILE + 8, y = ty * WORLD_TILE + 8;
    if (!ground.fits(x, y, 24) || !reachable(x, y)) continue;
    if (away.some(spot => Math.hypot(spot.x - x, spot.y - y) < spread)) continue;
    const fromPacks = Math.min(400, ...packs.map(pack => Math.hypot(pack.x - x, pack.y - y)));
    const value = fromPacks - Math.hypot(x - WORLD_ZONE_SIZE / 2, y - WORLD_ZONE_SIZE / 2) * 0.3;
    if (value > score) { score = value; best = { x, y }; }
  }
  return best ?? ground.nearestOpen(WORLD_ZONE_SIZE / 2, WORLD_ZONE_SIZE / 2, 6, 60) ?? { x: WORLD_ZONE_SIZE / 2, y: WORLD_ZONE_SIZE / 2 };
}

const warpWorld = ([tx, ty]) => ({ x: tx * WORLD_TILE + WORLD_TILE / 2, y: ty * WORLD_TILE + WORLD_TILE / 2 });

/**
 * world: buildTripWorld(). Starts in the start zone (a shared trip: `startMap`, each person their own), at a roomy
 * spot its caller supplies (`startAt(zone)`), or the zone's centre.
 */
export function createWorldRun(world, { startAt = null, startMap = world.layout.startMap } = {}) {
  const byMap = new Map(world.zones.map(zone => [zone.mapId, zone]));
  const start = byMap.get(startMap);
  if (!start) throw new Error('WORLD_RUN_START_ZONE_MISSING');
  const visited = new Set([start.mapId]);
  let zone = start, entry = startAt?.(start) ?? { x: SIZE * WORLD_TILE / 2, y: SIZE * WORLD_TILE / 2 };
  let armed = false;          // a tamer must step off an exit or warp before it can fire again
  let crossings = 0;

  return Object.freeze({
    world,
    get zone() { return zone; },
    get entry() { return entry; },
    get crossings() { return crossings; },
    visited: () => [...visited],
    zoneOf: mapId => byMap.get(mapId) ?? null,
    /** The tamer's position this frame. Returns null, or what to do: {type:'EXIT', exit, to} or {type:'WARP', at}. */
    check(x, y) {
      const exit = zone.exits.find(candidate => onExit(candidate, x, y));
      const warpEnd = zone.warps.flatMap(warp => [[warp.a, warp.b], [warp.b, warp.a]])
        .find(([from]) => { const at = warpWorld(from); return Math.hypot(at.x - x, at.y - y) <= WARP_RADIUS; });
      if (!exit && !warpEnd) { armed = true; return null; }
      if (!armed) return null;
      armed = false;
      if (exit) return { type: 'EXIT', exit, to: byMap.get(exit.toMap) };
      const target = warpWorld(warpEnd[1]);
      return { type: 'WARP', at: target };
    },
    /** Move into the zone behind `exit`; returns where the tamer enters. */
    cross(exit) {
      const next = byMap.get(exit.toMap);
      if (!next) throw new Error(`WORLD_RUN_NO_ZONE ${exit.toMap}`);
      const back = next.exits.find(candidate => candidate.toMap === zone.mapId && candidate.side === OPPOSITE[exit.side]);
      if (!back) throw new Error(`WORLD_RUN_NO_RETURN_EXIT ${zone.mapId}->${next.mapId}`);
      zone = next; entry = exitPoint(back); armed = false; crossings++;
      visited.add(zone.mapId);
      return { zone, entry };
    },
    /** Warps keep the zone; the caller moves the tamer and partner to `at`. */
    warped() { armed = false; }
  });
}
