// HUNT_SPAWN_CLUSTERS_20261130 (Owner 2026-11-30: 最多 32 隻, 幾個大群聚點): 4-6 clusters of 4-8 wild partners on
// open, reachable ground, none in the opening view -- positions only, after the native entry and without its RNG.
// Replaces HUNT_SPAWN_SPREAD_20261110 (loose groups of at most 3). Finding them is still the player's job.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { listChampionshipGates } from '../src/championship/gate/gateCatalog.js';
import { prepareNativeHuntEntry } from '../src/championship/hunt/capture/nativeHuntEntryTransaction.js';
import { createNativeHuntPersistentState } from '../src/championship/hunt/capture/nativeHuntPersistentState.js';
import { resolveProductHuntPoolSources } from '../src/championship/hunt/capture/nativeHuntSources.js';
import { createChannelRng } from '../src/championship/battle/battleRngChannel.js';
import { appendProductHuntHerds } from '../src/championship/hunt/capture/productHuntHerds.js';
import { spreadHuntActors, huntClusterSizes, describeHuntClusters, HUNT_SPAWN_CLUSTERS, HUNT_START_CENTER }
  from '../src/championship/hunt/capture/productHuntSpawnSpread.js';

const px = actor => [actor.positionQ12[0] / 4096, actor.positionQ12[1] / 4096];
const expansion = JSON.parse(readFileSync(new URL('../src/data/championship/catalogs/hunt-art-expansions-20261023.json', import.meta.url), 'utf8'));
const S = HUNT_SPAWN_CLUSTERS;

test('cluster sizes: 4-6 clusters of 4-8 from 16 partners up, fewer clusters of four or more below', () => {
  for (let n = 16; n <= 32; n++) {
    const sizes = huntClusterSizes(n);
    assert.equal(sizes.reduce((a, b) => a + b, 0), n);
    assert.ok(sizes.length >= 4 && sizes.length <= 6, `${n}: ${sizes}`);
    assert.ok(sizes.every(size => size >= 4 && size <= 8), `${n}: ${sizes}`);
  }
  assert.deepEqual(huntClusterSizes(32), [7, 7, 6, 6, 6]);
  assert.deepEqual(huntClusterSizes(18), [5, 5, 4, 4]);
  assert.deepEqual(huntClusterSizes(8), [4, 4]);
  assert.deepEqual(huntClusterSizes(3), [3]);
  assert.deepEqual(huntClusterSizes(0), []);
});

function entries(withExpansion) {
  const out = [];
  for (const gate of listChampionshipGates()) for (let k = 0; k < 6; k++) {
    const rng = createChannelRng(0x77 + k * 104729);
    const native = prepareNativeHuntEntry({ biomeId: gate.biomeId, ...(withExpansion ? { expansion } : {}),
      clock: { clockMinutes: (k % 2 ? 13 : 22) * 60, season: k % 4 },
      rngSnapshot: { version: 1, ...rng.snapshot() }, persistentState: createNativeHuntPersistentState(), resolvePool: resolveProductHuntPoolSources });
    out.push({ gate, k, entry: appendProductHuntHerds(native) });
  }
  return out;
}

for (const withExpansion of [true, false]) test(`every gate (${withExpansion ? '180x180 maps' : 'native 128x128'}): clusters on open ground, apart, none in the opening view`, () => {
  for (const { gate, k, entry } of entries(withExpansion)) {
    const env = entry.scene.environment, before = entry.encounter.actors, rngBefore = entry.rng.snapshot(), tag = `${gate.biomeId} #${k}`;
    assert.ok(before.length >= 18 && before.length <= 32, `${tag}: ${before.length} partners`);
    const after = spreadHuntActors(before, env);
    assert.deepEqual(entry.rng.snapshot(), rngBefore, 'the native RNG is never read');
    assert.deepEqual(spreadHuntActors(before, env), after, 'the same entry always places the same');
    assert.equal(after.length, before.length);
    after.forEach((actor, i) => {
      const { positionQ12, ...rest } = actor, { positionQ12: _, ...native } = before[i];
      assert.deepEqual(rest, native, 'only positions change');
      const [x, y] = px(actor), tx = Math.floor(x / 8), ty = Math.floor(y / 8);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]])
        assert.equal(env.isBlocked(tx + dx, ty + dy), false, `${tag}: open ground around partner ${i}`);
      assert.ok(y < (env.height - S.bottomMarginTiles) * 8, `${tag}: above the dock band`);
      assert.ok(!(Math.abs(x - HUNT_START_CENTER[0]) < S.startView.halfWidth && Math.abs(y - HUNT_START_CENTER[1]) < S.startView.halfHeight),
        `${tag}: partner ${i} is not in the opening view (the player finds them)`);
    });
    const points = after.map(px);
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++)
      assert.ok(Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]) >= S.memberGap - 1, `${tag}: ${i}/${j} not stacked`);
    const groups = describeHuntClusters(after), sizes = huntClusterSizes(after.length);
    assert.equal(groups.length, sizes.length, `${tag}: ${groups.map(g => g.length)} vs ${sizes}`);
    assert.deepEqual(groups.map(g => g.length).sort(), [...sizes].sort(), `${tag}: cluster sizes`);
    for (const group of groups) {
      const c = group.reduce((s, i) => [s[0] + points[i][0] / group.length, s[1] + points[i][1] / group.length], [0, 0]);
      assert.ok(group.every(i => Math.hypot(points[i][0] - c[0], points[i][1] - c[1]) <= S.radiusFar + 8), `${tag}: a cluster fits in one view`);
    }
  }
});

test('a field with no standing room keeps the native positions', () => {
  const actors = [{ speciesIndex: 1, positionQ12: [4096, 4096, 0], individual: { fields: {} } }];
  assert.equal(spreadHuntActors(actors, { width: 128, height: 128, isBlocked: () => true }), actors);
});

test('a field whose only open ground is the opening view still places everyone, on open ground', () => {
  const actors = Array.from({ length: 20 }, (_, i) => ({ speciesIndex: i % 3, positionQ12: [4096, 4096, 0], individual: { fields: { '058': i } } }));
  const env = { width: 128, height: 128, isBlocked: (x, y) => Math.abs(x * 8 - 516) > 120 || Math.abs(y * 8 - 516) > 200 };
  const after = spreadHuntActors(actors, env);
  after.forEach(actor => { const [x, y] = px(actor); assert.equal(env.isBlocked(Math.floor(x / 8), Math.floor(y / 8)), false); });
});

test('the app places normal entries only, after the instincts and without the native RNG', () => {
  const app = readFileSync('src/championship/app/championshipStandaloneApp.js', 'utf8');
  assert.match(app, /const entry = rolled && huntCaptureReplay === null && huntSpawnSpread \? \{ \.\.\.rolled, encounter: \{ \.\.\.rolled\.encounter,\s+actors: spreadHuntActors\(rolled\.encounter\.actors, rolled\.scene\.environment\) \} \} : rolled;/);
});
