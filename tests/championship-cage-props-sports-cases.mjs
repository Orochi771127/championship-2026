// CAGE_PROPS_20261222, batch 3b (Owner: 「其他的就繼續照著飼育場地優化規劃來做」): the small sports ground, the sports
// ground, the stadium and the boxing ring. Partners shoot, kick and bat with a ball that really flies, run laps, jump
// over mat and hurdles, bounce off the ropes, ring the bell; and one can climb the ring (Owner: 「擂台也是可以站上去的」).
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
import {cagePropSpots, createRanchCageProps, ranchLeverAgain, ranchLeverAngle} from '../src/championship/presentation/ranchCageProps.js';
import {isRanchCageMotion} from '../src/championship/presentation/ranchCageAmbient.js';
import {createRanchBall, ranchBallFlight, restRanchBall, sendRanchBall, stepRanchBall} from '../src/championship/presentation/ranchCageBalls.js';

const Q = 4096, R = new URL('../', import.meta.url);
const CAGES = [[27, 'cage:court', 'field_cm30_01'], [1, 'cage:sports', 'field_cm02_01'], [2, 'cage:stadium', 'field_cm03_01'], [26, 'cage:ring', 'field_cm27_01']];
const BALLS = new Set(['SHOOT', 'KICK', 'BAT']);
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

test('every sports cage gives more room than before, and every station can be reached', () => {
  const table = name => JSON.parse(fs.readFileSync(new URL(`src/data/championship/catalogs/${name}.json`, R), 'utf8'));
  // Open tiles with the models these replace.
  const models = table('ranch-three-ground.r1'), BEFORE = {27: 61, 1: 211, 2: 382, 26: 160};
  for (const [definition, , id] of CAGES) {
    const now = models.fields.find(f => f.definitionIndex === definition).runs.reduce((n, [run, owner, type]) => n + (owner && type !== 1 ? run : 0), 0);
    assert.ok(now > BEFORE[definition] * 1.2, `${id}: ${BEFORE[definition]} tiles before, ${now} now`);
    const {ground, cage, origin, spots} = openTiles(definition);
    for (const prop of RANCH_CAGE_PROPS[definition]) for (const s of prop.stations) {
      const at = [origin[0] + s.x, origin[1] + s.y];
      assert.equal(wall(ground, at), false, `${prop.id} stands on a wall`);
      assert.equal(ground.cageAt(...at)?.instanceId, cage, prop.id);
      const open = spots.filter(spot => ground.navigation.reachable(spot, at)).length;
      assert.ok(open > spots.length * .9, `${prop.id} is reached from ${open} of ${spots.length} tiles`);
    }
  }
});

test('one can climb the ring: its deck is floor, and the way up is the stairs', () => {
  const {ground, origin} = openTiles(26), deck = [origin[0] + 96, origin[1] + 116], hall = [origin[0] + 70, origin[1] + 172];
  assert.equal(wall(ground, deck), false); assert.ok(ground.navigation.reachable(hall, deck));
});

test('every sport works: the partner keeps to open floor, is drawn along its way, lands, and no number changes', () => {
  for (const [definition] of CAGES) for (const prop of RANCH_CAGE_PROPS[definition]) {
    const world = ranch(definition, 1), [{actor}] = world.partners, routine = RANCH_CAGE_PROP_ROUTINE[prop.kind], before = structuredClone(world.partners[0].profile.fields);
    assert.ok(startRanchCagePropUse(actor, prop, {ground: world.ground, actors: world.actors, request}), prop.id);
    const touched = new Set(); let hits = 0, used = false, left = 0, high = 0, drawn = null;
    for (let frame = 0; frame < 60 * 40 && !left; frame++) {
      world.step();
      const use = projectNativeRaisingActor(actor).propUse ?? null, at = [actor.positionQ12[0] / Q, actor.positionQ12[1] / Q];
      assert.equal(wall(world.ground, at), false, `${prop.id}: the partner itself stands in the furniture`);
      if (use?.phase === 'USE') {
        used = true; hits = Math.max(hits, use.hits); if (use.at) touched.add(use.at);
        if (use.exact) {
          const now = [at[0] + use.mount[0], at[1] + use.mount[1], use.mount[2]]; high = Math.max(high, now[2]);
          if (drawn) assert.ok(Math.hypot(now[0] - drawn[0], now[1] - drawn[1]) < 2.5, `${prop.id} jumps from ${drawn} to ${now}`);
          drawn = now;
        }
      } else if (used) { left = frame; if (drawn) assert.ok(Math.hypot(at[0] - drawn[0], at[1] - drawn[1]) < 6 && drawn[2] < 1, `${prop.id} ends in the air or off the floor: ${at} ${drawn}`); }
    }
    assert.ok(used && left, `${prop.id} was used and left`);
    if (routine.route) assert.deepEqual([...touched].sort(), [...new Set(prop.legs.map(l => l.at).filter(Boolean))].sort(), `${prop.id} sets off every part on its way`);
    else assert.ok(hits >= (routine.repeats ?? 1), `${prop.id}: ${hits} beats`);
    if (prop.kind === 'LEAP') assert.equal(hits, prop.legs.filter(l => l.hop || l.at).length, `${prop.id}: every jump is heard`);
    if (prop.kind === 'LEAP') assert.ok(high >= 9, `${prop.id} leaves the ground`);
    for (const key of ['0bc', '0c0', '0c4', '018', '178']) assert.equal(world.partners[0].profile.fields[key], before[key], `${prop.id} changes no stat ${key}`);
  }
});

test('left alone, partners find every sport of their cage, one at a time', () => {
  for (const [definition] of CAGES) {
    const world = ranch(definition, 3), seen = new Set();
    for (let frame = 0; frame < 60 * 600 && seen.size < RANCH_CAGE_PROPS[definition].length; frame++) {
      world.step();
      const taken = world.actors.map(a => ranchCagePropUseOf(a)?.prop).filter(Boolean);
      assert.equal(new Set(taken).size, taken.length, `two at one thing: ${taken}`);
      for (const prop of taken) seen.add(prop);
    }
    assert.deepEqual([...seen].sort(), RANCH_CAGE_PROPS[definition].map(p => p.id).sort());
  }
});

test('the models bring everything the sports touch, and nothing the game cannot move', () => {
  const KNOWN = new Set(['ball', 'net', 'bar', 'tip', 'rope', 'bell', 'curtain', 'speed', 'glow', 'flag', 'flame']);
  for (const [definition, , id] of CAGES) {
    const g = model(id), of = kind => new Set(g.nodes.filter(n => n.extras?.cageProp === kind).map(n => n.extras.propId)), parts = new Set(g.nodes.map(n => n.extras?.propId).filter(Boolean));
    assert.equal(isCosmeticPropsMesh({name: g.nodes[0].name}), false);
    for (const node of g.nodes.slice(1)) { assert.ok(isCosmeticPropsMesh({name: node.name}), node.name); if (node.extras?.cageProp) assert.ok(KNOWN.has(node.extras.cageProp) || isRanchCageMotion(node.extras.cageProp), node.name); }
    for (const prop of RANCH_CAGE_PROPS[definition]) {
      if (BALLS.has(prop.kind)) assert.ok(of('ball').has(prop.id), `${prop.id} has no ball`);
      if (prop.kind === 'SPEED') assert.ok(of('speed').has(prop.id), prop.id);
      if (prop.kind === 'BELL') assert.ok(of('bell').has(prop.id), prop.id);
      if (prop.kind === 'BAT') assert.ok(cagePropSpots(extras(g, 'cageSpots')).has(prop.id), 'the plate');
      if (prop.kind === 'DRINK') assert.equal(extras(g, 'cageWater')?.length, 3, `${prop.id} bubbles`);
      for (const part of [...prop.also ?? [], ...(prop.legs ?? []).map(l => l.at).filter(Boolean)]) assert.ok(parts.has(part), `${prop.id}: ${part} is not in the model`);
    }
  }
});

test('a ball flies its way, touches the net once, and lies where it lay', () => {
  const side = new THREE.Vector3(1, 0, 0), far = new THREE.Vector3(0, 0, -1), home = new THREE.Vector3(5, .16, 6);
  const run = (kind, more, seconds) => {
    const node = new THREE.Mesh(new THREE.SphereGeometry(.16)); node.position.copy(home); node.userData.propId = 'x';
    const ball = createRanchBall(node); let top = 0, touches = 0, low = 9;
    for (const moment of ['cue', 'hit']) {
      sendRanchBall(ball, ranchBallFlight(kind, moment, {home: ball.home, side, far, radius: ball.radius, ...more}));
      for (let t = 0; t < (moment === 'cue' ? .4 : seconds); t += 1 / 60) { if (stepRanchBall(ball, 1 / 60)) touches++; top = Math.max(top, node.position.y); low = Math.min(low, node.position.y); }
    }
    assert.ok(node.position.distanceTo(home) < 1e-6, `${kind} comes home`); assert.equal(node.scale.x, 1); assert.ok(low > .1, `${kind} never sinks into the floor`);
    return {ball, node, top, touches};
  };
  const shot = run('SHOOT', {net: new THREE.Vector3(2, 1.6, 6)}, 4); assert.ok(shot.top > 1.9); assert.equal(shot.touches, 1);
  assert.equal(run('KICK', {net: new THREE.Vector3(9, 1, 6)}, 3).touches, 1);
  assert.ok(run('BAT', {plate: new THREE.Vector3(1, 0, 9)}, 3).top > 1.5);
  // Reduced motion in the middle of a flight: straight back to its place.
  sendRanchBall(shot.ball, ranchBallFlight('SHOOT', 'cue', {home, side, far, net: new THREE.Vector3(2, 1.6, 6)})); stepRanchBall(shot.ball, .1);
  assert.ok(shot.node.position.distanceTo(home) > .1); restRanchBall(shot.ball); assert.ok(shot.node.position.distanceTo(home) < 1e-6);
});

test('a ball never stays in the air: not off screen, not when its player is called away, not under a cover', () => {
  const toward = new THREE.Vector3(1, Math.SQRT2 * Math.tan(40 * Math.PI / 180), 1).normalize(), right = new THREE.Vector3(1, 0, -1).normalize(), up = toward.clone().cross(right);
  for (const mode of ['played', 'off screen', 'hidden after the wind-up', 'called away', 'covered at the blow']) {
    const props = createRanchCageProps(new THREE.Scene(), {right, up, toward, simple: true}), object = new THREE.Group();
    const part = (kind, x, y, z) => { const node = new THREE.Mesh(new THREE.SphereGeometry(.16), new THREE.MeshStandardMaterial()); node.userData = {cageProp: kind, propId: 'hoop'}; node.position.set(x, y, z); object.add(node); return node; };
    const ball = part('ball', 5, .16, 6), home = ball.position.clone(); part('net', 2, 1.6, 6);
    object.updateWorldMatrix(true, true); props.attach(object, {instanceId: 'cage:court'});
    const use = more => [{id: 'a', instanceId: 'cage:court', prop: 'hoop', kind: 'SHOOT', phase: 'USE', face: 0, hits: 0, cue: 0, on: true, ...more}];
    const run = (uses, frames, more = {}) => { for (let i = 0; i < frames; i++) props.update({uses, seconds: 1 / 60, ...more}); };
    run(use(), 5); if (mode === 'off screen') object.visible = false;
    run(use({cue: 1}), 25);
    if (mode === 'off screen') assert.ok(ball.position.distanceTo(home) < 1e-6, 'nobody sees the wind-up');
    else assert.ok(ball.position.distanceTo(home) > .5, `${mode}: the ball waits in the hand`);
    if (mode === 'hidden after the wind-up') object.visible = false;
    if (mode !== 'called away') run(use({cue: 1, hits: 1}), 2, {covered: mode === 'covered at the blow'});
    run(mode === 'called away' ? [] : use({cue: 1, hits: 1}), 60 * 5);
    assert.ok(ball.position.distanceTo(home) < 1e-6, `${mode}: the ball lies ${ball.position.distanceTo(home).toFixed(2)} m from its place`);
    props.dispose();
  }
});

test('a tap: ball, net, bar, hurdle, rope, bell, curtain and speed bag all answer and come to rest', () => {
  const toward = new THREE.Vector3(1, Math.SQRT2 * Math.tan(40 * Math.PI / 180), 1).normalize(), right = new THREE.Vector3(1, 0, -1).normalize(), up = toward.clone().cross(right);
  const pose = n => [...n.position.toArray(), ...n.quaternion.toArray(), ...n.scale.toArray(), ...(n.morphTargetInfluences ?? [])];
  for (const kind of ['ball', 'net', 'bar', 'tip', 'rope', 'bell', 'curtain', 'speed']) {
    const props = createRanchCageProps(new THREE.Scene(), {right, up, toward, simple: true}), object = new THREE.Group();
    const node = new THREE.Mesh(new THREE.BoxGeometry(.6, .6, .6), new THREE.MeshStandardMaterial()); node.userData = {cageProp: kind, propId: `the-${kind}`}; node.position.set(0, 1, 0); object.add(node);
    object.updateWorldMatrix(true, true); props.attach(object, {instanceId: 'cage:hall'}); props.update({uses: [], seconds: .05});
    const rest = pose(node), k = 1 / toward.y, hit = props.tap({x: -toward.x * k, z: -toward.z * k});
    assert.equal(hit?.prop, `the-${kind}`); let most = 0;
    for (let i = 0; i < 60 * 12; i++) { props.update({uses: [], seconds: 1 / 60}); most = Math.max(most, ...pose(node).map((v, n) => Math.abs(v - rest[n]))); }
    assert.ok(most > .01, `${kind} does not move`); pose(node).forEach((v, n) => assert.ok(Math.abs(v - rest[n]) < .002, `${kind} is not at rest after twelve seconds`));
    props.tap({x: -toward.x * k, z: -toward.z * k}); for (let i = 0; i < 5; i++) props.update({uses: [], seconds: 1 / 60});
    props.update({uses: [], seconds: 1 / 60, still: true}); pose(node).forEach((v, n) => assert.ok(Math.abs(v - rest[n]) < 1e-6, `${kind} moves with reduced motion`));
    props.dispose();
  }
});

test('a switch struck again at any moment goes on from where it stands', () => {
  for (let since = 0; since < 4; since += 1 / 60) assert.ok(Math.abs(ranchLeverAngle(ranchLeverAgain(since)) - ranchLeverAngle(since)) < 1e-9, `struck again after ${since.toFixed(2)} s`);
});
