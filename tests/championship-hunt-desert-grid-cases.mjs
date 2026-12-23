// hm16 灼熱沙漠 (Owner 2026-12-23): five cave mouths, further apart, on both fields. Rows and caves come from
// scripts/data/hunt-hm16-grid-20261223.json; every other field of the catalog is as before.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import expansions from '../src/data/championship/catalogs/hunt-art-expansions-20261023.json' with { type: 'json' };
import plan from '../scripts/data/hunt-hm16-grid-20261223.json' with { type: 'json' };
import factory from '../scripts/data/hunt-hm10-grid-20261223.json' with { type: 'json' };
import sewer from '../scripts/data/hunt-hm11-grid-20261223.json' with { type: 'json' };
import { createNativeHuntEnvironment } from '../src/championship/hunt/capture/nativeHuntSceneSources.js';
import { huntEscapeFlow } from '../src/championship/hunt/capture/huntPathSteering.js';

const caves = plan.caveGroups.flatMap(g => g.caves);

test('the catalog holds the planned cells and caves by day and by night, and the script would write the same file', () => {
  assert.equal(caves.length, 5);
  for (const id of ['field_hm16_01', 'field_hm16_02']) {
    const env = createNativeHuntEnvironment(expansions.environments[id]); assert.deepEqual(expansions.environments[id].caveGroups, plan.caveGroups);
    for (let y = 0; y < 180; y++) for (let x = 0; x < 180; x++) assert.equal(env.isBlocked(x, y), plan.rows[y][x] === '#', `${id} ${x},${y}`);
  }
  execFileSync(process.execPath, ['scripts/build-hunt-new-cells-20261223.mjs', '--check']);
});

test('the mouths lie apart: no two within 40 tiles, and every open cell has a way to one', () => {
  for (const [i, a] of caves.entries()) for (const b of caves.slice(i + 1)) assert.ok(Math.hypot(a.mouthTile[0] - b.mouthTile[0], a.mouthTile[1] - b.mouthTile[1]) >= 40, `${a.id} ${b.id}`);
  const env = createNativeHuntEnvironment(expansions.environments.field_hm16_01), flow = huntEscapeFlow(env); assert.equal(flow.goalKind, 'CAVE_AND_EDGE');
  for (let y = 0; y < 180; y++) for (let x = 0; x < 180; x++) if (!env.isBlocked(x, y)) assert.ok(Number.isFinite(flow.distanceAt(x, y)), `${x},${y}`);
  for (const c of caves) for (let y = c.anchorTiles[0][1]; y <= c.mouthTile[1]; y++) for (const [x] of c.anchorTiles) assert.equal(env.isBlocked(x, y), false, `${c.id}: the way in at ${x},${y}`);
});

// hm10 杜比工廠 (Owner 2026-12-23): the four bridges can be walked, over the whole deck and onto the ground at both ends.
test('the factory: every deck tile is open and dry, its ends lead on, and only those tiles are new', () => {
  const env = createNativeHuntEnvironment(expansions.environments.field_hm10_01), flow = huntEscapeFlow(env); assert.equal(factory.newOpen.length, 148);
  for (let y = 0; y < 180; y++) for (let x = 0; x < 180; x++) assert.equal(env.isBlocked(x, y), factory.rows[y][x] === '#', `${x},${y}`);
  for (const [x0, y0, x1, y1, ends] of [[115, 61, 127, 63, [[114, 62], [128, 62]]], [115, 115, 127, 117, [[114, 116], [128, 116]]], [29, 91, 46, 93, [[28, 92]]], [81, 73, 86, 87, [[83, 72]]]]) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { assert.equal(env.readTerrain(x, y), 0, `deck ${x},${y}`); assert.ok(Number.isFinite(flow.distanceAt(x, y)), `a wild at ${x},${y} knows a way out`); }
    for (const [x, y] of ends) assert.equal(env.isBlocked(x, y), false, `the bridge leads on at ${x},${y}`);
  }
});

// hm11 下水道路 (Owner 2026-12-23): corners cut at 45 degrees, a fourth door in the south-west; the three old doors stay.
test('the sewer: the planned cells, one connected ground, four doors that can be reached', () => {
  const data = expansions.environments.field_hm11_01, env = createNativeHuntEnvironment(data), flow = huntEscapeFlow(env), doors = data.caveGroups.flatMap(g => g.caves), T = { '.': 0, '#': 1, '~': 2 };
  assert.deepEqual(doors.map(c => [c.id, c.anchorTiles[0], c.mouthTile]), [['hm11-original-door-1', [51, 53], [51, 57]], ['hm11-original-door-2', [59, 2], [59, 6]], ['hm11-original-door-3', [103, 80], [103, 84]], ['hm11-door-4', [33, 143], [33, 147]]]);
  for (let y = 0; y < 180; y++) for (let x = 0; x < 180; x++) { assert.equal(env.readTerrain(x, y), T[sewer.rows[y][x]], `${x},${y}`); if (!env.isBlocked(x, y)) assert.ok(Number.isFinite(flow.distanceAt(x, y)), `a way out from ${x},${y}`); }
});

// hm15 岩漿山脈, hm17, hm18 (Owner 2026-12-23): their caves are the original's own exits, only named; no cell changes (hunt-wild-flee pins the ways out to the live site's).
test('the volcano, the oasis and the ruins: their caves by day and by night, on the escape cells that were always there', () => {
  const NAMED = { hm15: { west: [35, 74], north: [119, 14] }, hm17: { west: [31, 5], east: [103, 32] }, hm18: { west: [15, 5], east: [111, 5], south: [23, 56] } };
  for (const [map, ends] of Object.entries(NAMED)) for (const id of [`field_${map}_01`, `field_${map}_02`]) {
    const data = expansions.environments[id], env = createNativeHuntEnvironment(data); assert.equal(data.fleeToEdges, true);
    assert.deepEqual(data.caveGroups, [{ id: `${map}-original-caves`, caves: Object.entries(ends).map(([name, [x, y]]) => ({ id: `${map}-cave-${name}`, anchorTiles: [[x, y], [x + 1, y]], mouthTile: [x, y + 5] })) }]);
    for (const [x, y] of data.caveGroups[0].caves.flatMap(c => c.anchorTiles)) { const cell = env.readDirectionCell(x, y); assert.ok(cell.escapeAnchor && cell.escapeBoundary, `${id}: an exit of the original at ${x},${y}`); }
  }
});
