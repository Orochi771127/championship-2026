// PL-002 (pre-launch audit 2026-12-08): other companies' brand names never ship.
// The neutral Pages build asserts this on the real payload; this test checks the
// same pattern on every published source before any build runs.
// Batch 2: the franchise word is refused in any form, joined identifiers and the
// ROM header title included; the bundle drops the header (rom-header-projection.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { transformSync } from 'esbuild';
import { TRADEMARK_PATTERN, trademarkHit, assertNoTrademark } from '../scripts/public-identity/trademark-guard.mjs';
import { projectRomHeader } from '../scripts/public-identity/rom-header-projection.mjs';

const read = (path) => fs.readFileSync(path, 'utf8');

test('the guard refuses display forms, joined identifiers and the ROM header title', () => {
  for (const text of ['Digimon', 'DIGIMON CHAMPIONSHIP', 'Your Digimon', 'デジモンをしばって', '數碼獸冠軍賽',
    'Pokémon Arena', 'POKEMON', 'Bandai', 'ポケモン', '寶可夢', 'ดิจิมอน', 'Digital Monster',
    'DIGIMONCHAMP', '.cm-digimon-root', 'data-entry-id="digimon"', 'DIGIMON_LIST', 'openDigimonList',
    'digimonListScreen.js', 'ui/digimon_list_main.nxr', 'dIgImOn'])
    assert.ok(trademarkHit(text), text);
  for (const text of ['.cm-partner-root', 'data-entry-id="partner"', 'PARTNER_LIST', 'openPartnerList',
    'partnerListScreen.js', '/Nintendo|Switch/i', 'パートナー', '拍檔', 'Partner', 'digitama', 'digital'])
    assert.equal(trademarkHit(text), null, text);
  assert.throws(() => assertNoTrademark('FILE x.js', 'a Digimon b'), /TRADEMARK_IN_PUBLIC_FILE x\.js: Digimon/);
  assert.equal(TRADEMARK_PATTERN.global, false);
});

test('the bundle projection drops the ROM header and keeps everything else', () => {
  const source = JSON.stringify({ schemaVersion: 1, rom: { sha256: 'ab'.repeat(32), title: 'X'.repeat(12), code: 'ABCD' }, records: [1, 2] });
  const shipped = JSON.parse(projectRomHeader(source));
  assert.deepEqual(shipped, { schemaVersion: 1, rom: { sha256: 'ab'.repeat(32) }, records: [1, 2] });
  const plain = '{"a":1,"title":"kept"}\n';
  assert.equal(projectRomHeader(plain), plain, 'a file without a ROM header passes byte for byte');
  // Every research catalog that names the header ships without it.
  const catalogs = fs.readdirSync('src/data/championship/catalogs').filter((name) => name.endsWith('.json'));
  let withHeader = 0;
  for (const name of catalogs) {
    const text = read(`src/data/championship/catalogs/${name}`);
    const rom = JSON.parse(text).rom;
    if (rom && (rom.title || rom.code)) withHeader += 1;
    const out = JSON.parse(projectRomHeader(text));
    assert.equal(out.rom?.title, undefined, name);
    assert.equal(out.rom?.code, undefined, name);
    if (rom?.sha256) assert.equal(out.rom.sha256, rom.sha256, name);
  }
  assert.ok(withHeader >= 12, `the research catalogs keep their provenance (${withHeader})`);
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
    // JSON reaches the bundle through the ROM header projection.
    if (/\.json$/i.test(path)) text = projectRomHeader(text);
    const hit = trademarkHit(text);
    if (hit) hits.push(`${path}: ${hit.term} ${JSON.stringify(hit.context)}`);
  }
  assert.deepEqual(hits, []);
});

test('both bundle workers apply the ROM header projection to JSON', () => {
  for (const worker of ['scripts/lib/browser-bundle-worker.mjs', 'scripts/public-identity/browser-worker.mjs']) {
    const text = read(worker);
    assert.match(text, /import \{projectRomHeader\} from '[^']*rom-header-projection\.mjs'/, worker);
    assert.match(text, /if\(loader==='json'\)contents=projectRomHeader\(contents\)/, worker);
  }
});
