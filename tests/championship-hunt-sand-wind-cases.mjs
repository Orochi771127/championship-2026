// Blown sand of the desert map and the prints in it (sandWind.mjs).
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createHuntSand, SAND_WIND, sandGroundText, sandNoiseData } from '../src/championship/presentation/vs2/huntThree/sandWind.mjs';

const doc = (dataset = {}, reduce = false) => ({ documentElement: { dataset }, defaultView: { matchMedia: () => ({ matches: reduce }) } });
const map = { s: Math.sin(52 * Math.PI / 180) }, rect = { left: 400, top: 400, right: 1000, bottom: 1500 };
const sandOf = (d = doc(), fieldId = 'field_hm16_01') => createHuntSand({ THREE, dunes: new THREE.Texture(), map, fieldId, doc: d, limit: 12 });
const printsOf = (sand) => sand.group.children.find(m => m.name === 'sand-prints').geometry.attributes.aBorn;
const left = (sand, now) => { const b = printsOf(sand); let n = 0; for (let i = 0; i < b.count; i++) if (b.getY(i) > now + SAND_WIND.cover + 1e-4) n++; return n; };

test('the noise is the same on every run and repeats without a seam', () => {
  const N = 128, a = sandNoiseData(); assert.deepEqual(a, sandNoiseData());
  const step = (o, p) => Math.abs(a[o] - a[p]); let seam = 0, inside = 0;
  for (let j = 0; j < N; j++) for (const c of [0, 1]) { seam += step((j * N + N - 1) * 4 + c, j * N * 4 + c); inside += step((j * N + 63) * 4 + c, (j * N + 64) * 4 + c); }
  assert.ok(seam < inside * 2.5, `${seam} at the seam, ${inside} inside`);
});

test('nobody ever has more than three prints: the fourth step covers the oldest at once', () => {
  const sand = sandOf(); let now = 0;
  for (let k = 0; k < 9; k++) { now = 1000 + k * 100; sand.update({ now, rect }); sand.walk('a', 600 + k * 40, 800); sand.settle(); assert.ok(left(sand, now / 1000) <= 3, `step ${k}`); }
  assert.equal(left(sand, now / 1000), 3); assert.ok(sand.diagnostics().laid > 5);
  sand.update({ now: now + SAND_WIND.printLife * 1000 + 10, rect }); assert.equal(left(sand, now / 1000 + SAND_WIND.printLife), 0, 'the wind has filled all of them');
});

test('standing still, being carried and leaving the screen lay no prints', () => {
  const sand = sandOf(); sand.update({ now: 1000, rect }); sand.walk('a', 600, 800); sand.settle();
  sand.update({ now: 1016, rect }); sand.walk('a', 602, 800); sand.settle(); assert.equal(sand.diagnostics().laid, 0);
  sand.update({ now: 1032, rect }); sand.walk('a', 1400, 800); sand.settle(); assert.equal(sand.diagnostics().laid, 0, 'no line of prints across the map');
  sand.update({ now: 1048, rect }); sand.settle(); assert.equal(sand.diagnostics().walkers, 0);
});

test('saver quality and reduced motion: nothing moves, nothing is drawn, no print is laid', () => {
  for (const off of [doc({ quality: 'saver' }), doc({ motion: 'reduced' }), doc({}, true)]) {
    const sand = sandOf(off); sand.update({ now: 5000, rect }); sand.walk('a', 600, 800); sand.walk('a', 660, 800);
    assert.equal(sand.moving, false); assert.equal(sand.group.visible, false); assert.equal(sand.uniforms.uSandWind.value.w, 0); assert.equal(sand.diagnostics().laid, 0);
  }
});

test('three draws, all released with the map; the ground keeps its dunes when the wind is off', () => {
  const sand = sandOf(), root = new THREE.Group(), gone = []; root.add(sand.group); assert.equal(sand.group.children.length, 3);
  for (const m of sand.group.children) { m.geometry.addEventListener('dispose', () => gone.push(m.name)); m.material.addEventListener('dispose', () => gone.push(m.name)); }
  sand.uniforms.uSandNoise.value.addEventListener('dispose', () => gone.push('noise')); sand.dispose(); assert.equal(gone.length, 7); assert.equal(root.children.length, 0);
  const { body } = sandGroundText(); assert.ok(body.indexOf('sm.r') < body.indexOf('if ( uSandWind.w > 0.0 )'));
  assert.ok(sandOf(doc(), 'field_hm16_02').uniforms.uSandShine.value.x < 0.5, 'sand in the air is not lit by day at night');
});
