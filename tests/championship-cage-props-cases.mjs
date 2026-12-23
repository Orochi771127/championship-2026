// CAGE_PROPS_20261222 (Owner 2026-12-22: 「小健身房的沙包是可以打擊的然後會動」): partners use their cage's
// furniture, the bag swings when a blow lands, and the two rebuilt cages keep their walk data and support plane.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {composeProductRanchGround} from '../src/championship/raising/nativeRaisingRanchRing.js';
import {PRODUCT_WAITING_ROOM_SLOT, PRODUCT_RANCH_GRID, legacyGrid100SlotToWorld as W} from '../src/championship/cage/productRanchGrid.js';
import {WAITING_ROOM_MODULE} from '../src/championship/cage/nativeRanchLayout.js';
import {listCageDefinitions} from '../src/championship/cage/cageCatalog.js';
import {createNativeRaisingActor, initializeNativeRaisingActor, stepNativeRaisingActor, projectNativeRaisingActor, enterNativeRaisingCage, beginNativeRaisingStroke, holdNativeRaisingActorForGreeting} from '../src/championship/raising/nativeRaisingActor.js';
import {nativeIndividualProfile, normalizeNativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {createClockChannelRng} from '../src/championship/battle/battleRngChannel.js';
import {separateNativeRaisingGroundActors} from '../src/championship/raising/nativeGroundSpacing.js';
import {nativeRaisingHandAdmission} from '../src/championship/raising/nativeRaisingHand.js';
import {RANCH_CAGE_PROPS, RANCH_CAGE_PROP_ROUTINE, ranchCagePropUseOf, startRanchCagePropUse, callPartnerToCageProp} from '../src/championship/raising/ranchCagePropUse.js';
import {REALTIME_TRAINING_POLICY} from '../src/championship/raising/productTrainingPolicy.js';
import {isCosmeticPropsMesh} from '../src/championship/presentation/ranchPhysicalSupport.js';
import {ranchViewProjection} from '../src/championship/presentation/ranchThreeCoordinates.js';
import {stepBagSwing, createBagSwing, hitBagSwing, nudgeBagSwing, cagePropLights, ranchCageGlow, RANCH_BAG_SWING} from '../src/championship/presentation/ranchCageProps.js';

const Q = 4096, R = new URL('../', import.meta.url);
const ground = composeProductRanchGround({layoutVersion: PRODUCT_RANCH_GRID, unlockedSlots: Array.from({length: 100}, (_, i) => i),
  placements: [{moduleId: WAITING_ROOM_MODULE, slotIndex: PRODUCT_WAITING_ROOM_SLOT, instanceId: 'cage:waiting'},
    {moduleId: listCageDefinitions()[30].moduleId, slotIndex: W(10), instanceId: 'cage:gym'}]});

function ranch(cage, count, {avoid = true, tired = false} = {}) {
  const rng = createClockChannelRng({hour: 11, minute: 37, second: 0}), placement = ground.placement(cage), origin = ground.origin(cage);
  const spots = [];
  for (let y = 0; y < 25; y++) for (let x = 0; x < 30; x++) {
    const at = [origin[0] + x * 8 + 4, origin[1] + y * 8 + 4];
    if (ground.readTerrain(at[0] >> 3, at[1] >> 3) !== 1 && ground.cageAt(...at)?.instanceId === cage) spots.push(at);
  }
  const partners = Array.from({length: count}, (_, slot) => {
    let profile = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(120), rng})));
    Object.assign(profile.fields, {'014': placement.definitionIndex, '008': 20, '00c': tired ? 9999 : 0, '01c': 0, '18c': 100});
    profile = normalizeNativeIndividualProfile(profile);
    const actor = createNativeRaisingActor(profile, slot); actor.cageInstanceId = cage;
    const at = spots[Math.floor((slot + .5) / count * spots.length)];
    initializeNativeRaisingActor(actor, profile, [at[0] * Q, at[1] * Q, 0], placement.definitionIndex, rng);
    return {actor, profile};
  });
  const actors = partners.map(p => p.actor);
  return {partners, actors, origin, step() {
    for (const p of partners) {
      const result = stepNativeRaisingActor(p.actor, p.profile, {ageDelta: 0, rng, feeding: {ground, foods: [], signals: new Map(), actors, ranchAvoidance: avoid}});
      if (result.changed) p.profile = result.profile;
    }
    separateNativeRaisingGroundActors(actors, ground);
  }};
}

test('every station is walkable floor of its own cage and reachable from everywhere in it', () => {
  for (const [definition, cage] of [[30, 'cage:gym'], [35, 'cage:waiting']]) {
    const origin = ground.origin(cage);
    for (const prop of RANCH_CAGE_PROPS[definition]) for (const s of prop.stations) {
      const at = [origin[0] + s.x, origin[1] + s.y];
      assert.notEqual(ground.readTerrain(Math.floor(at[0] / 8), Math.floor(at[1] / 8)), 1, `${prop.id} stands on a wall`);
      assert.equal(ground.cageAt(...at)?.instanceId, cage);
      let from = 0;
      for (let y = 4; y < 200; y += 8) for (let x = 4; x < 240; x += 8) {
        const p = [origin[0] + x, origin[1] + y];
        if (ground.cageAt(...p)?.instanceId !== cage || ground.readTerrain(p[0] >> 3, p[1] >> 3) === 1) continue;
        from++; assert.ok(ground.navigation.reachable(p, at), `${prop.id} cannot be reached from ${x},${y}`);
      }
      assert.ok(from > 20);
    }
  }
});

test('a partner in the small gym walks to the bag, faces it and lands three blows', () => {
  const world = ranch('cage:gym', 1), [{actor}] = world.partners;
  let hits = 0, visits = 0, was = null;
  for (let frame = 0; frame < 60 * 180; frame++) {
    world.step();
    const use = projectNativeRaisingActor(actor).propUse ?? null;
    if (use?.phase === 'USE' && was?.phase !== 'USE') visits++;
    if (use?.phase === 'USE') {
      if (use.hits > (was?.hits ?? 0)) {
        hits++;
        assert.equal(actor.sequenceId, 7, 'the blow lands on the attack drawing');
        const x = actor.positionQ12[0] / Q - world.origin[0];
        assert.equal(actor.flipBits, x < 52 ? 1 : 0, 'the partner faces the bag');
      }
      assert.ok(use.hits <= RANCH_CAGE_PROP_ROUTINE.BAG.repeats);
    }
    was = use;
  }
  assert.ok(visits >= 2 && visits <= 5, `visits in three minutes: ${visits}`);
  assert.ok(hits >= visits * 3 - 3, `${hits} blows in ${visits} visits`);
});

test('nobody rests on the logo in the middle of the waiting room', () => {
  for (const {id, stations} of RANCH_CAGE_PROPS[35]) for (const s of stations)
    assert.ok(s.x < 60 || s.x > 180 || s.y < 76 || s.y > 146, `${id} covers the logo`);
});

test('partners in the waiting room rest and drink, one at each place', () => {
  const world = ranch('cage:waiting', 6), kinds = new Set();
  for (let frame = 0; frame < 60 * 60; frame++) {
    world.step();
    const seen = new Set();
    for (const actor of world.actors) {
      const use = ranchCagePropUseOf(actor);
      if (!use) continue;
      assert.ok(!seen.has(use.prop), `two partners at ${use.prop}`); seen.add(use.prop);
      if (use.phase === 'USE') kinds.add(use.kind);
    }
  }
  assert.deepEqual([...kinds].sort(), ['DRINK', 'REST']);
});

test('furniture is a small part of the day, and a training that is due does not close the waiting room', () => {
  // A battle or hunt marks every partner due; the waiting room never trains, so the mark stays there.
  for (const due of [false, true]) {
    const world = ranch('cage:waiting', 3); let busy = 0, uses = 0; const was = new Set(), frames = 60 * 60 * 4;
    if (due) for (const actor of world.actors) actor.trainingPending = true;
    for (let frame = 0; frame < frames; frame++) {
      world.step();
      for (const actor of world.actors) {
        if (!ranchCagePropUseOf(actor)) { was.delete(actor); continue; }
        busy++; if (!was.has(actor)) { was.add(actor); uses++; }
      }
    }
    assert.ok(uses >= 6, `${uses} uses, due: ${due}`);
    assert.ok(busy / frames / 3 < .3, `share ${busy / frames / 3}`);
    if (due) assert.ok(world.actors.every(actor => actor.trainingPending), 'the training still waits for a cage that trains');
  }
  const gym = ranch('cage:gym', 1); gym.actors[0].trainingPending = true;
  for (let frame = 0; frame < 60 * 60; frame++) { gym.step(); assert.equal(ranchCagePropUseOf(gym.actors[0]), null, 'in the gym the training goes first'); }
});

// CAGE_USE_TRAINS_20261223 (Owner 2026-12-23): the cage's training comes with a finished use of its furniture.
test('in the real game a finished use trains: the first after moving in, a tapped one after 5 minutes, one of its own after 10', () => {
  const minutes = 60 * 60;
  /** Lives for some minutes; `tap(frame)` true = the player taps the bag. The frames of every training and of every finished use. */
  function live({frames, entered = false, tap = () => false, count = 1}) {
    const world = ranch('cage:gym', count), rng = createClockChannelRng({hour: 11, minute: 37, second: 0}), out = {trained: [], used: 0, rows: 0}, last = new Map();
    if (entered) for (const actor of world.actors) actor.trainingEntered = true;
    for (let frame = 1; frame <= frames; frame++) {
      if (tap(frame)) callPartnerToCageProp('cage:gym', 'bag', {ground, actors: world.actors, request: (a, id) => { a.sequenceId = id; }});
      for (const p of world.partners) {
        const before = p.actor.state;
        const result = stepNativeRaisingActor(p.actor, p.profile, {ageDelta: 0, rng, feeding: {ground, foods: [], signals: new Map(), actors: world.actors, ranchAvoidance: true},
          lifecycle: {rank: 9, minute: 697, season: 0, training: REALTIME_TRAINING_POLICY, trainingBonus: null, capacityBonusG: 0, syncLevel: () => 0, openEvolution: null, overdrive: null,
            growthBonusPercent: 0, onJoin: () => {}, getResidents: () => world.partners.map(q => q.profile), roster: [120], residents: world.partners.map(q => q.profile), wasteCount: 0, rottenFoodCount: 0, spawnWaste: () => false}});
        if (result.changed) p.profile = result.profile;
        // Kept fresh: this test is about the clock, not about tired partners.
        p.profile = structuredClone(p.profile); Object.assign(p.profile.fields, {'050': p.profile.fields['058'], '00c': 0, '040': 0, '134': 0, '138': 0, '13c': 0});
        const use = ranchCagePropUseOf(p.actor); if (!use && last.get(p)?.phase === 'USE') out.used++; last.set(p, use && {phase: use.phase});
        if (p.actor.state === 11 && before !== 11) { out.trained.push(frame); out.byUse = before === 9; }
      }
      separateNativeRaisingGroundActors(world.actors, ground);
    }
    return out;
  }
  const alone = live({frames: 22 * minutes, entered: true});
  assert.ok(alone.trained.length === 3 && alone.byUse, `alone: ${alone.trained}`);
  assert.ok(alone.trained[0] < 1 * minutes, 'soon after it moved in');
  assert.ok(alone.trained.slice(1).every((at, i) => at - alone.trained[i] >= 10 * minutes && at - alone.trained[i] < 11 * minutes), `10 minutes apart: ${alone.trained}`);
  assert.ok(alone.used > 12, `in between it only plays: ${alone.used}`);
  const tapped = live({frames: 11 * minutes, tap: frame => frame % 600 === 300});
  assert.ok(tapped.trained.length === 3 && tapped.trained[0] < 1 * minutes, `tapped: ${tapped.trained}`);
  assert.ok(tapped.trained.slice(1).every((at, i) => at - tapped.trained[i] >= 5 * minutes && at - tapped.trained[i] < 6 * minutes), `5 minutes apart: ${tapped.trained}`);
  const waiting = live({frames: 9 * minutes});
  assert.equal(waiting.trained.length, 0, 'a partner found in its cage waits its 10 minutes, or for the player');
  const crowd = live({frames: 4 * minutes, entered: true, count: 4});
  assert.equal(crowd.trained.length, 4, `four at one bag: everyone gets its first training: ${crowd.trained}`);
});

test('a tap calls the partner whose clock has run out, and counts for the one that is at the bag already', () => {
  const world = ranch('cage:gym', 2), request = (a, id) => { a.sequenceId = id; }, context = {ground, actors: world.actors, request};
  const bag = RANCH_CAGE_PROPS[30].find(p => p.id === 'bag'), [near, far] = world.actors.slice().sort((a, b) => {
    const d = c => Math.hypot(c.positionQ12[0] / Q - world.origin[0] - bag.stations[0].x, c.positionQ12[1] / Q - world.origin[1] - bag.stations[0].y); return d(a) - d(b); });
  near.trainingCooldown = 500;
  assert.equal(callPartnerToCageProp('cage:gym', 'bag', context), far.poolSlot);
  assert.equal(far.propUse.called, true);
  const own = ranch('cage:gym', 1), [actor] = own.actors, there = {ground, actors: own.actors, request};
  assert.ok(startRanchCagePropUse(actor, bag, there)); assert.equal(actor.propUse.called, false);
  assert.equal(callPartnerToCageProp('cage:gym', 'bag', there), null, 'nobody else can come');
  assert.equal(actor.propUse.called, true);
});

test('a tap is kept for a partner that is busy at other furniture: it goes there afterwards', () => {
  const world = ranch('cage:waiting', 1), [actor] = world.actors, context = {ground, actors: world.actors, request: (a, id) => { a.sequenceId = id; }};
  assert.ok(startRanchCagePropUse(actor, RANCH_CAGE_PROPS[35].find(p => p.id === 'cushion-0'), context));
  assert.equal(callPartnerToCageProp('cage:waiting', 'dispenser', context), actor.poolSlot, 'the tap is taken');
  const seen = new Set(); let went = false;
  for (let frame = 0; frame < 60 * 60 && !went; frame++) { world.step(); const use = ranchCagePropUseOf(actor); if (use) seen.add(use.prop + ':' + use.phase); went = use?.prop === 'dispenser'; }
  assert.ok(seen.has('cushion-0:USE'), 'first it finishes what it does');
  assert.ok(went && actor.propUse.called, [...seen].join(' '));
  assert.equal(actor.propCall, null);
});

test('moving in trains nothing by itself; it makes the next use count, and carrying to and fro earns nothing extra', () => {
  const world = ranch('cage:gym', 1), [{actor, profile}] = world.partners, rng = createClockChannelRng({hour: 11, minute: 37, second: 0}), move = previousDefinition => enterNativeRaisingCage(actor, profile, {previousDefinition, ground, season: 0, trainingCooldown: true}, rng);
  Object.assign(actor, {trainingDwell: 900, trainingWait: 50, trainingEntered: false, trainingCooldown: 0});
  move(35);
  assert.deepEqual([actor.trainingPending, actor.trainingEntered, actor.trainingDwell, actor.trainingWait], [false, true, 0, 0]);
  actor.trainingCooldown = 700;
  for (let i = 0; i < 6; i++) { actor.trainingEntered = false; move(35); assert.deepEqual([actor.trainingPending, actor.trainingEntered, actor.trainingCooldown], [false, true, 700], 'the 5 minutes go on'); }
  Object.assign(actor, {trainingEntered: false, trainingDwell: 900}); move(30);
  assert.deepEqual([actor.trainingEntered, actor.trainingDwell], [false, 900], 'put back into its own cage: nothing changes');
  const text = fs.readFileSync(new URL('src/championship/raising/nativeRaisingActor.js', R), 'utf8');
  assert.match(text, /enterNativeRaisingCage\(actor,p,\{previousDefinition:actor\.previousCageDefinition,ground,season,trainingCooldown:realtime\}/, 'a hand drop on the real-time ranch goes by this rule');
});

test('a weak partner in a cage with nothing but effort still trains, after the wait', () => {
  const minutes = 60 * 60, world = ranch('cage:gym', 1), [p] = world.partners, rng = createClockChannelRng({hour: 11, minute: 37, second: 0}); let trained = 0;
  p.actor.trainingEntered = true;
  for (let frame = 1; frame <= 3 * minutes && !trained; frame++) {
    p.profile = structuredClone(p.profile); Object.assign(p.profile.fields, {'050': Math.trunc(p.profile.fields['058'] * .18), '00c': 0, '040': 0, '134': 0, '138': 0, '13c': 0});
    const result = stepNativeRaisingActor(p.actor, p.profile, {ageDelta: 0, rng, feeding: {ground, foods: [], signals: new Map(), actors: world.actors, ranchAvoidance: true},
      lifecycle: {rank: 9, minute: 697, season: 0, training: REALTIME_TRAINING_POLICY, trainingBonus: null, capacityBonusG: 0, syncLevel: () => 0, openEvolution: null, overdrive: null,
        growthBonusPercent: 0, onJoin: () => {}, getResidents: () => [p.profile], roster: [120], residents: [p.profile], wasteCount: 0, rottenFoodCount: 0, spawnWaste: () => false}});
    if (result.changed) p.profile = result.profile;
    assert.equal(ranchCagePropUseOf(p.actor), null, 'it leaves the bag alone');
    if (p.actor.state === 11) trained = frame;
  }
  assert.ok(trained > 1 * minutes, `trained at ${trained}`);
});

test('the bag answers a tap once the guided session is over, and its lamps cast no shade', () => {
  const presenter = fs.readFileSync(new URL('src/championship/presentation/intRh2/createRaisingFieldPixiPresentation.js', R), 'utf8');
  // The checkpoint object outlives the guided session, so a null test would keep the bag dead for every ordinary player.
  assert.match(presenter, /completed\.tool==='hand'\)&&freePlay\(source\.getFrame\(\)\)\)\s+tapCageProp\(/);
  // On a phone a partner beside the bag has a touch area wider than its body: there the bag wins, and looking pushes nothing.
  assert.match(presenter, /if\(!getSelectedTool\(\)&&freePlay\(source\.getFrame\(\)\)&&meansCageProp\(entry,event\.global\)\)return;\s+event\.stopPropagation\(\);/);
  assert.match(fs.readFileSync(new URL('src/championship/presentation/ranchCageProps.js', R), 'utf8'), /if \(!still && !look\) \{/);
  const scene = fs.readFileSync(new URL('src/championship/presentation/ranchThreeScene.js', R), 'utf8');
  assert.match(scene, /cageProps\.withoutLamps\(\(\)=>sunShade\.build\(\)\)/);
});

test('a tired partner leaves the bag alone, and the original board never uses furniture', () => {
  const tired = ranch('cage:gym', 1, {tired: true}), plain = ranch('cage:gym', 1, {avoid: false});
  for (let frame = 0; frame < 60 * 40; frame++) { tired.step(); plain.step();
    assert.equal(ranchCagePropUseOf(tired.actors[0]), null); assert.equal(plain.actors[0].propUse ?? null, null); }
});

test('a stroke ends the use at once and frees the place; a greeting does not break it', () => {
  const world = ranch('cage:gym', 2), [a, b] = world.partners;
  const request = (actor, id) => { actor.sequenceId = id; };
  assert.ok(startRanchCagePropUse(a.actor, RANCH_CAGE_PROPS[30][0], {ground, actors: world.actors, request}));
  assert.equal(startRanchCagePropUse(b.actor, RANCH_CAGE_PROPS[30][0], {ground, actors: world.actors, request}), false, 'one at a time');
  assert.equal(holdNativeRaisingActorForGreeting(a.actor, b.actor.positionQ12, 30), false);
  assert.ok(beginNativeRaisingStroke(a.actor, a.profile, {foods: [], rng: {next: () => 0}}));
  assert.equal(ranchCagePropUseOf(a.actor), null);
  assert.equal(projectNativeRaisingActor(a.actor).propUse, null);
  assert.ok(startRanchCagePropUse(b.actor, RANCH_CAGE_PROPS[30][0], {ground, actors: world.actors, request}));
});

test('a partner can be petted in the middle of a use, but not in the middle of an activity of its own', () => {
  const world = ranch('cage:gym', 1), [{actor, profile}] = world.partners;
  assert.ok(startRanchCagePropUse(actor, RANCH_CAGE_PROPS[30][0], {ground, actors: world.actors, request: (a, id) => { a.sequenceId = id; }}));
  for (let frame = 0; frame < 60 * 15 && ranchCagePropUseOf(actor)?.phase !== 'USE'; frame++) world.step();
  assert.equal(actor.state, 9);
  assert.equal(nativeRaisingHandAdmission(actor, 0x7f), true);
  assert.equal(nativeRaisingHandAdmission({...actor, propUse: null}, 0x7f), false, 'other activities keep the original table');
  assert.ok(beginNativeRaisingStroke(actor, profile, {foods: [], rng: {next: () => 0}}));
  assert.equal(actor.state, 8); assert.equal(ranchCagePropUseOf(actor), null);
});

test('the care robots do not pick up a partner that is using furniture', () => {
  const app = fs.readFileSync(new URL('src/championship/app/championshipStandaloneApp.js', R), 'utf8');
  assert.match(app, /busy:[^}]*ranchCagePropUseOf\(a\)!==null\}/);
});

test('a tap on the bag calls the nearest free partner of that cage, one at a time', () => {
  const world = ranch('cage:gym', 2), context = {ground, actors: world.actors, request: (actor, id) => { actor.sequenceId = id; }};
  assert.equal(callPartnerToCageProp('cage:waiting', 'bag', context), null, 'the waiting room has no bag');
  const slot = callPartnerToCageProp('cage:gym', 'bag', context);
  assert.ok(ranchCagePropUseOf(world.actors[slot]));
  assert.equal(callPartnerToCageProp('cage:gym', 'bag', context), null, 'the bag is taken');
  let hits = 0;
  for (let frame = 0; frame < 60 * 15 && hits < 3; frame++) { world.step(); hits = Math.max(hits, ranchCagePropUseOf(world.actors[slot])?.hits ?? 0); }
  assert.equal(hits, 3);
  const nudged = createBagSwing(); nudgeBagSwing(nudged, -1); stepBagSwing(nudged, .05); assert.ok(nudged.angle < 0);
});

test('the bag swings away from the blow, stays inside its frame and comes to rest', () => {
  const swing = createBagSwing();
  hitBagSwing(swing, 1);
  let peak = 0, first = 0;
  for (let i = 0; i < 60 * 8; i++) { stepBagSwing(swing, 1 / 60); if (!first && Math.abs(swing.angle) > .01) first = Math.sign(swing.angle); peak = Math.max(peak, Math.abs(swing.angle)); }
  assert.equal(first, 1);
  assert.ok(peak > .12 && peak <= RANCH_BAG_SWING.limit, `peak ${peak}`);
  assert.ok(Math.abs(swing.angle) < .004, `still swinging: ${swing.angle}`);
  for (let i = 0; i < 40; i++) hitBagSwing(swing, 1);
  for (let i = 0; i < 60; i++) { stepBagSwing(swing, 1 / 60); assert.ok(Math.abs(swing.angle) <= RANCH_BAG_SWING.limit + 1e-9); }
});

test('lamps are lit from dusk to dawn only', () => {
  assert.equal(ranchCageGlow('DAY'), 0); assert.equal(ranchCageGlow(undefined), 0);
  assert.ok(ranchCageGlow('NIGHT') > ranchCageGlow('DUSK') && ranchCageGlow('DUSK') > 0);
});

test('both rebuilt cages carry their props apart from the ground, their lamps, and (gym) a bag that can turn', () => {
  const glb = f => { const b = fs.readFileSync(new URL(`assets/production/cage/three-20261021/${f}.glb`, R)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); };
  for (const [id, bag] of [['field_cm34_01', true], ['field_cm28_01', false]]) {
    const g = glb(id);
    assert.equal(g.nodes[0].name, `${id}-runtime-static`);
    assert.equal(isCosmeticPropsMesh({name: g.nodes[0].name}), false);
    for (const node of g.nodes.slice(1)) assert.ok(isCosmeticPropsMesh({name: node.name}), node.name);
    assert.ok(cagePropLights(g.nodes.find(n => n.extras?.cageLights).extras.cageLights).length >= 3);
    assert.equal(g.nodes.some(n => n.extras?.cageProp === 'bag'), bag);
    assert.ok(g.nodes.some(n => n.extras?.cageProp === 'glow'));
  }
});

test('whoever rests on furniture lies on top of it: its surface is the floor of the drawing, so its front cannot cover the partner', () => {
  const lift = ranchViewProjection().screenLift;
  // The waiting room's cushions are 0.103 high at the seam (Owner 2026-12-23: the partner was hidden by the cushion it sat on).
  const cushions = RANCH_CAGE_PROPS[35].filter(p => p.id.startsWith('cushion-'));
  assert.equal(cushions.length, 4);
  for (const {id, stations} of cushions) for (const s of stations) assert.ok(s.mount[2] / lift > .103, `${id} seats its partner on top`);
  // So does a heap of straw. The towel and the log have nothing under the partner's feet: there it stays on the ground.
  for (const [cage, props] of Object.entries(RANCH_CAGE_PROPS)) for (const p of props) for (const s of p.stations) {
    if (/^straw-\d$/.test(p.id) && p.kind === 'REST') assert.ok(s.mount?.[2] > 0, `${cage}/${p.id} is lain on`);
    if (p.id === 'towel' || p.id === 'log') assert.ok(!s.mount?.[2], `${cage}/${p.id} stays on the ground`);
  }
  // Everything a partner lies on carries a height; a bath is drawn lower instead.
  for (const [cage, props] of Object.entries(RANCH_CAGE_PROPS)) for (const p of props) if (p.kind === 'LIE' || p.kind === 'SCAN')
    for (const s of p.stations) assert.ok(s.mount?.[2] > 0, `${cage}/${p.id} has a surface to lie on`);
  const scene = fs.readFileSync(new URL('../src/championship/presentation/ranchThreeScene.js', import.meta.url), 'utf8');
  const view = fs.readFileSync(new URL('../src/championship/presentation/intRh2/createRaisingFieldPixiPresentation.js', import.meta.url), 'utf8');
  assert.match(scene, /const seat=Math\.max\(0,root\.threeSeatLift\?\?0\)\/view\.screenLift;\s+if\(seat>0\)uniforms\.uRanchFloor\.value\+=seat;/);
  assert.match(view, /entry\.propSeat = RANCH_CAGE_PROP_ROUTINE\[use\.kind\]\.rest === true;/);
  assert.match(view, /entry\.root\.threeSeatLift=away&&entry\.propSeat\?away\[2\]:0;/);
});
