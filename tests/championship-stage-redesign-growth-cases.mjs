// OWNER_APPROVED_ADAPTATION 2026-11-02 (STAGE_REDESIGN_BURST_20261102): natural growth ends at 成熟期.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import lifecycle from '../src/data/championship/catalogs/raising-lifecycle.r1.json' with {type:'json'};
import species from '../src/data/championship/catalogs/creature-species.r1.json' with {type:'json'};
import {PRODUCT_GROWTH_RULES,PRODUCT_HATCH_POOL,growthBranchHistoryIndex,productGeneration} from '../src/championship/contracts/productGrowthRules.js';
import {selectProductHatchSpecies,productLifeThreshold,evaluateProductEvolution,productRebirth,isFinalNaturalStage,
  PRODUCT_NO_LIFE_LIMIT,NEW_PLAYER_PROTECTION_MAX_RANK,isNewPlayerProtected,classifyCollapseState,evaluateProductRebirth} from '../src/championship/raising/productGrowthPolicy.js';
import {selectNativeHatchSpecies} from '../src/championship/raising/nativeIndividualEvolution.js';
import {createNativeRaisingStarter} from '../src/championship/raising/nativeRaisingStarter.js';
import {restoreChannelRng} from '../src/championship/battle/battleRngChannel.js';

const care = JSON.parse(fs.readFileSync('docs/research/RAISING_CARE_CPU_CHECK_2026-09-08.json', 'utf8'));
const hatch = JSON.parse(fs.readFileSync('docs/research/RAISING_HATCH_CPU_CHECK_2026-09-08.json', 'utf8'));
const starter = () => createNativeRaisingStarter(restoreChannelRng(care.starterRng));
const as = (index, change = {}) => { const p = structuredClone(starter()); p.fields['000'] = index; Object.assign(p.fields, change); return p; };
const generation = i => productGeneration(i);

test('a fresh egg hatches a 幼年期 I species for every channel value; ancestry keeps the native choice', () => {
  assert.deepEqual({...PRODUCT_HATCH_POOL}, {first: 8, count: 12});
  const seen = new Set();
  for (let roll = 0; roll <= 101; roll++) {
    const calls = [];
    const target = selectProductHatchSpecies(as(0, {'140': 228, '158': 228}), {next: c => { calls.push(c); return roll; }}, 3);
    assert.equal(generation(target), 1, `roll ${roll} -> ${target}`);
    assert.deepEqual(calls, [0x29]);
    seen.add(target);
  }
  assert.equal(seen.size, 12);
  for (const row of hatch.selections.filter(r => r.first !== 228)) {
    const p = as(0, {'140': row.first, '158': row.second});
    const rng = () => ({next: () => row.roll});
    assert.equal(selectProductHatchSpecies(p, rng(), 3), selectNativeHatchSpecies(p, rng(), 3));
  }
});

test('growth tables: native branches up to 成長期, none from 成熟期 on, three appended branches at the end', () => {
  // Natives and the playable originals' own lists (231..240, Owner 2026-11-03).
  assert.equal(PRODUCT_GROWTH_RULES.rules.length, 240 - 8 + 1);
  const appended = [
    [19, 31], [19, 28], [25, 239], [28, 37], [31, 63], [31, 34], [31, 71],
    [38, 128], [38, 82], [50, 87], [55, 127], [56, 93], [60, 106], [61, 73],
    [63, 76], [64, 121], [65, 81], [67, 82], [67, 83]
  ];
  // Playable originals are checked first where the 10-29 proposal placed them; history keeps native slots.
  const inserted = new Map([[18, 238], [23, 231], [30, 237], [37, 234], [42, 235], [49, 236]]);
  PRODUCT_GROWTH_RULES.rules.forEach((list, i) => {
    const source = i + 8, native = lifecycle.rules[i] ?? [];
    if (generation(source) >= 4) { assert.deepEqual([...list], [], `species ${source}`); return; }
    const own = list.filter(r => !(inserted.get(source) === r.target));
    assert.deepEqual(JSON.parse(JSON.stringify(own.slice(0, native.length))), native, `species ${source} keeps native order`);
    const extra = own.slice(native.length).map(r => [source, r.target]);
    if (source < 224) assert.deepEqual(extra, appended.filter(([s]) => s === source));
    if (inserted.has(source)) assert.equal(list.findIndex(r => r.target === inserted.get(source)) < native.length, true);
    for (const rule of list) assert.equal(generation(rule.target), generation(source) + 1);
    // The completed-route slots stay native: native branches keep theirs, the rest follow.
    const slots = list.map((rule, branch) => growthBranchHistoryIndex(source, branch));
    assert.deepEqual([...slots].sort((a, b) => a - b), list.map((_, k) => k), `species ${source} slots`);
    native.forEach((rule, k) => assert.equal(slots[list.findIndex(r => r.target === rule.target && r.kind === rule.kind
      && r.thresholds.every((v, t) => v === rule.thresholds[t]))], k));
  });
  assert.deepEqual([231, 237, 238, 239].map(s => PRODUCT_GROWTH_RULES.rules[s - 8].map(r => r.target)), [[232], [94, 88], [239], [240]]);
  // Every species that could only wait for its lifetime can now evolve early.
  for (const [source] of appended.slice(0, 2)) assert.ok(PRODUCT_GROWTH_RULES.rules[source - 8].some(r => r.kind === 0));
  // MA30 has a source.
  assert.ok(PRODUCT_GROWTH_RULES.rules.some(list => list.some(r => r.target === 93)));
  assert.equal(JSON.stringify(lifecycle.rules[56 - 8]).includes('93'), false, 'the native table is untouched');
});

test('成熟期 never reaches the end of its life and never evolves; earlier stages keep native life and rules', () => {
  assert.equal(productLifeThreshold(as(72), 17280), PRODUCT_NO_LIFE_LIMIT);
  assert.equal(productLifeThreshold(as(160), 24480), PRODUCT_NO_LIFE_LIMIT);
  assert.equal(productLifeThreshold(as(34), 11520), 11520);
  assert.ok(isFinalNaturalStage(72) && isFinalNaturalStage(200) && !isFinalNaturalStage(34));
  const rng = {next: () => { throw new Error('no draw expected'); }};
  for (const lifetime of [false, true]) {
    const result = evaluateProductEvolution(as(72, {'024': 99, '028': 99}), {rank: 9, roster: [72], lifetime, lifeThreshold: PRODUCT_NO_LIFE_LIMIT}, rng);
    assert.equal(result.code, 0);
    assert.equal(result.target, null);
  }
});

test('rebirth is the player choice for 成熟期 only: cycle +1 and the native egg target', () => {
  const mature = as(72);
  const before = mature.narrowFields['03c'];
  const result = productRebirth(mature);
  assert.equal(result.ok, true);
  assert.equal(result.profile.narrowFields['03c'], Math.min(100, before + 1));
  assert.equal(result.target, Math.min(7, before + 1));
  assert.ok(result.target >= 0 && result.target <= 7);
  assert.deepEqual(productRebirth(as(34)), {ok: false, reason: 'NOT_FINAL_STAGE'});
});

test('Batch 1: classifyCollapseState identifies all four collapse causes, rescue tool, pause state and countdown', () => {
  assert.equal(classifyCollapseState(as(34)), null);
  const sick = classifyCollapseState(as(34, {'13c': 1, '138': 1, '180': 1200, '188': 840}), {state: 18, ageRate: 0.1});
  assert.equal(sick.cause, 'ILLNESS'); assert.equal(sick.rescueTool, 'medicine'); assert.equal(sick.remainingUnits, 600); assert.equal(sick.remainingSeconds, 6000); assert.equal(sick.paused, false);
  const hurt = classifyCollapseState(as(34, {'13c': 1, '134': 1, '180': 1200, '188': 1380}), {state: 18, ageRate: 0.1});
  assert.equal(hurt.cause, 'INJURY'); assert.equal(hurt.rescueTool, 'woundMedicine'); assert.equal(hurt.urgent, true);
  const hungry = classifyCollapseState(as(34, {'13c': 1, '008': 2, '184': 1200, '188': 0}), {state: 18, ageRate: 0.8});
  assert.equal(hungry.cause, 'HUNGER'); assert.equal(hungry.rescueTool, 'feed'); assert.equal(hungry.remainingSeconds, 1800);
  const baseHp = as(34).fields['058'];
  const lowHp = classifyCollapseState(as(34, {'13c': 1, '050': Math.floor(baseHp / 10), '188': 1000}), {state: 19, ageRate: 0.1});
  assert.equal(lowHp.cause, 'LOW_HP'); assert.equal(lowHp.rescueTool, 'infirmary'); assert.equal(lowHp.paused, true); assert.equal(lowHp.urgent, false);
});

test('Batch 1: new-player protection converts disappearance to protected egg rebirth; safeLifetimeWait prevents rank/capacity kills', () => {
  const rng = {next: () => 51};
  assert.equal(NEW_PLAYER_PROTECTION_MAX_RANK, 1);
  assert.equal(isNewPlayerProtected({tamerRank: 0, partnerCount: 3}), true);
  assert.equal(isNewPlayerProtected({tamerRank: 1, partnerCount: 3}), true);
  assert.equal(isNewPlayerProtected({tamerRank: 2, partnerCount: 3}), false);
  assert.equal(isNewPlayerProtected({tamerRank: 5, partnerCount: 1}), true, 'last partner on ranch is always protected');

  const young = as(34, {'024': 0});
  const unprotected = evaluateProductRebirth(young, {force: false, newPlayerProtected: false});
  assert.equal(unprotected.target, -1); assert.equal(unprotected.protectedRebirth, false);
  const protectedEgg = evaluateProductRebirth(young, {force: false, newPlayerProtected: true});
  assert.ok(protectedEgg.target >= 0 && protectedEgg.target <= 7);
  assert.equal(protectedEgg.protectedRebirth, true);

  // Rank 0 Rookie at lifetime with low affection (40) would vanish natively, but safeLifetimeWait extends safely.
  const rank0Rookie = as(34, {'020': 40, '024': 0, '04c': 0, '18c': 11521});
  const nativeBlocked = evaluateProductEvolution(rank0Rookie, {rank: 0, roster: [34], lifetime: true, syncLevel: 1}, rng);
  assert.equal(nativeBlocked.code, 0, 'default mode preserves native behavior');
  const safeRankWait = evaluateProductEvolution(rank0Rookie, {rank: 0, roster: [34], lifetime: true, syncLevel: 1, safeLifetimeWait: true}, rng);
  assert.equal(safeRankWait.code, 2);
  assert.equal(safeRankWait.rankBlocked, true);
  assert.ok(safeRankWait.actor['428'] > 11521);

  // Full ranch G capacity at Baby I lifetime extends safely instead of deleting a healthy partner.
  const baby = as(8, {'020': 80, '024': 0, '18c': 1441});
  const safeCapWait = evaluateProductEvolution(baby, {rank: 0, roster: [8, 34, 34, 34, 34, 34, 34, 34], lifetime: true, syncLevel: 1, safeLifetimeWait: true}, rng);
  assert.equal(safeCapWait.code, 2);
  assert.equal(safeCapWait.capacityBlocked, true);
});
