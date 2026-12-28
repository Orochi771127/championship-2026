// Owner 2026-12-29: fighters trembled for no reason, and moves pressed or pulled the drawing out of shape. A move is
// acted by its drawings; only a body that comes down hard gives way for a moment and springs back at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { pb324Move } from '../src/championship/modes/dataArena/dataArenaPb324Catalog.js';
import { actedShape, landingPress, pressNow, BODY_PRESS_MOVES, FOE_PRESS_MOVES } from '../src/championship/presentation/dataArena/dataArenaPixiScene.js';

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

test('a body gives way once it is down, never in the air, never late', () => {
  const thrown = { now: false, until: 6.5 }, under = { now: true, until: 6.5 };
  assert.equal(pressNow(under, { time: 5, height: 40, up: true }), 'land', 'under a body: at once');
  assert.equal(pressNow(thrown, { time: 5, height: 40 }), 'wait'); assert.equal(pressNow(thrown, { time: 5.4, height: 3 }), 'land');
  assert.equal(pressNow(thrown, { time: 5, height: 6, up: true }), 'wait', 'just struck up: it has not come down yet');
  for (const due of [thrown, under]) assert.equal(pressNow(due, { time: 6.6, height: 0 }), 'gone');
});

test('the scene really does all this, for everyone but a gatekeeper, and a newcomer starts clean', () => {
  const part = (from, to) => { const i = scene.indexOf(from); assert.ok(i > 0, from); return scene.slice(i, scene.indexOf(to, i)); };
  const shape = part('if (!body.zoneBoss) {\n          const [wide, tall]', '\n        }\n');
  const drawn = (over) => { const sprite = { scale: { x: 1.7, y: 0.4 } }; runInNewContext(shape + '\n}', { body: {}, sprite, stageScaleX: 1, stageScaleY: 1, actedShape, landingPress, reducedMotion: false, state: { time: 5, relay: {} }, landedHardAt: -9, ...over }); return sprite.scale; };
  assert.ok(drawn({}).x / drawn({}).y < 1.08, 'the limit is used'); assert.ok(drawn({ landedHardAt: 5 }).y < drawn({}).y * 0.87, 'the press is used');
  assert.deepEqual({ ...drawn({ landedHardAt: 5, reducedMotion: true }) }, { ...drawn({}) }); assert.deepEqual({ ...drawn({ landedHardAt: 5, state: { time: 5, relay: { performance: {} } } }) }, { ...drawn({}) }, 'not frozen flat through a film');
  assert.deepEqual({ ...drawn({ body: { zoneBoss: true } }) }, { x: 1.7, y: 0.4 });
  const due = part("const due = pressDue.get(body.id);", 'const dash = '), pressDue = new Map([[1, { now: false, until: 6 }]]);
  const after = (body, totalLift) => runInNewContext(`let landedHardAt = -9; ${due}; landedHardAt`, { pressDue, pressNow, body: { id: 1, ...body }, totalLift, flightZ: 0, reaction: null, state: { time: 5 } });
  assert.equal(after({ air: {} }, 4), -9); assert.equal(after({}, 30), -9); assert.equal(pressDue.size, 1); assert.equal(after({}, 2), 5); assert.equal(pressDue.size, 0);
  assert.match(part("if (event.type === 'RELAY_SWITCH' || event.type === 'PLAYER_RESPAWN') {", '\n        }\n'), /pressDue\.delete\(state\.player\.id\)/);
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
