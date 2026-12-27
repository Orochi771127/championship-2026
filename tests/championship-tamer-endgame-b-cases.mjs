// JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 Batch B (Owner authorisation 2026-12-08), through the app:
//   B1  結晶工坊 (weekly crystal exchanges) and 超頻協議 (a 5,000 stake for one hard, well-paid run)
//   B2  the last four keystones (慧眼, 連獵, 萃取, 行商) and four nodes (繩索保養, 疾步, 穩手, 蓄能) wired where they act
// Fairness stays: link and password battles read no talent, and the crystals never feed a partner (R1).
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY} from '../src/championship/app/championshipStandaloneSave.js';
import {createFullQaSaveText} from '../scripts/lib/championshipFullQaSave.mjs';
import {TALENT_NODES, talentOpen} from '../src/championship/contracts/productTamerTalents.js';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const lineNodes = line => TALENT_NODES.filter(node => node.line === line && talentOpen(node.id)).map(node => node.id);
const maxed = (ids, keystones = {}) => ({version: 1, level: 50, exp: 0, nodes: Object.fromEntries(ids.map(id => [id, TALENT_NODES.find(node => node.id === id).max])), keystones, respecs: 0});

async function endgameApp(talents, crystals = 100000) {
  const data = new Map(), storage = {getItem: key => data.get(key) ?? null, removeItem: key => data.delete(key), setItem: (key, value) => data.set(key, value)};
  const cages = read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
  const make = () => createChampionshipStandaloneApp({storage, locks: null, cages, catalog: read('src/data/championship/catalogs/creature-species.r1.json'),
    rngClock: () => ({hour: 13, minute: 20, second: 50}), now: () => '2026-12-08T03:00:00.000Z'});
  const first = make(); await first.newGame(); first.save();
  const save = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  save.progression.tamerTalents = talents;
  save.progression.syncLevels = {version: 1, partners: {}, crystals};
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
  const app = make(); await app.continueGame();
  return {app, saved: () => JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY))};
}
const crystalsOf = app => app.getWorkshopFrame().crystals;

test('app: a workshop purchase spends the crystals, counts the week and gives the item in one save', async t => {
  // The workshop week comes from the device clock (PL-005), so the test fixes it: without this the
  // week label below is only right during the week the test was written.
  t.mock.method(Date, 'now', () => new Date(2026, 11, 8, 12, 0, 0).getTime());
  const {app, saved} = await endgameApp(maxed([]));
  try {
    const tickets = saved().progression.cyberGacha.tickets;
    assert.equal(app.getWorkshopFrame().week, '2026-W50');
    assert.deepEqual(app.buyWorkshopOffer('ticket', 'ticket:gacha'), {ok: true, offerId: 'ticket', choice: 'ticket:gacha', spent: 15000, crystals: 85000});
    assert.equal(saved().progression.cyberGacha.tickets, tickets + 1, 'the same ticket the gacha gives');
    assert.deepEqual(app.buyWorkshopOffer('supply', 'supply:power'), {ok: true, offerId: 'supply', choice: 'supply:power', spent: 8000, crystals: 77000, quantity: 3});
    assert.equal(app.buyWorkshopOffer('supply', 'scroll:blank:SR').reason, 'WORKSHOP_UNKNOWN', 'the scroll is its own offer');
    assert.equal(app.buyWorkshopOffer('scroll', 'scroll:blank:SR').ok, true);
    const after = saved().progression;
    assert.equal(after.syncLevels.crystals, 100000 - 15000 - 8000 - 20000);
    assert.deepEqual(after.tamerTalents.workshop.bought, {ticket: 1, supply: 1, scroll: 1});
    assert.equal(after.tamerSupplies.owned['supply:power'], 3, 'SUPPLEMENTS_ONE_KIND_20261213: a 補給包 is three of the kind');
    assert.equal(after.cyberGacha.scrolls['scroll:blank:SR'] >= 1, true);
    assert.equal(app.getSuppliesFrame().items.find(item => item.id === 'supply:grade-lure').shop, false, 'never on the Bits shelf');
    assert.equal(app.buyWorkshopOffer('ticket', 'ticket:gacha').ok, true);
    assert.equal(app.buyWorkshopOffer('ticket', 'ticket:gacha').ok, true);
    assert.equal(app.buyWorkshopOffer('ticket', 'ticket:gacha').reason, 'WORKSHOP_SOLD_OUT', 'three a week');
  } finally { await app.dispose(); }
  const starter = await endgameApp({...maxed([]), level: 14});
  try {
    assert.equal(starter.app.getWorkshopFrame().open, false);
    assert.equal(starter.app.buyWorkshopOffer('supply', 'supply:power').reason, 'WORKSHOP_LOCKED');
    assert.equal(starter.app.startOverclock('TOWER').reason, 'OVERCLOCK_LOCKED');
  } finally { await starter.app.dispose(); }
  const mid = await endgameApp({...maxed([]), level: 24});
  try {
    assert.equal(mid.app.getWorkshopFrame().open, true);
    assert.equal(mid.app.getWorkshopFrame().fullOpen, false);
    assert.equal(mid.app.buyWorkshopOffer('supply', 'supply:power').ok, true, 'Lv.15 tier is open at Lv.24');
    assert.equal(mid.app.buyWorkshopOffer('ticket', 'ticket:gacha').reason, 'WORKSHOP_LOCKED', 'Lv.25 tier waits for Lv.25');
  } finally { await mid.app.dispose(); }
  const low = await endgameApp({...maxed([]), level: 49});
  try {
    assert.equal(low.app.getWorkshopFrame().fullOpen, false);
    assert.equal(low.app.buyWorkshopOffer('alloy', 'alloy:supernova').reason, 'WORKSHOP_LOCKED');
    assert.equal(low.app.startOverclock('TOWER').reason, 'OVERCLOCK_LOCKED');
  } finally { await low.app.dispose(); }
});

test('app: an overclocked zone stage pays the stake back twice and its first clear again; a loss keeps nothing', async () => {
  const {app, saved} = await endgameApp(maxed([]));
  try {
    assert.equal(app.beginCampaignStage(1, 1).ok, true);
    assert.equal(app.getOverclockPercent('ZONE'), 0);
    assert.equal(app.startOverclock('ZONE').ok, true);
    assert.equal(saved().progression.syncLevels.crystals, 95000, 'the stake is spent as the run starts, in a save');
    assert.deepEqual([app.getOverclockPercent('ZONE'), app.getOverclockPercent('TOWER')], [40, 0]);
    const won = app.settleCampaignStage({outcome: 'VICTORY', timeSeconds: 30, fainted: 0});
    assert.equal(won.firstClear, true);
    assert.deepEqual(won.overclock, {won: true, crystals: 10000 + won.crystals, bits: 0});
    assert.equal(crystalsOf(app), 95000 + won.crystals + won.overclock.crystals);
    assert.equal(app.getOverclockPercent('ZONE'), 0, 'only the fight it was bought for');
    // The second run of the day is lost: the stake stays spent, nothing comes back.
    assert.equal(app.beginCampaignStage(1, 2).ok, true);
    assert.equal(app.startOverclock('ZONE').ok, true);
    const before = crystalsOf(app);
    const lost = app.settleCampaignStage({outcome: 'DEFEAT', timeSeconds: 30, fainted: 3});
    assert.deepEqual(lost.overclock, {won: false, crystals: 0, bits: 0});
    assert.equal(crystalsOf(app), before);
    assert.equal(app.startOverclock('WORLD').ok, true);
    assert.equal(app.getWorldTripPerks().enemyPercent, 40, 'the world map trip reads its own boost');
    assert.equal(app.getOverclockFrame('TOWER').reason, 'OVERCLOCK_DAILY', 'three runs a day, every mode together');
  } finally { await app.dispose(); }
});

// SUPPLEMENTS_ONE_KIND_20261213: 行商 traded three for one 高級 kind; with those gone it enlarges the workshop's pack.
test('app: 行商 puts two more supplements in a workshop 補給包, only with the keystone', async () => {
  const plain = await endgameApp(maxed([]));
  try {
    assert.equal(plain.app.getWorkshopFrame().offers.find(offer => offer.id === 'supply').pack, 3);
    assert.equal(plain.app.peddleSupply, undefined, 'the three-for-one trade is gone');
  } finally { await plain.app.dispose(); }
  const {app, saved} = await endgameApp(maxed(lineNodes('trader'), {trader: 'trader.peddler'}));
  try {
    assert.equal(app.getWorkshopFrame().offers.find(offer => offer.id === 'supply').pack, 5);
    assert.equal(app.getWorkshopFrame().offers.find(offer => offer.id === 'ticket').pack, 1, 'only the pack grows');
    const bought = app.buyWorkshopOffer('supply', 'supply:gale');
    assert.equal(bought.ok, true, bought.reason); assert.equal(bought.quantity, 5);
    assert.equal(saved().progression.tamerSupplies.owned['supply:gale'], 5);
  } finally { await app.dispose(); }
});

test('app: the 高資質誘餌 is set for the next hunt, one at a time', async () => {
  const {app} = await endgameApp(maxed([]));
  try {
    assert.equal(app.buyWorkshopOffer('lure', 'supply:grade-lure').ok, true);
    assert.equal(app.buyWorkshopOffer('lure', 'supply:grade-lure').ok, true);
    assert.equal(app.useSupply('supply:grade-lure', null).ok, true);
    assert.equal(app.getSuppliesFrame().lure, 'supply:grade-lure');
    assert.equal(app.useSupply('supply:grade-lure', null).reason, 'SUPPLY_ALREADY_ACTIVE');
    assert.equal(app.buyWorkshopOffer('lure', 'supply:grade-lure').reason, 'WORKSHOP_SOLD_OUT', 'two a week');
  } finally { await app.dispose(); }
});

test('app: 疾步 and 蓄能 are read where they act, and link and password battles still read no talent', async () => {
  const {app} = await endgameApp(maxed(['hunter.swift', 'hunter.steady', 'hunter.ropeCare', ...lineNodes('commander')]));
  try {
    assert.equal(app.getWorldTripPerks().tamerSpeed, 0.15, '疾步 3 ranks: the world-map tamer walks 15 % faster');
    assert.equal(app.getBattleCommander(2).openingAwakening, 30, '蓄能 3 ranks: the burst gauge starts 30 points up');
    assert.equal(app.getBattleCommander(3), null, 'link battle');
    assert.equal(app.getBattleCommander(4), null, 'password battle');
    assert.equal(app.canExtractFusion(), false);
    assert.equal(app.fusePartners('none', ['other'], {extract: true}).reason, 'TALENT_NOT_OPEN');
  } finally { await app.dispose(); }
  const breeder = await endgameApp(maxed(lineNodes('breeder'), {breeder: 'breeder.extract'}));
  try { assert.equal(breeder.app.canExtractFusion(), true); } finally { await breeder.app.dispose(); }
});

test('the hunt, battle and journey reads are wired at their one place each', () => {
  const field = source('src/championship/hunt/capture/nativeHuntFieldControls.js');
  assert.match(field, /if\(paralysisPercent&&!was17&&a\.aiState===17&&!a\.tutorialScripted\)a\.counter=Math\.round\(a\.counter\*\(100\+paralysisPercent\)\/100\); \/\/ 穩手/);
  assert.match(field, /emit\("CHAIN_HUNT"\)/);
  const runtime = source('src/championship/app/battleRuntime.js');
  assert.match(runtime, /burst\.boostTeam\(localTeamIndex,options\.commander\?\.openingAwakening\);/);
  const main = source('src/championship/app/main.js');
  assert.match(main, /if \(accepted && overclockMode\) \{/, 'the tower stake is spent only once the match is accepted');
  assert.match(main, /rivalBoost: \(\) => app\.getOverclockPercent\?\.\('ZONE'\) \?\? 0/);
  const arena = source('src/championship/app/dataArenaScreen.js');
  assert.match(arena, /const campaignBoost = campaign\?\.rivalBoost\?\.\(\) \?\? 0;\n    sim = makeSim\(campaignBoost\);/);
  const app = source('src/championship/app/championshipStandaloneApp.js');
  assert.doesNotMatch(app, /feedSyncCrystals\(\)\{[^}]*addSyncExp/, 'R1 stays: crystals never pour into a partner');
});
