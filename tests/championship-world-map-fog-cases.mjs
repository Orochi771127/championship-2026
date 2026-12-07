// World map survival (2026-12-07): the fog is drawn smoothly every frame from the watchers' exact positions.
// The Owner's phone recording showed its dark rim jumping a whole tile at a time (repainted from tile states
// every 0.12 s); the rules still use tile states, only the picture changed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const scene = readFileSync(new URL('../src/championship/worldMap/worldZoneScene.js', import.meta.url), 'utf8');

test('the fog picture follows exact positions every frame, the rules keep their 0.12 s tile update', () => {
  assert.match(scene, /FOG_SMOOTH_20261207/);
  assert.match(scene, /if \(fogClock <= 0\) \{ fogClock = 0\.12; fog\.update\(watchers\); \}\n\s*paintFog\(watchers\);/);
  assert.match(scene, /unit\.x \/ WORLD_TILE - 0\.5, y: unit\.y \/ WORLD_TILE - 0\.5/, 'no Math.floor tile snap on the eye');
  assert.doesNotMatch(scene, /fogRevision/, 'no longer gated on tile-state revisions');
  assert.match(scene, /putImageData\(fogPixels, 0, 0, x0, y0,/, 'only the touched box is uploaded');
});
