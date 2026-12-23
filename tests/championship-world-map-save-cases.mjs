// World map survival, batch 3: what the mode keeps in the save, and paying a finished trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

import {
  createWorldSurvival, normalizeWorldSurvival, settleWorldSurvival, worldSurvivalBring, chooseWorldSurvivalTamer,
  WORLD_SURVIVAL_KIT, WORLD_SURVIVAL_MAPS, WORLD_SURVIVAL_SHOP_LOOT, WORLD_SURVIVAL_SUPPLY
} from '../src/championship/contracts/productWorldSurvival.js';
import { worldTripPayout } from '../src/championship/worldMap/worldExtraction.js';
import { WORLD_ITEMS } from '../src/championship/worldMap/worldItems.js';
import { ZONES } from '../src/championship/worldMap/worldLayoutPlanner.js';
import { CHAMPIONSHIP_MODERN_SAVE_MAX_BYTES } from '../src/championship/app/championshipStandaloneSave.js';
import { createChampionshipStandaloneApp } from '../src/championship/app/championshipStandaloneApp.js';

const readJson = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));

test('the record: empty until a trip is settled, and whatever is stored comes back well-formed', () => {
  assert.equal(normalizeWorldSurvival(undefined), null);
  assert.equal(normalizeWorldSurvival(createWorldSurvival()), null, 'a record with nothing in it is not written');
  assert.equal(normalizeWorldSurvival([1, 2]), null);
  const dirty = normalizeWorldSurvival({ trips: 3.5, extractions: 2, defeats: -1, bestBits: 1e12, bestDanger: 99, bestLevel: 7, bossKills: 4,
    kit: { 'field:medkit': 40, 'field:revive': 0, 'made:up': 3 }, visited: ['hm18', 'hm01', 'hm99', 'hm01'], lastTrip: 'bad id with spaces', extra: 1 });
  assert.deepEqual(dirty, { version: 1, trips: 0, extractions: 2, defeats: 0, bossKills: 4, bestBits: 99999999, bestDanger: 10, bestLevel: 7,
    kit: { 'field:medkit': 9 }, visited: ['hm01', 'hm18'], lastTrip: null });
  assert.deepEqual(WORLD_SURVIVAL_MAPS, ZONES.map(zone => zone.mapId), 'the same sixteen zones the trip world has');
  // The rule tables of the save and of the field agree.
  for (const id of Object.keys(WORLD_SURVIVAL_KIT)) assert.equal(WORLD_ITEMS[id].bringMax, WORLD_SURVIVAL_KIT[id].bring, id);
  assert.equal(WORLD_ITEMS[WORLD_SURVIVAL_SUPPLY.id].bringMax, WORLD_SURVIVAL_SUPPLY.bring);
  for (const [id, record] of Object.entries(WORLD_SURVIVAL_SHOP_LOOT)) assert.equal(WORLD_ITEMS[id].shopRecord, record);
});

test('what a trip may take along: vigor drinks the player owns and the mode\'s own kit, each up to its limit', () => {
  assert.deepEqual(worldSurvivalBring(null, { vigorOwned: 0 }), {});
  assert.deepEqual(worldSurvivalBring(null, { vigorOwned: 2 }), { 'supply:vigor': 2 });
  assert.deepEqual(worldSurvivalBring({ trips: 1, kit: { 'field:medkit': 9, 'field:revive': 1 } }, { vigorOwned: 50 }), { 'supply:vigor': 5, 'field:medkit': 3, 'field:revive': 1 });
});

test('settling a trip: records, kit stock and what is owed outside the record; the same trip is paid once', () => {
  const summary = { result: 'EXTRACTED', time: 412.3, level: 6, kills: 31, bossKills: 1, danger: 4,
    banked: { coins: 880, items: { 'supply:vigor': 2, 'field:medkit': 1, 'shop:wound': 3, 'made:up': 9 } }, carried: { coins: 0, items: {} },
    spent: { 'supply:vigor': 3, 'field:revive': 1 } };
  const payout = worldTripPayout(summary);
  const first = settleWorldSurvival({ trips: 2, extractions: 1, defeats: 1, kit: { 'field:revive': 2 }, visited: ['hm01'] }, payout, { tripId: 'trip-0001', visited: ['hm05', 'hm01', 'nope'], danger: 4 });
  assert.equal(first.duplicate, false);
  assert.deepEqual(first.state, { version: 1, trips: 3, extractions: 2, defeats: 1, bossKills: 1, bestBits: 880, bestDanger: 4, bestLevel: 6,
    kit: { 'field:medkit': 1, 'field:revive': 1 }, visited: ['hm01', 'hm05'], lastTrip: 'trip-0001' });
  assert.equal(first.bits, 880);
  assert.deepEqual(first.supplies, { 'supply:vigor': -1 }, 'two banked, three of the player\'s own used');
  assert.deepEqual(first.shop, { 2: 3 });
  assert.deepEqual(first.kit, { 'field:medkit': 1, 'field:revive': -1 });
  const again = settleWorldSurvival(first.state, payout, { tripId: 'trip-0001' });
  assert.equal(again.duplicate, true);
  assert.equal(again.bits, 0);
  assert.deepEqual(again.state, first.state);
  // A tamer knocked out: a defeat, banked loot only, and bests never go down.
  const lost = settleWorldSurvival(first.state, worldTripPayout({ result: 'DEFEATED', level: 2, kills: 4, bossKills: 0, banked: { coins: 50, items: {} }, spent: {} }), { tripId: 'trip-0002', danger: 1 });
  assert.equal(lost.state.defeats, 2);
  assert.equal(lost.state.extractions, 2);
  assert.equal(lost.state.bestBits, 880);
  assert.equal(lost.bits, 50);
  assert.ok(JSON.stringify(lost.state).length < 400, 'the record stays tiny beside the save\'s size cap');
  assert.ok(CHAMPIONSHIP_MODERN_SAVE_MAX_BYTES >= 64 * 1024);
});

async function bootApp() {
  const data = new Map();
  const storage = { getItem: key => data.get(key) ?? null, removeItem: key => data.delete(key), setItem: (key, value) => data.set(key, value) };
  const make = () => createChampionshipStandaloneApp({ storage, catalog: readJson('src/data/championship/catalogs/creature-species.r1.json'),
    cages: readJson('docs/contracts/championship/raising-home-presentation.v1.json').cages, rngClock: () => ({ hour: 13, minute: 20, second: 50 }) });
  const app = make();
  await app.newGame();
  app.save();
  return { app, data, make };
}

test('the game pays a finished trip once, through the wallet, the supplement bag and the record, and it survives a reload', async () => {
  const { app, data, make } = await bootApp();
  const start = app.getWorldSurvival();
  assert.deepEqual(start.record, createWorldSurvival());
  assert.deepEqual(start.bring, {});
  const bitsBefore = app.getShopFrame().bits;
  const payout = worldTripPayout({ result: 'EXTRACTED', level: 4, kills: 12, bossKills: 1, time: 300,
    banked: { coins: 640, items: { 'supply:vigor': 2, 'field:medkit': 2, 'shop:wound': 1 } }, spent: {} });
  const paid = app.settleWorldSurvivalTrip({ instanceId: app.getRaisingInstances()[0].instanceId, payout, visited: ['hm01', 'hm05'], danger: 3, tripId: 'trip-a' });
  assert.equal(paid.ok, true, JSON.stringify(paid));
  assert.equal(paid.duplicate, false);
  assert.equal(paid.paid.bits, 640);
  assert.equal(paid.paid.vigor, 2);
  assert.equal(app.getShopFrame().bits, bitsBefore + 640);
  const after = app.getWorldSurvival();
  assert.equal(after.record.trips, 1);
  assert.equal(after.record.extractions, 1);
  assert.deepEqual(after.record.visited, ['hm01', 'hm05']);
  assert.deepEqual(after.bring, { 'supply:vigor': 2, 'field:medkit': 2 }, 'the next trip can take along what this one brought home');
  const twice = app.settleWorldSurvivalTrip({ payout, tripId: 'trip-a' });
  assert.equal(twice.duplicate, true);
  assert.equal(app.getShopFrame().bits, bitsBefore + 640, 'the same trip is not paid twice');

  // The record is in the save and comes back.
  const stored = JSON.parse([...data.values()][0]);
  assert.equal(stored.progression.worldSurvival.trips, 1);
  const reloaded = make();
  await reloaded.continueGame();
  assert.deepEqual(reloaded.getWorldSurvival().record, after.record);
  // A trip that used the player's own drinks takes them out of the bag.
  const used = reloaded.settleWorldSurvivalTrip({ payout: worldTripPayout({ result: 'DEFEATED', level: 1, kills: 0, banked: { coins: 0, items: {} }, spent: { 'supply:vigor': 1, 'field:medkit': 1 } }), tripId: 'trip-b' });
  assert.equal(used.ok, true);
  assert.equal(used.paid.vigor, -1);
  assert.deepEqual(reloaded.getWorldSurvival().bring, { 'supply:vigor': 1, 'field:medkit': 1 });
  assert.equal(reloaded.getWorldSurvival().record.defeats, 1);
});

test('the save file is the one the newest contract pins, and a save without the field loads as before', async () => {
  // The world map record's contract was superseded by BATTLE_PERSONALITY_20261201 (an explicit plan 1 is kept), and that
  // one by FIRST_STEPS_20261211 (the new-player goal progress), then by ARENA_RECORD_IN_SAVE_20261217 (the 3v3 record and
  // the evolution goals follow the account), then by ROYAL_CAGE_ON_BASE_MAP_20261220 (a full ranch's old royal cage counts
  // as a royal copy), then TAMER_TITLES_20261220 (optional local appearance),
  // then GATEKEEPER_PRIZES_20261221 (the titles and frames of the harder gatekeepers),
  // then FOUNDER_TITLE_20261224 (the founder box's title may be the worn one).
  const contract = readJson('docs/contracts/championship/FOUNDER_TITLE_20261224.json');
  const sha = createHash('sha256').update(readFileSync(new URL('../src/championship/app/championshipStandaloneSave.js', import.meta.url))).digest('hex');
  assert.equal(contract.sourceLocks['src/championship/app/championshipStandaloneSave.js'], sha);
  assert.equal(contract.supersedes.contract, 'docs/contracts/championship/GATEKEEPER_PRIZES_20261221.json');
  assert.equal(readJson('docs/contracts/championship/GATEKEEPER_PRIZES_20261221.json').supersedes.contract, 'docs/contracts/championship/TAMER_TITLES_20261220.json');
  assert.equal(readJson('docs/contracts/championship/TAMER_TITLES_20261220.json').supersedes.contract, 'docs/contracts/championship/ROYAL_CAGE_ON_BASE_MAP_20261220.json');
  assert.equal(readJson('docs/contracts/championship/ROYAL_CAGE_ON_BASE_MAP_20261220.json').supersedes.contract, 'docs/contracts/championship/ARENA_RECORD_IN_SAVE_20261217.json');
  assert.equal(readJson('docs/contracts/championship/ARENA_RECORD_IN_SAVE_20261217.json').supersedes.contract, 'docs/contracts/championship/FIRST_STEPS_20261211.json');
  assert.equal(readJson('docs/contracts/championship/FIRST_STEPS_20261211.json').supersedes.contract, 'docs/contracts/championship/BATTLE_PERSONALITY_20261201.json');
  assert.equal(readJson('docs/contracts/championship/BATTLE_PERSONALITY_20261201.json').supersedes.contract, 'docs/contracts/championship/WORLD_SURVIVAL_20261130.json');
  assert.equal(readJson('docs/contracts/championship/WORLD_SURVIVAL_20261130.json').supersedes.contract, 'docs/contracts/championship/PARTNER_TENDENCY_20261121.json');
  const { data, make } = await bootApp();
  const stored = JSON.parse([...data.values()][0]);
  assert.equal('worldSurvival' in stored.progression, false, 'not written before the first trip');
  const again = make();
  await again.continueGame();
  assert.deepEqual(again.getWorldSurvival().record, createWorldSurvival());
});

test('the tamer look (WORLD_TAMER_LOOK_20261207): one of 16, kept through trips and reloads, nothing else changes', async () => {
  assert.equal(normalizeWorldSurvival({ tamer: 7 })?.tamer, 7, 'a record that holds only the look is kept');
  for (const bad of [-1, 16, 2.5, '3', null]) assert.equal(normalizeWorldSurvival({ tamer: bad }), null, `tamer ${String(bad)} is dropped`);
  assert.equal(chooseWorldSurvivalTamer(null, 16), null);
  assert.equal('tamer' in createWorldSurvival(), false, 'absent until chosen');
  const chosen = chooseWorldSurvivalTamer(null, 9);
  const settled = settleWorldSurvival(chosen, worldTripPayout({ result: 'EXTRACTED', level: 1, kills: 0, banked: { coins: 0, items: {} }, spent: {} }), { tripId: 't' });
  assert.equal(settled.state.tamer, 9, 'a trip keeps the look');

  const { app, data, make } = await bootApp();
  assert.equal(app.getWorldSurvival().record.tamer, undefined);
  assert.deepEqual(app.setWorldTamer(20), { ok: false, reason: 'TAMER_INDEX' });
  const bitsBefore = app.getShopFrame().bits;
  assert.deepEqual(app.setWorldTamer(11), { ok: true, tamer: 11 });
  assert.equal(JSON.parse([...data.values()][0]).progression.worldSurvival.tamer, 11, 'saved at once');
  assert.equal(app.getShopFrame().bits, bitsBefore);
  assert.equal(app.getWorldSurvival().record.trips, 0);
  const reloaded = make();
  await reloaded.continueGame();
  assert.equal(reloaded.getWorldSurvival().record.tamer, 11);
  const paid = reloaded.settleWorldSurvivalTrip({ payout: worldTripPayout({ result: 'DEFEATED', level: 1, kills: 0, banked: { coins: 0, items: {} }, spent: {} }), tripId: 'look-trip' });
  assert.equal(paid.ok, true);
  assert.equal(reloaded.getWorldSurvival().record.tamer, 11);
});
