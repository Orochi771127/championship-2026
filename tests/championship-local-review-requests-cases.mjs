// PL-014 (pre-launch audit batch 2, 2026-12-08): untracked local review art is
// requested only when a loopback page asks for it, so a clean checkout, a build
// and the published site never log a 404 for a file they do not have.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveGroundShadowCandidateRoot } from '../src/championship/presentation/bm03GroundShadows.js';
import { openingEggChoices, OPENING_EGG_CHOICES } from '../src/championship/app/openingEggChoices.js';
import { PUBLIC_PLAYTEST_HOST, PUBLIC_PLAYTEST_BASE } from './lib/publicPlaytestUrl.mjs';

const POLISHED = [
  ['art:battle:original-opus:v1:arena-polish-20261018', 'field_bm03_01'],
  ['art:battle:original-opus:v1:arena-polish-20261018', 'field_bm02_01'],
  ['art:battle:original-opus:v1:bm03-volcano-polish-r3', 'field_bm03_01'],
  ['art:battle:original-opus:v1:bm04-island-polish-r2', 'field_bm04_01'],
  ['art:battle:original-opus:v1:bm05-southpole-polish-r2', 'field_bm05_01']
];

test('the default polished arenas request no review shadow receiver', () => {
  for (const [assetId, fieldId] of POLISHED) {
    const art = { assetId, field: { fieldId } };
    for (const location of [
      { hostname: '127.0.0.1', search: '', href: 'http://127.0.0.1:8845/championship.html' },
      { hostname: 'localhost', search: '?friends=0', href: 'http://localhost:8845/championship.html?friends=0' },
      { hostname: PUBLIC_PLAYTEST_HOST, search: '?battleReview=1', href: `${PUBLIC_PLAYTEST_BASE}?battleReview=1` }
    ]) assert.equal(resolveGroundShadowCandidateRoot(art, location), null, `${assetId} ${fieldId} ${location.href}`);
    const review = { hostname: '127.0.0.1', search: '?battleReview=arena-polish-20261018', href: 'http://127.0.0.1:8845/championship.html?battleReview=arena-polish-20261018' };
    assert.match(resolveGroundShadowCandidateRoot(art, review), /^assets\/production\/battle\/(?:bm03-volcano-review-r2|stage-review-20261007\/fields\/field_bm0\d_01)\/$/, `${assetId} ${fieldId} with ?battleReview`);
  }
});

test('the egg chooser uses tracked art unless a loopback page asks for the review cells', () => {
  const tracked = (src) => fs.existsSync(new URL(`../${src}`, import.meta.url));
  for (const href of ['http://127.0.0.1:8845/championship.html', 'http://localhost:8761/?friends=0', PUBLIC_PLAYTEST_BASE]) {
    const eggs = openingEggChoices(href);
    assert.equal(eggs.length, 8, href);
    for (const egg of eggs) {
      assert.doesNotMatch(egg.src, /internal-character-review/, href);
      assert.ok(tracked(egg.src), `${href} ${egg.src}`);
    }
  }
  const review = openingEggChoices('http://127.0.0.1:8845/championship.html?characterArtReview=1');
  assert.deepEqual(review, OPENING_EGG_CHOICES, 'the local review cells stay one query away');
  assert.ok(review.every((egg) => egg.src.includes('internal-character-review')));
});
