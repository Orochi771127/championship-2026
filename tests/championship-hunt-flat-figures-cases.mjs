// Flat pictures in the hunt's 3D scene (partners, shades, ripples, dust) are drawn once per frame, not twice.
//
// Three draws a see-through, double-sided material in two passes, back sides first, and looks its program up again for
// each of them. A flat picture has nothing behind its front, so both passes together show what one shows: on a phone
// with twenty partners in view that was half of all draw calls.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import * as THREE from 'three';
import { createHuntCastShadowMaterial } from '../src/championship/presentation/vs2/huntThree/actorShadows.mjs';

const FILES = ['actorShadows', 'batchedActorLayer', 'createHuntThreeMap', 'drainFlow', 'groundContact'].map(n => `src/championship/presentation/vs2/huntThree/${n}.mjs`).concat('src/championship/worldMap/worldBulletLayer.mjs');

test('every see-through double-sided material of the hunt scene is drawn in one pass', () => {
  assert.equal(createHuntCastShadowMaterial(THREE).forceSinglePass, true);
  for (const file of FILES) {
    const text = fs.readFileSync(file, 'utf8'), sides = text.match(/side: ?THREE\.DoubleSide/g)?.length ?? 0;
    assert.ok(sides > 0, file); assert.equal(text.match(/side: ?THREE\.DoubleSide, ?forceSinglePass: ?true/g)?.length ?? 0, sides, file);
  }
});
