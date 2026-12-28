// Owner 2026-12-29: fighters trembled for no reason, and moves pressed or pulled the drawing out of shape. A move is
// acted by its drawings; only a body that comes down hard gives way for a moment and springs back at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { pb324Move } from '../src/championship/modes/dataArena/dataArenaPb324Catalog.js';
import { actedShape, landingPress, BODY_PRESS_MOVES, FOE_PRESS_MOVES } from '../src/championship/presentation/dataArena/dataArenaPixiScene.js';

const scene = readFileSync(new URL('../src/championship/presentation/dataArena/dataArenaPixiScene.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n');

test('whatever a move asks for, the drawing keeps its shape within a few percent', () => {
  for (const [sx, sy] of [[1.7, 0.34], [0.015, 1], [0.6, 1.8], [2, 0.5], [-0.05, 1], [-1.6, 0.4], [0, 1]]) {
    const [w, h] = actedShape(sx, sy), ratio = Math.abs(w / h);
    assert.ok(Math.max(ratio, 1 / ratio) < 1.08, `${sx} x ${sy} -> ${w} x ${h}`);
    assert.ok(Math.abs(w) > 0.9 && Math.abs(w) < 1.1 && h > 0.9 && h < 1.1, `${sx} x ${sy} keeps its size`);
    assert.equal(Math.sign(w), sx < 0 ? -1 : 1, 'the side it looks to stays');
  }
});

test('breathing and a plain change of size stay as they were', () => {
  for (const s of [0.6, 1, 1.13, 1.5]) for (const v of actedShape(s, s)) assert.ok(Math.abs(v - s) < 1e-9);
  const [w, h] = actedShape(1, 1.022); assert.ok(Math.abs(w - 1) < 0.002 && Math.abs(h - 1.022) < 0.002);
});

test('a hard landing presses at once, springs back past its height once and is over within 0.3 s', () => {
  assert.equal(landingPress(-1), 0); assert.equal(landingPress(5), 0); assert.equal(landingPress(NaN) || 0, 0);
  assert.equal(landingPress(0), 1);
  const after = Array.from({ length: 28 }, (_, i) => landingPress(i * 0.01));
  assert.ok(after[6] < 0.5, 'half of it is gone within 0.06 s');
  assert.ok(Math.min(...after) < -0.1 && Math.min(...after) > -0.3, 'it springs a little past its own height');
  assert.ok(Math.abs(landingPress(0.299)) < 0.06, 'and rests');
});

test('a stagger does not make the body tremble for as long as it lasts', () => {
  assert.doesNotMatch(scene, /body\.hitstun > 0[^\n]*\{\n\s*sprite\.x \+= Math\.sin/);
  assert.match(scene, /if \(joltAge < 0\.16 && !reducedMotion/);
  assert.match(scene, /Math\.min\(w\.shake, 1\.2\)/, 'gathering strength only quivers');
});

test('who gives way under a heavy move is chosen move by move, never a punch, a dance or a shot', () => {
  for (const id of ['pb-024', 'pb-106', 'pb-132']) assert.ok(BODY_PRESS_MOVES.has(id), id);
  for (const id of ['pb-037', 'pb-095', 'pb-219', 'pb-273', 'pb-283', 'pb-001']) assert.ok(!BODY_PRESS_MOVES.has(id) && !FOE_PRESS_MOVES.has(id), id);
  for (const id of [...BODY_PRESS_MOVES, ...FOE_PRESS_MOVES]) assert.ok(pb324Move(id), `${id} exists`);
  assert.equal([...BODY_PRESS_MOVES].filter((id) => FOE_PRESS_MOVES.has(id)).length, 0);
});

test('the press follows the blow that landed, not any other hit in the meantime', () => {
  assert.match(scene, /confirmed && !event\.guarded && \['RIVAL_HIT', 'PLAYER_HIT'\]\.includes\(event\.type\)\) pressDown\(confirmed\)/);
  const at = scene.indexOf('  const pressDue = new Map();'), end = scene.indexOf('  let hitStop = 0', at), due = runInNewContext(
    `(() => { const state = { time: 5 }; ${scene.slice(at, end)}; return { pressDown, pressDue }; })()`, { BODY_PRESS_MOVES, FOE_PRESS_MOVES });
  const who = (contact) => { due.pressDue.clear(); due.pressDown({ casterId: 1, targetId: 3, ...contact }); return [...due.pressDue.keys()].sort().join(); };
  assert.equal(who({ moveId: 'pb-106' }), '1,3', 'a body slam: both');
  assert.equal(who({ moveId: 'pb-220' }), '3', 'a throw: the one thrown');
  assert.equal(who({ moveId: 'pb-243', final: false }), '', 'not at the grab');
  assert.equal(who({ moveId: 'pb-243', final: true }), '3');
  assert.equal(who({ moveId: 'pb-037' }), '', 'fists press nobody');
});
