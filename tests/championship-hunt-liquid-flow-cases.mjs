// The liquids of the hunt maps flow (liquidFlow.mjs): clear water, sea, swamp, sewage, ice water, lava.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import * as THREE from 'three';
import { MAPS } from '../src/championship/presentation/vs2/huntThree/manifestBindings.mjs';
import { projectionForManifest } from '../src/championship/presentation/vs2/huntThree/projection.mjs';
import { createHuntLiquidFlow, liquidNoise, liquidTriangles, LIQUID_NIGHT_LIGHT, LIQUID_STYLES, LIQUID_SURFACES, patchLiquidShader, validateLiquidLooks, shoreDistance, SHORE_CELLS } from '../src/championship/presentation/vs2/huntThree/liquidFlow.mjs';
import { mapSpaceMatrix } from '../src/championship/presentation/vs2/huntThree/partInstances.mjs';

const glbJson = (file) => { const b = fs.readFileSync(file); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8')); };
const manifestOf = (key) => JSON.parse(fs.readFileSync(MAPS[key].directory + MAPS[key].manifest.file, 'utf8'));
const projection = (key) => projectionForManifest(manifestOf(key));
const doc = (dataset = {}, reduce = false) => ({ documentElement: { dataset }, defaultView: { matchMedia: () => ({ matches: reduce }) } });
const compiled = (lib = 'standard') => ({ vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader, uniforms: {} });
/** A pool of 20 x 20 units in the middle of the map, in the map's own scene space. */
const scene = (map, name) => {
  const root = new THREE.Group(), liquid = new THREE.MeshStandardMaterial({ name }), land = new THREE.MeshStandardMaterial({ name: 'land' });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), liquid), ground = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), land);
  const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(mapSpaceMatrix(THREE, map)); holder.add(pool, ground); root.add(holder); root.updateMatrixWorld(true);
  return { root, pool, liquid, land };
};
const flowFor = (key, fieldId, root, d = doc(), surfaces) => createHuntLiquidFlow({ THREE, root, map: projection(key), mapKey: key, fieldId, doc: d, surfaces });

test('each surface names a material that its GLB really has, once', () => {
  assert.deepEqual(Object.keys(LIQUID_SURFACES).sort(), ['hm01', 'hm05', 'hm06', 'hm10', 'hm11', 'hm13', 'hm17']);
  for (const [key, surface] of Object.entries(LIQUID_SURFACES)) {
    assert.ok(LIQUID_STYLES[surface.style], key);
    if (manifestOf(key).kit) continue;                       // new models name their water liquid-<style> themselves
    // The painted map's GLB has no materials: the loader gives its water mesh this one.
    if (key === 'hm01') { assert.equal(manifestOf(key).glb.meshes.filter(m => m.category === 'water' && m.node === surface.material).length, 1); continue; }
    const names = glbJson(MAPS[key].directory + manifestOf(key).glb.file).materials.map(m => m.name);
    assert.equal(names.filter(n => n === surface.material).length, 1, `${key} has exactly one "${surface.material}"`);
  }
  const lava = manifestOf('hm15').lavaPhase?.material;
  assert.ok(lava || manifestOf('hm15').kit);
  if (lava) assert.ok(glbJson(MAPS.hm15.directory + manifestOf('hm15').glb.file).materials.some(m => m.name === lava));
  for (const [name, style] of Object.entries(LIQUID_STYLES)) assert.ok(Math.hypot(...style.current) > 0.03 && Math.hypot(...style.current) < 0.5, `${name} flows, and calmly`);
});

test('the noise repeats without a seam and is the same on every run', () => {
  const size = 64, a = liquidNoise(size), b = liquidNoise(size);
  assert.deepEqual(a, b);
  let inside = 0, seam = 0;
  for (let y = 0; y < size; y++) for (const c of [0, 2]) {
    const at = (x) => a[(y * size + (x % size)) * 4 + c];
    seam = Math.max(seam, Math.abs(at(size) - at(size - 1)));
    for (let x = 1; x < size; x++) inside = Math.max(inside, Math.abs(at(x) - at(x - 1)));
  }
  assert.ok(seam <= inside, `seam ${seam}, inside ${inside}`);
});

test('the shore map measures the distance from the land, and the edge of the map is no shore', () => {
  const size = 40, square = [0, 0, 20, 0, 20, 40, 0, 0, 20, 40, 0, 40];          // the left half is water
  const d = shoreDistance(square, { size, unitsPerCell: 0.25, stretch: 1, reach: 6 });
  const units = (x, y) => d[y * size + x] / 255 * 6;
  assert.equal(units(30, 20), 0);
  assert.ok(Math.abs(units(19, 20) - 0.25) < 0.03 && Math.abs(units(12, 20) - 2) < 0.06);
  assert.ok(units(0, 0) > 4.5, 'the corner of the map lies far from the land');
});

test('the triangles of a pool land on its cells, in both projections; a tone picks out painted water', () => {
  for (const key of ['hm05', 'hm17']) {
    const map = projection(key), { pool } = scene(map, 'x'), toMap = mapSpaceMatrix(THREE, map).invert();
    const t = liquidTriangles(THREE, [pool], toMap, map.s), xs = t.filter((_, i) => i % 2 === 0), ys = t.filter((_, i) => i % 2);
    const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-3, `${key} ${a} ${b}`), cell = SHORE_CELLS / 90;
    near(Math.min(...xs), (45 - 10) * cell); near(Math.max(...xs), (45 + 10) * cell); near(Math.min(...ys), (45 - 10 * map.s) * cell); near(Math.max(...ys), (45 + 10 * map.s) * cell);
    const n = pool.geometry.attributes.position.count;
    pool.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.5), 3));
    assert.equal(liquidTriangles(THREE, [pool], toMap, map.s, { tone: [0.1, 0.2, 0] }).length, 0);
    assert.equal(liquidTriangles(THREE, [pool], toMap, map.s, { tone: [0.5, 0.5, 0.5] }).length, t.length);
  }
});

test('every style is written into the lit shaders between the colour and the light', () => {
  for (const lib of ['standard', 'lambert', 'phong']) for (const style of Object.keys(LIQUID_STYLES)) for (const part of [false, true]) {
    const shader = compiled(lib), uniforms = { uLiquidNoise: { value: null } };
    assert.equal(patchLiquidShader(shader, uniforms, style, { part }), true, `${lib} ${style}`);
    assert.ok(shader.fragmentShader.indexOf('lqShine = shine') < shader.fragmentShader.indexOf('#include <lights_fragment_begin>'), 'the body takes the sun and its shade');
    assert.ok(shader.fragmentShader.indexOf('outgoingLight += lqShine') < shader.fragmentShader.indexOf('#include <opaque_fragment>'));
    assert.equal(shader.fragmentShader.includes('vLiquidUp'), part);
    assert.equal(shader.uniforms.uLiquidNoise, uniforms.uLiquidNoise);
  }
  const odd = { vertexShader: 'void main(){}', fragmentShader: 'void main(){}', uniforms: {} };
  assert.equal(patchLiquidShader(odd, { a: 1 }, 'sea'), false);
  assert.deepEqual(odd, { vertexShader: 'void main(){}', fragmentShader: 'void main(){}', uniforms: {} });
});

test('only the liquid is touched; its earlier compile hook runs and comes back on exit', () => {
  const map = projection('hm17'), { root, liquid, land } = scene(map, LIQUID_SURFACES.hm17.material), landHook = land.onBeforeCompile;
  let earlier = 0; const hook = () => { earlier++; }; liquid.onBeforeCompile = hook;
  const flow = flowFor('hm17', 'field_hm17_01', root), shader = compiled(), disposed = [];
  assert.equal(flow.count, 1); assert.equal(land.onBeforeCompile, landHook);
  liquid.onBeforeCompile(shader, null);
  assert.equal(earlier, 1); assert.equal(flow.diagnostics().patched, 1); assert.equal(flow.diagnostics().style, 'clear');
  const { uLiquidFlow, uLiquidNoise, uLiquidShore } = shader.uniforms;
  flow.update({ now: 12_500 }); assert.equal(uLiquidFlow.value.x, 12.5);
  flow.update({ now: 3_600_000 + 2_000 }); assert.equal(uLiquidFlow.value.x, 2, 'the time wraps hourly, so the float stays exact');
  for (const [name, u] of [['noise', uLiquidNoise], ['shore', uLiquidShore]]) u.value.addEventListener('dispose', () => disposed.push(name));
  flow.dispose();
  assert.equal(liquid.onBeforeCompile, hook); assert.deepEqual(disposed, ['noise', 'shore']);
});

test('saver quality and reduced motion hold the liquid still; night water shines less, lava does not', () => {
  for (const off of [doc({ quality: 'saver' }), doc({ motion: 'reduced' }), doc({}, true)]) {
    const { root, liquid } = scene(projection('hm06'), LIQUID_SURFACES.hm06.material), flow = flowFor('hm06', 'field_hm06_01', root, off), shader = compiled();
    liquid.onBeforeCompile(shader, null); flow.update({ now: 5_000 });
    assert.equal(shader.uniforms.uLiquidFlow.value.x, 0); assert.equal(flow.diagnostics().moving, false);
  }
  const night = (key, name, surfaces) => { const { root, liquid } = scene(projection(key), name), shader = compiled(); flowFor(key, `field_${key}_02`, root, doc(), surfaces); liquid.onBeforeCompile(shader, null); return shader.uniforms.uLiquidFlow.value.w; };
  assert.equal(night('hm13', LIQUID_SURFACES.hm13.material), LIQUID_NIGHT_LIGHT);
  assert.equal(night('hm15', 'melt', [{ material: 'melt', style: 'lava' }]), 1);
});

test('a remade map names its liquids `liquid-<style>`; a map without any gets nothing', () => {
  const map = projection('hm03'), { root } = scene(map, 'liquid-clear');
  assert.equal(flowFor('hm03', 'field_hm03_01', root).diagnostics().style, 'clear');
  for (const name of ['whatever', 'liquid-honey']) {
    const { root: other, liquid } = scene(map, name), hook = liquid.onBeforeCompile, none = flowFor('hm03', 'field_hm03_01', other);
    assert.equal(none.count, 0); none.update({ now: 1 }); none.dispose(); assert.equal(liquid.onBeforeCompile, hook);
  }
});

test('a remade map may bring its own water colours and current; the rest stays the style\'s, and nonsense is refused', () => {
  const map = projection('hm03'), of = (looks) => {
    const { root, liquid } = scene(map, 'liquid-clear'), shader = compiled();
    createHuntLiquidFlow({ THREE, root, map, mapKey: 'hm03', fieldId: 'field_hm03_01', doc: doc(), looks }); liquid.onBeforeCompile(shader, null);
    return { deep: shader.uniforms.uLiquidDeep.value.getHex(), foam: shader.uniforms.uLiquidFoam.value.getHex(), flow: shader.uniforms.uLiquidFlow.value };
  };
  const plain = of(undefined), own = of({ clear: { deep: 0x1f7cc4, current: [0.1, 0.04] }, sea: { deep: 0 } });
  assert.deepEqual([plain.deep, plain.foam], [LIQUID_STYLES.clear.deep, LIQUID_STYLES.clear.foam]);
  assert.deepEqual([own.deep, own.foam, own.flow.y, own.flow.z], [0x1f7cc4, LIQUID_STYLES.clear.foam, 0.1, 0.04]);
  assert.equal(LIQUID_STYLES.clear.deep, 0x1d7fa0, 'the style itself is untouched for the other maps');
  assert.deepEqual(validateLiquidLooks(undefined), {});
  for (const bad of [[], { honey: { deep: 1 } }, { clear: { deep: '#1f7cc4' } }, { clear: { deep: 0x1000000 } }, { clear: { colour: 1 } }, { clear: { current: [0, 0] } }, { clear: { current: [3, 0] } }, { clear: null }])
    assert.throws(() => validateLiquidLooks(bad), /HUNT_LIQUID_LOOK/, JSON.stringify(bad));
});

test('the map makes the flow on its loaded scene, drives it from its own frame and undoes it on exit', () => {
  const map = fs.readFileSync('src/championship/presentation/vs2/huntThree/createHuntThreeMap.mjs', 'utf8');
  assert.equal(map.split('liquidFlow=createHuntLiquidFlow({THREE,root:gltf.scene,map,').length, 3, 'authored and hm02-hm06 paths');
  assert.ok(map.includes('drainFlow.update({now});liquidFlow?.update({now});'));
  assert.ok(map.includes("cleanup('liquid flow',()=>liquidFlow?.dispose());"));
  assert.ok(map.includes('water:liquidFlow?.diagnostics()??null,'));
  assert.ok(map.includes(',looks:manifest.kit?.liquid});'), 'the colours come from the map\'s own file');
});

test('the painted meadow has no lamp: its lake is darker by night by the measured amount, and only by night', () => {
  const night = LIQUID_SURFACES.hm01.night, deep = new THREE.Color(LIQUID_STYLES.clear.deep);
  for (const [fieldId, want] of [['field_hm01_01', [1, 1, 1]], ['field_hm01_02', night]]) {
    const { root, liquid } = scene(projection('hm01'), 'hm01-water'), shader = compiled(); flowFor('hm01', fieldId, root); liquid.onBeforeCompile(shader, null);
    const got = shader.uniforms.uLiquidDeep.value;
    for (const [i, c] of ['r', 'g', 'b'].entries()) assert.ok(Math.abs(got[c] - deep[c] * want[i]) < 1e-6, `${fieldId} ${c}`);
  }
});
