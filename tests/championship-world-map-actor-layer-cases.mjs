// World map survival, batch 1: the mode's own body layer and the hunt loader's extension point.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';

import { createWorldActorLayer } from '../src/championship/presentation/vs2/huntThree/batchedActorLayer.mjs';
import { createMapProjection } from '../src/championship/presentation/vs2/huntThree/projection.mjs';

const source = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const manifest = JSON.parse(source('assets/production/hunt/hm16-three-v8-20261126/manifest.json'));
const map = createMapProjection(manifest.projection);

// The shadow blob is drawn on a 2D canvas; Node has none, and the layer never reads it back.
function withCanvas(run) {
  const before = globalThis.document;
  const gradient = { addColorStop() {} };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createRadialGradient: () => gradient, fillRect() {}, fillStyle: null }) }) };
  try { return run(); } finally { globalThis.document = before; }
}
const page = (width = 512, height = 256) => ({ resource: { width, height }, width, height });
const frame = (source, x, y, width, height, rotate = 0) => ({ source, frame: { x, y, width, height }, rotate });
const quad = (halfWidth, tall) => [[-halfWidth, -tall], [-halfWidth, 0], [halfWidth, 0], [halfWidth, -tall]];

test('many bodies on one atlas page are one mesh and one draw call, plus one for all shadows', () => withCanvas(() => {
  const scene = new THREE.Scene(), layer = createWorldActorLayer({ THREE, scene, map, capacity: 64 });
  const atlas = page();
  layer.begin();
  for (let i = 0; i < 40; i++) layer.add({ texture: frame(atlas, (i % 8) * 32, 0, 32, 40), quad: quad(16, 40), worldX: 600 + i * 12, worldY: 900 + i,
    groundHeight: 0.5, shadow: { radiusX: 12, radiusY: 5 } });
  layer.end();
  assert.deepEqual(layer.diagnostics(), { pages: 1, bodies: 40, shadows: 40, dropped: 0, drawCalls: 2 });
  const meshes = scene.children.filter(child => child.isMesh);
  assert.equal(meshes.length, 2, 'one body mesh and one shadow mesh');
  assert.ok(meshes.every(mesh => mesh.frustumCulled === false));
  const body = meshes.find(mesh => mesh.geometry.getAttribute('wmFoot'));
  assert.equal(body.geometry.drawRange.count, 40 * 6);
  layer.dispose();
  assert.equal(scene.children.length, 0, 'everything it added is removed');
}));

test('a second atlas page is a second mesh that shares the first one\'s shader program', () => withCanvas(() => {
  const scene = new THREE.Scene(), layer = createWorldActorLayer({ THREE, scene, map });
  const a = page(), b = page(1024, 512);
  layer.begin();
  layer.add({ texture: frame(a, 0, 0, 32, 40), quad: quad(16, 40), worldX: 100, worldY: 100 });
  layer.add({ texture: frame(b, 64, 64, 48, 60), quad: quad(24, 60), worldX: 200, worldY: 100 });
  layer.end();
  assert.equal(layer.diagnostics().pages, 2);
  assert.equal(layer.diagnostics().drawCalls, 2, 'no shadows were asked for');
  const keys = scene.children.filter(child => child.geometry?.getAttribute('wmFoot')).map(mesh => mesh.material.customProgramCacheKey());
  assert.deepEqual(keys, ['world-actor-layer-v1', 'world-actor-layer-v1']);
  layer.dispose();
}));

test('a body stands where the hunt would stand it, textured from its frame on the page', () => withCanvas(() => {
  const scene = new THREE.Scene(), layer = createWorldActorLayer({ THREE, scene, map });
  const atlas = page(512, 256), body = { worldX: 1440, worldY: 1200, worldZ: 0, groundHeight: 1.25 };
  layer.begin();
  layer.add({ texture: frame(atlas, 128, 64, 32, 48), quad: quad(16, 48), ...body, alpha: 0.5 });
  layer.end();
  const mesh = scene.children.find(child => child.geometry?.getAttribute('wmFoot')), g = mesh.geometry;
  const corners = quad(16, 48);
  for (let i = 0; i < 4; i++) {
    const want = map.actorVertex({ ...body, supportOffsetY: 0 }, corners[i][0], corners[i][1]);
    const got = [g.getAttribute('position').getX(i), g.getAttribute('position').getY(i), g.getAttribute('position').getZ(i)];
    got.forEach((value, axis) => assert.ok(Math.abs(value - want[axis]) < 1e-4, `corner ${i} axis ${axis}`));
    assert.ok(Math.abs(g.getAttribute('wmFoot').getX(i) - 1.25) < 1e-6);
    assert.ok(Math.abs(g.getAttribute('color').getW(i) - 0.5) < 1e-6);
  }
  const uv = g.getAttribute('uv');
  assert.deepEqual([uv.getX(0), uv.getY(0)], [128 / 512, 64 / 256], 'top-left of the frame');
  assert.deepEqual([uv.getX(2), uv.getY(2)], [160 / 512, 112 / 256], 'bottom-right of the frame');
  assert.deepEqual([g.getAttribute('wmRise').getX(0), g.getAttribute('wmRise').getX(1)], [1, 0], 'head 1, feet 0');
  // A frame stored mirrored on its page reads its columns the other way round.
  layer.begin();
  layer.add({ texture: frame(atlas, 128, 64, 32, 48, 12), quad: quad(16, 48), ...body });
  layer.end();
  assert.deepEqual([uv.getX(0), uv.getX(2)], [160 / 512, 128 / 512]);
  layer.dispose();
}));

test('a frame replaces the one before it; bodies past the page capacity are counted, not drawn', () => withCanvas(() => {
  const scene = new THREE.Scene(), layer = createWorldActorLayer({ THREE, scene, map, capacity: 4 });
  const atlas = page();
  const fill = count => { layer.begin(); for (let i = 0; i < count; i++) layer.add({ texture: frame(atlas, 0, 0, 16, 16), quad: quad(8, 16), worldX: 50 * i, worldY: 80 }); layer.end(); };
  fill(6);
  assert.deepEqual([layer.diagnostics().bodies, layer.diagnostics().dropped], [4, 2]);
  fill(1);
  assert.deepEqual([layer.diagnostics().bodies, layer.diagnostics().dropped], [1, 0]);
  fill(0);
  assert.equal(layer.diagnostics().drawCalls, 0);
  layer.dispose();
  layer.begin(); layer.add({ texture: frame(atlas, 0, 0, 16, 16), quad: quad(8, 16), worldX: 0, worldY: 0 }); layer.end();
  assert.equal(scene.children.length, 0, 'a disposed layer adds nothing');
}));

test('the hunt loader takes a scene extension and the hunt itself passes none', () => {
  const creator = source('src/championship/presentation/vs2/huntThree/createHuntThreeMap.mjs');
  const loader = source('src/championship/presentation/vs2/huntThree/loadHuntThreeMap.mjs');
  assert.match(creator, /sceneExtension=null/);
  assert.match(creator, /if\(typeof sceneExtension==='function'\)extension=sceneExtension\(/);
  assert.match(creator, /cleanup\('scene extension',\(\)=>extension\?\.dispose\?\.\(\)\)/);
  assert.match(loader, /sceneExtension=null/);
  // The game's own hunt field mounts the loader without one, so its scene is exactly as before.
  const callers = ['src/championship/app/main.js', 'src/championship/presentation/vs2/createHuntFieldPixiPresentation.js']
    .map(file => source(file)).filter(text => text.includes('loadHuntThreeMap('));
  assert.ok(callers.length >= 1, 'the hunt still mounts its map through the loader');
  for (const text of callers) assert.doesNotMatch(text, /sceneExtension/);
});
