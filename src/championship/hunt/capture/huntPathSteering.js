// Deterministic, zero-RNG obstacle steering for Hunt wild actors.
//
// Native Hunt AI picks straight-line destinations (food, decoy, or patrol offsets).
// When an obstacle (rock, pond, cliff, fence: terrain === 1) lies on that straight
// line, the native stepper hits the wall and cancels the goal. This module runs a
// fast bounded 8-way BFS (no corner cutting) + line-of-sight string-pulling to guide
// the actor cleanly around obstacles without consuming any gameplay RNG or altering
// ROM-verified movement physics.

const Q12 = 4096;
const DIRS8 = Object.freeze([
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1]
]);
const DEFAULT_MAX_RADIUS_TILES = 22;
// A destination this close needs no detour.
const WAYPOINT_ARRIVE_PX = 6;
// A waypoint counts as reached this close (or one step, if a step is longer). The native arrival test ignores
// waypoints (nativeWildActor), so the walker turns at the waypoint, not across the corner behind it (AI review HF-R2).
const WAYPOINT_REACHED_PX = 3;
// A search that found no way is not repeated for this many ticks while the start tile and goal stay the same.
const FAILED_SEARCH_TICKS = 45;

function isStandable(env, tx, ty) {
  if (!env || tx < 0 || ty < 0 || tx >= env.width || ty >= env.height) return false;
  const terrain = env.readTerrain(tx, ty);
  return Number.isInteger(terrain) && terrain >= 0 && terrain <= 4 && terrain !== 1;
}

/** True when every 2px sample (with a 2px corner buffer) along a->b sits on standable terrain. */
export function huntLineOfSightClear(aPx, bPx, env) {
  const dx = bPx[0] - aPx[0], dy = bPx[1] - aPx[1];
  const dist = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(dist / 2));
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    const x = aPx[0] + dx * t, y = aPx[1] + dy * t;
    if (!isStandable(env, Math.floor(x / 8), Math.floor(y / 8))) return false;
    // Small corner buffer prevents 1px Q12 rounding from grazing a blocked corner tile.
    if (s < steps) {
      if (!isStandable(env, Math.floor((x - 2) / 8), Math.floor(y / 8))
        || !isStandable(env, Math.floor((x + 2) / 8), Math.floor(y / 8))
        || !isStandable(env, Math.floor(x / 8), Math.floor((y - 2) / 8))
        || !isStandable(env, Math.floor(x / 8), Math.floor((y + 2) / 8))) return false;
    }
  }
  return true;
}

function nearestStandableTile(env, tx, ty, maxRadius = 4) {
  if (isStandable(env, tx, ty)) return [tx, ty];
  for (let r = 1; r <= maxRadius; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (isStandable(env, tx + dx, ty + dy)) return [tx + dx, ty + dy];
      }
    }
  }
  return null;
}

/**
 * Compute a smooth line-of-sight pulled obstacle-avoidance route in native pixels,
 * or null if straight line is already clear or no local detour exists.
 */
export function planHuntSteerRoute(fromPx, toPx, env, { maxRadiusTiles = DEFAULT_MAX_RADIUS_TILES } = {}) {
  if (!env || typeof env.readTerrain !== 'function' || !(env.width > 0) || !(env.height > 0)) return null;
  if (huntLineOfSightClear(fromPx, toPx, env)) return null;

  const sx = Math.floor(fromPx[0] / 8), sy = Math.floor(fromPx[1] / 8);
  const startTile = nearestStandableTile(env, sx, sy, 2);
  if (!startTile) return null;
  const gxRaw = Math.floor(toPx[0] / 8), gyRaw = Math.floor(toPx[1] / 8);
  const goalTile = nearestStandableTile(env, gxRaw, gyRaw, 4);
  if (!goalTile) return null;
  const [stx, sty] = startTile, [gtx, gty] = goalTile;
  if (stx === gtx && sty === gty) return [[gtx * 8 + 4, gty * 8 + 4]];

  // Bound local search box tightly around start & goal for O(1) frame budget.
  const minX = Math.max(0, Math.min(stx, gtx) - maxRadiusTiles);
  const maxX = Math.min(env.width - 1, Math.max(stx, gtx) + maxRadiusTiles);
  const minY = Math.max(0, Math.min(sty, gty) - maxRadiusTiles);
  const maxY = Math.min(env.height - 1, Math.max(sty, gty) + maxRadiusTiles);
  const boxW = maxX - minX + 1, boxH = maxY - minY + 1;
  if (boxW * boxH > 4096) return null;

  const toIdx = (x, y) => (y - minY) * boxW + (x - minX);
  const startIdx = toIdx(stx, sty), goalIdx = toIdx(gtx, gty);
  const prev = new Int32Array(boxW * boxH).fill(-1);
  const queue = new Int32Array(boxW * boxH);
  let head = 0, tail = 1;
  queue[0] = startIdx;
  prev[startIdx] = startIdx;

  let found = false;
  while (head < tail) {
    const cur = queue[head++];
    if (cur === goalIdx) { found = true; break; }
    const cx = (cur % boxW) + minX;
    const cy = Math.floor(cur / boxW) + minY;
    for (const [dx, dy] of DIRS8) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
      const nIdx = toIdx(nx, ny);
      if (prev[nIdx] !== -1 || !isStandable(env, nx, ny)) continue;
      // Never clip diagonally past a blocked corner.
      if (dx && dy && (!isStandable(env, cx + dx, cy) || !isStandable(env, cx, cy + dy))) continue;
      prev[nIdx] = cur;
      queue[tail++] = nIdx;
    }
  }
  if (!found) return null;

  const rawPoints = [];
  for (let cur = goalIdx; cur !== startIdx; cur = prev[cur]) {
    const x = (cur % boxW) + minX;
    const y = Math.floor(cur / boxW) + minY;
    rawPoints.push([x * 8 + 4, y * 8 + 4]);
  }
  rawPoints.reverse();
  if (!rawPoints.length) return null;

  // String-pull with line-of-sight so wild actors walk in smooth straight legs.
  const route = [];
  let anchor = fromPx;
  for (let k = 0; k < rawPoints.length; k++) {
    let far = k;
    while (far + 1 < rawPoints.length && huntLineOfSightClear(anchor, rawPoints[far + 1], env)) far++;
    route.push(rawPoints[far]);
    anchor = rawPoints[far];
    k = far;
  }
  return route;
}

export function clearHuntPathSteering(actor) {
  if (actor?.huntSteer) delete actor.huntSteer;
  if (actor?.huntSteerChecked) delete actor.huntSteerChecked;
}

const tileKey = (px) => `${Math.floor(px[0] / 8)},${Math.floor(px[1] / 8)}`;

const sameQ12 = (a, b) => Boolean(a && b && a[0] === b[0] && a[1] === b[1]);

/**
 * Call once per tick before `stepNativeWildActor` for active wild walkers.
 * Transparently guides actors around obstacles when their straight path is blocked;
 * leaves unobstructed native walking 100% untouched.
 */
// HUNT_WILD_FLEE_20261221 (Owner: wilds must find their way, not run into things): on a rebuilt map a walker whose
// straight line is blocked detours at once instead of walking into the wall; a clear line stays the native walk.
// The original 128 grids keep the live policy they shipped with (`onlyWhenBlocked`: detour only once held up).
export function prepareHuntPathSteering(actor, env, { onlyWhenBlocked = false } = {}) {
  if (!actor || !env || typeof env.readTerrain !== 'function') return false;
  const eligible = actor.actorActive && actor.wildActive && !actor.hidden && !actor.passage
    && !actor.cardState && !actor.tutorialScripted && !actor.bound && !actor.followTarget
    // A toy or light follower walks at the lure itself, not at its destination (native): no detour to hand it.
    && !actor.followFlag
    && (actor.aiState === 2 || actor.aiState === 3) && actor.positionQ12 && actor.destinationQ12;
  if (!eligible) {
    clearHuntPathSteering(actor);
    return false;
  }

  const posPx = [actor.positionQ12[0] / Q12, actor.positionQ12[1] / Q12];
  const destPx = [actor.destinationQ12[0] / Q12, actor.destinationQ12[1] / Q12];

  // Continue an existing detour if the AI has not reassigned a new destination.
  const steer = actor.huntSteer;
  if (steer) {
    const activeWp = steer.waypoints[steer.index];
    // A wall stop sets the destination to where the walker stands; the walk itself is not over (AI audit CX-G1).
    const wallStop = activeWp && sameQ12(actor.destinationQ12, actor.positionQ12) && !sameQ12(activeWp, actor.positionQ12);
    if (wallStop) {
      const finalQ12 = steer.finalQ12;
      clearHuntPathSteering(actor);
      return planDetour(actor, posPx, [finalQ12[0] / Q12, finalQ12[1] / Q12], env, finalQ12);
    }
    if (!activeWp || !sameQ12(actor.destinationQ12, activeWp)) {
      // External AI or food/decoy logic picked a fresh destination; replan below.
      clearHuntPathSteering(actor);
    } else {
      const wpPx = [activeWp[0] / Q12, activeWp[1] / Q12];
      // Turn early only when the next leg (to the next waypoint, or to the goal after the last) is in plain sight.
      const nextPoint = steer.waypoints[steer.index + 1] ?? steer.finalQ12;
      const nextClear = huntLineOfSightClear(posPx, [nextPoint[0] / Q12, nextPoint[1] / Q12], env);
      const stepPx = (actor.speedQ12 > 0 ? actor.speedQ12 / Q12 : 1) * (actor.aiState === 3 ? 2 : 1);
      if (Math.hypot(posPx[0] - wpPx[0], posPx[1] - wpPx[1]) <= Math.max(WAYPOINT_REACHED_PX, stepPx) || nextClear) {
        steer.index++;
        if (steer.index >= steer.waypoints.length) {
          // The last leg ends on the goal itself, not on the centre of its tile.
          const finalQ12 = steer.finalQ12;
          clearHuntPathSteering(actor);
          if (huntLineOfSightClear(posPx, [finalQ12[0] / Q12, finalQ12[1] / Q12], env)) actor.destinationQ12 = [...finalQ12];
          return false;
        }
        actor.destinationQ12 = [...steer.waypoints[steer.index]];
      }
      return true;
    }
  }

  // The original grids wait until the walker is actually held up (food pursuit or a contact stall), so their
  // unobstructed patrols stay step for step what they were (AI review HF-R4).
  if (onlyWhenBlocked && env.adaptation !== HUNT_ESCAPE_FLOW.expansionAdaptation
    && !actor.foodTarget && !actor.seekingFood && (actor.stuckTicks ?? 0) < 4) return false;

  // Look once per destination: a straight line that is clear stays the native walk, step for step.
  const destKey = `${actor.destinationQ12[0]},${actor.destinationQ12[1]}`;
  if (actor.huntSteerChecked === destKey) return false;
  if (actor.huntSteerMiss) {
    const miss = actor.huntSteerMiss;
    if (miss.ticks > 0 && miss.dest === destKey && miss.tile === tileKey(posPx)) { miss.ticks--; return false; }
    delete actor.huntSteerMiss;
  }
  if (Math.hypot(destPx[0] - posPx[0], destPx[1] - posPx[1]) < WAYPOINT_ARRIVE_PX || huntLineOfSightClear(posPx, destPx, env)) {
    actor.huntSteerChecked = destKey;
    return false;
  }
  return planDetour(actor, posPx, destPx, env, actor.destinationQ12);
}

// Plan a detour to `finalQ12`; on failure remember the search (CX-G2) and leave the native walk alone.
function planDetour(actor, posPx, destPx, env, finalQ12) {
  const route = planHuntSteerRoute(posPx, destPx, env);
  const destKey = `${finalQ12[0]},${finalQ12[1]}`;
  if (!route || !route.length) {
    actor.huntSteerMiss = { dest: destKey, tile: tileKey(posPx), ticks: FAILED_SEARCH_TICKS };
    if (!sameQ12(actor.destinationQ12, finalQ12)) actor.destinationQ12 = [...finalQ12];
    return false;
  }
  const waypoints = route.map(([x, y]) => [Math.round(x * Q12), Math.round(y * Q12), 0]);
  actor.huntSteer = { finalQ12: [...finalQ12], waypoints, index: 0 };
  actor.destinationQ12 = [...waypoints[0]];
  return true;
}

// ---------------------------------------------------------------- escape flow (HUNT_WILD_FLEE_20261221)
// A bound wild struggles toward an escape cell. On the original maps it followed the map's own direction
// bytes; the rebuilt 180x180 maps kept those bytes (and "up" on every grown tile), so it ran up, down, left or
// right into rocks and stayed there (Owner 2026-12-21: 「只會左右上下逃跑然後撞到東西…沒有尋路…往洞口跑」).
// Here one flow field per map holds the walking cost from every tile to the nearest cave mouth (its two
// anchor tiles, the native escape cells of a cave); a tile no cave can be reached from falls back to the
// nearest other escape cell (the map edge band). Integer costs, zero RNG, built once per map.
export const HUNT_ESCAPE_FLOW = Object.freeze({
  adaptation: 'HUNT_WILD_FLEE_20261221',
  // Only the rebuilt maps carry stale direction bytes; the original 128x128 grids keep their own.
  expansionAdaptation: 'OWNER_APPROVED_HUNT_EXPANSION_REVIEW_20261019',
  straightCost: 10, diagonalCost: 14, wallSideCost: 6, lookaheadTiles: 6,
  // A wild in a pocket with no way out runs to the pocket's far end and turns this close to it (about two tiles).
  pocketTurnCost: 20
});
const INF = 0x3fffffff;
const STEP_X = Int8Array.from(DIRS8, ([dx]) => dx), STEP_Y = Int8Array.from(DIRS8, ([, dy]) => dy);
const flowCache = new WeakMap();

// Dial's bucket queue: every edge costs 10..20, so a ring of 21 buckets orders the search without a heap.
function dijkstra(width, height, free, nearWall, goals) {
  const dist = new Int32Array(width * height).fill(INF);
  const { straightCost, diagonalCost, wallSideCost } = HUNT_ESCAPE_FLOW;
  const RING = diagonalCost + wallSideCost + 1;
  const buckets = Array.from({ length: RING }, () => []);
  let pending = 0;
  for (const i of goals) { if (dist[i] !== 0) { dist[i] = 0; buckets[0].push(i); pending++; } }
  for (let c = 0; pending > 0; c++) {
    const bucket = buckets[c % RING];
    while (bucket.length) {
      const i = bucket.pop(); pending--;
      if (dist[i] !== c) continue;
      const x = i % width, y = (i - x) / width;
      for (let k = 0; k < 8; k++) {
        const dx = STEP_X[k], dy = STEP_Y[k], nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const n = ny * width + nx;
        if (!free[n]) continue;
        const diagonal = dx !== 0 && dy !== 0;
        if (diagonal && (!free[y * width + nx] || !free[ny * width + x])) continue;
        const nc = c + (diagonal ? diagonalCost : straightCost) + (nearWall[n] ? wallSideCost : 0);
        if (nc < dist[n]) { dist[n] = nc; buckets[nc % RING].push(n); pending++; }
      }
    }
  }
  return dist;
}

// Pockets: ground from which no escape cell can be reached (AI review HF-R5 found 13 of 32 Mine and Ice spawns
// there). Each pocket gets two far ends by a double sweep (the tile farthest from a seed tile of the pocket, then the
// tile farthest from that one) and the walking cost to each end. Same moves as the flow field, zero RNG.
function pocketRoutes(W, H, free, nearWall, hasExit) {
  const N = W * H, pocket = new Int32Array(N).fill(-1), seeds = [];
  let tiles = 0;
  for (let s = 0; s < N; s++) {
    if (!free[s] || pocket[s] !== -1 || hasExit(s)) continue;
    const id = seeds.length;
    seeds.push(s); pocket[s] = id;
    const stack = [s];
    while (stack.length) {
      const i = stack.pop(); tiles++;
      const x = i % W, y = (i - x) / W;
      for (let k = 0; k < 8; k++) {
        const dx = STEP_X[k], dy = STEP_Y[k], nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx;
        if (!free[n] || pocket[n] !== -1) continue;
        if (dx && dy && (!free[y * W + nx] || !free[ny * W + x])) continue;
        pocket[n] = id; stack.push(n);
      }
    }
  }
  if (!seeds.length) return null;
  const farthest = (field) => {
    const best = new Int32Array(seeds.length).fill(-1);
    for (let i = 0; i < N; i++) {
      const id = pocket[i];
      if (id >= 0 && field[i] < INF && (best[id] < 0 || field[i] > field[best[id]])) best[id] = i;
    }
    return [...best].filter((i) => i >= 0);
  };
  const toA = dijkstra(W, H, free, nearWall, farthest(dijkstra(W, H, free, nearWall, seeds)));
  const toB = dijkstra(W, H, free, nearWall, farthest(toA));
  return { tiles, toA, toB };
}

/**
 * The escape flow field of a rebuilt hunt map, or null (an original map, or no escape cell at all).
 * `nextPointFrom(px, py)` is the farthest point down the field the wild can walk to in a straight line
 * (up to `lookaheadTiles` tiles), in native pixels, or null on an escape cell, a blocked tile or a tile
 * from which no escape cell can be reached.
 */
export function huntEscapeFlow(env) {
  if (!env || typeof env.readTerrain !== 'function' || typeof env.readDirectionCell !== 'function'
    || env.adaptation !== HUNT_ESCAPE_FLOW.expansionAdaptation || !(env.width > 0) || !(env.height > 0)) return null;
  if (flowCache.has(env)) return flowCache.get(env);
  const W = env.width, H = env.height, N = W * H;
  const free = new Uint8Array(N), nearWall = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) free[y * W + x] = isStandable(env, x, y) ? 1 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!free[y * W + x]) continue;
    for (const [dx, dy] of DIRS8) { const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || !free[ny * W + nx]) { nearWall[y * W + x] = 1; break; } }
  }
  const caveGoals = [], escapeGoals = [];
  for (const group of env.caveGroups ?? []) for (const cave of group.caves) for (const [x, y] of cave.anchorTiles)
    if (free[y * W + x]) caveGoals.push(y * W + x);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (free[y * W + x] && env.readDirectionCell(x, y)?.escapeBoundary) escapeGoals.push(y * W + x);
  if (!caveGoals.length && !escapeGoals.length) { flowCache.set(env, null); return null; }
  const toCave = caveGoals.length ? dijkstra(W, H, free, nearWall, caveGoals) : null;
  const toEdge = escapeGoals.length ? dijkstra(W, H, free, nearWall, escapeGoals) : null;
  const fieldAt = (i) => (toCave && toCave[i] < INF ? toCave : toEdge && toEdge[i] < INF ? toEdge : null);
  const roam = pocketRoutes(W, H, free, nearWall, (i) => fieldAt(i) !== null);
  const flow = Object.freeze({
    goalKind: caveGoals.length ? 'CAVE' : 'EDGE',
    /** Ground tiles from which no escape cell can be reached (pockets the wild roams instead). */
    pocketTiles: roam ? roam.tiles : 0,
    distanceAt(tx, ty) {
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return null;
      const field = fieldAt(ty * W + tx);
      return field ? field[ty * W + tx] : null;
    },
    inPocket(tx, ty) {
      return !!roam && tx >= 0 && ty >= 0 && tx < W && ty < H && roam.toA[ty * W + tx] < INF;
    },
    // `memo` (the actor) keeps which end of its pocket a wild with no way out is running to.
    nextPointFrom(px, py, memo = null) {
      const tx = Math.floor(px / 8), ty = Math.floor(py / 8);
      if (tx < 0 || ty < 0 || tx >= W || ty >= H) return null;
      let i = ty * W + tx;
      let field = fieldAt(i);
      if (!field && roam && roam.toA[i] < INF) {
        // No cave or edge to reach: run for the far end of the pocket, and back again, so it never stands at a wall
        // waiting to be caught (AI review HF-R5). Which end first: the farther one.
        let end = memo?.huntFleeEnd === 0 || memo?.huntFleeEnd === 1 ? memo.huntFleeEnd : (roam.toA[i] >= roam.toB[i] ? 0 : 1);
        if ((end === 0 ? roam.toA : roam.toB)[i] <= HUNT_ESCAPE_FLOW.pocketTurnCost) end = 1 - end;
        if (memo) memo.huntFleeEnd = end;
        field = end === 0 ? roam.toA : roam.toB;
      }
      if (!field || field[i] === 0) return null;
      // Walk down the field (no corner cutting), then aim at the farthest of those tiles in plain sight.
      const path = [];
      for (let step = 0; step < HUNT_ESCAPE_FLOW.lookaheadTiles; step++) {
        const x = i % W, y = (i - x) / W;
        let best = -1, bestCost = field[i];
        for (const [dx, dy] of DIRS8) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const n = ny * W + nx;
          if (!free[n] || (dx && dy && (!free[y * W + nx] || !free[ny * W + x]))) continue;
          if (field[n] < bestCost) { bestCost = field[n]; best = n; }
        }
        if (best < 0) break;
        i = best; path.push(i);
        if (field[i] === 0) break;
      }
      if (!path.length) return null;
      const centre = (n) => [(n % W) * 8 + 4, Math.floor(n / W) * 8 + 4];
      for (let k = path.length - 1; k > 0; k--) if (huntLineOfSightClear([px, py], centre(path[k]), env)) return centre(path[k]);
      return centre(path[0]);
    }
  });
  flowCache.set(env, flow);
  return flow;
}
