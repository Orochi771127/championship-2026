// PL-002 (pre-launch audit 2026-12-08): other companies' brand names never ship.
// The neutral Pages build asserts this on the real payload; this test checks the
// same pattern on every published source before any build runs.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { transformSync } from 'esbuild';
import { TRADEMARK_PATTERN, trademarkHit, assertNoTrademark } from '../scripts/public-identity/trademark-guard.mjs';

const read = (path) => fs.readFileSync(path, 'utf8');

test('the guard refuses display forms and keeps code hooks', () => {
  for (const text of ['Digimon', 'DIGIMON CHAMPIONSHIP', 'Your Digimon', 'デジモンをしばって', '數碼獸冠軍賽',
    'Pokémon Arena', 'POKEMON', 'Bandai', 'ポケモン', '寶可夢', 'ดิจิมอน', 'Digital Monster'])
    assert.ok(trademarkHit(text), text);
  for (const text of ['.cm-digimon-root', 'data-entry-id="digimon"', 'DIGIMON_LIST', 'createDigimonListScreen',
    'digimonListScreen.js', '/Nintendo|Switch/i', 'パートナー', '拍檔', 'Partner'])
    assert.equal(trademarkHit(text), null, text);
  assert.throws(() => assertNoTrademark('FILE x.js', 'a Digimon b'), /TRADEMARK_IN_PUBLIC_FILE x\.js: Digimon/);
  assert.equal(TRADEMARK_PATTERN.global, false);
});

test('no published source carries a brand name in shipped text', () => {
  const allowlist = JSON.parse(read('docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json'));
  const paths = allowlist.files.map((row) => row.path).filter((path) => /\.(?:m?js|json|html|css|svg|txt|webmanifest)$/i.test(path));
  assert.ok(paths.length > 1000, 'the allowlist was read');
  // The neutral build swaps this event table into the bundle (scripts/public-identity/browser-worker.mjs).
  paths.push('scripts/public-identity/publish-profile.json');
  const hits = [];
  for (const path of paths) {
    let text = read(path);
    // Comments never reach the minified bundle; strings and CSS comments do.
    if (/\.m?js$/i.test(path)) text = transformSync(text, { loader: 'js', minifyWhitespace: true, legalComments: 'none' }).code;
    const hit = trademarkHit(text);
    if (hit) hits.push(`${path}: ${hit.term} ${JSON.stringify(hit.context)}`);
  }
  assert.deepEqual(hits, []);
});
