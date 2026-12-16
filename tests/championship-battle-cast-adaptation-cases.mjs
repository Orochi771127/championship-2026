// Committed basic attacks (OWNER_APPROVED_ADAPTATION 2026-12-16, battleCastAdaptation.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createBattleRuntime} from '../src/championship/app/battleRuntime.js';
import {BATTLE_CAST_COMMITTED_V1, BATTLE_CAST_ORIGINAL, BATTLE_CAST_POLICIES, battleCastHoldsThroughHit}
  from '../src/championship/battle/battleCastAdaptation.js';
import {createBattleHitRuntime} from '../src/championship/battle/battleHitRuntime.js';
import {createBattleNativeActors} from '../src/championship/battle/battleNativeActors.js';
import {createSessionCombatant} from '../src/championship/battle/battleSession.js';
import {battleStandPosition} from '../src/championship/app/battlePresentationSource.js';
import {getBattleCatalogRecord} from '../src/championship/battle/battleCatalogs.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';

test('the rule: a survived light or blocked hit holds a launching basic attack and keeps a flying one', () => {
  assert.deepEqual(BATTLE_CAST_POLICIES, ['ORIGINAL', 'COMMITTED_V1']);
  const base = {policy: BATTLE_CAST_COMMITTED_V1, state: 14, currentHp: 100, damage: 30, blocked: false, hitKind: 0, ordinaryLaunches: 1};
  const rule = change => battleCastHoldsThroughHit({...base, ...change});
  assert.equal(rule({}), 'HOLD');
  assert.equal(rule({state: 1}), 'KEEP', 'pose over, shot in the air');
  assert.equal(rule({state: 23}), 'KEEP');
  assert.equal(rule({policy: BATTLE_CAST_ORIGINAL}), null);
  assert.equal(rule({policy: undefined}), null, 'a session without the policy is on the original rule');
  assert.equal(rule({ordinaryLaunches: 0}), null, 'nothing launched, nothing to hold');
  assert.equal(rule({damage: 100}), null, 'a knockout ends the launch');
  assert.equal(rule({damage: 250}), null);
  assert.equal(rule({currentHp: 0}), null);
  for (const hitKind of [2, 3, 4, 5, 6, 10, 11, 12]) assert.equal(rule({hitKind}), null, `kind ${hitKind} lifts or shakes the target`);
  for (const hitKind of [0, 1, 7, 8, 9, 13]) assert.equal(rule({hitKind}), 'HOLD', `kind ${hitKind} is a light hit`);
  assert.equal(rule({blocked: true, damage: 0, hitKind: 6}), 'HOLD', 'a blocked hit never launches');
  assert.equal(rule({blocked: true, damage: 0, hitKind: 5}), null, 'the kind-5 lift is never a block');
});

function fixture({policy, state = 14, launches = [0], rngValue = 215} = {}) {
  const c = createSessionCombatant({speciesId: 81});
  Object.assign(c, {currentHp: 200, maxHp: 200, state, stateCounter: 5, field17C: 9, field180: 3, field84: 0});
  const released = [];
  c.launchSlots = launches.map((kind, index) => ({index, move: {kind}}));
  while (c.launchSlots.length < 3) c.launchSlots.push(null);
  const session = {slots: [c, null, null, null, null, null], rng: {next: () => rngValue}, downed: [0, 0], clock: 0, frame: 0,
    castPolicy: policy,
    normalFlow: {interrupt(slot) { for (const [i, action] of c.launchSlots.entries()) if (action && action.move.kind === 0) { released.push(action.index); c.launchSlots[i] = null; } }}};
  const actors = createBattleNativeActors({slots: session.slots, stands: session.slots.map((_, i) => battleStandPosition(i))});
  return {c, session, released, runtime: createBattleHitRuntime({session, actors})};
}
const BASIC = {...getBattleCatalogRecord('moves', 31), statusCode: 0};
const hit = (runtime, extra = {}) => runtime.apply(0, {move: BASIC, damage: 40, critical: false, nativeKind: 13, sourcePoint: [0, 0, 0], ...extra});

test('COMMITTED_V1 in the launch state: the damage lands, the attack and its state stay', () => {
  assert.equal(BASIC.kind, 0); assert.equal(BASIC.field14, 0);
  const {c, released, runtime} = fixture({policy: BATTLE_CAST_COMMITTED_V1});
  const result = hit(runtime);
  assert.deepEqual([result.code, result.hpChanged, result.knockedOut, result.castHeld], [2, true, false, true]);
  assert.deepEqual([c.currentHp, c.state, c.stateCounter, c.field17C, c.field180], [160, 14, 5, 9, 3], 'no hit reaction was entered');
  assert.deepEqual(released, []);
  const history = runtime.snapshot().history;
  assert.equal(history.at(-1).type, 'HIT_STATE_WRITTEN'); assert.equal(history.at(-1).castHeld, true); assert.equal(history.at(-1).hp, 160);
  assert.ok(!history.some(e => e.type === 'ACTION_INTERRUPTED'));
  // A blocked hit is held too; a knockout is not.
  assert.equal(hit(runtime, {damage: 0}).castHeld, true); assert.equal(c.state, 14);
  const down = hit(runtime, {damage: 500});
  assert.deepEqual([down.knockedOut, down.castHeld, c.currentHp, c.state], [true, undefined, 0, 23]);
  assert.deepEqual(released, [0]);
});

test('COMMITTED_V1 away from the launch state: the original reaction, but the shot in the air is kept', () => {
  const {c, released, runtime} = fixture({policy: BATTLE_CAST_COMMITTED_V1, state: 1});
  const result = hit(runtime);
  assert.equal(result.castHeld, undefined);
  assert.deepEqual([c.currentHp, c.state, c.field17C], [160, 23, 15]);
  assert.deepEqual(released, [], 'the flying basic attack is not released');
  assert.ok([1, 2].includes(c.field84));
});

test('COMMITTED_V1: a launching hit, a landed status and a skill-only caster follow the original rule', () => {
  const launched = fixture({policy: BATTLE_CAST_COMMITTED_V1});
  hit(launched.runtime, {nativeKind: 6});
  assert.deepEqual([launched.c.state, launched.c.field84, launched.released], [23, 7, [0]]);

  // rng 0 is under every status threshold: the status lands, so the hit ends the launch the original way.
  const poisoned = fixture({policy: BATTLE_CAST_COMMITTED_V1, rngValue: 0});
  const statusMove = {...BASIC, statusCode: 1};
  const result = poisoned.runtime.apply(0, {move: statusMove, damage: 40, critical: false, nativeKind: 13, sourcePoint: [0, 0, 0],
    statusInputs: {attackerIndex: 5, selectedDefenseIndex: 5, defenseIndex0x9C: 5, defenseIndex0xA0: 5, defenseIndex0xA4: 5}});
  assert.equal(result.castHeld, undefined);
  assert.equal(poisoned.c.currentHp, 160, 'the damage lands exactly once');
  assert.notEqual(poisoned.c.state, 14);
  assert.notEqual(poisoned.c.statusCode, 0);
  assert.deepEqual(poisoned.released, [0]);

  const skill = fixture({policy: BATTLE_CAST_COMMITTED_V1, state: 15, launches: [1]});
  hit(skill.runtime);
  assert.deepEqual([skill.c.state, skill.released], [23, []], 'a skill was never released by a hit and its caster still reacts');
});

test('ORIGINAL (and a session with no policy) releases the basic attack and enters the reaction', () => {
  for (const policy of [BATTLE_CAST_ORIGINAL, undefined]) {
    const {c, released, runtime} = fixture({policy});
    const result = hit(runtime);
    assert.equal(result.castHeld, undefined);
    assert.deepEqual([c.currentHp, c.state, c.field17C], [160, 23, 15]);
    assert.deepEqual(released, [0]);
    assert.equal(runtime.snapshot().history.filter(e => e.type === 'ACTION_INTERRUPTED').length, 1);
    assert.equal(runtime.snapshot().history.at(-1).castHeld, undefined);
  }
});

function individual(id, species, personality, rngSeed) {
  const profile = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(species), rng: {next: () => rngSeed}})));
  profile.fields['018'] = personality;
  return {instanceId: id, nativeProfile: profile};
}
function battle(castPolicy, frames = 6000) {
  const runtime = createBattleRuntime({mode: 5, battleType: 0, seed: 7, aiPolicy: 'IMPROVED_V1', ...(castPolicy ? {castPolicy} : {}),
    playerIndividuals: [22, 24, 20].map((species, i) => individual(`A${i}`, species, i, 3 + i)),
    opponentIndividuals: [27, 26, 26].map((species, i) => individual(`B${i}`, species, i + 3, 11 + i))});
  runtime.choosePracticeBattle({arenaIndex: 2});
  const source = runtime.startMatch();
  const seen = new Map(); let t = 0, longest = 0; const born = new Map();
  for (; t < frames && !source.getView().outcome.ended; t++) {
    source.tick();
    const life = source.getView().nativeLifecycle;
    for (const e of life.reactions.history) seen.set(`${e.frame}:${e.slot}:${e.type}:${e.actionId ?? ''}:${e.hp ?? ''}`, e);
    const live = new Set(life.active.map(l => `${l.object}:${l.moveId}:${l.ownerSlot}`));
    for (const key of live) if (!born.has(key)) born.set(key, t);
    for (const [key, at] of born) { if (live.has(key)) longest = Math.max(longest, t - at); else born.delete(key); }
  }
  const view = source.getView(), events = [...seen.values()];
  const result = {policy: runtime.castPolicy(), ended: view.outcome.ended, frames: t, longest,
    hp: view.nativeLifecycle.reactions.combatants.map(c => c?.hp ?? null),
    held: events.filter(e => e.castHeld).length, interrupted: events.filter(e => e.type === 'ACTION_INTERRUPTED').length,
    hits: events.filter(e => e.type === 'HIT_STATE_WRITTEN').length};
  runtime.dispose?.();
  return result;
}

test('a whole battle: the default is the original rule, COMMITTED_V1 holds basic attacks and still ends', () => {
  assert.throws(() => createBattleRuntime({mode: 5, battleType: 0, castPolicy: 'NOPE'}), /CAST_POLICY_UNKNOWN/);
  const byDefault = battle(null), original = battle(BATTLE_CAST_ORIGINAL), committed = battle(BATTLE_CAST_COMMITTED_V1);
  assert.equal(byDefault.policy, 'ORIGINAL');
  assert.deepEqual(byDefault, original, 'leaving the option out is the original rule, frame for frame');
  assert.equal(original.held, 0);
  assert.ok(original.ended && committed.ended, 'both battles finish');
  assert.equal(committed.policy, 'COMMITTED_V1');
  assert.ok(committed.held >= 5, `basic attacks rode out hits: ${committed.held}`);
  assert.ok(committed.interrupted < original.interrupted, `${committed.interrupted} < ${original.interrupted}`);
  assert.ok(committed.longest < 1200, `no launch is left hanging: ${committed.longest} frames`);
  assert.deepEqual(battle(BATTLE_CAST_COMMITTED_V1), committed, 'the rule is deterministic');
});

test('menu battles turn the rule on, ?battleCast=original turns it off, the tutorial battle never sees it', () => {
  const main = fs.readFileSync('src/championship/app/main.js', 'utf8');
  assert.match(main, /get\("battleCast"\) === "original" \? "ORIGINAL" : "COMMITTED_V1"/);
  assert.match(main, /create\(\{ aiPolicy: BATTLE_AI_POLICY, castPolicy: BATTLE_CAST_POLICY,/);
  assert.doesNotMatch(fs.readFileSync('src/championship/app/nativeTutorialBattleEntry.js', 'utf8'), /castPolicy/);
});
