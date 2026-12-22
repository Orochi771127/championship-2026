// The remade outdoor cages (Owner 2026-12-22): room to walk, and what partners do there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {composeProductRanchGround} from '../src/championship/raising/nativeRaisingRanchRing.js';
import {PRODUCT_RANCH_COLUMNS, PRODUCT_WAITING_ROOM_SLOT, PRODUCT_RANCH_GRID, productFitPlacement} from '../src/championship/cage/productRanchGrid.js';
import {WAITING_ROOM_MODULE} from '../src/championship/cage/nativeRanchLayout.js';
import {listCageDefinitions} from '../src/championship/cage/cageCatalog.js';
import {cageRuleDefinitionIndex, listGachaCageDefinitions} from '../src/championship/cage/productCageCatalog.js';
import {createNativeRaisingActor, initializeNativeRaisingActor, stepNativeRaisingActor, projectNativeRaisingActor} from '../src/championship/raising/nativeRaisingActor.js';
import {nativeIndividualProfile, normalizeNativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {createClockChannelRng} from '../src/championship/battle/battleRngChannel.js';
import {separateNativeRaisingGroundActors} from '../src/championship/raising/nativeGroundSpacing.js';
import {RANCH_CAGE_EDGE_THINGS, RANCH_CAGE_PROPS, RANCH_CAGE_PROP_ROUTINE, ranchCagePropAt, ranchCagePropTapSound, ranchCagePropUseOf, startRanchCagePropUse} from '../src/championship/raising/ranchCagePropUse.js';
import {RANCH_OUTDOOR_PLACES, openRanchCageEdges} from '../src/championship/presentation/ranchCageOutdoor.js';
import {isRanchCageMotion} from '../src/championship/presentation/ranchCageAmbient.js';
import {createRanchCageProps} from '../src/championship/presentation/ranchCageProps.js';
import {getCageVisualBinding} from '../src/championship/presentation/originalCageVisualBindings.js';
import {ranchNativeToWorld} from '../src/championship/presentation/ranchThreeCoordinates.js';
import {ranchAllowsPassage, ranchMergesAppearance} from '../src/championship/cage/ranchEcology.js';
import * as THREE from '../node_modules/three/build/three.module.js';

const Q = 4096, R = new URL('../', import.meta.url);
// Definition, model, open tiles with the model it replaces. The royal ranch had 336 and the stellar zoo 359 on maps with less furniture.
const CAGES = [[0, 'field_cm01_01', 52], [7, 'field_cm08_01', 229], [17, 'field_cm18_01', 63], [8, 'field_cm09_01', 347], [9, 'field_cm10_01', 139], [19, 'field_cm20_01', 167], [20, 'field_cm21_01', 264], [32, 'field_cm37_01', 59], [33, 'field_cm39_01', 82], [34, 'field_cm40_01', 58], [6, 'field_cm07_01', 193], [31, 'field_cm35_01', 54], [12, 'field_cm13_01', 124], [23, 'field_cm24_01', 37], [13, 'field_cm14_01', 212], [36, 'field_royal_ranch_01', 318], [37, 'field_stellar_zoo_01', 306], [10, 'field_cm11_01', 108], [11, 'field_cm12_01', 189], [24, 'field_cm25_01', 68], [25, 'field_cm26_01', 230], [29, 'field_cm32_01', 28]];
const waiting = {moduleId: WAITING_ROOM_MODULE, slotIndex: PRODUCT_WAITING_ROOM_SLOT, instanceId: 'cage:waiting'};
const model = id => { const b = fs.readFileSync(new URL(`assets/production/cage/three-20261021/${id}.glb`, R)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };
function place(definition) {
  const moduleId = [...listCageDefinitions(), ...listGachaCageDefinitions()][definition].moduleId;
  for (let slot = 0; slot < PRODUCT_RANCH_COLUMNS * 24; slot++) { const fit = productFitPlacement([waiting], moduleId, slot); if (fit?.ok) return {moduleId, slotIndex: fit.slotIndex, instanceId: 'cage:outdoor'}; }
  throw Error(`no room for ${definition}`);
}
const grounds = new Map(CAGES.map(([definition]) => [definition, composeProductRanchGround({layoutVersion: PRODUCT_RANCH_GRID, unlockedSlots: Array.from({length: PRODUCT_RANCH_COLUMNS * 24}, (_, i) => i), placements: [waiting, place(definition)]})]));
const request = (actor, id) => { actor.sequenceId = id; };
const wall = (ground, at) => ground.readTerrain(Math.floor(at[0] / 8), Math.floor(at[1] / 8)) === 1;
function openTiles(definition) {
  const ground = grounds.get(definition), origin = ground.origin('cage:outdoor'), spots = [];
  for (let y = 0; y < 34; y++) for (let x = 0; x < 45; x++) { const at = [origin[0] + x * 8 + 4, origin[1] + y * 8 + 4]; if (!wall(ground, at) && ground.cageAt(...at)?.instanceId === 'cage:outdoor') spots.push(at); }
  return {ground, origin, spots};
}
function ranch(definition, count) {
  const {ground, spots} = openTiles(definition), rng = createClockChannelRng({hour: 11, minute: 37, second: 0});
  const partners = Array.from({length: count}, (_, slot) => {
    let profile = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(120), rng})));
    Object.assign(profile.fields, {'014': cageRuleDefinitionIndex(definition), '008': 20, '00c': 0, '01c': 0, '18c': 100}); profile = normalizeNativeIndividualProfile(profile);
    const actor = createNativeRaisingActor(profile, slot), at = spots[Math.floor((slot + .5) / count * spots.length)]; actor.cageInstanceId = 'cage:outdoor';
    initializeNativeRaisingActor(actor, profile, [at[0] * Q, at[1] * Q, 0], cageRuleDefinitionIndex(definition), rng);
    return {actor, profile};
  });
  const actors = partners.map(p => p.actor);
  return {partners, actors, ground, step() {
    for (const p of partners) { const result = stepNativeRaisingActor(p.actor, p.profile, {ageDelta: 0, rng, feeding: {ground, foods: [], signals: new Map(), actors, ranchAvoidance: true}}); if (result.changed) p.profile = result.profile; }
    separateNativeRaisingGroundActors(actors, ground);
  }};
}

test('no outdoor cage gives less room than before, and every station can be reached', () => {
  const models = JSON.parse(fs.readFileSync(new URL('src/data/championship/catalogs/ranch-three-ground.r1.json', R), 'utf8'));
  for (const [definition, id, before] of CAGES) {
    const now = models.fields.find(f => f.definitionIndex === definition).runs.reduce((n, [run, owner, type]) => n + (owner && type !== 1 ? run : 0), 0);
    assert.ok(now >= before, `${id}: ${before} tiles before, ${now} now`);
    const {ground, origin, spots} = openTiles(definition);
    for (const prop of RANCH_CAGE_PROPS[definition] ?? []) for (const s of prop.stations) {
      const at = [origin[0] + s.x, origin[1] + s.y];
      assert.equal(wall(ground, at), false, `${id} ${prop.id} stands on a wall`); assert.equal(ground.cageAt(...at)?.instanceId, 'cage:outdoor', `${id} ${prop.id}`);
      const open = spots.filter(spot => ground.navigation.reachable(spot, at)).length;
      assert.ok(open > spots.length * .9, `${id} ${prop.id} is reached from ${open} of ${spots.length} tiles`);
    }
  }
});

test('a thing a partner uses is in the model, and the ranch knows how it moves', () => {
  for (const [definition, id] of CAGES) {
    const parts = new Map(model(id).nodes.filter(n => n.extras?.propId).map(n => [n.extras.propId, n.extras.cageProp]));
    for (const kind of parts.values()) assert.ok(isRanchCageMotion(kind) || ['bag', 'net', 'lever', 'spin', 'sway', 'flip', 'tip', 'button', 'bell', 'jet', 'turn', 'glass'].includes(kind), `${id}: ${kind}`);
    for (const prop of RANCH_CAGE_PROPS[definition] ?? []) {
      const spot = RANCH_OUTDOOR_PLACES[id]?.[prop.id]; assert.ok(parts.has(prop.id) || spot, `${id} has no ${prop.id}`);
      // A place is where the partner stands or right beside it, and never in another cage.
      if (spot) { const s = prop.stations[0], legs = prop.legs ?? [], x = (spot.x - spot.z) * Math.SQRT1_2 * 16, y = (spot.x + spot.z) * Math.SQRT1_2 * 16 * Math.sin(52 * Math.PI / 180); assert.ok([[s.x, s.y], ...legs.map(l => l.to)].some(([sx, sy]) => Math.hypot(x - sx, y - sy) < 30 + spot.w * 8), `${id} ${prop.id}: ${x.toFixed(0)}, ${y.toFixed(0)} is far from ${s.x}, ${s.y}`); }
    }
  }
});

test('every outdoor use works: the partner keeps to open floor, comes back to it, and no number changes', () => {
  for (const [definition, id] of CAGES) for (const prop of RANCH_CAGE_PROPS[definition] ?? []) {
    const world = ranch(definition, 1), [{actor}] = world.partners, routine = RANCH_CAGE_PROP_ROUTINE[prop.kind], before = structuredClone(world.partners[0].profile.fields), name = `${id} ${prop.id}`;
    assert.ok(startRanchCagePropUse(actor, prop, {ground: world.ground, actors: world.actors, request}), name);
    let hits = 0, used = false, left = false, drawn = null;
    for (let frame = 0; frame < 60 * 40 && !left; frame++) {
      world.step();
      const use = projectNativeRaisingActor(actor).propUse ?? null, at = [actor.positionQ12[0] / Q, actor.positionQ12[1] / Q];
      assert.equal(wall(world.ground, at), false, `${name}: the partner itself stands in the scenery`);
      if (use?.phase === 'USE') { used = true; hits = Math.max(hits, use.hits); if (use.exact) drawn = [at[0] + use.mount[0], at[1] + use.mount[1], use.mount[2]]; }
      else if (used) { left = true; if (drawn) assert.ok(Math.hypot(at[0] - drawn[0], at[1] - drawn[1]) < 6 && drawn[2] < 1, `${name} ends off the floor`); }
    }
    assert.ok(used && left, `${name} was used and left`);
    if (!routine.rest) assert.ok(hits >= (routine.repeats ?? 1), `${name}: ${hits} beats`);
    for (const key of ['0bc', '0c0', '0c4', '018', '178']) assert.equal(world.partners[0].profile.fields[key], before[key], `${name} changes no stat ${key}`);
  }
});

test('left alone, partners find everything there is to do outdoors, one at a time', () => {
  for (const [definition, id] of CAGES) {
    const props = RANCH_CAGE_PROPS[definition]; if (!props) continue;
    const world = ranch(definition, 3), seen = new Set();
    for (let frame = 0; frame < 60 * 600 && seen.size < props.length; frame++) {
      world.step();
      const taken = world.actors.map(a => ranchCagePropUseOf(a)?.prop).filter(Boolean);
      assert.equal(new Set(taken).size, taken.length, `${id}: two at one thing: ${taken}`);
      for (const prop of taken) seen.add(prop);
    }
    assert.equal(seen.size, props.length, `${id}: only ${[...seen]}`);
  }
});

test('a tapped place says which cage it is in, and that names the sound of what is done there', () => {
  const toward = new THREE.Vector3(1, Math.SQRT2 * Math.tan(40 * Math.PI / 180), 1).normalize(), right = new THREE.Vector3(1, 0, -1).normalize(), up = toward.clone().cross(right);
  for (const [definition, fieldId, id, sound] of [[25, 'field_cm26_01', 'bath-0', 'straw-hit'], [25, 'field_cm26_01', 'trough', 'drink'], [8, 'field_cm09_01', 'surf', 'drink']]) {
    const props = createRanchCageProps(new THREE.Scene(), {right, up, toward, simple: true}), moduleId = listCageDefinitions()[definition].moduleId, place = RANCH_OUTDOOR_PLACES[fieldId][id];
    props.attach(new THREE.Group(), {instanceId: 'cage:here', moduleId, fieldId});
    const hit = props.tap({x: place.x - toward.x * place.y / toward.y, z: place.z - toward.z * place.y / toward.y}, {still: true});
    assert.deepEqual([hit?.prop, hit?.moduleId, hit?.motion], [id, moduleId, 'spot'], fieldId);
    assert.equal(ranchCagePropTapSound(definition, id, hit.motion), sound); props.dispose();
  }
});

test('a thing at an edge that joined a neighbour is gone from the picture, takes no tap, and nobody walks to it', () => {
  const all = [...listCageDefinitions(), ...listGachaCageDefinitions()], toward = new THREE.Vector3(1, Math.SQRT2 * Math.tan(40 * Math.PI / 180), 1).normalize(), right = new THREE.Vector3(1, 0, -1).normalize(), up = toward.clone().cross(right);
  const compose = placements => composeProductRanchGround({layoutVersion: PRODUCT_RANCH_GRID, unlockedSlots: Array.from({length: PRODUCT_RANCH_COLUMNS * 24}, (_, i) => i), placements: [waiting, ...placements]});
  const never = [];
  for (const [definition, fieldId] of CAGES) {
    const nodes = model(fieldId).nodes, rows = nodes.find(n => n.extras?.cageEdges).extras.cageEdges, things = RANCH_CAGE_EDGE_THINGS[definition] ?? {}, props = RANCH_CAGE_PROPS[definition];
    // The table names what the model takes away, at the middle of the right edge.
    for (const n of nodes) if (Number.isInteger(n.extras?.cageEdge) && props.some(p => p.id === n.extras.propId)) {
      const [x0, z0, x1, z1] = rows.slice(n.extras.cageEdge * 4, n.extras.cageEdge * 4 + 4), at = [(x0 - z0 + x1 - z1) * Math.SQRT1_2 * 8, (x0 + z0 + x1 + z1) * Math.SQRT1_2 * 8 * Math.sin(52 * Math.PI / 180)];
      assert.ok(things[n.extras.propId] && Math.hypot(at[0] - things[n.extras.propId][0], at[1] - things[n.extras.propId][1]) < 1, `${fieldId} ${n.extras.propId}`);
    }
    // A piece of something larger never goes alone: the coach keeps its wheels.
    for (const n of nodes) if (Number.isInteger(n.extras?.cageEdge)) { const whole = ranchCagePropAt(definition, n.extras.propId); assert.ok(!whole || things[whole.id], `${fieldId} ${n.extras.propId} goes, ${whole?.id} stays`); }
    if (!Object.keys(things).length) continue;
    const moduleId = all[definition].moduleId, home = {moduleId, slotIndex: PRODUCT_RANCH_COLUMNS * 9 + 9, instanceId: 'cage:outdoor'}, left = new Set(Object.keys(things)); assert.ok(productFitPlacement([waiting], moduleId, home.slotIndex)?.ok, fieldId);
    const send = (ground, id) => { const prop = props.find(p => p.id === id), origin = ground.origin('cage:outdoor'), s = prop.stations[0], actor = {poolSlot: 0, speciesIndex: 120, cageInstanceId: 'cage:outdoor', positionQ12: [Math.round((origin[0] + s.x) * Q), Math.round((origin[1] + s.y) * Q), 0]}; return startRanchCagePropUse(actor, prop, {ground, actors: [actor], request}); };
    const alone = compose([home]); for (const id of left) assert.ok(send(alone, id), `${fieldId} ${id} alone`);
    // First its own kind next door, then any other cage: some edges only a smaller neighbour reaches.
    for (const next of [moduleId, ...all.map(d => d.moduleId).filter(m => m !== moduleId && m !== WAITING_ROOM_MODULE && (ranchAllowsPassage(moduleId, m) || ranchMergesAppearance(moduleId, m)))]) for (let dy = -6; dy <= 6 && left.size; dy++) for (let dx = -7; dx <= 7 && left.size; dx++) {
      const slot = home.slotIndex + dy * PRODUCT_RANCH_COLUMNS + dx, fit = slot >= 0 && slot !== home.slotIndex ? productFitPlacement([waiting, home], next, slot) : null; if (!fit?.ok || fit.slotIndex !== slot) continue;
      const ground = compose([home, {moduleId: next, slotIndex: slot, instanceId: 'cage:next'}]), owner = ground.placement('cage:outdoor').ownerIndex, origin = ground.origin('cage:outdoor'), nav = ground.navigation;
      const joined = nav.boundaries.filter(b => (b.left === owner || b.right === owner) && (b.merged || nav.connections.some(c => c.id === b.id))); if (!joined.length) continue;
      const o = ranchNativeToWorld(origin[0], origin[1]), local = ([x, y]) => { const p = ranchNativeToWorld(x, y); return {x: p.x - o.x, z: p.z - o.z}; }, object = new THREE.Group(), plan = new THREE.Group(); plan.userData.cageEdges = rows; object.add(plan);
      for (const id of Object.keys(things)) { const n = nodes.find(q => q.extras?.propId === id && Number.isInteger(q.extras.cageEdge)); if (n) { const mesh = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .3), new THREE.MeshStandardMaterial()); mesh.name = id; mesh.userData = {cageProp: n.extras.cageProp, propId: id, cageEdge: n.extras.cageEdge}; object.add(mesh); } }
      openRanchCageEdges(object, joined.map(b => ({a: local(b.a), b: local(b.b)})));
      const seen = new Set(object.children.filter(n => n.visible).map(n => n.name));
      const cage = createRanchCageProps(new THREE.Scene(), {right, up, toward, simple: true}); cage.attach(object, {instanceId: 'cage:outdoor', moduleId, fieldId});
      for (const id of Object.keys(things)) {
        const goes = send(ground, id), node = object.getObjectByName(id), place = RANCH_OUTDOOR_PLACES[fieldId]?.[id];
        if (node) assert.equal(seen.has(id), goes, `${fieldId} ${id}: seen ${seen.has(id)}, visited ${goes}`);
        else assert.equal(cage.tap({x: place.x - toward.x * place.y / toward.y, z: place.z - toward.z * place.y / toward.y}, {still: true})?.prop === id, goes, `${fieldId} ${id}: tap and visit`);
        if (!goes) left.delete(id);
      }
      cage.dispose();
    }
    never.push(...[...left].map(id => `${fieldId} ${id}`));
  }
  // No cage that joins with them has a shape that reaches these edges: they are always there.
  assert.deepEqual(never, ['field_cm21_01 snowman', 'field_cm21_01 igloo', 'field_cm21_01 floe-5', 'field_cm26_01 sunflowers']);
});

// Alone in its cage, one thing of the model with everything the model says about it.
const VIEW = (() => { const toward = new THREE.Vector3(1, Math.SQRT2 * Math.tan(40 * Math.PI / 180), 1).normalize(), right = new THREE.Vector3(1, 0, -1).normalize(); return {toward, right, up: toward.clone().cross(right)}; })();
const DEFINITIONS = [...listCageDefinitions(), ...listGachaCageDefinitions()], fieldOf = definition => getCageVisualBinding(definition)?.fieldId;
function alone(definition, ...nodes) {
  const object = new THREE.Group();
  for (const n of nodes) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(.3, .3, .3), new THREE.MeshStandardMaterial()); mesh.position.set(...n.translation ?? [0, 0, 0]); mesh.position.y = Math.max(.2, mesh.position.y);
    mesh.userData = {...n.extras}; delete mesh.userData.cageLights; object.add(mesh);
  }
  const cage = createRanchCageProps(new THREE.Scene(), {...VIEW, simple: true}); cage.attach(object, {instanceId: 'cage:here', moduleId: DEFINITIONS[definition].moduleId, fieldId: null});
  const tap = at => cage.tap({x: at.x - VIEW.toward.x * at.y / VIEW.toward.y, z: at.z - VIEW.toward.z * at.y / VIEW.toward.y}, {still: true});
  return {cage, object, tap, at: object.children[0]?.position};
}

test('everything a partner visits takes a tap, and every part that takes one calls somebody or is there to look at', () => {
  // They live by themselves; a finger on them gets an answer, and no partner comes.
  const DECORATION = /^(butterfly-\d|sweeper|jelly-\d|rover)$/; let tapped = 0;
  for (let definition = 0; definition < DEFINITIONS.length; definition++) {
    const fieldId = fieldOf(definition); if (!fieldId || !fs.existsSync(new URL(`assets/production/cage/three-20261021/${fieldId}.glb`, R))) continue;
    const nodes = model(fieldId).nodes, reached = new Set(Object.keys(RANCH_OUTDOOR_PLACES[fieldId] ?? {}));
    for (const n of nodes) { for (const id of Object.keys(n.extras?.cageSpots ?? {})) reached.add(id); if (n.extras?.cageWater) reached.add('dispenser'); }
    for (const n of nodes) if (n.extras?.cageProp) {
      const {cage, tap, at} = alone(definition, n), hit = tap(at), id = n.extras.propId ?? n.extras.cageProp; cage.dispose();
      if (!hit) continue; tapped++; reached.add(hit.prop);
      assert.ok(ranchCagePropAt(definition, hit.prop) || DECORATION.test(hit.prop), `${fieldId} ${id} takes a tap and calls nobody`);
    }
    for (const id of reached) assert.ok(ranchCagePropAt(definition, id) || DECORATION.test(id) || !RANCH_OUTDOOR_PLACES[fieldId]?.[id], `${fieldId} ${id} is a place without a use`);
    // A run, a bridge or a slide is a way, no thing.
    for (const prop of RANCH_CAGE_PROPS[definition] ?? []) assert.ok(reached.has(prop.id) || prop.also?.some(id => reached.has(id)) || (prop.legs && !['ring'].includes(prop.id)), `${fieldId} ${prop.id} is visited and takes no tap`);
  }
  assert.ok(tapped > 150, String(tapped));
});

test('a finger sounds like the thing it touches', () => {
  for (const [definition, id, motion, sound] of [[25, 'hay-0', 'net', 'straw-hit'], [24, 'hay-2', 'net', 'straw-hit'], [11, 'bloom', 'net', 'look'], [32, 'stone-3', 'tip', 'hop'], [4, 'treadmill-1', 'belt', 'belt-step'], [4, 'bike-0', 'wheel', 'bike-turn'],
    [27, 'hoop', 'net', 'hop'], [1, 'goal-2', 'net', 'hop'], [4, 'bag', 'bag', 'bag-tap'], [21, 'run-wheel', 'wheel', 'wheel-step'], [14, 'button', 'button', 'press'], [23, 'cushion', 'button', 'bed'], [36, 'coach-wheels-1', 'play', 'look'], [37, 'ring-0', 'play', 'look']])
    assert.equal(ranchCagePropTapSound(definition, id, motion), sound, `${definition} ${id}`);
});

test('reduced motion: what only comes with a drive stays away', () => {
  const nodes = model('field_stellar_zoo_01').nodes.filter(n => /^rocket/.test(n.extras?.propId ?? '')), {cage, object} = alone(37, ...nodes), size = () => Object.fromEntries(object.children.filter(o => o.userData.propId).map(o => [o.userData.propId, o.scale.x]));
  for (const steps of [1, 3]) {
    for (let i = 1; i < steps; i++) cage.update({seconds: .1});
    cage.update({seconds: .1, still: true}); const now = size(); assert.equal(now.rocket, 1);
    for (const n of nodes) assert.ok(n.extras.hidden ? now[n.extras.propId] < .001 : now[n.extras.propId] === 1, n.extras.propId);
  }
  assert.ok(nodes.filter(n => n.extras.hidden).length >= 9); cage.dispose();
});

// The ice field joins only its own kind, and two of them find no place side by side.
const NEVER_JOINED = ['168,12', '216,12', '240,56', '216,100', '192,144', '0,144', '48,56'].map(k => `20 ${k}`);
test('the floor under what goes with a joined edge opens with it, and only then', () => {
  const fields = JSON.parse(fs.readFileSync(new URL('src/data/championship/catalogs/ranch-three-ground.r1.json', R), 'utf8')).fields, slots = Array.from({length: PRODUCT_RANCH_COLUMNS * 24}, (_, i) => i);
  const compose = placements => composeProductRanchGround({layoutVersion: PRODUCT_RANCH_GRID, unlockedSlots: slots, placements: [waiting, ...placements]}); let opened = 0, shut = 0; const never = [];
  for (const {definitionIndex: definition, width, runs, edges: rows} of fields) {
    if (!rows) continue;
    const edges = Object.fromEntries(rows.map(([x, y, ...tiles]) => [`${x},${y}`, tiles]));
    const cells = runs.flatMap(([n, ...v]) => Array(n).fill(v)), moduleId = DEFINITIONS[definition].moduleId, home = {moduleId, slotIndex: PRODUCT_RANCH_COLUMNS * 12 + 12, instanceId: 'cage:a'};
    for (const tiles of Object.values(edges)) for (let n = 0; n < tiles.length; n += 2) assert.ok(cells[tiles[n]][0] === 1 && cells[tiles[n]][1] === 1 && [0, 2, 3].includes(tiles[n + 1]), `${definition}: ${tiles[n]} was shut`);
    const single = compose([home]), [ox, oy] = single.origin('cage:a'), at = i => (oy / 8 + Math.floor(i / width)) * single.width + ox / 8 + i % width; for (const tiles of Object.values(edges)) for (let n = 0; n < tiles.length; n += 2) assert.equal(single.terrain[at(tiles[n])], 1, `${definition}: alone it stays shut`);
    const left = new Set(Object.keys(edges));
    for (const next of [moduleId, ...DEFINITIONS.map(d => d.moduleId).filter(m => m !== moduleId && m !== WAITING_ROOM_MODULE && ranchAllowsPassage(moduleId, m))]) for (let dy = -6; dy <= 6 && left.size; dy++) for (let dx = -7; dx <= 7 && left.size; dx++) {
      const slot = home.slotIndex + dy * PRODUCT_RANCH_COLUMNS + dx, fit = slot >= 0 && slot !== home.slotIndex ? productFitPlacement([waiting, home], next, slot) : null; if (!fit?.ok || fit.slotIndex !== slot) continue;
      const g = compose([home, {moduleId: next, slotIndex: slot, instanceId: 'cage:b'}]), me = g.placement('cage:a').ownerIndex, joined = new Map(g.navigation.boundaries.filter(b => b.left === me || b.right === me).map(b => [`${(b.a[0] + b.b[0]) / 2 - ox},${(b.a[1] + b.b[1]) / 2 - oy}`, b.merged || g.navigation.connections.some(c => c.id === b.id)]));
      const free = new Set(Object.entries(edges).filter(([k]) => joined.get(k)).flatMap(([, tiles]) => tiles.filter((_, n) => n % 2 === 0)));
      for (const [k, tiles] of Object.entries(edges)) for (let n = 0; n < tiles.length; n += 2) {
        const i = at(tiles[n]); assert.equal(g.terrain[i] !== 1, free.has(tiles[n]), `${definition} ${k} tile ${tiles[n]}`);
        if (free.has(tiles[n])) { opened++; assert.ok(g.clearance[i] > 1); assert.ok(g.navigation.component[i] >= 0); } else shut++;
      }
      for (const [k, on] of joined) if (on) left.delete(k);
    }
    never.push(...[...left].map(k => `${definition} ${k}`));
  }
  assert.ok(opened > 150 && shut > 150, `${opened} opened, ${shut} shut`); assert.deepEqual(never, NEVER_JOINED);
});
