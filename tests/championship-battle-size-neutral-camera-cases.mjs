import assert from 'node:assert/strict';
import test from 'node:test';
import {BATTLE_FX_REFERENCE_BODY, battleFxFrameShot, battleFxReferenceSubject} from '../src/championship/presentation/battleFx/battleFxCamera.js';

// Owner 2026-11-30: one size ratio (species canon size) in every mode, so the battle shot must
// not zoom in on small partners or out on large ones; it frames by where the fighters stand.
const viewport = {width: 375, height: 640}, art = {x: 0, y: 0, width: 1248, height: 810};
const nativeScale = 3;
const body = (x, h, w = h) => ({slot: 0, x, left: x - w / 2, right: x + w / 2, top: 500 - h, bottom: 500,
  framingBounds: {left: x - w / 2, right: x + w / 2, top: 500 - h, bottom: 500}});
const union = list => ({left: Math.min(...list.map(s => s.left)), right: Math.max(...list.map(s => s.right)),
  top: Math.min(...list.map(s => s.top)), bottom: Math.max(...list.map(s => s.bottom))});
const zoomFor = (h, w) => battleFxFrameShot({viewport, art,
  box: union([body(500, h, w), body(700, h, w)].map(s => battleFxReferenceSubject(s, nativeScale)))}).zoom;

test('battle framing ignores how big the fighters are (up to the reference body)', () => {
  const tiny = zoomFor(0.65 * 20 * nativeScale, 0.65 * 20 * nativeScale);
  const small = zoomFor(20 * nativeScale, 20 * nativeScale);
  const giant = zoomFor(32 * nativeScale, 29 * nativeScale);
  assert.ok(Math.abs(tiny / small - 1) < 1e-9, `tiny ${tiny} vs small ${small}`);
  assert.ok(Math.abs(giant / small - 1) < 1e-9, `giant ${giant} vs small ${small}`);
});

test('a body larger than the reference still widens the shot so it stays framed', () => {
  const ref = BATTLE_FX_REFERENCE_BODY.height * nativeScale;
  const s = battleFxReferenceSubject(body(500, ref * 1.5), nativeScale);
  assert.equal(s.top, 500 - ref * 1.5);
  const t = battleFxReferenceSubject(body(500, 10, 10), nativeScale);
  assert.equal(t.bottom - t.top, ref);
  assert.equal(t.framingBounds.bottom - t.framingBounds.top, ref);
  assert.equal(t.right - t.left, BATTLE_FX_REFERENCE_BODY.width * nativeScale);
});
