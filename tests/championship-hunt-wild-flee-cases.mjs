// HUNT_WILD_FLEE_20261221. Owner: 「狩獵場的AI要聰明，要會逃跑，這樣狩獵道具才會派得上用場還有一些晶片可以緩速」.
// The Owner saw wilds flee only up, down, left or right and keep running into things, never toward a cave mouth.
// - A bound wild pulling away now runs a route to the nearest cave mouth (the map edge where no cave can be
//   reached) instead of the rebuilt maps' stale direction bytes.
// - Walkers go round what blocks their straight line.
// - 緩速 also slows a bound wild's own steps.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createNativeHuntEnvironment, resolveNativeHuntEnvironment } from '../src/championship/hunt/capture/nativeHuntSceneSources.js';
import { stepNativeHuntMovement } from '../src/championship/hunt/capture/nativeHuntMovement.js';
import { huntEscapeFlow, prepareHuntPathSteering, HUNT_ESCAPE_FLOW } from '../src/championship/hunt/capture/huntPathSteering.js';

const Q = 4096;
const expansions = JSON.parse(fs.readFileSync('src/data/championship/catalogs/hunt-art-expansions-20261023.json', 'utf8'));
const liveMaps = Object.keys(expansions.environments).filter((id) => id.endsWith('_01'));
const controllers = () => ({ obstacle: 0, secondaryBlocked: false, sideEffectsClosed: true });
const cellToward = (pos, [px, py]) => {
  const dx = px * Q - pos[0], dy = py * Q - pos[1], l = Math.hypot(dx, dy);
  return l < Q / 2 ? null : { targetQ12: [Math.round(dx / l * Q), Math.round(dy / l * Q), 0], blendQ12: Q };
};
const walker = (px, py) => ({ positionQ12: [px * Q, py * Q, 0], destinationQ12: [px * Q, py * Q, 0], directionQ12: [0, 1, 0], speedQ12: Q,
  pull13: 0, followFlag: 0, followTarget: 0, distanceAccumulatorQ12: 0, facing: 1, terrainPose: 7 });

// Run a bound wild (mode 3, nobody pulling) from a tile; 'reach' on an escape cell, 'stuck' after 30 still ticks.
function runAway(env, flow, tx, ty) {
  let s = walker(tx * 8 + 4, ty * 8 + 4), still = 0;
  for (let t = 0; t < 2400; t++) {
    const tile = [Math.trunc((s.positionQ12[0] >> 12) / 8), Math.trunc((s.positionQ12[1] >> 12) / 8)];
    if (env.readDirectionCell(...tile).escapeBoundary) return { result: 'reach', tile };
    const target = flow ? flow.nextPointFrom(s.positionQ12[0] / Q, s.positionQ12[1] / Q) : null;
    const cell = target ? cellToward(s.positionQ12, target) : null;
    const before = s.positionQ12;
    s = stepNativeHuntMovement(s, 3, { width: env.width, height: env.height, readTerrain: env.readTerrain,
      readDirectionCell: cell ? () => cell : env.readDirectionCell, queryControllers: controllers, camera: [0, 0] }).state;
    if (s.positionQ12[0] === before[0] && s.positionQ12[1] === before[1]) { if (++still >= 30) return { result: 'stuck' }; } else still = 0;
  }
  return { result: 'wander' };
}

test('on every live hunt map a bound wild runs to an escape cell instead of into a wall', () => {
  let oldReach = 0, oldRuns = 0;
  for (const id of liveMaps) {
    const env = createNativeHuntEnvironment(expansions.environments[id]), flow = huntEscapeFlow(env);
    assert.ok(flow, id + ' has an escape route');
    const caves = new Set((env.caveGroups ?? []).flatMap((g) => g.caves.flatMap((c) => c.anchorTiles.map((t) => t.join(',')))));
    let runs = 0, reached = 0, intoCave = 0;
    for (let ty = 2; ty < env.height; ty += 12) for (let tx = 2; tx < env.width; tx += 12) {
      if (env.isBlocked(tx, ty) || env.readDirectionCell(tx, ty).escapeBoundary || flow.distanceAt(tx, ty) === null) continue;
      runs++;
      const run = runAway(env, flow, tx, ty);
      assert.notEqual(run.result, 'stuck', `${id}: a bound wild from tile ${tx},${ty} presses into a wall`);
      if (run.result === 'reach') { reached++; if (caves.has(run.tile.join(','))) intoCave++; }
      oldRuns++; if (runAway(env, null, tx, ty).result === 'reach') oldReach++;
    }
    assert.ok(runs > 20, id + ' has sample tiles');
    assert.equal(reached, runs, `${id}: every bound wild reaches an escape cell`);
    // Where the map has caves the route ends in one; a few runs cross the map's edge band first.
    if (caves.size) assert.ok(intoCave / reached >= 0.6, `${id}: ${intoCave}/${reached} runs end in a cave mouth`);
  }
  // The old direction bytes, for the record: most runs ended against a wall (2026-12-21: 36 % reached).
  assert.ok(oldReach / oldRuns < 0.5, `old bytes reached ${oldReach}/${oldRuns}`);
});

test('the route aims for a cave where one can be reached, and the original grids keep their own bytes', () => {
  const env = createNativeHuntEnvironment(expansions.environments.field_hm01_01), flow = huntEscapeFlow(env);
  assert.equal(flow.goalKind, 'CAVE');
  for (const group of env.caveGroups) for (const cave of group.caves) for (const [x, y] of cave.anchorTiles)
    assert.equal(flow.distanceAt(x, y), 0, 'a cave mouth is a goal');
  const noCave = huntEscapeFlow(createNativeHuntEnvironment(expansions.environments.field_hm15_01));
  assert.equal(noCave.goalKind, 'EDGE', 'hm15 has no cave: the edge band is the way out');
  assert.equal(huntEscapeFlow(resolveNativeHuntEnvironment('field_hm01_01')), null, 'an original 128x128 grid is not rerouted');
  assert.equal(huntEscapeFlow(env), flow, 'built once per map');
  assert.equal(HUNT_ESCAPE_FLOW.expansionAdaptation, expansions.environments.field_hm01_01.adaptation ?? expansions.adaptation);
});

function grid(width, height, blocked) {
  const cells = new Uint8Array(width * height);
  for (const [x0, y0, x1, y1] of blocked) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells[y * width + x] = 1;
  const env = { width, height, reads: 0, camera: [0, 0], readAttribute: () => 0, queryControllers: controllers,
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
  const boundRun = (tool) => {
    const { controls, a } = field([mx, my + 4], tool);
    if (tool) {
      // A wire drawn across the opening, a pixel off level, as a finger draws it.
      const y = (my + 1) * 8 + 2;
      assert.equal(controls.selectTool('WIRE'), true);
      controls.pointerDown((cx - 26) * 2, (y - 1) * 2); controls.tick(frame);
      controls.pointerMove((cx + 26) * 2, (y + 1) * 2); controls.tick(frame);
      controls.pointerUp((cx + 26) * 2, (y + 1) * 2); controls.tick(frame); controls.tick(frame);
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
