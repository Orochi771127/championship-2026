// The remade outdoor cages (Owner 2026-12-22): what moves comes back, joined edges open, feet know the ground.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { RANCH_CAGE_MOTIONS, isRanchCageMotion, createRanchCageAmbient } from '../src/championship/presentation/ranchCageAmbient.js';
import { RANCH_OUTDOOR_MOTIONS, dressRanchWater, isRanchOutdoorModel, openRanchCageEdges, ranchFloorPlacement, swayRanchLeaves, dressRanchLava, dressRanchSea, isRanchSeaColour, ranchLavaFlow, ranchFallEdges, RANCH_OUTDOOR_FALLS } from '../src/championship/presentation/ranchCageOutdoor.js';
import { RANCH_BARE_GROUND, ranchGroundKind, sampleCageGround } from '../src/championship/presentation/ranchGroundContact.js';

const pose = () => ({ x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0, angle: 0, scale: 1, sx: 1, sy: 1, sz: 1, show: true });
function cage() {
  const root = new THREE.Group(), floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'field_x-floor' })), props = new THREE.Group();
  props.userData.cageEdges = [-2, -2, 2, -2, 2, -2, 2, 2, 2, 2, -2, 2, -2, 2, -2, -2];
  const hedge = new THREE.BufferGeometry(); hedge.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -2, 1, 0, -2, 0, 1, -2, -1, 0, 2, 1, 0, 2, 0, 1, 2, -.5, 0, 0, .5, 0, 0, 0, 1, 0]), 3));
  hedge.setAttribute('_edge', new THREE.BufferAttribute(new Float32Array([1, 1, 1, 3, 3, 3, 0, 0, 0]), 1)); hedge.setAttribute('_wind_weight', new THREE.BufferAttribute(new Float32Array(9), 1)); hedge.setIndex([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  const leaves = new THREE.Mesh(hedge, new THREE.MeshStandardMaterial({ name: 'leaves' })); leaves.userData.cageProp = 'leaves';
  const gate = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .2), new THREE.MeshStandardMaterial()); gate.userData = { cageProp: 'door', propId: 'gate', open: .6, cageEdge: 0 };
  props.add(leaves, gate); root.add(floor, props); return { root, leaves, gate, floor };
}

test('every outdoor motion is known to the ranch and stays near its place, with finite numbers', () => {
  const part = { order: 3, axis: 'y', node: { parent: { userData: {} } }, extras: { reach: .8, radius: .2, open: .7, amp: .05, pace: 1.4, channels: 'x w', keys: [0, 1000, 500, 1000, 0, 1000], seconds: 4, loop: 1 } };
  for (const [kind, motion] of Object.entries(RANCH_OUTDOOR_MOTIONS)) {
    assert.equal(RANCH_CAGE_MOTIONS[kind], motion); assert.ok(isRanchCageMotion(kind));
    for (let t = 0; t < 60; t += .13) for (const kick of [0, .5, 1]) {
      const out = pose(); motion(part, t, out, 0, kick);
      for (const [k, v] of Object.entries(out)) if (k !== 'show') assert.ok(Number.isFinite(v), `${kind}.${k}`);
      assert.ok(Math.hypot(out.x, out.y, out.z) < 1.6, `${kind} strays`); assert.ok(out.scale > 0 && out.sx > 0 && out.sy > 0 && out.sz > 0, `${kind} vanishes`);
    }
  }
});

test('a hedge makes way at a joined edge only, and the first model keeps its own', () => {
  const { root, leaves, gate } = cage(), whole = leaves.geometry; assert.ok(isRanchOutdoorModel(root));
  assert.equal(openRanchCageEdges(root, []), 0); assert.equal(leaves.geometry, whole);
  assert.equal(openRanchCageEdges(root, [{ a: { x: -2, z: -2 }, b: { x: 2, z: -2 } }]), 1);
  assert.deepEqual([...leaves.geometry.index.array], [3, 4, 5, 6, 7, 8]); assert.equal(whole.index.count, 9); assert.equal(gate.visible, false);
});

test('what made way is not drawn by the merged moving parts either', () => {
  const { root, gate } = cage(); openRanchCageEdges(root, [{ a: { x: -2, z: -2 }, b: { x: 2, z: -2 } }]);
  const ambient = createRanchCageAmbient({ right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0), toward: new THREE.Vector3(0, 0, 1) });
  const life = ambient.attach(root, null, [{ node: gate, motion: 'door', id: 'gate', home: gate.position.clone(), base: gate.quaternion.clone() }]);
  assert.equal(life.meshes.length, 0); ambient.update({ seconds: .1 }); ambient.dispose();
});

test('water runs on the clock it is given and stands still when that clock does', () => {
  const root = new THREE.Group(), sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: new THREE.Texture() })); sheet.userData = { cageProp: 'flip', flip: [2, 15, 7.5, .38, .11] }; root.add(sheet);
  const water = dressRanchWater(root), shader = { uniforms: {}, fragmentShader: '#include <common>\n#include <map_pars_fragment>\n#include <map_fragment>' }; sheet.material.onBeforeCompile(shader);
  assert.ok(sheet.material.transparent && !sheet.castShadow); water.set(3.5); assert.equal(shader.uniforms.uFlow.value, 3.5); water.set(0); assert.equal(shader.uniforms.uFlow.value, 0);
  assert.ok(shader.fragmentShader.indexOf('#include <map_pars_fragment>') < shader.fragmentShader.indexOf('vec4 flowStep')); water.dispose();
});

test('leaves take the wind once per material', () => { const { root } = cage(), time = { value: 0 }; assert.equal(swayRanchLeaves(root, time), 1); assert.equal(swayRanchLeaves(root, time), 0); });

test('the ground under the feet is read through the floor picture, turned or not', () => {
  const geometry = new THREE.BufferGeometry(), at = (x, z) => [(x + z) / 10 + .5, (z - x) / 10 + .5];
  const corners = [[-2, -1], [3, -1], [3, 2], [-2, 2]]; geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners.flatMap(([x, z]) => [x, 0, z])), 3)); geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(corners.flatMap(([x, z]) => at(x, z))), 2));
  const uv = ranchFloorPlacement(geometry), size = 10, data = new Uint8ClampedArray(size * size * 4).fill(255);
  for (const [x, z] of [[0, 0], [2.4, -.7], [-1.5, 1.2]]) { const [u, v] = at(x, z); assert.ok(Math.abs(uv[0] * x + uv[1] * z + uv[2] - u) < 1e-6 && Math.abs(uv[3] * x + uv[4] * z + uv[5] - v) < 1e-6); }
  const [u, v] = at(1, 1), i = (Math.floor(v * size) * size + Math.floor(u * size)) * 4; data.set([60, 140, 50, 255], i);
  assert.equal(ranchGroundKind({ themes: ['foliage'], sample: sampleCageGround({ uv, size, data }, 1, 1) }), 'grass'); assert.equal(sampleCageGround({ uv, size, data }, 40, 40), null);
});

test('the painted sea moves, feet get wet in it and it falls over the edge; sand, grass and foam stay land', () => {
  for (const c of [[64, 190, 190], [12, 110, 180], [90, 200, 200]]) assert.ok(isRanchSeaColour(...c), `sea ${c}`);
  for (const c of [[230, 190, 130], [90, 150, 70], [240, 240, 228], [70, 70, 78]]) assert.ok(!isRanchSeaColour(...c), `land ${c}`);
  // A square cage, four sides; the half with x > 0 is sea.
  const object = new THREE.Group(), group = new THREE.Group(); group.userData.cageEdges = [-4, -4, 4, -4, 4, -4, 4, 4, 4, 4, -4, 4, -4, 4, -4, -4]; object.add(group);
  const edges = ranchFallEdges(object, {}, (grid, x, z) => Math.abs(x) < 4 && Math.abs(z) < 4 ? (x > 0 ? [20, 120, 180, 0] : [230, 190, 130, 255]) : [150, 165, 170, 255]);
  assert.deepEqual(edges.map(e => e.map(v => Math.round(v))), [[0, -4, 4, -4], [4, -4, 4, 4], [4, 4, 0, 4]], 'one piece per side, only where the sea is');
  const all = kind => ranchFallEdges(object, {}, (grid, x, z) => Math.abs(x) < 4 && Math.abs(z) < 4 ? { lava: [240, 110, 30, 255], sand: [226, 184, 120, 255] }[kind] : null, { kind }).length;
  assert.deepEqual([all('lava'), all('sand')], [4, 4]);
  assert.deepEqual(ranchFallEdges(object, {}, (grid, x, z) => Math.abs(x) < 4 && Math.abs(z) < 4 ? [20, 120, 180, 0] : null, { kind: 'icewater', from: 40 }).map(e => e.map(v => Math.round(v))), [[4, 0, 4, 4], [4, 4, 0, 4]], 'the frozen lake above the line falls nowhere');
  assert.equal(ranchGroundKind({ themes: ['snow'], sample: [90, 180, 200, RANCH_BARE_GROUND], beach: true }), null, 'bare ice keeps no mark'); assert.equal(ranchGroundKind({ themes: ['snow'], sample: [20, 120, 180, 0], beach: true }), 'water');
  assert.deepEqual(Object.keys(RANCH_OUTDOOR_FALLS).filter(id => RANCH_OUTDOOR_FALLS[id].sea).sort(), ['field_cm09_01', 'field_cm21_01', 'field_cm39_01']);
  // The floor's material: the shader keeps every chunk it hooks into, and time stands still until it is set.
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 8, 0, 0, 0, 0, 8]), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1]), 2));
  const shared = new THREE.MeshStandardMaterial(); shared.name = 'field_x-floor'; const floor = new THREE.Mesh(g, shared); object.add(floor);
  const sea = dressRanchSea(object); assert.notEqual(floor.material, shared, 'its own material');
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; floor.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /vSea = vec3\( \( modelMatrix/); assert.match(shader.fragmentShader, /varying vec3 vSea/); assert.match(shader.fragmentShader, /diffuseColor \*= seaTexel/); assert.ok(!shader.fragmentShader.includes('#include <map_fragment>'));
  assert.equal(shader.uniforms.uSeaTime.value, 0); sea.set(3); assert.equal(shader.uniforms.uSeaTime.value, 3); sea.dispose();
});

test('painted lava runs down its course to where it falls off the land, and nothing else moves', () => {
  // A picture of 48 x 48 cells, 12 units wide and high: lava comes down in the middle, turns right along the bottom and leaves on the right.
  const n = 48, data = new Uint8ClampedArray(n * n * 4), s = Math.SQRT1_2 / 12, uv = [s, -s, 0, s, s, 0], hot = (x, y) => (x >= 18 && x < 28 && y < 44) || (y >= 34 && y < 44 && x >= 18);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data.set(hot(x, y) ? ((x * 3 + y) % 5 ? [240, 110, 30, 255] : [60, 40, 40, 255]) : [90, 80, 78, 255], (y * n + x) * 4);
  const at = (right, down) => [(right + down) * Math.SQRT1_2, (down - right) * Math.SQRT1_2], flow = ranchLavaFlow({ uv, size: n, data }, [[...at(12, 8.6), ...at(12, 10.9)]]), cell = (x, y) => [...flow.data.slice((y * n + x) * 4, (y * n + x) * 4 + 3)].map((v, i) => i < 2 ? (v - 128) / 127 : v / 255);
  assert.ok(cell(23, 10)[1] > .9, `down the river: ${cell(23, 10)}`); assert.ok(cell(38, 39)[0] > .9, `right along the bottom: ${cell(38, 39)}`); assert.equal(cell(23, 10)[2], 1);
  assert.deepEqual(cell(6, 10), [0, 0, 0], 'ash lies still'); assert.ok(Math.abs(flow.scale[0] - 1 / 12) < 1e-9 && Math.abs(flow.scale[1] - 1 / 12) < 1e-9);
  const { root } = cage(), floor = root.children.find(o => /-floor$/.test(o.material?.name ?? '')) ?? root.getObjectByProperty('isMesh', true), shared = floor.material, lava = dressRanchLava(root, { uv, size: n, data }, []);
  assert.notEqual(floor.material, shared); const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader }; floor.material.onBeforeCompile(shader);
  assert.ok(!shader.fragmentShader.includes('#include <map_fragment>')); assert.match(shader.fragmentShader, /totalEmissiveRadiance \+= lavaTexel/); lava.set(2); assert.equal(shader.uniforms.uLavaTime.value, 2); lava.dispose();
});

test('a drive runs once for the partner that uses this very part, a loop never stops, a flight starts by itself', () => {
  // Keys: x in thousandths, five steps there and back; `w` stays 1000 (no turn).
  const keys = [0, 1000, 500, 1000, 1000, 1000, 500, 1000, 0, 1000], node = { parent: { userData: {} } }, out = () => ({ x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0, angle: 0, scale: 1, sx: 1, sy: 1, sz: 1, show: true });
  const play = (extras, order = 0) => { const part = { extras: { channels: 'x w', keys, seconds: 4, ...extras }, node, order }; return (t, kick = 0, mine = false) => { const o = out(); RANCH_OUTDOOR_MOTIONS.play(part, t, o, 0, kick, mine); return o; }; };
  const coach = play({ clock: 'coach' }), wheels = play({ clock: 'coach' });
  assert.equal(coach(10).x, 0); assert.equal(coach(10, 1, false).x, 0, 'somebody else used something'); coach(10, 1, true);
  assert.ok(Math.abs(coach(12).x - 1) < 1e-6, 'half way it is at the far end'); assert.ok(Math.abs(wheels(12).x - 1) < 1e-6, 'one clock for coach and wheels'); assert.equal(coach(14.5).x, 0, 'home again');
  const sweeper = play({ loop: 1 }); assert.ok(Math.abs(sweeper(2).x - 1) < 1e-6); assert.ok(Math.abs(sweeper(6).x - 1) < 1e-6);
  const rocket = play({ clock: 'rocket', every: 50, hidden: 1 }); assert.equal(rocket(49).show, false); rocket(50.1); assert.equal(rocket(52.1).show, true); assert.ok(rocket(52.1).x > .9);
});
