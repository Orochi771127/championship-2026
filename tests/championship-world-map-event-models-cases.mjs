// World map: stall, shrine, trial stone, spring, chests, warp gates and the way-out beacon as models (2026-12-23).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MAPS } from '../src/championship/presentation/vs2/huntThree/manifestBindings.mjs';
import { createMapProjection } from '../src/championship/presentation/vs2/huntThree/projection.mjs';
import { CHEST_LID, createWorldEventModels, WORLD_EVENT_MODELS, worldEventLook, worldEventTheme } from '../src/championship/worldMap/worldEventModels.mjs';

const { directory, themes } = WORLD_EVENT_MODELS;
const doc = theme => { const b = readFileSync(`${directory}${theme}/${themes[theme].file}`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); };
const PIECES = ['beacon', 'chest-body', 'chest-lid', 'cursed-body', 'cursed-lid', 'shrine', 'spring', 'spring-mud', 'spring-water', 'stall', 'trial', 'warp'];

test('each kind of land has its file: pinned bytes, every piece, own pictures only, small', () => {
  const manifest = JSON.parse(readFileSync(`${directory}manifest.json`, 'utf8'));
  for (const [theme, asset] of Object.entries(themes)) {
    const bytes = readFileSync(`${directory}${theme}/${asset.file}`), d = doc(theme);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, theme);
    assert.deepEqual({ ...manifest.themes[theme] }, { ...asset }, `${theme} manifest`); assert.equal(bytes.length, asset.bytes);
    assert.ok(bytes.length < 500_000, `${theme} ${bytes.length}`);
    assert.deepEqual(d.scenes[0].nodes.map(i => d.nodes[i].name).sort(), PIECES, theme);
    assert.ok(d.images.every(image => image.bufferView !== undefined && !image.uri), `${theme}: pictures lie in the file`);
  }
  for (const key of Object.keys(MAPS)) assert.ok(themes[worldEventTheme(key)], key);
});

test('every theme loads through the game\'s own file check, from its own folder', async () => {
  // The first version named its files "sand/parts.glb"; the check refuses a slash, and the world map did not open at all.
  const real = globalThis.fetch, asked = [];
  globalThis.fetch = async url => { asked.push(String(url)); const b = readFileSync(new URL(url).pathname.slice(1)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
  try {
    for (const [theme, mapKey] of [['grass', 'hm01'], ['sand', 'hm16'], ['snow', 'hm13'], ['ash', 'hm15'], ['hall', 'hm10']]) {
      let size = 0; class GLTFLoader { setDRACOLoader() { return this; } async parseAsync(bytes) { size = bytes.byteLength; return fakeFile(); } }
      const models = createWorldEventModels({ THREE, GLTFLoader, DRACOLoader, dracoDecoderPath: 'https://game.test/draco/', scene: new THREE.Scene(), map: projection, mapKey, baseUrl: 'https://game.test/' });
      await models.ready; models.dispose();
      assert.equal(asked.at(-1), `https://game.test/${directory}${theme}/parts.glb`); assert.equal(size, themes[theme].bytes, theme);
    }
  } finally { globalThis.fetch = real; }
});

test('a lid has its hinge where the code turns it', () => {
  for (const theme of Object.keys(themes)) for (const node of doc(theme).nodes) if (node.name?.endsWith('-lid')) {
    assert.equal(node.extras.at, CHEST_LID.up); assert.equal(node.extras.hinge, -CHEST_LID.back);
  }
});

const projection = createMapProjection(JSON.parse(readFileSync(MAPS.hm16.directory + MAPS.hm16.manifest.file, 'utf8')).projection);
// A stand-in for the file: every piece a small box, with the materials' names.
function fakeFile() {
  const scene = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), mats = ['props', 'glow'].map(name => Object.assign(new THREE.MeshLambertMaterial(), { name }));
  for (const name of PIECES) { const node = new THREE.Group(); node.name = name; node.add(new THREE.Mesh(box, mats[0])); if (name !== 'spring-water') node.add(new THREE.Mesh(box, mats[1])); scene.add(node); }
  return { scene, scenes: [scene] };
}
async function made(options = {}) {
  const scene = new THREE.Scene();
  const models = createWorldEventModels({ THREE, scene, map: projection, mapKey: 'hm16', fieldId: 'field_hm16_01', load: async () => fakeFile(), ...options });
  await models.ready;
  return { scene, models, group: scene.children.find(node => node.name === 'world-events') };
}
const VIEW = { left: 0, top: 0, right: 900, bottom: 900 };
const frame = (models, state, more = {}) => models.frame({ state, zone: { warps: [], spawns: {} }, time: 10, seen: () => true, view: VIEW, heightAt: () => 0, ...more });

test('only what is seen and near the view is drawn, and the shade is asked for only when something changed', async () => {
  const { models, group } = await made();
  const state = { events: [{ id: 1, kind: 'SHRINE', status: 'READY', x: 100, y: 100 }, { id: 2, kind: 'MERCHANT', status: 'READY', x: 2500, y: 2500 }], chests: [{ id: 7, x: 300, y: 300, opened: false, progress: 0 }] };
  const zone = { warps: [{ a: [10, 10], b: [150, 150] }], spawns: { extraction: { x: 500, y: 500 } } };
  frame(models, state, { zone, seen: (x, y) => !(x === 500 && y === 500) });
  assert.deepEqual(group.children.filter(o => o.visible).map(o => o.name).sort(), ['chest:7', 'event:1', 'warp:0a']);
  assert.equal(models.update({ now: 0 }), true); assert.equal(models.update({ now: 16 }), false);
  frame(models, state, { zone, time: 10.02, seen: (x, y) => !(x === 500 && y === 500) });
  assert.equal(models.update({ now: 32 }), false, 'the turning gate and the glow throw no new shade');
  frame(models, state, { zone, time: 10.04 });
  assert.equal(models.update({ now: 48 }), true, 'the beacon came into sight');
  models.dispose();
});

test('a chest: it trembles without a new shade, its lid flies back and stays open; one met open is open at once', async () => {
  const { models, group } = await made(), chest = { id: 1, x: 300, y: 300, opened: false, progress: 0 }, state = { events: [], chests: [chest, { id: 2, x: 400, y: 300, opened: true }] };
  frame(models, state); models.update({ now: 0 });
  const lid = id => group.children.find(o => o.name === `chest:${id}`).children.find(o => o.name === 'chest-lid').rotation.x;
  assert.ok(lid(1) === 0); assert.ok(Math.abs(lid(2) - CHEST_LID.open) < 1e-6);
  chest.progress = 0.5; let shades = 0;
  for (let i = 1; i <= 30; i++) { frame(models, state, { time: 10 + i / 60 }); shades += models.update({ now: i * 16 }) ? 1 : 0; }
  assert.equal(shades, 0); assert.ok(lid(1) < 0 && lid(1) > CHEST_LID.open);
  chest.opened = true;
  for (let i = 1; i <= 40; i++) { frame(models, state, { time: 11 + i / 60 }); shades += models.update({ now: i * 16 }) ? 1 : 0; }
  assert.ok(shades >= 2 && shades <= 12, `${shades} shades for one lid`); assert.ok(Math.abs(lid(1) - CHEST_LID.open) < 1e-6);
  assert.equal(chest.progress, 0.5, 'the battle is only read');
  models.dispose();
});

test('each thing clears the ground under its own foot, once', async () => {
  const cleared = [], { models } = await made({ clearGround: (x, y, box) => cleared.push([x, y, box]) });
  const state = { events: [{ id: 'm', kind: 'MERCHANT', status: 'READY', x: 300, y: 300 }], chests: [{ id: 'c', x: 400, y: 420 }] };
  frame(models, state); frame(models, state);
  assert.deepEqual(cleared.map(([x, y]) => [x, y]), [[300, 300], [400, 420]]);
  for (const [, , box] of cleared) { assert.equal(box.left, 0.7 * 32); assert.equal(box.right, 0.7 * 32); assert.ok(box.up > 0 && box.up < 0.7 * 32 && box.down === box.up, 'the ground is foreshortened'); }
  models.dispose();
});

test('spent things go grey and dark, the spring keeps its mud, the merchant stays', () => {
  assert.deepEqual(worldEventLook({ kind: 'SPRING', status: 'DONE' }).pieces, ['spring', 'spring-mud']);
  assert.equal(worldEventLook({ kind: 'SHRINE', status: 'DONE' }).spent, true); assert.equal(worldEventLook({ kind: 'TRIAL', status: 'ACTIVE' }).spent, false);
  assert.equal(worldEventLook({ kind: 'MERCHANT', status: 'DONE' }).spent, false); assert.equal(worldEventLook({ kind: 'CURSED', status: 'DONE' }).open, true);
});

test('reduced motion: nothing turns, trembles or pulses; leaving frees the scene', async () => {
  const { scene, models, group } = await made({ calm: true }), chest = { id: 1, x: 300, y: 300, opened: false, progress: 0.8 };
  frame(models, { events: [], chests: [chest] }, { zone: { warps: [{ a: [10, 10], b: [12, 10] }], spawns: {} } });
  const chestNode = group.children.find(o => o.name === 'chest:1'), gate = group.children.find(o => o.name === 'warp:0a');
  assert.equal(chestNode.rotation.z, 0); assert.ok(gate.children[0].children.every(mesh => mesh.rotation.y === 0));
  let freed = 0; chestNode.children[0].children[0].geometry.addEventListener('dispose', () => freed++);
  models.dispose(); assert.equal(scene.children.includes(group), false); assert.equal(freed, 1);
  assert.equal(models.update({ now: 1 }), false); models.dispose();
});

test('left while its file still loads: the file is freed, nothing is put up', async () => {
  let give; const file = fakeFile(); let freed = 0; file.scene.children[0].children[0].geometry.addEventListener('dispose', () => freed++);
  const scene = new THREE.Scene(), models = createWorldEventModels({ THREE, scene, map: projection, mapKey: 'hm16', load: () => new Promise(done => { give = done; }) });
  models.dispose(); give(file); await models.ready;
  assert.equal(freed, 1); assert.equal(scene.children.length, 0);
});
