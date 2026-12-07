// World map battle: finding a way round walls (batch 2, 2026-11-30).
//
// Minions walk straight at their prey and slide along what blocks them; that is cheap
// and they are many. A partner following its tamer, an elite chasing, and an AI tamer
// crossing a zone must not get stuck behind a cliff, so they ask for a flow field: the
// walking distance from every tile to one goal, flooded outward from the goal. A body
// then steps to whichever neighbour is nearer. One flood covers every body that shares
// the goal, and floods are reused while the goal stays on the same tile.
// Pure; reads the zone terrain only.

import { WORLD_TILE, WORLD_ZONE_TILES } from './worldZoneTerrain.js';

const SIZE = WORLD_ZONE_TILES;
const FAR = 0xffff;
const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function createWorldNav(terrain, { cacheSize = 6 } = {}) {
  const open = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < open.length; i++) open[i] = terrain.cells[i] === 1 ? 0 : 1;
  const queue = new Int32Array(SIZE * SIZE);
  const cache = [];   // most recently used last
  let floods = 0;

  const tileOf = value => Math.max(0, Math.min(SIZE - 1, Math.floor(value / WORLD_TILE)));

  function flood(goalTile, reach) {
    const distance = new Uint16Array(SIZE * SIZE).fill(FAR);
    let head = 0, tail = 0;
    distance[goalTile] = 0; queue[tail++] = goalTile;
    while (head < tail) {
      const at = queue[head++], d = distance[at];
      if (d >= reach) continue;
      const x = at % SIZE, y = (at / SIZE) | 0;
      // Straight steps only for the flood: a diagonal squeeze between two walls is not a way.
      if (x > 0 && open[at - 1] && distance[at - 1] === FAR) { distance[at - 1] = d + 1; queue[tail++] = at - 1; }
      if (x < SIZE - 1 && open[at + 1] && distance[at + 1] === FAR) { distance[at + 1] = d + 1; queue[tail++] = at + 1; }
      if (y > 0 && open[at - SIZE] && distance[at - SIZE] === FAR) { distance[at - SIZE] = d + 1; queue[tail++] = at - SIZE; }
      if (y < SIZE - 1 && open[at + SIZE] && distance[at + SIZE] === FAR) { distance[at + SIZE] = d + 1; queue[tail++] = at + SIZE; }
    }
    floods++;
    return distance;
  }

  /** Flow field toward a world point. reach: how many tiles out the flood goes. */
  function fieldTo(x, y, reach = SIZE * 2) {
    let gx = tileOf(x), gy = tileOf(y);
    if (!open[gy * SIZE + gx]) {
      const spot = terrain.nearestOpen(x, y, 1, 6);
      if (!spot) return null;
      gx = tileOf(spot.x); gy = tileOf(spot.y);
    }
    const goal = gy * SIZE + gx;
    for (let i = cache.length - 1; i >= 0; i--) {
      if (cache[i].goal === goal && cache[i].reach >= reach) { const hit = cache.splice(i, 1)[0]; cache.push(hit); return hit; }
    }
    const field = { goal, reach, distance: flood(goal, reach), goalX: gx * WORLD_TILE + WORLD_TILE / 2, goalY: gy * WORLD_TILE + WORLD_TILE / 2 };
    cache.push(field);
    if (cache.length > cacheSize) cache.shift();
    return field;
  }

  /**
   * Which way to walk from (x, y) along a field. Writes a unit vector into `out` and
   * returns the walking distance left in px, or -1 when the goal cannot be reached.
   */
  function steer(field, x, y, out) {
    out.x = 0; out.y = 0;
    if (!field) return -1;
    const tx = tileOf(x), ty = tileOf(y), here = field.distance[ty * SIZE + tx];
    if (here === FAR) return -1;
    if (here === 0) {
      const dx = field.goalX - x, dy = field.goalY - y, gap = Math.hypot(dx, dy);
      if (gap > 0.5) { out.x = dx / gap; out.y = dy / gap; }
      return gap;
    }
    let best = here, bx = 0, by = 0;
    for (let i = 0; i < STEPS.length; i++) {
      const nx = tx + STEPS[i][0], ny = ty + STEPS[i][1];
      if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
      // A diagonal step is allowed only when both tiles beside it are open.
      if (i >= 4 && (!open[ty * SIZE + nx] || !open[ny * SIZE + tx])) continue;
      const d = field.distance[ny * SIZE + nx];
      if (d < best || (d === best && d < here && i < 4)) { best = d; bx = nx; by = ny; }
    }
    if (best >= here) return -1;
    const dx = bx * WORLD_TILE + WORLD_TILE / 2 - x, dy = by * WORLD_TILE + WORLD_TILE / 2 - y, gap = Math.hypot(dx, dy) || 1;
    out.x = dx / gap; out.y = dy / gap;
    return here * WORLD_TILE;
  }

  /** Is the straight walk from a to b free of blocked ground? Checked every half tile. */
  function clearWalk(ax, ay, bx, by) {
    const gap = Math.hypot(bx - ax, by - ay), steps = Math.ceil(gap / (WORLD_TILE / 2));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!terrain.walkableAt(ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
    }
    return true;
  }

  return Object.freeze({ fieldTo, steer, clearWalk, get floods() { return floods; } });
}
