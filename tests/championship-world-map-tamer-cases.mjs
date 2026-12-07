// World map survival (2026-12-06): the tamer wears one of the Owner's 16 CC0 walkers (worldTamerArt.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

import { WORLD_TAMER_SHEET, WORLD_TAMER_PORTRAITS, WORLD_TAMER_COUNT, WORLD_TAMER_DEFAULT, worldTamerAvatar, worldTamerPortrait } from '../src/championship/worldMap/worldTamerArt.js';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url));
const folder = WORLD_TAMER_SHEET.slice(0, WORLD_TAMER_SHEET.lastIndexOf('/'));
const manifest = JSON.parse(read(`${folder}/manifest.json`));

test('the sheet is the recorded, unchanged CC0 file, with its AI origin disclosed', () => {
  const row = manifest.files.find(file => file.path === WORLD_TAMER_SHEET);
  assert.ok(row, 'the sheet is listed in its manifest');
  assert.equal(createHash('sha256').update(read(WORLD_TAMER_SHEET)).digest('hex'), row.sha256);
  assert.equal(manifest.license, 'CC0-1.0');
  assert.equal(manifest.aiGenerated, true, 'the author asks that the AI origin be disclosed');
  assert.match(read(manifest.licenseFile).toString(), /AI generated/);
  const index = JSON.parse(read('assets/production/ART_PRODUCTION_INDEX.json'));
  const record = index.entries.find(entry => entry.assetId === manifest.id);
  assert.equal(record?.rightsStatus, 'LICENSED');
  assert.equal(record.manifestPath, `${folder}/manifest.json`);
  assert.ok(!/pokemon/i.test(WORLD_TAMER_SHEET), 'no franchise name in asset paths');
});

test('every one of the 16 walkers has its own block inside the 216 x 416 sheet; the default is the red cap', () => {
  const blocks = new Set();
  for (let i = 0; i < WORLD_TAMER_COUNT; i++) {
    const a = worldTamerAvatar(i, 'http://x/');
    assert.equal(a.index, i);
    assert.ok(a.originX + a.cellWidth * 3 <= 216 && a.originY + a.cellHeight * 4 <= 416, `character ${i} fits the sheet`);
    blocks.add(`${a.originX},${a.originY}`);
  }
  assert.equal(blocks.size, WORLD_TAMER_COUNT);
  assert.equal(WORLD_TAMER_DEFAULT, 4);
  assert.deepEqual(worldTamerAvatar(0, 'http://x/').rows, ['D', 'L', 'R', 'U'], 'rows face down, left, right, up (read from face and hair, not the cap)');
  assert.deepEqual([worldTamerAvatar(99, 'http://x/').index, worldTamerAvatar(-1, 'http://x/').index, worldTamerAvatar(undefined, 'http://x/').index], [4, 4, 4]);
  assert.equal(worldTamerAvatar(4, 'http://x/game/').url, 'http://x/game/assets/production/world-map/tamer-townspeople-cc0-r1/townspeople-walk.png');
});

test('the session falls back to the default walker, and to the drawn stand-in only if the sheet fails', () => {
  const session = read('src/championship/worldMap/worldMapSession.js').toString();
  assert.match(session, /loadTamerSheet\(PIXI, chosenTamer\(\)\)\.catch\(error => \{[^}]*return placeholderTamer\(PIXI\); \}\)/);
});

test('the picker (WORLD_TAMER_LOOK_20261207): standing pictures in the walkers\' order, wired to the save, first visit first', () => {
  const portraits = manifest.files.find(file => file.path === WORLD_TAMER_PORTRAITS);
  assert.ok(portraits, 'the portraits sheet is listed in its manifest');
  assert.equal(createHash('sha256').update(read(WORLD_TAMER_PORTRAITS)).digest('hex'), portraits.sha256);
  const cells = new Set();
  for (let i = 0; i < WORLD_TAMER_COUNT; i++) { const p = worldTamerPortrait(i, 'http://x/'); assert.ok(p.x + p.size <= p.sheet && p.y + p.size <= p.sheet); cells.add(`${p.x},${p.y}`); }
  assert.equal(cells.size, WORLD_TAMER_COUNT);
  assert.equal(worldTamerPortrait(42, 'http://x/').index, WORLD_TAMER_DEFAULT);
  // Both sheets are published; the picker module ships as an entry.
  const pins = read('scripts/world-map/pin-world-map-files.mjs').toString();
  for (const file of [WORLD_TAMER_PORTRAITS, 'src/championship/worldMap/worldTamerPick.js']) assert.ok(pins.includes(file), file);
  // The session: the player's choice unless the sandbox overrides it; the picker opens first when nothing was chosen (never in a soak).
  const session = read('src/championship/worldMap/worldMapSession.js').toString();
  assert.match(session, /const chosenTamer = \(\) => tamerAvatar \?\? worldTamerAvatar\(tamerChoice\?\.current\?\.\(\) \?\? undefined\)/);
  assert.match(session, /loadTamerSheet\(PIXI, chosenTamer\(\)\)\.catch\(/);
  assert.match(session, /if \(tamerPick && !soak && \(tamerChoice\.current\?\.\(\) \?\? null\) === null\) \{[^}]*tamerPick\.open\(\{ first: true \}\)/);
  const main = read('src/championship/app/main.js').toString();
  assert.match(main, /current: \(\) => app\.getWorldSurvival\(\)\.record\.tamer \?\? null/);
  assert.match(main, /app\.setWorldTamer\(index\)/);
  // Copy in every locale.
  for (const locale of ['en', 'ja', 'th', 'vi']) {
    const text = read(`src/championship/text/uiText.${locale}.js`).toString();
    for (const key of ['選你的馴獸師', '換馴獸師']) assert.ok(text.includes(`"${key}":`), `${locale} ${key}`);
  }
});
