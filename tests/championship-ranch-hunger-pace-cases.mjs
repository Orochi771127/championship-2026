// RANCH_HUNGER_PACE (Owner 2026-12-11 「還有維他命，飢餓速度要改成餓快一倍」): on the real-time ranch a partner from
// 成熟期 on gets hungry twice as fast. A meal holds 40 minutes (was 80), then a satiety point goes every 20 minutes
// (was 40). Meat and the protein capsule (the 維他命) fill the same satiety, so both are eaten twice as often.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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
import {takeAgeUnits, realtimeAgeRate, realtimeHungerScale, REALTIME_HUNGER_SCALE, REALTIME_FOOD_UNITS_PER_SECOND}
  from '../src/championship/time/realtimeClock.js';

const Q = 4096;
const firstOfGeneration = generation => {
  for (let i = 8; i < 400; i++) { try { if (nativeHuntSpeciesByIndex(i)?.generation === generation) return i; } catch {} }
  throw new Error(`no species of generation ${generation}`);
};
const ground = composeProductRanchGround({layoutVersion: PRODUCT_RANCH_GRID, unlockedSlots: Array.from({length: 100}, (_, i) => i),
  placements: [{moduleId: WAITING_ROOM_MODULE, slotIndex: PRODUCT_WAITING_ROOM_SLOT, instanceId: 'cage:waiting'},
    {moduleId: listCageDefinitions()[20].moduleId, slotIndex: W(10), instanceId: 'cage:a'}]});
const placement = ground.placement('cage:a');

function partner(speciesIndex, satiety, rng) {
  let profile = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(speciesIndex), rng})));
  Object.assign(profile.fields, {'014': placement.definitionIndex, '008': satiety, '00c': 0, '174': 0, '170': 0, '18c': 100});
  profile = normalizeNativeIndividualProfile(profile);
  const actor = createNativeRaisingActor(profile, 0); actor.cageInstanceId = 'cage:a'; actor.id = 'p0';
  initializeNativeRaisingActor(actor, profile, [1228 * Q, 828 * Q, 0], placement.definitionIndex, rng);
  return {profile, actor};
}
const lifecycle = (profile, speciesIndex, hungerScale) => ({rank: 9, minute: 697, season: 0, training: REALTIME_TRAINING_POLICY, trainingBonus: null,
  capacityBonusG: 0, syncLevel: null, openEvolution: null, overdrive: null, growthBonusPercent: 0, onJoin: () => {}, getResidents: () => [profile],
  roster: [speciesIndex], residents: [profile], wasteCount: 0, rottenFoodCount: 0, spawnWaste: () => false, hungerScale});

/** Real minutes, at the stage's real-time age rate, until a full partner loses its first satiety point (no food out). */
function minutesToFirstHunger(speciesIndex, hungerScale) {
  const rng = createClockChannelRng({hour: 11, minute: 37, second: 0});
  let {profile, actor} = partner(speciesIndex, nativeHuntSpeciesByIndex(speciesIndex).field1c, rng);
  const start = profile.fields['008'], secondsPerUnit = 1 / realtimeAgeRate(nativeHuntSpeciesByIndex(speciesIndex).generation);
  for (let units = 1; units <= 2000; units++) {
    const result = stepNativeRaisingActor(actor, profile, {ageDelta: 1, rng, feeding: {ground, foods: [], signals: new Map(), actors: [actor], ranchAvoidance: true},
      lifecycle: lifecycle(profile, speciesIndex, hungerScale)});
    if (result.changed) profile = result.profile;
    if (profile.fields['008'] < start) return units * secondsPerUnit / 60;
  }
  return null;
}

test('成熟期 and later get hungry twice as fast on real time; earlier stages keep their pace (RANCH_HUNGER_PACE)', () => {
  assert.deepEqual([...REALTIME_HUNGER_SCALE], [1, 1, 1, 1, 2, 2, 2]);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(realtimeHungerScale), [1, 1, 1, 1, 2, 2, 2]);
  for (const generation of [4, 5, 6]) {
    const species = firstOfGeneration(generation);
    const before = minutesToFirstHunger(species, null), after = minutesToFirstHunger(species, realtimeHungerScale);
    // A meal holds 80 min and a point goes after 40 more; now 40 + 20.
    assert.equal(Math.round(before), 120, `generation ${generation} before`);
    assert.equal(Math.round(after), 60, `generation ${generation} after`);
  }
  const young = firstOfGeneration(3);
  assert.equal(minutesToFirstHunger(young, realtimeHungerScale), minutesToFirstHunger(young, null), '成長期 is unchanged');
});

test('a hungry 成熟期 partner eats the protein capsule (維他命) as it eats meat (RANCH_HUNGER_PACE)', () => {
  const speciesIndex = firstOfGeneration(4), rng = createClockChannelRng({hour: 11, minute: 37, second: 0}), age = new Map();
  let {profile, actor} = partner(speciesIndex, 5, rng);
  const foods = [createNativeRaisingFood({slot: 0, cageDefinitionIndex: placement.definitionIndex, cageInstanceId: 'cage:a',
    positionQ12: [1324 * Q, 780 * Q, 0], protein: true})];
  const actors = [actor], start = profile.fields['008'];
  let ateAt = null;
  for (let frame = 1; frame <= 1800 && ateAt === null; frame++) {
    const foodAge = takeAgeUnits(age, 'food', REALTIME_FOOD_UNITS_PER_SECOND / 60), signals = new Map();
    for (const food of foods) { const r = stepNativeRaisingFood(food, foodAge); if (r.search || r.landed) signals.set('cage:a', {search: r.search, landed: r.landed}); }
    reconcileNativeFoodReservations(actors, foods);
    const ageDelta = takeAgeUnits(age, 'p0', realtimeAgeRate(4) / 60);
    const result = stepNativeRaisingActor(actor, profile, {ageDelta, rng, feeding: {ground, foods, signals, actors, ranchAvoidance: true},
      lifecycle: lifecycle(profile, speciesIndex, realtimeHungerScale)});
    if (result.changed) profile = result.profile;
    reconcileNativeFoodReservations(actors, foods);
    separateNativeRaisingGroundActors(actors, ground);
    if (profile.fields['008'] > start) ateAt = frame;
  }
  assert.ok(ateAt !== null, 'the partner never ate the capsule');
  assert.ok(!foods[0].present || foods[0].remaining < 16, 'the capsule was bitten');
});

test('only the real-time ranch passes the faster hunger; native and the tutorial keep the original pace (RANCH_HUNGER_PACE)', () => {
  const app = readFileSync(new URL('../src/championship/app/championshipStandaloneApp.js', import.meta.url), 'utf8');
  assert.match(app, /hungerScale:realtime\?realtimeHungerScale:null/);
  const tutorial = readFileSync(new URL('../src/championship/raising/nativeTutorialRaisingActor.js', import.meta.url), 'utf8');
  assert.doesNotMatch(tutorial, /hungerScale/);
});
