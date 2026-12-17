// 2026-12-17: the 3v3 rank, chosen moves and team, and the evolution goals, live in the save, so they follow the account.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { ARENA_RECORD_LOADOUTS, normalizeArenaRecord, normalizeEvolutionPins, toggleEvolutionPin, pinnedEvolutionBranch } from '../src/championship/contracts/productArenaRecord.js';
import { createArenaRecordPort, dropDeviceArenaProgress } from '../src/championship/app/arenaRecordPort.js';
import { createChampionshipDataArenaPort, CHAMPIONSHIP_DATA_ARENA_KEY } from '../src/championship/app/ChampionshipPersistentSavePort.js';
import { CHAMPIONSHIP_MODERN_SAVE_MAX_BYTES } from '../src/championship/app/championshipStandaloneSave.js';
import { createChampionshipStandaloneApp } from '../src/championship/app/championshipStandaloneApp.js';
import { createDataArenaRecordStore, defaultDataArenaRecords } from '../src/championship/modes/dataArena/dataArenaSave.js';
import { RELAY_ROSTER } from '../src/championship/modes/dataArena/dataArenaRelayRoster.js';

const readJson = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const memory = () => { const data = new Map(); return { data, getItem: key => data.get(key) ?? null, removeItem: key => data.delete(key), setItem: (key, value) => data.set(key, String(value)) }; };
const bootOn = storage => createChampionshipStandaloneApp({ storage, catalog: readJson('src/data/championship/catalogs/creature-species.r1.json'),
  cages: readJson('docs/contracts/championship/raising-home-presentation.v1.json').cages, rngClock: () => ({ hour: 13, minute: 20, second: 50 }) });
const arenaOf = (app, storage, onSaved) => createDataArenaRecordStore({ port: createArenaRecordPort({ device: createChampionshipDataArenaPort({ storage }),
  getRecord: () => app.getArenaRecord(), setRecord: record => app.setArenaRecord(record), onSaved }) });
const win = { partnerId: RELAY_ROSTER[0].id, outcome: 'VICTORY', mode: 'RELAY', score: 1200, timeSeconds: 61.5, relayFainted: 0 };

test('the record: nothing until something is played or chosen, and whatever is stored comes back well-formed', () => {
  assert.equal(normalizeArenaRecord(undefined), null);
  assert.equal(normalizeArenaRecord(defaultDataArenaRecords()), null, 'an untouched record is not written');
  assert.equal(normalizeArenaRecord({ runs: 3 }), null, 'not an arena record');
  const dirty = normalizeArenaRecord({ ...defaultDataArenaRecords(), runs: 4, wins: 9, bestScore: -1, bestVictorySeconds: 1e9, lastPartnerId: 'bad id', relayThirdId: 'relay-species-035',
    relayLoadouts: { 'ember-lizard': ['pb-001', 'pb-002'], x: ['<b>'], y: 'no', z: [] }, rank: { rp: 90, peakRp: 12, streak: 2 }, modes: { RELAY: { runs: 2, wins: 7 }, OTHER: { runs: 1 } }, settings: { shake: false }, partners: { a: 1 }, extra: 1 });
  assert.equal(dirty.wins, 4);
  assert.equal(dirty.bestScore, 0);
  assert.equal(dirty.bestVictorySeconds, null);
  assert.equal(dirty.lastPartnerId, null);
  assert.deepEqual(dirty.relayLoadouts, { 'ember-lizard': ['pb-001', 'pb-002'] });
  assert.deepEqual(dirty.rank, { rp: 90, peakRp: 90, streak: 2, bestStreak: 2 });
  assert.deepEqual(dirty.modes, { RELAY: { runs: 2, wins: 2, bestScore: 0, bestRound: 0 } });
  assert.ok(!('settings' in dirty) && !('partners' in dirty) && !('extra' in dirty), 'what belongs to the device stays there');
});

test('the save stays small: only the latest chosen move sets are kept', () => {
  const store = createDataArenaRecordStore({ port: null });
  for (const partner of RELAY_ROSTER) store.setRelayLoadout(partner.id, null);
  store.setRelayLoadout(RELAY_ROSTER[0].id, null); // changed again: now the newest
  const kept = normalizeArenaRecord(store.get());
  assert.equal(Object.keys(kept.relayLoadouts).length, ARENA_RECORD_LOADOUTS);
  assert.ok(RELAY_ROSTER[0].id in kept.relayLoadouts);
  assert.ok(JSON.stringify(kept).length < 4096 && 4096 * 16 <= CHAMPIONSHIP_MODERN_SAVE_MAX_BYTES, `${JSON.stringify(kept).length} bytes`);
});

test('3v3 rank, moves and team follow the save to another device; screen settings do not', async () => {
  const phone = memory(), desktop = memory();
  const app = bootOn(phone); await app.newGame(); app.save();
  let asked = 0;
  const arena = arenaOf(app, phone, () => { asked++; });
  arena.setRelayTeam(RELAY_ROSTER[3].id, null, RELAY_ROSTER[4].id);
  arena.setRelayLoadout(RELAY_ROSTER[0].id, null);
  arena.setSettings({ touchLayout: 'leftHand', shake: false });
  const { rankUpdate, saved } = arena.recordResult(win);
  assert.equal(saved, true);
  assert.ok(asked >= 4, 'each change asks for the save');
  app.save();

  // The other device takes the account's save text, as openAccountSave does.
  const other = bootOn(desktop); const adopted = await other.adoptExternalSaveAtTitle(phone.data.get('championshipModernSave:v1'));
  assert.equal(adopted.ok, true, adopted.reason);
  await other.continueGame();
  const there = arenaOf(other, desktop).get();
  assert.equal(there.rank.rp, rankUpdate.after.rp);
  assert.ok(there.rank.rp > 0);
  assert.equal(there.relayReserveId, RELAY_ROSTER[3].id);
  assert.equal(there.relayThirdId, RELAY_ROSTER[4].id);
  assert.deepEqual(Object.keys(there.relayLoadouts), [RELAY_ROSTER[0].id]);
  assert.equal(there.wins, 1);
  assert.deepEqual(there.settings, { shake: true, quality: 'auto', touchLayout: 'standard' }, 'the other device keeps its own controls');
  assert.deepEqual(arenaOf(app, phone).get().settings, { shake: false, quality: 'auto', touchLayout: 'leftHand' });
  const device = JSON.parse(phone.data.get(CHAMPIONSHIP_DATA_ARENA_KEY));
  assert.deepEqual(Object.keys(device).sort(), ['kind', 'schemaVersion', 'settings'], 'the device key carries no progress any more');
});

test('a rank an older build kept on the device moves into the save, and never into a new game', async () => {
  const storage = memory(), device = createChampionshipDataArenaPort({ storage });
  const old = createDataArenaRecordStore({ port: device }); old.recordResult(win); old.setSettings({ shake: false });
  const app = bootOn(storage); await app.newGame(); app.save();
  const arena = arenaOf(app, storage);
  assert.equal(arena.get().rank.rp, old.get().rank.rp);
  arena.recordResult(win);
  assert.equal(app.getArenaRecord().wins, 2);

  const fresh = memory(), freshDevice = createChampionshipDataArenaPort({ storage: fresh });
  createDataArenaRecordStore({ port: freshDevice }).recordResult(win);
  const next = bootOn(fresh); await next.newGame(); dropDeviceArenaProgress(freshDevice);
  assert.equal(arenaOf(next, fresh).get().rank.rp, 0);
  dropDeviceArenaProgress(null); // storage blocked: nothing to drop
});

test('evolution goals: set, changed, taken away, kept only for partners still here, and carried by the save', async () => {
  assert.equal(normalizeEvolutionPins({ a: { speciesIndex: -1, branchIndex: 0 }, b: [1, 2], c: { speciesIndex: 3, branchIndex: 99 } }), null);
  const one = toggleEvolutionPin(null, 'a', 12, 1);
  assert.equal(pinnedEvolutionBranch(one, 'a', 12), 1);
  assert.equal(pinnedEvolutionBranch(one, 'a', 13), null, 'a goal set before the partner evolved does not point at the new form');
  assert.equal(pinnedEvolutionBranch(toggleEvolutionPin(one, 'a', 12, 2), 'a', 12), 2);
  assert.equal(toggleEvolutionPin(one, 'a', 12, 1), null);
  assert.deepEqual(normalizeEvolutionPins({ a: { speciesIndex: 1, branchIndex: 0 }, gone: { speciesIndex: 1, branchIndex: 0 } }, ['a']), { a: { speciesIndex: 1, branchIndex: 0 } });

  const storage = memory(), app = bootOn(storage); await app.newGame(); app.save();
  const { instanceId } = app.getRaisingInstances()[0];
  assert.deepEqual(app.toggleEvolutionPin(instanceId, 9, 1), { ok: true, pinned: 1 });
  assert.equal(app.toggleEvolutionPin('nobody', 9, 1).ok, false);
  app.save();
  const again = bootOn(storage); await again.continueGame();
  assert.equal(again.getEvolutionPin(instanceId, 9), 1);
  assert.equal(storage.data.has('championship:evolutionPins:v1'), false);
});

test('a save without either keeps its exact old shape', async () => {
  const storage = memory(), app = bootOn(storage); await app.newGame(); app.save();
  const { progression } = JSON.parse(storage.data.get('championshipModernSave:v1'));
  assert.equal('arenaRecord' in progression, false);
  assert.equal('evolutionPins' in progression, false);
  assert.equal(app.getArenaRecord(), null);
});
