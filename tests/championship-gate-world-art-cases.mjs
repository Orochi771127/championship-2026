// The picture on the world globe (Owner 2026-12-23): ground, small models, sea, clouds and weather (gateWorldArt.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as THREE from '../node_modules/three/build/three.module.js';
import { GATE_WORLD_ART, GATE_WORLD_SKIES, dressGateWorld, gateWorldFlash } from '../src/championship/presentation/vs2/gateWorldArt.js';
import { GATE_WORLD_REGIONS } from '../src/championship/presentation/vs2/gateWorldLayout.js';
import { HUNT_WEATHERS, HUNT_WEATHER_BY_BIOME } from '../src/championship/hunt/huntWeather.js';

const root = new URL('../', import.meta.url), read = file => readFileSync(new URL(file, root)), text = file => read(file).toString('utf8');
const files = [GATE_WORLD_ART.surface, GATE_WORLD_ART.sky, GATE_WORLD_ART.veil, GATE_WORLD_ART.models];

test('the four files are the ones the module names, and stay small', () => {
  let total = 0;
  for (const { file, sha256, bytes } of files) {
    const body = read(GATE_WORLD_ART.directory + file); total += body.length;
    assert.equal(body.length, bytes, file); assert.equal(crypto.createHash('sha256').update(body).digest('hex'), sha256, file);
  }
  assert.ok(total < 1.3e6, `${total} bytes`);
});

test('the small models are one compressed mesh without pictures of its own, light enough for a phone', () => {
  const body = read(GATE_WORLD_ART.directory + GATE_WORLD_ART.models.file), json = JSON.parse(body.subarray(20, 20 + body.readUInt32LE(12)).toString('utf8'));
  assert.equal(json.meshes.length, 1); assert.equal(json.meshes[0].primitives.length, 1); assert.equal(json.images, undefined); assert.equal(json.textures, undefined);
  const part = json.meshes[0].primitives[0];
  assert.ok(part.extensions.KHR_draco_mesh_compression); assert.deepEqual(Object.keys(part.attributes).sort(), ['COLOR_0', 'NORMAL', 'POSITION']);
  assert.ok(json.accessors[part.indices].count / 3 < 60000, 'triangles');
  const { min, max } = json.accessors[part.attributes.POSITION];
  assert.ok([...min, ...max].every(v => Math.abs(v) < 2.6), 'nothing stands out past the glow');
});

test('every weather a hunt map can have shows on its region, a clear hot sky apart', () => {
  assert.deepEqual(Object.keys(HUNT_WEATHERS).filter(id => !GATE_WORLD_SKIES[id]), ['SUN']);
  for (const id of Object.keys(GATE_WORLD_SKIES)) assert.ok(HUNT_WEATHERS[id], id);
  for (const biome of Object.keys(HUNT_WEATHER_BY_BIOME)) assert.ok(GATE_WORLD_REGIONS.some(region => region.biomeId === biome), biome);
});

const quality = { threeAntialias: true };
const tracked = () => {
  const freed = [], texture = name => { const t = new THREE.Texture({ width: 2, height: 2, close() { freed.push(`${name} picture`); } }); t.addEventListener('dispose', () => freed.push(name)); return t; };
  const geometry = new THREE.BoxGeometry(); geometry.addEventListener('dispose', () => freed.push('geometry'));
  return { freed, art: { surface: texture('surface'), sky: texture('sky'), veil: texture('veil'), geometry } };
};
function globe(options) {
  const ground = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), new THREE.MeshStandardMaterial({ vertexColors: true }));
  ground.geometry.setAttribute('color', ground.geometry.getAttribute('normal').clone());
  const landmarks = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()), painted = ground.material, seen = [];
  return { ground, landmarks, painted, seen, dress: dressGateWorld({ ground, landmarks, quality, baseUrl: 'http://127.0.0.1/', onReady: ok => seen.push(ok), ...options }) };
}
const part = (ground, name) => ground.getObjectByName(name);

test('a plain sea until the files are there, then the land comes up', async () => {
  const { art } = tracked(), g = globe({ load: async () => art });
  assert.equal(g.dress.state, 'LOADING'); assert.notEqual(g.ground.material, g.painted); assert.equal(g.landmarks.visible, false); assert.equal(g.dress.moving, false);
  assert.equal(await g.dress.ready, true); assert.deepEqual(g.seen, [true]); assert.equal(g.dress.state, 'READY'); assert.equal(g.dress.moving, true);
  assert.equal(g.ground.material.map, art.surface); assert.equal(g.landmarks.visible, false);
  assert.ok(part(g.ground, 'gate-world-models').scale.x < 1);
  for (let i = 0; i < 20; i += 1) g.dress.advance(0.04);
  assert.equal(part(g.ground, 'gate-world-models').scale.x, 1);
  g.dress.dispose();
});

test('files that do not come leave the old painted globe', async () => {
  const warn = console.warn; console.warn = () => {};
  try {
    const g = globe({ load: async () => { throw new Error('offline'); } });
    assert.equal(await g.dress.ready, false); assert.deepEqual(g.seen, [false]); assert.equal(g.dress.state, 'PAINTED');
    assert.equal(g.ground.material, g.painted); assert.equal(g.landmarks.visible, true); assert.equal(g.dress.moving, false);
    g.dress.advance(1); g.dress.setWeather({ Grass: 'RAIN' }); g.dress.dispose();
  } finally { console.warn = warn; }
});

test('closing the globe frees every file, also one that arrives late', async () => {
  const early = tracked(), a = globe({ load: async () => early.art });
  await a.dress.ready; a.dress.dispose(); a.dress.dispose();
  for (const name of ['surface', 'sky', 'veil']) { assert.ok(early.freed.includes(name)); assert.equal(early.freed.filter(x => x === `${name} picture`).length, 1); }
  assert.ok(early.freed.includes('geometry')); assert.equal(part(a.ground, 'gate-world-art'), undefined);
  const late = tracked(); let arrive, signal; const b = globe({ load: ctx => { signal = ctx.signal; return new Promise(resolve => { arrive = resolve; }); } });
  b.dress.dispose(); assert.equal(signal.aborted, true); arrive(late.art);
  assert.equal(await b.dress.ready, false); assert.deepEqual(b.seen, []); assert.equal(late.freed.length, 7); assert.equal(part(b.ground, 'gate-world-models'), undefined);
});

test('weather lies over its own regions only and changes without a leftover', async () => {
  const g = globe({ load: async () => tracked().art }); g.dress.setWeather({ Grass: 'RAIN', Ruins: 'FOG', Oasis: 'SUN', Ice: null });
  await g.dress.ready;
  const veils = part(g.ground, 'gate-world-veils'), fall = part(g.ground, 'gate-world-fall');
  assert.equal(veils.count, 4); assert.equal(fall.count, GATE_WORLD_SKIES.RAIN.fall.count);
  g.dress.setWeather(Object.fromEntries(GATE_WORLD_REGIONS.map(region => [region.biomeId, 'STORM'])));
  assert.equal(veils.count, 32); assert.equal(fall.count, 256); assert.ok(veils.count <= veils.instanceMatrix.count && fall.count <= fall.instanceMatrix.count);
  g.dress.setWeather({}); assert.equal(veils.count, 0); assert.equal(fall.count, 0);
  g.dress.dispose();
});

test('a calm globe stands still and is complete at once', async () => {
  const g = globe({ calm: true, load: async () => tracked().art }); await g.dress.ready;
  assert.equal(g.dress.moving, false); assert.equal(part(g.ground, 'gate-world-models').scale.x, 1);
  const turn = part(g.ground, 'gate-world-clouds').rotation.y; g.dress.advance(5); assert.equal(part(g.ground, 'gate-world-clouds').rotation.y, turn);
  g.dress.dispose();
});

test('storm flashes are two short beats, dark in between', () => {
  const lit = Array.from({ length: 700 }, (_, i) => gateWorldFlash(i / 100)).filter(v => v > 0).length;
  assert.ok(lit > 20 && lit < 60, `${lit} of 700`); assert.ok(gateWorldFlash(5.1) > 0.99); assert.equal(gateWorldFlash(2), 0);
});

test('the art has no clock of its own; both globes wear it, only the hunt gives it weather', () => {
  const art = text('src/championship/presentation/vs2/gateWorldArt.js');
  assert.doesNotMatch(art, /requestAnimationFrame|setAnimationLoop|setInterval|setTimeout|Date\.now|performance\.now/);
  const hunt = text('src/championship/presentation/vs2/createGateSelectThreePresentation.js'), world = text('src/championship/worldMap/worldGlobe.js');
  for (const globeSource of [hunt, world]) { assert.match(globeSource, /dressGateWorld\(/); assert.match(globeSource, /art\.dispose\(\)/); assert.match(globeSource, /lightGateWorld\(scene, renderer\)/); }
  assert.match(hunt, /ticker\.add\(live\)/); assert.match(hunt, /ticker\.remove\(live\)/);
  assert.match(hunt, /gate\.state === "LOCKED" \? null : gate\.weather/); assert.doesNotMatch(world, /setWeather/);
  assert.match(text('src/championship/app/main.js'), /mountGateSelectThreePresentation\(\{ \.\.\.options, ticker: pixiStage\?\.app\?\.ticker\?\.started \? pixiStage\.app\.ticker : null \}\)/, 'a stopped clock leaves a complete, still globe');
});
