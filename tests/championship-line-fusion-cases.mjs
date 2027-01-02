import assert from 'node:assert/strict';
import { createPartnerListView } from "../src/championship/app/partnerListScreen.js";
import { setLocale } from "../src/championship/text/locale.js";
import { uiText } from "../src/championship/text/uiText.js";
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY} from '../src/championship/app/championshipStandaloneSave.js';
import {createFullQaSaveText} from '../scripts/lib/championshipFullQaSave.mjs';
import {nativeHuntSpeciesByIndex} from '../src/championship/hunt/capture/nativeHuntSources.js';
import {TALENT_NODES, talentOpen} from '../src/championship/contracts/productTamerTalents.js';
import {speciesName} from '../src/championship/text/zhHant.js';
import {applyGradeHeadStart, gradeBeatsAll, fusionInheritance, fusionLineMultiplier, fusionLineRelation, isSameLineFusion, fusionExp, fusionGradeMultiplier, FUSION_MAX_FODDER} from '../src/championship/contracts/productLineFusion.js';
import {syncExpRequired, fuseSyncPartners, syncTotalExp, syncOf, normalizeSyncLevels, SYNC_LEVEL_MAX}
  from '../src/championship/contracts/productSyncLevel.js';

// LINE_FUSION_20261117 P2 (docs/planning/LINE_FUSION_AND_HUNT_HERDS_PLAN_2026-11-17_ZH_TW.md section 4).

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const ancestorsOf = index => nativeHuntSpeciesByIndex(index).ancestors;
const S_GRADE = {grade: 'S', q: [90, 90, 90, 90, 90, 90]};

test('full-line fusion classifies same species, lower line, and cross-line tiers cleanly', () => {
  // Species 87 grows from 34 or 66; 34 grows from 21. 96 also grows from 34: a side branch of 87.
  assert.equal(fusionLineMultiplier(87, 87, ancestorsOf), 1);
  assert.equal(fusionLineMultiplier(87, 34, ancestorsOf), 0.6);
  assert.equal(fusionLineMultiplier(87, 21, ancestorsOf), 0.6, 'two stages down is still its line');
  assert.equal(fusionLineMultiplier(87, 96, ancestorsOf), 0.35, 'side branch is allowed at cross-line rate');
  assert.equal(fusionLineMultiplier(34, 87, ancestorsOf), 0.35, 'higher stage is allowed at cross-line rate');
  assert.equal(fusionLineMultiplier(87, 79, ancestorsOf), 0.35, 'unrelated line is allowed at cross-line rate');
  assert.equal(fusionLineMultiplier(87, null, ancestorsOf), 0);
  assert.equal(fusionLineRelation(87, 87, ancestorsOf), 'SAME_SPECIES');
  assert.equal(fusionLineRelation(87, 34, ancestorsOf), 'LOWER_STAGE');
  assert.equal(fusionLineRelation(87, 79, ancestorsOf), 'CROSS_LINE');
  assert.equal(isSameLineFusion(87, 34, ancestorsOf), true);
  assert.equal(isSameLineFusion(87, 79, ancestorsOf), false);
});

test('one B fodder of the base species pays a quarter of the level, as the plan table says', () => {
  const table = {1: 20, 10: 448, 20: 1141, 30: 1973, 40: 2910, 49: 3827};
  for (const [level, exp] of Object.entries(table)) assert.equal(fusionExp({required: syncExpRequired(Number(level)), grade: 'B', line: 1}), exp);
  assert.deepEqual(['S', 'A', 'B', 'C', null].map(fusionGradeMultiplier), [1.6, 1.25, 1, 0.8, 1]);
  const required = syncExpRequired(20);
  assert.equal(fusionExp({required, grade: S_GRADE, line: 0.6}), Math.round(required * 0.25 * 1.6 * 0.6));
  assert.equal(fusionExp({required, grade: 'B', line: 1, carried: 301}), 1141 + 150, 'half of the Sync EXP the fodder had gathered');
  assert.equal(fusionExp({required, grade: 'B', line: 0}), 0);
});

// ROADMAP_R3_20261118: the Sync record also carries the stars; these cases read the level part of it.
const levelOf = sync => ({level: sync.level, exp: sync.exp, next: sync.next});

test('each fodder is paid on the level the base has at that moment, and a saved fodder loses its record', () => {
  const state = {version: 1, crystals: 0, partners: {base: {level: 1, exp: 0, rebirths: 0}, old: {level: 3, exp: 10, rebirths: 0, grade: S_GRADE}}};
  assert.equal(syncTotalExp(state, 'old'), syncExpRequired(1) + syncExpRequired(2) + 10);
  const fused = fuseSyncPartners(state, 'base', [{instanceId: 'old', grade: S_GRADE, line: 1}, {grade: null, line: 1}, {grade: 'C', line: 0.6}]);
  let level = 1, exp = 0, total = 0;
  for (const [grade, line, carried] of [[S_GRADE, 1, syncTotalExp(state, 'old')], [null, 1, 0], ['C', 0.6, 0]]) {
    let gain = fusionExp({required: syncExpRequired(level), grade, line, carried}); total += gain;
    while (gain > 0) { const need = syncExpRequired(level) - exp; if (gain < need) { exp += gain; gain = 0; } else { gain -= need; level += 1; exp = 0; } }
  }
  assert.equal(fused.total, total);
  assert.deepEqual(levelOf(syncOf(fused.state, 'base')), {level, exp, next: syncExpRequired(level)});
  // R3: S same species 4 + ungraded same species 2 + a lower stage 1 = 7 points: one star (6) and 1 over.
  assert.deepEqual([fused.starPoints, syncOf(fused.state, 'base').star, syncOf(fused.state, 'base').starPoints], [7, 2, 1]);
  assert.equal(fused.state.partners.old, undefined, 'the fodder has no Sync record left');
  assert.deepEqual(state.partners.old.grade, S_GRADE, 'the input state is not changed');
  assert.equal(fused.summary.amount, total); assert.equal(fused.summary.before.level, 1); assert.equal(fused.summary.after.level, level);
  assert.ok(fused.summary.arenaPowerPercent.after > fused.summary.arenaPowerPercent.before, 'fusion summary reports immediate 3v3 power increase');
  assert.ok(fused.summary.vitalPercent.after > fused.summary.vitalPercent.before, 'fusion summary reports immediate vital increase');
  // Single same-species fodder at Lv.1 still moves combat power even before a level-up or star-up.
  const firstOnly = fuseSyncPartners({version: 1, crystals: 0, partners: {base: {level: 1, exp: 0, rebirths: 0}}}, 'base', [{grade: 'B', line: 1}]);
  assert.equal(firstOnly.summary.before.level, 1);
  assert.equal(firstOnly.summary.after.level, 1);
  assert.deepEqual(firstOnly.summary.arenaPowerPercent, {before: 0, after: 1});
  assert.deepEqual(firstOnly.summary.vitalPercent, {before: 0, after: 0.7});
});

test('fusion refuses more than five fodder, the base itself and a fodder outside the line; Lv.50 turns it into crystals', () => {
  const state = normalizeSyncLevels({version: 1, crystals: 5, partners: {base: {level: SYNC_LEVEL_MAX, exp: 0, rebirths: 0}}});
  assert.equal(fuseSyncPartners(state, 'base', []), null);
  assert.equal(fuseSyncPartners(state, 'base', Array.from({length: FUSION_MAX_FODDER + 1}, () => ({line: 1}))), null);
  assert.equal(fuseSyncPartners(state, 'base', [{instanceId: 'base', line: 1}]), null);
  assert.equal(fuseSyncPartners(state, 'base', [{line: 0}]), null);
  const fused = fuseSyncPartners(state, 'base', [{line: 1}]);
  assert.equal(syncOf(fused.state, 'base').level, SYNC_LEVEL_MAX);
  assert.equal(fused.overflow, fused.total);
  assert.equal(fused.state.crystals, 5 + fused.total);
});

// ---- The application: ranch fusion in one save ----

function harness() {
  const data = new Map();
  const storage = {failing: false, getItem: key => data.get(key) ?? null, removeItem: key => data.delete(key),
    setItem(key, value) { if (this.failing) throw new Error('QUOTA'); data.set(key, value); }};
  const cages = read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
  const make = () => createChampionshipStandaloneApp({storage, locks: null, cages,
    catalog: read('src/data/championship/catalogs/creature-species.r1.json'),
    rngClock: () => ({hour: 13, minute: 20, second: 50}), now: () => '2026-11-17T00:00:00.000Z'});
  return {data, storage, cages, make};
}
const idOf = n => `championship:2026:instance:000${n}`;

/** The QA ranch (species 87, 96, 101, 79, 97) with partner 2 made a second 87 and partner 3 its lower stage 34. */
async function fusionApp(tweak = () => {}) {
  const {data, storage, cages, make} = harness();
  const first = make();
  await first.newGame(); first.save();
  const save = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  const byId = id => save.raising.collection.find(entry => entry.instanceId === id);
  for (const [n, species] of [[2, 87], [3, 34]]) {
    const entry = byId(idOf(n));
    entry.nativeProfile.fields['000'] = species; entry.speciesId = `species-${String(species).padStart(3, '0')}`;
  }
  tweak(byId);
  save.progression.syncLevels = {version: 1, crystals: 0, partners: {
    [idOf(1)]: {level: 12, exp: 100, rebirths: 0},
    [idOf(2)]: {level: 3, exp: 10, rebirths: 0, grade: S_GRADE}}};
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
  const app = make();
  await app.continueGame();
  return {app, storage, make, saved: () => JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY))};
}

// FUSION_NAMES_20261214 (Owner phone report): an unnamed fodder read "SPECIES 044" in the partner page's fusion list.
// The QA save names every partner, so the names are taken away here: none / an old saved code / a real nickname.
test('fusion fodders carry the partner card name, never an internal species code', async () => {
  const {app} = await fusionApp(byId => {
    delete byId(idOf(3)).displayName;
    byId(idOf(2)).displayName = 'SPECIES 087';
  });
  try {
    const names = Object.fromEntries(app.getFusionCandidates(idOf(1)).fodders.map(f => [f.instanceId, f.displayName]));
    assert.equal(names[idOf(3)], speciesName(34), 'no nickname: the species name');
    assert.equal(names[idOf(2)], speciesName(87), 'a code saved as a name by an old build: localized');
    for (const name of Object.values(names)) assert.doesNotMatch(name, /SPECIES|species-/i);
  } finally { await app.dispose(); }
  const named = await fusionApp(byId => { byId(idOf(3)).displayName = '小綠'; });
  try {
    assert.equal(named.app.getFusionCandidates(idOf(1)).fodders.find(f => f.instanceId === idOf(3)).displayName, '小綠');
  } finally { await named.app.dispose(); }
});

test('the ranch lists all lines sorted same -> lower -> cross, and only locked partners are refused', async () => {
  const {app} = await fusionApp();
  try {
    const frame = app.getFusionCandidates(idOf(1));
    const byId = Object.fromEntries(frame.fodders.map(f => [f.instanceId, f]));
    assert.deepEqual([byId[idOf(2)].line, byId[idOf(2)].grade, byId[idOf(2)].refusal, byId[idOf(2)].relation], [1, 'S', null, 'SAME_SPECIES']);
    assert.deepEqual([byId[idOf(3)].line, byId[idOf(3)].grade, byId[idOf(3)].refusal, byId[idOf(3)].relation], [0.6, null, null, 'LOWER_STAGE']);
    assert.deepEqual([byId[idOf(4)].line, byId[idOf(4)].refusal, byId[idOf(4)].relation], [0.35, null, 'CROSS_LINE']);
    assert.equal(frame.max, FUSION_MAX_FODDER);
    assert.equal(frame.base.level, 12);
    assert.ok(app.getFusionCandidates(idOf(4)).fodders.length > 0, 'species 79 can now fuse cross-line partners');
    const preview = app.previewPartnerFusion(idOf(1), [idOf(2), idOf(3)]);
    const first = fusionExp({required: syncExpRequired(12), grade: S_GRADE, line: 1, carried: syncExpRequired(1) + syncExpRequired(2) + 10});
    assert.ok(preview.amount > first);
    const crossPreview = app.previewPartnerFusion(idOf(1), [idOf(4)]);
    assert.ok(crossPreview && crossPreview.amount > 0, 'cross-line fodder previews positive EXP');
    assert.equal(app.previewPartnerFusion(idOf(1), [idOf(2), idOf(2)]), null, 'the same fodder twice');
    const mainId = app.getRaisingInstances().find(entry => !entry.instanceId.startsWith('championship:2026:instance:')).instanceId;
    app.togglePartnerLock(mainId, true);
    assert.deepEqual(app.fusePartners(idOf(1), [mainId]), {ok: false, reason: 'FUSION_LOCKED'});
    app.togglePartnerLock(mainId, false);
    assert.ok(app.previewPartnerFusion(idOf(1), [mainId])?.amount > 0, 'unlocked first partner can be fused');
  } finally { await app.dispose(); }
});

test('a failed save leaves the ranch, the Sync records and the save exactly as they were', async () => {
  const {app, storage, saved} = await fusionApp();
  try {
    const before = saved(), roster = app.getRaisingInstances().map(entry => entry.instanceId), level = app.getSyncLevel(idOf(1));
    storage.failing = true;
    assert.deepEqual(app.fusePartners(idOf(1), [idOf(2), idOf(3)]), {ok: false, reason: 'SAVE_FAILED'});
    storage.failing = false;
    assert.deepEqual(app.getRaisingInstances().map(entry => entry.instanceId), roster);
    assert.deepEqual(app.getSyncLevel(idOf(1)), level);
    assert.equal(app.getPartnerGrade(idOf(2)).grade, 'S');
    assert.deepEqual(saved(), before);
  } finally { await app.dispose(); }
});

test('fusing pays the base, removes the fodder and their records, keeps the Dex, and survives a reload', async () => {
  const {app, make, saved} = await fusionApp();
  let reloaded = null;
  try {
    const expected = app.previewPartnerFusion(idOf(1), [idOf(2), idOf(3)]);
    const registered = () => app.getDatabaseFrame().entries.filter(row => row.state === 'REGISTERED').map(row => row.speciesId);
    const dexBefore = registered();
    const done = app.fusePartners(idOf(1), [idOf(2), idOf(3)]);
    assert.equal(done.ok, true);
    assert.deepEqual(done.gain, expected);
    assert.deepEqual(done.fused, [idOf(2), idOf(3)]);
    const roster = app.getRaisingInstances().map(entry => entry.instanceId);
    assert.ok(roster.includes(idOf(1)) && !roster.includes(idOf(2)) && !roster.includes(idOf(3)));
    assert.deepEqual(levelOf(app.getSyncLevel(idOf(1))), {level: expected.after.level, exp: expected.after.exp, next: expected.after.next});
    assert.equal(app.getPartnerGrade(idOf(2)), null);
    assert.deepEqual(registered(), dexBefore, 'a fused species stays registered');
    const save = saved();
    assert.deepEqual(save.raising.collection.map(entry => entry.instanceId).filter(id => [idOf(2), idOf(3)].includes(id)), []);
    assert.deepEqual(Object.keys(save.progression.syncLevels.partners), [idOf(1)]);
    assert.equal(save.progression.syncLevels.partners[idOf(1)].level, expected.after.level);
    await app.dispose();
    reloaded = make();
    await reloaded.continueGame();
    assert.deepEqual(reloaded.getRaisingInstances().map(entry => entry.instanceId), roster);
    assert.deepEqual(levelOf(reloaded.getSyncLevel(idOf(1))), {level: expected.after.level, exp: expected.after.exp, next: expected.after.next});
    assert.ok(reloaded.getSyncArenaPower(idOf(1)) > 1.07, 'reloaded 3v3 power includes star progress bonus');
  } finally { await (reloaded ?? app).dispose(); }
});

// ---- The application: fusing on the Hunt Result ----

/** Enter the Grass gate; returns the hunt runtime. */
async function enterHunt(app) {
  app.openGate(); app.selectGate(app.getGates().find(gate => gate.biomeId === 'Grass').gateId); app.confirmGate();
  // The loadout already holds the best rope the QA ranch owns.
  await app.beginHunt();
  return app.getHuntRuntime();
}
const speciesIndexOf = wild => Number(wild.speciesIndex ?? String(wild.speciesId).replace(/\D/g, ''));

/** Rope, wear down and hand-catch one wild partner with the gestures a player uses (as the capture-save test does). */
function catchWild(runtime, id) {
  const frame = 1000 * 560190 / 33513982, find = () => runtime.getWildCreatures().find(actor => actor.wildId === id);
  runtime.selectTool('ROPE'); runtime.tick(frame);
  // One lasso throw that follows the partner as it moves; true once it is tied. A cave passage is waited out.
  const lasso = () => {
    for (let i = 0; i < 600 && (!find() || find().passage); i++) runtime.tick(frame);
    runtime.selectTool('ROPE');
    for (let i = 0; i < 16; i++) {
      const t = find(); if (!t) return false;
      const angle = i / 16 * Math.PI * 2, p = [t.worldX + 70 * Math.cos(angle), t.worldY - 10 + 70 * Math.sin(angle)];
      if (i === 0) runtime.toolPointerDown(...p); else runtime.toolPointerMove(...p);
      runtime.tick(frame);
    }
    const t = find(); if (t) runtime.toolPointerUp(t.worldX + 70, t.worldY - 10); runtime.tick(frame);
    for (let i = 0; i < 35 && !find()?.bound; i++) runtime.tick(frame);
    return !!find()?.bound;
  };
  for (let attempt = 0; attempt < 3 && !lasso(); attempt++);
  let target = find();
  if (!target?.bound) return false;
  runtime.toolPointerDown(target.worldX, target.worldY - 10);
  for (let i = 0; i < 6000; i++) {
    target = find();
    if (target?.currentHp <= 0) break;
    if (!target || target.passage) { runtime.tick(frame); continue; }
    if (!target.bound) {
      // HUNT_WILD_FLEE_20261221: a tied partner that reaches a cave comes out untied (HF-8); lasso it again.
      runtime.toolPointerUp(target.worldX, target.worldY); runtime.tick(frame);
      if (lasso()) { target = find(); runtime.toolPointerDown(target.worldX, target.worldY - 10); }
      continue;
    }
    const tool = runtime.getToolState();
    if (!tool.rope) { runtime.selectTool('ROPE'); runtime.toolPointerDown(target.worldX, target.worldY - 10); }
    // The partner may flee to the map edge: hold the finger over ground, so the last pull cannot drag it off the map.
    const reach = tool.rope?.durability < 30 ? 40 : 180;
    const side = runtime.getTerrainAt(target.worldX + reach, target.worldY - 20) === 1 ? -1 : 1;
    runtime.toolPointerMove(target.worldX + side * reach, target.worldY - 20);
    runtime.tick(frame);
  }
  if (!target || target.currentHp > 0) return false;
  runtime.toolPointerUp(target.worldX, target.worldY); for (let i = 0; i < 25; i++) runtime.tick(frame);
  runtime.selectTool('HAND'); target = find();
  if (target) { runtime.toolPointerDown(target.worldX, target.worldY - 5); runtime.toolPointerUp(target.worldX, target.worldY - 5); }
  for (let i = 0; i < 100; i++) runtime.tick(frame);
  return runtime.getOnCardEntries().some(entry => entry.wildId === id);
}

/** The QA ranch with partner 2 turned into `species`, so a catch of that species has a base of its line. */
async function huntApp(species, tweak = () => {}) {
  const {data, storage, cages, make} = harness();
  const first = make();
  await first.newGame(); first.save();
  const save = JSON.parse(createFullQaSaveText(JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY)), {cageIds: cages.map(e => e.cageId)}));
  await first.dispose();
  if (species !== null) {
    const entry = save.raising.collection.find(row => row.instanceId === idOf(2));
    entry.nativeProfile.fields['000'] = species; entry.speciesId = `species-${String(species).padStart(3, '0')}`;
  }
  save.progression.syncLevels = {version: 1, crystals: 0, partners: {[idOf(2)]: {level: 5, exp: 0, rebirths: 0}}};
  tweak(save);
  data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, JSON.stringify(save));
  const app = make();
  await app.continueGame();
  return {app, storage, saved: () => JSON.parse(data.get(CHAMPIONSHIP_MODERN_SAVE_KEY))};
}

test('a catch fused on the Hunt Result never comes Home, and its EXP is paid by the Home commit', async () => {
  // Which species the Grass gate shows is the hunt's own business: look first, then give the ranch a base of that species.
  const scout = await huntApp(null);
  let species;
  try { species = speciesIndexOf((await enterHunt(scout.app)).getWildCreatures().sort((a, b) => a.maxHp - b.maxHp)[0]); }
  finally { await scout.app.dispose(); }
  const {app, storage, saved} = await huntApp(species);
  try {
    const runtime = await enterHunt(app);
    const wild = runtime.getWildCreatures().filter(actor => speciesIndexOf(actor) === species).sort((a, b) => a.maxHp - b.maxHp)[0];
    assert.ok(wild, `the hunt still shows species ${species}`);
    assert.equal(catchWild(runtime, wild.wildId), true, 'the wild partner is on the memory card');
    app.exitHunt();
    const before = app.getRaisingInstances().map(entry => entry.instanceId), saveBefore = saved();
    let result = app.getHuntResult();
    const card = result.rows.find(row => row.kind === 'CARD');
    assert.equal(card.canFuse, true);
    assert.equal(app.requestHuntResultFusion(card.key), true);
    assert.equal(app.requestHuntResultFusion(card.key), false, 'a second request cannot replace the pending source');
    assert.equal(app.confirmHuntResultFusion(idOf(2), 'card:not-selected'), false);
    assert.equal(app.confirmHuntResultFusion('absent-recipient'), false);
    assert.equal(app.cancelHuntResultFusion(), true);
    assert.deepEqual(app.getHuntResult().rows.find(row => row.key === card.key), card);
    assert.deepEqual(saved(), saveBefore);
    assert.equal(app.requestHuntResultFusion(card.key), true);
    result = app.getHuntResult();
    // Same species pays 1.0, lower line 0.6, cross-line 0.35 (sorted highest rate first).
    assert.ok(result.pendingFusion.bases.every(base => [1, 0.6, 0.35].includes(base.line)));
    assert.equal(result.pendingFusion.bases[0].line, 1);
    assert.equal(result.pendingFusion.bases.some(base => base.instanceId === idOf(4) && base.line === 1), false);
    const chosen = result.pendingFusion.bases.find(base => base.instanceId === idOf(2));
    assert.equal(chosen.line, 1);
    const preview = chosen.preview;
    assert.equal(preview.amount, fusionExp({required: syncExpRequired(5), grade: card.grade, line: 1}));
    assert.equal(app.confirmHuntResult(), app.getScreen(), 'Home is held while a fusion is being chosen');
    assert.equal(app.getHuntResult().pendingFusion.row.key, card.key);
    assert.equal(app.confirmHuntResultFusion(idOf(2)), true);
    assert.equal(app.confirmHuntResultFusion(idOf(2)), false, 'a repeated confirmation consumes nothing');
    result = app.getHuntResult();
    assert.equal(result.rows.some(row => row.kind === 'CARD'), false, 'the catch left the memory card');
    const base = result.rows.find(row => row.id === idOf(2));
    assert.equal(base.fusionGain.amount, preview.amount);
    assert.equal(base.canRelease, false, 'a partner promised EXP can no longer be released on this screen');
    assert.deepEqual(saved(), saveBefore, 'nothing is written before the Home commit');
    assert.deepEqual(levelOf(app.getSyncLevel(idOf(2))), {level: 5, exp: 0, next: syncExpRequired(5)});
    storage.failing = true;
    await app.confirmHuntResult();
    assert.equal(app.getHuntResult().commitError, 'SAVE_FAILED');
    assert.equal(app.getHuntResult().pendingFusion, null);
    assert.deepEqual(saved(), saveBefore);
    assert.deepEqual(app.getHuntResult().rows.find(row => row.id === idOf(2)).fusionGain, base.fusionGain);
    storage.failing = false;
    await app.confirmHuntResult();
    assert.deepEqual(app.getRaisingInstances().map(entry => entry.instanceId), before, 'no new resident');
    assert.deepEqual(levelOf(app.getSyncLevel(idOf(2))), {level: preview.after.level, exp: preview.after.exp, next: preview.after.next});
    assert.equal(saved().progression.syncLevels.partners[idOf(2)].exp, preview.after.exp);
    assert.equal(app.getHuntResult(), null);
  } finally { await app.dispose(); }
});

// ---- Batch 9 (ROSTER_FUSION_UX_20261227) ----
// Batch 9 (ROSTER_FUSION_UX_20261227):
// 1. 44px roster filter & sort bar (全部 / 可融合 (N) / 依星等) + per-card "可融 ×N" badge + preserves real entry index.
// 2. Cyber Pop Fusion Bottom Sheet: sticky preview stage + 4 delta tiles, pixel sprite thumbs,
//    Safe Pick All (skips S/UR and warned partners), High-Grade S Swap Callout (1-tap swap base inside sheet),
//    continuous fusion (stays open with success toast), and 0-fodder 1-tap Go Hunt shortcut.







function makeSyntheticDocument() {
  class Node {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.className = "";
      this.textContent = "";
      this.value = "";
      this.checked = false;
      this.hidden = false;
      this.disabled = false;
      this.dataset = {};
      this.style = { setProperty() {}, removeProperty() {} };
      this.attrs = new Map();
      this.children = [];
      this.parentNode = null;
      this.listeners = {};
      this.classList = {
        add: (...names) => {
          const set = new Set(this.className.split(/\s+/).filter(Boolean));
          for (const n of names) set.add(n);
          this.className = [...set].join(" ");
        },
        contains: (name) => this.className.split(/\s+/).includes(name)
      };
    }
    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    getAttribute(k) { return this.attrs.get(k) ?? null; }
    removeAttribute(k) { this.attrs.delete(k); }
    append(...nodes) {
      for (const n of nodes) {
        if (!n) continue;
        if (typeof n === "string") this.textContent += n;
        else { n.parentNode = this; this.children.push(n); }
      }
    }
    prepend(...nodes) {
      for (let i = nodes.length - 1; i >= 0; i -= 1) {
        const n = nodes[i];
        if (!n) continue;
        if (typeof n === "string") this.textContent = n + this.textContent;
        else { n.parentNode = this; this.children.unshift(n); }
      }
    }
    replaceChildren(...nodes) {
      for (const c of this.children) c.parentNode = null;
      this.children = [];
      this.append(...nodes);
    }
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    }
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
    removeEventListener(type, fn) {
      const list = this.listeners[type];
      if (!list) return;
      const idx = list.indexOf(fn);
      if (idx >= 0) list.splice(idx, 1);
    }
    get firstElementChild() { return this.children[0] ?? null; }
    get childElementCount() { return this.children.length; }
    click() {
      if (this.disabled) return;
      for (const fn of this.listeners.click ?? []) fn({ stopPropagation() {}, preventDefault() {}, currentTarget: this });
    }
    querySelectorAll(sel) {
      const out = [];
      const match = (n) => {
        if (sel === "*") return true;
        if (sel.startsWith(".")) return n.className.split(/\s+/).includes(sel.slice(1));
        if (sel.startsWith("[") && sel.endsWith("]")) {
          const inner = sel.slice(1, -1);
          const [k, raw] = inner.split("=");
          const val = raw ? raw.replace(/^"|"$/g, "") : null;
          const attr = n.attrs.get(k) ?? (k.startsWith("data-") ? n.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] : undefined);
          return val === null ? attr !== undefined : String(attr) === val;
        }
        return n.tagName.toLowerCase() === sel.toLowerCase();
      };
      const walk = (node) => {
        for (const c of node.children) {
          if (match(c)) out.push(c);
          walk(c);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  }
  const doc = {
    body: null,
    documentElement: null,
    activeElement: null,
    createElement: (tag) => {
      const node = new Node(tag);
      node.ownerDocument = doc;
      return node;
    }
  };
  doc.body = doc.createElement("body");
  doc.documentElement = doc.createElement("html");
  const root = doc.createElement("div");
  doc.body.append(root);
  return { doc, root };
}

test("Batch 9 roster filter bar, fusable badge, safe pick, S-grade swap, continuous fusion, and 0-fodder Go Hunt", (t) => {
  const prevDoc = globalThis.document;
  const { doc, root } = makeSyntheticDocument();
  globalThis.document = doc;
  setLocale("zh-Hant");
  t.after(() => { globalThis.document = prevDoc; });

  let entries = [
    { instanceId: "p-base", displayName: "火甲龍B", grade: "B", identity: { recordIndex: 34, generationIndex: 3 } },
    { instanceId: "p-s", displayName: "火甲龍S", grade: "S", identity: { recordIndex: 34, generationIndex: 3 } },
    { instanceId: "p-c1", displayName: "火甲龍C1", grade: "C", identity: { recordIndex: 34, generationIndex: 3 } },
    { instanceId: "p-c2", displayName: "火甲龍C2", grade: "C", identity: { recordIndex: 34, generationIndex: 3 } },
    { instanceId: "p-solo", displayName: "獨行狼", grade: "A", identity: { recordIndex: 79, generationIndex: 3 } }
  ];
  const syncMap = new Map([
    ["p-base", { star: 1, level: 8, cap: 20, starPoints: 1, starNeed: 3, capped: false }],
    ["p-s", { star: 2, level: 10, cap: 30, starPoints: 2, starNeed: 5, capped: false }],
    ["p-c1", { star: 1, level: 2, cap: 20, starPoints: 0, starNeed: 3, capped: false }],
    ["p-c2", { star: 1, level: 2, cap: 20, starPoints: 0, starNeed: 3, capped: false }],
    ["p-solo", { star: 3, level: 18, cap: 40, starPoints: 0, starNeed: 8, capped: false }]
  ]);
  const fuseCalls = [];
  let huntClicks = 0;

  const fusion = {
    sync: (id) => syncMap.get(id) ?? null,
    candidates: (baseId) => {
      if (baseId === "p-solo") return { max: 5, fodders: [] };
      return {
        max: 5,
        fodders: entries
          .filter((e) => e.instanceId !== baseId && e.identity.recordIndex === 34)
          .map((e) => ({
            instanceId: e.instanceId,
            displayName: e.displayName,
            grade: e.grade,
            level: syncMap.get(e.instanceId).level,
            line: 1,
            refusal: null,
            warnings: e.instanceId === "p-base" ? [{ kind: "LEVEL", level: 8 }] : []
          }))
      };
    },
    preview: (baseId, fodderIds) => {
      const cur = syncMap.get(baseId);
      const amount = fodderIds.length * 500;
      return {
        amount,
        before: { level: cur.level, exp: 0, next: 600, cap: cur.cap, capped: false },
        after: { level: cur.level + fodderIds.length, exp: 100, next: 800, cap: cur.cap, capped: false },
        overflow: 0,
        inherit: [],
        stars: {
          gained: 0,
          points: fodderIds.length,
          before: { star: cur.star, points: cur.starPoints, need: cur.starNeed },
          after: { star: cur.star, points: Math.min(cur.starNeed, cur.starPoints + fodderIds.length), need: cur.starNeed }
        }
      };
    },
    fuse: (baseId, fodderIds) => {
      fuseCalls.push([baseId, fodderIds]);
      const gain = fusion.preview(baseId, fodderIds);
      const cur = syncMap.get(baseId);
      syncMap.set(baseId, { ...cur, level: gain.after.level, starPoints: gain.stars.after.points });
      entries = entries.filter((e) => !fodderIds.includes(e.instanceId));
      return { ok: true, gain, entries };
    }
  };

  const view = createPartnerListView({
    root,
    entries,
    fusion,
    onExit() {},
    onGoHunt: () => { huntClicks += 1; }
  });

  // 1. Filter bar shows 4 fusable partners and "可融 ×3" badges on the fire dragons
  const fusableFilterBtn = root.querySelector('[data-roster-filter="fusable"]');
  assert.equal(fusableFilterBtn.textContent, "可融合（4）");
  const badges = root.querySelectorAll(".cm-partner-item__fuse-badge").map((b) => b.textContent);
  assert.deepEqual(badges, ["可融 ×3", "可融 ×3", "可融 ×3", "可融 ×3"]);

  // Switch to "可融合" filter -> hides p-solo (only 4 items shown)
  fusableFilterBtn.click();
  assert.equal(root.querySelectorAll(".cm-partner-item__button").length, 4);

  // Switch to "依星等" -> p-solo (3★) sorts first, clicking it selects index 4 accurately
  root.querySelector('[data-roster-filter="stars"]').click();
  const sortedBtns = root.querySelectorAll(".cm-partner-item__button");
  assert.equal(sortedBtns[0].dataset.index, "4", "3-star partner sorts first");
  sortedBtns[0].click();

  // Clicking Fuse on p-solo (0 fodders) opens sheet with 1-tap Go Hunt CTA!
  const fuseBtn = root.querySelector('[data-control="fusion_button"]');
  assert.equal(fuseBtn.disabled, false, "openable at 0 fodders when onGoHunt is wired");
  fuseBtn.click();
  const sheet = root.querySelector(".cm-partner-fusion");
  assert.equal(sheet.hidden, false);
  const goHuntCta = root.querySelector("[data-fusion-go-hunt]");
  assert.ok(goHuntCta, "0-fodder empty state provides Go Hunt shortcut");
  goHuntCta.click();
  assert.equal(huntClicks, 1);
  assert.equal(sheet.hidden, true);

  // 2. Select p-base (B grade) -> open Fusion Sheet -> sees S-grade Swap Callout AND Safe Pick All!
  root.querySelector('[data-roster-filter="all"]').click();
  root.querySelectorAll(".cm-partner-item__button")[0].click();
  fuseBtn.click();
  const swapBox = root.querySelector(".cm-partner-fusion__swap");
  assert.equal(swapBox.hidden, false, "B-grade base detects S-grade same-line material");
  assert.match(root.querySelector(".cm-partner-fusion__swap-head").textContent, /火甲龍S/);

  // Safe Pick All selects ONLY p-c1 & p-c2 (skips S-grade p-s!)
  root.querySelector("[data-fusion-safe-pick]").click();
  const checkedIds = root.querySelectorAll("[data-fusion-fodder]").filter((c) => c.checked).map((c) => c.dataset.fusionFodder);
  assert.deepEqual(checkedIds, ["p-c1", "p-c2"], "Safe Pick All skips S-grade material");

  // Click Swap Base -> switches directly to p-s inside the open sheet!
  root.querySelector("[data-fusion-swap]").click();
  assert.equal(sheet.hidden, false, "sheet remains open after swapping base");
  assert.equal(root.querySelector(".cm-partner-fusion__base-name").textContent, "火甲龍S");
  assert.equal(swapBox.hidden, true, "swap callout clears once S-grade is the base");

  // Safe Pick All on p-s selects p-c1 & p-c2 (skips p-base because p-base has LEVEL warning!)
  root.querySelector("[data-fusion-safe-pick]").click();
  const checkedOnS = root.querySelectorAll("[data-fusion-fodder]").filter((c) => c.checked).map((c) => c.dataset.fusionFodder);
  assert.deepEqual(checkedOnS, ["p-c1", "p-c2"], "Safe Pick All also skips warned high-level fodder");

  // Confirm Fusion -> sheet STAYS OPEN for continuous fusion with inline success toast!
  const confirmBtn = root.querySelector(".cm-partner-fusion__actions").children[1];
  confirmBtn.click();
  assert.deepEqual(fuseCalls, [["p-s", ["p-c1", "p-c2"]]]);
  assert.equal(sheet.hidden, false, "continuous fusion keeps bottom sheet open");
  const toast = root.querySelector(".cm-partner-fusion__toast");
  assert.equal(toast.hidden, false);
  assert.match(toast.textContent, /融合成功/);
  assert.equal(root.querySelector(".cm-partner-fusion__actions").children[0].textContent, "完成關閉");
  view.dispose();
});

test("Batch 9 all 5 authored locales + zh-Hans carry every new roster/fusion key", () => {
  const keys = [
    "ROSTER_FILTER_ALL", "ROSTER_FILTER_FUSABLE", "ROSTER_FILTER_STARS", "ROSTER_FUSE_BADGE",
    "ROSTER_FILTER_EMPTY_FUSABLE", "FUSION_SAFE_PICK", "FUSION_CLEAR_PICK", "FUSION_SWAP_HEAD",
    "FUSION_SWAP_HINT", "FUSION_SWAP_ACTION", "FUSION_DELTA_LEVEL", "FUSION_DELTA_VITAL",
    "FUSION_DELTA_STAR", "FUSION_DELTA_BONUS", "FUSION_GO_HUNT_CTA", "FUSION_DONE_CLOSE",
    "FUSION_SHEET_CLOSE", "FUSION_TOAST_SUCCESS",
    "FUSION_LOCKED", "PARTNER_LOCK_ON", "PARTNER_LOCK_OFF", "PARTNER_LOCK_BADGE",
    "COMPASS_HEAD_NEXT", "COMPASS_HEAD_CAPPED", "COMPASS_TAP_HINT", "COMPASS_LEVEL_TITLE",
    "COMPASS_LEVEL_WHERE", "COMPASS_LEVEL_EFFECT", "COMPASS_LEVEL_CAPPED_TAG",
    "COMPASS_STAR_TITLE_FUSE", "COMPASS_STAR_TITLE_HUNT", "COMPASS_STAR_WHERE_FUSE",
    "COMPASS_STAR_WHERE_HUNT", "COMPASS_STAR_EFFECT", "COMPASS_STAR_EFFECT_MAX",
    "HUNT_RESULT_SAFE_QUICK_FUSE", "HUNT_WB_TITLE", "HUNT_WB_DUAL_PILL", "HUNT_WB_KEEP_BASE",
    "HUNT_WB_CONSUME_FODDER", "HUNT_WB_POOL_HOME", "HUNT_WB_SHORT_CARD", "HUNT_WB_SHORT_HOME",
    "HUNT_WB_PICK_BASE_HINT", "HUNT_WB_PICK_FODDER_HINT", "HUNT_WB_SWAP", "HUNT_WB_CAP_UP",
    "HUNT_WB_POWER_GAIN", "HUNT_WB_VITAL_GAIN", "HUNT_WB_IDLE_PREVIEW", "HUNT_WB_TAB_CARD",
    "HUNT_WB_TAB_HOME", "HUNT_WB_GUIDE_BASE", "HUNT_WB_GUIDE_FODDER", "HUNT_WB_IS_BASE",
    "HUNT_WB_PICKED_FODDER", "HUNT_WB_TAP_SET_BASE", "HUNT_WB_SAME_SPECIES",
    "HUNT_WB_LOWER_LINE", "HUNT_WB_BACK", "HUNT_WB_CONFIRM", "HUNT_WB_SUCCESS",
    "HUNT_FUSION_IS_BASE", "HUNT_FUSION_STAGED_BASE"
  ];
  for (const locale of ["zh-Hant", "zh-Hans", "en", "ja", "th", "vi"]) {
    setLocale(locale);
    for (const key of keys) {
      const value = uiText(key);
      assert.equal(typeof value, "string", `${locale} missing ${key}`);
      assert.notEqual(value, key, `${locale} raw key ${key}`);
      assert.ok(value.trim().length > 0, `${locale} empty ${key}`);
    }
  }
  setLocale("zh-Hant");
});

test("Partner lock persists across save/reload and protects from fusion consumption", async () => {
  const { app, make } = await fusionApp();
  let reloaded = null;
  try {
    assert.equal(app.isPartnerLocked(idOf(2)), false);
    const locked = app.togglePartnerLock(idOf(2));
    assert.deepEqual(locked, { ok: true, instanceId: idOf(2), locked: true });
    assert.equal(app.isPartnerLocked(idOf(2)), true);
    // Locked partner cannot be consumed as fusion fodder
    const cand = app.getFusionCandidates(idOf(1)).fodders.find((f) => f.instanceId === idOf(2));
    assert.equal(cand.refusal, "FUSION_LOCKED");
    assert.deepEqual(app.fusePartners(idOf(1), [idOf(2)]), { ok: false, reason: "FUSION_LOCKED" });
    // Locked partner CAN still act as the fusion base!
    const asBase = app.previewPartnerFusion(idOf(2), [idOf(3)]);
    assert.ok(asBase && asBase.amount > 0, "locked partner can still grow as fusion base");
    app.save();
    await app.dispose();
    reloaded = make();
    await reloaded.continueGame();
    assert.equal(reloaded.isPartnerLocked(idOf(2)), true, "lock state survives reload");
    const unlocked = reloaded.togglePartnerLock(idOf(2));
    assert.equal(unlocked.locked, false);
    assert.equal(reloaded.getFusionCandidates(idOf(1)).fodders.find((f) => f.instanceId === idOf(2)).refusal, null);
  } finally { await (reloaded ?? app).dispose(); }
});

test("Hunt Result Dual-Source Workbench: lock new Memory Card catch as Base and feed Home partner into it atomically", async () => {
  const scout = await huntApp(null);
  let species;
  try { species = speciesIndexOf((await enterHunt(scout.app)).getWildCreatures().sort((a, b) => a.maxHp - b.maxHp)[0]); }
  finally { await scout.app.dispose(); }
  const { app } = await huntApp(species);
  try {
    const runtime = await enterHunt(app);
    const wild = runtime.getWildCreatures().filter((actor) => speciesIndexOf(actor) === species).sort((a, b) => a.maxHp - b.maxHp)[0];
    assert.ok(wild);
    assert.equal(catchWild(runtime, wild.wildId), true);
    app.exitHunt();

    let result = app.getHuntResult();
    const card = result.rows.find((row) => row.kind === "CARD");
    const home = result.rows.find((row) => row.id === idOf(2));
    assert.ok(card && home);

    // 1. Lock the newly caught Memory Card partner right on Hunt Result
    const lockRes = app.toggleHuntResultLock(card.key);
    assert.deepEqual(lockRes, { ok: true, key: card.key, locked: true });
    result = app.getHuntResult();
    assert.equal(result.rows.find((r) => r.key === card.key).locked, true);
    assert.equal(result.rows.find((r) => r.key === card.key).canRelease, false, "locked catch cannot be released");

    // 2. Preview & confirm feeding the Home Lv.5 partner INTO the newly caught Memory Card Base!
    const wbCand = app.getHuntResultWorkbenchCandidates(card.key);
    const homeCand = wbCand.candidates.find((c) => c.key === home.key);
    assert.equal(homeCand.refusal, null);
    assert.equal(homeCand.line, 1);
    const preview = app.previewHuntResultWorkbench(card.key, [home.key]);
    assert.ok(preview && preview.summary.amount > 0);
    assert.ok(preview.summary.after.level > 1, "feeding Lv.5 Home partner carries EXP into new Memory Card catch");

    const done = app.confirmHuntResultWorkbench(card.key, [home.key]);
    assert.equal(done.ok, true);
    assert.equal(done.fusedCount, 1);
    result = app.getHuntResult();
    assert.equal(result.rows.some((r) => r.key === home.key), false, "consumed Home fodder left the Home list");
    const boostedCard = result.rows.find((r) => r.key === card.key);
    assert.equal(boostedCard.level, preview.summary.after.level);
    assert.equal(boostedCard.fusionGain.amount, preview.summary.amount);

    // 3. Atomic Home commit: new catch arrives Home with carried level AND preserved lock; consumed Home partner is gone
    const beforeIds = new Set(app.getRaisingInstances().map((e) => e.instanceId));
    app.confirmHuntResult();
    const afterIds = app.getRaisingInstances().map((e) => e.instanceId);
    assert.equal(afterIds.includes(idOf(2)), false, "consumed Home partner left the ranch");
    const newId = afterIds.find((id) => !beforeIds.has(id));
    assert.ok(newId, "Memory Card base arrived Home with a new instanceId");
    assert.equal(app.isPartnerLocked(newId), true, "lock set on Hunt Result persisted onto the allocated Home partner");
    assert.equal(app.getSyncLevel(newId).level, preview.summary.after.level, "carried Sync level landed on the new Home partner");
  } finally { await app.dispose(); }
});

test("Hunt Result Dual-Source Workbench: several materials in one press are paid as the preview says, on screen and in the save", async () => {
  const scout = await huntApp(null);
  let species;
  try { species = speciesIndexOf((await enterHunt(scout.app)).getWildCreatures().sort((a, b) => a.maxHp - b.maxHp)[0]); }
  finally { await scout.app.dispose(); }
  // Two Lv.30 three-star partners of the caught species. Paid one after the other, the first one's EXP would stop at
  // the cap of the second one's missing stars and turn into crystals.
  const strong = { level: 30, exp: 0, rebirths: 0, star: 3, starPoints: 0 };
  const breeder = TALENT_NODES.filter((node) => node.line === "breeder" && talentOpen(node.id)).map((node) => [node.id, 3]);
  const { app, saved } = await huntApp(species, (save) => {
    const third = save.raising.collection.find((row) => row.instanceId === idOf(3));
    third.nativeProfile.fields["000"] = species; third.speciesId = `species-${String(species).padStart(3, "0")}`;
    save.progression.tamerTalents = { version: 1, level: 50, exp: 0, nodes: Object.fromEntries(breeder), keystones: { breeder: "breeder.inherit" }, respecs: 0 };
    save.progression.syncLevels = { version: 1, crystals: 0, partners: { [idOf(2)]: { ...strong, grade: S_GRADE }, [idOf(3)]: { ...strong, grade: S_GRADE } } };
  });
  try {
    const runtime = await enterHunt(app);
    const wild = runtime.getWildCreatures().filter((actor) => speciesIndexOf(actor) === species).sort((a, b) => a.maxHp - b.maxHp)[0];
    assert.equal(catchWild(runtime, wild.wildId), true);
    const caught = runtime.getOnCardEntries()[0];
    app.exitHunt();
    const rows = app.getHuntResult().rows, card = rows.find((row) => row.kind === "CARD");
    const materials = [idOf(2), idOf(3)].map((id) => rows.find((row) => row.id === id).key);
    const preview = app.previewHuntResultWorkbench(card.key, materials).summary;
    assert.equal(preview.after.level, 30);
    assert.ok(preview.inherit.length > 0, "a caught base shows what it takes over");
    assert.equal(app.confirmHuntResultWorkbench(card.key, materials).ok, true);
    const shown = app.getHuntResult().rows.find((row) => row.key === card.key);
    assert.equal(shown.level, preview.after.level);
    assert.equal(shown.fusionGain.overflow, preview.overflow);

    const before = new Set(app.getRaisingInstances().map((entry) => entry.instanceId));
    app.confirmHuntResult();
    const id = app.getRaisingInstances().map((entry) => entry.instanceId).find((entry) => !before.has(entry));
    const { progression, raising } = saved(), record = progression.syncLevels.partners[id];
    assert.deepEqual([record.level, record.star ?? 1, record.starPoints ?? 0], [preview.after.level, preview.after.star, preview.after.starPoints]);
    assert.equal(progression.syncLevels.crystals, preview.overflow);
    const fields = raising.collection.find((entry) => entry.instanceId === id).nativeProfile.fields;
    // Home first gives a catch its grade's head start; what it takes over from the materials comes on top of that.
    const expected = fusionInheritance(applyGradeHeadStart(caught.nativeProfile, record.grade).profile, record.grade, [S_GRADE, S_GRADE]);
    assert.deepEqual(expected.gains.map((gain) => gain.key), preview.inherit.map((gain) => gain.key));
    for (const gain of expected.gains) assert.equal(fields[gain.key], gain.after, gain.key);
  } finally { await app.dispose(); }
});

test("the one-tap fusion keeps a catch that is better than every partner of its line at home", () => {
  assert.equal(gradeBeatsAll("A", ["C"]), true);
  assert.equal(gradeBeatsAll("B", ["C", "C"]), true);
  assert.equal(gradeBeatsAll("A", ["C", "A"]), false, "as good a one is at home already");
  assert.equal(gradeBeatsAll("C", ["C"]), false);
  assert.equal(gradeBeatsAll("C", ["UR"]), false);
  // A partner without a grade counts as average, a B.
  assert.deepEqual(["C", "B", "A"].map((grade) => gradeBeatsAll(grade, [null])), [false, false, true]);
  assert.equal(gradeBeatsAll(null, ["C"]), false);
  const app = readFileSync(new URL("../src/championship/app/championshipStandaloneApp.js", import.meta.url), "utf8");
  assert.match(app, /const plainDuplicate = !entry\.displayName\s*&& !gradeBeatsAll\(grade, basesFor\(speciesIdx\)/);
});

test("Hunt Result one-tap safe fusion takes plain duplicates only: a new species and a locked, named or better catch stay", async () => {
  const scout = await huntApp(null);
  let species;
  try { species = speciesIndexOf((await enterHunt(scout.app)).getWildCreatures().sort((a, b) => a.maxHp - b.maxHp)[0]); }
  finally { await scout.app.dispose(); }
  const higher = Array.from({ length: 232 }, (_, i) => i).find((i) => i !== species && nativeHuntSpeciesByIndex(i)?.generation && isSameLineFusion(i, species, ancestorsOf));
  // The ranch keeps a higher stage of the catch's line, so owning it does not put the catch itself into the Dex.
  // A partner at home without a grade counts as a B.
  for (const [known, homeGrade] of [[true, null], [true, { grade: "C", q: [9, 9, 9, 9, 9, 9] }], [false, null]]) {
    const { app, saved } = await huntApp(higher, (save) => {
      // No other partner of this line at home.
      save.raising.collection = save.raising.collection.filter((row) => row.instanceId === idOf(2)
        || !isSameLineFusion(Number(row.speciesId.slice(8)), species, ancestorsOf));
      if (homeGrade) save.progression.syncLevels.partners[idOf(2)].grade = homeGrade;
      if (!known) save.progression.registeredSpecies = save.progression.registeredSpecies.filter((index) => index !== species);
    });
    try {
      const runtime = await enterHunt(app);
      let caught = 0;
      for (const wild of runtime.getWildCreatures().filter((actor) => speciesIndexOf(actor) === species).sort((a, b) => a.maxHp - b.maxHp)) {
        if (caught < 3 && catchWild(runtime, wild.wildId)) caught += 1;
      }
      assert.equal(caught, 3);
      app.exitHunt();
      const cards = () => app.getHuntResult().rows.filter((row) => row.kind === "CARD");
      const plain = (row) => !gradeBeatsAll(row.grade, [homeGrade?.grade ?? null]) && !["S", "UR"].includes(row.grade) && row.instinct === "NORMAL";
      for (const row of cards()) {
        assert.equal(row.isNewSpecies, !known);
        assert.equal(row.safeAutoFuse, known && plain(row), `${row.grade} for a ${homeGrade?.grade ?? "partner without a grade"}`);
      }
      if (!known || homeGrade) {
        const stay = cards().filter((row) => !row.safeAutoFuse).map((row) => row.key);
        assert.equal(app.autoFuseSafeHuntCatches().ok, known && stay.length < 3);
        assert.deepEqual(cards().map((row) => row.key), stay);
        continue;
      }
      const [locked, named, taken] = cards(), before = app.getSyncLevel(idOf(2));
      assert.equal(taken.safeAutoFuse, true);
      app.toggleHuntResultLock(locked.key);
      app.selectHuntResultEntry(named.id); app.setHuntResultName("小寶貝");
      const receipt = app.autoFuseSafeHuntCatches();
      assert.deepEqual([receipt.ok, receipt.fusedCount], [true, 1]);
      assert.deepEqual(cards().map((row) => row.key), [locked.key, named.key], "the locked and the named catch stay on the card");
      const base = app.getHuntResult().rows.find((row) => row.id === idOf(2));
      assert.equal(base.fusionGain.amount, receipt.totalExp);
      assert.deepEqual([app.autoFuseSafeHuntCatches().ok, app.getHuntResult().rows.find((row) => row.id === idOf(2)).fusionGain], [false, base.fusionGain], "a second tap takes nothing more");
      app.confirmHuntResult();
      const record = saved().progression.syncLevels.partners[idOf(2)];
      assert.deepEqual([record.level, record.star ?? 1], [base.level, base.star]);
      assert.ok(record.level > before.level || record.exp > before.exp);
      const home = app.getRaisingInstances().filter((entry) => Number(entry.speciesId.slice(8)) === species);
      assert.equal(home.length, 2); assert.ok(home.some((entry) => entry.displayName === "小寶貝"));
    } finally { await app.dispose(); }
  }
});

test("Partner List Growth Compass keeps a five-star partner's way into the fusion panel while there is material", (t) => {
  const prevDoc = globalThis.document, { doc, root } = makeSyntheticDocument();
  globalThis.document = doc; setLocale("zh-Hant");
  t.after(() => { globalThis.document = prevDoc; });
  let fodders = [{ instanceId: "p-2", displayName: "火甲龍", grade: "B", line: 1, refusal: null, warnings: [] }];
  const five = { star: 5, level: 44, cap: 50, starPoints: 0, starNeed: 0, capped: false };
  const open = () => { const view = createPartnerListView({ root, onExit() {}, onGoHunt() {}, onGoSyncTower() {},
    entries: [{ instanceId: "p-5", displayName: "火甲龍", grade: "S", identity: { recordIndex: 34, generationIndex: 3 } }],
    fusion: { sync: () => five, candidates: () => ({ max: 5, fodders }), preview: () => null, fuse: () => ({ ok: false }) } });
    return { view, card: root.querySelector('[data-compass="star"]') }; };
  let page = open();
  assert.equal(page.card.disabled, false);
  page.view.dispose();
  fodders = []; page = open();
  assert.equal(page.card.disabled, true, "nothing to fuse and no star left to hunt for");
  page.view.dispose();
});

test("Partner List Growth Compass routes Level -> Sync Tower and flips priority beacon when level capped", (t) => {
  const prevDoc = globalThis.document;
  const { doc, root } = makeSyntheticDocument();
  globalThis.document = doc;
  setLocale("zh-Hant");
  t.after(() => { globalThis.document = prevDoc; });

  let towerClicks = 0, huntClicks = 0;
  let entries = [
    { instanceId: "p-open", displayName: "火甲龍", grade: "S", locked: false, identity: { recordIndex: 34, generationIndex: 3 } },
    { instanceId: "p-cap", displayName: "紅頭丸", grade: "A", locked: true, identity: { recordIndex: 79, generationIndex: 3 } }
  ];
  const syncMap = new Map([
    ["p-open", { star: 2, level: 8, cap: 20, starPoints: 2, starNeed: 10, capped: false }],
    ["p-cap", { star: 1, level: 10, cap: 10, starPoints: 2, starNeed: 6, capped: true }]
  ]);
  const fusion = {
    sync: (id) => syncMap.get(id),
    candidates: () => ({ max: 5, fodders: [] }),
    preview: () => null,
    fuse: () => ({ ok: false })
  };

  const view = createPartnerListView({
    root, entries, fusion,
    onExit() {},
    onGoSyncTower: () => { towerClicks += 1; },
    onGoHunt: () => { huntClicks += 1; },
    onToggleLock: (id) => {
      entries = entries.map((e) => e.instanceId === id ? { ...e, locked: !e.locked } : e);
      return { ok: true, instanceId: id, locked: entries.find((e) => e.instanceId === id).locked, entries };
    }
  });

  // Below cap (Lv.8/20): Level track (Sync Tower) gets priority="now"
  const lvCard = root.querySelector('[data-compass="level"]');
  const starCard = root.querySelector('[data-compass="star"]');
  assert.equal(lvCard.dataset.priority, "now");
  assert.equal(starCard.dataset.priority, "idle");
  lvCard.click();
  assert.equal(towerClicks, 1);

  // Toggle lock button
  const lockBtn = root.querySelector('[data-control="lock_button"]');
  assert.equal(lockBtn.getAttribute("aria-pressed"), "false");
  lockBtn.click();
  assert.equal(lockBtn.getAttribute("aria-pressed"), "true");

  // Switch to capped partner (Lv.10/10): Star track flips to priority="now" and routes to Hunt when 0 fodders
  root.querySelectorAll(".cm-partner-item__button")[1].click();
  assert.equal(lvCard.dataset.priority, "idle");
  assert.equal(starCard.dataset.priority, "now");
  starCard.click();
  assert.equal(huntClicks, 1);
  view.dispose();
});

