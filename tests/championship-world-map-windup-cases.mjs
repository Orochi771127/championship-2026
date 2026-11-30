// World map survival (2026-12-01): elite and boss bodies pose before they strike (worldWindupPose.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { createWindupPoses, windupPose, poseQuad, markDashes, WINDUP_REST } from '../src/championship/worldMap/worldWindupPose.js';

const windup = (tell, extra = {}) => ({ type: 'WINDUP', sourceId: 5, tell, attackId: 'X', warn: 1, total: 1, angle: 0, weight: 3, beats: 1, ...extra });
const boss = { id: 5, hp: 100 };
const at = (tell, time, extra) => { const poses = createWindupPoses(); poses.event(windup(tell, extra), 0); return poses.poseOf(boss, time); };

test('a raise stretches tall and thin over the wind-up, holds, and squashes on the beat', () => {
  const poses = createWindupPoses();
  poses.event(windup('RAISE'), 0);
  const early = poses.poseOf(boss, 0.2), held = poses.poseOf(boss, 0.9), lastHold = poses.poseOf(boss, 0.99);
  assert.ok(early.sy > 1 && early.sy < held.sy, 'rises');
  assert.ok(Math.abs(held.sy - 1.18) < 1e-9 && Math.abs(held.sx - 0.92) < 1e-9, 'full stretch by 85 %');
  assert.equal(lastHold.sy, held.sy, 'held in the last part');
  poses.event({ type: 'IMPACT', sourceId: 5, beat: 0, last: true }, 1);
  const hit = poses.poseOf(boss, 1.01);
  assert.ok(hit.sy < 0.85 && hit.sx > 1, 'squashed on the beat');
  assert.equal(poses.poseOf(boss, 1.3), WINDUP_REST, 'rests after the last beat');
});

test('each tell moves the body its own way', () => {
  const crouch = at('CROUCH', 0.6), swell = at('SWELL', 0.9), twist = at('TWIST', 0.9), roar = at('ROAR', 0.9), spin = at('SPIN', 0.5), breath = at('BREATH', 0.9);
  assert.ok(crouch.sy < 0.9 && crouch.sx > 1.05, 'crouch: low and wide');
  assert.ok(crouch.shear < 0, 'crouch leans back from an aim to the right');
  assert.ok(swell.sx > 1.1 && Math.abs(swell.sx - swell.sy) < 1e-9, 'swell: grows evenly');
  assert.ok(twist.shear < -0.2, 'twist: leans away from the swing');
  assert.ok(at('TWIST', 0.9, { angle: Math.PI }).shear > 0.2, 'the other way for a swing to the left');
  assert.ok(roar.sx > 1.05 && roar.sy > 1.05, 'roar: a wide stretch');
  assert.ok(breath.sx < 0.95 && breath.sy > 1, 'breath: a narrowing inhale');
  assert.equal(typeof spin.flip, 'boolean');
  const flips = new Set(Array.from({ length: 40 }, (_, i) => at('SPIN', i * 0.025).flip));
  assert.equal(flips.size, 2, 'spin turns round and back');
});

test('a leap leaves the ground just before it lands; a stomp hops then squashes', () => {
  assert.ok(at('CROUCH', 0.84, { attackId: 'LEAP' }).lift > 30, 'a leap is in the air near the middle of its last 0.32 s');
  assert.equal(at('CROUCH', 0.84, { attackId: 'CHARGE' }).lift, 0, 'a charge stays on the ground');
  assert.ok(at('STOMP', 0.26).lift > 10, 'the hop');
  assert.ok(at('STOMP', 0.38).sy < 0.85, 'the hard squash a third of the way in');
});

test('an elite winds up lighter than a boss, and a body at zero drops its pose', () => {
  const bossPose = at('RAISE', 0.9), elitePose = at('RAISE', 0.9, { weight: 2 });
  assert.ok(elitePose.sy > 1 && elitePose.sy < bossPose.sy);
  const poses = createWindupPoses();
  poses.event(windup('SWELL'), 0);
  assert.equal(poses.poseOf({ id: 5, hp: 0 }, 0.5), WINDUP_REST);
  assert.equal(poses.size, 0);
});

test('a combo goes back to its hold between beats', () => {
  const poses = createWindupPoses();
  poses.event(windup('TWIST', { beats: 3, total: 2 }), 0);
  const hold = poses.poseOf(boss, 0.95).shear;
  poses.event({ type: 'IMPACT', sourceId: 5, beat: 0, last: false }, 1);
  assert.ok(poses.poseOf(boss, 1.02).shear > 0, 'whips through on the beat');
  assert.equal(poses.poseOf(boss, 1.3).shear, hold, 'back to the lean until the next beat');
});

test('a pose reshapes the quad around the feet: stretch, shear at the head, lift, flip', () => {
  const quad = [[-10, -40], [-10, 0], [10, 0], [10, -40]];
  assert.equal(poseQuad(quad, WINDUP_REST), quad);
  const tall = poseQuad(quad, { sx: 1, sy: 1.5, shear: 0, dx: 0, lift: 0, flip: false });
  assert.deepEqual(tall[1], [-10, 0], 'feet stay put');
  assert.equal(tall[0][1], -60);
  const leaned = poseQuad(quad, { sx: 1, sy: 1, shear: 0.5, dx: 0, lift: 0, flip: false });
  assert.deepEqual(leaned[0], [10, -40], 'the head moves, the feet do not');
  assert.deepEqual(poseQuad(quad, { sx: 1, sy: 1, shear: 0, dx: 0, lift: 8, flip: false })[1], [-10, -8]);
  assert.deepEqual(poseQuad(quad, { sx: 1, sy: 1, shear: 0, dx: 0, lift: 0, flip: true })[1], [10, 0]);
  assert.match(readFileSync(new URL('../src/championship/worldMap/worldZoneScene.js', import.meta.url), 'utf8'), /poseQuad\(quad, windups\.poseOf\(unit, state\.time\)\)/);
});

test('a tracking mark\'s dashes always finish, whatever the clock and the shape (it once froze the game)', () => {
  const circle = Array.from({ length: 49 }, (_, i) => [300 + Math.cos(i / 48 * Math.PI * 2) * 285, 300 + Math.sin(i / 48 * Math.PI * 2) * 285]);
  const line = [[0, 0], [440, 0], [440, 30], [0, 30]];
  for (const offset of [0, 1e-12, 19.999999999999996, 20, 39.99999999999999, 12345.678, -3, 1e9 + 0.1]) {
    for (const shape of [circle, line, [[5, 5], [5, 5], [5, 5]]]) {
      const runs = markDashes(shape, offset);
      assert.equal(runs.length % 4, 0);
      assert.ok(runs.length < 4 * 600, 'a bounded number of pieces');
    }
  }
  const pieces = markDashes(line, 0);
  let drawn = 0;
  for (let i = 0; i < pieces.length; i += 4) drawn += Math.hypot(pieces[i + 2] - pieces[i], pieces[i + 3] - pieces[i + 1]);
  const perimeter = 2 * (440 + 30);
  assert.ok(drawn > perimeter * 0.5 && drawn < perimeter * 0.7, `about 12/20 of the outline is dashes: ${drawn / perimeter}`);
});
