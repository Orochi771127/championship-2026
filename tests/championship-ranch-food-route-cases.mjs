// RANCH_FOOD_ROUTE (2026-12-10, Owner: 「牧場裡的夥伴都不太吃肉跟維他命了」): a hungry partner walks round a cage's
// fences and props to the food on its own board. A straight walk stopped at the first obstacle, and the partner
// chose the same food again and again without ever eating (a quarter of hungry walks in a six-map sweep).
import test from 'node:test';
import assert from 'node:assert/strict';
import {composeProductRanchGround} from '../src/championship/raising/nativeRaisingRanchRing.js';
import {PRODUCT_WAITING_ROOM_SLOT, PRODUCT_RANCH_GRID, legacyGrid100SlotToWorld as W} from '../src/championship/cage/productRanchGrid.js';
import {WAITING_ROOM_MODULE} from '../src/championship/cage/nativeRanchLayout.js';
import {listCageDefinitions} from '../src/championship/cage/cageCatalog.js';
import {createNativeRaisingActor, initializeNativeRaisingActor, stepNativeRaisingActor} from '../src/championship/raising/nativeRaisingActor.js';
import {nativeIndividualProfile, normalizeNativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {createNativeRaisingFood, stepNativeRaisingFood, reconcileNativeFoodReservations} from '../src/championship/raising/nativeRaisingFood.js';
import {separateNativeRaisingGroundActors} from '../src/championship/raising/nativeGroundSpacing.js';
import {createClockChannelRng} from '../src/championship/battle/battleRngChannel.js';
import {REALTIME_TRAINING_POLICY} from '../src/championship/raising/productTrainingPolicy.js';
import {takeAgeUnits, realtimeAgeRate, REALTIME_FOOD_UNITS_PER_SECOND} from '../src/championship/time/realtimeClock.js';

const Q = 4096;
function groundWith(definitionIndex) {
  return composeProductRanchGround({layoutVersion: PRODUCT_RANCH_GRID, unlockedSlots: Array.from({length: 100}, (_, i) => i),
    placements: [{moduleId: WAITING_ROOM_MODULE, slotIndex: PRODUCT_WAITING_ROOM_SLOT, instanceId: 'cage:waiting'},
      {moduleId: listCageDefinitions()[definitionIndex].moduleId, slotIndex: W(10), instanceId: 'cage:a'}]});
}
function feed(ground, at, meatAt, frames) {
  const rng = createClockChannelRng({hour: 11, minute: 37, second: 0}), age = new Map(), placement = ground.placement('cage:a');
  let profile = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(120), rng})));
  Object.assign(profile.fields, {'014': placement.definitionIndex, '008': 5, '00c': 0, '174': 0, '170': 0, '18c': 100});
  profile = normalizeNativeIndividualProfile(profile);
  const actor = createNativeRaisingActor(profile, 0); actor.cageInstanceId = 'cage:a'; actor.id = 'p0';
  initializeNativeRaisingActor(actor, profile, [at[0] * Q, at[1] * Q, 0], placement.definitionIndex, rng);
  const foods = [createNativeRaisingFood({slot: 0, cageDefinitionIndex: placement.definitionIndex, cageInstanceId: 'cage:a', positionQ12: [meatAt[0] * Q, meatAt[1] * Q, 0], protein: false})];
  const actors = [actor], start = profile.fields['008'];
  for (let frame = 1; frame <= frames; frame++) {
    const foodAge = takeAgeUnits(age, 'food', REALTIME_FOOD_UNITS_PER_SECOND / 60), signals = new Map();
    for (const food of foods) { const r = stepNativeRaisingFood(food, foodAge); if (r.search || r.landed) signals.set('cage:a', {search: r.search, landed: r.landed}); }
    reconcileNativeFoodReservations(actors, foods);
    const ageDelta = takeAgeUnits(age, 'p0', realtimeAgeRate(nativeHuntSpeciesByIndex(120).generation) / 60);
    const result = stepNativeRaisingActor(actor, profile, {ageDelta, rng, feeding: {ground, foods, signals, actors, ranchAvoidance: true},
      lifecycle: {rank: 9, minute: 697, season: 0, training: REALTIME_TRAINING_POLICY, trainingBonus: null, capacityBonusG: 0, syncLevel: null, openEvolution: null,
        overdrive: null, growthBonusPercent: 0, onJoin: () => {}, getResidents: () => [profile], roster: [120], residents: [profile], wasteCount: 0, rottenFoodCount: 0, spawnWaste: () => false}});
    if (result.changed) profile = result.profile;
    reconcileNativeFoodReservations(actors, foods);
    separateNativeRaisingGroundActors(actors, ground);
    if (profile.fields['008'] > start) return {ateAt: frame, meatLeft: foods[0].present ? foods[0].remaining : 0};
  }
  return {ateAt: null, meatLeft: foods[0].remaining};
}

// The ice field since its remake (2026-12-23): a rock lies between these two spots.
test('a hungry partner walks round an obstacle in its own cage and eats the meat (RANCH_FOOD_ROUTE)', () => {
  const result = feed(groundWith(20), [1276, 732], [1380, 724], 1800);
  assert.ok(result.ateAt !== null, `the partner never reached the meat: ${JSON.stringify(result)}`);
  assert.ok(result.meatLeft < 16);
});

test('the ranch food route is null on a clear straight line and goes round a blocked one (RANCH_FOOD_ROUTE)', () => {
  const ground = groundWith(20);
  assert.equal(typeof ground.navigation.route, 'function');
  assert.equal(ground.navigation.route([1228, 828], [1232, 828]), null, 'an open walk stays a straight walk');
  const route = ground.navigation.route([1276, 732], [1380, 724]);
  assert.ok(Array.isArray(route) && route.length > 1, 'the blocked walk gets waypoints');
});
