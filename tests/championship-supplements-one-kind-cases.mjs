// SUPPLEMENTS_ONE_KIND_20261213 (Owner 2026-12-13): a supplement has one kind and one job. The six 高級 kinds are gone;
// the 結晶工坊, 萃取 and 行商 give more of the same kind; 疾風錠 stands on a word the battle reads.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {SUPPLEMENTS, SUPPLEMENT_IDS, SUPPLY_STACK_MAX, LEGACY_PREMIUM_WORTH, normalizeTamerSupplies, supplyOnShelf, supplyBattleProfile,
  getSupplement, ranchSupplyGrowthPercent, extractSupplyFor, extractSupplies, armSupply, addSupply} from '../src/championship/contracts/productSupplements.js';
import {WORKSHOP_OFFERS, WORKSHOP_SUPPLY_PACK, workshopPack, buyWorkshopOffer, workshopFrame} from '../src/championship/contracts/productCrystalWorkshop.js';
import {KEYSTONE_RULES} from '../src/championship/contracts/productTamerTalents.js';
import {uiText} from '../src/championship/text/uiText.js';

const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const OLD = ['supply:snack-hi', 'supply:growth-hi', 'supply:power-hi', 'supply:guard-hi', 'supply:gale-hi', 'supply:sync-hi'];

test('one kind of each supplement: no 高級 entry, and every battle supplement stands on a word the battle reads', () => {
  assert.deepEqual(SUPPLEMENT_IDS, ['supply:vigor', 'supply:snack', 'supply:growth', 'supply:sleep', 'supply:power', 'supply:guard',
    'supply:gale', 'supply:sync', 'supply:grade-lure']);
  for (const entry of SUPPLEMENTS) assert.equal('premium' in entry, false, entry.id);
  for (const id of OLD) assert.equal(getSupplement(id), null, id);
  // 084 attack, 088 defence, 08c action cooldown; 090 is read by no ported battle routine (TRAINING_BATTLE_STEP_20261213).
  assert.deepEqual(['supply:power', 'supply:guard', 'supply:gale'].map(id => Object.keys(getSupplement(id).effect.steps)), [['084'], ['088'], ['08c']]);
  assert.deepEqual(supplyBattleProfile({fields: {'08c': 4, '090': 4}}, ['supply:gale']).fields, {'08c': 5, '090': 4});
  assert.equal(supplyOnShelf('supply:gale'), true); assert.equal(supplyOnShelf('supply:grade-lure'), false);
});

test('an older save keeps what its 高級 supplements were worth: two of the kind each, carried and running ones stay on', () => {
  assert.equal(LEGACY_PREMIUM_WORTH, 2);
  const bag = normalizeTamerSupplies({version: 1,
    owned: {'supply:power-hi': 2, 'supply:power': 1, 'supply:sync-hi': 1, 'supply:gale-hi': 60},
    armed: {a: [{id: 'supply:guard-hi', battlesLeft: 1, battles: 1}, {id: 'supply:guard', battlesLeft: 1, battles: 1}], b: [{id: 'supply:sync-hi', battlesLeft: 2, battles: 2}]},
    ranch: {'supply:growth-hi': 5000}});
  assert.deepEqual(bag.owned, {'supply:power': 5, 'supply:sync': 2, 'supply:gale': SUPPLY_STACK_MAX});
  assert.deepEqual(bag.armed, {a: [{id: 'supply:guard', battlesLeft: 1, battles: 1}], b: [{id: 'supply:sync', battlesLeft: 2, battles: 2}]});
  assert.deepEqual(bag.ranch, {'supply:growth': 5000});
  assert.equal(ranchSupplyGrowthPercent(bag, 4000), 15, 'it runs on as the one 成長粉');
  assert.deepEqual(normalizeTamerSupplies(bag), bag, 'a second read changes nothing');
  // The same kind is carried once.
  const carried = armSupply(addSupply(bag, 'supply:guard', 1).state, 'a', 'supply:guard');
  assert.equal(carried.reason, 'SUPPLY_ALREADY_ACTIVE');
});

test('the 結晶工坊 supply offer is a pack of three at the same price and count; 行商 makes it five', () => {
  const offer = WORKSHOP_OFFERS.find(entry => entry.id === 'supply');
  assert.deepEqual([offer.crystals, offer.weekly, offer.pack, WORKSHOP_SUPPLY_PACK], [8000, 5, 3, 3]);
  assert.deepEqual(offer.choices, ['supply:power', 'supply:guard', 'supply:gale', 'supply:sync', 'supply:growth', 'supply:snack']);
  for (const choice of offer.choices) assert.notEqual(getSupplement(choice), null, choice);
  assert.equal(KEYSTONE_RULES.peddlerPackBonus, 2); assert.equal('peddleCost' in KEYSTONE_RULES, false);
  const ctx = {level: 50, crystals: 100000, workshop: null, day: '2026-12-08'};
  assert.deepEqual(buyWorkshopOffer(ctx, 'supply', 'supply:gale').grant, {id: 'supply:gale', quantity: 3});
  assert.deepEqual(buyWorkshopOffer({...ctx, packBonus: 2}, 'supply', 'supply:gale').grant, {id: 'supply:gale', quantity: 5});
  assert.equal(buyWorkshopOffer({...ctx, packBonus: 2}, 'supply', 'supply:gale').spent, 8000, 'the price does not move');
  // Only a pack grows: a ticket, a scroll, a lure and the alloy are one each with or without the talent.
  for (const other of WORKSHOP_OFFERS.filter(entry => entry.id !== 'supply')) {
    assert.equal(workshopPack(other, 2), 1, other.id);
    assert.equal(buyWorkshopOffer({...ctx, packBonus: 2}, other.id, other.choices[0]).grant.quantity, 1, other.id);
  }
  assert.deepEqual(workshopFrame(ctx).offers.map(entry => entry.pack), WORKSHOP_OFFERS.map(entry => entry.pack ?? 1));
  assert.equal(workshopFrame({...ctx, packBonus: 2}).offers.find(entry => entry.id === 'supply').pack, 5);
  assert.equal(workshopPack(offer, -1), 3); assert.equal(workshopPack(offer, 1.5), 3);
});

test('萃取 gives more of the one kind where it gave a 高級 one: S two curve supplements, UR two 同步飲', () => {
  assert.deepEqual(extractSupplyFor('C'), {id: 'supply:vigor', quantity: 1});
  assert.deepEqual(extractSupplyFor('B'), {id: 'supply:snack', quantity: 1});
  assert.deepEqual(extractSupplyFor('A'), {id: 'supply:sync', quantity: 1});
  assert.deepEqual(extractSupplyFor('UR'), {id: 'supply:sync', quantity: 2});
  assert.deepEqual(extractSupplyFor('S', {'084': 9, '088': 3, '08c': 3}), {id: 'supply:power', quantity: 2});
  assert.deepEqual(extractSupplyFor('S', {'084': 3, '088': 9, '08c': 3}), {id: 'supply:guard', quantity: 2});
  assert.deepEqual(extractSupplyFor('S', {'084': 3, '088': 3, '08c': 9, '090': 1}), {id: 'supply:gale', quantity: 2});
  assert.deepEqual(extractSupplyFor('S', {'084': 3, '088': 3, '08c': 3, '090': 26}), {id: 'supply:power', quantity: 2}, '090 is not a battle word');
  const out = extractSupplies(null, ['S', 'UR', 'C'], [{'088': 9}, {}, {}]);
  assert.deepEqual(out.got, ['supply:guard', 'supply:guard', 'supply:sync', 'supply:sync', 'supply:vigor']);
  assert.deepEqual(out.state.owned, {'supply:guard': 2, 'supply:sync': 2, 'supply:vigor': 1});
  // A full stack keeps what it has and reports only what went in.
  const full = extractSupplies(addSupply(null, 'supply:sync', SUPPLY_STACK_MAX - 1).state, ['UR']);
  assert.deepEqual(full.got, ['supply:sync']);
});

test('no screen, text table or art lookup still names a 高級 supplement or the three-for-one trade', () => {
  for (const path of ['src/championship/app/championshipStandaloneApp.js', 'src/championship/app/main.js', 'src/championship/app/ranchBackpack.js',
    'src/championship/app/journeyScreen.js', 'src/championship/presentation/shopGoodsUiArt.js', 'src/championship/contracts/productCrystalWorkshop.js',
    'src/championship/text/journeyText.js', 'src/championship/text/tamerTalentText.js', 'src/championship/text/uiText.js', 'src/championship/text/uiText.en.js',
    'src/championship/text/uiText.ja.js', 'src/championship/text/uiText.th.js', 'src/championship/text/uiText.vi.js']) {
    const text = source(path);
    assert.doesNotMatch(text, /supply:[a-z]+-hi/, path);
    assert.doesNotMatch(text, /peddleSupply|supplyPremiumOf|SUPPLY_PEDDLE|SUPPLY_PREMIUM|SUPPLY_NO_PREMIUM/, path);
  }
  // The workshop's short names follow the six choices in every language, and every supplement still has its name and effect line.
  const journey = source('src/championship/text/journeyText.js');
  for (const choice of WORKSHOP_OFFERS.find(entry => entry.id === 'supply').choices) {
    assert.equal(journey.split(`'workshop.short.${choice}'`).length - 1, 5, choice);
  }
  for (const locale of ['', '.en', '.ja', '.th', '.vi']) {
    const table = source(`src/championship/text/uiText${locale}.js`);
    for (const id of SUPPLEMENT_IDS) { assert.match(table, new RegExp(`"${id}": "`), `${locale} ${id}`); assert.match(table, new RegExp(`"${id}:effect": "`), `${locale} ${id}`); }
  }
  assert.equal(uiText('supply:gale'), '疾風錠');
  assert.match(source('src/championship/text/tamerTalentText.js'), /'ks\.trader\.peddler': \['工坊補給包 \+2 個', 'Workshop supply pack \+2'/);
  assert.match(source('src/championship/app/journeyScreen.js'), /if \(offer\.pack > 1\) left\.append\(el\("b", "cm-journey__offer-note", `×\$\{offer\.pack\}`\)\);/);
});
