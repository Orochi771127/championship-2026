// Thousands of small models on one hunt map (partInstances.mjs) and the shadow map that follows the view (shadowWindow.mjs).
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import * as THREE from 'three';
import { MAPS } from '../src/championship/presentation/vs2/huntThree/manifestBindings.mjs';
import { projectionForManifest } from '../src/championship/presentation/vs2/huntThree/projection.mjs';
import { createHuntPartLayer, mapSpaceMatrix, mapSpacePoint, PART_VIEW_STEP, placementTint, PLACEMENT_LIMIT, readPlacements, shadeReach } from '../src/championship/presentation/vs2/huntThree/partInstances.mjs';
import { createHuntShadowWindow, SHADOW_WINDOW, shadowWindowFit, shownWorldRect, sunAxes } from '../src/championship/presentation/vs2/huntThree/shadowWindow.mjs';

const projection = (key) => projectionForManifest(JSON.parse(fs.readFileSync(MAPS[key].directory + MAPS[key].manifest.file, 'utf8')));
const TO_SUN = [-30, 65, 40];
const near = (a, b, e = 1e-6, text = '') => assert.ok(Math.abs(a - b) <= e, `${text} ${a} ~ ${b}`);
const parts = () => {
  const scene = new THREE.Group();
  const kind = (name, extras, materials) => {
    const node = new THREE.Group(); node.name = name; node.userData = extras;
    for (const m of materials) node.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ name: m, vertexColors: m === 'leaves' })));
    scene.add(node);
  };
  kind('tree', { layer: 'tall', foot: 0.3, crown: 1, height: 2 }, ['props', 'leaves', 'shade']);
  kind('tuft', { layer: 'low', foot: 0.1, crown: 0.2, height: 0.2 }, ['leaves']);
  kind('litter', { layer: 'flat', foot: 0.4, crown: 0.4, height: 0.02 }, ['leaves']);
  return scene;
};
const file = (kinds, map = 'hm03') => ({ schema: 'HUNT_PLACEMENTS.v1', map, block: 30, kinds });
const read = (kinds) => readPlacements(file(kinds), { map: 'hm03', kinds: new Set(['tree', 'tuft', 'litter']) });

test('placement files are checked before use, and the nearest rows come first', () => {
  const [{ rows }] = read({ tree: [100, 200, 0, 5, 100, 128, 100, 900, 0, 5, 100, 128] });
  assert.deepEqual([rows[1], rows[7]], [900, 200]);
  for (const [kinds, code] of [
    [{ oak: [1, 1, 0, 0, 100, 128] }, /UNKNOWN_KIND/], [{ tree: [1, 1, 0, 0, 100] }, /ROW/], [{ tree: [1.5, 1, 0, 0, 100, 128] }, /ROW/],
    [{ tree: [2881, 1, 0, 0, 100, 128] }, /RANGE/], [{ tree: [1, 1, 0, 128, 100, 128] }, /RANGE/], [{ tree: [1, 1, 0, 0, 10, 128] }, /RANGE/],
    [{ tree: Array.from({ length: (PLACEMENT_LIMIT + 1) * 6 }, (_, i) => i % 6 === 4 ? 100 : 1) }, /LIMIT/]
  ]) assert.throws(() => read(kinds), code);
  assert.throws(() => readPlacements(file({}, 'hm02'), { map: 'hm03', kinds: new Set() }), /SCHEMA/);
});

test('a placed part stands on its own walk-grid spot, in both projections', () => {
  for (const key of ['hm03', 'hm05', 'hm08', 'hm15', 'hm17']) {
    const map = projection(key), toScene = mapSpaceMatrix(THREE, map);
    for (const [x, y] of [[1440, 1440], [0, 0], [2880, 640], [333, 2700]]) {
      const p = new THREE.Vector3(...mapSpacePoint(map, x, y, 0)).applyMatrix4(toScene), [sx, sy] = map.screen(p.toArray());
      near(sx, x, 1e-4, key); near(sy, y, 1e-4, key);
      const top = new THREE.Vector3(...mapSpacePoint(map, x, y, 2)).applyMatrix4(toScene), [tx, ty] = map.screen(top.toArray());
      near(tx, x, 1e-4, `${key} upright`); near(ty, y - 2 * 32 * map.c, 1e-3, `${key} two units high`);
    }
    // One unit to the right on the ground is 32 world px; the scale is the same on all three axes.
    const e = toScene.elements, len = (i) => Math.hypot(e[i], e[i + 1], e[i + 2]);
    near(len(0), len(4), 1e-6); near(len(0), len(8), 1e-6);
    const [dx, dy] = shadeReach(map, TO_SUN); assert.ok(Number.isFinite(dx) && Number.isFinite(dy) && Math.hypot(dx, dy) > 4, key);
  }
});

test('only what is near the view is drawn, and the list changes per step, not per frame', () => {
  const map = projection('hm03'), rows = [];
  for (let y = 100; y < 2880; y += 100) for (let x = 100; x < 2880; x += 100) rows.push(x, y, 0, 0, 100, 128);
  const layer = createHuntPartLayer({ THREE, partsScene: parts(), placements: read({ tree: rows, tuft: rows }), map });
  const view = (left, top) => ({ left, top, right: left + 512, bottom: top + 900 });
  assert.equal(layer.update(view(960, 960)), true);
  const { placed, drawn } = layer.diagnostics();
  assert.equal(placed, rows.length / 3); assert.ok(drawn > 90 && drawn < placed / 3, `${drawn} of ${placed}`);
  assert.equal(layer.update(view(970, 975)), false, 'a small move changes nothing');
  assert.equal(layer.update(view(960 + PART_VIEW_STEP, 960)), true);
  // Every part whose picture touches the view is in the list, whatever step the view stands on.
  const tree = layer.group.children.find(m => m.name === 'tree:props'), at = new THREE.Vector3(), shown = new Set();
  for (let i = 0; i < tree.count; i++) { at.fromArray(tree.instanceMatrix.array, i * 16 + 12); shown.add(`${Math.round(at.x * 32 + 1440)}:${Math.round(at.z * 32 * map.s + 1440)}`); }
  const v = view(960 + PART_VIEW_STEP, 960);
  for (let i = 0; i < rows.length; i += 6) if (rows[i] > v.left - 32 && rows[i] < v.right + 32 && rows[i + 1] > v.top && rows[i + 1] < v.bottom + 64 * map.c) assert.ok(shown.has(`${rows[i]}:${rows[i + 1]}`), `${rows[i]},${rows[i + 1]}`);
  layer.showAll(); assert.equal(layer.diagnostics().drawn, placed);
  assert.equal(layer.update(v), true, 'after a look at the whole map the next view thins it out again');
  layer.dispose(); assert.equal(layer.group.children.length, 0);
});

test('a crown throws the shade of its hull; the hull itself is never in the picture', () => {
  const layer = createHuntPartLayer({ THREE, partsScene: parts(), placements: read({ tree: [1440, 1440, 0, 0, 100, 128], tuft: [1440, 1440, 0, 0, 100, 128], litter: [1440, 1440, 0, 0, 100, 128] }), map: projection('hm03') });
  layer.update({ left: 1200, top: 1200, right: 1700, bottom: 1700 });
  const mesh = (n) => layer.group.children.find(m => m.name === n), hull = mesh('tree:shade');
  assert.deepEqual(['tree:props', 'tree:leaves', 'tree:shade', 'tuft:leaves', 'litter:leaves'].map(n => mesh(n).castShadow), [true, false, true, true, false]);
  assert.equal(hull.count, 0); hull.onBeforeShadow(); assert.equal(hull.count, 1); hull.onAfterShadow(); assert.equal(hull.count, 0);
  assert.equal(new Set(layer.group.children.filter(m => m.name.startsWith('tree')).map(m => m.instanceMatrix)).size, 1, 'the meshes of a kind share one list');
  assert.deepEqual(placementTint(128), [1, 1, 1]);
  layer.dispose();
});

test('the shown rectangle includes the margins beside the map', () => {
  assert.deepEqual(shownWorldRect({ camera: { left: 100, top: 50 }, transform: { scale: 2 } }, 800, 600), { left: 100, top: 50, right: 500, bottom: 350 });
  assert.deepEqual(shownWorldRect({ camera: { left: 0, top: 0 }, transform: { scale: 1 }, viewportOffset: { x: 40, y: 0 } }, 800, 600), { left: -40, top: 0, right: 760, bottom: 600 });
});

test('a map without moving plants draws its sun shadow once; a scene with moving bodies keeps every frame', () => {
  const sun = new THREE.DirectionalLight(); sun.position.set(...TO_SUN);
  const w = createHuntShadowWindow({ sun, map: projection('hm15') });
  assert.equal(sun.shadow.autoUpdate, false);
  assert.equal(w.update({ now: 0 }), true); assert.equal(sun.shadow.needsUpdate, true);
  for (let t = 16; t < 2000; t += 16) assert.equal(w.update({ now: t, moving: true }), false);
  w.everyFrame(); assert.equal(sun.shadow.autoUpdate, true);
  w.dispose(); assert.equal(sun.shadow.autoUpdate, true);
});

test('the following shadow map covers the whole view with its tall parts, moves in whole texels and rests while nothing changes', () => {
  for (const key of ['hm03', 'hm08']) {
    const map = projection(key), sun = new THREE.DirectionalLight(); sun.position.set(...TO_SUN); sun.shadow.mapSize.set(2048, 2048);
    const w = createHuntShadowWindow({ sun, map, follow: true }), axes = sunAxes(TO_SUN), rect = { left: 900, top: 1100, right: 1412, bottom: 2212 };
    assert.equal(w.update({ now: 0, rect }), true);
    const c = sun.shadow.camera, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], centre = sun.position.toArray();
    const inside = (p, text) => { const x = dot(p, axes.x) - dot(centre, axes.x), y = dot(p, axes.y) - dot(centre, axes.y); assert.ok(x >= c.left && x <= c.right && y >= c.bottom && y <= c.top, `${key} ${text} ${x.toFixed(2)},${y.toFixed(2)} in ${c.right.toFixed(2)},${c.top.toFixed(2)}`); };
    for (const [x, y] of [[900, 1100], [1412, 1100], [900, 2212], [1412, 2212]]) inside(map.ground(x, y, 0), `${x},${y}`);
    const tall = 3 * 32 / map.k, below = map.ground(1150, 2212 + map.k * map.c * tall, 0); inside([below[0], below[1] + tall, below[2]], 'the top of a tree that stands below the view');
    assert.equal(w.update({ now: 500, rect }), false);
    assert.equal(w.update({ now: 516, rect: { ...rect, left: 910, right: 1422 } }), false, 'inside the margin');
    const p = sun.position.toArray();
    assert.equal(w.update({ now: 532, rect: { ...rect, left: 1050, right: 1562 } }), true);
    const texel = (c.right - c.left) / 2048, step = (dot(sun.position.toArray(), axes.x) - dot(p, axes.x)) / texel; near(step, Math.round(step), 1e-3, 'whole texels');
    assert.equal(w.update({ now: 540, rect: { ...rect, left: 1050, right: 1562 }, moving: true }), false);
    assert.equal(w.update({ now: 540 + 1000 / SHADOW_WINDOW.windHz, rect: { ...rect, left: 1050, right: 1562 }, moving: true }), true);
    assert.equal(w.update({ now: 610, rect: { ...rect, left: 1050, right: 1562 }, changed: true }), true);
    const fit = shadowWindowFit({ map, axes, width: 512, height: 1112, tall: 4 }); assert.ok(fit.halfX > 0 && fit.halfY > 0);
  }
});
