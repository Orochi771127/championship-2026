// ROADMAP_R1B_20261118: a shop row, a hunt tool or a hunt gate that asks for a tamer rank opens at that rank OR at
// the tamer level that stands for it (5 levels a rank). The title rules, the ranch land, the generation licence,
// the Sync cap and the burst tier keep reading the rank the titles gave.
// Plan: docs/planning/TAMER_PROGRESSION_ROADMAP_2026-11-18_ZH_TW.md, batch R1b.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY} from '../src/championship/app/championshipStandaloneSave.js';
import {TAMER_LEVELS_PER_RANK, TAMER_LEVEL_RANK_MAX, TAMER_LEVEL_MAX, tamerLevelRank, tamerLevelForRank, tamerExpRequired}
  from '../src/championship/contracts/productTamerTalents.js';
import {CHAMPIONSHIP_GATES} from '../src/championship/gate/gateCatalog.js';
import {listShopRecords} from '../src/championship/shop/shopCatalog.js';
import {shopUnlockText} from '../src/championship/app/huntToolFamilyCards.js';
import {talentText} from '../src/championship/text/tamerTalentText.js';
import {uiText} from '../src/championship/text/uiText.js';
import {setLocale} from '../src/championship/text/locale.js';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const tamer = (level, exp = 0) => ({version: 1, level, exp, nodes: {}, keystones: {}, respecs: 0});

test('five tamer levels stand for one rank, up to rank 9 at Lv.45', () => {
  assert.deepEqual([TAMER_LEVELS_PER_RANK, TAMER_LEVEL_RANK_MAX], [5, 9]);
  assert.deepEqual([1, 4, 5, 9, 10, 44, 45, 50].map(tamerLevelRank), [0, 0, 1, 1, 2, 8, 9, 9]);
  assert.deepEqual([0, 1, 5, 9, 12].map(tamerLevelForRank), [0, 5, 25, 45, 45]);
  assert.deepEqual([undefined, NaN, -3].map(tamerLevelRank), [0, 0, 0]);
  for (let rank = 0; rank <= TAMER_LEVEL_RANK_MAX; rank++) assert.equal(tamerLevelRank(tamerLevelForRank(rank)), rank);
  assert.ok(tamerLevelForRank(TAMER_LEVEL_RANK_MAX) <= TAMER_LEVEL_MAX);
  // Every rank the shop and the gates ask for can be reached by level.
  const asked = [...listShopRecords().filter(r => r.unlockKind === 'TAMER_RANK_THRESHOLD').map(r => r.unlockParameter),
    ...CHAMPIONSHIP_GATES.filter(g => g.unlockKind === 1).map(g => g.unlockParameter)];
  assert.ok(asked.length > 0);
  assert.ok(asked.every(rank => rank >= 1 && rank <= TAMER_LEVEL_RANK_MAX));
});

async function levelApp(talents, {crystals = 0} = {}) {
  const data = new Map(), storage = {getItem: key => data.get(key) ?? null, removeItem: key => data.delete(key), setItem: (key, value) => data.set(key, value)};
  const cages = read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
  const make = () => createChampionshipStandaloneApp({storage, locks: null, cages, catalog: read('src/data/championship/catalogs/creature-species.r1.json'),
    rngClock: () => ({hour: 13, minute: 20, second: 50}), now: () => '2026-11-18T00:00:00.000Z'});
  const first = make(); await first.newGame(); first.save();
  // A plain new save: title rank 0 and every rank-gated shop row still hidden (the full QA save shows them all).
  const save = JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY));
  await first.dispose();
  assert.equal(save.progression.tamerRank ?? 0, 0);
  if (talents) save.progression.tamerTalents = talents;
  save.progression.syncLevels = {version: 1, partners: {}, crystals};
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
  const app = make(); await app.continueGame();
  return app;
}
const rankGates = rank => CHAMPIONSHIP_GATES.filter(g => g.unlockKind === 1 && g.unlockParameter === rank).map(g => g.gateId);
const gateState = (app, gateId) => app.getGates().find(g => g.gateId === gateId)?.state;

test('app: with no title won a tamer of Lv.10 IS rank 2 everywhere (TAMER_RANK_UNIFIED_20261216)', async () => {
  const low = await levelApp(tamer(4));
  try {
    assert.equal(low.getTamerRank(), 0);
    for (const gateId of [...rankGates(1), ...rankGates(2)]) assert.equal(gateState(low, gateId), 'LOCKED', gateId);
    assert.deepEqual(low.getTamerTalentFrame().unlock, {rank: 0, titleRank: 0, levelRank: 0, nextRank: 1, nextLevel: 5});
  } finally { await low.dispose(); }
  const app = await levelApp(tamer(10));
  try {
    for (const gateId of [...rankGates(1), ...rankGates(2)]) assert.equal(gateState(app, gateId), 'AVAILABLE', gateId);
    for (const gateId of rankGates(3)) {
      assert.equal(gateState(app, gateId), 'LOCKED', gateId);
      const admission = app.getGateAdmission(gateId);
      assert.deepEqual([admission.reason, admission.unlockParameter, admission.unlockLevel, admission.unlockRankName], ['GATE_LOCKED', 3, 15, '白階']);
    }
    // One rank: the card, the title entry tiers, the caps and the hand all read 2; the title counter stays the save's own.
    assert.equal(app.getTamerRank(), 2);
    assert.equal(app.getTitleRank(), 0, 'the original title counter is not touched');
    assert.equal(app.getTitleProgress().rank, 2);
    assert.equal(app.getSyncCap(), (await import('../src/championship/contracts/productSyncLevel.js')).syncCapForRank(2));
    app.save();
    assert.deepEqual(app.getTamerTalentFrame().unlock, {rank: 2, titleRank: 0, levelRank: 2, nextRank: 3, nextLevel: 15});
  } finally { await app.dispose(); }
});

test('app: crystals that raise the tamer to Lv.5 open the rank 1 shop rows and gates at once', async () => {
  const app = await levelApp(tamer(4), {crystals: 5000});
  try {
    const rankOne = listShopRecords().filter(r => r.unlockKind === 'TAMER_RANK_THRESHOLD' && r.unlockParameter === 1).map(r => r.shopRecordIndex);
    assert.ok(rankOne.length > 0);
    const unlocked = () => app.getShopFrame().listings.filter(row => rankOne.includes(row.shopRecordIndex)).length;
    assert.equal(app.getShopFrame().lockedListings.filter(row => rankOne.includes(row.shopRecordIndex)).length, rankOne.length);
    assert.equal(unlocked(), 0);
    const fed = app.feedTamerCrystals(tamerExpRequired(4));
    assert.deepEqual([fed.ok, fed.gain.after.level], [true, 5]);
    assert.equal(unlocked(), rankOne.length);
    for (const gateId of rankGates(1)) assert.equal(gateState(app, gateId), 'AVAILABLE', gateId);
    assert.equal(app.getTamerRank(), 1, 'Lv.5 is rank 1, the one rank every screen shows');
    assert.equal(app.getTitleRank(), 0);
  } finally { await app.dispose(); }
});

test('RANK_UP_CEREMONY_20261216: a rank rise waits to be shown once, whatever raised it', async () => {
  const app = await levelApp(tamer(4), {crystals: 50000});
  try {
    assert.equal(app.getPendingRankUp(), null, 'a load starts from the rank it finds');
    app.feedTamerCrystals(tamerExpRequired(4));
    assert.deepEqual(app.getPendingRankUp(), {before: 0, after: 1, level: 5}, 'Lv.5: rank 0 -> 1, not shown yet');
    assert.deepEqual(app.getPendingRankUp(), {before: 0, after: 1, level: 5}, 'reading it does not spend it');
    app.markRankShown();
    assert.equal(app.getPendingRankUp(), null, 'shown once');
    // A title win lifts the one rank past the level: two rungs in one rise.
    app.setTamerRank(3);
    assert.deepEqual(app.getPendingRankUp(), {before: 1, after: 3, level: 5});
    app.markRankShown();
    // A level that does not pass the rank already held is no rise.
    for (let level = 5; level < 10; level++) app.feedTamerCrystals(tamerExpRequired(level));
    assert.equal(app.getTamerTalentFrame().level, 10);
    assert.equal(app.getPendingRankUp(), null, 'Lv.10 is rank 2, under the title rank 3');
    // A rank that falls (a tool or a reset) is taken silently, and the next rise counts from there.
    app.setTamerRank(0);
    assert.equal(app.getTamerRank(), 2);
    assert.equal(app.getPendingRankUp(), null);
    app.setTamerRank(3);
    assert.deepEqual(app.getPendingRankUp(), {before: 2, after: 3, level: 10});
    const core = source('src/championship/app/championshipStandaloneApp.js');
    assert.match(core, /if\(rankShown===null\)rankShown=tamerRank\(\);\s+tamerTalents=paid\.state;/, 'EXP paid before any screen read the rank still counts from the rank as it stood');
    assert.match(core, /if\(tamerRank\(\)>rankShown\)for\(const listener of \[\.\.\.rankListeners\]\)/, 'EXP paid outside a screen change tells the observers');
    let told = 0; const stop = app.subscribeRankUp(() => { told += 1; }); stop();
    assert.equal(told, 0);
  } finally { await app.dispose(); }
});

test('the lock copy names the one rank and its level in five languages, and stays short', () => {
  try {
    for (const locale of ['zh-Hant', 'en', 'ja', 'th', 'vi']) {
      setLocale(locale);
      const gate = uiText('「{rank}」（馴獸師 Lv.{level}）開放。', {rank: 3, level: 15});
      assert.match(gate, /3/); assert.match(gate, /Lv\.15/, locale);
      assert.match(shopUnlockText({kind: 'TAMER_RANK_THRESHOLD', parameter: 2}), /Lv\.10/, locale);
      assert.match(shopUnlockText({kind: 'TAMER_RANK_THRESHOLD', parameter: 2}, {short: true}), /Lv\.10/, locale);
      assert.match(talentText('unlock', {level: 15, rank: 'R'}, locale), /Lv\.15.*R|R.*Lv\.15/, locale);
      assert.ok(uiText('馴獸師每 5 級升 1 階，贏頭銜可提前升階').length > 0);
    }
    setLocale('zh-Hant');
    for (const line of [uiText('「{rank}」（馴獸師 Lv.{level}）開放。', {rank: 9, level: 45}), uiText('馴獸師每 5 級升 1 階，贏頭銜可提前升階'),
      shopUnlockText({kind: 'TAMER_RANK_THRESHOLD', parameter: 9}), talentText('unlock', {level: 45, rank: '大師'}, 'zh-Hant')]) {
      assert.ok([...line].length <= 24, `${line} is ${[...line].length} characters`);
    }
  } finally { setLocale('zh-Hant'); }
});

test('every reader takes the one rank; only the title result routine and the save touch the title counter', () => {
  const app = source('src/championship/app/championshipStandaloneApp.js');
  assert.match(app, /return \{ tamerRank: unlockRank\(\), battleBadges:/);
  assert.match(app, /const unlockRank = tamerRank;/);
  assert.match(app, /return tutorialBaseline \? tamerRankValue : tamerUnifiedRank\(tamerRankValue, tamerTalents\?\.level \?\? 1\);/);
  assert.doesNotMatch(source('src/championship/app/vs2Screens.js'), /productTamerTalents/, 'the gate screen reads the level from its admission');
  assert.match(app, /function publishScreens\(\) \{\s+syncUnlockRank\(\);/);
  assert.match(app, /function publishRaising\(\) \{\s+syncUnlockRank\(\);/);
  assert.match(app, /getSyncCap\(\)\{return syncCapForRank\(tamerRank\(\)\);\}/);
  assert.match(app, /burstTierForRank\(tamerRank\(\)\)/);
  assert.match(app, /slotCountForTamerRank\(tamerRank\(\)\)/);
  // What is left of the title counter: its declaration, the rule above, load, reset, the save, the two title results, the QA setter.
  const left = app.split('\n').filter(line => line.includes('tamerRankValue') && !/^\s*(\*|\/\/)/.test(line));
  assert.ok(left.every(line => /let tamerRankValue|tamerUnifiedRank\(tamerRankValue|tamerRank:tamerRankValue|normalizeTamerRank|beforeRank|resolveNativeTitleResult|tamerRankValue=r\.rank|tamerRankValue = 0|titleRank:tamerRankValue|return tamerRankValue|tamerRankValue !== previousRank|previousRank = tamerRankValue/.test(line)), left.join('\n'));
  assert.match(source('src/championship/app/tamerInfoScreen.js'), /cm-rank-unlocks__note/);
  assert.match(source('src/championship/app/tamerTalentPanel.js'), /cm-talents__unlock/);
  assert.match(source('src/championship/app/styles.css'), /\.cm-talents__unlock \{/);
  assert.match(source('src/championship/app/styles.css'), /\.cm-rank-unlocks__note \{/);
});

test('TAMER_RANK_UNIFIED_20261216: the rule is the higher of level rank and title rank, 0..9', async () => {
  const {tamerUnifiedRank} = await import('../src/championship/contracts/productTamerTalents.js');
  assert.deepEqual([[0, 1], [0, 4], [0, 5], [0, 14], [0, 15], [3, 7], [1, 50], [9, 1], [12, 1], [-1, 9], [undefined, undefined]]
    .map(([title, level]) => tamerUnifiedRank(title, level)), [0, 0, 1, 2, 3, 3, 9, 9, 12, 1, 0]);
});

test('TAMER_RANK_UNIFIED_20261216: Lv.14 with no title is 紅階 on every reader; a title win can only lift it', async () => {
  const app = await levelApp(tamer(14));
  try {
    const {skillCardHandSize} = await import('../src/championship/contracts/productTamerSkillCards.js');
    const {tamerTalentPoints} = await import('../src/championship/contracts/productTamerTalents.js');
    assert.equal(app.getTamerRank(), 2);
    assert.deepEqual(app.getTamerTalentFrame().unlock, {rank: 2, titleRank: 0, levelRank: 2, nextRank: 3, nextLevel: 15});
    assert.equal(app.getTamerTalentFrame().points, tamerTalentPoints({level: 14, rank: 2, registered: app.getRegisteredSpecies?.().length ?? 0}));
    assert.equal(skillCardHandSize(1, app.getTamerRank()), 1);
    // The QA setter writes the title counter: below the level rank nothing moves, above it the one rank follows.
    app.setTamerRank(1);
    assert.deepEqual([app.getTitleRank(), app.getTamerRank()], [1, 2]);
    app.setTamerRank(4);
    assert.deepEqual([app.getTitleRank(), app.getTamerRank(), app.getTitleProgress().rank], [4, 4, 4]);
    assert.deepEqual(app.getTamerTalentFrame().unlock, {rank: 4, titleRank: 4, levelRank: 2, nextRank: 5, nextLevel: 25});
  } finally { await app.dispose(); }
});

test('TAMER_RANK_UNIFIED_20261216: the ladder lists each rank with its level, title matches and badge goods', async () => {
  const {RANK_UNLOCKS} = await import('../src/championship/app/rankUnlocks.js');
  assert.deepEqual(RANK_UNLOCKS.map(row => row.level), [0, 5, 10, 15, 20, 25, 30, 35, 40, 45]);
  assert.deepEqual(RANK_UNLOCKS.map(row => row.titles), [11, 0, 14, 0, 14, 0, 14, 0, 8, 0]);
  assert.equal(RANK_UNLOCKS.reduce((sum, row) => sum + row.titles, 0), 61);
  // Every badge-gated shop row and gate hangs on a rung: 38 shop rows + 3 gates.
  assert.equal(RANK_UNLOCKS.reduce((sum, row) => sum + row.badgeGoods, 0), 41);
  assert.deepEqual(RANK_UNLOCKS.filter(row => row.cards).map(row => [row.rank, row.cards]), [[3, 2], [6, 3]]);
  const info = source('src/championship/app/tamerInfoScreen.js');
  assert.match(info, /cm-rank-unlocks__level/);
  assert.match(info, /uiText\("\{level\} 級", \{ level: row\.level \}\)/);
  assert.match(info, /uiText\("徽章商品 \{n\} 項", \{ n: row\.badgeGoods \}\)/);
  assert.match(source('src/championship/app/journeyScreen.js'), /cm-journey__pour-rank/);
  try {
    for (const locale of ['en', 'ja', 'th', 'vi']) {
      setLocale(locale);
      for (const key of ['徽章商品 {n} 項', '技能卡手牌 {n} 張', '馴獸師每 5 級升 1 階，贏頭銜可提前升階', '{rank}（Lv.{level}）開放', '尚未開放：升到「{rank}」（馴獸師 Lv.{level}）。'])
        assert.notEqual(uiText(key, {n: 3, rank: 'R', level: 5}), key.replace('{n}', '3').replace('{rank}', 'R').replace('{level}', '5'), `${locale}: ${key}`);
    }
  } finally { setLocale('zh-Hant'); }
});

test('TAMER_RANK_UNIFIED_20261216: the arena ladder keeps its own words, never a tamer rank name', async () => {
  const {tamerRankName} = await import('../src/championship/text/zhHant.js');
  const arena = source('src/championship/text/dataArenaText.js');
  for (const locale of ['zh-Hant', 'en']) {
    setLocale(locale);
    const names = Array.from({length: 10}, (_, rank) => tamerRankName(rank));
    for (const id of ['BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'MASTER', 'CHAMPION'])
      for (const match of arena.matchAll(new RegExp(`"rank\\.${id}": "([^"]+)"`, 'g')))
        assert.ok(!names.some(name => match[1].startsWith(name)), `${id}: ${match[1]}`);
  }
  setLocale('zh-Hant');
});
