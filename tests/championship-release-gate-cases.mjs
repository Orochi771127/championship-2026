// PL-001 (pre-launch audit batch 2, 2026-12-08): `assert-public-payload.mjs --release`
// refuses a payload that still ships ROM reference files or unapproved licensed
// bundles, and lists them by folder. Without --release the playtest check is unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { auditReleasePayload, releaseBlockerReason, RELEASE_BLOCKER_REASONS } from '../scripts/lib/release-gate.mjs';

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
  for (const workflow of ['.github/workflows/github-pages.yml']) {
    const yml = fs.readFileSync(workflow, 'utf8');
    assert.match(yml, /node scripts\/assert-public-payload\.mjs dist\/github-playtest\b/);
    assert.doesNotMatch(yml, /assert-public-payload\.mjs[^\n]*--release/, 'the playtest deploy does not run the release gate yet');
  }
});
