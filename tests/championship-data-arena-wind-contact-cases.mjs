import test from 'node:test';
import assert from 'node:assert/strict';
import { stormBeamTip } from '../src/championship/presentation/dataArena/dataArenaPixiScene.js';
import { createNormalEffects } from '../src/championship/presentation/dataArena/dataArenaPbCombatInk.js';

test('PB-140 holds the confirmed torso on the beam clock, then rejoins the moving sweep', () => {
  for (const sign of [1, -1]) {
    const beam = { t: 0.2 }, release = {};
    const tip = stormBeamTip(beam, release);
    const free = { x: sign * 798, y: 693 };
    assert.equal(tip(free), free);
    const other = stormBeamTip(beam, {});
    const torso = { x: sign * 825, y: 642 };
    release.stormContact = { ...torso, groundY: 680 };
    assert.equal(other(free), free);
    for (let i = 0; i < 7; i++) assert.deepEqual(tip(free), torso);
    beam.t += 0.21;
    assert.deepEqual(tip(free), torso);
    const next = { x: sign * 815, y: 630 };
    beam.t += 0.065;
    assert.ok(Math.abs(tip(next).y - 636) < 1e-6);
    beam.clash = {};
    assert.equal(tip(next), next);
    beam.clash = null;
    beam.t += 0.07;
    assert.equal(tip(next), next);
  }
});

test('Wind accents draw only pixel parts and finish within their own beat', () => {
  for (const [id, phase, clip, limit] of [
    ['pb-026', 'hit', 'pulse', 0.30],
    ['pb-224', 'hit', 'rotor', 0.24],
    ['pb-284', 'bloom', 'pulse', 0.68]
  ]) {
    const parts = [], slots = [];
    const fx = createNormalEffects((life, paint) => slots.push({ life, paint }));
    fx[id][phase]({ x: 825, y: 642, angle: Math.PI });
    for (const { life, paint } of slots) {
      assert.ok(life <= limit);
      paint({ age: life / 2 }, 0.5, 1/60, { part: (...args) => parts.push(args) });
    }
    assert.ok(parts.every(([pack,,,,, opts]) => pack === 'normal-ink' && opts.layer === 'top'));
    const accents = parts.filter(p => p[1] === clip);
    if (phase === 'hit') {
      assert.deepEqual(accents.map(p => p.slice(3, 5)), [[825, 642]]);
    } else {
      assert.equal(accents.length, 5);
      assert.ok(accents.some(p => Math.abs(p[3] - 825) > 40));
    }
  }
});
