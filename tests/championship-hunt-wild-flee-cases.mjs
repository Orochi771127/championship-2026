// HUNT_WILD_FLEE_20261221. Owner: 「狩獵場的AI要聰明，要會逃跑，這樣狩獵道具才會派得上用場還有一些晶片可以緩速」.
// The Owner saw wilds flee only up, down, left or right and keep running into things, never toward a cave mouth.
// - A bound wild pulling away now runs a route to the nearest cave mouth (the map edge where no cave can be
//   reached) instead of the rebuilt maps' stale direction bytes.
// - Walkers go round what blocks their straight line.
// - 緩速 also slows a bound wild's own steps.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { createNativeHuntEnvironment, resolveNativeHuntEnvironment } from '../src/championship/hunt/capture/nativeHuntSceneSources.js';
import { stepNativeHuntMovement } from '../src/championship/hunt/capture/nativeHuntMovement.js';
import { huntEscapeFlow, prepareHuntPathSteering, HUNT_ESCAPE_FLOW } from '../src/championship/hunt/capture/huntPathSteering.js';

const cellPlan = (map) => JSON.parse(fs.readFileSync(`scripts/data/hunt-${map}-grid-20261223.json`, 'utf8'));
const Q = 4096;
const expansions = JSON.parse(fs.readFileSync('src/data/championship/catalogs/hunt-art-expansions-20261023.json', 'utf8'));
// Every rebuilt variant (_01 and _02) is played (AI review HF-R6: the sweep used to skip the _02 maps).
const liveMaps = Object.keys(expansions.environments);
const controllers = () => ({ obstacle: 0, secondaryBlocked: false, sideEffectsClosed: true });
const cellToward = (pos, [px, py]) => {
  const dx = px * Q - pos[0], dy = py * Q - pos[1], l = Math.hypot(dx, dy);
  return l < Q / 2 ? null : { targetQ12: [Math.round(dx / l * Q), Math.round(dy / l * Q), 0], blendQ12: Q };
};
const walker = (px, py) => ({ positionQ12: [px * Q, py * Q, 0], destinationQ12: [px * Q, py * Q, 0], directionQ12: [0, 1, 0], speedQ12: Q,
  pull13: 0, followFlag: 0, followTarget: 0, distanceAccumulatorQ12: 0, facing: 1, terrainPose: 7 });

// Run a bound wild (mode 3, nobody pulling) from a tile; 'reach' on an escape cell, 'stuck' after 30 still ticks.
function runAway(env, flow, tx, ty, ticks = 2400) {
  let s = walker(tx * 8 + 4, ty * 8 + 4), still = 0;
  const memo = {};
  for (let t = 0; t < ticks; t++) {
    const tile = [Math.trunc((s.positionQ12[0] >> 12) / 8), Math.trunc((s.positionQ12[1] >> 12) / 8)];
    if (env.readDirectionCell(...tile).escapeBoundary) return { result: 'reach', tile, ticks: t };
    const target = flow ? flow.nextPointFrom(s.positionQ12[0] / Q, s.positionQ12[1] / Q, memo) : null;
    const cell = target ? cellToward(s.positionQ12, target) : null;
    const before = s.positionQ12;
    s = stepNativeHuntMovement(s, 3, { width: env.width, height: env.height, readTerrain: env.readTerrain,
      readDirectionCell: cell ? () => cell : env.readDirectionCell, queryControllers: controllers, camera: [0, 0] }).state;
    if (s.positionQ12[0] === before[0] && s.positionQ12[1] === before[1]) { if (++still >= 30) return { result: 'stuck' }; } else still = 0;
  }
  return { result: 'wander' };
}

test('on every live hunt map a bound wild runs to an escape cell instead of into a wall', () => {
  let oldReach = 0, oldRuns = 0, pockets = 0;
  for (const id of liveMaps) {
    const env = createNativeHuntEnvironment(expansions.environments[id]), flow = huntEscapeFlow(env);
    assert.ok(flow, id + ' has an escape route');
    const caves = new Set((env.caveGroups ?? []).flatMap((g) => g.caves.flatMap((c) => c.anchorTiles.map((t) => t.join(',')))));
    let runs = 0, reached = 0, intoCave = 0;
    for (let ty = 2; ty < env.height; ty += 12) for (let tx = 2; tx < env.width; tx += 12) {
      if (env.isBlocked(tx, ty) || env.readDirectionCell(tx, ty).escapeBoundary) continue;
      if (flow.distanceAt(tx, ty) === null) {
        // A pocket with no way out (AI review HF-R5): the wild keeps running its pocket instead of pressing a wall.
        if (!flow.inPocket(tx, ty)) continue;
        pockets++;
        assert.equal(runAway(env, flow, tx, ty, 600).result, 'wander', `${id}: a bound wild in a pocket at ${tx},${ty} keeps moving`);
        continue;
      }
      runs++;
      const run = runAway(env, flow, tx, ty);
      assert.notEqual(run.result, 'stuck', `${id}: a bound wild from tile ${tx},${ty} presses into a wall`);
      if (run.result === 'reach') { reached++; if (caves.has(run.tile.join(','))) intoCave++; }
      oldRuns++; if (runAway(env, null, tx, ty).result === 'reach') oldReach++;
    }
    assert.ok(runs > 20, id + ' has sample tiles');
    assert.equal(reached, runs, `${id}: every bound wild reaches an escape cell`);
    // Where the map has caves the route ends in one; a few runs cross the map's edge band first.
    if (caves.size && !env.fleeToEdges) assert.ok(intoCave / reached >= 0.6, `${id}: ${intoCave}/${reached} runs end in a cave mouth`);
    // Where its edges count as well, some leave each way (hm18: most cross the old border's exits at x and y 127 first, as they always did).
    if (env.fleeToEdges) assert.ok(intoCave / reached > (id.startsWith('field_hm18') ? 0.04 : 0.2) && intoCave / reached < 0.8, `${id}: ${intoCave}/${reached} by a cave, the rest by the edge`);
  }
  // The old direction bytes, for the record: most runs ended against a wall (2026-12-21: 36 % reached).
  assert.ok(oldReach / oldRuns < 0.5, `old bytes reached ${oldReach}/${oldRuns}`);
  assert.ok(pockets > 50, `pockets were sampled too (${pockets})`);
});

test('the route aims for a cave where one can be reached, and the original grids keep their own bytes', () => {
  const env = createNativeHuntEnvironment(expansions.environments.field_hm01_01), flow = huntEscapeFlow(env);
  assert.equal(flow.goalKind, 'CAVE');
  for (const group of env.caveGroups) for (const cave of group.caves) for (const [x, y] of cave.anchorTiles)
    assert.equal(flow.distanceAt(x, y), 0, 'a cave mouth is a goal');
  const noCave = huntEscapeFlow(createNativeHuntEnvironment(expansions.environments.field_hm06_01));
  assert.equal(noCave.goalKind, 'EDGE', 'hm06 has no cave: the edge band is the way out');
  assert.equal(huntEscapeFlow(resolveNativeHuntEnvironment('field_hm01_01')), null, 'an original 128x128 grid is not rerouted');
  assert.equal(huntEscapeFlow(env), flow, 'built once per map');
  assert.equal(HUNT_ESCAPE_FLOW.expansionAdaptation, expansions.environments.field_hm01_01.adaptation ?? expansions.adaptation);
});

// HUNT_FLEE_TO_EDGES_20261223 (Owner: hunting must not get easier than on the live site). The desert's five caves are
// new; its wilds always left by the edge too, and still do. The caves of hm15, hm17 and hm18 are the original's own exits,
// named 2026-12-23 so that a wild walks out of another one: their ways out are the live ones too.
test('the desert, the volcano, the oasis and the ruins count caves and edge exits alike; every map but the desert flees exactly as before', () => {
  const flagged = liveMaps.filter((id) => expansions.environments[id].fleeToEdges !== undefined);
  assert.deepEqual(flagged, ['hm15', 'hm16', 'hm17', 'hm18'].flatMap((map) => [`field_${map}_01`, `field_${map}_02`]));
  // The way out from every tile of the 15 other maps, as the live site had it on 2026-12-22 (day and night field).
  const LIVE = {
  hm01: ['797a3d37a9426dab', '797a3d37a9426dab'], hm02: ['4ed4bf5434927439', '4ed4bf5434927439'], hm03: ['8c42f6031844771e', '8c42f6031844771e'],
  hm04: ['255db25bf20d9e01', '255db25bf20d9e01'], hm05: ['ce4a2e2b4888dfd9', 'ce4a2e2b4888dfd9'], hm06: ['013e019a2ad5623a', 'fa17c90c9a4e9aec'],
  hm08: ['f4cdbaafa861cf58', 'f4cdbaafa861cf58'], hm09: ['68ba5e9b2fa77a35'], hm10: ['9bfa571fcbde7043'],
  hm11: ['97fee25e2b9b3a40'], hm13: ['39af37fc4258202b', '39af37fc4258202b'], hm14: ['22b610c6ad0440c6', '22b610c6ad0440c6'],
  hm15: ['f148c98ff7b5a8a5', 'f148c98ff7b5a8a5'], hm17: ['1debb7c1730c2a55', '1debb7c1730c2a55'], hm18: ['8bb007d47f3eb662', '8bb007d47f3eb662']
  };
  // Maps with new cells (Owner 2026-12-23): with exactly the planned tiles set back, and without the sewer's fourth door, every way out is the live one.
  const plans = { field_hm10_01: cellPlan('hm10'), field_hm11_01: cellPlan('hm11') };
  const shipped = (id) => {
    const data = expansions.environments[id], plan = plans[id]; if (!plan) return data;
    const terrain = data.terrainRuns.flatMap(([n, v]) => Array(n).fill(v));
    for (const [x, y] of plan.newOpen) { assert.notEqual(terrain[y * data.width + x], 1, `${id} ${x},${y} is open now`); terrain[y * data.width + x] = 1; }
    for (const [x, y] of plan.newClosed ?? []) { assert.equal(terrain[y * data.width + x], 1, `${id} ${x},${y} is closed now`); terrain[y * data.width + x] = 0; }
    return { ...data, terrainRuns: terrain.map((v) => [1, v]), caveGroups: data.caveGroups.map((g) => ({ ...g, caves: g.caves.filter((c) => c.id !== 'hm11-door-4') })) };
  };
  for (const id of liveMaps.filter((key) => !key.startsWith('field_hm16'))) {
    const env = createNativeHuntEnvironment(shipped(id)), flow = huntEscapeFlow(env), ways = new Int32Array(env.width * env.height);
    assert.equal('fleeToEdges' in env, flagged.includes(id), id);
    for (let y = 0; y < env.height; y++) for (let x = 0; x < env.width; x++) ways[y * env.width + x] = flow.distanceAt(x, y) ?? (flow.inPocket(x, y) ? -2 : -1);
    assert.equal(createHash('sha256').update(ways).digest('hex').slice(0, 16), LIVE[id.slice(6, 10)][Number(id.slice(-1)) - 1], `${id}: the ways out changed`);
  }
  for (const id of flagged) {
    const data = expansions.environments[id], flow = huntEscapeFlow(createNativeHuntEnvironment(data)), cavesOnly = huntEscapeFlow(createNativeHuntEnvironment({ ...data, fleeToEdges: false }));
    const edgesOnly = huntEscapeFlow(createNativeHuntEnvironment({ ...data, fleeToEdges: undefined, caveGroups: undefined }));
    assert.deepEqual([flow.goalKind, cavesOnly.goalKind, edgesOnly.goalKind], ['CAVE_AND_EDGE', 'CAVE', 'EDGE']);
    for (let y = 0; y < data.height; y++) for (let x = 0; x < data.width; x++) if (flow.distanceAt(x, y) !== null)
      assert.equal(flow.distanceAt(x, y), Math.min(cavesOnly.distanceAt(x, y), edgesOnly.distanceAt(x, y)), `${id} ${x},${y}: the nearer of the two`);
  }
});

test('naming the caves of the volcano, the oasis and the ruins changes no flight: same end, same time; a wild that goes in walks out of another one, untied, on dry open ground', async () => {
  for (const id of ['hm15', 'hm17', 'hm18'].flatMap((map) => [`field_${map}_01`, `field_${map}_02`])) {
    const data = expansions.environments[id], env = createNativeHuntEnvironment(data), before = createNativeHuntEnvironment({ ...data, fleeToEdges: undefined, caveGroups: undefined });
    const now = huntEscapeFlow(env), then = huntEscapeFlow(before), caves = env.caveGroups.flatMap((g) => g.caves); let runs = 0;
    assert.deepEqual([now.goalKind, then.goalKind], ['CAVE_AND_EDGE', 'EDGE']);
    for (let ty = 2; ty < env.height; ty += 9) for (let tx = 2; tx < env.width; tx += 9) {
      if (env.isBlocked(tx, ty) || env.readDirectionCell(tx, ty).escapeBoundary || now.distanceAt(tx, ty) === null) continue;
      runs++; assert.deepEqual(runAway(env, now, tx, ty), runAway(before, then, tx, ty), `${id}: the flight from ${tx},${ty}`);
    }
    assert.ok(runs > 150, `${id}: ${runs} flights compared`);
    for (const cave of caves) {
      const [[ax, ay]] = cave.anchorTiles, my = cave.mouthTile[1];
      for (let y = ay; y <= my + 5; y++) for (const x of [ax, ax + 1]) assert.equal(env.readTerrain(x, y), 0, `${cave.id}: ${x},${y} is open and dry`);
      const f = await wildField(env, (ax + 1) * 8, (my + 3) * 8 + 4); f.a.events.push({ code: 0x23 });
      let from = null, to = null; for (let t = 0; t < 700 && !(from && !f.a.passage); t++) { f.tick(); if (f.a.passage) ({ from, to } = f.a.passage); }
      assert.equal(from, cave.id, `${cave.id}: it goes in here`); assert.ok(to && to !== from && caves.some((c) => c.id === to), `${cave.id}: and out of another one (${to})`);
      const [x, y] = f.at().map((v) => Math.floor(v / 8)); assert.equal(env.readTerrain(x, y), 0, `${to}: out on open ground at ${x},${y}`);
      assert.deepEqual([f.a.bound, f.a.pull11, f.a.pull13, !!f.a.hidden], [0, 0, 0, false], `${to}: untied and to be seen`);
    }
  }
});

test('in the desert a tied wild beside the edge leaves by the edge and is untied: it turns up at another edge, or walks out of a cave', async () => {
  const data = expansions.environments.field_hm16_01, env = createNativeHuntEnvironment(data), flow = huntEscapeFlow(env), caves = env.caveGroups.flatMap((g) => g.caves);
  const cavesOnly = huntEscapeFlow(createNativeHuntEnvironment({ ...data, fleeToEdges: false }));
  let start = null;
  for (let y = 4; y < env.height && !start; y++) for (let x = 4; x < env.width && !start; x++)
    if (!env.isBlocked(x, y) && !env.readDirectionCell(x, y).escapeBoundary && flow.distanceAt(x, y) > 60 && flow.distanceAt(x, y) < 120 && cavesOnly.distanceAt(x, y) > 400) start = [x * 8 + 4, y * 8 + 4];
  assert.ok(start, 'a tile near an edge exit and far from every cave');
  const north = caves[0].anchorTiles[0];
  for (const [end, sample] of [['another edge', () => 51], ['a cave', (() => { let n = 0; return () => north[n++ % 2]; })()]]) {
    const f = await wildField(env, ...start, { sample });
    f.a.events.push({ code: 0x23 });
    let last = f.at(), ticks = 0;
    for (; ticks < 180 && !f.a.passage && (ticks < 2 || f.a.bound); ticks++) { last = f.at(); f.tick(); }
    assert.ok(ticks > 5 && ticks < 180, `${end}: away before the 180-tick watchdog (${ticks})`);
    const [tx, ty] = last.map((v) => Math.floor(v / 8));
    assert.ok(Math.min(tx, ty, env.width - 1 - tx, env.height - 1 - ty) <= 3, `${end}: it left at the edge (${tx},${ty})`);
    assert.deepEqual([f.a.bound, f.a.pull11, f.a.pull13, f.draws], [0, 0, 0, [0xB3, 0xB3]], `${end}: untied, by the native draws alone`);
    if (end === 'a cave') { assert.deepEqual([f.a.passage?.from, f.a.passage?.to], [null, caves[0].id]); f.tick(142); assert.equal(f.a.passage ?? null, null); }
    else assert.equal(f.a.passage ?? null, null);
    const here = f.at().map((v) => v / 8), mouth = caves[0].mouthTile;
    if (end === 'a cave') assert.ok(Math.hypot(here[0] - mouth[0], here[1] - mouth[1]) < 4, `it walks out of the cave (${here})`);
    else assert.ok(Math.hypot(here[0] - tx, here[1] - ty) > 20, `it is somewhere else (${here})`);
  }
});

// A small rebuilt-map field (the original grids keep their late detour, HF-R4).
function grid(width, height, blocked) {
  const cells = new Uint8Array(width * height);
  for (const [x0, y0, x1, y1] of blocked) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells[y * width + x] = 1;
  const env = { adaptation: HUNT_ESCAPE_FLOW.expansionAdaptation, width, height, reads: 0, camera: [0, 0], readAttribute: () => 0, queryControllers: controllers,
    readTerrain(x, y) { env.reads++; return x < 0 || y < 0 || x >= width || y >= height ? 1 : cells[y * width + x]; } };
  return env;
}
const actorAt = (px, py, dest) => ({ actorActive: 1, wildActive: 1, aiState: 3, bound: 0, ...walker(px, py), destinationQ12: [dest[0] * Q, dest[1] * Q, 0] });

test('a walker whose straight line is blocked goes round the rock and arrives; a clear line stays the native walk', () => {
  const env = grid(40, 40, [[18, 4, 20, 34]]);
  const a = actorAt(10 * 8 + 4, 20 * 8 + 4, [30 * 8 + 4, 20 * 8 + 4]), goal = [...a.destinationQ12];
  let arrived = false;
  for (let t = 0; t < 600 && !arrived; t++) {
    prepareHuntPathSteering(a, env, { onlyWhenBlocked: true });
    // The native arrival test runs before the step: a waypoint must never pass for the goal.
    const close = ((a.positionQ12[0] >> 12) - (a.destinationQ12[0] >> 12)) ** 2 + ((a.positionQ12[1] >> 12) - (a.destinationQ12[1] >> 12)) ** 2 < 25;
    if (close) { assert.deepEqual(a.destinationQ12.slice(0, 2), goal.slice(0, 2), 'only the goal itself is arrived at'); arrived = true; break; }
    const before = a.positionQ12;
    Object.assign(a, stepNativeHuntMovement(a, 1, env).state);
    assert.ok(!(a.positionQ12[0] === before[0] && a.positionQ12[1] === before[1]), `the walker never stands against the wall (tick ${t})`);
  }
  assert.ok(arrived, 'the walker reaches the far side of the wall');

  const open = grid(40, 40, []), b = actorAt(40, 40, [200, 60]), dest = [...b.destinationQ12];
  assert.equal(prepareHuntPathSteering(b, open, { onlyWhenBlocked: true }), false);
  assert.deepEqual(b.destinationQ12, dest, 'a clear straight line is not touched');
});

test('a wall stop keeps the walk going to its goal (CX-G1) and a search with no way is not rerun every tick (CX-G2)', () => {
  const env = grid(40, 40, [[18, 4, 20, 34]]);
  const a = actorAt(10 * 8 + 4, 20 * 8 + 4, [30 * 8 + 4, 20 * 8 + 4]), goal = [...a.destinationQ12];
  assert.equal(prepareHuntPathSteering(a, env), true);
  // The native step met a wall: it set the destination to where the walker stands.
  a.destinationQ12 = [...a.positionQ12];
  assert.equal(prepareHuntPathSteering(a, env), true, 'the detour is planned again');
  assert.notDeepEqual(a.destinationQ12, a.positionQ12, 'the walk did not end at the wall');
  assert.deepEqual(a.huntSteer.finalQ12, goal, 'the goal is kept');

  const sealed = grid(40, 40, [[25, 15, 35, 15], [25, 25, 35, 25], [25, 15, 25, 25], [35, 15, 35, 25]]);
  const b = actorAt(10 * 8 + 4, 20 * 8 + 4, [30 * 8 + 4, 20 * 8 + 4]);
  prepareHuntPathSteering(b, sealed);
  const oneSearch = sealed.reads;
  assert.ok(oneSearch > 100, 'a first search was made');
  for (let t = 0; t < 40; t++) prepareHuntPathSteering(b, sealed);
  assert.ok(sealed.reads - oneSearch < 50, `no search is repeated while nothing changed (${sealed.reads - oneSearch} reads)`);
});

test('緩速 slows a bound wild pulling away, and the route takes no native random draw', async () => {
  const { createNativeHuntFieldControls } = await import('../src/championship/hunt/capture/nativeHuntFieldControls.js');
  const { HUNT_EQUIPMENT_ITEMS } = await import('../src/championship/hunt/loadout/huntEquipmentCatalog.js');
  const pool = JSON.parse(fs.readFileSync('docs/research/HUNT_INDIVIDUAL_POOL_CPU_CHECK_2026-09-06.json', 'utf8'));
  const env = createNativeHuntEnvironment(expansions.environments.field_hm01_01);
  // An open tile far from every escape cell.
  let start = null;
  for (let y = 60; y < 120 && !start; y++) for (let x = 60; x < 120 && !start; x++)
    if (!env.isBlocked(x, y) && huntEscapeFlow(env).distanceAt(x, y) > 400) start = [x * 8 + 4, y * 8 + 4];
  const run = (slow) => {
    let draws = 0;
    const individual = structuredClone(pool.poolVectors[0].records[0]);
    const record = { speciesIndex: individual.fields['000'], individual, positionQ12: [start[0] * Q, start[1] * Q, 0], facing: 1,
      ai: { state: 1, speedQ12: 4096, field054: 1, field1e0: 0, field1d8: 600000 } };
    const controls = createNativeHuntFieldControls({ records: [record], wildIds: ['w'], environment: env,
      rng: { next: () => { draws++; return 51; } }, consumeItem: () => true, maxCardG: 32, boosts: slow ? { slow } : null,
      loadout: { getSelectedEquipment: () => [{ ...HUNT_EQUIPMENT_ITEMS.find((i) => i.equipmentClass === 'ROPE'), quantity: 1 }] } });
    const [a] = controls.actors;
    a.events.push({ code: 0x23 });   // bound by a loop
    const frame = 1000 * 560190 / 33513982;
    for (let t = 0; t < 100 && a.aiState !== 8; t++) controls.tick(frame);   // the binding bounce first
    assert.equal(a.aiState, 8, 'the wild is bound and pulling away');
    const from = [...a.positionQ12], drawsBefore = draws;
    controls.tick(frame * 60);
    return { moved: Math.hypot(a.positionQ12[0] - from[0], a.positionQ12[1] - from[1]) / Q, draws: draws - drawsBefore };
  };
  const plain = run(0), slowed = run(0.5);
  assert.ok(plain.moved > 40, `a bound wild runs (${plain.moved.toFixed(1)} px in a second)`);
  assert.ok(Math.abs(slowed.moved / plain.moved - 0.5) < 0.1, `緩速 0.5 halves its run (${slowed.moved.toFixed(1)} vs ${plain.moved.toFixed(1)} px)`);
  assert.equal(slowed.draws, plain.draws, 'the route and the slow take no random draw of their own');
  const source = fs.readFileSync('src/championship/hunt/capture/huntPathSteering.js', 'utf8');
  assert.ok(!/random|rng|nextChannel/i.test(source.replace(/\/\/.*$/gm, '')), 'the steering module reads no random source');
});

test('the stun chip really lengthens a single hit, not only the number shown (HF-2)', async () => {
  const { createNativeHuntFieldControls } = await import('../src/championship/hunt/capture/nativeHuntFieldControls.js');
  const { nativeShotSpeciesResponse } = await import('../src/championship/hunt/capture/nativeHuntToolRules.js');
  const pool = JSON.parse(fs.readFileSync('docs/research/HUNT_INDIVIDUAL_POOL_CPU_CHECK_2026-09-06.json', 'utf8'));
  const frame = 1000 * 560190 / 33513982;
  const stunned = (boosts) => {
    const individual = structuredClone(pool.poolVectors[0].records[0]);
    const record = { speciesIndex: individual.fields['000'], individual, positionQ12: [400 * Q, 400 * Q, 0], facing: 1,
      ai: { state: 1, speedQ12: 4096, field054: 1, field1e0: 0, field1d8: 600000 } };
    const controls = createNativeHuntFieldControls({ records: [record], wildIds: ['w'], boosts,
      environment: { width: 128, height: 128, readTerrain: () => 0, readDirectionCell: () => ({ blendQ12: 205, unknownDirection: 0, escapeBoundary: false }) },
      rng: { next: () => 51 }, consumeItem: () => true, maxCardG: 32, loadout: { getSelectedEquipment: () => [] } });
    const [a] = controls.actors;
    a.events.push({ code: 0x2e, strength: 2, statusSelector: 0, response: nativeShotSpeciesResponse(a.speciesIndex) });
    let ticks = 0;
    controls.tick(frame);
    assert.equal(a.aiState, 9, 'the hit stuns');
    while (a.aiState === 9 && ticks < 2000) { ticks++; controls.tick(frame); }
    return { ticks, shown: a.shotShakeTicks };
  };
  const plain = stunned(null), chip = stunned({ stunRate: 2 });
  assert.ok(plain.ticks >= 50, `a plain hit stuns (${plain.ticks} ticks)`);
  assert.ok(Math.abs(chip.ticks - 2 * plain.ticks) <= 2, `the chip doubles the real stun (${chip.ticks} vs ${plain.ticks})`);
});

test('a bound wild that slips into a cave comes out free, and a toy follower is left to the native walk (HF-8, HF-10)', async () => {
  const { createNativeHuntFieldControls } = await import('../src/championship/hunt/capture/nativeHuntFieldControls.js');
  const pool = JSON.parse(fs.readFileSync('docs/research/HUNT_INDIVIDUAL_POOL_CPU_CHECK_2026-09-06.json', 'utf8'));
  const env = createNativeHuntEnvironment(expansions.environments.field_hm01_01), flow = huntEscapeFlow(env);
  // A tile a few steps from a cave mouth.
  let start = null;
  for (let y = 0; y < env.height && !start; y++) for (let x = 0; x < env.width && !start; x++) {
    const d = flow.distanceAt(x, y);
    if (!env.isBlocked(x, y) && !env.readDirectionCell(x, y).escapeBoundary && d > 60 && d < 120) start = [x * 8 + 4, y * 8 + 4];
  }
  const individual = structuredClone(pool.poolVectors[0].records[0]);
  const record = { speciesIndex: individual.fields['000'], individual, positionQ12: [start[0] * Q, start[1] * Q, 0], facing: 1,
    ai: { state: 1, speedQ12: 4096, field054: 1, field1e0: 0, field1d8: 600000 } };
  const controls = createNativeHuntFieldControls({ records: [record], wildIds: ['w'], environment: env, rng: { next: () => 51 },
    consumeItem: () => true, maxCardG: 32, loadout: { getSelectedEquipment: () => [] } });
  const [a] = controls.actors, frame = 1000 * 560190 / 33513982;
  a.events.push({ code: 0x23 });
  let entered = false;
  for (let t = 0; t < 600 && !entered; t++) { controls.tick(frame); entered = !!a.passage; }
  assert.ok(entered, 'the bound wild reached a cave mouth and went in');
  assert.equal(a.bound, 0, 'the loop is gone with the rope');
  for (let t = 0; t < 400 && a.passage; t++) controls.tick(frame);
  assert.equal(a.passage ?? null, null, 'it came out of another mouth');
  assert.equal(a.bound, 0, 'and walks free');

  const wall = grid(40, 40, [[18, 4, 20, 34]]);
  const toy = { ...actorAt(10 * 8 + 4, 20 * 8 + 4, [30 * 8 + 4, 20 * 8 + 4]), followFlag: 1 }, dest = [...toy.destinationQ12];
  assert.equal(prepareHuntPathSteering(toy, wall), false);
  assert.deepEqual(toy.destinationQ12, dest, 'a toy follower keeps walking at the toy');
  assert.equal(wall.reads < 20, true, 'and no search is made for it');
});

// Owner 2026-12-21: 「這個就是狩獵道具可以發揮用處的時候啊，我們有電欄可以把洞口封起來，也可以用肉來吸引」.
// No grace at a cave mouth: the tools are the answer there.
test('tools answer the cave: a wire across the mouth holds a bound wild out, a shock wire stuns it, meat draws a hungry one away', async () => {
  const { createNativeHuntFieldControls } = await import('../src/championship/hunt/capture/nativeHuntFieldControls.js');
  const { HUNT_EQUIPMENT_ITEMS } = await import('../src/championship/hunt/loadout/huntEquipmentCatalog.js');
  const pool = JSON.parse(fs.readFileSync('docs/research/HUNT_INDIVIDUAL_POOL_CPU_CHECK_2026-09-06.json', 'utf8'));
  const env = createNativeHuntEnvironment(expansions.environments.field_hm01_01);
  const cave = env.caveGroups.flatMap((g) => g.caves).find((c) => c.id === 'hm01-cave-north');
  const [mx, my] = cave.mouthTile, cx = (cave.anchorTiles[0][0] + cave.anchorTiles[1][0] + 1) * 4, frame = 1000 * 560190 / 33513982;
  const item = (id) => HUNT_EQUIPMENT_ITEMS.find((i) => i.itemId === `championship:2026:hunt-item:${id}`);
  const field = (tile, tool, recordIndex = 0) => {
    const individual = structuredClone(pool.poolVectors[0].records[recordIndex]);
    const record = { speciesIndex: individual.fields['000'], individual, positionQ12: [(tile[0] * 8 + 4) * Q, (tile[1] * 8 + 4) * Q, 0], facing: 1,
      ai: { state: 1, speedQ12: 4096, field054: 1, field1e0: 0, field1d8: 600000 } };
    const controls = createNativeHuntFieldControls({ records: [record], wildIds: ['w'], environment: env, rng: { next: () => 51 },
      consumeItem: () => ({ ok: true, owned: 2 }), maxCardG: 32, loadout: { getSelectedEquipment: () => tool ? [{ ...tool, quantity: 3 }] : [] } });
    return { controls, a: controls.actors[0] };
  };
  const boundRun = (tool, tilt = 1) => {
    const { controls, a } = field([mx, my + 4], tool);
    if (tool) {
      // A wire drawn across the opening, by default a pixel off level, as a finger draws it.
      const y = (my + 1) * 8 + 2;
      assert.equal(controls.selectTool('WIRE'), true);
      controls.pointerDown((cx - 26) * 2, (y - tilt) * 2); controls.tick(frame);
      controls.pointerMove((cx + 26) * 2, (y + tilt) * 2); controls.tick(frame);
      controls.pointerUp((cx + 26) * 2, (y + tilt) * 2); controls.tick(frame); controls.tick(frame);
      assert.ok(controls.getState().objects.some((o) => o.kind === 'WIRE' && o.state === 5), 'the wire is up');
    }
    a.events.push({ code: 0x23 });
    const seen = new Set(), hp = a.currentHp;
    for (let t = 0; t < 300; t++) { controls.tick(frame); seen.add(a.aiState); if (a.passage) return { inCave: t, seen, lost: hp - a.currentHp }; }
    return { inCave: null, seen, lost: hp - a.currentHp };
  };
  assert.ok(boundRun(null).inCave !== null, 'with nothing in the way a bound wild dives into the cave');
  assert.equal(boundRun(item('wire-i')).inCave, null, 'a blocking wire across the mouth keeps it out');
  const shocked = boundRun(item('wire-04'));
  assert.equal(shocked.inCave, null, 'so does a shock wire');
  assert.ok(shocked.lost > 0 && shocked.seen.has(17), 'which hurts and paralyses it');
  // HUNT_LEVEL_WIRE_20261221 (Owner: 「好，那就修那個電纜」): a wire drawn level, or half a pixel off, used to let it walk through.
  for (const tilt of [0, 0.5]) {
    assert.equal(boundRun(item('wire-i'), tilt).inCave, null, `a level blocking wire (tilt ${tilt}) keeps it out too`);
    const level = boundRun(item('wire-04'), tilt);
    assert.ok(level.inCave === null && level.lost > 0 && level.seen.has(17), `a level shock wire (tilt ${tilt}) stuns it too`);
  }

  // A hungry wild standing at the mouth walks off to eat.
  const { controls, a } = field([mx, my], item('meat-01'), 1);
  assert.equal(controls.selectTool('ENTRAP'), true);
  const food = [mx * 8 + 44, my * 8 + 74];
  controls.pointerDown(food[0] * 2, food[1] * 2); controls.tick(frame); controls.pointerUp(food[0] * 2, food[1] * 2); controls.tick(frame);
  let ate = false;
  for (let t = 0; t < 600 && !ate; t++) { controls.tick(frame); ate = a.aiState === 5; }
  assert.ok(ate, 'it goes to eat');
  assert.ok(Math.hypot(a.positionQ12[0] / Q - (mx * 8 + 4), a.positionQ12[1] / Q - (my * 8 + 4)) > 48, 'away from the cave mouth');
});

// ---------------------------------------------------------------- AI review of the final diff (HF-R1..HF-R6)
const FRAME = 1000 * 560190 / 33513982;
const itemsById = async (...ids) => {
  const { HUNT_EQUIPMENT_ITEMS } = await import('../src/championship/hunt/loadout/huntEquipmentCatalog.js');
  return ids.map((id) => HUNT_EQUIPMENT_ITEMS.find((i) => i.itemId === `championship:2026:hunt-item:${id}`));
};
// One wild from the native pool on a field, with the real field controls; `draws` logs every native channel read.
async function wildField(environment, x, y, { slow = 0, speed = Q, items = [], rows = [], sample = () => 51 } = {}) {
  const { createNativeHuntFieldControls } = await import('../src/championship/hunt/capture/nativeHuntFieldControls.js');
  const pool = JSON.parse(fs.readFileSync('docs/research/HUNT_INDIVIDUAL_POOL_CPU_CHECK_2026-09-06.json', 'utf8')).poolVectors[0];
  const individual = structuredClone(pool.records[0]), draws = [];
  if (rows.length) {
    const { HUNT_EQUIPMENT_ITEMS } = await import('../src/championship/hunt/loadout/huntEquipmentCatalog.js');
    items = [...items, ...HUNT_EQUIPMENT_ITEMS.filter((i) => rows.includes(i.shopRecordIndex))];
  }
  const record = { speciesIndex: individual.fields['000'], individual, positionQ12: [x * Q, y * Q, 0], facing: 1,
    ai: { state: 1, speedQ12: speed, field054: 1, field1e0: 0, field1d8: 600000 } };
  const controls = createNativeHuntFieldControls({ environment, records: [record], wildIds: ['w'], maxCardG: 32, boosts: { slow },
    rng: { next: (channel) => { draws.push(channel); return sample(channel); } }, consumeItem: () => ({ ok: true, owned: 9 }),
    loadout: { getSelectedEquipment: () => items.map((i) => ({ ...i, quantity: 10 })) } });
  const a = controls.actors[0];
  return { controls, a, draws, at: () => [a.positionQ12[0] / Q, a.positionQ12[1] / Q], tick: (n = 1) => { for (let i = 0; i < n; i++) controls.tick(FRAME); } };
}
// The wild tied and the rope taken up; `pull(dx)` holds the finger dx native px from it for one tick.
async function heldWild(environment, x, y, slow = 0) {
  const f = await wildField(environment, x, y, { slow, items: await itemsById('rope-iii') });
  f.a.events.push({ code: 0x23 }); f.tick(8);
  assert.equal(f.a.aiState, 8); assert.ok(f.a.bound);
  assert.equal(f.controls.selectTool('ROPE'), true);
  f.controls.pointerDown(f.at()[0] * 2, (f.at()[1] - 10) * 2);
  assert.ok(f.controls.getState().rope, 'the rope is in hand');
  f.pull = (dx, dy = -10) => { f.controls.pointerMove((f.at()[0] + dx) * 2, (f.at()[1] + dy) * 2); f.tick(); };
  return f;
}
const hm01 = () => createNativeHuntEnvironment(expansions.environments.field_hm01_01);

test('the live controller really steers: from HM01 tile 34,14 a tied wild reaches the north cave; on the old bytes it does not (HF-R6)', async () => {
  const run = async (environment) => {
    const f = await wildField(environment, 276, 116);
    f.a.events.push({ code: 0x23 });
    let t = 0;
    while (t < 180 && !f.a.passage) { f.tick(); t++; }
    return { t, from: f.a.passage?.from ?? null, draws: f.draws };
  };
  const live = await run(hm01());
  assert.equal(live.from, 'hm01-cave-north', 'it went into the north cave');
  assert.ok(live.t < 180, `before the 180-tick watchdog (${live.t})`);
  assert.deepEqual(live.draws, [0xB3, 0xB3], 'and drew only the native escape pair');
  const { adaptation, ...oldBytes } = hm01();
  assert.ok(adaptation);
  const old = await run(oldBytes);
  assert.equal(old.from, null, 'the stale direction bytes never get it there');
});

test('an escape lets go of all the rope held: after a held pull the wild walks at full speed (HF-R1)', async () => {
  const { nativeHuntGroundSpacingEligible } = await import('../src/championship/hunt/capture/nativeHuntFieldControls.js');
  const f = await heldWild(hm01(), 284, 68);
  for (let i = 0; i < 160 && !f.a.passage; i++) f.pull(60);   // a normal pull, held all the way into the cave
  assert.ok(f.a.passage, 'it got into the north cave');
  assert.equal(f.controls.getState().rope, null, 'the rope came off at the mouth');
  f.controls.pointerUp(600, 120); f.tick(142);
  assert.equal(f.a.passage ?? null, null); assert.equal(f.a.aiState, 1);
  assert.deepEqual([f.a.bound, f.a.pull11, f.a.pull13], [0, 0, 0], 'nothing of the pull is left');
  assert.equal(nativeHuntGroundSpacingEligible(f.a), true, 'it keeps its distance from others again');
  const [x, y] = f.at();
  Object.assign(f.a, { aiState: 2, destinationQ12: [x * Q, (y + 32) * Q, 0] });
  f.tick(10);
  assert.ok(Math.abs(f.at()[1] - y - 10) < 0.5, `ten free steps cover ten pixels, not five (${(f.at()[1] - y).toFixed(1)})`);
  // HM06 has no cave: it gets away over the map edge, just as untied.
  const e = await heldWild(createNativeHuntEnvironment(expansions.environments.field_hm06_01), 71 * 8 + 4, 36);
  for (let t = 0; t < 130 && e.a.bound; t++) e.pull(60);
  assert.deepEqual([e.a.bound, e.a.pull13, !!e.controls.getState().rope], [0, 0, false]);
});

test('緩速 slows only the wild\'s own steps: a snap\'s recoil and the step out of a cave stay whole (HF-R3)', async () => {
  const ground = { width: 128, height: 128, readTerrain: () => 0, isBlocked: () => false, readDirectionCell: () => ({ targetQ12: [Q, 0, 0], blendQ12: Q }) };
  const recoil = async (slow) => {
    const f = await heldWild(ground, 300, 300, slow);
    f.pull(100, 0); f.pull(200, 0);
    assert.ok(f.controls.getState().snap, 'the rope snapped');
    const last = f.at()[0]; f.tick();
    return f.at()[0] - last;
  };
  const plain = await recoil(0);
  assert.ok(plain > 8, `a snap throws the wild back (${plain} px)`);
  assert.equal(await recoil(0.5), plain, 'by the same distance under 緩速');
  const exit = async (slow) => {
    const f = await wildField(hm01(), 284, 68, { slow });
    f.a.events.push({ code: 0x23 });
    for (let t = 0; t < 100 && !f.a.passage; t++) f.tick();
    assert.ok(f.a.passage);
    for (let t = 0; t < 400 && f.a.passage; t++) f.tick();
    return f.at();
  };
  assert.deepEqual(await exit(0.5), await exit(0), 'it comes out at the mouth itself under 緩速 too');
});

test('a detour waypoint is never taken for the meal: the wild eats at the meat, not through a wall (HF-R2)', async () => {
  const { nativeHuntInitialSpeed } = await import('../src/championship/hunt/capture/nativeHuntActorInitialization.js');
  const { nativeHuntSpeciesByIndex } = await import('../src/championship/hunt/capture/nativeHuntSources.js');
  const f = await wildField(hm01(), 404, 140, { items: await itemsById('meat-00'), sample: () => 1 });
  f.a.satiety = 0; f.a.individual.fields['018'] = 4;
  f.a.speedQ12 = nativeHuntInitialSpeed(nativeHuntSpeciesByIndex(f.a.speciesIndex), 4);
  assert.equal(f.controls.selectTool('ENTRAP'), true);
  f.controls.pointerDown(968, 280); f.controls.pointerUp(968, 280);   // meat at native (484,140), a rock between
  let detoured = false, bite = null;
  for (let t = 0; t < 400 && bite === null; t++) {
    f.tick(); detoured ||= !!f.a.huntSteer;
    if (f.a.satiety > 0) bite = Math.hypot(f.at()[0] - 484, f.at()[1] - 140);
  }
  assert.ok(detoured, 'the way to the meat needed a detour');
  assert.ok(bite !== null, 'it ate');
  assert.ok(bite < 20, `at the meat (${bite.toFixed(1)} px away), not from the far side of the rock`);
});

test('the original 128 grids keep their walk step for step: no early detour there (HF-R4)', async () => {
  const f = await wildField(resolveNativeHuntEnvironment('field_hm01_01'), 404, 124);
  Object.assign(f.a, { aiState: 2, destinationQ12: [468 * Q, 124 * Q, 0] });
  f.tick();
  assert.deepEqual(f.at(), [405, 124], 'the native first step');
  assert.equal(f.a.huntSteer ?? null, null, 'no detour planned before it is held up');
});

test('a wild with no way out keeps running its pocket instead of standing at a wall (HF-R5)', async () => {
  const env = createNativeHuntEnvironment(expansions.environments.field_hm09_01), flow = huntEscapeFlow(env);
  assert.ok(flow.pocketTiles > 1000, `the Mine map has pockets no cave or edge can be reached from (${flow.pocketTiles} tiles)`);
  let start = null;
  for (let y = 2; y < env.height - 2 && !start; y++) for (let x = 2; x < env.width - 2 && !start; x++) {
    if (!flow.inPocket(x, y)) continue;
    let open = true;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) open &&= !env.isBlocked(x + dx, y + dy);
    if (open) start = [x * 8 + 4, y * 8 + 4];
  }
  const f = await wildField(env, ...start);
  f.a.events.push({ code: 0x23 });
  let still = 0, longest = 0, travelled = 0;
  for (let t = 0; t < 400; t++) {
    const before = f.at();
    f.tick();
    const step = Math.hypot(f.at()[0] - before[0], f.at()[1] - before[1]);
    travelled += step;
    still = f.a.aiState === 8 && step === 0 ? still + 1 : 0;
    longest = Math.max(longest, still);
  }
  assert.ok(longest < 20, `it never stands still for long (${longest} ticks)`);
  assert.ok(travelled > 200, `it keeps running (${travelled.toFixed(0)} px)`);
});

test('a real hunt on the rebuilt maps: a tied wild runs into a cave, comes out untied and can be lassoed again (HF-R6)', async () => {
  const { createChampionshipStandaloneApp } = await import('../src/championship/app/championshipStandaloneApp.js');
  const saved = new Map(), storage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: (k) => saved.delete(k) };
  const app = createChampionshipStandaloneApp({ storage, locks: null,
    catalog: JSON.parse(fs.readFileSync('src/data/championship/catalogs/creature-species.r1.json', 'utf8')),
    cages: JSON.parse(fs.readFileSync('docs/contracts/championship/raising-home-presentation.v1.json', 'utf8')).cages,
    rngClock: () => ({ hour: 13, minute: 20, second: 50 }), huntExpansionLoader: async () => expansions });
  try {
    await app.newGame(); app.openGate(); app.selectGate(app.getGates().find((g) => g.biomeId === 'Grass').gateId); app.confirmGate();
    await app.beginHunt();
    assert.equal(app.getHuntEntryError(), null);
    const runtime = app.getHuntRuntime();
    const env = createNativeHuntEnvironment(expansions.environments[runtime.world.artFieldId]), flow = huntEscapeFlow(env);
    assert.equal(runtime.world.widthTiles, env.width, 'the hunt runs on the rebuilt map');
    assert.ok(flow && env.caveGroups?.length, 'the rebuilt Grass map, with its caves');
    runtime.selectTool('ROPE'); runtime.tick(FRAME);
    const tile = (w) => [Math.floor(w.worldX / 16), Math.floor(w.worldY / 16)];
    const near = runtime.getWildCreatures().map((w) => ({ w, d: flow.distanceAt(...tile(w)) })).filter((r) => r.d > 0)
      .sort((p, q) => p.d - q.d)[0];
    const at = () => runtime.getWildCreatures().find((w) => w.wildId === near.w.wildId);
    const lasso = () => {
      runtime.selectTool('ROPE');
      for (let i = 0; i < 16; i++) {
        const t = at(); if (!t) return false;
        const angle = i / 16 * Math.PI * 2, p = [t.worldX + 70 * Math.cos(angle), t.worldY - 10 + 70 * Math.sin(angle)];
        if (i === 0) runtime.toolPointerDown(...p); else runtime.toolPointerMove(...p);
        runtime.tick(FRAME);
      }
      const t = at(); if (t) runtime.toolPointerUp(t.worldX + 70, t.worldY - 10); runtime.tick(FRAME);
      for (let i = 0; i < 35 && !at()?.bound; i++) runtime.tick(FRAME);
      return !!at()?.bound;
    };
    let tied = false;
    for (let tries = 0; tries < 3 && !tied; tries++) tied = lasso();
    assert.ok(tied, 'the wild nearest a cave is tied');
    let entered = false;
    for (let t = 0; t < 1500 && !entered; t++) { runtime.tick(FRAME); entered = !at() || !!at().passage; }
    assert.ok(entered, 'it ran into a cave');
    for (let t = 0; t < 600 && (!at() || at().passage); t++) runtime.tick(FRAME);
    assert.ok(at() && !at().passage, 'it came out again');
    assert.equal(at().bound, false, 'untied');
    tied = false;
    for (let tries = 0; tries < 3 && !tied; tries++) tied = lasso();
    assert.ok(tied, 'and a new lasso ties it');
  } finally { await app.dispose(); }
});

// ---------------------------------------------------------------- second AI review (HF-RR1..HF-RR6)
test('a patrol near the dock band walks on instead of circling one waypoint for the whole hunt (HF-RR1)', async () => {
  const { nativeHuntInitialSpeed } = await import('../src/championship/hunt/capture/nativeHuntActorInitialization.js');
  const { nativeHuntSpeciesByIndex } = await import('../src/championship/hunt/capture/nativeHuntSources.js');
  for (const [id, x, y] of [['field_hm14_01', 1000, 1385], ['field_hm13_01', 1356, 1368]]) {
    const samples = [0, 0, 0, 19];
    const f = await wildField(createNativeHuntEnvironment(expansions.environments[id]), x, y, { sample: (ch) => ch === 0 ? 0 : (samples.shift() ?? 1) });
    f.a.speedQ12 = nativeHuntInitialSpeed(nativeHuntSpeciesByIndex(f.a.speciesIndex), f.a.individual.fields['018']);
    let plans = 0, t = 0, walked = false;
    for (; t < 600; t++) {
      const prior = f.a.huntSteer;
      f.tick();
      if (f.a.huntSteer && f.a.huntSteer !== prior) plans++;
      walked ||= f.a.aiState === 3;
      if (walked && f.a.aiState !== 3) break;
    }
    assert.ok(walked, id + ': it set off');
    assert.ok(t < 100, `${id}: the walk ends (tick ${t}); it used to run on all hunt`);
    assert.ok(plans <= 3, `${id}: ${plans} plans, not one a tick`);
  }
});

test('a wild that slips into a cave springs no trap behind it, with or without 緩速 (HF-RR2)', async () => {
  for (const slow of [0, 0.5]) {
    const f = await wildField(hm01(), 1436, 404, { slow, rows: [6, 48] });
    assert.equal(f.controls.selectTool('DAMAGE_TRAP'), true);
    f.controls.pointerDown(1417 * 2, 404 * 2); f.controls.pointerUp(1417 * 2, 404 * 2); f.tick();
    const trap = () => f.controls.getState().objects.find((o) => o.kind === 'CAPTURE_TRAP');
    assert.ok(trap(), 'the trap is down');
    f.a.events.push({ code: 0x23 }); f.tick();
    f.controls.selectTool('ROPE'); f.controls.pointerDown(1436 * 2, 404 * 2 - 10);
    let entered = false;
    for (let t = 0; t < 40 && !entered; t++) {
      f.controls.pointerMove((f.at()[0] - 60) * 2, (f.at()[1] - 10) * 2); f.tick();
      entered = !!f.a.passage;
      if (entered) assert.equal(f.a.moveMode, null, 'no step after the mouth');
    }
    assert.ok(entered, `slow ${slow}: the held wild went into the cave`);
    f.controls.pointerUp(2700, 788);
    for (let t = 0; t < 300 && f.a.passage; t++) f.tick();
    assert.equal(f.a.passage ?? null, null, 'it came out');
    assert.ok(!trap().triggered, `slow ${slow}: the trap it left behind is still set`);
    assert.equal(f.a.aiState, 1);
  }
});

test('on the original 128 grid a meal is chased exactly as before (HF-RR3)', async () => {
  const { nativeHuntInitialSpeed } = await import('../src/championship/hunt/capture/nativeHuntActorInitialization.js');
  const { nativeHuntSpeciesByIndex } = await import('../src/championship/hunt/capture/nativeHuntSources.js');
  // Measured on main 50480faca: the turn at tick 72 and the first bite.
  for (const [mx, my, turn, bite] of [[484, 140, [468, 116], 126], [480, 124, [468, 116], 118]]) {
    const f = await wildField(resolveNativeHuntEnvironment('field_hm01_01'), 404, 140, { rows: [34], sample: () => 1 });
    f.a.satiety = 0; f.a.individual.fields['018'] = 4;
    f.a.speedQ12 = nativeHuntInitialSpeed(nativeHuntSpeciesByIndex(f.a.speciesIndex), 4);
    f.controls.selectTool('ENTRAP'); f.controls.pointerDown(mx * 2, my * 2); f.controls.pointerUp(mx * 2, my * 2);
    let t = 0;
    for (; t < 300 && f.a.satiety === 0; t++) {
      f.tick();
      if (t + 1 === 72) assert.deepEqual([f.a.destinationQ12[0] / Q, f.a.destinationQ12[1] / Q], turn, 'the same turn at tick 72');
    }
    assert.equal(t, bite, `meat at ${mx},${my}: the first bite on the same tick`);
  }
});

test('in a short pocket a wild runs end to end; in a one-tile pocket it holds still (HF-RR4)', async () => {
  const env = hm01(), flow = huntEscapeFlow(env);
  const f = await wildField(env, 988, 644);
  assert.ok(flow.inPocket(123, 80), 'a five-tile pocket');
  f.a.events.push({ code: 0x23 });
  const seen = new Set();
  for (let t = 0; t < 160; t++) { f.tick(); if (f.a.aiState === 8) seen.add(f.at().map((v) => Math.floor(v / 8)).join(',')); }
  assert.ok(seen.has('123,80') && seen.has('121,82'), `it reaches both ends (${[...seen].join(' ')})`);

  const g = await wildField(env, 92, 364);
  assert.ok(flow.inPocket(11, 45), 'a one-tile pocket');
  g.a.events.push({ code: 0x23 }); g.tick(8);
  const end = g.a.huntFleeEnd, from = g.at();
  for (let t = 0; t < 60 && g.a.aiState === 8; t++) g.tick();
  assert.equal(g.a.huntFleeEnd, end, 'no end to turn at');
  assert.deepEqual(g.at(), from, 'it holds its tile');
});

test('when the side the wild would eat from is rock, it eats from a side in plain sight of the meat (HF-RR5)', async () => {
  const { nativeHuntInitialSpeed } = await import('../src/championship/hunt/capture/nativeHuntActorInitialization.js');
  const { nativeHuntSpeciesByIndex } = await import('../src/championship/hunt/capture/nativeHuntSources.js');
  const env = hm01();
  assert.ok(env.isBlocked(452 >> 3, 132 >> 3) && !env.isBlocked(468 >> 3, 132 >> 3), 'the native approach is rock, the meat is not');
  const f = await wildField(env, 404, 140, { rows: [34], sample: () => 1 });
  f.a.satiety = 0; f.a.individual.fields['018'] = 4;
  f.a.speedQ12 = nativeHuntInitialSpeed(nativeHuntSpeciesByIndex(f.a.speciesIndex), 4);
  f.controls.selectTool('ENTRAP'); f.controls.pointerDown(468 * 2, 132 * 2); f.controls.pointerUp(468 * 2, 132 * 2);
  let bite = null;
  for (let t = 0; t < 400 && bite === null; t++) { f.tick(); if (f.a.satiety > 0) bite = f.at(); }
  assert.ok(bite, 'it ate');
  const d = Math.hypot(bite[0] - 468, bite[1] - 132);
  assert.ok(d > 8 && d < 24, `beside the meat (${d.toFixed(1)} px), not across the rock and not on top of it`);
  for (let s = 0; s <= 20; s++) {
    const x = bite[0] + (468 - bite[0]) * s / 20, y = bite[1] + (132 - bite[1]) * s / 20;
    assert.equal(env.isBlocked(Math.floor(x / 8), Math.floor(y / 8)), false, 'with nothing between');
  }
});

test('緩速 leaves a wild that stepped off the map where the step left it (HF-RR6)', async () => {
  for (const slow of [0, 0.5]) {
    const f = await wildField(hm01(), 1439, 404, { slow });
    Object.assign(f.a, { blinded: 1, blindTicks: 40 });
    f.tick();
    assert.deepEqual([f.a.actorActive, f.a.wildActive, ...f.at()], [0, 0, -64, -64], `slow ${slow}`);
  }
});
