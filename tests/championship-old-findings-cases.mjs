// Review findings on old pull requests that nobody had answered, checked on 2026-12-20 and still true.
// One test each: the pull request that brought the fault is in the test's name.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { createBattleSkillCards } from '../src/championship/battle/battleSkillCards.js';
import { createBattleHitRuntime } from '../src/championship/battle/battleHitRuntime.js';
import { applyBattleHitStatus } from '../src/championship/battle/battleHitState.js';
import { runStatusWaitState } from '../src/championship/battle/battleStateGraph.js';
import { createBattleRuntime } from '../src/championship/app/battleRuntime.js';
import { createChampionshipStandaloneApp } from '../src/championship/app/championshipStandaloneApp.js';
import { createNativeHuntIndividual } from '../src/championship/hunt/capture/nativeHuntIndividual.js';
import { nativeHuntSpeciesByIndex } from '../src/championship/hunt/capture/nativeHuntSources.js';
import { nativeIndividualProfile } from '../src/championship/raising/nativeIndividualProfile.js';
import { burstBasesFor } from '../src/championship/contracts/productBurstEvolution.js';
import { BATTLE_CREATURE_STAT_MAP } from '../src/championship/battle/battleCreatureBuild.js';
import { migrateRoyalCagePlacements } from '../src/championship/cage/royalCageMigration.js';
import { PRODUCT_RANCH_CELL_CAP, PRODUCT_RANCH_COLUMNS, PRODUCT_RANCH_ROWS, productGridSlot, productPlacementCells } from '../src/championship/cage/productRanchGrid.js';

const source = path => fs.readFileSync(path, 'utf8');

test('PR 296: the calming card lets go of a partner that a status holds still', () => {
  const memory = new Map(), m = { readU32: (a, o) => memory.get(a + o) ?? 0, writeU32: (a, o, v) => memory.set(a + o, v) };
  const fighter = () => ({ currentHp: 500, maxHp: 1000, metricLimit: 10, metricBase: 100, field28: 0, field22: 0, statusCode: 0, statusRemaining: 0, state: 1, counter: 0, field17C: 1 });
  const slots = [fighter(), null, null, fighter(), null, null];
  const session = { slots, frame: 1, clock: 1, downed: [0, 0] };
  const hit = createBattleHitRuntime({ session, actors: { memory: m, actorOf: slot => 0x10000 * (slot + 1), address: slot => 0x1000000 + 0x10000 * slot, syncCombatants() {} } });
  applyBattleHitStatus(slots[0], 8, { writeActor() {}, point: [0, 0, 0], rotate() {} });
  const held = () => runStatusWaitState({ counter: 1, statusRemaining: slots[0].statusRemaining, currentHp: slots[0].currentHp }).waiting;
  const state = slots[0].state;
  assert.equal(held(), true);
  const cards = createBattleSkillCards({ hand: ['breeder.calm'], team: 0, teamOf: slot => (slot < 3 ? 0 : 1), clearStatus: slot => hit.clearStatus(slot) });
  cards.request('breeder.calm', 200); cards.step(201, slots);
  assert.equal(slots[0].statusCode, 0);
  assert.equal(held(), false, 'the waiting time went with the status');
  assert.notEqual(slots[0].state, state, 'and it left the waiting state');
  assert.match(source('src/championship/app/battleRuntime.js'), /clearStatus:slot=>hitRuntime\.clearStatus\(slot\)/);
});

test('PR 296: a won battle pays what the thrown trader card promises', async () => {
  const read = path => JSON.parse(source(path));
  const win = async hand => {
    const data = new Map(), storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: k => data.delete(k) };
    const app = createChampionshipStandaloneApp({ storage, catalog: read('src/data/championship/catalogs/creature-species.r1.json'),
      cages: read('docs/contracts/championship/raising-home-presentation.v1.json').cages, rngClock: () => ({ hour: 13, minute: 20, second: 50 }) });
    let runtime;
    try {
      await app.newGame(); app.save();
      const strong = burstBasesFor(217)[0], [key, text] = [...data][0], save = JSON.parse(text);
      const profileOf = index => structuredClone(nativeIndividualProfile(createNativeHuntIndividual({ species: nativeHuntSpeciesByIndex(index), rng: { next: () => 11 } })));
      const adult = profileOf(strong), ultimate = profileOf(217);
      adult.fields['050'] = adult.fields['058'] = 30000; adult.fields['054'] = adult.fields['05c'] = 9000;
      for (const entry of BATTLE_CREATURE_STAT_MAP) {
        if (entry.value !== 0x54) adult.fields[entry.value.toString(16).padStart(3, '0')] = 999;
        if (entry.level !== null) { const k = entry.level.toString(16).padStart(3, '0'); adult.fields[k] = ultimate.fields[k]; }
      }
      save.creature.nativeProfile = adult; save.creature.speciesId = `species-${String(strong).padStart(3, '0')}`;
      data.set(key, JSON.stringify(save)); await app.continueGame();
      const id = app.getRaisingInstances()[0].instanceId;
      app.openBattle();
      const match = app.getFreeBattleMatches().find(row => row.kind === 'TEAM'), bits = app.getShopFrame().bits;
      const party = await app.prepareFreeBattle(match.id, [id]);
      runtime = createBattleRuntime({ mode: 2, battleType: 0, playerIndividuals: party.individuals, rng: party.rngPreparation.rng, skillCards: hand });
      runtime.chooseFreeBattle({ presetIndices: match.presetIndices, arenaIndex: party.arenaIndex });
      const battle = runtime.startMatch(), entry = app.enterFreeBattle({ playerInstanceIds: [id], rngPreparation: party.rngPreparation });
      let thrown = false;
      for (let tick = 0; tick < 30000 && !battle.getView().outcome.ended; tick++) { battle.tick(); thrown ||= hand?.length > 0 && runtime.requestSkillCard(hand[0]).ok; }
      const result = runtime.getSettlementResult();
      assert.equal(app.finishMatch({ ...result, attemptId: entry.attempt.attemptId }).ok, true);
      return { won: result.verdict === 4, thrown, paid: app.getShopFrame().bits - bits, payout: match.payout };
    } finally { runtime?.dispose(); await app.dispose(); }
  };
  const plain = await win(null), bounty = await win(['trader.bounty']);
  assert.deepEqual([plain.won, bounty.won, bounty.thrown], [true, true, true]);
  assert.equal(plain.paid, plain.payout);
  assert.equal(bounty.paid, bounty.payout + Math.floor(bounty.payout * 20 / 100), 'the bounty card adds its 20 %');
});

test('PR 336: what a trip brought home stays owed until the save took it', () => {
  const session = source('src/championship/worldMap/worldMapSession.js');
  const body = session.slice(session.indexOf('  function settleTrip('), session.indexOf('  const fogs = new Map()'));
  const make = (save, answers) => {
    const asked = [];
    const run = new Function('onTripEnd', 'showChoiceDialog', 'T', `let settled = false, owed = null, tripId = 'w1.x'; const soak = null, partner = { instanceId: 'p' }, signal = null,
      battle = { state: { danger: 2 }, summary: () => null }, run = { visited: () => ['hm01'] };
      ${body}
      return { settleTrip, askUntilPaid };`);
    return { asked, ...run(save, async options => { asked.push(options.title); return answers.shift() ?? null; }, text => text) };
  };
  return (async () => {
    const seen = [], results = [{ ok: false, reason: 'SAVE_FAILED' }, { ok: false, reason: 'SAVE_FAILED' }, { ok: true }];
    const trip = make(request => { seen.push(request); return results.shift(); }, ['retry']);
    trip.settleTrip('EXTRACTED', { banked: { coins: 90 } });
    trip.settleTrip('ABANDONED');
    assert.equal(seen.length, 1, 'the trip has one result');
    assert.equal(await trip.askUntilPaid(), true);
    assert.deepEqual(trip.asked, ['保存失敗']);
    assert.deepEqual(seen.map(request => [request.result, request.tripId, request.summary.banked.coins]), Array(3).fill(['EXTRACTED', 'w1.x', 90]), 'the same trip each time');
    assert.equal(await trip.askUntilPaid(), true);
    assert.equal(seen.length, 3, 'paid once');

    const broken = make(() => { throw new Error('no storage'); }, ['retry', 'leave']);
    broken.settleTrip('EXTRACTED', null);
    assert.equal(await broken.askUntilPaid(), false, 'the player may still leave');
    const fine = make(() => undefined, []);
    fine.settleTrip('DEFEATED', null);
    assert.equal(await fine.askUntilPaid(), true);
    assert.deepEqual(fine.asked, [], 'nothing is asked when the save went well');
  })();
});

test('PR 336: the bodies of a pack that came back do not pile up', () => {
  const scene = source('src/championship/worldMap/worldZoneScene.js');
  const body = scene.slice(scene.indexOf('  function retireView('), scene.indexOf('  function viewOf('));
  const views = new Map(), forgotten = [];
  const { retireGone } = new Function('views', 'spentUntil', 'art', `${body} return { retireGone };`)(views, new Map(), { forget: id => forgotten.push(id) });
  const sprites = [], add = id => { const sprite = { destroyed: false, destroy() { this.destroyed = true; } }; sprites.push(sprite); views.set(id, { node: { characterSprite: sprite } }); };
  const state = { tamer: { id: 't' }, partner: { id: 'p' }, enemies: [] };
  add('t'); add('p');
  for (let pack = 0; pack < 50; pack++) {
    state.enemies = [0, 1, 2, 3].map(n => ({ id: `e${pack}.${n}` }));
    for (const unit of state.enemies) add(unit.id);
    retireGone(state);
    assert.equal(views.size, 6);
  }
  assert.equal(sprites.filter(sprite => !sprite.destroyed).length, 6);
  assert.ok(views.has('t') && views.has('p') && forgotten.length === 49 * 4);
  const drawn = scene.indexOf('retireGone(state);');
  assert.ok(drawn > 0 && drawn < scene.indexOf('viewOf(unit)', drawn), 'before the bodies are drawn');
  const dispose = scene.slice(scene.lastIndexOf('dispose() {'));
  assert.match(dispose, /for \(const \[id, view\] of views\) retireView\(id, view\);/, 'and none is left when the zone closes');
});

test('PR 335 and 346: turns and grade looks slow down and stop with the battle', () => {
  const scene = source('src/championship/presentation/vs5/createBattleFieldPixiPresentation.js');
  assert.doesNotMatch(scene, /stepFacingTurn\([^\n]*performance/, 'no wall clock');
  assert.match(scene, /if \(!fxLayer\?\.holdFor\?\.\(combatant\.slot\)\) entry\.turnMs = \(entry\.turnMs \?\? 0\) \+ layoutDtMs \* \(director\?\.timeScale\?\.\(\) \?\? 1\);/);
  assert.match(scene, /if \(!fxLayer\?\.hitStopActive\?\.\(\)\) gradeAuraMs \+= dtMs \* \(director\?\.timeScale\?\.\(\) \?\? 1\);/);
});

test('PR 171: a full ranch keeps its old royal cage instead of growing past the cell cap', () => {
  const at = (row, column) => productGridSlot(row, column), moduleOf = index => `championship:2026:cage:${index}`;
  const zoo = { moduleId: moduleOf(24), slotIndex: at(2, 2), instanceId: 'cage:instance:1' }, list = [zoo];
  const used = new Set(productPlacementCells(zoo));
  for (let row = 0; row < PRODUCT_RANCH_ROWS && used.size < PRODUCT_RANCH_CELL_CAP; row++) for (let column = 0; column < PRODUCT_RANCH_COLUMNS && used.size < PRODUCT_RANCH_CELL_CAP; column++) {
    const next = { moduleId: moduleOf(24), slotIndex: at(row, column), instanceId: `cage:instance:${list.length + 1}` }, cells = productPlacementCells(next);
    if (!cells || cells.some(cell => used.has(cell)) || used.size + cells.length > PRODUCT_RANCH_CELL_CAP) continue;
    cells.forEach(cell => used.add(cell)); list.push(next);
  }
  assert.equal(used.size, PRODUCT_RANCH_CELL_CAP);
  const editions = { 'cage:instance:1': 'STELLAR_ZOO' };
  const full = migrateRoyalCagePlacements(list, editions);
  assert.deepEqual([full.moved.length, full.placements], [0, list], 'nothing moves, nothing is lost');
  const roomy = migrateRoyalCagePlacements(list.slice(0, -1), editions);
  assert.equal(roomy.moved.length, 1, 'it moves once there are cells for it');
  assert.ok(new Set(roomy.placements.flatMap(p => productPlacementCells(p))).size <= PRODUCT_RANCH_CELL_CAP);
});

test('PR 484: a punch holds its contact pose, replaces its stand-in, and a whirl rises with the body it lifts', async t => {
  const { createAutoMoveAtlas } = await import('../src/championship/presentation/battleFx/autoMoveAtlas.js');
  const saved = { document: globalThis.document, fetch: globalThis.fetch, createImageBitmap: globalThis.createImageBitmap, Image: globalThis.Image };
  t.after(() => { for (const [key, value] of Object.entries(saved)) if (value === undefined) delete globalThis[key]; else globalThis[key] = value; });
  let partsReady = false; const waiting = [];
  globalThis.document = { baseURI: 'https://battle.test/' };
  globalThis.createImageBitmap = async () => ({ close() {} });
  globalThis.Image = class { decode() { return partsReady ? Promise.resolve() : new Promise(resolve => waiting.push(resolve)); } };
  globalThis.fetch = async url => { const path = new URL(url).pathname.slice(1), json = path.endsWith('.json');
    return { ok: true, headers: { get: () => (json ? 'application/json' : 'image/png') }, blob: async () => null, json: async () => JSON.parse(fs.readFileSync(path, 'utf8')) }; };
  const live = new Set(), layer = { addChild: s => live.add(s), removeChild: s => live.delete(s) };
  class Texture { static from() { return new Texture(); } source = {}; destroy() {} }
  class Sprite { position = { set: (x, y) => Object.assign(this, { x, y }) }; pivot = { set() {} }; anchor = { set() {} }; scale = { set: (x, y) => Object.assign(this, { sx: x, sy: y }) }; destroy() { live.delete(this); } }
  const PIXI = { Texture, Rectangle: class {}, ImageSource: Texture, Sprite };
  const body = (x, lift = 0) => ({ x, y: 100 - lift, groundY: 100, top: 20 - lift, width: 60, height: 80 });
  let bodies = new Map([[0, body(120)], [3, body(20)]]);
  const point = [20 * 4096, 60 * 4096, 0];
  const contact = (id, moveId) => ({ type: 'MOVE_CONTACT', contact: { actionId: 7, id, moveId, actorId: null, slot: 0, targetSlot: 3, casterPoint: [120 * 4096, 60 * 4096, 0], targetPoint: point, sourcePoint: point } });
  const player = createAutoMoveAtlas({ PIXI, front: layer, ground: layer });
  const advance = (events = [], held = false) => player.update({ nativeLifecycle: { effectActors: [] } }, { x: 0, y: 0 }, 1, 50, events, bodies, held);
  const settle = () => new Promise(resolve => setImmediate(resolve));
  const shown = () => [...live].filter(s => s.visible !== false).map(s => [s.x, s.y, s.sx, s.sy, s.rotation, s.alpha]);

  // The plain sheet is in, the drawn fist is not yet.
  advance([71, 171, 94].map(moveId => ({ type: 'LAUNCH', moveId, slot: 0 }))); await settle();
  advance([contact(1, 71)]);
  const sheet = () => [...live].filter(s => s.visible !== false && s.label === 'auto-move/71/contact').length;
  assert.equal(sheet(), 1, 'the stand-in');
  const standIn = shown();
  advance([], true);
  assert.deepEqual(shown(), standIn, 'the stand-in holds too');
  partsReady = true; waiting.splice(0).forEach(resolve => resolve()); await settle(); await settle();
  advance([contact(2, 71)]);
  assert.equal(player.diagnostics().pb.strokes, 1);
  assert.equal(sheet(), 0, 'one arm, not two');
  for (let i = 0; i < 20; i++) advance();

  advance([contact(3, 171)]);
  const pose = shown();
  assert.ok(pose.length > 0);
  for (let i = 0; i < 3; i++) { advance([], true); assert.deepEqual(shown(), pose, `held frame ${i + 1}`); }
  advance();
  assert.notDeepEqual(shown(), pose, 'and goes on after the hit-stop');
  for (let i = 0; i < 20; i++) advance();

  // The whirl: taller over a body in the air, not over one that only walked up the field.
  const tallest = lifted => {
    bodies = new Map([[0, body(120)], [3, body(20)]]);
    player.impact({ moveId: 94, slot: 3, attackerSlot: 0, contactId: 9 }, { x: 34, y: 60 }, bodies.get(3));
    bodies.set(3, lifted); advance();
    const height = Math.max(...[...live].filter(s => s.visible !== false).map(s => Math.abs(s.sy ?? 0)));
    for (let i = 0; i < 20; i++) advance();
    return height;
  };
  const still = tallest(body(20)), air = tallest(body(20, 50)), walked = tallest({ ...body(20), y: 50, groundY: 50, top: -30 });
  assert.ok(air > still, `${air} > ${still}`);
  assert.equal(walked, still);
  player.dispose();
});
