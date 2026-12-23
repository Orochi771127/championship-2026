// Hunt spawn clusters -- OWNER_APPROVED_ADAPTATION 2026-11-30 (HUNT_SPAWN_CLUSTERS_20261130).
// Replaces the loose spread of 2026-11-10 (HUNT_SPAWN_SPREAD_20261110: same-species groups of at most 3,
// 96 native px between groups).
//
// NOT original behaviour. The native entry (nativeHuntSpawn.js, groupNativeHuntActors) places every wild
// partner at an independent random point. Since the maps grew to 180x180 tiles (2026-11-25) the loose
// spread left a few partners far apart, and friends who played said they were too few and too hard to
// find. The Owner chose (2026-11-30): up to 32 partners, gathered in a few big clusters -- 4 to 6 per map,
// 4 to 8 partners each -- on open ground. Where the clusters are is still random and none is placed in
// the opening view: finding them by dragging the field is the hunt (Owner 2026-11-10), and the camera
// never frames them.
//
// This runs AFTER the native generation and changes positions only. It never reads or advances the native
// RNG, so the native entry, its RNG channels and every native actor field stay exactly as generated. Its
// own stream is seeded from the partners' native individual values, so a retried entry places the same.
// Coordinates are native px (8 per tile); the 2D/3D world is twice that.

// HUNT_DEEP_WATER_20261223: on a map with deep water a partner that cannot swim never starts in it. The swimmers are
// dealt first, so at most one cluster is mixed; a cluster with anyone who cannot swim lies on land or in the shallows,
// and on average no nearer to a way out than the whole field, so that the hunt stays as hard as it was.
// Without deep water every draw of the stream below is the one it was.
import { huntLandEnvironment, huntSpeciesSwims } from '../huntDeepWater.js';
import { huntEscapeFlow } from './huntPathSteering.js';

export const HUNT_SPAWN_CLUSTERS = Object.freeze({
  minClusters: 4, maxClusters: 6, minSize: 4, maxSize: 8,
  perCluster: 6,          // partners per cluster the count aims at (32 -> 5 clusters)
  radius: 58,             // a cluster fits in under half of the 256 px wide view, so it reads as one spot
  radiusFar: 76,          // members that do not fit the first ring may go this far out
  memberGap: 24,          // between two partners of one cluster (about one body width: bodies touch, never stack)
  centerGap: 192,         // between cluster centres: three quarters of a screen
  openWindow: 4, openShare: 0.7,   // a centre tile has >= 70 % standing tiles within 4 tiles around it
  minRegionTiles: 300,    // never in a small walled pocket: the standing region holds at least this many tiles
  startView: Object.freeze({ halfWidth: 128, halfHeight: 222 }),  // the portrait opening view, native px
  bottomMarginTiles: 10,  // the band the dock covers (HUNT_FIELD_WATCHDOG.bottomRoamMarginTiles)
  edgeTiles: 2, candidates: 64,
  minLandCentres: 50      // deep water: at least this many places stay for a cluster that must lie on land
});
// The hunt opens with the camera on tile (64, 64) (huntWorld.js createNativeEntryWorld spawn).
export const HUNT_START_CENTER = Object.freeze([64 * 8 + 4, 64 * 8 + 4]);
const TILE = 8, Q12 = 4096;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function seedOf(actors) {
  let h = 0x811c9dc5;
  const mix = (n) => { h = Math.imul(h ^ ((Number.isFinite(n) ? n : 0) >>> 0), 0x01000193); h ^= h >>> 13; };
  actors.forEach((actor, i) => {
    mix(i); mix(actor.speciesIndex);
    const f = actor.individual?.fields ?? {};
    for (const key of ['058', '060', '064', '068', '06c', '018']) mix(f[key]);
  });
  return h >>> 0;
}

/** Cluster sizes for `count` partners: 4-6 clusters of 4-8 once there are 16, fewer clusters of 4+ below. */
export function huntClusterSizes(count) {
  const S = HUNT_SPAWN_CLUSTERS;
  if (!Number.isSafeInteger(count) || count < 1) return [];
  const clusters = count >= S.minClusters * S.minSize
    ? Math.max(S.minClusters, Math.min(S.maxClusters, Math.round(count / S.perCluster), Math.floor(count / S.minSize)))
    : Math.max(1, Math.floor(count / S.minSize));
  const k = Math.max(clusters, Math.ceil(count / S.maxSize));
  return Array.from({ length: k }, (_, i) => Math.floor(count / k) + (i < count % k ? 1 : 0));
}

/** Standing tiles: open on all four sides, off the edges and the dock band. */
function standingGrid(env, S) {
  const { width, height } = env, grid = new Uint8Array(width * height);
  const open = (tx, ty) => tx >= S.edgeTiles && ty >= S.edgeTiles && tx < width - S.edgeTiles
    && ty < height - Math.max(S.edgeTiles, S.bottomMarginTiles) && env.isBlocked(tx, ty) === false;
  for (let ty = 0; ty < height; ty++) for (let tx = 0; tx < width; tx++)
    grid[ty * width + tx] = open(tx, ty) && open(tx + 1, ty) && open(tx - 1, ty) && open(tx, ty + 1) && open(tx, ty - 1) ? 1 : 0;
  return grid;
}

/** Size of the 4-connected standing region each tile belongs to (0 for non-standing tiles). */
function regionSizes(grid, width, height) {
  const label = new Int32Array(grid.length).fill(-1), sizes = [], out = new Int32Array(grid.length), stack = [];
  for (let start = 0; start < grid.length; start++) {
    if (!grid[start] || label[start] >= 0) continue;
    const id = sizes.length; let n = 0;
    label[start] = id; stack.push(start);
    while (stack.length) {
      const i = stack.pop(), x = i % width, y = (i - x) / width; n++;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, y > 0 ? i - width : -1, y < height - 1 ? i + width : -1])
        if (j >= 0 && grid[j] && label[j] < 0) { label[j] = id; stack.push(j); }
    }
    sizes.push(n);
  }
  for (let i = 0; i < grid.length; i++) out[i] = label[i] >= 0 ? sizes[label[i]] : 0;
  return out;
}

/**
 * `actors`: the encounter actors ({speciesIndex, positionQ12, ...}); `env`: the native terrain
 * ({width, height, isBlocked(tileX, tileY)}); `startCenter`: the opening view centre in native px.
 * Returns the actors with new positionQ12 only, or the actors unchanged when the field has no room.
 */
export function spreadHuntActors(actors, env, { startCenter = HUNT_START_CENTER } = {}) {
  if (!Array.isArray(actors) || !actors.length || typeof env?.isBlocked !== 'function'
    || !Number.isInteger(env.width) || !Number.isInteger(env.height)) return actors;
  const S = HUNT_SPAWN_CLUSTERS, random = mulberry32(seedOf(actors));
  const swims = env.deepWater ? actors.map((actor) => huntSpeciesSwims(actor.speciesIndex)) : null;
  const { field, land } = huntStartGrounds(env, { startCenter, onlySwimmers: !swims?.includes(false) });
  if (!field.standCells.length || !land.standCells.length) return actors;
  const groundOf = (member) => (swims && !swims[member] ? land : field);
  const { inStartView } = field;
  const pointIn = ([tx, ty]) => [tx * TILE + 2 + random() * (TILE - 4), ty * TILE + 2 + random() * (TILE - 4)];

  // Members: same species together, in order of first appearance, dealt into the clusters in turn.
  const order = [], bySpecies = new Map();
  actors.forEach((actor, i) => { if (!bySpecies.has(actor.speciesIndex)) bySpecies.set(actor.speciesIndex, []); bySpecies.get(actor.speciesIndex).push(i); });
  for (const members of bySpecies.values()) order.push(...members);
  if (swims) order.sort((a, b) => swims[b] - swims[a]);   // stable: the order within each half stays
  const sizes = huntClusterSizes(actors.length);
  for (let i = sizes.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [sizes[i], sizes[j]] = [sizes[j], sizes[i]]; }
  const clusters = []; let next = 0;
  for (const size of sizes) { clusters.push(order.slice(next, next + size)); next += size; }

  // Centres: best of many candidates (the farthest from the centres already placed), so clusters spread
  // over the field instead of bunching; the first one is random.
  const centres = [];
  for (let c = 0; c < clusters.length; c++) {
    const pool = clusters[c].some((member) => groundOf(member) === land) ? land.pool : field.pool;
    let best = null, bestGap = -1;
    for (let k = 0; k < S.candidates; k++) {
      const p = pointIn(pool[Math.floor(random() * pool.length)]);
      const gap = centres.reduce((d, q) => Math.min(d, Math.hypot(p[0] - q[0], p[1] - q[1])), Infinity);
      if (gap > bestGap) { best = p; bestGap = gap; }
      if (gap === Infinity) break;
    }
    centres.push(best);
  }

  const placed = [], position = new Array(actors.length);
  const clear = (p) => placed.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) >= S.memberGap);
  const linkReach = (S.radiusFar + S.memberGap) * 0.58;
  clusters.forEach((members, c) => {
    const [cx, cy] = centres[c], clusterPoints = [];
    const connected = (p) => !clusterPoints.length || clusterPoints.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= linkReach);
    members.forEach((member, m) => {
      const { standing, standCells } = groundOf(member);
      let spot = null;
      // The first member stands on the centre; the rest on a sunflower spiral around it, jittered.
      for (let attempt = 0; attempt < 48 && !spot; attempt++) {
        const reach = attempt < 24 ? S.radius : S.radiusFar;
        const r = m === 0 && attempt === 0 ? 0 : reach * Math.sqrt((m + 0.5 + random() * 0.8) / Math.max(members.length, 4)) * (0.75 + random() * 0.25);
        const angle = m * 2.39996 + random() * 1.2 + attempt * 0.7;
        const p = [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
        if (standing(...p) && clear(p) && connected(p) && !inStartView(p) === !inStartView([cx, cy])) spot = p;
      }
      // A cramped spot: the nearest free standing tile to the centre (preferring one connected to the cluster).
      if (!spot) {
        let bestD = Infinity, bestConnectedD = Infinity, connectedSpot = null;
        for (const cell of standCells) {
          const p = [cell[0] * TILE + 4, cell[1] * TILE + 4], d = Math.hypot(p[0] - cx, p[1] - cy);
          if (!clear(p)) continue;
          if (connected(p) && d < bestConnectedD) { bestConnectedD = d; connectedSpot = p; }
          if (d < bestD) { bestD = d; spot = p; }
        }
        if (connectedSpot) spot = connectedSpot;
      }
      if (spot) { position[member] = spot; placed.push(spot); clusterPoints.push(spot); }
    });
  });
  return actors.map((actor, i) => position[i]
    ? { ...actor, positionQ12: [Math.round(position[i][0] * Q12), Math.round(position[i][1] * Q12), 0] } : actor);
}

/**
 * `field`: the whole ground, for swimmers; `land`: the ground of a cluster with anyone who cannot swim. One and the
 * same object on a map without deep water, or when only swimmers came (`onlySwimmers`).
 */
export function huntStartGrounds(env, { startCenter = HUNT_START_CENTER, onlySwimmers = false } = {}) {
  const S = HUNT_SPAWN_CLUSTERS, field = spawnGround(env, S, startCenter);
  if (!env.deepWater || onlySwimmers) return { field, land: field };
  const land = spawnGround(huntLandEnvironment(env), S, startCenter);
  return { field, land: { ...land, pool: awayFromWaysOut(land.pool, field.pool, env, S.minLandCentres) } };
}

/**
 * The land places (tiles) without those nearest to a way out: as few are left out as it takes until the way out is on
 * average as long as over the whole field (`fieldPool`). Land lies at the rim of a sea map, so without this the
 * wilds there would be off the map sooner than before the deep water. At least `keep` places stay.
 */
function awayFromWaysOut(landPool, fieldPool, env, keep) {
  const flow = huntEscapeFlow(env);
  if (!flow) return landPool;
  const way = ([tx, ty]) => flow.distanceAt(tx, ty) ?? 0, sum = (pool) => pool.reduce((total, cell) => total + way(cell), 0);
  const wanted = sum(fieldPool) / fieldPool.length, nearestFirst = [...landPool].sort((a, b) => way(a) - way(b));
  let rest = sum(nearestFirst), first = 0;
  while (nearestFirst.length - first > keep && rest / (nearestFirst.length - first) < wanted) rest -= way(nearestFirst[first++]);
  return nearestFirst.slice(first);
}

/** Where partners can stand and where a cluster may have its centre, for one view of the field. */
function spawnGround(env, S, startCenter) {
  const { width, height } = env, grid = standingGrid(env, S), region = regionSizes(grid, width, height);
  const standing = (x, y) => {
    const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
    return tx >= 0 && ty >= 0 && tx < width && ty < height && grid[ty * width + tx] === 1;
  };
  // Summed-area table of standing tiles, for the open-ground test around a centre.
  const sat = new Int32Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) for (let x = 0, row = 0; x < width; x++) {
    row += grid[y * width + x]; sat[(y + 1) * (width + 1) + x + 1] = sat[y * (width + 1) + x + 1] + row;
  }
  const openShare = (tx, ty) => {
    const r = S.openWindow, x0 = Math.max(0, tx - r), y0 = Math.max(0, ty - r), x1 = Math.min(width, tx + r + 1), y1 = Math.min(height, ty + r + 1);
    const sum = sat[y1 * (width + 1) + x1] - sat[y0 * (width + 1) + x1] - sat[y1 * (width + 1) + x0] + sat[y0 * (width + 1) + x0];
    return sum / ((2 * r + 1) ** 2);
  };
  const inStartView = ([x, y]) => Math.abs(x - startCenter[0]) < S.startView.halfWidth + S.radius
    && Math.abs(y - startCenter[1]) < S.startView.halfHeight + S.radius;
  const standCells = [], centreCells = [];
  for (let ty = 0; ty < height; ty++) for (let tx = 0; tx < width; tx++) {
    const i = ty * width + tx;
    if (!grid[i]) continue;
    standCells.push([tx, ty]);
    if (region[i] >= S.minRegionTiles && openShare(tx, ty) >= S.openShare) centreCells.push([tx, ty]);
  }
  // Prefer open ground outside the opening view; fall back step by step on a cramped field.
  const awayCells = centreCells.filter(([tx, ty]) => !inStartView([tx * TILE + 4, ty * TILE + 4]));
  const pool = awayCells.length ? awayCells : centreCells.length ? centreCells : standCells;
  return { standing, inStartView, standCells, pool };
}

/** Read-only: which cluster each partner was dealt to and the centres, for tests and QA. */
export function describeHuntClusters(actors, radius = HUNT_SPAWN_CLUSTERS.radiusFar + HUNT_SPAWN_CLUSTERS.memberGap) {
  const points = actors.map((a) => [a.positionQ12[0] / Q12, a.positionQ12[1] / Q12]), seen = new Array(points.length).fill(-1), groups = [];
  points.forEach((_, i) => {
    if (seen[i] >= 0) return;
    const group = [i]; seen[i] = groups.length;
    for (let k = 0; k < group.length; k++) points.forEach((q, j) => {
      if (seen[j] < 0 && Math.hypot(points[group[k]][0] - q[0], points[group[k]][1] - q[1]) <= radius * 0.6) { seen[j] = groups.length; group.push(j); }
    });
    groups.push(group);
  });
  return groups;
}
