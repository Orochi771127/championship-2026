// CAGE_PROPS_20261222, batch 3a (Owner: 「其他的就繼續照著飼育場地優化規劃來做」): power plant, laboratory, gas room and
// factory. Partners run in the power wheel, throw the switch, charge, watch the hologram and the tanks, push the button
// and turn valves; gears, arms, belt, gas and the light in the floor's glass fibres keep going by themselves; and the
// walk range of each hall is planned anew from its model (Owner: 「可走範圍，搞不好可以加大之類的」).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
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
import {ranchSurfaceHeight} from '../src/championship/presentation/ranchThreeCoordinates.js';
import {isCosmeticPropsMesh} from '../src/championship/presentation/ranchPhysicalSupport.js';
import {createRanchCageProps, cagePropSpots, ranchLeverAngle, ranchLeverAgain, ranchButtonDrop} from '../src/championship/presentation/ranchCageProps.js';
import {createRanchCageAmbient, isRanchCageMotion, mergeRanchCageParts, ranchPause, ranchStamp, readRanchCageFlows, readRanchCageVapour, RANCH_CAGE_MOTIONS, RANCH_TRACK_SPEED} from '../src/championship/presentation/ranchCageAmbient.js';
import conveyor from '../src/data/championship/catalogs/ranch-conveyor.r1.json' with {type: 'json'};

const Q = 4096, R = new URL('../', import.meta.url), S52 = Math.sin(52 * Math.PI / 180);
const CAGES = [[5, 'cage:laboratory', 'field_cm06_01'], [14, 'cage:factory', 'field_cm15_01'], [21, 'cage:power', 'field_cm22_01'], [22, 'cage:gas', 'field_cm23_01']];
const waiting = {moduleId: WAITING_ROOM_MODULE, slotIndex: PRODUCT_WAITING_ROOM_SLOT, instanceId: 'cage:waiting'};
const file = id => fs.readFileSync(new URL(`assets/production/cage/three-20261021/${id}.glb`, R));
const model = id => { const b = file(id); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };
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
function openTiles(definition) {
  const ground = grounds.get(definition), cage = CAGES.find(c => c[0] === definition)[1], origin = ground.origin(cage), spots = [];
  for (let y = 0; y < 25; y++) for (let x = 0; x < 45; x++) {
    const at = [origin[0] + x * 8 + 4, origin[1] + y * 8 + 4];
    if (ground.readTerrain(at[0] >> 3, at[1] >> 3) !== 1 && ground.cageAt(...at)?.instanceId === cage) spots.push(at);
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

test('the walk range of every hall is planned from its model: larger, on the floor, in one piece', () => {
  const table = name => JSON.parse(fs.readFileSync(new URL(`src/data/championship/catalogs/${name}.json`, R), 'utf8'));
  const tiles = f => f.runs.flatMap(([n, owner, type]) => Array(n).fill(Boolean(owner) && type !== 1));
  const original = table('raising-ground.r1'), models = table('ranch-three-ground.r1');
  for (const [definition, , id] of CAGES) {
    const [was, now] = [original, models].map(t => t.fields.find(f => f.definitionIndex === definition)), before = tiles(was), after = tiles(now);
    assert.deepEqual([now.width, now.height, after.length], [was.width, was.height, before.length]);
    const count = list => list.filter(Boolean).length;
    assert.ok(count(after) > count(before) * 1.3, `${id}: ${count(before)} tiles before, ${count(after)} now`);
    assert.ok(now.clearanceRuns.flatMap(([n, d]) => Array(n).fill(d)).every((d, i) => d > 0 === after[i]), `${id} clearance`);
    // The plate of the model is the floor: no tile may hang over its edge by more than its own corner.
    const g = model(id), b = file(id), mesh = g.meshes[g.nodes[0].mesh].primitives[0], bin = 28 + b.readUInt32LE(12);
    const read = (index, size, take) => { const a = g.accessors[index], v = g.bufferViews[a.bufferView]; return Array.from({length: a.count * size}, (_, i) => take(bin + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), i)); };
    const p = read(mesh.attributes.POSITION, 3, (at, i) => b.readFloatLE(at + i * 4)), short = g.accessors[mesh.indices].componentType === 5123;
    const index = read(mesh.indices, 1, (at, i) => short ? b.readUInt16LE(at + i * 2) : b.readUInt32LE(at + i * 4));
    // The file holds the plate turned by 45 degrees: back to native pixels of the map.
    const corner = i => { const [x, y] = [p[i * 3], -p[i * 3 + 2]]; return [(x + y) * Math.SQRT1_2 * 16, -(y - x) * Math.SQRT1_2 * 16 * S52]; };
    const on = (x, y) => { for (let t = 0; t < index.length; t += 3) { const [a, c, d] = [corner(index[t]), corner(index[t + 1]), corner(index[t + 2])];
      const side = (u, v) => (v[0] - u[0]) * (y - u[1]) - (v[1] - u[1]) * (x - u[0]), s = [side(a, c), side(c, d), side(d, a)]; if (s.every(v => v >= -.01) || s.every(v => v <= .01)) return true; } return false; };
    after.forEach((open, i) => { if (open) assert.ok(on(i % now.width * 8 + 4, Math.floor(i / now.width) * 8 + 4), `${id} tile ${i % now.width},${Math.floor(i / now.width)} is off the floor`); });
    const {ground, spots} = openTiles(definition);
    for (const at of spots) assert.ok(ground.navigation.reachable(at, spots[0]), `${id} is cut in two`);
  }
});

test('every station is walkable floor and can be reached', () => {
  for (const [definition] of CAGES) {
    const {ground, cage, origin, spots} = openTiles(definition);
    for (const prop of RANCH_CAGE_PROPS[definition]) for (const s of prop.stations) {
      const at = [origin[0] + s.x, origin[1] + s.y];
      assert.notEqual(ground.readTerrain(Math.floor(at[0] / 8), Math.floor(at[1] / 8)), 1, `${prop.id} stands on a wall`);
      assert.equal(ground.cageAt(...at)?.instanceId, cage, prop.id);
      assert.ok(ground.navigation.reachable(spots[0], at), `${prop.id} cannot be reached`);
    }
  }
});

test('every machine works: the partner arrives, does its routine, and goes back to idle, and no number changes', () => {
  for (const [definition] of CAGES) for (const prop of RANCH_CAGE_PROPS[definition]) {
    const world = ranch(definition, 1), [{actor}] = world.partners, routine = RANCH_CAGE_PROP_ROUTINE[prop.kind];
    const before = structuredClone(world.partners[0].profile.fields);
    assert.ok(startRanchCagePropUse(actor, prop, {ground: world.ground, actors: world.actors, request}), prop.id);
    let hits = 0, used = false, left = 0;
    for (let frame = 0; frame < 60 * 40 && !left; frame++) {
      world.step();
      const use = projectNativeRaisingActor(actor).propUse ?? null;
      if (use?.phase === 'USE') {
        used = true; hits = Math.max(hits, use.hits);
        if (use.on && routine.beat) assert.equal(actor.sequenceId, routine.sequence, `${prop.id} moves while it runs`);
        if (use.on) assert.ok(prop.stations.some(s => s.face === actor.flipBits), `${prop.id} faces the thing`);
      } else if (used) left = frame;
    }
    assert.ok(used && left, `${prop.id} was used and left`);
    assert.ok(hits >= (routine.repeats ?? 8), `${prop.id}: ${hits} beats`);
    for (const key of ['0bc', '0c0', '0c4', '018', '178']) assert.equal(world.partners[0].profile.fields[key], before[key], `${prop.id} changes no stat ${key}`);
  }
});

test('left alone, partners find every machine of their hall, one at a time', () => {
  for (const [definition] of CAGES) {
    const world = ranch(definition, 3), seen = new Set();
    for (let frame = 0; frame < 60 * 420 && seen.size < RANCH_CAGE_PROPS[definition].length; frame++) {
      world.step();
      const taken = world.actors.map(a => ranchCagePropUseOf(a)?.prop).filter(Boolean);
      assert.equal(new Set(taken).size, taken.length, `two on one machine: ${taken}`);
      for (const prop of taken) seen.add(prop);
    }
    assert.deepEqual([...seen].sort(), RANCH_CAGE_PROPS[definition].map(p => p.id).sort());
  }
});

test('the models bring a part or a place to look at for every use, and nothing the game cannot move', () => {
  const MOVES = {WHEEL: 'wheel', SWITCH: 'lever', BUTTON: 'button', VALVE: 'valve', CHARGE: 'charge'}, STRUCK = new Set(['wheel', 'lever', 'button', 'valve', 'glow']);
  for (const [definition, , id] of CAGES) {
    const g = model(id), parts = new Map(g.nodes.filter(n => n.extras?.propId).map(n => [n.extras.propId, n.extras])), spots = cagePropSpots(extras(g, 'cageSpots'));
    assert.equal(g.nodes[0].name, `${id}-runtime-static`); assert.equal(isCosmeticPropsMesh({name: g.nodes[0].name}), false);
    for (const node of g.nodes.slice(1)) {
      assert.ok(isCosmeticPropsMesh({name: node.name}), node.name);
      if (node.extras?.cageProp) assert.ok(isRanchCageMotion(node.extras.cageProp) || STRUCK.has(node.extras.cageProp), `${node.name} is of a kind the game does not know`);
    }
    for (const prop of RANCH_CAGE_PROPS[definition]) {
      if (MOVES[prop.kind]) assert.equal(parts.get(prop.id)?.cageProp, MOVES[prop.kind], prop.id);
      else assert.ok(parts.get(prop.id)?.cageProp === 'holo' || spots.has(prop.id), `${prop.id} is nothing to look at`);
      if (prop.kind === 'VALVE') assert.equal(parts.get(prop.id).use, 1, `${prop.id} is one of the valves a partner turns`);
    }
  }
});

test('fibres and gas: every number the models carry is read, and every light stays inside its hall', () => {
  let fibres = 0, gas = 0, bubbles = 0;
  const fields = JSON.parse(fs.readFileSync(new URL('src/data/championship/catalogs/ranch-three-ground.r1.json', R), 'utf8')).fields;
  for (const [definition, , id] of CAGES) {
    const {width, height} = fields.find(f => f.definitionIndex === definition), inside = (x, z) => { const [X, Y] = [(x - z) * Math.SQRT1_2 * 16, (x + z) * Math.SQRT1_2 * 16 * S52]; return X > 0 && X < width * 8 && Y > 0 && Y < height * 8; };
    const g = model(id), flat = extras(g, 'cageFlows') ?? [], air = extras(g, 'cageVapour') ?? [], flows = readRanchCageFlows(flat), rows = readRanchCageVapour(air);
    assert.equal(flows.reduce((n, f) => n + 7 + f.points.length * 2, 0), flat.length, `${id} fibres`);
    assert.equal(rows.length * 13, air.length, `${id} gas`);
    for (const f of flows) assert.ok(f.width > .1 && f.width < .4 && f.gap > .9 && f.color.every(c => c >= 0 && c <= 1) && f.points.every(([x, z]) => inside(x, z)), `${id} fibre`);
    for (const r of rows) assert.ok([0, 1, 2].includes(r.kind) && r.height > 0 && r.strength <= 1 && r.rate > 0 && inside(r.x, r.z), `${id} gas`);
    fibres += flows.length; gas += rows.filter(r => r.kind < 2).length; bubbles += rows.filter(r => r.kind === 2).length;
  }
  assert.ok(fibres >= 6 && gas >= 6 && bubbles >= 10, `${fibres} fibres, ${gas} wisps, ${bubbles} bubbles`);
  assert.deepEqual(readRanchCageFlows([5, .2, 0, 1, 1, 1, 1, 0, 0]), [], 'a broken row is no fibre');
  assert.deepEqual(readRanchCageVapour([0, 1, 2]), []);
});

test('belt, goods and riders keep step, and the rideable surface belongs to the shipped factory', () => {
  assert.equal(conveyor.modelSha256, createHash('sha256').update(file('field_cm15_01')).digest('hex'));
  // Who stands on it is lifted to the slats, not to the taller belt of the first model (partners floated above it).
  const walk = JSON.parse(fs.readFileSync(new URL('../assets/production/cage/three-20261021/walk-surfaces.json', import.meta.url), 'utf8')).field_cm15_01, top = conveyor.surfaces[0].height;
  for (const {polygon} of conveyor.surfaces) { const [x, y] = [0, 1].map(k => polygon.reduce((s, p) => s + p[k], 0) / polygon.length); assert.ok(Math.abs(ranchSurfaceHeight(x, y, walk) - top) < 1e-6); }
  assert.equal(ranchSurfaceHeight(60, 140, walk), 0);
  const [dx, dy] = conveyor.direction, metres = Math.hypot(dx / 16, dy / (16 * S52)) * conveyor.nativePixelsPerTick * 60;
  assert.ok(Math.abs(metres - RANCH_TRACK_SPEED) < .001, `${metres} metres a second`);
  const belt = model('field_cm15_01').nodes.find(n => n.extras?.cageProp === 'track').extras, out = {};
  for (let t = 0; t < 20; t += .37) { RANCH_CAGE_MOTIONS.track(belt, t, out); assert.ok(out.x >= 0 && out.x < belt.pitch); }
  for (const {extras: cargo} of model('field_cm15_01').nodes.filter(n => n.extras?.cageProp === 'cargo')) for (let t = 0; t < 60; t += .5) {
    RANCH_CAGE_MOTIONS.cargo(cargo, t, out);
    assert.ok(cargo.start + out.x >= 0 && cargo.start + out.x <= cargo.run + 1e-9 && out.scale > 0 && out.scale <= 1);
  }
});

test('stamps, rests, lever and button begin and end where they were built', () => {
  assert.deepEqual([ranchStamp(0), ranchStamp(.1), ranchStamp(.8), ranchPause(0), ranchPause(.4), ranchPause(.95)], [0, 1, 0, 0, 1, 0]);
  for (let p = -2; p < 2; p += .01) for (const f of [ranchStamp, ranchPause]) assert.ok(f(p) >= 0 && f(p) <= 1);
  assert.ok(Math.abs(ranchLeverAngle(0)) < 1e-6 && Math.abs(ranchLeverAngle(60)) < 1e-6 && Math.abs(ranchButtonDrop(0)) < 1e-6 && Math.abs(ranchButtonDrop(60)) < 1e-6);
  // Struck again at any moment, the switch goes on from where it is; the pad's mark never sinks into its plate.
  for (let t = -1; t < 4; t += .005) assert.ok(Math.abs(ranchLeverAngle(ranchLeverAgain(t)) - ranchLeverAngle(t)) < 1e-6, `the switch jumps at ${t}`);
  for (let t = 0; t < 3; t += .07) for (const power of [0, .5, 1]) for (let kick = 0; kick <= 1; kick += .05) { const out = {}; RANCH_CAGE_MOTIONS.charge({}, t, out, power, kick); assert.ok(out.y >= -1e-9 && out.scale >= 1 - 1e-9); }
});

test('all small moving parts of a cage are one draw per material; they move, rest with reduced motion, and are let go', () => {
  const object = new THREE.Group(), metal = new THREE.MeshStandardMaterial(), lamp = new THREE.MeshStandardMaterial(), parts = [];
  for (const [motion, material] of [['gear', metal], ['fan', metal], ['bulb', lamp], ['arm', metal]]) {
    const node = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material); node.position.set(parts.length * 3, 1, 0); node.userData = {rate: 2}; object.add(node);
    parts.push({node, motion, home: node.position.clone(), base: node.quaternion.clone()});
  }
  const merged = mergeRanchCageParts(new THREE.Group(), []); assert.deepEqual(merged, []);
  const ambient = createRanchCageAmbient({right: new THREE.Vector3(1, 0, 0), up: new THREE.Vector3(0, 1, 0), toward: new THREE.Vector3(0, 0, 1)});
  const cage = ambient.attach(object, {}, parts);
  assert.equal(cage.meshes.length, 3, 'metal, metal that throws a shadow, lamps');
  assert.ok(cage.meshes.every(m => ![metal, lamp].includes(m.material) && [metal, lamp].includes(m.userData.copyOf)), 'a material of its own: one program each');
  assert.ok(parts.every(p => !p.node.visible)); assert.deepEqual(cage.meshes.map(m => m.skeleton.bones.length).sort(), [1, 1, 2]);
  ambient.update({seconds: .1}); assert.ok(parts[0].node.quaternion.angleTo(parts[0].base) > .001, 'the gear turns');
  cage.busy = true; for (let i = 0; i < 60; i++) ambient.update({seconds: 1 / 30}); assert.ok(cage.power > .8 && cage.power <= 1);
  ambient.update({seconds: .1, still: true}); assert.ok(parts.every(p => p.node.quaternion.angleTo(p.base) < 1e-6 && p.node.position.distanceTo(p.home) < 1e-6));
  let freed = 0; for (const m of cage.meshes) m.geometry.addEventListener('dispose', () => freed++);
  ambient.dispose(); ambient.dispose(); assert.equal(freed, 3); assert.equal(object.children.filter(c => c.isSkinnedMesh).length, 0);
});

test('a tap finds every kind of furniture, also a tank, which is a place without a part of its own', () => {
  const toward = new THREE.Vector3(1, Math.SQRT2 * Math.tan(40 * Math.PI / 180), 1).normalize(), right = new THREE.Vector3(1, 0, -1).normalize(), up = toward.clone().cross(right);
  const props = createRanchCageProps(new THREE.Scene(), {right, up, toward, simple: true}), object = new THREE.Group(), at = {};
  object.position.set(20, 0, -30); object.userData.cageSpots = {'tank-1': [0, 1, 0, .8, 1.6, .4, 1, .8]}; at['tank-1'] = [0, 1, 0];
  for (const [i, kind] of ['holo', 'charge', 'lever', 'button', 'valve', 'wheel'].entries()) {
    const node = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .6), new THREE.MeshStandardMaterial());
    node.userData = {cageProp: kind, propId: `the-${kind}`, use: 1}; node.position.set((i + 1) * 5, .8, 0); object.add(node); at[`the-${kind}`] = node.position.toArray();
  }
  object.updateWorldMatrix(true, true); props.attach(object, {instanceId: 'cage:laboratory'});
  for (const still of [false, true]) for (const [id, [x, y, z]] of Object.entries(at)) {
    const k = y / toward.y, hit = props.tap({x: 20 + x - toward.x * k, z: -30 + z - toward.z * k}, {still});
    assert.deepEqual([hit?.instanceId, hit?.prop], ['cage:laboratory', id], `${id}, still ${still}`);
  }
  props.dispose();
});

test('a tap: the switch flips, the pad gives, a look into a tank leaves the hall alone, and rest is rest from the start', () => {
  const toward = new THREE.Vector3(1, Math.SQRT2 * Math.tan(40 * Math.PI / 180), 1).normalize(), right = new THREE.Vector3(1, 0, -1).normalize(), up = toward.clone().cross(right);
  const hall = () => {
    const props = createRanchCageProps(new THREE.Scene(), {right, up, toward, simple: true}), object = new THREE.Group(), nodes = {};
    object.userData.cageSpots = {'tank-1': [0, 1, 0, .8, 1.6, .4, 1, .8]};
    for (const [i, [kind, more]] of [['holo'], ['charge'], ['lever'], ['needle'], ['cell', {level: 4, full: 3, bank: 0}]].entries()) {
      const node = nodes[kind] = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .6), new THREE.MeshStandardMaterial());
      node.userData = {cageProp: kind, propId: `the-${kind}`, use: 1, ...more}; node.position.set((i + 1) * 5, .8, 0); object.add(node);
    }
    object.updateWorldMatrix(true, true); props.attach(object, {instanceId: 'cage:hall'});
    const step = (still = false, seconds = .05) => props.update({uses: [], seconds, still});
    const tap = (x, y) => { const k = y / toward.y; return props.tap({x: x - toward.x * k, z: -toward.z * k}); };
    return {props, nodes, step, tap};
  };
  const pose = n => [...n.position.toArray(), ...n.quaternion.toArray(), n.scale.x], far = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  // Two halls live the same life; in one of them somebody taps.
  const changed = (x, y) => { const a = hall(), b = hall(); for (const h of [a, b]) for (let i = 0; i < 5; i++) h.step(); a.tap(x, y); const most = {};
    for (let i = 0; i < 12; i++) { a.step(); b.step(); for (const k of Object.keys(a.nodes)) most[k] = Math.max(most[k] ?? 0, far(pose(a.nodes[k]), pose(b.nodes[k]))); } a.props.dispose(); b.props.dispose(); return Object.keys(most).filter(k => most[k] > 1e-3); };
  assert.deepEqual(changed(0, 1), [], 'a tank');
  assert.deepEqual(changed(5, .8), ['holo']); assert.deepEqual(changed(10, .8), ['charge']); assert.deepEqual(changed(15, .8), ['lever']);
  const quiet = hall(); quiet.step(true); assert.ok(quiet.nodes.cell.scale.x < .01, 'a cell over the usual level is dark with reduced motion from the first frame'); quiet.props.dispose();
});
