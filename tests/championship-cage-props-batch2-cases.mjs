// CAGE_PROPS_20261222, batch 2 (Owner: 「好，繼續做健身房和道場」): partners hit the gym's bags, run on its treadmills
// and pedal its bikes; in the dojo they strike the wooden dummy, the straw rival and the big drum.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {composeProductRanchGround} from '../src/championship/raising/nativeRaisingRanchRing.js';
import {PRODUCT_RANCH_COLUMNS, PRODUCT_WAITING_ROOM_SLOT, PRODUCT_RANCH_GRID, productFitPlacement} from '../src/championship/cage/productRanchGrid.js';
import {WAITING_ROOM_MODULE} from '../src/championship/cage/nativeRanchLayout.js';
import {listCageDefinitions} from '../src/championship/cage/cageCatalog.js';
import {createNativeRaisingActor, initializeNativeRaisingActor, stepNativeRaisingActor, projectNativeRaisingActor, treatNativeRaisingActor} from '../src/championship/raising/nativeRaisingActor.js';
import {nativeIndividualProfile, normalizeNativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {createClockChannelRng} from '../src/championship/battle/battleRngChannel.js';
import {separateNativeRaisingGroundActors} from '../src/championship/raising/nativeGroundSpacing.js';
import {RANCH_CAGE_PROPS, RANCH_CAGE_PROP_ROUTINE, ranchCagePropUseOf, startRanchCagePropUse, callPartnerToCageProp, RANCH_CAGE_PROP_CALL_FRAMES} from '../src/championship/raising/ranchCagePropUse.js';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {isCosmeticPropsMesh} from '../src/championship/presentation/ranchPhysicalSupport.js';
import {createBagSwing, stepBagSwing, hitBagSwing, RANCH_RIVAL_SWAY, createPropSpin, hitPropSpin, stepPropSpin, cagePropLights} from '../src/championship/presentation/ranchCageProps.js';

const Q = 4096, R = new URL('../', import.meta.url), CAGES = [[3, 'cage:dojo'], [4, 'cage:gym']];
const waiting = {moduleId: WAITING_ROOM_MODULE, slotIndex: PRODUCT_WAITING_ROOM_SLOT, instanceId: 'cage:waiting'};

/** The cage on the first free place of the board. */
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
const cageName = definition => CAGES.find(c => c[0] === definition)[1];
const request = (actor, id) => { actor.sequenceId = id; };

function ranch(definition, count, {tired = false} = {}) {
  const ground = grounds.get(definition), cage = cageName(definition), origin = ground.origin(cage), spots = [];
  const rng = createClockChannelRng({hour: 11, minute: 37, second: 0});
  for (let y = 0; y < 25; y++) for (let x = 0; x < 40; x++) {
    const at = [origin[0] + x * 8 + 4, origin[1] + y * 8 + 4];
    if (ground.readTerrain(at[0] >> 3, at[1] >> 3) !== 1 && ground.cageAt(...at)?.instanceId === cage) spots.push(at);
  }
  const partners = Array.from({length: count}, (_, slot) => {
    let profile = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(120), rng})));
    Object.assign(profile.fields, {'014': definition, '008': 20, '00c': tired ? 9999 : 0, '01c': 0, '18c': 100});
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

test('every station of the gym and the dojo is walkable floor and reachable from the whole of its cage', () => {
  for (const [definition, cage] of CAGES) {
    const ground = grounds.get(definition), origin = ground.origin(cage);
    for (const prop of RANCH_CAGE_PROPS[definition]) for (const s of prop.stations) {
      const at = [origin[0] + s.x, origin[1] + s.y];
      assert.notEqual(ground.readTerrain(Math.floor(at[0] / 8), Math.floor(at[1] / 8)), 1, `${prop.id} stands on a wall`);
      assert.equal(ground.cageAt(...at)?.instanceId, cage, prop.id);
      let from = 0, cut = 0;
      for (let y = 4; y < 200; y += 8) for (let x = 4; x < 320; x += 8) {
        const p = [origin[0] + x, origin[1] + y];
        if (ground.cageAt(...p)?.instanceId !== cage || ground.readTerrain(p[0] >> 3, p[1] >> 3) === 1) continue;
        from++; if (!ground.navigation.reachable(p, at)) cut++;
      }
      assert.ok(from > 200 && cut === 0, `${prop.id} cannot be reached from ${cut} of ${from} tiles`);
    }
  }
});

test('the floor table of a rebuilt cage closes only what its own furniture covers, never more than the odd tile', () => {
  const table = name => JSON.parse(fs.readFileSync(new URL(`src/data/championship/catalogs/${name}.json`, R), 'utf8'));
  const tiles = f => f.runs.flatMap(([n, owner, type]) => Array(n).fill(Boolean(owner) && type !== 1));
  const original = table('raising-ground.r1'), models = table('ranch-three-ground.r1');
  for (const definition of [3, 4, 30]) {
    const [was, now] = [original, models].map(t => t.fields.find(f => f.definitionIndex === definition)), before = tiles(was), after = tiles(now);
    assert.deepEqual([now.width, now.height, after.length], [was.width, was.height, before.length]);
    assert.ok(after.every((open, i) => !open || before[i]), `${definition} opens a wall`);
    assert.ok(before.filter((open, i) => open && !after[i]).length <= 2, `${definition} keeps the walls of furniture that is gone`);
    assert.ok(now.clearanceRuns.flatMap(([n, d]) => Array(n).fill(d)).every((d, i) => d > 0 === after[i]), `${definition} clearance`);
  }
});

test('every piece of furniture works: the partner arrives, does its routine, and goes back to idle', () => {
  for (const [definition] of CAGES) for (const prop of RANCH_CAGE_PROPS[definition]) {
    const world = ranch(definition, 1), [{actor}] = world.partners, routine = RANCH_CAGE_PROP_ROUTINE[prop.kind];
    const before = structuredClone(world.partners[0].profile.fields);
    assert.ok(startRanchCagePropUse(actor, prop, {ground: world.ground, actors: world.actors, request}), prop.id);
    let hits = 0, used = false, mounted = false, left = 0;
    for (let frame = 0; frame < 60 * 30 && !left; frame++) {
      world.step();
      const use = projectNativeRaisingActor(actor).propUse ?? null;
      if (use?.phase === 'USE') {
        used = true; hits = Math.max(hits, use.hits); mounted ||= Boolean(use.mount?.some(v => v !== 0));
        if (use.on && routine.beat) assert.equal(actor.sequenceId, routine.sequence, `${prop.id} moves while it runs`);
        if (use.on) assert.ok(prop.stations.some(s => s.face === actor.flipBits), `${prop.id} faces the thing`);
      } else if (used) left = frame;
    }
    assert.ok(used && left, `${prop.id} was used and left`);
    assert.ok(hits >= (routine.repeats ?? 8), `${prop.id}: ${hits} beats`);
    assert.equal(mounted, prop.stations.some(s => s.mount), `${prop.id} is drawn on the thing`);
    for (const key of ['0bc', '0c0', '0c4', '018', '178']) assert.equal(world.partners[0].profile.fields[key], before[key], `${prop.id} changes no stat ${key}`);
  }
});

test('one partner per machine, and a tired one only drinks', () => {
  const world = ranch(4, 6);
  for (let frame = 0; frame < 60 * 120; frame++) {
    world.step();
    const taken = world.actors.map(a => ranchCagePropUseOf(a)?.prop).filter(Boolean);
    assert.equal(new Set(taken).size, taken.length, `two on one machine: ${taken}`);
  }
  for (const [definition, cage] of CAGES) {
    const tired = ranch(definition, 1, {tired: true});
    for (let frame = 0; frame < 60 * 60; frame++) {
      tired.step();
      const use = ranchCagePropUseOf(tired.actors[0]);
      assert.ok(!use || use.kind === 'DRINK', `a tired partner trains: ${use?.kind}`);
    }
    for (const prop of RANCH_CAGE_PROPS[definition].filter(p => RANCH_CAGE_PROP_ROUTINE[p.kind].effort))
      assert.equal(callPartnerToCageProp(cage, prop.id, {ground: tired.ground, actors: tired.actors, request}), null, prop.id);
  }
});

test('a tap while everyone is busy is remembered: the nearest partner goes when it is done', () => {
  const world = ranch(4, 2), context = {ground: world.ground, actors: world.actors, request};
  for (const a of world.actors) Object.assign(a, {state: 9, activity: null, reactionTicks: 90});
  const slot = callPartnerToCageProp('cage:gym', 'treadmill-1', context), actor = world.actors[slot];
  assert.ok(actor); assert.equal(ranchCagePropUseOf(actor), null, 'it finishes first');
  assert.equal(callPartnerToCageProp('cage:gym', 'treadmill-1', context), slot, 'a second tap calls nobody else');
  assert.equal(world.actors.filter(a => a.propCall).length, 1);
  let frame = 0; while (ranchCagePropUseOf(actor)?.prop !== 'treadmill-1' && frame < 200) { world.step(); frame++; }
  assert.ok(frame > 60 && frame < 120, `set off after ${frame} frames`); assert.equal(actor.propCall, null);
  // Nobody free for too long: the call lapses.
  const busy = ranch(4, 1), [sleeper] = busy.actors; Object.assign(sleeper, {state: 9, activity: null, reactionTicks: 9999});
  callPartnerToCageProp('cage:gym', 'bag', {ground: busy.ground, actors: busy.actors, request}); assert.ok(sleeper.propCall);
  for (let i = 0; i < RANCH_CAGE_PROP_CALL_FRAMES + 1; i++) busy.step();
  assert.equal(sleeper.propCall, null);
});

test('a remembered tap does not outlast sleep, and a sleeper does not keep the thing from a partner that can come', () => {
  const world = ranch(4, 2), context = {ground: world.ground, actors: world.actors, request};
  for (const a of world.actors) Object.assign(a, {state: 9, activity: null, reactionTicks: 9999});
  const sleeper = world.actors[callPartnerToCageProp('cage:gym', 'bag', context)], other = world.actors.find(a => a !== sleeper);
  assert.ok(sleeper.propCall); sleeper.state = 4;
  assert.equal(callPartnerToCageProp('cage:gym', 'bag', context), other.poolSlot, 'the next tap calls the partner that is awake');
  world.step(); assert.equal(sleeper.propCall, null); assert.ok(other.propCall);
});

test('a training that is due comes before a tap', () => {
  const world = ranch(4, 1), [actor] = world.actors, context = {ground: world.ground, actors: world.actors, request};
  actor.trainingPending = true;
  assert.equal(callPartnerToCageProp('cage:gym', 'bag', context), null); assert.equal(ranchCagePropUseOf(actor), null);
  actor.trainingPending = false;
  assert.equal(callPartnerToCageProp('cage:gym', 'bag', context), actor.poolSlot);
});

test('a partner at the furniture takes its medicine, and the use ends', () => {
  const world = ranch(4, 1), [partner] = world.partners, {actor} = partner, bag = RANCH_CAGE_PROPS[4].find(p => p.id === 'bag');
  assert.ok(startRanchCagePropUse(actor, bag, {ground: world.ground, actors: world.actors, request}));
  for (let i = 0; i < 60 * 30 && ranchCagePropUseOf(actor)?.phase !== 'USE'; i++) world.step();
  assert.equal(actor.state, 9);
  const profile = structuredClone(partner.profile); profile.fields['134'] = 1; request(actor, 2);
  const result = treatNativeRaisingActor(actor, profile, 0, {foods: [], ground: world.ground, rng: {next: () => 0}});
  assert.equal(result.applied, true); assert.equal(actor.state, 20); assert.equal(actor.sequenceId, 0, 'it stands still for it'); assert.equal(ranchCagePropUseOf(actor), null);
  // Any other reaction still ignores it, as the original does.
  Object.assign(actor, {state: 9, activity: null, propUse: null});
  assert.equal(treatNativeRaisingActor(actor, profile, 0, {foods: [], ground: world.ground, rng: {next: () => 0}}).applied, false);
});

test('in the app that medicine is used up exactly once', async () => {
  const read = p => JSON.parse(fs.readFileSync(new URL(p, R), 'utf8')), data = new Map();
  const storage = {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k)};
  const create = () => createChampionshipStandaloneApp({storage, productEconomy: true, catalog: read('src/data/championship/catalogs/creature-species.r1.json'),
    cages: read('docs/contracts/championship/raising-home-presentation.v1.json').cages, rngClock: () => ({hour: 12, minute: 34, second: 56})});
  let app = create(); await app.newGame(); const id = app.getRaisingInstances()[0].instanceId;
  for (let i = 0; i < 4; i++) { app.touchRaisingEgg(id); app.advanceNaturalClock({frames: 1}); }
  for (let i = 0; i < 4; i++) app.advanceNaturalClock({frames: 120});
  app.save(); await app.dispose();
  const [key, json] = [...data][0], save = JSON.parse(json);
  save.creature.nativeProfile.fields['134'] = 1; save.shop.quantities[2] = 2; data.set(key, JSON.stringify(save));
  app = create(); await app.continueGame();
  let at = null; for (let i = 0; i < 60 * 120 && at?.phase !== 'USE'; i++) { app.advanceNaturalClock({frames: 1}); at = app.getRaisingActorFrame(id).propUse; }
  assert.equal(at?.phase, 'USE', 'the partner is at the furniture'); assert.equal(app.getRaisingActorFrame(id).state, 9);
  const result = app.treatRaisingResident(id, 0); assert.equal(result.applied, true); assert.equal(result.consumed, true);
  assert.equal(app.treatRaisingResident(id, 0).consumed, false);
  app.save(); assert.equal(JSON.parse(data.get(key)).shop.quantities[2], 1); await app.dispose();
});

test('a partner that rides a cleaning robot is left on it, by a tap and by its own choice', () => {
  const world = ranch(4, 1), [actor] = world.actors, context = {ground: world.ground, actors: world.actors, request};
  actor.autoCareRide = true;
  assert.equal(callPartnerToCageProp('cage:gym', 'bag', context), null);
  for (let i = 0; i < 60 * 30; i++) { world.step(); assert.equal(ranchCagePropUseOf(actor), null); }
  actor.autoCareRide = false;
  let used = false; for (let i = 0; i < 60 * 30 && !used; i++) { world.step(); used = ranchCagePropUseOf(actor) !== null; }
  assert.ok(used, 'back on its feet it goes');
});

test('the rival sways inside its limit and calms down; the dummy whirls and ends as it was built', () => {
  const sway = createBagSwing(); let peak = 0;
  hitBagSwing(sway, 1, RANCH_RIVAL_SWAY);
  for (let i = 0; i < 60 * 5; i++) { stepBagSwing(sway, 1 / 60, RANCH_RIVAL_SWAY); peak = Math.max(peak, Math.abs(sway.angle)); assert.ok(Math.abs(sway.angle) <= RANCH_RIVAL_SWAY.limit + 1e-9); }
  assert.ok(peak > .1, `peak ${peak}`); assert.ok(Math.abs(sway.angle) < .004);
  const spin = createPropSpin(); let far = 0;
  for (let blow = 0; blow < 3; blow++) { hitPropSpin(spin, 1); for (let i = 0; i < 66; i++) { stepPropSpin(spin, 1 / 60); far = Math.max(far, spin.angle); } }
  for (let i = 0; i < 60 * 8; i++) stepPropSpin(spin, 1 / 60);
  assert.ok(far > Math.PI * 2, `turned ${far}`);
  assert.deepEqual(spin, {angle: 0, speed: 0, goal: 0});
});

test('the models carry one moving part for every piece the game moves', () => {
  const MOVES = {BAG: 'bag', DUMMY: 'spin', RIVAL: 'sway', DRUM: 'drum', RUN: 'belt', BIKE: 'wheel'};
  for (const [definition, id] of [[3, 'field_cm04_01'], [4, 'field_cm05_01']]) {
    const b = fs.readFileSync(new URL(`assets/production/cage/three-20261021/${id}.glb`, R)), g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
    assert.equal(g.nodes[0].name, `${id}-runtime-static`); assert.equal(isCosmeticPropsMesh({name: g.nodes[0].name}), false);
    for (const node of g.nodes.slice(1)) assert.ok(isCosmeticPropsMesh({name: node.name}), node.name);
    const parts = new Map(g.nodes.filter(n => n.extras?.cageProp && n.extras.cageProp !== 'glow').map(n => [n.extras.propId ?? n.extras.cageProp, n.extras]));
    const moving = RANCH_CAGE_PROPS[definition].filter(p => MOVES[p.kind]);
    for (const p of moving) assert.equal(parts.get(p.id)?.cageProp, MOVES[p.kind], p.id);
    assert.equal(parts.size, moving.length);
    for (const [name, extras] of parts) if (extras.cageProp === 'belt') assert.ok(extras.pitch > .05 && extras.pitch < .3, name);
    assert.ok(cagePropLights(g.nodes.find(n => n.extras?.cageLights).extras.cageLights).length >= 3);
  }
});
