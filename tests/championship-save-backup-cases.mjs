// PL-011 (pre-launch audit 2026-12-08): the save keeps the last good copy before each write
// (championshipModernSave:backup:v1), a damaged save comes back from it, a save written by a
// newer build is reported as such and never replaced without asking, and a new game or an
// adopted save clears the session checkpoint.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createChampionshipStandaloneApp} from '../src/championship/app/championshipStandaloneApp.js';
import {CHAMPIONSHIP_MODERN_SAVE_KEY} from '../src/championship/app/championshipStandaloneSave.js';
import {CHAMPIONSHIP_MODERN_SAVE_BACKUP_KEY, CHAMPIONSHIP_MODERN_SAVE_NEWEST_SCHEMA, createChampionshipPersistentSavePort}
  from '../src/championship/app/ChampionshipPersistentSavePort.js';
import {isForbiddenChampionshipStorageKey} from '../src/championship/app/championshipStorageGuard.js';
import {readSaveBackupText} from '../src/championship/app/downloadSaveBackup.js';

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'));
const source = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const cages = read('docs/contracts/championship/raising-home-presentation.v1.json').cages;
const catalog = read('src/data/championship/catalogs/creature-species.r1.json');

function memoryStorage({failKey = null} = {}) {
  const data = new Map();
  return {data, getItem: key => data.get(key) ?? null, removeItem: key => data.delete(key),
    setItem: (key, value) => { if (key === failKey) throw new Error('QUOTA'); data.set(key, value); }};
}
const makeApp = storage => createChampionshipStandaloneApp({storage, locks: null, cages, catalog, now: () => '2026-12-08T03:00:00.000Z'});

/** A game saved twice: the second write keeps the first as the backup. */
async function twoSaves(storage = memoryStorage()) {
  const app = makeApp(storage);
  const started = await app.newGame();
  app.save();
  const first = storage.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY);
  app.care(started.snapshot.residents[0].residentId);
  app.save();
  const second = storage.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY);
  await app.dispose();
  return {storage, first, second};
}

test('the backup key is the product namespace and each write keeps the save it replaces', async () => {
  assert.equal(CHAMPIONSHIP_MODERN_SAVE_BACKUP_KEY, 'championshipModernSave:backup:v1');
  assert.equal(isForbiddenChampionshipStorageKey(CHAMPIONSHIP_MODERN_SAVE_BACKUP_KEY), false);
  const {storage, first, second} = await twoSaves();
  assert.notEqual(first, second);
  assert.equal(storage.data.get(CHAMPIONSHIP_MODERN_SAVE_BACKUP_KEY), first);
  // The first save of a new game has nothing to keep.
  const fresh = memoryStorage(), app = makeApp(fresh);
  await app.newGame(); app.save(); await app.dispose();
  assert.equal(fresh.data.has(CHAMPIONSHIP_MODERN_SAVE_BACKUP_KEY), false);
});

test('a full storage that refuses the backup still takes the save', async () => {
  const {storage, second} = await twoSaves(memoryStorage({failKey: CHAMPIONSHIP_MODERN_SAVE_BACKUP_KEY}));
  assert.equal(storage.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY), second);
  assert.equal(storage.data.has(CHAMPIONSHIP_MODERN_SAVE_BACKUP_KEY), false);
});

test('a damaged save is reported with its backup and comes back from it', async () => {
  const {storage, first} = await twoSaves();
  storage.data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, storage.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY).slice(0, 200));
  const app = makeApp(storage);
  const seen = app.inspectSave();
  assert.equal(seen.present, false);
  assert.equal(seen.newer, false);
  assert.equal(seen.error, 'SAVE_IS_NOT_JSON');
  assert.equal(seen.backup.present, true);
  assert.equal(seen.backup.revision, JSON.parse(first).progression.revision);
  const restored = app.restoreSaveBackup();
  assert.equal(restored.ok, true);
  assert.equal(storage.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY), first);
  assert.equal(app.inspectSave().present, true);
  assert.equal(app.canContinue().loadable, true);
  assert.notEqual(await app.continueGame(), null);
  assert.deepEqual(app.restoreSaveBackup(), {ok: false, reason: 'SESSION_ACTIVE'}, 'never during play');
  await app.dispose();
  const port = createChampionshipPersistentSavePort({storage, locks: null});
  assert.deepEqual(port.restoreBackup(), {ok: false, reason: 'SAVE_READABLE'}, 'never over a save that opens');
});

test('no backup, no restore', async () => {
  const storage = memoryStorage();
  storage.data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, '{"broken":');
  const port = createChampionshipPersistentSavePort({storage, locks: null});
  assert.equal(port.read().backup, null);
  assert.deepEqual(port.restoreBackup(), {ok: false, reason: 'NO_BACKUP'});
  assert.equal(storage.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY), '{"broken":', 'the stored text is left as it was');
});

test('a save from a newer build is named as such and is never replaced by its backup', async () => {
  const {storage, second} = await twoSaves();
  const save = JSON.parse(second);
  const newer = JSON.stringify({...save, schemaVersion: CHAMPIONSHIP_MODERN_SAVE_NEWEST_SCHEMA + 1});
  storage.data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, newer);
  const port = createChampionshipPersistentSavePort({storage, locks: null});
  const seen = port.read();
  assert.equal(seen.present, false);
  assert.equal(seen.newer, true);
  assert.equal(seen.schemaVersion, CHAMPIONSHIP_MODERN_SAVE_NEWEST_SCHEMA + 1);
  assert.match(seen.error, /^SAVE_FROM_NEWER_VERSION: SAVE_SCHEMA_VERSION_UNSUPPORTED/);
  assert.equal(seen.backup, null);
  assert.deepEqual(port.restoreBackup(), {ok: false, reason: 'SAVE_FROM_NEWER_VERSION'});
  assert.equal(storage.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY), newer, 'untouched');

  // The newest schema with a field this build does not know is a newer build's save too.
  const field = JSON.stringify({...save, schemaVersion: CHAMPIONSHIP_MODERN_SAVE_NEWEST_SCHEMA,
    progression: {...save.progression, futureMode: {version: 1}}});
  storage.data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, field);
  const unknown = createChampionshipPersistentSavePort({storage, locks: null}).read();
  assert.equal(unknown.newer, true);
  assert.match(unknown.error, /UNEXPECTED_SAVE_KEY: progression\.futureMode/);
  // An older schema with a stray field is plain damage.
  const stray = JSON.stringify({...save, schemaVersion: 5, strayField: 1});
  storage.data.set(CHAMPIONSHIP_MODERN_SAVE_KEY, stray);
  assert.equal(createChampionshipPersistentSavePort({storage, locks: null}).read().newer, false);
});

test('an adopted external save keeps the one it replaces', async () => {
  const {storage, first, second} = await twoSaves();
  const app = makeApp(storage);
  await app.continueGame();
  assert.equal(app.savePort.adoptExternalText(first).ok, true);
  assert.equal(storage.data.get(CHAMPIONSHIP_MODERN_SAVE_BACKUP_KEY), second);
  await app.dispose();
});

test('the title asks before replacing an unreadable save, restores a damaged one, and checkpoints are cleared', () => {
  const main = source('src/championship/app/main.js');
  const newGame = main.slice(main.indexOf('newGameButton.addEventListener("click"'), main.indexOf('continueButton.addEventListener("click"'));
  assert.match(newGame, /else if \(inspected\.newer \|\| inspected\.error\)[^]*showChoiceDialog[^]*if \(choice !== "new"\) return;/);
  const refresh = main.slice(main.indexOf('function refreshContinue()'), main.indexOf('const titleSettingsButton'));
  assert.match(refresh, /!inspected\.present && !inspected\.newer && inspected\.backup\?\.present[^]*restoreSaveBackup/);
  assert.match(refresh, /else if \(inspected\.newer\)/);
  const start = main.slice(main.indexOf('async function startNewGame'), main.indexOf('async function startNewGame') + 600);
  assert.match(start, /await app\.newGame\(names\);\s*\/\/[^\n]*\n\s*sessionCheckpoint\?\.clear\(\);/);
  const cloud = main.slice(main.indexOf('async function restoreSaveFromCloud'), main.indexOf('async function restoreSaveFromCloud') + 600);
  assert.match(cloud, /if \(!adopted\.ok\) return adopted;[^]*sessionCheckpoint\?\.clear\(\);[^]*location\.reload/);
});

test('local JSON backup import validates size and schema without touching existing save on failure', async () => {
  const {storage, first, second} = await twoSaves();
  const app = makeApp(storage);

  // Oversized file is rejected before JSON parsing
  const tooBig = await readSaveBackupText({ size: 70 * 1024, text: async () => first });
  assert.deepEqual(tooBig, { ok: false, key: 'BACKUP_IMPORT_TOO_LARGE' });

  // Empty file is rejected
  const empty = await readSaveBackupText({ size: 0, text: async () => '' });
  assert.deepEqual(empty, { ok: false, key: 'BACKUP_IMPORT_INVALID' });

  // Corrupt JSON fails validateExternalSaveText and leaves stored save intact
  assert.equal(app.validateExternalSaveText('{corrupt').ok, false);
  assert.equal(storage.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY), second);

  // Valid exported JSON passes readSaveBackupText + validateExternalSaveText and adopts safely
  const readOk = await readSaveBackupText({ size: first.length, text: async () => first });
  assert.equal(readOk.ok, true);
  assert.equal(app.validateExternalSaveText(readOk.text).ok, true);
  const adopted = app.adoptExternalSaveText(readOk.text);
  assert.equal(adopted.ok, true);
  assert.equal(storage.data.get(CHAMPIONSHIP_MODERN_SAVE_KEY), first);
  assert.equal(storage.data.get(CHAMPIONSHIP_MODERN_SAVE_BACKUP_KEY), second);
  await app.dispose();
});
