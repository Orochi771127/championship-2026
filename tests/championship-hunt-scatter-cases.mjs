// What the placing script promises, checked on the shipped placement files against the walk grid itself.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { MAPS } from '../src/championship/presentation/vs2/huntThree/manifestBindings.mjs';

const N = 180, TILE = 16, UNIT = 32;
const manifestOf = (key) => JSON.parse(fs.readFileSync(MAPS[key].directory + MAPS[key].manifest.file, 'utf8'));
const environments = JSON.parse(fs.readFileSync('src/data/championship/catalogs/hunt-art-expansions-20261023.json', 'utf8')).environments;
const gridOf = (key) => { const g = new Uint8Array(N * N); let at = 0; for (const [count, value] of environments[`field_${key}_01`].terrainRuns) { g.fill(value, at, at + count); at += count; } assert.equal(at, N * N); return g; };
const glb = (file) => { const b = fs.readFileSync(file); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); };

const recipeOf = (key) => JSON.parse(fs.readFileSync(`scripts/hunt-scatter-recipes/${key}.json`, 'utf8'));
const remade = Object.keys(MAPS).filter(k => manifestOf(k).kit), scattered = remade.filter(k => recipeOf(k).rules.length), byHand = remade.filter(k => !recipeOf(k).rules.length);

const HANGING = { hm09: ['lantern'] };          // the mine's lamps hang 1.4 to 1.8 high from walls and beams, with free ground under them
const LIES_OPEN = { hm04: ['wreck at 43,123'] };   // the jungle's crashed plane lies on walkable ground and one walks through its hull, as on the map before the remake; this one thing at this one place
const FEET = 0.25 + 1e-6, isPlant = (kind, layer) => ['low', 'flat'].includes(layer) && !/^(rock|stone|pebble|boulder)/.test(kind);
// A map laid out by hand has its rock and cave hills in the modelled land; its loose things keep the same promise,
// but for a gate's frame, which stands over the way into its own cave.
for (const key of byHand) test(`${key}: nothing tall of the hand-made layout stands on open ground`, () => {
  const m = manifestOf(key), dir = MAPS[key].directory, doc = glb(dir + m.kit.parts.file), extras = new Map(doc.scenes[0].nodes.map(i => [doc.nodes[i].name, doc.nodes[i].extras])), grid = gridOf(key), caves = recipeOf(key).caves;
  assert.deepEqual(caves, (environments[`field_${key}_01`].caveGroups ?? []).flatMap(g => g.caves).map(c => ({ anchor: c.anchorTiles[0], mouthRow: c.mouthTile[1] })));
  for (const [kind, flat] of Object.entries(JSON.parse(fs.readFileSync(dir + m.kit.placements.file, 'utf8')).kinds)) for (let i = 0; i < flat.length; i += 6) {
    const [x, y, h, , percent] = flat.slice(i, i + 6), tx = Math.floor(x / TILE), ty = Math.floor(y / TILE), e = extras.get(kind);
    if (tx < 0 || ty < 0 || tx >= N || ty >= N || grid[ty * N + tx] === 1) continue;
    if (h >= 60) { assert.ok(isPlant(kind, e.layer) || HANGING[key]?.includes(kind), `${kind} hangs over ${tx},${ty}`); continue; }     // a tuft on the edge of a rock, or a lamp by name
    if (LIES_OPEN[key]?.includes(`${kind} at ${tx},${ty}`)) continue;
    // Whatever is hard hides no more than the feet of the smallest partner (a quarter of a unit), whatever drawing group it belongs to.
    const height = e.height * percent / 100, where = `${kind} at ${tx},${ty}, ${height.toFixed(2)} high`; if (height <= FEET) continue;
    // One walks through reeds, but they must not hide a small animal: at the shore they grow high, in open water to 0.7.
    if (/^(reed|cattail)/.test(kind)) {
      const water = (x, y) => x >= 0 && y >= 0 && x < N && y < N && grid[y * N + x] > 1, shore = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => tx + a >= 0 && ty + b >= 0 && tx + a < N && ty + b < N && !water(tx + a, ty + b));
      assert.ok(water(tx, ty), `${where}: reeds grow in the water`); assert.ok(shore || height <= 0.7 + 1e-6, `${where}: in open water`); continue;
    }
    if (isPlant(kind, e.layer)) { assert.ok(height <= 0.45, `${where} is no higher than the ankle`); continue; }
    assert.ok(caves.some(({ anchor: [cx, cy], mouthRow }) => tx >= cx - 1 && tx <= cx + 2 && ty >= cy && ty <= mouthRow + 1), where);
  }
});

for (const key of scattered) test(`${key}: nothing tall stands on open ground, before a cave or over the way`, () => {
  const m = manifestOf(key), dir = MAPS[key].directory, doc = glb(dir + m.kit.parts.file), extras = new Map(doc.scenes[0].nodes.map(i => [doc.nodes[i].name, doc.nodes[i].extras])), grid = gridOf(key), sin = Math.sin(m.projection.elevationDegrees * Math.PI / 180), cos = Math.sqrt(1 - sin * sin);
  const recipe = JSON.parse(fs.readFileSync(`scripts/hunt-scatter-recipes/${key}.json`, 'utf8')), fixed = new Set(recipe.fixed.map(f => f.kind)), open = (x, y) => { const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE); return tx >= 0 && ty >= 0 && tx < N && ty < N && grid[ty * N + tx] !== 1; };
  let tall = 0, low = 0;
  for (const [kind, flat] of Object.entries(JSON.parse(fs.readFileSync(dir + m.kit.placements.file, 'utf8')).kinds)) {
    const e = extras.get(kind);
    for (let i = 0; i < flat.length; i += 6) {
      const [x, y, , , percent] = flat.slice(i, i + 6), size = percent / 100, where = `${kind} at ${x},${y}`;
      if (fixed.has(kind)) continue;
      if (e.layer === 'low' || e.layer === 'flat') { low++; assert.ok(e.height * size <= 0.45, `${where} is no higher than the ankle`); }
      else {
        tall++; assert.ok(!open(x, y), `${where} on open ground`);
        for (let k = 0; k < 8; k++) assert.ok(!open(x + Math.cos(k * Math.PI / 4) * e.foot * size * UNIT * 0.94, y + Math.sin(k * Math.PI / 4) * e.foot * size * UNIT * sin * 0.94), `${where}: its foot`);
        let rows = 0; for (let k = 0; k <= Math.floor(e.height * size * UNIT * cos / TILE); k++) if (open(x, y - k * TILE)) rows++;
        assert.ok(rows <= recipe.behind, `${where} hides ${rows} open rows`);
      }
      for (const c of recipe.caves) { const [cx, cy] = c.anchor, tx = x / TILE, ty = y / TILE; assert.ok(!(tx >= cx && tx < cx + 2 && ty >= cy && ty < c.mouthRow + 6), `${where} before a cave`); }
    }
  }
  assert.ok((tall > 1000 || recipe.land !== 'flat') && low > 1000, `${tall} tall, ${low} low`);      // with land of its own the tall things are rock and a few set pieces
});

for (const key of scattered.filter(k => recipeOf(k).swap)) test(`${key}: a landmark of the old map that must stay stands in its place`, () => {
  const kinds = JSON.parse(fs.readFileSync(MAPS[key].directory + manifestOf(key).kit.placements.file, 'utf8')).kinds, near = (kind, [x, y]) => { const f = kinds[kind] ?? []; for (let i = 0; i < f.length; i += 6) if (Math.hypot(f[i] / TILE - x, f[i + 1] / TILE - y) < 1.5) return true; return false; };
  for (const { tile, from, to } of recipeOf(key).swap) { assert.ok(near(to, tile), `${to} at ${tile}`); assert.ok(!near(from, tile), `${from} at ${tile}`); }
});

// An animal that flees walks from the cave's mouth tile to its end tile and is gone there. The old models hid that way
// under a tunnel; left open it would stay in sight for six tiles longer, and the hunt would be easier.
for (const key of scattered) test(`${key}: each cave's arch stands at the mouth of the game data and its corridor is covered`, () => {
  const m = manifestOf(key), sin = Math.sin(m.projection.elevationDegrees * Math.PI / 180), units = (tiles) => tiles * TILE / (UNIT * sin);
  const kinds = JSON.parse(fs.readFileSync(MAPS[key].directory + m.kit.placements.file, 'utf8')).kinds, at = (kind) => { const f = kinds[kind] ?? [], out = []; for (let i = 0; i < f.length; i += 6) out.push([f[i] / TILE, f[i + 1] / TILE, f[i + 4] / 100]); return out; };
  const caves = (environments[`field_${key}_01`].caveGroups ?? []).flatMap(g => g.caves);
  if (!caves.length) { assert.deepEqual([...at('cave-mouth'), ...at('cave-hill')], [], 'no cave to flee into: none that looks like one is set here'); return; }
  for (const cave of caves) {
    const middle = (cave.anchorTiles[0][0] + cave.anchorTiles[1][0] + 1) / 2, end = cave.anchorTiles[0][1], mouthRow = cave.mouthTile[1], here = ([x]) => Math.abs(x - middle) < 0.6;
    const arch = at('cave-mouth').filter(p => here(p) && Math.abs(p[1] - (mouthRow + 0.5)) < 1); assert.equal(arch.length, 1, `${cave.id}: one arch at row ${mouthRow}`);
    // What each part roofs, in units towards the back of its own place: the arch 0.2 to 2.8, the hill 1.5 either way.
    const roofs = [...arch.map(([, y, s]) => [y, 0.2 * s, 2.8 * s]), ...at('cave-hill').filter(here).map(([, y, s]) => [y, -1.5 * s, 1.5 * s])];
    for (let row = end; row < mouthRow; row++) assert.ok(roofs.some(([y, a, b]) => { const back = units(y - (row + 0.5)); return back >= a && back <= b; }), `${cave.id}: row ${row} lies open`);
  }
});
