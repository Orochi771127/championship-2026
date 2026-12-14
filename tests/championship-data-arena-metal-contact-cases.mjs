import test from 'node:test';
import assert from 'node:assert/strict';
import { gearContactPoint } from '../src/championship/presentation/dataArena/dataArenaPixiScene.js';
import { createNormalEffects, createSteelEffects } from '../src/championship/presentation/dataArena/dataArenaPbCombatInk.js';

test('PB-293 bridges a confirmed contact in either direction, then continues through the target', () => {
  for (const angle of [0, Math.PI, -0.74, 2.42]) {
    const contact = { x: 825, y: 642 };
    const point = d => ({ x: 825 + d * Math.cos(angle), y: 642 + d * Math.sin(angle), angle });
    const near = Object.freeze(point(-38)), past = Object.freeze(point(16));
    assert.equal(gearContactPoint(near, null), near);
    assert.deepEqual(gearContactPoint(near, contact), { ...contact, angle });
    assert.equal(gearContactPoint(past, contact), past);
  }
});

test('PB metal conduits centre their pixel heads on the live endpoint and expire with it', () => {
  for (const [make, id, name] of [[createNormalEffects,'pb-293','gear'], [createSteelEffects,'pb-276','alloy-lance']]) {
    const slots = [], heads = [];
    const fx = make((life, draw) => slots.push({ life, draw, age: 0.1 }));
    const g = { part(pack, clip, t, x, y, opts) {
      if (clip === name) heads.push([Math.round(x), Math.round(y), opts.layer]);
    }};
    let end = { x: 825, y: 642 };
    fx[id].beam({ followStart: () => ({ x: 680, y: 658 }), followEnd: () => end, durationSec: 0.65 });
    assert.equal(slots.length, 1);
    const slot = slots[0];
    slot.draw(slot, 0.2, 1/60, g);
    assert.equal(heads.length, id === 'pb-276' ? 3 : 1);
    assert.deepEqual(heads[Math.floor(heads.length / 2)], [825, 642, 'top']);
    end = null;
    heads.length = 0;
    slot.draw(slot, 0.3, 1/60, g);
    assert.equal(slot.age, slot.life);
    assert.equal(heads.length, 0);
  }
});
