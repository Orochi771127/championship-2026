// World map: where the sixteen zones sit and how they join, decided anew for every trip.
//
// The slow, map-reading half (which border runs are walkable, where cliffs split a map,
// where open ground is) is done once by scripts/world-map/plan-world-layout.mjs and
// committed as catalogs/world-map-zones.r1.json. This module is the fast half that runs
// when a trip starts: place the zones on the grid, pair the exits, and roll which zones
// hold a boss and which hold a way out. Pure; the same seed gives the same world.
//
// Product-authored for this mode: tiers, grid size, scoring weights, counts.

import { createWorldRandom } from './worldRandom.js';

// mapId, biome, Chinese gate name (text/zhHant.js GATE_NAMES), globe lon/lat
// (presentation/vs2/gateWorldLayout.js) and this mode's own difficulty tier.
export const WORLD_ZONES = Object.freeze([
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

export const WORLD_GRID = Object.freeze({ cols: 4, rows: 5 });
export const WORLD_START_MAP = 'hm01';
/** Narrow paths only (measured 2026-11-30): packs of minions, never a boss. */
export const WORLD_NO_BOSS_MAPS = Object.freeze(['hm01', 'hm03']);
export const WORLD_SIDES = Object.freeze(['N', 'S', 'W', 'E']);
export const WORLD_OPPOSITE = Object.freeze({ N: 'S', S: 'N', W: 'E', E: 'W' });
export const WORLD_SIDE_STEP = Object.freeze({ N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] });
export const WORLD_MIN_EXIT_RUN = 6;        // tiles of walkable border needed for an exit
export const WORLD_EXIT_WIDTH = 8;          // widest exit strip
export const WORLD_THRONE_EXIT_DISTANCE = 36;   // a boss never sits on top of a way in
const SIZE = 180;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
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

/**
 * Place the zones on the grid. open[i] = {N, S, W, E} booleans: which sides of zone i have
 * a walkable border run. geoWeight 1 keeps the zones near their place on the gate globe
 * (the fixed draft); geoWeight 0 lets every seed give a different world: only the joins,
 * the way out from the start and the rising difficulty are kept.
 */
export function planGrid(zones, open, { seed = 20261130, geoWeight = 1, restarts = 24, steps = 60000 } = {}) {
  const random = mulberry32(seed);
  const cells = WORLD_GRID.cols * WORLD_GRID.rows;
  const lon = unwrapLongitude(zones);
  const lonMin = Math.min(...lon), lonMax = Math.max(...lon);
  const latMin = Math.min(...zones.map(z => z.lat)), latMax = Math.max(...zones.map(z => z.lat));
  const want = zones.map((zone, i) => [
    (lon[i] - lonMin) / (lonMax - lonMin) * (WORLD_GRID.cols - 1),
    (latMax - zone.lat) / (latMax - latMin) * (WORLD_GRID.rows - 1)
  ]);
  const startIndex = zones.findIndex(zone => zone.mapId === WORLD_START_MAP);

  const linksOf = (board) => {
    const links = [];
    for (let cell = 0; cell < cells; cell++) {
      const a = board[cell]; if (a < 0) continue;
      const col = cell % WORLD_GRID.cols, row = (cell / WORLD_GRID.cols) | 0;
      if (col < WORLD_GRID.cols - 1) { const b = board[cell + 1]; if (b >= 0 && open[a].E && open[b].W) links.push([a, b, 'E']); }
      if (row < WORLD_GRID.rows - 1) { const b = board[cell + WORLD_GRID.cols]; if (b >= 0 && open[a].S && open[b].N) links.push([a, b, 'S']); }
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
      geo += Math.hypot(cell % WORLD_GRID.cols - want[z][0], ((cell / WORLD_GRID.cols) | 0) - want[z][1]);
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

/** Pair one exit strip on each side of a join. runsA / runsB: [{from, to}] on the two facing borders. */
export function pairExits(runsA, runsB) {
  // Runs whose centres line up best; each exit is at most WORLD_EXIT_WIDTH wide.
  let pick = null;
  for (const ra of runsA) for (const rb of runsB) {
    const offset = Math.abs((ra.from + ra.to) / 2 - (rb.from + rb.to) / 2);
    const overlap = Math.min(ra.to, rb.to) - Math.max(ra.from, rb.from) + 1;
    const cost = overlap >= WORLD_MIN_EXIT_RUN ? -overlap : offset + 200;
    if (!pick || cost < pick.cost) pick = { ra, rb, cost, overlap };
  }
  const aligned = pick.overlap >= WORLD_MIN_EXIT_RUN;
  const strip = (run, other) => {
    const centre = aligned ? (Math.max(run.from, other.from) + Math.min(run.to, other.to)) / 2 : (run.from + run.to) / 2;
    const width = Math.min(WORLD_EXIT_WIDTH, run.to - run.from + 1);
    const from = Math.max(run.from, Math.min(run.to - width + 1, Math.round(centre - (width - 1) / 2)));
    return { from, to: from + width - 1 };
  };
  return { a: strip(pick.ra, pick.rb), b: strip(pick.rb, pick.ra), aligned };
}

/** Tile at the middle of an exit strip, one tile inside the border. */
export function exitDoorTile(exit) {
  const mid = Math.round((exit.from + exit.to) / 2);
  return exit.side === 'N' ? [mid, 1] : exit.side === 'S' ? [mid, SIZE - 2] : exit.side === 'W' ? [1, mid] : [SIZE - 2, mid];
}

export const WORLD_TRIP_RULES = Object.freeze({
  bossZones: 3, extractionZones: 3, nearExtractionSteps: 2,
  // Fewer annealing steps than the fixed draft: a trip only needs a joined, rising world.
  plan: Object.freeze({ geoWeight: 0, restarts: 2, steps: 9000 }),
  seedTries: 8
});

/**
 * One trip's world. catalog: catalogs/world-map-zones.r1.json. Returns
 * { seed, grid, startMap, zones: [...], bossMaps, extractionMaps } where each zone has
 * mapId, fieldId, name, biomeId, tier, cell, stepsFromStart, threat, exits, warps, spots,
 * boss ({x, y} tile or null) and extraction ({x, y} tile or null).
 */
export function buildTripLayout(catalog, { seed = 1, rules = WORLD_TRIP_RULES } = {}) {
  const byMap = new Map(catalog.zones.map(zone => [zone.mapId, zone]));
  const surveys = WORLD_ZONES.map(zone => {
    const survey = byMap.get(zone.mapId);
    if (!survey) throw new Error(`WORLD_LAYOUT_MISSING_ZONE ${zone.mapId}`);
    return survey;
  });
  const open = surveys.map(survey => Object.fromEntries(WORLD_SIDES.map(side => [side, survey.runs[side].length > 0])));
  let plan = null, usedSeed = seed >>> 0;
  for (let attempt = 0; attempt < rules.seedTries && !plan; attempt++) {
    try { plan = planGrid(WORLD_ZONES, open, { ...rules.plan, seed: usedSeed }); }
    catch (error) { if (error?.message !== 'WORLD_GRID_NOT_CONNECTED') throw error; usedSeed = (usedSeed + 1) >>> 0; }
  }
  if (!plan) throw new Error('WORLD_LAYOUT_NO_JOINED_WORLD');

  const zones = WORLD_ZONES.map((zone, i) => {
    const cell = plan.board.indexOf(i), steps = plan.distance[i];
    return {
      mapId: zone.mapId, fieldId: `field_${zone.mapId}_01`, biomeId: zone.biomeId, name: zone.name, tier: zone.tier,
      cell: [cell % WORLD_GRID.cols, (cell / WORLD_GRID.cols) | 0], stepsFromStart: steps,
      // How hard the zone is: its own tier and how far it is from the way in, half each.
      threat: +((zone.tier + steps) / 2).toFixed(1),
      exits: [], warps: surveys[i].warps, spots: surveys[i].spots, boss: null, extraction: null
    };
  });
  for (const [a, b, side] of plan.links) {
    const pair = pairExits(surveys[a].runs[side], surveys[b].runs[WORLD_OPPOSITE[side]]);
    zones[a].exits.push({ side, toMap: WORLD_ZONES[b].mapId, from: pair.a.from, to: pair.a.to });
    zones[b].exits.push({ side: WORLD_OPPOSITE[side], toMap: WORLD_ZONES[a].mapId, from: pair.b.from, to: pair.b.to });
  }

  const random = createWorldRandom(usedSeed).fork('trip');
  const far = (tile, others, gap) => others.every(([x, y]) => Math.hypot(tile[0] - x, tile[1] - y) >= gap);
  // A throne for this trip's exits: the roomiest candidate that is not next to a way in.
  const throneOf = (zone, i) => {
    if (WORLD_NO_BOSS_MAPS.includes(zone.mapId)) return null;
    const doors = zone.exits.map(exitDoorTile);
    return surveys[i].thrones.find(throne => far(throne.cell, doors, WORLD_THRONE_EXIT_DISTANCE)) ?? null;
  };
  const thrones = zones.map(throneOf);
  // Bosses: one near, one in the middle, one far, so a short trip can still meet one.
  const bossPool = zones.map((zone, i) => i).filter(i => thrones[i] && zones[i].stepsFromStart >= 1)
    .sort((a, b) => zones[a].stepsFromStart - zones[b].stepsFromStart || a - b);
  const bossPicks = [];
  for (let band = 0; band < rules.bossZones && bossPool.length; band++) {
    const from = Math.floor(bossPool.length * band / rules.bossZones), to = Math.max(from + 1, Math.floor(bossPool.length * (band + 1) / rules.bossZones));
    const choice = random.pick(bossPool.slice(from, to).filter(i => !bossPicks.includes(i)));
    if (choice !== undefined) bossPicks.push(choice);
  }
  for (const i of bossPicks) zones[i].boss = { x: thrones[i].cell[0], y: thrones[i].cell[1], clearance: thrones[i].clearance };

  // Ways out: one within two zones of the start, the rest further on; not beside a boss.
  const index = zones.map((_, i) => i).filter(i => zones[i].mapId !== WORLD_START_MAP);
  const near = random.shuffle(index.filter(i => zones[i].stepsFromStart <= rules.nearExtractionSteps));
  const rest = random.shuffle(index.filter(i => zones[i].stepsFromStart > rules.nearExtractionSteps));
  const calm = list => [...list.filter(i => !zones[i].boss), ...list.filter(i => zones[i].boss)];
  const extractionPicks = [...calm(near).slice(0, 1)];
  for (const i of [...calm(rest), ...calm(near)]) { if (extractionPicks.length >= rules.extractionZones) break; if (!extractionPicks.includes(i)) extractionPicks.push(i); }
  for (const i of extractionPicks) {
    const zone = zones[i], doors = zone.exits.map(exitDoorTile), throne = zone.boss ? [[zone.boss.x, zone.boss.y]] : [];
    const roomy = zone.spots.filter(spot => spot[2] >= 5 && far(spot, doors, 20) && far(spot, throne, 44));
    const spot = random.pick(roomy.length ? roomy : zone.spots);
    zone.extraction = { x: spot[0], y: spot[1] };
  }
  return {
    schema: 'WORLD_MAP_TRIP_LAYOUT.v1', seed: usedSeed, grid: { ...WORLD_GRID }, tileSize: 16, zoneTiles: SIZE, startMap: WORLD_START_MAP,
    links: plan.links.length, zones,
    bossMaps: bossPicks.map(i => zones[i].mapId), extractionMaps: extractionPicks.map(i => zones[i].mapId)
  };
}

/** Problems of a trip layout that need no map data: joins, returns, counts. Empty = fine. */
export function checkTripLayout(layout, { rules = WORLD_TRIP_RULES } = {}) {
  const problems = [], byMap = new Map(layout.zones.map(zone => [zone.mapId, zone]));
  const seen = new Set([layout.startMap]), queue = [layout.startMap];
  for (let head = 0; head < queue.length; head++) {
    for (const exit of byMap.get(queue[head]).exits) if (!seen.has(exit.toMap)) { seen.add(exit.toMap); queue.push(exit.toMap); }
  }
  if (seen.size !== layout.zones.length) problems.push(`only ${seen.size} of ${layout.zones.length} zones can be reached`);
  for (const zone of layout.zones) {
    if (!zone.exits.length) problems.push(`${zone.mapId} has no exit`);
    for (const exit of zone.exits) {
      const there = byMap.get(exit.toMap), [dx, dy] = WORLD_SIDE_STEP[exit.side];
      if (!there?.exits.some(other => other.toMap === zone.mapId && other.side === WORLD_OPPOSITE[exit.side])) problems.push(`${zone.mapId} ${exit.side} -> ${exit.toMap} has no return exit`);
      if (there && (there.cell[0] !== zone.cell[0] + dx || there.cell[1] !== zone.cell[1] + dy)) problems.push(`${zone.mapId} ${exit.side} does not face ${exit.toMap}`);
      if (exit.to - exit.from + 1 < WORLD_MIN_EXIT_RUN) problems.push(`${zone.mapId} ${exit.side} exit is too narrow`);
    }
    if (zone.boss && WORLD_NO_BOSS_MAPS.includes(zone.mapId)) problems.push(`${zone.mapId} must not hold a boss`);
  }
  if (layout.bossMaps.length !== rules.bossZones) problems.push(`${layout.bossMaps.length} boss zones, wanted ${rules.bossZones}`);
  if (layout.extractionMaps.length !== rules.extractionZones) problems.push(`${layout.extractionMaps.length} extraction zones, wanted ${rules.extractionZones}`);
  if (!layout.extractionMaps.some(mapId => byMap.get(mapId).stepsFromStart <= rules.nearExtractionSteps)) problems.push('no extraction near the start');
  return problems;
}
