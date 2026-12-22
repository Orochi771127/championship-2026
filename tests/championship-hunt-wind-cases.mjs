// Wind for the hunt maps' plants, and plants that give way to every partner alike (wind.mjs).
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import * as THREE from 'three';
import { addRootedWindWeights, createHuntWind, HUNT_WIND, patchWindShader } from '../src/championship/presentation/vs2/huntThree/wind.mjs';

const doc = (dataset = {}, reduce = false) => ({ documentElement: { dataset }, defaultView: { matchMedia: () => ({ matches: reduce }) } });
const compiled = (lib = 'lambert') => ({ vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader, uniforms: {} });

test('the same movement goes into the picture and into the shade, and only weighted vertices move', () => {
  const texts = ['lambert', 'standard', 'depth'].map(lib => { const s = compiled(lib); assert.equal(patchWindShader(s, {}, { passers: 4 }), true, lib); return s.vertexShader.slice(s.vertexShader.indexOf('if ( _wind_weight > 0.0 )'), s.vertexShader.indexOf('length( hwPush )')); });
  assert.equal(texts[0], texts[1]); assert.equal(texts[0], texts[2]);
  const still = compiled(); patchWindShader(still, {}); assert.ok(!still.vertexShader.includes('uHuntPassers'), 'trees do not give way');
  const odd = { vertexShader: 'void main(){}', uniforms: {} }; assert.equal(patchWindShader(odd, { a: 1 }), false); assert.deepEqual(odd.uniforms, {});
});

test('a plant without weights gets them from the foot up', () => {
  const g = new THREE.CylinderGeometry(0.1, 1, 2, 5, 4); addRootedWindWeights(THREE, g, 0.4);
  const y = g.attributes.position, w = g.attributes._wind_weight;
  for (let i = 0; i < y.count; i++) assert.ok(y.getY(i) <= -0.2 ? w.getX(i) === 0 : w.getX(i) > 0 && w.getX(i) <= 1);
  assert.equal(Math.max(...w.array), 1);
  const same = g.attributes._wind_weight; addRootedWindWeights(THREE, g); assert.equal(g.attributes._wind_weight, same, 'given weights are kept');
});

test('wind stops with reduced motion and in saver quality, and is softer at night', () => {
  for (const off of [doc({ quality: 'saver' }), doc({ motion: 'reduced' }), doc({}, true)]) {
    const w = createHuntWind({ THREE, fieldId: 'field_hm03_01', doc: off }); w.update({ now: 4000 }); w.setPassers([[1, 1]]);
    assert.equal(w.moving, false); assert.deepEqual(w.uniforms.uHuntWind.value.toArray().slice(1), [0, 0, 0]); assert.equal(w.uniforms.uHuntPasserCount.value, 0);
  }
  const day = createHuntWind({ THREE, fieldId: 'field_hm03_01', doc: doc() }), night = createHuntWind({ THREE, fieldId: 'field_hm03_02', doc: doc() });
  for (const w of [day, night]) w.update({ now: 3_600_000 + 7_000 });
  assert.equal(day.uniforms.uHuntWind.value.x, 7); assert.equal(day.moving, true);
  assert.ok(night.uniforms.uHuntWind.value.y < day.uniforms.uHuntWind.value.y);
});

test('passers are a plain list of places: nothing says who stands there', () => {
  const w = createHuntWind({ THREE, doc: doc(), scale: 2 }); w.update({ now: 1 });
  w.setPassers(Array.from({ length: HUNT_WIND.passers + 5 }, (_, i) => [i, -i]));
  assert.equal(w.uniforms.uHuntPasserCount.value, HUNT_WIND.passers);
  assert.deepEqual(w.uniforms.uHuntPassers.value[3].toArray(), [3, -3, HUNT_WIND.passRadius * 2, HUNT_WIND.passPush]);
  assert.equal(new Set(w.uniforms.uHuntPassers.value.map(v => `${v.z}:${v.w}`)).size, 1, 'the same push for all');
  const map = fs.readFileSync('src/championship/presentation/vs2/huntThree/createHuntThreeMap.mjs', 'utf8'), line = map.split('\n').find(l => l.includes('setPassers('));
  assert.ok(line, 'the map hands in its partners'); assert.doesNotMatch(line, /elite|species|boss|ancestral|tier|rarity/i);
});

test('the material hooks go back on exit', () => {
  const w = createHuntWind({ THREE, doc: doc() }), m = new THREE.MeshLambertMaterial(), hook = m.onBeforeCompile, key = m.customProgramCacheKey;
  w.attach(m, { reacts: true }); assert.match(m.customProgramCacheKey(), /^hunt-wind-10:/); m.onBeforeCompile(compiled(), null); assert.equal(w.diagnostics().patched, 1);
  let gone = 0; const d = w.depthMaterial(); assert.equal(w.depthMaterial(), d); d.addEventListener('dispose', () => gone++);
  w.dispose(); assert.equal(m.onBeforeCompile, hook); assert.equal(m.customProgramCacheKey, key); assert.equal(gone, 1);
});
