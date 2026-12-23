// A support move whose owner is hit on its launch frame (2026-12-24).
//
// The sibling of championship-battle-prelude-pose-interrupt-cases: a support launch (prelude 02120D03) waits for the
// casting pose its own notification asked for, so it never records a script pose. A basic attack that lands on the
// launch frame replaces that pose, the owner ends on the looping idle (notification 1), and the wait has no exit: the
// battle clock, the AI and every other move stood still for good, in about one battle in six hundred.

import assert from 'node:assert/strict';
import test from 'node:test';

import {createBattleRuntime} from '../src/championship/app/battleRuntime.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';

const random = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function individual(id, species, seed) {
  const next = random(seed);
  return {instanceId: id, tactic: 1, nativeProfile: structuredClone(nativeIndividualProfile(createNativeHuntIndividual({
    species: nativeHuntSpeciesByIndex(species), rng: {next: n => Math.floor(next() * (n ?? 216))}})))};
}

/** A battle with the policies of the real game, two equal teams, no skill card and no talent. */
function run(index, team) {
  const runtime = createBattleRuntime({mode: 5, battleType: 0, seed: 21 + index * 2, personalityPolicy: 'ORIGINAL',
    aiPolicy: 'IMPROVED_V1', castPolicy: 'COMMITTED_V1', taxonomyPolicy: 'TAXONOMY_V1',
    playerIndividuals: team.map((s, k) => individual('A' + k, s, index * 10 + k)),
    opponentIndividuals: team.map((s, k) => individual('B' + k, s, index * 10 + k))});
  runtime.choosePracticeBattle({arenaIndex: 7});
  const source = runtime.startMatch();
  let held = 0, longestHeld = 0, last = -1, ended = false;
  for (let tick = 0; tick < 40000 && !ended && held < 1500; tick++) {
    source.tick();
    if (tick % 10) continue;
    const view = source.getView();
    ended = view.outcome.ended;
    held = view.clock.frames === last ? held + 10 : 0;
    longestHeld = Math.max(longestHeld, held);
    last = view.clock.frames;
  }
  const view = source.getView();
  const result = {ended, longestHeld, frames: view.clock.frames, adaptations: view.nativeLifecycle.poseWaitAdaptations,
    engaged: view.combatants.map(c => c?.engaged ?? false)};
  runtime.dispose();
  return result;
}

for (const [index, team, slot, moveId] of [[1016, [173,113,161], 0, 1], [20352, [74,223,23], 1, 11]]) {
  test(`case ${index}: support move ${moveId} whose caster was hit on its launch frame finishes, and the battle ends`, () => {
    const r = run(index, team);
    assert.equal(r.ended, true, `the match reaches a result (clock stopped at ${r.frames})`);
    assert.ok(r.longestHeld < 600, `longest held battle clock: ${r.longestHeld} ticks`);
    assert.ok(r.engaged.every(e => !e), 'no engagement lock survives the match');
    assert.deepEqual(r.adaptations.map(a => [a.slot, a.moveId, a.reason]), [[slot, moveId, 'OWNER_POSE_REPLACED_BY_NOTIFICATION']]);
  });
}
