// The liquids of the hunt maps flow (liquidFlow.mjs): clear water, sea, swamp, sewage, ice water, lava.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import * as THREE from 'three';
import { MAPS } from '../src/championship/presentation/vs2/huntThree/manifestBindings.mjs';
import { projectionForManifest } from '../src/championship/presentation/vs2/huntThree/projection.mjs';
import { createHuntLiquidFlow, FALL_SPEED, patchFallShader, creepField, CREEP_CELLS, liquidNoise, liquidSkin, liquidTriangles, LIQUID_NIGHT_LIGHT, LIQUID_STYLES, LIQUID_SURFACES, patchLiquidShader, validateLiquidLooks, shoreDistance, SHORE_CELLS } from '../src/championship/presentation/vs2/huntThree/liquidFlow.mjs';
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
  assert.deepEqual(Object.keys(LIQUID_SURFACES).sort(), ['hm05', 'hm06', 'hm10', 'hm11', 'hm13', 'hm17']);
  for (const [key, surface] of Object.entries(LIQUID_SURFACES)) {
    assert.ok(LIQUID_STYLES[surface.style], key);
    if (manifestOf(key).kit) continue;                       // new models name their water liquid-<style> themselves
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

test('thick liquid creeps along its banks: down the canal, round the corner, into the side arm, and is held up where the ways part', () => {
  // An L with a side arm, in shore cells: down on the right (x 200-240), then left (y 200-240), and out at the left edge; the arm leaves at y 80.
  const size = SHORE_CELLS, quad = (a, b, c, d) => [a, b, c, b, c, d, a, b, c, d, a, d], canal = [...quad(200, 0, 240, 240), ...quad(0, 200, 200, 240), ...quad(100, 80, 200, 120)];
  const shore = shoreDistance(canal, { size, unitsPerCell: 0.25, stretch: 1.22 }), field = creepField(shore, [-0.03, 0.06], { stretch: 1.22 });
  const way = (x, y) => { const i = (Math.floor(y / 2) * CREEP_CELLS + Math.floor(x / 2)) * 4; return { x: (field[i] - 128) / 127, y: (field[i + 1] - 128) / 127, held: field[i + 2] / 255 }; };
  const down = way(220, 40), left = way(120, 220), out = way(6, 220), arm = way(140, 100), dead = way(104, 100), land = way(50, 50);
  assert.ok(down.y > 0.7 && Math.abs(down.x) < 0.3, JSON.stringify(down)); assert.ok(left.x < -0.7 && Math.abs(left.y) < 0.3, JSON.stringify(left)); assert.ok(out.x < -0.4, 'it runs on out of the map');
  assert.ok(arm.x <= 0 && dead.held > down.held, 'a side arm without a way out stands nearly still'); assert.deepEqual([land.x, land.y], [0, 0]);
  assert.deepEqual(creepField(shore, [-0.03, 0.06], { stretch: 1.22 }), field, 'the same on every run');
});

test('the skin of a thick liquid repeats without a seam and carries its own slope', () => {
  const size = 128, skin = liquidSkin(size), at = (x, y, c) => skin[(((y + size) % size) * size + (x + size) % size) * 4 + c]; let same = 0, all = 0, seam = 0, inside = 0;
  assert.deepEqual(liquidSkin(size), skin);
  for (let y = 0; y < size; y++) { seam = Math.max(seam, Math.abs(at(0, y, 0) - at(-1, y, 0))); for (let x = 1; x < size; x++) { const rise = at(x + 2, y, 0) - at(x - 2, y, 0), told = at(x, y, 1) - 128; inside = Math.max(inside, Math.abs(at(x, y, 0) - at(x - 1, y, 0))); if (Math.abs(rise) > 12) { all++; same += Math.sign(rise) === Math.sign(told); } } }
  assert.ok(seam <= inside + 1, `seam ${seam}, inside ${inside}`); assert.ok(all > 500 && same / all > 0.97, `${same} of ${all}`);
});

test('bubbles are a value of the map: none by default, none without motion; other liquids know neither them nor the flow map', () => {
  const map = projection('hm03'), of = (looks, d = doc(), name = 'liquid-sewage') => {
    const { root, liquid } = scene(map, name), shader = compiled(), flow = createHuntLiquidFlow({ THREE, root, map, mapKey: 'hm03', fieldId: 'field_hm03_01', doc: d, looks });
    liquid.onBeforeCompile(shader, null); flow.update({ now: 5_000 }); return { shader, flow };
  };
  assert.equal(of(undefined).shader.uniforms.uLiquidBubbles.value, 0);
  assert.equal(of({ sewage: { bubbles: 0.5 } }).shader.uniforms.uLiquidBubbles.value, 0.5);
  assert.equal(of({ sewage: { bubbles: 0.5 } }, doc({}, true)).shader.uniforms.uLiquidBubbles.value, 0);
  assert.ok(!('uLiquidCreep' in of(undefined, doc(), 'liquid-clear').shader.uniforms));
  const { shader, flow } = of(undefined), gone = []; for (const u of ['uLiquidCreep', 'uLiquidSkin']) shader.uniforms[u].value.addEventListener('dispose', () => gone.push(u));
  flow.dispose(); assert.deepEqual(gone, ['uLiquidCreep', 'uLiquidSkin']);
  for (const bad of [{ sewage: { bubbles: 2 } }, { sewage: { bubbles: '1' } }, { clear: { bubbles: 0.5 } }]) assert.throws(() => validateLiquidLooks(bad), /HUNT_LIQUID_LOOK/);
  assert.ok(Math.hypot(...LIQUID_STYLES.sewage.current) < Math.hypot(...LIQUID_STYLES.clear.current) / 2.5, 'about a third of the speed of clear water');
});

test('every style is written into the lit shaders between the colour and the light', () => {
  for (const lib of ['standard', 'lambert', 'phong']) for (const style of Object.keys(LIQUID_STYLES)) for (const part of [false, true]) {
    const shader = compiled(lib), uniforms = { uLiquidNoise: { value: null } };
    assert.equal(patchLiquidShader(shader, uniforms, style, { part }), true, `${lib} ${style}`);
    assert.ok(shader.fragmentShader.indexOf('lqShine = shine') < shader.fragmentShader.indexOf('#include <lights_fragment_begin>'), 'the body takes the sun and its shade');
    assert.ok(shader.fragmentShader.indexOf('outgoingLight += lqShine') < shader.fragmentShader.indexOf('#include <opaque_fragment>'));
    assert.equal(shader.fragmentShader.includes('vLiquidUp'), part || style === 'sewage', 'only parts and the sludge that falls from pipes ask for their height');
    assert.equal(shader.uniforms.uLiquidNoise, uniforms.uLiquidNoise);
  }
  const odd = { vertexShader: 'void main(){}', fragmentShader: 'void main(){}', uniforms: {} };
  assert.equal(patchLiquidShader(odd, { a: 1 }, 'sea'), false);
  assert.deepEqual(odd, { vertexShader: 'void main(){}', fragmentShader: 'void main(){}', uniforms: {} });
});

test('lava falls slide downwards, their pools lie still, and all stops with reduced motion', () => {
  const root = new THREE.Group(), map = projection('hm15'), melt = new THREE.MeshLambertMaterial({ name: 'liquid-lava' }), fall = new THREE.MeshLambertMaterial({ name: 'glow-lava' }), hook = fall.onBeforeCompile;
  root.add(new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), melt), new THREE.Mesh(new THREE.PlaneGeometry(2, 3), fall)); root.updateMatrixWorld(true);
  const page = doc(), flow = createHuntLiquidFlow({ THREE, root, map, mapKey: 'hm15', fieldId: 'field_hm15_01', doc: page }), shader = compiled('lambert');
  assert.equal(flow.diagnostics().falls, 1); fall.onBeforeCompile(shader, null);
  for (const uv of ['vMapUv', 'vEmissiveMapUv']) assert.ok(shader.vertexShader.includes(`if ( ${uv}.x < 0.5 ) ${uv}.y += uFallSlide;`), 'the streaks slide, the pools do not');
  assert.ok(shader.vertexShader.indexOf('uFallSlide;', 30) > shader.vertexShader.indexOf('#include <uv_vertex>'));
  const at = (now) => { flow.update({ now }); return shader.uniforms.uFallSlide.value; };
  assert.ok(Math.abs(at(1000) - FALL_SPEED) < 1e-9); assert.ok(at(1500) > at(1000), 'a mark of the picture sinks: the falls are painted with their top at the higher end'); assert.ok(at(3_500_000) < 1);
  const still = createHuntLiquidFlow({ THREE, root, map, mapKey: 'hm15', fieldId: 'field_hm15_01', doc: doc({}, true) }), quiet = compiled('lambert'); fall.onBeforeCompile(quiet, null); still.update({ now: 5000 }); assert.equal(quiet.uniforms.uFallSlide.value, 0);
  still.dispose(); flow.dispose(); assert.equal(fall.onBeforeCompile, hook);
  const odd = { vertexShader: 'void main(){}', uniforms: {} }; assert.equal(patchFallShader(odd, {}), false); assert.equal(odd.vertexShader, 'void main(){}');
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

test('a sea with a depth picture gets its own shader, with the colour of the deepest water; every other sea and every other liquid stays as it was', () => {
  const map = projection('hm06'), depth = new THREE.Texture(), of = (style, picture, looks) => {
    const { root, liquid } = scene(map, `liquid-${style}`), shader = compiled();
    createHuntLiquidFlow({ THREE, root, map, mapKey: 'hm99', fieldId: 'field_hm06_01', doc: doc(), looks, depth: picture }); liquid.onBeforeCompile(shader, null);
    return { u: shader.uniforms, text: shader.fragmentShader.slice(shader.fragmentShader.indexOf('vec3 lqShine')), key: liquid.customProgramCacheKey() };
  };
  const looks = { sea: { deep: 0x1172c9, abyss: 0x0b4b9c } }, sea = of('sea', null, looks), deep = of('sea', depth, looks), clear = of('clear', depth, looks);
  assert.equal(deep.u.uLiquidDepth.value, depth); assert.equal(deep.u.uLiquidAbyss.value.getHex(), 0x0b4b9c); assert.ok(deep.text.includes('uLiquidDepth') && deep.text.includes('uLiquidAbyss'));
  assert.notEqual(deep.key, sea.key, 'two shaders must not share one program');
  for (const other of [sea, clear]) { assert.equal(other.u.uLiquidDepth, undefined); assert.ok(!other.text.includes('uLiquidDepth')); }
  assert.equal(of('sea', depth, { sea: { deep: 0x1172c9 } }).u.uLiquidAbyss.value.getHex(), 0x1172c9, 'without its own colour the deepest water is the deep water');
  assert.deepEqual(validateLiquidLooks(looks), looks);
  for (const bad of [{ clear: { abyss: 1 } }, { sea: { abyss: '#0b4b9c' } }]) assert.throws(() => validateLiquidLooks(bad), /HUNT_LIQUID_LOOK/, JSON.stringify(bad));
});

test('the map makes the flow on its loaded scene, drives it from its own frame and undoes it on exit', () => {
  const map = fs.readFileSync('src/championship/presentation/vs2/huntThree/createHuntThreeMap.mjs', 'utf8');
  assert.equal(map.split('liquidFlow=createHuntLiquidFlow({THREE,root:gltf.scene,map,').length, 3, 'authored and hm02-hm06 paths');
  assert.ok(map.includes('drainFlow.update({now});liquidFlow?.update({now});'));
  assert.ok(map.includes("cleanup('liquid flow',()=>liquidFlow?.dispose());"));
  assert.ok(map.includes('water:liquidFlow?.diagnostics()??null,'));
  assert.ok(map.includes(',looks:manifest.kit?.liquid,depth:kit?.depth});'), 'the colours come from the map\'s own file');
});
