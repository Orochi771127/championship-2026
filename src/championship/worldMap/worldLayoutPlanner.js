// World map: the world of one trip (Owner 2026-11-30: 「地圖連結的排放跟怪物的位置跟撤離能不能每次都隨機產生」).
//
// Reads the hunt maps' walkability (hunt-art-expansions-20261023.json `environments`, passed in,
// never edited) and builds, from one seed: where the sixteen zones sit on the grid, the pair of exits
// on every joined side, warp points between the pieces of maps that cliffs split, and where this
// trip's monster packs, chests, bosses and extraction points stand. Positions only: what appears there,
// how strong it is and what it drops belong to the battle and item rules (batches 2 and 3).
//
// Pure and deterministic: the same seed and data give the same world. No DOM, no Pixi, no save.
// Product-authored for the new mode: zone tiers, grid size, counts and all scoring weights.

// mapId, biome, Chinese gate name (text/zhHant.js GATE_NAMES), globe lon/lat
// (presentation/vs2/gateWorldLayout.js) and the new mode's own difficulty tier.
export const ZONES = Object.freeze([
  ['hm01', 'Grass',   '戴納草原',    4,  24, 0],
  ['hm02', 'Savanna', '驅動莽原',   56,  22, 3],
  ['hm03', 'Forest',  '模組之森',  -30,  34, 1],
  ['hm04', 'Jungle',  '啟動叢林',  -24, -15, 2],
  ['hm05', 'Damp',    '黏滑沼澤',   12, -14, 1],
  ['hm06', 'Seaside', '波浪海岸',   53, -20, 4],
  ['hm08', 'Canyon',  '南橋峽谷', -164, -25, 3],
  ['hm09', 'Mine',    '克隆礦坑', -113,  29, 4],
  ['hm10', 'Factory', '杜比工廠',  -78,  16, 4],
  ['hm11', 'Sewer',   '下水道路',  -78, -24, 2],
  ['hm13', 'Ice',     '雪之國度',  168,  52, 5],
  ['hm14', 'Crag',    '裂岩地帶', -162,  15, 5],
  ['hm15', 'Volcano', '岩漿山脈',  157, -23, 6],
  ['hm16', 'Desert',  '灼熱沙漠',   94,  34, 2],
  ['hm17', 'Oasis',   '澄澈綠洲',   94,  -7, 6],
  ['hm18', 'Ruins',   '臨界遺跡', -114, -15, 7]
].map(([mapId, biomeId, name, lon, lat, tier]) => Object.freeze({ mapId, biomeId, name, lon, lat, tier })));

export const GRID = Object.freeze({ cols: 4, rows: 5 });
export const START_MAP = 'hm01';
const SIZE = 180;
const MIN_EXIT_RUN = 6;        // tiles of walkable border needed for an exit
const EXIT_WIDTH = 8;          // widest exit strip
const MIN_PIECE = 0.015;       // a cliff-separated piece smaller than this share is scenery
const SIDES = Object.freeze(['N', 'S', 'W', 'E']);
const OPPOSITE = Object.freeze({ N: 'S', S: 'N', W: 'E', E: 'W' });
const STEP = Object.freeze({ N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] });

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export function decodeTerrain(environment) {
  const { width, height, terrainRuns } = environment;
  if (width !== SIZE || height !== SIZE) throw new Error(`UNEXPECTED_FIELD_SIZE ${width}x${height}`);
  const terrain = new Uint8Array(width * height);
  let at = 0;
  for (const [count, value] of terrainRuns) { terrain.fill(value, at, at + count); at += count; }
  if (at !== terrain.length) throw new Error('TERRAIN_RUN_LENGTH_MISMATCH');
  return terrain;
}

const walkable = value => value !== 1;   // water (2) is walkable but slow in the new mode
const sideIndex = (side, i) => side === 'N' ? i : side === 'S' ? (SIZE - 1) * SIZE + i : side === 'W' ? i * SIZE : i * SIZE + SIZE - 1;

function labelPieces(terrain) {
  const piece = new Int16Array(terrain.length).fill(-1);
  const sizes = [];
  for (let start = 0; start < terrain.length; start++) {
    if (!walkable(terrain[start]) || piece[start] >= 0) continue;
    const id = sizes.length; let count = 0; const stack = [start]; piece[start] = id;
    while (stack.length) {
      const i = stack.pop(); count++;
      const x = i % SIZE, y = (i / SIZE) | 0;
      if (x > 0 && walkable(terrain[i - 1]) && piece[i - 1] < 0) { piece[i - 1] = id; stack.push(i - 1); }
      if (x < SIZE - 1 && walkable(terrain[i + 1]) && piece[i + 1] < 0) { piece[i + 1] = id; stack.push(i + 1); }
      if (y > 0 && walkable(terrain[i - SIZE]) && piece[i - SIZE] < 0) { piece[i - SIZE] = id; stack.push(i - SIZE); }
      if (y < SIZE - 1 && walkable(terrain[i + SIZE]) && piece[i + SIZE] < 0) { piece[i + SIZE] = id; stack.push(i + SIZE); }
    }
    sizes.push(count);
  }
  return { piece, sizes };
}

// Chebyshev clearance to the nearest obstacle or map edge.
function clearanceOf(terrain, open = walkable) {
  const clear = new Int16Array(terrain.length).fill(-1);
  let frontier = [];
  for (let i = 0; i < terrain.length; i++) {
    const x = i % SIZE, y = (i / SIZE) | 0;
    if (!open(terrain[i])) { clear[i] = 0; frontier.push(i); }
    else if (x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1) { clear[i] = 1; frontier.push(i); }
  }
  while (frontier.length) {
    const next = [];
    for (const i of frontier) {
      const x = i % SIZE, y = (i / SIZE) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
        const k = ny * SIZE + nx;
        if (clear[k] < 0) { clear[k] = clear[i] + 1; next.push(k); }
      }
    }
    frontier = next;
  }
  return clear;
}

const EXIT_CORRIDOR = 8;        // tiles inward from the border that an exit's ground must reach
const inward = (side, i, depth) => side === 'N' ? depth * SIZE + i : side === 'S' ? (SIZE - 1 - depth) * SIZE + i
  : side === 'W' ? i * SIZE + depth : i * SIZE + SIZE - 1 - depth;

function borderRuns(terrain, piece, usable, side) {
  const runs = []; let from = -1, id = -1;
  for (let i = 0; i <= SIZE; i++) {
    const cell = i < SIZE ? sideIndex(side, i) : -1;
    // A way out must be a corridor, not a one-tile rim: every cell EXIT_CORRIDOR tiles inward is ground.
    let open = cell >= 0 && walkable(terrain[cell]) && usable.has(piece[cell]);
    for (let depth = 1; open && depth < EXIT_CORRIDOR; depth++) open = walkable(terrain[inward(side, i, depth)]);
    const here = open ? piece[cell] : -1;
    if (here !== id) {
      if (id >= 0 && i - from >= MIN_EXIT_RUN) runs.push({ from, to: i - 1, piece: id });
      from = i; id = here;
    }
  }
  return runs;
}

// Nearest cell pair between the already-joined pieces and one more piece: a warp pair.
function nearestPair(piece, joined, target, clear) {
  const from = new Int32Array(piece.length).fill(-1);
  let frontier = [];
  for (let i = 0; i < piece.length; i++) if (joined.has(piece[i])) { from[i] = i; frontier.push(i); }
  let found = -1;
  while (frontier.length && found < 0) {
    const next = [];
    for (const i of frontier) {
      const x = i % SIZE, y = (i / SIZE) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= SIZE || ny >= SIZE) continue;
        const k = ny * SIZE + nx;
        if (from[k] >= 0) continue;
        from[k] = from[i];
        if (piece[k] === target) { found = k; break; }
        next.push(k);
      }
      if (found >= 0) break;
    }
    frontier = next;
  }
  if (found < 0) return null;
  // Step each end to the roomiest cell of its own piece within 6 tiles.
  const settle = (cell) => {
    const id = piece[cell], cx = cell % SIZE, cy = (cell / SIZE) | 0;
    let best = cell;
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 2 || y < 2 || x >= SIZE - 2 || y >= SIZE - 2) continue;
      const k = y * SIZE + x;
      if (piece[k] === id && Math.min(clear[k], 3) > Math.min(clear[best], 3)) best = k;
    }
    return best;
  };
  const a = settle(from[found]), b = settle(found);
  return { a: [a % SIZE, (a / SIZE) | 0], b: [b % SIZE, (b / SIZE) | 0] };
}

export function surveyZone(zone, environment) {
  const terrain = decodeTerrain(environment);
  const { piece, sizes } = labelPieces(terrain);
  const clear = clearanceOf(terrain);
  const total = SIZE * SIZE;
  const order = sizes.map((size, id) => ({ id, size })).sort((a, b) => b.size - a.size);
  const kept = order.filter(entry => entry.size / total >= MIN_PIECE);
  const usable = new Set(kept.map(entry => entry.id));
  const joined = new Set([kept[0].id]);
  const warps = [];
  for (const entry of kept.slice(1)) {
    const pair = nearestPair(piece, joined, entry.id, clear);
    if (!pair) throw new Error(`NO_WARP_PAIR ${zone.mapId} piece ${entry.id}`);
    warps.push(pair); joined.add(entry.id);
  }
  const runs = Object.fromEntries(SIDES.map(side => [side, borderRuns(terrain, piece, usable, side)]));
  let water = 0, walk = 0;
  for (const value of terrain) { if (walkable(value)) walk++; if (value === 2) water++; }
  // A boss arena wants dry open ground: clearance counted with water as an obstacle.
  const dryClear = clearanceOf(terrain, value => walkable(value) && value !== 2);
  let throne = -1;
  for (let i = 0; i < total; i++) if (usable.has(piece[i]) && (throne < 0 || dryClear[i] > dryClear[throne])) throne = i;
  return {
    terrain, piece, clear, dryClear, usable, runs, warps,
    stats: {
      walkableShare: +(walk / total).toFixed(3), waterShare: +(water / total).toFixed(3),
      pieces: kept.map(entry => +(entry.size / total).toFixed(3)),
      reachableShare: +(kept.reduce((sum, entry) => sum + entry.size, 0) / total).toFixed(3)
    },
    throne: { cell: [throne % SIZE, (throne / SIZE) | 0], clearance: dryClear[throne] }
  };
}

const THRONE_MIN_CLEARANCE = 12;   // tiles of dry open ground around a boss
const THRONE_EXIT_DISTANCE = 36;   // a boss never sits on top of a way in

// The roomiest dry spot that is far from every exit of the zone.
function pickThrone(survey, exits) {
  const doors = exits.map(exit => {
    const mid = (exit.from + exit.to) / 2;
    return exit.side === 'N' ? [mid, 0] : exit.side === 'S' ? [mid, SIZE - 1] : exit.side === 'W' ? [0, mid] : [SIZE - 1, mid];
  });
  let best = -1;
  for (let i = 0; i < survey.terrain.length; i++) {
    if (!survey.usable.has(survey.piece[i]) || survey.dryClear[i] < THRONE_MIN_CLEARANCE) continue;
    const x = i % SIZE, y = (i / SIZE) | 0;
    if (doors.some(([dx, dy]) => Math.hypot(x - dx, y - dy) < THRONE_EXIT_DISTANCE)) continue;
    if (best < 0 || survey.dryClear[i] > survey.dryClear[best]) best = i;
  }
  return best < 0 ? null : { cell: [best % SIZE, (best / SIZE) | 0], clearance: survey.dryClear[best] };
}

function unwrapLongitude(zones) {
  // Cut the globe at its widest empty gap so neighbours across the date line stay neighbours.
  const sorted = zones.map(zone => zone.lon).sort((a, b) => a - b);
  let cut = sorted[0], widest = sorted[0] + 360 - sorted[sorted.length - 1];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - sorted[i - 1] > widest) { widest = sorted[i] - sorted[i - 1]; cut = sorted[i]; }
  }
  return zones.map(zone => (zone.lon - cut + 360) % 360);
}

// geoWeight 1 keeps the zones near their place on the gate globe (the fixed draft).
// geoWeight 0 lets every seed give a different world: only the joins, the way out
// from the start and the rising difficulty are kept (a trip's random layout).
export function planGrid(zones, surveys, { seed = 20261130, geoWeight = 1, restarts = 24, steps = 60000 } = {}) {
  const random = mulberry32(seed);
  const cells = GRID.cols * GRID.rows;
  const lon = unwrapLongitude(zones);
  const lonMin = Math.min(...lon), lonMax = Math.max(...lon);
  const latMin = Math.min(...zones.map(z => z.lat)), latMax = Math.max(...zones.map(z => z.lat));
  const want = zones.map((zone, i) => [
    (lon[i] - lonMin) / (lonMax - lonMin) * (GRID.cols - 1),
    (latMax - zone.lat) / (latMax - latMin) * (GRID.rows - 1)
  ]);
  const open = zones.map((zone, i) => Object.fromEntries(SIDES.map(side => [side, surveys[i].runs[side].length > 0])));
  const startIndex = zones.findIndex(zone => zone.mapId === START_MAP);

  const linksOf = (board) => {
    const links = [];
    for (let cell = 0; cell < cells; cell++) {
      const a = board[cell]; if (a < 0) continue;
      const col = cell % GRID.cols, row = (cell / GRID.cols) | 0;
      if (col < GRID.cols - 1) { const b = board[cell + 1]; if (b >= 0 && open[a].E && open[b].W) links.push([a, b, 'E']); }
      if (row < GRID.rows - 1) { const b = board[cell + GRID.cols]; if (b >= 0 && open[a].S && open[b].N) links.push([a, b, 'S']); }
    }
    return links;
  };
  const score = (board) => {
    const links = linksOf(board);
    const next = zones.map(() => []);
    for (const [a, b] of links) { next[a].push(b); next[b].push(a); }
    const distance = zones.map(() => -1); distance[startIndex] = 0;
    const queue = [startIndex];
    for (let head = 0; head < queue.length; head++) {
      for (const b of next[queue[head]]) if (distance[b] < 0) { distance[b] = distance[queue[head]] + 1; queue.push(b); }
    }
    const unreachable = distance.filter(d => d < 0).length;
    let geo = 0;
    for (let cell = 0; cell < cells; cell++) {
      const z = board[cell]; if (z < 0) continue;
      geo += Math.hypot(cell % GRID.cols - want[z][0], ((cell / GRID.cols) | 0) - want[z][1]);
    }
    let inversions = 0;
    for (let a = 0; a < zones.length; a++) for (let b = 0; b < zones.length; b++) {
      if (zones[a].tier < zones[b].tier && distance[a] > distance[b] && distance[b] >= 0) inversions += distance[a] - distance[b];
    }
    const deadEnds = next.filter(list => list.length === 1).length;
    return { cost: unreachable * 1000 + geo * geoWeight + inversions * 1.5 - links.length * 2.5 + deadEnds * 1.5, links, distance, unreachable };
  };

  let best = null;
  for (let restart = 0; restart < restarts; restart++) {
    const board = new Array(cells).fill(-1);
    const order = [...Array(cells).keys()].map(cell => [random(), cell]).sort((a, b) => a[0] - b[0]).map(entry => entry[1]);
    zones.forEach((_, i) => { board[order[i]] = i; });
    let current = score(board);
    for (let step = 0; step < steps; step++) {
      const a = (random() * cells) | 0, b = (random() * cells) | 0;
      if (a === b || board[a] === board[b]) continue;
      [board[a], board[b]] = [board[b], board[a]];
      const trial = score(board);
      const heat = 6 * (1 - step / steps) + 0.02;
      if (trial.cost <= current.cost || random() < Math.exp((current.cost - trial.cost) / heat)) current = trial;
      else [board[a], board[b]] = [board[b], board[a]];
      if (!best || current.cost < best.cost) best = { ...current, board: board.slice() };
    }
  }
  if (best.unreachable) throw new Error('WORLD_GRID_NOT_CONNECTED');
  return best;
}

function pairExits(a, b, side, surveys) {
  // Runs whose centres line up best; each exit is at most EXIT_WIDTH wide.
  const runsA = surveys[a].runs[side], runsB = surveys[b].runs[OPPOSITE[side]];
  let pick = null;
  for (const ra of runsA) for (const rb of runsB) {
    const offset = Math.abs((ra.from + ra.to) / 2 - (rb.from + rb.to) / 2);
    const overlap = Math.min(ra.to, rb.to) - Math.max(ra.from, rb.from) + 1;
    const cost = overlap >= MIN_EXIT_RUN ? -overlap : offset + 200;
    if (!pick || cost < pick.cost) pick = { ra, rb, cost, overlap };
  }
  const aligned = pick.overlap >= MIN_EXIT_RUN;
  const strip = (run, other) => {
    const centre = aligned ? (Math.max(run.from, other.from) + Math.min(run.to, other.to)) / 2 : (run.from + run.to) / 2;
    const width = Math.min(EXIT_WIDTH, run.to - run.from + 1);
    const from = Math.max(run.from, Math.min(run.to - width + 1, Math.round(centre - (width - 1) / 2)));
    return { from, to: from + width - 1 };
  };
  return { a: strip(pick.ra, pick.rb), b: strip(pick.rb, pick.ra), aligned };
}

// The fixed draft shown to the Owner (geography kept); one trip's world comes from buildTripWorld.
export function buildLayout(expansions, options = {}) {
  return buildLayoutFrom(expansions, options);
}

function buildLayoutFrom(expansions, options = {}) {
  const surveys = ZONES.map(zone => {
    const environment = expansions.environments[`field_${zone.mapId}_01`];
    if (!environment) throw new Error(`MISSING_ENVIRONMENT ${zone.mapId}`);
    return surveyZone(zone, environment);
  });
  const plan = planGrid(ZONES, surveys, options);
  const zones = ZONES.map((zone, i) => {
    const cell = plan.board.indexOf(i);
    return {
      mapId: zone.mapId, fieldId: `field_${zone.mapId}_01`, biomeId: zone.biomeId, name: zone.name, tier: zone.tier,
      cell: [cell % GRID.cols, (cell / GRID.cols) | 0], stepsFromStart: plan.distance[i],
      ...surveys[i].stats,
      openSides: SIDES.filter(side => surveys[i].runs[side].length > 0),
      bossThrone: null, widestDryClearance: surveys[i].throne.clearance,
      warps: surveys[i].warps, exits: []
    };
  });
  for (const [a, b, side] of plan.links) {
    const pair = pairExits(a, b, side, surveys);
    zones[a].exits.push({ side, toMap: ZONES[b].mapId, from: pair.a.from, to: pair.a.to, aligned: pair.aligned });
    zones[b].exits.push({ side: OPPOSITE[side], toMap: ZONES[a].mapId, from: pair.b.from, to: pair.b.to, aligned: pair.aligned });
  }
  // The start zone is the safe way in: no boss there.
  zones.forEach((zone, i) => { if (zone.mapId !== START_MAP) zone.bossThrone = pickThrone(surveys[i], zone.exits); });
  if (options.surveysOut) options.surveysOut.push(...surveys);
  return {
    schema: 'WORLD_MAP_LAYOUT_DRAFT.v1', status: 'DRAFT_FOR_OWNER_REVIEW', generatedBy: 'scripts/world-map/plan-world-layout.mjs',
    source: 'src/data/championship/catalogs/hunt-art-expansions-20261023.json (read-only)',
    grid: { ...GRID }, tileSize: 16, zoneTiles: SIZE, startMap: START_MAP, links: plan.links.length, zones
  };
}

// Every exit strip must be walkable border in a reachable piece, and every warp end walkable.
export function checkLayout(layout, expansions, surveys = null) {
  const problems = [];
  const byMap = new Map(layout.zones.map(zone => [zone.mapId, zone]));
  for (const zone of layout.zones) {
    const survey = surveys?.[layout.zones.indexOf(zone)] ?? surveyZone(zone, expansions.environments[zone.fieldId]);
    for (const exit of zone.exits) {
      for (let i = exit.from; i <= exit.to; i++) {
        const cell = sideIndex(exit.side, i);
        if (!walkable(survey.terrain[cell]) || !survey.usable.has(survey.piece[cell])) problems.push(`${zone.mapId} ${exit.side} exit cell ${i} is not reachable ground`);
      }
      const back = byMap.get(exit.toMap)?.exits.find(other => other.toMap === zone.mapId && other.side === OPPOSITE[exit.side]);
      if (!back) problems.push(`${zone.mapId} ${exit.side} -> ${exit.toMap} has no return exit`);
      const [dx, dy] = STEP[exit.side], there = byMap.get(exit.toMap);
      if (there && (there.cell[0] !== zone.cell[0] + dx || there.cell[1] !== zone.cell[1] + dy)) problems.push(`${zone.mapId} ${exit.side} does not face ${exit.toMap}`);
    }
    for (const warp of zone.warps) for (const [x, y] of [warp.a, warp.b]) {
      if (!walkable(survey.terrain[y * SIZE + x])) problems.push(`${zone.mapId} warp end ${x},${y} is blocked`);
    }
    if (!zone.exits.length) problems.push(`${zone.mapId} has no exit`);
  }
  return problems;
}


// ---------------------------------------------------------------------------------------------
// One trip (Owner 2026-11-30): a new arrangement every time, and new places for packs, chests,
// bosses and extraction points. Start zone and rising difficulty stay fixed.

export const TRIP_RULES = Object.freeze({
  bossZones: 3,            // zones holding a boss this trip
  extractionZones: 3,      // zones holding an extraction point; one is near the start
  nearExtractionSteps: 2,  // "near": at most this many zones from the start
  packsBase: 4, packsPerTier: 1, packsMax: 10,
  packSize: [3, 6],        // minions a pack suggests (the battle rules decide the real count)
  eliteShareBase: 0.15, eliteSharePerTier: 0.08,
  chests: [2, 4],
  packSpacing: 22,         // tiles between packs
  chestSpacing: 16,
  keepFromDoor: 20,        // tiles a pack keeps from any exit or warp end
  openClearance: 3         // tiles of walkable dry ground round a pack, chest or extraction point
});

const TILE = 16;
const toWorld = cell => ({ x: cell % SIZE * TILE + TILE / 2, y: Math.floor(cell / SIZE) * TILE + TILE / 2 });

function doorsOf(zone) {
  const doors = zone.exits.map(exit => {
    const mid = (exit.from + exit.to) / 2;
    return exit.side === 'N' ? [mid, 0] : exit.side === 'S' ? [mid, SIZE - 1] : exit.side === 'W' ? [0, mid] : [SIZE - 1, mid];
  });
  for (const warp of zone.warps) doors.push(warp.a, warp.b);
  return doors;
}

// Blue-noise scatter: candidates in a seeded order, each kept only if far enough from what is kept.
function scatter(random, candidates, count, spacing, avoid = []) {
  const order = candidates.map(cell => [random(), cell]).sort((a, b) => a[0] - b[0]);
  const kept = [];
  for (const [, cell] of order) {
    if (kept.length >= count) break;
    const x = cell % SIZE, y = Math.floor(cell / SIZE);
    if (avoid.some(([ax, ay, gap]) => Math.hypot(x - ax, y - ay) < gap)) continue;
    if (kept.some(other => Math.hypot(x - other % SIZE, y - Math.floor(other / SIZE)) < spacing)) continue;
    kept.push(cell);
  }
  return kept;
}

function pickZones(random, zones, count, eligible, weightOf) {
  const pool = zones.filter(eligible), chosen = [];
  while (chosen.length < count && pool.length) {
    const total = pool.reduce((sum, zone) => sum + weightOf(zone), 0);
    let roll = random() * total, index = 0;
    for (; index < pool.length - 1; index++) { roll -= weightOf(pool[index]); if (roll < 0) break; }
    chosen.push(pool.splice(index, 1)[0]);
  }
  return chosen;
}

/** Positions for one zone this trip, in world px. survey: surveyZone() of the zone. */
export function placeZoneSpawns(zone, survey, random, { boss = false, extraction = false, rules = TRIP_RULES } = {}) {
  const doors = doorsOf(zone);
  const open = [];
  for (let i = 0; i < survey.terrain.length; i++) {
    if (survey.usable.has(survey.piece[i]) && survey.dryClear[i] >= rules.openClearance) open.push(i);
  }
  const avoidDoors = doors.map(([x, y]) => [x, y, rules.keepFromDoor]);
  const throne = boss && zone.bossThrone ? zone.bossThrone.cell : null;
  const avoidThrone = throne ? [[throne[0], throne[1], 30]] : [];
  // Extraction: open ground, away from doors and from the boss, nearer the middle than the edge.
  let extractionAt = null;
  if (extraction) {
    const middle = open.filter(cell => { const x = cell % SIZE, y = Math.floor(cell / SIZE); return x > 30 && x < SIZE - 30 && y > 30 && y < SIZE - 30; });
    const [cell] = scatter(random, middle.length ? middle : open, 1, 0, [...doors.map(([x, y]) => [x, y, 24]), ...avoidThrone]);
    if (cell !== undefined) extractionAt = cell;
  }
  const avoidExtraction = extractionAt === null ? [] : [[extractionAt % SIZE, Math.floor(extractionAt / SIZE), 20]];
  const packCount = Math.min(rules.packsMax, rules.packsBase + rules.packsPerTier * zone.tier);
  const packCells = scatter(random, open, packCount, rules.packSpacing, [...avoidDoors, ...avoidThrone, ...avoidExtraction]);
  const eliteShare = rules.eliteShareBase + rules.eliteSharePerTier * zone.tier;
  const packs = packCells.map(cell => ({ ...toWorld(cell),
    size: rules.packSize[0] + Math.floor(random() * (rules.packSize[1] - rules.packSize[0] + 1)), elite: random() < eliteShare }));
  const chestCount = rules.chests[0] + Math.floor(random() * (rules.chests[1] - rules.chests[0] + 1));
  const chestCells = scatter(random, open, chestCount, rules.chestSpacing,
    [...doors.map(([x, y]) => [x, y, 10]), ...packCells.map(cell => [cell % SIZE, Math.floor(cell / SIZE), 8]), ...avoidExtraction]);
  return {
    packs, chests: chestCells.map(toWorld),
    boss: throne ? toWorld(throne[1] * SIZE + throne[0]) : null,
    extraction: extractionAt === null ? null : toWorld(extractionAt)
  };
}

/**
 * The whole world of one trip. Tries seeds from `seed` on until a world passes the checks.
 * Returns { seed, requestedSeed, layout, zones } where every zone carries `spawns`.
 */
export function buildTripWorld(expansions, { seed, rules = TRIP_RULES, attempts = 8 } = {}) {
  if (!Number.isSafeInteger(seed)) throw new Error('WORLD_TRIP_SEED_REQUIRED');
  for (let attempt = 0; attempt < attempts; attempt++) {
    const tripSeed = (seed + attempt * 0x9E3779B1) >>> 0;
    const surveys = [];
    let layout;
    try { layout = buildLayoutFrom(expansions, { seed: tripSeed, geoWeight: 0, restarts: 2, steps: 20000, surveysOut: surveys }); }
    catch { continue; }
    if (checkLayout(layout, expansions, surveys).length) continue;
    const random = mulberry32(tripSeed ^ 0x5bd1e995);
    const near = layout.zones.filter(zone => zone.stepsFromStart >= 1 && zone.stepsFromStart <= rules.nearExtractionSteps);
    if (!near.length) continue;
    const bossZones = pickZones(random, layout.zones, rules.bossZones, zone => zone.bossThrone !== null, zone => 1 + zone.tier);
    const firstExit = pickZones(random, near, 1, () => true, () => 1);
    const extractionZones = [...firstExit, ...pickZones(random, layout.zones, rules.extractionZones - 1,
      zone => zone.mapId !== START_MAP && !firstExit.includes(zone), zone => 1 + zone.stepsFromStart)];
    const zones = layout.zones.map((zone, index) => ({
      ...zone,
      spawns: placeZoneSpawns(zone, surveys[index], random, { boss: bossZones.includes(zone), extraction: extractionZones.includes(zone), rules })
    }));
    return { seed: tripSeed, requestedSeed: seed, layout: { ...layout, status: 'TRIP', generatedBy: 'worldLayoutPlanner.buildTripWorld' }, zones };
  }
  throw new Error('WORLD_TRIP_NO_VALID_WORLD');
}
