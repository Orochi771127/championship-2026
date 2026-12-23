import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { createGroundMarkField, groundBlow, GROUND_BOX, GROUND_CHANNELS } from '../src/championship/presentation/dataArena/dataArenaGroundMarks.js';
import { groundRuleOf } from '../src/championship/presentation/dataArena/dataArenaGroundMoves.js';
import { MOVE_FX_SIZES } from '../src/championship/presentation/dataArena/dataArenaGroundSizes.js';
import { PB324_BY_ID } from '../src/championship/modes/dataArena/dataArenaPb324Catalog.js';

const at = (marks, x, y, look) => marks.data[(Math.floor((y - GROUND_BOX.y) / 16) * marks.cols + Math.floor((x - GROUND_BOX.x) / 16)) * 4 + GROUND_CHANNELS[look]];

test('a blow marks the ground where it lands, stays, and heals', () => {
  const marks = createGroundMarkField();
  marks.add('broken', 800, 600, 90, 0);
  marks.compose(0.5);
  assert.ok(at(marks, 800, 600, 'broken') > 240);
  assert.equal(at(marks, 1100, 600, 'broken'), 0);
  assert.equal(marks.lookAt(800, 600), 'broken');
  marks.compose(12);
  const healing = at(marks, 800, 600, 'broken');
  assert.ok(healing > 0 && healing < 240, `healing ${healing}`);
  marks.compose(20);
  assert.equal(at(marks, 800, 600, 'broken'), 0);
  assert.equal(marks.count, 0);
  assert.equal(marks.compose(21), false, 'nothing left to draw: no more uploads');
});

test('fire melts ice and dries water; water puts fire out', () => {
  const marks = createGroundMarkField();
  marks.add('frozen', 800, 600, 90, 0);
  marks.add('burnt', 810, 600, 90, 1);
  marks.compose(1.9);
  assert.equal(at(marks, 800, 600, 'frozen'), 0);
  assert.ok(at(marks, 800, 600, 'burnt') > 200);
  marks.add('wet', 800, 600, 90, 2);
  marks.compose(2.9);
  assert.equal(at(marks, 800, 600, 'burnt'), 0);
  assert.ok(at(marks, 800, 600, 'wet') > 200);
});

test('a puddle keeps its mark while it lies there and turns to ice with it', () => {
  const marks = createGroundMarkField(), pool = { id: 7, kind: 'WATER_PUDDLE', x: 700, y: 500, radius: 80 };
  for (let t = 0; t < 30; t += 0.05) { marks.follow([pool], t); marks.compose(t); }
  assert.ok(at(marks, 700, 500, 'wet') > 240);
  assert.equal(marks.count, 1);
  pool.kind = 'ICE_PATCH';
  for (let t = 30; t < 32; t += 0.05) { marks.follow([pool], t); marks.compose(t); }
  assert.ok(at(marks, 700, 500, 'frozen') > 240);
  assert.equal(at(marks, 700, 500, 'wet'), 0);
  for (let t = 32; t < 45; t += 0.05) { marks.follow([], t); marks.compose(t); }
  assert.equal(marks.count, 0);
});

test('the number of marks is bounded and none lies outside the sheet', () => {
  const marks = createGroundMarkField();
  for (let i = 0; i < 500; i++) marks.add('broken', 100 + (i * 137) % 1500, 100 + (i * 91) % 1000, 30, i * 0.001);
  assert.ok(marks.count <= 56);
  assert.equal(marks.add('burnt', -900, 5000, 60, 1), null);
  marks.compose(1);
});

test('events say what they do to the ground', () => {
  const element = id => ({ a: 'FIRE', b: 'ICE', c: 'WIND' })[id];
  assert.deepEqual([groundBlow({ type: 'BURROW_START', x: 1, y: 2 }).hole, groundBlow({ type: 'BURROW_ERUPT', x: 1, y: 2 }).hole], [0, 1]);
  assert.equal(groundBlow({ type: 'NOVA', moveId: 'a', x: 1, y: 2, radius: 100 }, element).look, 'burnt');
  assert.equal(groundBlow({ type: 'SKILL_HIT', moveId: 'b', x: 1, y: 2 }, element).look, 'frozen');
  assert.equal(groundBlow({ type: 'NOVA', moveId: 'c', x: 1, y: 2 }, element), null);
  assert.equal(groundBlow({ type: 'BURROW_START' }), null);
  assert.equal(groundBlow({ type: 'DASH', x: 1, y: 2 }), null);
});

test('a mark on the ground is never larger than the move that made it', () => {
  const ids = PB324_BY_ID instanceof Map ? [...PB324_BY_ID.keys()] : Object.keys(PB324_BY_ID), late = [];
  for (const id of ids) {
    const rule = groundRuleOf(id), size = MOVE_FX_SIZES[id];
    if (!rule) continue;
    assert.ok(size, `${id} marks the ground but its effect was never measured`);
    if (['pb-054', 'pb-232'].includes(id)) continue; // the partner has to fit through the hole
    if (rule.hit && size.reach && rule.hit.r > Math.max(18, size.reach)) late.push(`${id} hit ${rule.hit.r} > ${size.reach}`);
    if (rule.path && size.thickness && rule.path.r > Math.max(9, size.thickness / 2)) late.push(`${id} path ${rule.path.r} > ${size.thickness / 2}`);
  }
  assert.deepEqual(late, []);
});

test('a mark runs out from the point of the blow, and lies there at once with reduced motion', () => {
  const marks = createGroundMarkField(), still = createGroundMarkField({ instant: true });
  for (const m of [marks, still]) { m.add('broken', 800, 600, 120, 0); m.compose(0.03); }
  assert.ok(at(marks, 800, 600, 'broken') > 200);
  assert.equal(at(marks, 900, 600, 'broken'), 0, 'the cracks have not come this far yet');
  assert.ok(at(still, 900, 600, 'broken') > 100);
  assert.equal(marks.growing, true);
  marks.compose(0.3);
  assert.ok(at(marks, 900, 600, 'broken') > 100);
  assert.equal(marks.growing, false);
});

test('a trail is one line that breaks at a bend', () => {
  const marks = createGroundMarkField();
  let line = marks.draw(null, 'burnt', 300, 300, 400, 300, 20, 0);
  assert.equal(marks.draw(line, 'burnt', 400, 300, 500, 300, 20, 0.1), line);
  assert.equal(marks.count, 1);
  assert.notEqual(marks.draw(line, 'burnt', 500, 300, 500, 420, 20, 0.2), line);
  assert.equal(marks.count, 2);
});

test('digging leaves a hole at both ends; mud and healing leave the ground whole', () => {
  const dig = groundRuleOf('pb-054');
  assert.deepEqual([dig.cast.hole, dig.hit.hole], [0, 1]);
  assert.equal(groundRuleOf('pb-185').hit.look, null);
  assert.equal(groundRuleOf('pb-203'), null);
  assert.equal(groundRuleOf('no-such-move'), undefined);
});

test('a 3v3 field loads no picture of a state its rules never reach', () => {
  // Natural ice only opens and lava only cools under the rules of the automatic battle.
  const sim = fs.readFileSync(new URL('../src/championship/modes/dataArena/dataArenaSimulation.js', import.meta.url), 'utf8');
  assert.doesNotMatch(sim, /heatIceAt|coolLavaAt|\.coolAt\(/);
  const art = fs.readFileSync(new URL('../src/championship/presentation/dataArena/dataArenaRelayMapArt.js', import.meta.url), 'utf8');
  assert.match(art, /\{waterMask,caustics,iceStates,lavaStates,\.\.\.ambient\}=art\.field\.ambient/);
});
