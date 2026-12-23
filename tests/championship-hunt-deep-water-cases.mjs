// HUNT_DEEP_WATER_20261223. Owner: 「這個水可以做成是深水嗎？就是水屬性或者冰屬性的夥伴可以在裡面游泳的那種」.
// - The sea of the Seaside (hm06) is deep more than four tiles from the shore. Water and ice partners swim there.
// - In a hunt the other wilds keep to land and shallows, never get stuck at the edge, and walk out if they are in it.
// - The world map keeps its walking rules; only the drawing changes.
// - A map without a mask is exactly what it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as THREE from 'three';
import { HUNT_DEEP_WATER_MASKS } from '../src/championship/hunt/huntDeepWaterMasks.js';
import { huntDeepWaterForField, huntDeepWaterForMap, huntLandEnvironment, huntShoreGoal, huntSpeciesIdSwims, huntSpeciesSwims,
  HUNT_SWIM_BY_SECOND_ELEMENT, readDeepWaterRows } from '../src/championship/hunt/huntDeepWater.js';
import { resolveNativeHuntEnvironment } from '../src/championship/hunt/capture/nativeHuntSceneSources.js';
import { createNativeHuntFieldControls } from '../src/championship/hunt/capture/nativeHuntFieldControls.js';
import { prepareNativeHuntEntry } from '../src/championship/hunt/capture/nativeHuntEntryTransaction.js';
import { createNativeHuntPersistentState } from '../src/championship/hunt/capture/nativeHuntPersistentState.js';
import { resolveProductHuntPoolSources } from '../src/championship/hunt/capture/nativeHuntSources.js';
import { appendProductHuntHerds } from '../src/championship/hunt/capture/productHuntHerds.js';
import { huntStartGrounds, spreadHuntActors } from '../src/championship/hunt/capture/productHuntSpawnSpread.js';
import { huntEscapeFlow } from '../src/championship/hunt/capture/huntPathSteering.js';
import { listChampionshipGates } from '../src/championship/gate/gateCatalog.js';
import { createChannelRng } from '../src/championship/battle/battleRngChannel.js';
import { SPECIES_TAXONOMY } from '../src/championship/contracts/speciesTaxonomy.js';
import { relaySecondElement } from '../src/championship/modes/dataArena/dataArenaRelayKits.js';
import { createMapProjection } from '../src/championship/presentation/vs2/huntThree/projection.mjs';
import { createHuntGroundContact, huntDeepWaterTint, huntWaterlinePx, huntWaterTint } from '../src/championship/presentation/vs2/huntThree/groundContact.mjs';
import { createHuntActorLightUniforms, installHuntActorLight } from '../src/championship/presentation/vs2/huntThree/actorLight.mjs';
import { createBatchedActorLayer } from '../src/championship/presentation/vs2/huntThree/batchedActorLayer.mjs';
import { createDeepWaterLook, HUNT_DEEP_WATER_LOOK } from '../src/championship/presentation/vs2/huntThree/deepWaterLook.mjs';

const Q = 4096, FRAME = 1000 * 560190 / 33513982;
const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const expansion = JSON.parse(read('src/data/championship/catalogs/hunt-art-expansions-20261023.json'));
const DEEP = ['field_hm06_01', 'field_hm06_02'];
const LAND = 120, SEA = 12;   // species: an earth partner and a water partner of the Seaside
const px = a => [a.positionQ12[0] / Q, a.positionQ12[1] / Q];

function hunt(k, biomeId = 'Seaside', maps = expansion) {   // maps null: the original grids
  const rng = createChannelRng(0x77 + k * 104729);
  return appendProductHuntHerds(prepareNativeHuntEntry({ biomeId, ...(maps ? { expansion: maps } : {}), clock: { clockMinutes: (k % 2 ? 13 : 22) * 60, season: k % 4 },
    rngSnapshot: { version: 1, ...rng.snapshot() }, persistentState: createNativeHuntPersistentState(), resolvePool: resolveProductHuntPoolSources }));
}
function field(environment, records, rng) {
  return createNativeHuntFieldControls({ environment, records: structuredClone(records), wildIds: records.map((_, i) => `w${i}`), maxCardG: 1e6, rng,
    consumeItem: () => ({ ok: true, owned: 9 }), loadout: { getSelectedEquipment: () => [], listAvailableEquipment: () => [] } });
}
const at = (record, x, y) => ({ ...record, positionQ12: [x * Q, y * Q, 0] });

test('the mask covers only open sea, and only the two Seaside fields have one', () => {
  for (const id of Object.keys(expansion.environments)) {
    const env = resolveNativeHuntEnvironment(id, { expansion });
    if (!DEEP.includes(id)) { assert.equal(env.deepWater, undefined, `${id} has no deep water`); continue; }
    let deep = 0;
    for (let y = 0; y < env.height; y++) for (let x = 0; x < env.width; x++) if (env.deepWater.isDeepTile(x, y)) { deep++; assert.equal(env.readTerrain(x, y), 2, `${id} ${x},${y} is water`); }
    assert.equal(deep, 11815);
  }
  // The field as it was before the maps grew, or a grid of another size, has none.
  assert.equal(resolveNativeHuntEnvironment('field_hm06_01').deepWater, undefined);
  assert.equal(huntDeepWaterForField('field_hm06_01', 128, 128), null);
  assert.equal(huntDeepWaterForMap('hm05'), null); assert.equal(huntDeepWaterForMap(undefined), null); assert.equal(huntDeepWaterForMap('toString'), null);
  const mask = HUNT_DEEP_WATER_MASKS.hm06;
  assert.throws(() => readDeepWaterRows({ ...mask, tiles: 1 }), /TILES/);
  assert.throws(() => readDeepWaterRows({ width: 4, height: 1, tiles: 5, rows: ['0+5'] }), /RUN/);
});

test('water and ice partners swim, by their card or by their second element', () => {
  const second = [];
  for (const { speciesIndex, element } of SPECIES_TAXONOMY.entries) {
    const card = element === 'WATER' || element === 'ICE', other = ['WATER', 'ICE'].includes(relaySecondElement(speciesIndex, element));
    assert.equal(huntSpeciesSwims(speciesIndex), card || other, `species ${speciesIndex} ${element}`);
    if (!card && other) second.push(speciesIndex);
  }
  assert.deepEqual([...HUNT_SWIM_BY_SECOND_ELEMENT], second, 'the list is what the second elements say');
  assert.equal(huntSpeciesIdSwims('species-012'), true); assert.equal(huntSpeciesIdSwims('species-120'), false);
  assert.equal(huntSpeciesIdSwims(null), false, 'the tamer has no species'); assert.equal(huntSpeciesSwims(-1), false);
});

test('every map without deep water places its wilds draw for draw as before', () => {
  // One hunt a map on the original grids, which never change; the values are from the code before the deep water (bec0d0176).
  const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
  const before = [['Canyon', 'field_hm08_02', 'a68ab429ef542828'], ['Crag', 'field_hm14_01', 'f57e48f0235cb0c9'], ['Damp', 'field_hm05_01', 'd8912ac907eb576e'],
    ['Desert', 'field_hm16_01', '9f4f232da4500c63'], ['Factory', 'field_hm10_01', '6e85f0593e0111dc'], ['Forest', 'field_hm03_01', 'dc818f67501cce69'],
    ['Grass', 'field_hm01_01', '3acb050be9ca0ec0'], ['Ice', 'field_hm13_01', '6d918a5beb188d02'], ['Jungle', 'field_hm04_02', '6e7122d398645739'],
    ['Mine', 'field_hm09_01', '8d53729565d37a36'], ['Oasis', 'field_hm17_01', 'c6b3e7d41f964b28'], ['Ruins', 'field_hm18_02', '0c69b548b958911e'],
    ['Savanna', 'field_hm02_01', '0369cb7a6ac213aa'], ['Seaside', 'field_hm06_01', '2ecf4433b572c1c3'], ['Sewer', 'field_hm11_01', '2a529c75b8b8e5a3'],
    ['Volcano', 'field_hm15_01', '2312888aaf616cff']];
  assert.deepEqual(before.map(row => row[0]), listChampionshipGates().map(gate => gate.biomeId), 'every map of the game');
  before.forEach(([biomeId, fieldId, places], k) => {
    const entry = hunt(k, biomeId, null), env = entry.scene.environment;
    assert.equal(entry.scene.fieldId, fieldId); assert.equal(env.deepWater, undefined);
    assert.equal(digest(spreadHuntActors(entry.encounter.actors, env).map(a => a.positionQ12)), places, `${fieldId}: the same places as before`);
  });
  // The maps as they are now: the same code runs, because everybody has one and the same ground.
  for (const id of Object.keys(expansion.environments).filter(id => !DEEP.includes(id))) {
    const env = resolveNativeHuntEnvironment(id, { expansion }), { field, land } = huntStartGrounds(env);
    assert.equal(huntLandEnvironment(env), env, id); assert.ok(land === field, `${id}: one ground for everybody`);
  }
});

test('who must start on land starts on average no nearer to a way out than the whole field', () => {
  for (const id of DEEP) {
    const env = resolveNativeHuntEnvironment(id, { expansion }), flow = huntEscapeFlow(env), way = ([x, y]) => flow.distanceAt(x, y);
    const mean = pool => pool.reduce((sum, cell) => sum + way(cell), 0) / pool.length, { field, land } = huntStartGrounds(env);
    assert.ok([...field.pool, ...land.pool].every(cell => way(cell) !== null), 'a way out from every place');
    assert.ok(mean(land.pool) >= mean(field.pool), `${id}: land ${mean(land.pool).toFixed(0)} px, field ${mean(field.pool).toFixed(0)} px`);
    assert.ok(land.pool.length > 2000 && land.pool.every(([x, y]) => !env.deepWater.isDeepTile(x, y)), `${id}: ${land.pool.length} places, none in the deep`);
    assert.ok(mean(land.pool) < mean(field.pool) + 1, 'and no more places are left out than that takes');
    const swimmers = huntStartGrounds(env, { onlySwimmers: true });
    assert.ok(swimmers.land === swimmers.field, 'a herd of swimmers uses the whole field');
  }
});

test('nobody who cannot swim starts in the deep, and swimmers may', () => {
  let swimmers = 0, afloat = 0, others = 0;
  for (let k = 0; k < 24; k++) {
    const entry = hunt(k), env = entry.scene.environment, placed = spreadHuntActors(entry.encounter.actors, env);
    assert.ok(env.deepWater);
    for (const a of placed) {
      const deep = env.deepWater.isDeepQ12(a.positionQ12);
      if (huntSpeciesSwims(a.speciesIndex)) { swimmers++; afloat += deep ? 1 : 0; } else { others++; assert.equal(deep, false, `hunt ${k}: species ${a.speciesIndex} starts on land or in the shallows`); }
      assert.equal(env.isBlocked(Math.floor(a.positionQ12[0] / 32768), Math.floor(a.positionQ12[1] / 32768)), false);
    }
  }
  assert.ok(others > 60 && afloat / swimmers > 0.15 && afloat / swimmers < 0.85, `${afloat} of ${swimmers} swimmers start in the deep, ${others} others do not`);
});

test('over whole hunts the others stay out of the deep and keep moving; swimmers use it, strolling and fleeing', () => {
  let swamIn = 0, fled = 0;
  for (const k of [0, 1, 2]) {
    const entry = hunt(k), env = entry.scene.environment, records = spreadHuntActors(entry.encounter.actors, env), c = field(env, records, entry.rng), deep = env.deepWater;
    const still = new Map(), dry = new Set(c.actors.filter(a => !deep.isDeepQ12(a.positionQ12)));
    for (let t = 0; t < 45 * 60; t++) {
      // After half the time everybody is roped, and nobody holds the rope.
      if (t === 20 * 60) for (const a of c.actors) a.events.push({ code: 0x23 });
      const before = c.actors.map(a => a.positionQ12);
      c.tick(FRAME);
      c.actors.forEach((a, i) => {
        if (!a.actorActive) return;
        const inDeep = deep.isDeepQ12(a.positionQ12);
        if (huntSpeciesSwims(a.speciesIndex)) { if (inDeep && dry.has(a)) { swamIn++; dry.delete(a); } if (inDeep && a.bound) fled++; return; }
        assert.equal(inDeep, false, `hunt ${k} tick ${t}: species ${a.speciesIndex} went into the deep`);
        const walks = [2, 3, 8].includes(a.aiState) && !a.followTarget && a.positionQ12[0] === before[i][0] && a.positionQ12[1] === before[i][1];
        still.set(a, walks ? (still.get(a) ?? 0) + 1 : 0);
        assert.ok(still.get(a) < 90, `hunt ${k} tick ${t}: species ${a.speciesIndex} is stuck at ${px(a)}`);
      });
    }
  }
  assert.ok(swamIn > 0 && fled > 0, `${swamIn} swam in from the shallows, ${fled} ticks of fleeing afloat`);
});

test('one that cannot swim walks out of the deep, free or bound, and stays out', () => {
  const entry = hunt(1), env = entry.scene.environment, record = entry.encounter.actors.find(a => !huntSpeciesSwims(a.speciesIndex));
  assert.ok(record, 'this hunt has one');
  for (const [tx, ty] of [[60, 60], [150, 140], [20, 175], [110, 100]]) for (const bound of [false, true]) {
    assert.ok(env.deepWater.isDeepTile(tx, ty));
    const c = field(env, [at(record, tx * 8 + 4, ty * 8 + 4)], createChannelRng(tx * 7 + ty)), a = c.actors[0];
    const goal = huntShoreGoal(env, a.positionQ12), way = Math.hypot(goal[0] - a.positionQ12[0], goal[1] - a.positionQ12[1]) / Q;
    let out = null;
    for (let t = 0; t < 60 * 60 && out === null; t++) {
      if (bound && t % 150 === 5) a.events.push({ code: 0x23 });
      c.tick(FRAME);
      if (!env.deepWater.isDeepQ12(a.positionQ12)) out = t;
    }
    assert.notEqual(out, null, `${bound ? 'bound' : 'free'} from ${tx},${ty} (${Math.round(way)} px to go)`);
    for (let t = 0; t < 600; t++) { c.tick(FRAME); if (a.actorActive) assert.equal(env.deepWater.isDeepQ12(a.positionQ12), false, 'it stays out'); }
  }
});

test('the land view closes the deep and its ways out; the pull of a rope is not stopped by it', () => {
  for (const id of DEEP) {
    const env = resolveNativeHuntEnvironment(id, { expansion }), land = huntLandEnvironment(env), deep = env.deepWater;
    assert.equal(huntLandEnvironment(env), land, 'built once');
    for (let y = 0; y < env.height; y += 3) for (let x = 0; x < env.width; x += 3) {
      assert.equal(land.readTerrain(x, y), deep.isDeepTile(x, y) ? 1 : env.readTerrain(x, y));
      const cell = land.readDirectionCell(x, y);
      if (deep.isDeepTile(x, y)) assert.ok(!cell.escapeAnchor && !cell.escapeBoundary); else assert.equal(cell, env.readDirectionCell(x, y));
    }
    // From the shore's side there is a way off the map that stays dry.
    const flow = huntEscapeFlow(land);
    let ground = 0, reach = 0;
    for (let y = 0; y < env.height; y++) for (let x = 0; x < env.width; x++) if (!land.isBlocked(x, y)) { ground++; if (flow.distanceAt(x, y) !== null) reach++; }
    assert.ok(reach / ground > 0.95, `${id}: ${reach} of ${ground} tiles have a dry way out`);
  }
  const controls = read('src/championship/hunt/capture/nativeHuntFieldControls.js'), wild = read('src/championship/hunt/capture/nativeWildActor.js');
  assert.match(wild, /mode===2\?host\.environment:groundOf\(a,host\)/);
  assert.match(controls, /environment\.readTerrain\(Math\.floor\(x\/8\)/, 'rope wear reads the field itself: deep water is no obstacle to a rope');
});

test('the world map walks as before: its terrain and its server never read the deep', () => {
  for (const file of ['src/championship/worldMap/worldZoneTerrain.js', 'src/championship/hunt/huntRuntime.js']) assert.doesNotMatch(read(file), /[dD]eepWater/, file);
  const server = new URL('../server/world-trip/', import.meta.url);
  if (fs.existsSync(server)) for (const entry of fs.readdirSync(server, { recursive: true })) if (/\.m?js$/.test(entry) && !/node_modules/.test(entry)) assert.doesNotMatch(fs.readFileSync(new URL(String(entry).replaceAll('\\', '/'), server), 'utf8'), /[dD]eepWater/, String(entry));
});

test('a swimmer sinks to its chest, others wade, and the change is smooth across the edge', () => {
  const deep = huntDeepWaterForMap('hm06'), L = HUNT_DEEP_WATER_LOOK;
  assert.equal(createDeepWaterLook(huntDeepWaterForMap('hm05')), null);
  // Along row 60 the deep begins at tile 30: walk from the shallows into it.
  assert.ok(!deep.isDeepTile(29, 60) && deep.isDeepTile(30, 60));
  const look = createDeepWaterLook(deep), y = 60 * 16 + 8, height = 50, line = huntWaterlinePx(height);
  assert.equal(look.step('dry', 'species-012', 10 * 16, y, height, 0), null);
  const walk = (id, speciesId) => {
    let last = null, jump = 0, entered = 0, state = null, wake = 0;
    for (let i = 0; i <= 240; i++) {
      state = look.step(id, speciesId, 27 * 16 + i * 0.7, y, height, 1000 + i * 1000 / 60);
      const under = state ? state.sink + state.line : line;
      if (last !== null) jump = Math.max(jump, Math.abs(under - last));
      last = under; if (state?.entered) { entered++; state.entered = false; } wake = Math.max(wake, state?.wake ?? 0);
    }
    return { state, jump, entered, under: last, wake };
  };
  const swimmer = walk('a', 'species-012'), wader = walk('b', 'species-120'), tamer = walk('c', null);
  assert.ok(swimmer.state.share > 0.99 && Math.abs(swimmer.under - (height * L.chestShare + L.swimLinePx)) <= L.bobPx + 0.2, `${swimmer.under} px of ${height} under water`);
  assert.ok(swimmer.jump < 1.2, `no jump at the edge (${swimmer.jump} px a frame)`); assert.equal(swimmer.entered, 1, 'one splash'); assert.ok(swimmer.wake > 0.5);
  assert.ok(wader.under > line + 3 && wader.under < swimmer.under - 5, `the other stands ${wader.under} px deep, ${line} in the shallows`);
  // The tamer is small: still a little deeper than in the shallows, never as deep as a swimmer.
  look.step('t', null, 60 * 16, y, 28, 0); const small = look.step('t', null, 60 * 16, y, 28, 16);
  assert.ok((small.sink + small.line) / 28 < 0.4 && small.sink > 2, `${small.sink + small.line} of 28 px under water`); look.remove('t');
  assert.equal(wader.wake, 0); assert.equal(tamer.state.swims, false);
  assert.ok(swimmer.state.dry < 0.1, 'hardly a shadow on the deep'); assert.ok(swimmer.state.glow > 0.25 && swimmer.state.glow < 0.4, 'a tier glow stays readable');
  // First seen afloat: there at once, and no splash.
  const born = look.step('d', 'species-012', 60 * 16, y, height, 5000);
  assert.ok(born.share > 0.99 && !born.entered);
  assert.equal(look.step('d', 'species-012', 60 * 16, y, height, 5016), born, 'one state object, rewritten');
  look.remove('d'); assert.equal(look.diagnostics().kept, 3);
});

test('reduced motion: a swimmer lies still in the water', () => {
  const sinks = motion => {
    const before = globalThis.document; globalThis.document = { documentElement: { dataset: { motion } } };
    try { const look = createDeepWaterLook(huntDeepWaterForMap('hm06')), seen = new Set(); for (let i = 0; i < 200; i++) seen.add(look.step('a', 'species-012', 960, 968, 50, i * 16).sink.toFixed(3)); return seen.size; } finally { globalThis.document = before; }
  };
  assert.equal(sinks('reduced'), 1); assert.ok(sinks('off') > 50);
});

const canvas = run => {
  const before = globalThis.document, ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  try { return run(); } finally { globalThis.document = before; }
};
const projection = createMapProjection(JSON.parse(read('assets/production/hunt/hm16-three-v9-20261223/manifest.json')).projection);
const quad = [[-14, -50], [-14, 0], [14, 0], [14, -50]];

test('the ripples stay with a swimmer tossed on a rope, its wake lies behind it, and all of it is freed', () => canvas(() => {
  const scene = new THREE.Scene(), gc = createHuntGroundContact({ THREE, scene, map: projection, mapKey: 'hm06' });
  const actor = { material: new THREE.MeshBasicMaterial({ map: new THREE.Texture() }) }; actor.material.userData.hmWater = { value: 0 };
  const base = { kind: 'water', actor, quad, groundHeight: 0, visible: true, now: 100 };
  gc.update('w', { ...base, wild: { worldX: 960, worldY: 960, worldZ: 0 } });
  assert.equal(actor.material.userData.hmWater.value, huntWaterlinePx(50), 'the shallows are what they were');
  assert.deepEqual([gc.diagnostics().ripples, gc.diagnostics().wakes], [2, 0]);
  const deep = { share: 1, line: 1.5, wake: 1, ux: 1, uy: 0, speed: 60 };
  gc.update('w', { ...base, deep, wild: { worldX: 960, worldY: 960, worldZ: 9 } });
  assert.equal(actor.material.userData.hmWater.value, 1.5); assert.deepEqual([gc.diagnostics().ripples, gc.diagnostics().wakes], [2, 1]);
  const wake = scene.children.find(m => m.renderOrder === -0.85), p = wake.geometry.getAttribute('position');
  const xs = [0, 1, 2, 3].map(i => projection.screen([p.getX(i), p.getY(i), p.getZ(i)])[0] - projection.screen(projection.ground(960, 960, 0))[0]);
  assert.ok(xs[0] > 0 && xs[1] < -20 && xs[2] < -20, `swimming east the wake lies to the west (${xs.map(Math.round)})`);
  gc.update('w', { ...base, deep: null, kind: null, wild: { worldX: 960, worldY: 960, worldZ: 0 } });
  assert.equal(actor.material.userData.hmWater.value, 0); assert.equal(gc.diagnostics().wakes, 0);
  gc.dispose(); assert.equal(scene.children.length, 0);
}));

test('a body under water is darker the deeper it is, each partner by itself', () => canvas(() => {
  const dark = c => (c >> 16 & 255) * 0.3 + (c >> 8 & 255) * 0.59 + (c & 255) * 0.11;
  const sea = { light: 0x1674c8, deep: 0x1172c9, shallow: 0x3fc8d8, abyss: 0x0b4b9c }, { abyss, ...older } = sea;   // the sea of hm06, look.json
  assert.equal(huntDeepWaterTint('hm06', { sea }), 0x0e5fb3, 'half way between deep and abyss');
  assert.ok(dark(huntDeepWaterTint('hm06', { sea })) < dark(sea.deep) && dark(sea.deep) < dark(huntWaterTint('hm06', { sea })));
  assert.equal(huntDeepWaterTint('hm06', { sea: older }), sea.deep, 'a sea without an abyss');
  assert.ok(dark(huntDeepWaterTint('hm06')) < dark(huntWaterTint('hm06')), 'the older map');
  const scene = new THREE.Scene(), liquid = { sea }, gc = createHuntGroundContact({ THREE, scene, map: projection, mapKey: 'hm06', liquid });
  const uniforms = createHuntActorLightUniforms(THREE, { color: [1, 1, 1], ground: [1, 1, 1], groundStrength: 0, bounceHeight: 0.3, rim: [1, 1, 1], rimStrength: 0 }, { waterTint: huntWaterTint('hm06', liquid) });
  const partner = own => { const material = new THREE.MeshBasicMaterial({ map: new THREE.Texture() }); if (own) material.userData.hmWaterTint = { value: uniforms.hmActorWaterTint.value.clone() }; installHuntActorLight(material, uniforms); const lib = THREE.ShaderLib.basic, shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader }; material.onBeforeCompile(shader); return { material, shader }; };
  const [a, b, plain] = [partner(true), partner(true), partner(false)], base = { kind: 'water', quad, groundHeight: 0, visible: true, now: 100, wild: { worldX: 960, worldY: 960, worldZ: 0 } };
  gc.update('a', { ...base, actor: a, deep: { share: 1, line: 1.5, wake: 0, ux: 1, uy: 0, speed: 0 } }); gc.update('b', { ...base, actor: b });
  const near = (v, hex) => { const c = new THREE.Color(hex); return Math.hypot(v.x - c.r, v.y - c.g, v.z - c.b) < 1e-6; };
  assert.ok(near(a.shader.uniforms.hmActorWaterTint.value, 0x0e5fb3), 'in the deep'); assert.ok(near(b.shader.uniforms.hmActorWaterTint.value, huntWaterTint('hm06', liquid)), 'in the shallows');
  assert.ok(plain.shader.uniforms.hmActorWaterTint === uniforms.hmActorWaterTint, 'a map without deep water: the one colour of the map, as before');
  assert.equal(a.shader.fragmentShader, plain.shader.fragmentShader); assert.equal(a.material.customProgramCacheKey(), plain.material.customProgramCacheKey());
  gc.dispose();
}));

test('the shared body layer has a waterline only where a map has deep water', () => canvas(() => {
  const scene = new THREE.Scene(), atlas = { resource: { width: 64, height: 64 }, width: 64, height: 64 }, texture = { source: atlas, frame: { x: 0, y: 0, width: 32, height: 50 }, rotate: 0 };
  const body = () => scene.children.find(m => m.geometry.getAttribute('wmFoot'));
  const plain = createBatchedActorLayer({ THREE, scene, map: projection });
  plain.begin(); plain.add({ texture, quad, worldX: 100, worldY: 100, waterline: 5, ripple: { radiusX: 5, radiusY: 4, alpha: 1 } }); plain.end();
  assert.equal(body().geometry.getAttribute('wmLine'), undefined); assert.equal(body().material.customProgramCacheKey(), 'world-actor-layer-v1'); assert.equal(scene.children.length, 2);
  plain.dispose(); assert.equal(scene.children.length, 0);
  const wet = createBatchedActorLayer({ THREE, scene, map: projection, water: { tint: 0x3d8fb8, deepTint: 0x0e5fb3, kc: 19.7 } });
  wet.begin(); wet.add({ texture, quad, worldX: 100, worldY: 100, waterline: 5, deep: 1, ripple: { radiusX: 5, radiusY: 4, alpha: 1 } }); wet.add({ texture, quad, worldX: 100, worldY: 100 }); wet.end();
  const line = body().geometry.getAttribute('wmLine');
  assert.deepEqual([line.getX(0), line.getX(3), line.getX(4)], [5, 5, 0]); assert.deepEqual([line.getY(0), line.getY(4)], [1, 0]); assert.equal(wet.diagnostics().ripples, 1);
  // The ring stands round the body on its waterline, 5 px over the ground point.
  const ring = scene.children.map(m => m.geometry.getAttribute('position')).find(p => { const at = [0, 2].map(i => projection.screen([p.getX(i), p.getY(i), p.getZ(i)])); return Math.abs(at[1][0] - at[0][0] - 10) < 0.1 && Math.abs(at[1][1] - at[0][1] - 8) < 0.1; });
  const spot = projection.screen(projection.ground(100, 100, 0)), corners = [0, 2].map(i => projection.screen([ring.getX(i), ring.getY(i), ring.getZ(i)]));
  assert.ok(Math.abs((corners[0][0] + corners[1][0]) / 2 - spot[0]) < 0.2 && Math.abs((corners[0][1] + corners[1][1]) / 2 - spot[1] + 5) < 0.2, `ring at ${corners}`);
  const lib = THREE.ShaderLib.basic, shader = { uniforms: {}, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
  body().material.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /wmAbove = \(wmWorld\.y - wmFoot\) \* wmKC;/); assert.match(shader.fragmentShader, /if \(wmWaterline\.x > 0\.0\) \{/);
  assert.ok(shader.uniforms.wmWaterTint && shader.uniforms.wmDeepTint && shader.uniforms.wmKC);
  // A sunk body: every corner moves down by the same amount, its ground point stays where the water is.
  const y = sink => { wet.begin(); wet.add({ texture, quad, worldX: 100, worldY: 100, sink }); wet.end(); const p = body().geometry.getAttribute('position'); return [0, 1, 2, 3].map(i => projection.screen([p.getX(i), p.getY(i), p.getZ(i)])[1]); };
  const up = y(0), down = y(20);
  for (let i = 0; i < 4; i++) assert.ok(Math.abs(Math.abs(down[i] - up[i]) - 20) < 0.5, `corner ${i} moved ${down[i] - up[i]}`);
  wet.dispose(); assert.equal(scene.children.length, 0);
}));
