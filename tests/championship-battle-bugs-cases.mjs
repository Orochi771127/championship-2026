// Faults of the automatic battle found in the review of 2026-12-24 (Owner: 「去抓bug根除bug」). Every case here failed before its cure.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBattleRuntime} from '../src/championship/app/battleRuntime.js';
import {createBattleHitRuntime} from '../src/championship/battle/battleHitRuntime.js';
import {buildMoveBucketsForCombatant} from '../src/championship/battle/battleMoveBuckets.js';
import {createBattleNativeActors} from '../src/championship/battle/battleNativeActors.js';
import {normalBattleStands} from '../src/championship/battle/battleNormalFlow.js';
import {createBattleNormalRuntime} from '../src/championship/battle/battleNormalRuntime.js';
import {createChannelRng} from '../src/championship/battle/battleRngChannel.js';
import {createSessionCombatant} from '../src/championship/battle/battleSession.js';
import {burstFormsFor, burstHpRatio} from '../src/championship/contracts/productBurstEvolution.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {mountBattleAudioPresentation} from '../src/championship/presentation/battleAudioPresentation.js';
import {createBattleFxEventTracker} from '../src/championship/presentation/battleFx/battleFxEvents.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';

const RULES = {aiPolicy: 'IMPROVED_V1', castPolicy: 'COMMITTED_V1', taxonomyPolicy: 'TAXONOMY_V1', personalityPolicy: 'ORIGINAL'};
function individual(id, species, hpScale = 1) {
  const p = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(species), rng: {next: () => 50}})));
  p.fields['058'] = Math.round(p.fields['058'] * hpScale); p.fields['050'] = p.fields['058']; p.fields['054'] = p.fields['05c'];
  return {instanceId: id, nativeProfile: p};
}
function practice(seed, options) {
  const runtime = createBattleRuntime({mode: 5, battleType: 0, rng: createChannelRng(seed), ...RULES, ...options});
  runtime.choosePracticeBattle({arenaIndex: 2});
  return {runtime, source: runtime.startMatch()};
}
/** Six fighters on their marks, with the inner state in reach. */
function field(speciesId = 81) {
  const slots = [0, 1, 2, 3, 4, 5].map(i => createSessionCombatant({speciesId: i ? 81 : speciesId, currentHp: 100, maxHp: 100, metricLimit: 100}));
  const session = {slots, rng: {next: () => 17}, downed: [0, 0], frame: 0, clock: 0};
  const actors = createBattleNativeActors({slots, stands: normalBattleStands(slots)}), hit = createBattleHitRuntime({session, actors});
  session.notify = hit.notify;
  session.normalFlow = createBattleNormalRuntime({session, actors, creatures: [], initialize: () => true, applyStatus: hit.status});
  return {session, hit, flow: session.normalFlow, me: slots[0]};
}
const view = (frame, hp, maximum) => ({animationFrame: frame, clock: {frames: frame},
  combatants: [{slot: 0, team: 0, present: true, down: hp === 0, hp: {current: hp, maximum, ratio: hp / maximum}, status: {code: 0, remaining: 0}}],
  nativeLifecycle: {active: [], reactions: {history: []}, flash: {active: false}, contacts: {confirmed: []}}, outcome: {ended: false, verdict: 'RUNNING', winningTeam: null}});

test('an evolution that begins or ends is not a hit and not a cure: only the scale of the HP changes', () => {
  const tracker = createBattleFxEventTracker(), types = v => tracker.consume(v).map(e => e.type);
  tracker.consume(view(1, 800, 1000));
  assert.deepEqual(types(view(2, 1600, 2000)), [], 'into the form');
  assert.deepEqual(types(view(3, 1500, 2000)), ['HIT'], 'a blow inside the form still counts');
  assert.deepEqual(types(view(4, 750, 1000)), [], 'and back');
  assert.deepEqual(types(view(5, 700, 1000)), ['HIT']);
  assert.deepEqual(types(view(6, 760, 1000)), ['HEAL']);
});

test('an evolved partner takes over its form within four seconds, also when it never stops attacking', () => {
  // These five kept the body, the HP and the moves of the old stage for 383 to 462 frames, or for the whole evolution.
  const waits = [];
  for (const [base, seed] of [[76, 1], [79, 2], [72, 2], [73, 1], [77, 2]]) {
    const form = burstFormsFor(base)[0];
    const {runtime, source} = practice(seed, {burstPolicy: 'BURST_V1', burstPlans: [{form: form.form, tier: form.tier, bond: 50}, null, null, null, null, null],
      playerIndividuals: [individual('me', base, 3)], opponentIndividuals: [individual('foe', 139, 3)]});
    try {
      const built = source.getView().combatants[0].hp.maximum, target = Math.max(1, Math.round(built * burstHpRatio(base, form.form)));
      assert.notEqual(target, built, `${base} would show nothing`);
      let frames = 0, wait = null;
      for (let tick = 0; tick < 30000 && wait === null && !source.getView().outcome.ended; tick++) {
        source.tick(); const me = source.getView().combatants[0];
        if (me.burst?.phase !== 'BURST') { if (frames) break; continue; }
        frames++; if (me.hp.maximum === target) wait = frames;
      }
      waits.push({base, seed, frames, wait});
    } finally { runtime.dispose(); }
  }
  assert.ok(waits.every(one => one.frames > 0), JSON.stringify(waits));
  assert.deepEqual(waits.filter(one => one.wait === null || one.wait > 240), []);
});

test('a fighter that evolves while it aims fights on: it does not stand there until the time limit', () => {
  // Two battles against the computer of the review of 2026-12-24: the new body waited for the end of a pose that never ends.
  const cases = [
    {seed: 1011, species: 72, preset: 536, arenaIndex: 5, form: 152, bond: 80, tactic: 0, burstAt: 510, cards: {0: 'trader.probe', 150: 'trader.probe', 180: 'basic.cheer', 600: 'trader.probe', 630: 'trader.probe', 930: 'basic.cheer'},
      fields: {'130': 17, '178': 1311, '12c': 13, '018': 3, '050': 1180, '058': 1180, '054': 49, '05c': 49, '060': 46, '064': 82, '068': 49, '06c': 41, '070': 31, '074': 38, '078': 36, '07c': 43, '080': 33}, hand: ['trader.probe', 'basic.cheer']},
    {seed: 1043, species: 236, preset: 557, arenaIndex: 3, form: 175, bond: 44, tactic: 1, burstAt: 330, cards: {150: 'hunter.snare', 510: 'trader.lucky', 540: 'basic.focus'},
      fields: {'130': 29, '178': 1318, '12c': 15, '018': 4, '054': 55, '05c': 55, '060': 66, '064': 69, '068': 55, '070': 27, '074': 42, '078': 30, '07c': 42, '080': 60}, hand: ['basic.focus', 'trader.lucky', 'hunter.snare']}];
  const ends = cases.map(one => {
    const mine = individual('me', one.species); Object.assign(mine.nativeProfile.fields, one.fields); mine.tactic = one.tactic;
    const runtime = createBattleRuntime({mode: 2, battleType: 0, rng: createChannelRng(one.seed), ...RULES, burstPolicy: 'BURST_V1', burstManual: true, skillCards: one.hand,
      burstPlans: [{form: one.form, tier: 1, bond: one.bond}, null, null, null, null, null], playerIndividuals: [mine], arenaIndex: one.arenaIndex});
    runtime.chooseFreeBattle({presetIndices: [one.preset], arenaIndex: one.arenaIndex}); const source = runtime.startMatch(); let evolved = false;
    try {
      for (let tick = 0; tick < 9000 && !source.getView().outcome.ended; tick++) {
        if (tick === one.burstAt) runtime.requestBurst(0, {overLimit: false}); if (one.cards[tick]) runtime.requestSkillCard(one.cards[tick]);
        source.tick(); evolved ||= source.getView().combatants[0].burst?.phase === 'BURST';
      }
      return {seed: one.seed, evolved, clock: source.getView().clock.frames};
    } finally { runtime.dispose(); }
  });
  assert.ok(ends.every(one => one.evolved), JSON.stringify(ends));
  assert.ok(ends.every(one => one.clock < 2000), `they stood still: ${JSON.stringify(ends)}`);
});

test('a fighter that found nobody to aim at asks again, and fights on when a foe gets up', () => {
  const {session, flow, me} = field(); let asked = 0;
  for (const foe of session.slots.slice(3)) foe.flags9A = 2;
  assert.equal(flow.prepareGate(0), null); assert.equal(me.state, 13, 'every foe lies on the ground');
  assert.equal(flow.stepState(0, () => { asked++; }), true); assert.equal(asked, 1, 'state 13 opens the gate again on every step');
  session.slots[4].flags9A = 0;
  assert.equal(flow.prepareGate(0)?.targetSlot, 4);
});

test('a taunt has no hold on a form that owns no ordinary attack', () => {
  for (const form of [222, 223]) {
    const {hit, flow, me} = field(form);
    assert.equal(buildMoveBucketsForCombatant(me).buckets[4].length, 0, `form ${form}`);
    hit.status(0, 1); Object.assign(me, {statusCode: 1, statusRemaining: 600, field24: 0});
    assert.equal(flow.statusGate(0), false, 'it goes on to choose freely');
    assert.deepEqual([me.statusCode, me.statusRemaining], [0, 0]);
  }
  const {flow, me} = field(); Object.assign(me, {statusCode: 1, statusRemaining: 600, field24: 0});
  assert.equal(flow.statusGate(0), true, 'everybody else is still drawn to the one who called');
  assert.equal(me.statusCode, 1);
});

test('the Guts card stops the fatal blow at 1 HP, against strengthened foes as well', () => {
  for (const boost of [0, 20]) for (const seed of [1, 3]) {
    const {runtime, source} = practice(seed, {skillCards: ['breeder.guts'],
      playerIndividuals: [individual('me', 60, 4)], opponentIndividuals: [0, 1, 2].map(i => individual(`foe${i}`, 150, 3))});
    try {
      runtime.setFoeBoostPercent(boost); let played = false, saved = false;
      // A move of several blows may still take that last point with its next one: the card stops one blow.
      for (let tick = 0; tick < 20000 && !saved && !source.getView().outcome.ended; tick++) {
        if (!played) played = runtime.requestSkillCard('breeder.guts').ok;
        source.tick(); saved = source.getView().nativeLifecycle.contacts.confirmed.some(c => c.targetSlot === 0 && c.hpAfter === 1);
      }
      assert.ok(played); assert.ok(saved, `foes +${boost} %, seed ${seed}`);
    } finally { runtime.dispose(); }
  }
});

test('the second wave is heard from its first sound on', async () => {
  const {readFileSync} = await import('node:fs');
  const text = readFileSync('assets/production/public-runtime/battle-audio.render.v1.json', 'utf8'), manifest = JSON.parse(text);
  class Context {
    state = 'running'; destination = {}; currentTime = 0;
    createGain() { return {gain: {value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}}, connect() {}, disconnect() {}}; }
    createBufferSource() { return {connect() {}, disconnect() {}, start() {}, stop() { this.onended?.(); }}; }
    async decodeAudioData(s) { return {numberOfChannels: s.channels, duration: s.sampleFrames / s.sampleRate}; }
    async close() {} async resume() {}
  }
  const sound = {events: [], emitted: 0}, say = id => { sound.events = [...sound.events, {id, kind: 'SEQUENCE', soundId: 0x200, volume: 127}]; sound.emitted = id; };
  const fetchImpl = async url => { const path = new URL(url).pathname;
    if (path.endsWith('battle-audio.render.v1.json')) return {ok: true, text: async () => text};
    const s = manifest.sounds.find(one => path.endsWith(one.src)); return {ok: true, arrayBuffer: async () => s}; };
  const audio = await mountBattleAudioPresentation({source: {getView: () => ({nativeLifecycle: {sound}, outcome: {ended: false}}), subscribe: () => () => {}},
    baseUrl: 'http://localhost/', fetchImpl, AudioContextClass: Context, eventTarget: null});
  for (let id = 1; id <= 40; id++) say(id);
  audio.update(); assert.equal(audio.getDiagnostics().played, 40);
  sound.events = []; sound.emitted = 0; audio.update(); say(1); say(2); audio.update(); audio.update();
  assert.equal(audio.getDiagnostics().played, 42, 'a new battle counts its sounds from 1 again');
  await audio.dispose();
});
