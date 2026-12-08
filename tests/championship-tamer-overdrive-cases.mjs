// JOURNEY_MAIN_LINE_TAMER_ENDGAME_20261208 (Owner authorisation 2026-12-08): past Lv.50 crystals pour into the
// 超載認證 (overdrive 0..20, one talent point a level), and a tamer keeps three talent builds. The build in use is the
// top-level nodes/keystones, so every reader stays as it was; title matches still cap the commander line, and
// password, link and online battles still never read a talent.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY} from '../src/championship/app/championshipStandaloneSave.js';
import {createFullQaSaveText} from '../scripts/lib/championshipFullQaSave.mjs';
import {TAMER_LEVEL_MAX, TAMER_OVERDRIVE_MAX, TALENT_PRESET_SLOTS, TAMER_TALENT_POINTS_MAX, TALENT_TREE_POINTS, TALENT_NODES,
  normalizeTamerTalents, tamerTalentPoints, tamerOverdriveRequired, tamerOverdriveToMax, feedTamerOverdrive, feedTamerCrystals,
  talentPresetLock, talentPresetRefusal, switchTalentPreset, talentPresetBuild, activeTalentPreset, talentBuildLine, respecTalents,
  talentRespecCost, learnTalent, commanderCappedTalents, talentSpent, talentSpentInLine, talentValue} from '../src/championship/contracts/productTamerTalents.js';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const top = (extra = {}) => ({version: 1, level: TAMER_LEVEL_MAX, exp: 0, nodes: {}, keystones: {}, respecs: 0, ...extra});

test('an old save loads exactly as it was: no new field appears until it is used', () => {
  const old = {version: 1, level: 37, exp: 120, nodes: {'hunter.memory': 3, 'trader.crystal': 2}, keystones: {}, respecs: 1,
    daily: {day: '2026-12-01', care: 10, hunt: true, battle: false}};
  assert.deepEqual(normalizeTamerTalents(old), old);
  assert.deepEqual(Object.keys(normalizeTamerTalents(top())), ['version', 'level', 'exp', 'nodes', 'keystones', 'respecs']);
  assert.equal(activeTalentPreset(old), 0, 'the build in an old save is preset 1');
  assert.deepEqual(talentPresetBuild(old, 0), {nodes: old.nodes, keystones: {}});
});

test('the overdrive curve: 20,000 for the first level, 172,000 for the last, 1,920,000 for all twenty', () => {
  assert.equal(TAMER_OVERDRIVE_MAX, 20);
  assert.equal(tamerOverdriveRequired(0), 20000);
  assert.equal(tamerOverdriveRequired(19), 172000);
  let total = 0;
  for (let od = 0; od < TAMER_OVERDRIVE_MAX; od++) { assert.equal(tamerOverdriveRequired(od), 20000 + 8000 * od); total += tamerOverdriveRequired(od); }
  assert.equal(total, 1920000);
  assert.equal(tamerOverdriveToMax(top()), 1920000);
  assert.equal(tamerOverdriveToMax(top({level: 49})), 0, 'nothing to pour into below Lv.50');
  assert.equal(tamerOverdriveRequired(-4), 20000);
  assert.equal(tamerOverdriveRequired(99), 172000);
  assert.equal(tamerOverdriveRequired(Number.NaN), 20000);
});

test('101,516 crystals at Lv.50 make overdrive 3 with 17,516 toward the fourth', () => {
  const fed = feedTamerOverdrive(top(), 101516, 101516);
  assert.equal(fed.spent, 101516);
  assert.deepEqual([fed.state.overdriveLevel, fed.state.overdriveExp], [3, 17516]);
  assert.deepEqual(fed.gain.after, {level: 3, exp: 17516, next: 44000});
  assert.equal(fed.gain.levels, 3);
  assert.equal(tamerOverdriveToMax(fed.state), 1920000 - 101516);
  assert.deepEqual(normalizeTamerTalents(fed.state), fed.state, 'the fed state survives a save');
});

test('the overdrive never takes more than it can use, and refuses odd amounts', () => {
  const full = feedTamerOverdrive(top(), 1e12, Number.MAX_SAFE_INTEGER);
  assert.deepEqual([full.spent, full.state.overdriveLevel, full.state.overdriveExp ?? 0], [1920000, 20, 0]);
  assert.equal(feedTamerOverdrive(full.state, 5000, 5000), null, 'nothing past 20');
  assert.equal(feedTamerOverdrive(top({level: 49}), 5000, 5000), null, 'only at Lv.50');
  for (const amount of [0, -5, Number.NaN, Infinity, null]) assert.equal(feedTamerOverdrive(top(), 5000, amount), null, String(amount));
  assert.equal(feedTamerOverdrive(top(), 0, 500), null, 'no crystals, no pour');
  assert.equal(feedTamerOverdrive(top(), 300, 500).spent, 300, 'only what is held');
  assert.equal(feedTamerCrystals(top(), 5000, 5000), null, 'the level pour stays shut at Lv.50');
  // A tampered save is clamped: no overdrive below Lv.50, at most 20, and its EXP stays under the next level.
  assert.deepEqual(normalizeTamerTalents(top({level: 30, overdriveLevel: 9, overdriveExp: 40})), top({level: 30}));
  assert.equal(normalizeTamerTalents(top({overdriveLevel: 999})).overdriveLevel, 20);
  assert.equal(normalizeTamerTalents(top({overdriveLevel: 20, overdriveExp: 5000})).overdriveExp, undefined);
  assert.equal(normalizeTamerTalents(top({overdriveLevel: 2, overdriveExp: 1e9})).overdriveExp, 35999);
  assert.equal(normalizeTamerTalents(top({overdriveLevel: -3, overdriveExp: 2.5})).overdriveLevel, undefined);
});

test('points: each overdrive level is one more, 96 at most, and the tree (125) still makes a tamer choose', () => {
  assert.equal(tamerTalentPoints({level: 50, rank: 9, registered: 232}), 76);
  assert.equal(tamerTalentPoints({level: 50, rank: 9, registered: 232, overdrive: 4}), 80);
  assert.equal(tamerTalentPoints({level: 50, rank: 9, registered: 232, overdrive: 20}), 96);
  assert.equal(tamerTalentPoints({level: 50, rank: 9, registered: 232, overdrive: 999}), 96);
  assert.equal(tamerTalentPoints({level: 49, overdrive: 20}), 48, 'no overdrive points below Lv.50');
  assert.equal(TAMER_TALENT_POINTS_MAX, 96);
  assert.ok(TAMER_TALENT_POINTS_MAX < TALENT_TREE_POINTS);
});

test('title matches still count only 6 + 3 x rank commander points, whatever the overdrive gave', () => {
  const commander = Object.fromEntries(TALENT_NODES.filter(node => node.line === 'commander').map(node => [node.id, node.max]));
  const state = top({overdriveLevel: 20, nodes: commander, keystones: {commander: 'commander.triColor'}});
  for (const rank of [0, 3, 9]) {
    const capped = commanderCappedTalents(state, rank);
    assert.equal(talentSpentInLine({...capped, keystones: {}}, 'commander'), Math.min(27, 6 + 3 * rank), `rank ${rank}`);
  }
  assert.equal(commanderCappedTalents(state, 0).keystones.commander, undefined, 'rank 0: the keystone falls with the cap');
  assert.equal(commanderCappedTalents(state, 9).keystones.commander, 'commander.triColor', 'rank 9: 33 points hold the line and the keystone');
});

test('three builds: slot 1 always, slot 2 at Lv.50, slot 3 at overdrive 5', () => {
  assert.equal(TALENT_PRESET_SLOTS, 3);
  assert.equal(talentPresetLock(top({level: 30}), 0), null);
  assert.equal(talentPresetLock(top({level: 30}), 1), 'LV50');
  assert.equal(talentPresetLock(top(), 1), null);
  assert.equal(talentPresetLock(top({overdriveLevel: 4}), 2), 'OD5');
  assert.equal(talentPresetLock(top({overdriveLevel: 5}), 2), null);
  assert.equal(talentPresetLock(top(), 3), 'UNKNOWN');
  assert.equal(talentPresetRefusal(top({level: 30}), 1, 40), 'TALENT_PRESET_LOCKED');
  assert.equal(talentPresetRefusal(top(), 0, 40), 'TALENT_PRESET_SAME');
  assert.equal(talentPresetRefusal(top(), -1, 40), 'TALENT_PRESET_UNKNOWN');
});

test('switching is free, keeps every build, and a respec clears only the build in use', () => {
  const points = 80;
  const hunt = top({overdriveLevel: 5, respecs: 1, nodes: {'hunter.memory': 3, 'hunter.breath': 3, 'hunter.herdSense': 2}});
  const second = switchTalentPreset(hunt, 1, points);
  assert.deepEqual([second.activePreset, second.nodes, second.respecs], [1, {}, 1], 'an empty build, nothing paid');
  assert.deepEqual(second.presets[0].nodes, hunt.nodes, 'the hunting build waits in slot 1');
  const breeder = learnTalent(learnTalent(second, 'breeder.care', points), 'breeder.care', points);
  assert.equal(talentBuildLine(breeder, talentPresetBuild(breeder, 1)), 'breeder');
  const back = switchTalentPreset(breeder, 0, points);
  assert.deepEqual([back.activePreset ?? 0, back.nodes, back.respecs], [0, hunt.nodes, 1]);
  assert.deepEqual(talentPresetBuild(back, 1).nodes, {'breeder.care': 2});
  assert.equal(talentValue(back, 'memoryG'), 24, 'readers see only the build in use');
  assert.equal(talentValue(back, 'growthPercent'), 0);
  // A respec costs as before (the first free, then 500) and leaves the other builds alone.
  assert.equal(talentRespecCost(back), 500);
  const cleared = respecTalents(back);
  assert.deepEqual([cleared.nodes, cleared.respecs, talentPresetBuild(cleared, 1).nodes], [{}, 2, {'breeder.care': 2}]);
  // Three slots round trip through a save.
  const third = switchTalentPreset(back, 2, points);
  assert.deepEqual(normalizeTamerTalents(JSON.parse(JSON.stringify(third))), third);
  // A build that needs more points than the tamer has now is refused, never trimmed.
  assert.equal(talentPresetRefusal(back, 1, 1), 'TALENT_PRESET_OVER_POINTS');
  assert.equal(switchTalentPreset(back, 1, 1), null);
});

test('a tampered save is cleaned: unknown talents, extra slots, a locked slot in use and long names', () => {
  const tampered = top({overdriveLevel: 2, activePreset: 2, nodes: {'hunter.memory': 9, 'nope.x': 3},
    presets: [{name: 'x'.repeat(80), nodes: {'breeder.care': 2, 'evil': 1}, keystones: {hunter: 'trader.peddler'}},
      {nodes: {'trader.crystal': 1}, keystones: {trader: 'trader.bountyHunter'}}, 'junk', {nodes: {'hunter.breath': 1}}]});
  const clean = normalizeTamerTalents(tampered);
  assert.equal(clean.activePreset, undefined, 'slot 3 needs overdrive 5: back to slot 1');
  assert.deepEqual(clean.nodes, {'hunter.memory': 3});
  assert.equal(clean.presets.length, 3);
  assert.equal(clean.presets[0].name.length, 24);
  assert.deepEqual([clean.presets[0].nodes, clean.presets[0].keystones], [{}, {}], 'the slot in use keeps only its name');
  assert.deepEqual(clean.presets[1], {nodes: {'trader.crystal': 1}, keystones: {trader: 'trader.bountyHunter'}});
  assert.equal(clean.presets[2], null);
  assert.deepEqual(normalizeTamerTalents({...top(), presets: [null, null, null]}), top(), 'empty slots are not written');
  assert.deepEqual(normalizeTamerTalents(clean), clean);
});

async function makeApp(talents, crystals) {
  const data = new Map(), storage = {getItem: key => data.get(key) ?? null, removeItem: key => data.delete(key), setItem: (key, value) => data.set(key, value)};
  const cages = read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
  const make = () => createChampionshipStandaloneApp({storage, locks: null, cages, catalog: read('src/data/championship/catalogs/creature-species.r1.json'),
    rngClock: () => ({hour: 13, minute: 20, second: 50}), now: () => '2026-12-08T00:00:00.000Z'});
  const first = make(); await first.newGame(); first.save();
  const save = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  save.progression.tamerTalents = talents;
  save.progression.syncLevels = {version: 1, partners: {}, crystals};
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
  const app = make(); await app.continueGame();
  return {app, make, saved: () => JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY))};
}

test('app: pour 101,516 crystals at Lv.50, switch builds in one save, and reload without losing anything', async () => {
  const {app, make, saved} = await makeApp(top({nodes: {'hunter.memory': 3}}), 101516);
  let reloaded = null;
  try {
    const before = app.getTamerTalentFrame();
    assert.deepEqual([before.overdrive.open, before.overdrive.level, before.overdrive.next], [true, 0, 20000]);
    assert.deepEqual(before.presets.slots.map(slot => slot.lock), [null, null, 'OD5']);
    const fed = app.feedTamerCrystals(101516);
    assert.deepEqual([fed.ok, fed.overdrive, fed.spent, fed.crystals], [true, true, 101516, 0]);
    const after = app.getTamerTalentFrame();
    assert.deepEqual([after.overdrive.level, after.overdrive.exp, after.overdrive.next, after.points - before.points], [3, 17516, 44000, 3]);
    assert.equal(app.switchTamerTalentPreset(2).reason, 'TALENT_PRESET_LOCKED');
    assert.deepEqual(app.switchTamerTalentPreset(1), {ok: true, slot: 1});
    const switched = app.getTamerTalentFrame();
    assert.deepEqual([switched.presets.active, switched.spent, switched.presets.slots[0].spent, switched.presets.slots[0].line], [1, 0, 3, 'hunter']);
    assert.deepEqual([saved().progression.tamerTalents.activePreset, saved().progression.tamerTalents.overdriveLevel], [1, 3]);
    await app.dispose();
    reloaded = make(); await reloaded.continueGame();
    const again = reloaded.getTamerTalentFrame();
    assert.deepEqual([again.overdrive.level, again.overdrive.exp, again.presets.active, again.presets.slots[0].spent], [3, 17516, 1, 3]);
  } finally { await (reloaded ?? app).dispose(); }
});

test('app: password and link battles never read talents or the overdrive; title matches stay capped', async () => {
  const commander = Object.fromEntries(TALENT_NODES.filter(node => node.line === 'commander').map(node => [node.id, node.max]));
  const {app} = await makeApp(top({overdriveLevel: 20, nodes: commander, keystones: {commander: 'commander.triColor'}}), 0);
  try {
    assert.equal(app.getBattleCommander(3), null, 'link');
    assert.equal(app.getBattleCommander(4), null, 'password');
    assert.equal(app.getBattleCommander(99), null);
    const free = app.getBattleCommander(2), title = app.getBattleCommander(0);
    assert.ok(free && title);
    assert.ok(title.ultimatePercent <= free.ultimatePercent);
  } finally { await app.dispose(); }
});

test('the spent total of a build in a slot is what the frame shows', () => {
  const state = switchTalentPreset(top({nodes: {'trader.crystal': 3}}), 1, 60);
  assert.equal(talentSpent({...state, ...talentPresetBuild(state, 0)}), 3);
});
