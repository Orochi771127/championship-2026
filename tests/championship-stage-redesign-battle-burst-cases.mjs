// OWNER_APPROVED_ADAPTATION 2026-11-02 (STAGE_REDESIGN_BURST_20261102): burst evolution in the auto battle.
import test from 'node:test';
import assert from 'node:assert/strict';
import {burstShowMarks} from '../src/championship/contracts/burstEvolutionTimeline.js';
import {createBattleBurst,battleBurstHoldFrames,BATTLE_BURST_FRAMES,BATTLE_BURST_WEAK_FRAMES} from '../src/championship/battle/battleBurst.js';
import {listMoveRecordsForSpecies, listMoveRecordsForCombatant} from '../src/championship/battle/battleCatalogs.js';
import {createBattleRuntime} from '../src/championship/app/battleRuntime.js';
import {createChannelRng} from '../src/championship/battle/battleRngChannel.js';
import {createNativeHuntIndividual} from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {nativeIndividualProfile} from '../src/championship/raising/nativeIndividualProfile.js';
import {burstBasesFor,burstFormsFor,burstHpRatio} from '../src/championship/contracts/productBurstEvolution.js';
import {BATTLE_SPECIES_ENTITIES} from '../src/data/championship/battleCharacterProfiles.js';

const alive = () => ({currentHp: 100});

test('a full gauge wraps (battle held), bursts, reverts weakened, then is spent; once per battle', () => {
  const burst = createBattleBurst({policy: 'BURST_V1', plans: [{form: 139, tier: 1}, null, null, null, null, null]});
  const slots = [alive(), null, null, alive(), null, null];
  assert.equal(burst.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100}), 100);
  burst.onHit({attackerSlot: 3, defenderSlot: 0, damage: 60, defenderMaxHp: 100}); // taken 60% of max -> 120
  assert.equal(burst.snapshot(0).gauge, 100);
  assert.deepEqual(burst.step(10, slots).map(e => e.kind), ['WRAP']);
  assert.equal(burst.holding(), true);
  assert.equal(burst.display(0), null, 'still the 成熟期 while the shell wraps');
  for (let i = 1; i < battleBurstHoldFrames(); i++) assert.deepEqual(burst.hold(10), []);
  assert.equal(burst.snapshot(0).wrapFrame, battleBurstHoldFrames() - 1);
  assert.equal(battleBurstHoldFrames(), 240, 'Owner 2026-12-24: I takes 4 s');
  assert.deepEqual(burst.hold(10).map(e => e.kind), ['BURST']);
  assert.equal(burst.holding(), false);
  assert.equal(burst.display(0), 139);
  assert.equal(burst.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100}), 140);
  // Owner 2026-11-08: the form's own HP carries its toughness, so damage taken is not divided.
  assert.equal(burst.scaleDamage({attackerSlot: 3, defenderSlot: 0, damage: 140}), 140);
  assert.equal(burst.species(0), 139, 'it fights as the form');
  assert.deepEqual(burst.step(10 + BATTLE_BURST_FRAMES, slots).map(e => e.kind), ['REVERT']);
  assert.equal(burst.display(0), null);
  assert.equal(burst.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100}), 85);
  assert.equal(burst.scaleDamage({attackerSlot: 3, defenderSlot: 0, damage: 85}), 100, 'weakened, it takes more');
  assert.equal(burst.species(0), null, 'and is its own 成熟期 again');
  assert.deepEqual(burst.step(10 + BATTLE_BURST_FRAMES + BATTLE_BURST_WEAK_FRAMES, slots).map(e => e.kind), ['RECOVERED']);
  burst.onHit({attackerSlot: 3, defenderSlot: 0, damage: 100, defenderMaxHp: 100});
  assert.deepEqual(burst.step(99999, slots), [], 'once per battle');
  assert.deepEqual(burst.bursts().map(b => [b.slot, b.form]), [[0, 139]]);
});

test('a former 究極體 preset fights as its 成熟期 and at its preset strength only after bursting', () => {
  const base = burstBasesFor(211)[0];
  const burst = createBattleBurst({policy: 'BURST_V1', plans: [null, null, null, {form: 211, tier: 2, baseline: 1.7, base}, null, null]});
  assert.equal(burst.display(3), base);
  assert.equal(burst.species(3), base, 'the 成熟期 species, not a costume');
  assert.equal(burst.scaleDamage({attackerSlot: 3, defenderSlot: 0, damage: 170}), 100);
  assert.equal(burst.scaleDamage({attackerSlot: 0, defenderSlot: 3, damage: 100}), 100, 'its lower HP, not a damage factor, makes it weaker');
  burst.onHit({attackerSlot: 0, defenderSlot: 3, damage: 60, defenderMaxHp: 100});
  burst.step(1, [alive(), null, null, alive(), null, null]);
  for (let i = 0; i < battleBurstHoldFrames(); i++) burst.hold(1);
  assert.equal(burst.display(3), null, 'after its burst it is its own preset species');
  assert.equal(burst.species(3), null);
  assert.equal(burst.scaleDamage({attackerSlot: 3, defenderSlot: 0, damage: 170}), 170);
});

test('OFF changes nothing and a down combatant never bursts', () => {
  const off = createBattleBurst({policy: 'OFF', plans: [{form: 139, tier: 1}]});
  off.onHit({attackerSlot: 1, defenderSlot: 0, damage: 999, defenderMaxHp: 1});
  assert.deepEqual(off.step(1, [alive()]), []);
  assert.equal(off.scaleDamage({attackerSlot: 0, defenderSlot: 1, damage: 7}), 7);
  assert.equal(off.snapshot(0), null);
  const on = createBattleBurst({policy: 'BURST_V1', plans: [{form: 139, tier: 1}]});
  on.onHit({attackerSlot: 1, defenderSlot: 0, damage: 999, defenderMaxHp: 1});
  assert.deepEqual(on.step(1, [{currentHp: 0}]), []);
  assert.throws(() => createBattleBurst({policy: 'X'}), /BATTLE_BURST_POLICY_UNKNOWN/);
});

test('a real match holds the battle during the wrap, becomes the burst form and reports it for the encyclopedia', () => {
  const individual = (id, species) => ({instanceId: id, nativeProfile: nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(species), rng: {next: () => 50}}))});
  const playerBase = burstBasesFor(139)[0], form = burstFormsFor(playerBase).find(f => f.form === 139);
  const runtime = createBattleRuntime({mode: 3, battleType: 0, localTeamIndex: 0, rng: createChannelRng(0x2026),
    playerIndividuals: [individual('qa-player', playerBase)], opponentIndividuals: [individual('qa-foe', 144)],
    burstPolicy: 'BURST_V1', burstPlans: [{form: form.form, tier: form.tier}, null, null, null, null, null]});
  try {
    runtime.chooseLinkBattle({arenaIndex: 0});
    const source = runtime.startMatch();
    let wrapFrame = null, held = 0, shownForm = false, trueForm = false, builtMax = null;
    for (let tick = 0; tick < 30000 && !source.getView().outcome.ended; tick++) {
      const before = source.getView().combatants[0];
      source.tick();
      const after = source.getView().combatants[0];
      if (after.burst?.phase === 'WRAP') {
        held++;
        if (wrapFrame === null) { wrapFrame = source.getView().clock.frames; builtMax = after.hp.maximum; }
        // The new form steps out of the shell while the battle still waits.
        assert.equal(after.speciesId, `species-${String(after.burst.wrapFrame >= burstShowMarks().reveal ? form.form : playerBase).padStart(3, '0')}`);
      }
      if (before.burst?.phase === 'WRAP' && after.burst?.phase === 'WRAP') assert.equal(source.getView().clock.frames, wrapFrame, 'the battle clock holds');
      if (after.burst?.phase === 'BURST') {
        shownForm ||= after.speciesId === `species-${String(form.form).padStart(3, '0')}`;
        // Owner 2026-11-08 (BURST_TRUE_FORM_20261108): between actions the combatant becomes the form -- its own
        // animation graph and cell boxes, and the form's HP curve over the partner's own maximum.
        if (after.nativeAnimation) {
          trueForm = true;
          assert.ok(after.nativeAnimation.texture.startsWith(BATTLE_SPECIES_ENTITIES[form.form] + '/'), 'the form animates from its own cells');
          assert.equal(after.hp.maximum, Math.round(builtMax * burstHpRatio(playerBase, form.form)), 'the form brings its own HP');
        }
      }
    }
    assert.ok(held >= 1, 'the partner burst');
    assert.ok(shownForm, 'the burst form was shown');
    assert.ok(trueForm, 'the partner fought as the burst form');
    const result = runtime.getSettlementResult();
    assert.deepEqual(result.bursts, [form.form]);
  } finally { runtime.dispose(); }
});

test('覺醒體/究極體 title matches admit a 成熟期 that can burst into a fitting form, and only then', async () => {
  const {battlePartyAdmission,battlePartyCondition,burstFormFitting,nativeBattleQualification} = await import('../src/championship/battle/battleParty.js');
  const {getMatchRecord} = await import('../src/championship/battle/battleMatchSelection.js');
  const base = burstBasesFor(211)[0], forms = burstFormsFor(base), tier1 = forms.find(f => f.tier === 1).form, tier2 = forms.find(f => f.tier === 2).form;
  const profile = nativeIndividualProfile(createNativeHuntIndividual({species: nativeHuntSpeciesByIndex(base), rng: {next: () => 50}}));
  assert.equal(battlePartyAdmission(profile, 28).reason, 'MATCH_CONDITION', 'no burst form: no 究極體 match');
  assert.equal(battlePartyAdmission(profile, 28, {burstForms: [tier1]}).reason, 'MATCH_CONDITION', 'a tier-1 form is not a 究極體');
  assert.equal(battlePartyAdmission(profile, 28, {burstForms: [tier1, tier2]}).ok, true);
  assert.equal(battlePartyAdmission(profile, 27, {burstForms: [tier1]}).ok, true);
  const condition = battlePartyCondition(getMatchRecord(28).field0C);
  assert.equal(nativeBattleQualification(profile, condition), false, 'the original rule alone is unchanged');
  assert.equal(burstFormFitting(profile, condition, [tier1, tier2]), tier2);
  // Attribute-restricted 究極體 matches read the burst form's own attribute.
  for (const event of [32, 33, 34]) {
    const c = battlePartyCondition(getMatchRecord(event).field0C);
    const fit = burstFormFitting(profile, c, [tier2]);
    assert.equal(fit === tier2, nativeBattleQualification({...profile, fields: {...profile.fields, '000': tier2}}, c));
  }
});

test('alternate burst forms inherit their base attacks without changing the fighter or its learned slots', () => {
  for (const [form, base, attacks] of [[229, 211, [551, 552, 553]], [230, 222, [590, 591, 592]]]) {
    const moves = listMoveRecordsForSpecies(form);
    assert.deepEqual(moves.map(m => m.recordIndex), attacks);
    assert.deepEqual(moves, listMoveRecordsForSpecies(base));
    const fighter = {speciesId: form, source12C: 17, source130: 20};
    assert.deepEqual(listMoveRecordsForCombatant(fighter).map(m => m.recordIndex), [...attacks, 17, 20]);
    assert.equal(fighter.speciesId, form);
    assert.equal(listMoveRecordsForSpecies(form).length, 3);
  }
  assert.deepEqual(listMoveRecordsForSpecies(228), []);
  assert.deepEqual(listMoveRecordsForSpecies(999), []);
});
