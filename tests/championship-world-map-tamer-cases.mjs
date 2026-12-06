// World map survival (2026-12-06): the tamer wears one of the Owner's 16 CC0 walkers (worldTamerArt.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

import { WORLD_TAMER_SHEET, WORLD_TAMER_COUNT, WORLD_TAMER_DEFAULT, worldTamerAvatar } from '../src/championship/worldMap/worldTamerArt.js';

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
  assert.match(session, /loadTamerSheet\(PIXI, tamerAvatar \?\? worldTamerAvatar\(\)\)\.catch\(/);
});
