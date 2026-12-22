// CAGE_PROPS_20261223, batch 3c: the two infirmaries, the hospital and the hot spring (Owner: 「這個水有辦法流動嗎」).
// Partners lie on beds and cushions, stand in healing light, are weighed and scanned, and bathe in water that flows.
// The infirmary and hot spring rules (TP, HP) live elsewhere and are not touched: a use changes no number.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../node_modules/three/build/three.module.js';
import {composeProductRanchGround} from '../src/championship/raising/nativeRaisingRanchRing.js';
import {PRODUCT_RANCH_COLUMNS, PRODUCT_WAITING_ROOM_SLOT, PRODUCT_RANCH_GRID, productFitPlacement} from '../src/championship/cage/productRanchGrid.js';
import {WAITING_ROOM_MODULE} from '../src/championship/cage/nativeRanchLayout.js';
import {listCageDefinitions} from '../src/championship/cage/cageCatalog.js';
import {createNativeRaisingActor, initializeNativeRaisingActor, stepNativeRaisingActor, projectNativeRaisingActor} from '../src/championship/raising/nativeRaisingActor.js';
import {nativeIndividualProfile, normalizeNativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {createClockChannelRng} from '../src/championship/battle/battleRngChannel.js';
import {separateNativeRaisingGroundActors} from '../src/championship/raising/nativeGroundSpacing.js';
import {RANCH_CAGE_PROPS, RANCH_CAGE_PROP_ROUTINE, ranchCagePropUseOf, startRanchCagePropUse} from '../src/championship/raising/ranchCagePropUse.js';
import {isCosmeticPropsMesh} from '../src/championship/presentation/ranchPhysicalSupport.js';
import {cagePropSpots, createRanchCageProps} from '../src/championship/presentation/ranchCageProps.js';
import {isRanchCageMotion, RANCH_CAGE_MOTIONS, ranchTip} from '../src/championship/presentation/ranchCageAmbient.js';
import {createRanchCagePool, inRanchCagePool, ranchLightNet, readRanchCagePool} from '../src/championship/presentation/ranchCagePool.js';

const Q = 4096, R = new URL('../', import.meta.url);
const CAGES = [[15, 'cage:small-care', 'field_cm16_01'], [28, 'cage:care', 'field_cm31_01'], [16, 'cage:hospital', 'field_cm17_01'], [18, 'cage:spring', 'field_cm19_01']];
const waiting = {moduleId: WAITING_ROOM_MODULE, slotIndex: PRODUCT_WAITING_ROOM_SLOT, instanceId: 'cage:waiting'};
const model = id => { const b = fs.readFileSync(new URL(`assets/production/cage/three-20261021/${id}.glb`, R)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };
const extras = (g, key) => g.nodes.find(n => n.extras?.[key])?.extras[key];

function place(definition, instanceId) {
  const moduleId = listCageDefinitions()[definition].moduleId;
  for (let slot = 0; slot < PRODUCT_RANCH_COLUMNS * 24; slot++) {
    const fit = productFitPlacement([waiting], moduleId, slot);
    if (fit?.ok) return {moduleId, slotIndex: fit.slotIndex, instanceId};
  }
  throw Error(`no room for ${instanceId}`);
}
const grounds = new Map(CAGES.map(([definition, id]) => [definition, composeProductRanchGround({layoutVersion: PRODUCT_RANCH_GRID,
  unlockedSlots: Array.from({length: PRODUCT_RANCH_COLUMNS * 24}, (_, i) => i), placements: [waiting, place(definition, id)]})]));
const request = (actor, id) => { actor.sequenceId = id; };
const wall = (ground, at) => ground.readTerrain(Math.floor(at[0] / 8), Math.floor(at[1] / 8)) === 1;
function openTiles(definition) {
  const ground = grounds.get(definition), cage = CAGES.find(c => c[0] === definition)[1], origin = ground.origin(cage), spots = [];
  for (let y = 0; y < 34; y++) for (let x = 0; x < 45; x++) {
    const at = [origin[0] + x * 8 + 4, origin[1] + y * 8 + 4];
    if (!wall(ground, at) && ground.cageAt(...at)?.instanceId === cage) spots.push(at);
  }
  return {ground, cage, origin, spots};
}
function ranch(definition, count) {
  const {ground, cage, origin, spots} = openTiles(definition), rng = createClockChannelRng({hour: 11, minute: 37, second: 0});
  const partners = Array.from({length: count}, (_, slot) => {
    let profile = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(120), rng})));
    Object.assign(profile.fields, {'014': definition, '008': 20, '00c': 0, '01c': 0, '18c': 100});
    profile = normalizeNativeIndividualProfile(profile);
    const actor = createNativeRaisingActor(profile, slot); actor.cageInstanceId = cage;
    const at = spots[Math.floor((slot + .5) / count * spots.length)];
    initializeNativeRaisingActor(actor, profile, [at[0] * Q, at[1] * Q, 0], definition, rng);
    return {actor, profile};
  });
  const actors = partners.map(p => p.actor);
  return {partners, actors, origin, ground, step() {
    for (const p of partners) {
      const result = stepNativeRaisingActor(p.actor, p.profile, {ageDelta: 0, rng, feeding: {ground, foods: [], signals: new Map(), actors, ranchAvoidance: true}});
      if (result.changed) p.profile = result.profile;
    }
    separateNativeRaisingGroundActors(actors, ground);
  }};
}

const fields = JSON.parse(fs.readFileSync(new URL('src/data/championship/catalogs/ranch-three-ground.r1.json', R), 'utf8')).fields;
const tiles = (definition, ok) => fields.find(f => f.definitionIndex === definition).runs.reduce((n, [run, owner, type]) => n + (owner && ok(type) ? run : 0), 0);

test('every care cage gives at least the room it gave, the pool is still water, and every station can be reached', () => {
  const BEFORE = {15: 30, 28: 80, 16: 145, 18: 205};
  for (const [definition, , id] of CAGES) {
    const now = tiles(definition, type => type !== 1);
    assert.ok(now >= BEFORE[definition], `${id}: ${BEFORE[definition]} tiles before, ${now} now`);
    const {ground, cage, origin, spots} = openTiles(definition);
    for (const prop of RANCH_CAGE_PROPS[definition]) for (const s of prop.stations) {
      const at = [origin[0] + s.x, origin[1] + s.y];
      assert.equal(wall(ground, at), false, `${prop.id} stands on a wall`);
      assert.equal(ground.cageAt(...at)?.instanceId, cage, prop.id);
      assert.equal(ground.readTerrain(Math.floor(at[0] / 8), Math.floor(at[1] / 8)) === 2, prop.kind === 'BATHE', `${prop.id}: only a bath is in the water`);
      const open = spots.filter(spot => ground.navigation.reachable(spot, at)).length;
      assert.ok(open > spots.length * .9, `${prop.id} is reached from ${open} of ${spots.length} tiles`);
    }
  }
  assert.ok(tiles(18, type => type === 2) >= 114, 'as many tiles of water as before');
});

test('every use works: the partner stays on open floor, tells what it does, leaves again, and no number changes', () => {
  for (const [definition] of CAGES) for (const prop of RANCH_CAGE_PROPS[definition]) {
    const world = ranch(definition, 1), [{actor}] = world.partners, routine = RANCH_CAGE_PROP_ROUTINE[prop.kind], before = structuredClone(world.partners[0].profile.fields);
    assert.equal(routine.effort ?? false, false, `${prop.id}: care tires nobody`);
    assert.ok(startRanchCagePropUse(actor, prop, {ground: world.ground, actors: world.actors, request}), prop.id);
    let hits = 0, used = 0, left = 0, at = null;
    for (let frame = 0; frame < 60 * 40 && !left; frame++) {
      world.step();
      const use = projectNativeRaisingActor(actor).propUse ?? null, here = [actor.positionQ12[0] / Q, actor.positionQ12[1] / Q];
      assert.equal(wall(world.ground, here), false, `${prop.id}: the partner itself stands in the furniture`);
      if (use?.phase === 'USE') { used++; hits = Math.max(hits, use.hits); at = use.at; } else if (used) left = frame;
    }
    assert.ok(used > 120 && left, `${prop.id} was used for ${used} frames and left`);
    assert.equal(at ?? null, prop.at ?? null, `${prop.id} opens its curtain`);
    assert.equal(hits, routine.repeats ?? (routine.every ? Math.floor(routine.maxFrames / routine.every) : routine.tell ? 1 : 0), `${prop.id} tells ${hits} times`);
    for (const key of ['0bc', '0c0', '0c4', '018', '178']) assert.equal(world.partners[0].profile.fields[key], before[key], `${prop.id} changes no stat ${key}`);
  }
});

test('left alone, partners find everything in their cage, one at a time', () => {
  for (const [definition] of CAGES) {
    const world = ranch(definition, 3), seen = new Set();
    for (let frame = 0; frame < 60 * 900 && seen.size < RANCH_CAGE_PROPS[definition].length; frame++) {
      world.step();
      const taken = world.actors.map(a => ranchCagePropUseOf(a)?.prop).filter(Boolean);
      assert.equal(new Set(taken).size, taken.length, `two at one thing: ${taken}`);
      for (const prop of taken) seen.add(prop);
    }
    assert.deepEqual([...seen].sort(), RANCH_CAGE_PROPS[definition].map(p => p.id).sort());
  }
});

test('the models bring everything a partner uses, and nothing the game cannot move', () => {
  const OWN = new Set(['curtain', 'glow']);
  for (const [definition, , id] of CAGES) {
    const g = model(id), spots = cagePropSpots(extras(g, 'cageSpots')) ?? new Map(), parts = new Map(g.nodes.filter(n => n.extras?.propId).map(n => [n.extras.propId, n.extras]));
    assert.equal(isCosmeticPropsMesh({name: g.nodes[0].name}), false);
    for (const node of g.nodes.slice(1)) { assert.ok(isCosmeticPropsMesh({name: node.name}), node.name); if (node.extras?.cageProp) assert.ok(OWN.has(node.extras.cageProp) || isRanchCageMotion(node.extras.cageProp), node.name); }
    for (const prop of RANCH_CAGE_PROPS[definition]) {
      assert.ok(parts.has(prop.id) || spots.has(prop.id), `${prop.id} is not in the model`);
      for (const part of [prop.at, ...prop.also ?? []].filter(Boolean)) assert.ok(parts.has(part), `${prop.id}: ${part} is not in the model`);
      if (prop.kind === 'WEIGH') assert.equal(parts.get(prop.id).use, true, 'the scale answers whoever stands on it');
    }
    for (const {near} of parts.values()) if (near) assert.ok(parts.has(near), `${id}: nothing called ${near}`);
  }
});

test('the pool: its bathers are in it, its shore is not, and its numbers make one mesh', () => {
  const g = model('field_cm19_01'), pool = readRanchCagePool(g.nodes.find(n => n.extras?.pool).extras), baths = cagePropSpots(extras(g, 'cageSpots'));
  for (const id of ['bath-1', 'bath-2', 'bath-3']) { const [x, , z] = extras(g, 'cageSpots')[id]; assert.ok(baths.has(id) && inRanchCagePool(pool, x, z), id); }
  for (const [x, z] of pool.inner) assert.ok(inRanchCagePool(pool, x, z), 'the open water lies inside the shore');
  const xs = pool.outer.map(p => p[0]); assert.equal(inRanchCagePool(pool, Math.max(...xs) + .1, pool.outer[0][1]), false);
  for (const simple of [true, false]) {
    const water = createRanchCagePool(pool, {simple}), {position, aKind} = water.mesh.geometry.attributes;
    assert.ok([...position.array].every(Number.isFinite)); assert.deepEqual([...new Set(aKind.array)].sort(), [0, 1, 2], 'water, rings and the fall');
    assert.ok(Math.max(...water.mesh.geometry.index.array) < position.count); assert.equal(water.owned.length, 3);
    water.set(3, .6); assert.equal(water.mesh.material.uniforms.uTime.value, 3); water.owned.forEach(o => o.dispose());
  }
  assert.equal(readRanchCagePool({pool: [1, 2, 3], pool_in: [1, 2, 3]}), null); assert.equal(readRanchCagePool({}), null);
});

test('the net of light has no seam: the step over its edge is no bigger than the steps inside it', () => {
  const size = 64, net = ranchLightNet(size), step = (x, y, a, b) => Math.abs(net[(y % size) * size + x % size] - net[(b % size) * size + a % size]);
  let inside = 0, edge = 0;
  for (let i = 0; i < size; i++) { edge = Math.max(edge, step(size - 1, i, size, i), step(i, size - 1, i, size)); for (let j = 0; j < size - 1; j++) inside = Math.max(inside, step(j, i, j + 1, i), step(i, j, i, j + 1)); }
  assert.ok(edge <= inside, `${edge} over the edge, ${inside} inside`); assert.ok(net.some(v => v > 200) && net.some(v => v < 20));
});

test('the bamboo tips once and comes to rest, and every new motion stays small and finite', () => {
  assert.equal(ranchTip(-1), 0); assert.equal(ranchTip(.25), 1); assert.equal(ranchTip(1), 0);
  for (const kind of ['bed', 'pad', 'scan', 'lamp', 'lamplight', 'lantern', 'noren', 'parasol', 'tipper', 'needle']) for (const load of [0, 1]) for (let t = 0; t < 12; t += .1) {
    const out = {x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0, angle: 0, scale: 1, show: true};
    RANCH_CAGE_MOTIONS[kind]({order: 1, axis: 'y', load, weigh: true}, t, out, 0, 0);
    for (const v of Object.values(out)) assert.ok(typeof v === 'boolean' || Number.isFinite(v), `${kind} ${JSON.stringify(out)}`);
    assert.ok(Math.hypot(out.x, out.y, out.z) <= 1.01 && Math.abs(out.angle) < 1.8 && Math.abs(out.scale - 1) < .25, `${kind} goes too far: ${JSON.stringify(out)}`);
  }
});

test('a cage with a pool: water is drawn, a point knows whether it is wet, reduced motion stops it, and it leaves with its cage', () => {
  const toward = new THREE.Vector3(1, Math.SQRT2 * Math.tan(40 * Math.PI / 180), 1).normalize(), right = new THREE.Vector3(1, 0, -1).normalize(), up = toward.clone().cross(right);
  const scene = new THREE.Scene(), props = createRanchCageProps(scene, {right, up, toward, simple: false}), object = new THREE.Group(), data = model('field_cm19_01').nodes.find(n => n.extras?.pool).extras;
  const part = (cageProp, propId, more = {}) => { const n = new THREE.Mesh(new THREE.BoxGeometry(.4, .4, .4), new THREE.MeshStandardMaterial()); n.userData = {cageProp, propId, ...more}; n.position.set(1, .2, 1); object.add(n); };
  part('fall', 'waterfall', data); part('bed', 'cushion-1'); part('tipper', 'tipper');
  object.position.set(10, 0, -4); scene.add(object); object.updateWorldMatrix(true, true); props.attach(object, {instanceId: 'cage:spring'});
  const [x, , z] = extras(model('field_cm19_01'), 'cageSpots')['bath-1'], water = () => { let found = null; object.traverse(o => { if (o.name === 'cage-pool-water') found = o; }); return found; };
  assert.equal(props.poolAt({x: x + 10, z: z - 4}), true); assert.equal(props.poolAt({x: x - 90, z}), false);
  const time = () => { water().onBeforeRender(); return water().material.uniforms.uTime.value; };
  for (let i = 0; i < 30; i++) props.update({uses: [], seconds: 1 / 60}); const ran = time(); assert.ok(ran > .3, `the water ran ${ran} s`);
  for (let i = 0; i < 30; i++) props.update({uses: [], seconds: 1 / 60, still: true}); assert.ok(Math.abs(time() - ran) < 1e-6, 'still water with reduced motion');
  props.dispose(); assert.equal(water(), null); assert.equal(props.poolAt({x: x + 10, z: z - 4}), false);
});

test('on the top row of the ranch nobody hops off the map', () => {
  // The hot spring lies there; a hop just above the first row once read the row below it and left the floor for good.
  const world = ranch(18, 8); assert.ok(world.origin[1] < 0);
  for (let frame = 0; frame < 20000; frame++) {
    world.step();
    for (const a of world.actors) assert.equal(wall(world.ground, [a.positionQ12[0] / Q, a.positionQ12[1] / Q]), false, `frame ${frame}: a partner stands on closed ground`);
  }
});

test('two parts that answer one after the other do not disturb each other, and lamp and parasol answer a tap', () => {
  const toward = new THREE.Vector3(1, Math.SQRT2 * Math.tan(40 * Math.PI / 180), 1).normalize(), right = new THREE.Vector3(1, 0, -1).normalize(), up = toward.clone().cross(right);
  const hall = (...rows) => {
    const props = createRanchCageProps(new THREE.Scene(), {right, up, toward, simple: true}), object = new THREE.Group();
    const nodes = rows.map(([kind, id, x]) => { const node = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .6), new THREE.MeshStandardMaterial()); node.userData = {cageProp: kind, propId: id}; node.position.set(x, 1, 0); object.add(node); return node; });
    object.updateWorldMatrix(true, true); props.attach(object, {instanceId: 'cage:hall'}); props.update({uses: [], seconds: .05});
    return {props, nodes, step: () => props.update({uses: [], seconds: 1 / 60}), tap: x => props.tap({x: x - toward.x / toward.y, z: -toward.z / toward.y})};
  };
  const pads = hall(['pad', 'pad-1', 0], ['pad', 'pad-2', 6]); assert.equal(pads.tap(0)?.prop, 'pad-1');
  for (let i = 0; i < 20; i++) pads.step();
  let last = pads.nodes[0].scale.x; assert.equal(pads.tap(6)?.prop, 'pad-2');
  for (let i = 0; i < 90; i++) { pads.step(); assert.ok(Math.abs(pads.nodes[0].scale.x - last) < .02, `pad 1 snaps by ${Math.abs(pads.nodes[0].scale.x - last)}`); last = pads.nodes[0].scale.x; }
  pads.props.dispose();
  for (const kind of ['lamp', 'parasol']) {
    const calm = hall([kind, 'it', 0]), tapped = hall([kind, 'it', 0]); assert.equal(tapped.tap(0)?.prop, 'it'); let most = 0;
    for (let i = 0; i < 90; i++) { calm.step(); tapped.step(); most = Math.max(most, calm.nodes[0].quaternion.angleTo(tapped.nodes[0].quaternion)); }
    assert.ok(most > .02, `${kind} does not answer`); assert.ok(calm.nodes[0].quaternion.angleTo(tapped.nodes[0].quaternion) < 1e-3, `${kind} calms down`);
    calm.props.dispose(); tapped.props.dispose();
  }
});

test('the bamboo is heard when it falls on its stone', () => {
  const world = ranch(18, 1), [{actor}] = world.partners, prop = RANCH_CAGE_PROPS[18].find(p => p.id === 'tipper');
  assert.ok(startRanchCagePropUse(actor, prop, {ground: world.ground, actors: world.actors, request}));
  let cue = 0, hits = 0, since = 0; const waits = [];
  for (let frame = 0; frame < 60 * 40 && waits.length < 2; frame++) {
    world.step(); const use = projectNativeRaisingActor(actor).propUse; since++;
    if (use?.cue > cue) { cue = use.cue; since = 0; } if (use?.hits > hits) { hits = use.hits; waits.push(since / 60); }
  }
  assert.equal(waits.length, 2); for (const wait of waits) assert.ok(Math.abs(wait - .42) < .04, `heard after ${wait} s`);
});

test('a tap on bed, scale, pad and bamboo moves it, and reduced motion keeps it still', () => {
  const toward = new THREE.Vector3(1, Math.SQRT2 * Math.tan(40 * Math.PI / 180), 1).normalize(), right = new THREE.Vector3(1, 0, -1).normalize(), up = toward.clone().cross(right), k = 1 / toward.y;
  for (const [kind, more] of [['bed', {}], ['needle', {use: true, axis: 'y'}], ['pad', {}], ['tipper', {}]]) for (const still of [false, true]) {
    const props = createRanchCageProps(new THREE.Scene(), {right, up, toward, simple: true}), object = new THREE.Group(), node = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .6), new THREE.MeshStandardMaterial());
    node.userData = {cageProp: kind, propId: `the-${kind}`, ...more}; node.position.set(0, 1, 0); object.add(node); object.updateWorldMatrix(true, true); props.attach(object, {instanceId: 'cage:care'});
    const pose = () => [...node.position.toArray(), ...node.quaternion.toArray(), ...node.scale.toArray()], run = () => { const seen = []; for (let i = 0; i < 40; i++) { props.update({uses: [], seconds: 1 / 60, still}); seen.push(pose()); } return seen; };
    const spread = rows => Math.max(...rows[0].map((_, n) => Math.max(...rows.map(r => r[n])) - Math.min(...rows.map(r => r[n]))));
    const idle = spread(run()); assert.equal(props.tap({x: -toward.x * k, z: -toward.z * k}, {still})?.prop, `the-${kind}`); const tapped = spread(run());
    if (still) assert.ok(idle < 1e-6 && tapped < 1e-6, `${kind} moves with reduced motion`); else assert.ok(tapped > .015, `${kind} answers a tap by ${tapped}`);
    props.dispose();
  }
});
