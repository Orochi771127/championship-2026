// PL-001 (pre-launch audit batch 2, 2026-12-08): `assert-public-payload.mjs --release`
// refuses a payload that still ships ROM reference files or unapproved licensed
// bundles, and lists them by folder. Without --release the playtest check is unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { auditReleasePayload, releaseBlockerReason, RELEASE_BLOCKER_REASONS } from '../scripts/lib/release-gate.mjs';
import { HEAVY_TESTS, dependencies, heavyDecision } from '../scripts/lib/ci-heavy-selection.mjs';
import { RELEASE_CHECKS } from '../scripts/run-release-checks.mjs';

const index = {
  entries: [
    { assetId: 'a', manifestPath: 'assets/production/internal-faithful-baseline/battle-effects-v1/manifest.json', rightsStatus: 'ROM_COPYRIGHTED_REFERENCE', runtimeScope: 'LOOPBACK_RESEARCH_ONLY', shippingReady: false },
    { assetId: 'b', manifestPath: 'assets/production/vfx/licensed-runtime-v1/manifest.json', rightsStatus: 'LICENSED', shippingStatus: 'NOT_SHIPPING_READY', shippingReady: false },
    { assetId: 'c', manifestPath: 'assets/production/toolbar/licensed-runtime-v1/manifest.json', rightsStatus: 'LICENSED', shippingReady: true },
    { assetId: 'd', manifestPath: 'assets/production/hunt/old-reference/manifest.json', rightsStatus: 'ROM_COPYRIGHTED_REFERENCE', shippingReady: false },
    { assetId: 'e', manifestPath: 'assets/production/battle/review-r1/manifest.json', rightsStatus: 'ORIGINAL_CREATED', runtimeScope: 'LOOPBACK_RESEARCH_ONLY', shippingReady: false },
    { assetId: 'f', manifestPath: 'assets/production/battle/original-opus-v1/manifest.json', rightsStatus: 'ORIGINAL_CREATED', shippingReady: false }
  ]
};

test('the release gate catches internal-faithful-baseline paths', () => {
  const audit = auditReleasePayload({ index, files: [
    { path: 'assets/production/internal-faithful-baseline/battle-effects-v1/effects.png', bytes: 10 },
    { path: 'assets/production/internal-faithful-baseline/battle-audio-v1/0200.wav', bytes: 5 },
    { path: 'index.html', bytes: 1 }
  ] });
  assert.equal(audit.ok, false);
  assert.equal(audit.total, 2);
  assert.equal(audit.visual, 1);
  assert.equal(audit.audio, 1);
  assert.deepEqual(audit.byReason, { INTERNAL_FAITHFUL_BASELINE: 2 });
  assert.deepEqual(audit.byDirectory.map((row) => [row.directory, row.count, row.bytes, row.kind]), [
    ['assets/production/internal-faithful-baseline/battle-audio-v1', 1, 5, 'audio'],
    ['assets/production/internal-faithful-baseline/battle-effects-v1', 1, 10, 'visual']
  ]);
});

test('rights and shipping state come from the art index', () => {
  const folders = [...index.entries].map((row) => ({ folder: row.manifestPath.replace(/manifest\.json$/, ''), row }))
    .sort((a, b) => b.folder.length - a.folder.length);
  assert.equal(releaseBlockerReason('assets/production/hunt/old-reference/a.png', folders), 'ROM_COPYRIGHTED_REFERENCE');
  assert.equal(releaseBlockerReason('assets/production/battle/review-r1/x.webp', folders), 'LOOPBACK_RESEARCH_ONLY');
  assert.equal(releaseBlockerReason('assets/production/vfx/licensed-runtime-v1/battle/spark/a.png', folders), 'LICENSED_RUNTIME_NOT_APPROVED');
  assert.equal(releaseBlockerReason('assets/production/cage/licensed-runtime-v1/fields/a.png', folders), 'LICENSED_RUNTIME_NOT_APPROVED', 'a licensed bundle without an index entry is not approved');
  assert.equal(releaseBlockerReason('assets/production/toolbar/licensed-runtime-v1/feed.png', folders), null, 'shippingReady: true passes');
  assert.equal(releaseBlockerReason('assets/production/battle/original-opus-v1/a.webp', folders), null, 'original art is the art batch\'s own gate');
  assert.deepEqual(Object.keys(RELEASE_BLOCKER_REASONS).sort(), ['INTERNAL_FAITHFUL_BASELINE', 'LICENSED_RUNTIME_NOT_APPROVED', 'LOOPBACK_RESEARCH_ONLY', 'ROM_COPYRIGHTED_REFERENCE']);
});

test('a clean payload passes the release gate', () => {
  const audit = auditReleasePayload({ index, files: [
    { path: 'index.html', bytes: 1 },
    { path: 'src/championship/app/_bundled/main-ABC.js', bytes: 9 },
    { path: 'assets/production/battle/original-opus-v1/a.webp', bytes: 3 },
    { path: 'assets/production/toolbar/licensed-runtime-v1/feed.png', bytes: 2 }
  ] });
  assert.equal(audit.ok, true);
  assert.equal(audit.total, 0);
  assert.deepEqual(audit.files, []);
});

test('assert-public-payload keeps the playtest check and adds the release gate behind --release', () => {
  const text = fs.readFileSync('scripts/assert-public-payload.mjs', 'utf8');
  assert.match(text, /if\(!release\)\{[\s\S]*target:PLAYTEST_TARGET[\s\S]*PUBLIC_PAYLOAD_VALIDATED/);
  assert.match(text, /auditReleasePayload\(\{files:receipt\.files,index\}\)/);
  assert.match(text, /RELEASE_BLOCKED/);
  assert.match(text, /process\.exitCode=1/);
  const ci = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.match(ci, /npm run build:playtest\r?\n[\s\S]*npm run validate:playtest\b/, 'every change builds the game and validates its payload');
  assert.doesNotMatch(ci, /assert-public-payload\.mjs[^\n]*--release/, 'the playtest does not run the release gate yet');
});

test('the old GitHub address shows only the page that leads to the official site', () => {
  const yml = fs.readFileSync('.github/workflows/github-pages.yml', 'utf8');
  assert.doesNotMatch(yml, /npm |build:playtest|build-github-pages|dist\//, 'the game is not published there any more');
  assert.match(yml, /for name in index championship 404; do cp github-moved\/index\.html/);
  const page = fs.readFileSync('github-moved/index.html', 'utf8');
  assert.match(page, /<a id="go" href="https:\/\/cyberpartnergame\.com\/"/);
  assert.match(fs.readFileSync('github-moved/privacy.html', 'utf8'), /url=https:\/\/cyberpartnergame\.com\/privacy\.html/);
  assert.doesNotMatch(page, /localStorage|indexedDB|fetch\(|<script src/, 'the page touches no save and sends nothing');
  const text = new Function(`${page.match(/var TEXT = \{[\s\S]*?\n  \};/)[0]} return TEXT;`)();
  assert.deepEqual(Object.keys(text), ['zh-Hans', 'en', 'ja', 'th', 'vi']);
  const keys = [...page.matchAll(/data-t="(\w+)"/g)].map(match => match[1]).sort();
  for (const [lang, words] of Object.entries(text)) assert.deepEqual(Object.keys(words).sort(), keys, lang);
});

test('the boss fight simulations run for every change that can reach them, and when in doubt', () => {
  assert.equal(heavyDecision(['docs/README.md', 'src/championship/app/styles.css']).run, false);
  for (const file of [...HEAVY_TESTS, 'tests/support/bossPlayer.mjs', 'src/championship/modes/dataArena/dataArenaSimulation.js',
    'src/championship/modes/dataArena/dataArenaBossData.js', 'package-lock.json', '.github/workflows/ci.yml']) {
    assert.equal(heavyDecision(['docs/README.md', file]).run, true, file);
  }
  assert.equal(heavyDecision(null).run, true, 'unknown changes');
  assert.equal(heavyDecision([]).run, true, 'no readable change');
  assert.equal(heavyDecision(['docs/README.md'], () => "import fs from 'node:fs'; fs.readFileSync(name);").run, true, 'a hidden read');
  assert.equal(heavyDecision(['docs/README.md'], () => { throw new Error('gone'); }).run, true, 'a missing file');
  const { files } = dependencies(['a/x.mjs'], file => ({ 'a/x.mjs': "import '../b/y.js'; export { z } from './z.js';", 'b/y.js': "const w = import('./w.js');" })[file] ?? '');
  assert.deepEqual([...files].sort(), ['a/x.mjs', 'a/z.js', 'b/w.js', 'b/y.js']);
});

test('one check runs by itself; the browser checks wait for the release run and none is lost', () => {
  const read = name => fs.readFileSync(`.github/workflows/${name}`, 'utf8');
  const ci = read('ci.yml');
  assert.match(ci, /^  pull_request:/m);
  assert.match(ci, /deterministic-tests:/, 'the name that protects main');
  assert.match(ci, /fetch-depth: 2[\s\S]*CI_CHANGED_FROM: HEAD\^1/);
  for (const name of RELEASE_CHECKS) {
    assert.match(read(name), /^  workflow_dispatch:/m, name);
    assert.doesNotMatch(read(name), /^  (?:pull_request|push|schedule):/m, name);
  }
  const browser = fs.readdirSync('.github/workflows').filter(name => /playwright install/.test(read(name)));
  const elsewhere = ['friends-playtest-browser.yml', 'm201-density8-renderer-review.yml'];
  assert.deepEqual(browser.filter(name => !RELEASE_CHECKS.includes(name) && !elsewhere.includes(name)), []);
});
