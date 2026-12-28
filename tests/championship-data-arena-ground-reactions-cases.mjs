import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { createDataArenaGroundMarks, createGroundMarkField, groundBlow, GROUND_BOX, GROUND_CHANNELS } from '../src/championship/presentation/dataArena/dataArenaGroundMarks.js';
import { groundRuleOf } from '../src/championship/presentation/dataArena/dataArenaGroundMoves.js';
import { MOVE_FX_SIZES } from '../src/championship/presentation/dataArena/dataArenaGroundSizes.js';
import { createDataArenaGrid } from '../src/championship/modes/dataArena/dataArenaGrid.js';
import { relayBattleMap } from '../src/championship/modes/dataArena/dataArenaRelayMaps.js';
import { PB324_BY_ID } from '../src/championship/modes/dataArena/dataArenaPb324Catalog.js';

const at = (marks, x, y, look) => marks.data[(Math.floor((y - GROUND_BOX.y) / GROUND_BOX.height * marks.rows) * marks.cols + Math.floor((x - GROUND_BOX.x) / GROUND_BOX.width * marks.cols)) * 4 + GROUND_CHANNELS[look]];

test('a blow marks the ground where it lands, stays, and heals', () => {
  const marks = createGroundMarkField();
  marks.add('broken', 800, 600, 90, 0);
  marks.compose(0.5);
  assert.ok(at(marks, 800, 600, 'broken') > 240);
  assert.equal(at(marks, 1100, 600, 'broken'), 0);
  assert.equal(marks.lookAt(800, 600), 'broken');
  marks.compose(1.6);
  const healing = at(marks, 800, 600, 'broken');
  assert.ok(healing > 0 && healing < 240, `healing ${healing}`);
  marks.compose(3.2);
  assert.equal(at(marks, 800, 600, 'broken'), 0, 'the ground is clean again within about three seconds');
  assert.equal(marks.count, 0);
  assert.equal(marks.compose(3.3), false, 'nothing left to draw: no more uploads');
});

test('fire melts ice and dries water; water puts fire out', () => {
  const marks = createGroundMarkField();
  marks.add('frozen', 800, 600, 90, 0);
  marks.add('burnt', 810, 600, 90, 1);
  marks.compose(1.9);
  assert.equal(at(marks, 800, 600, 'frozen'), 0);
  assert.ok(at(marks, 800, 600, 'burnt') > 200);
  marks.add('wet', 800, 600, 90, 2);
  marks.compose(2.4);
  assert.ok(at(marks, 800, 600, 'wet') > 200);
  marks.compose(2.9);
  assert.equal(at(marks, 800, 600, 'burnt'), 0);
});

test('a water move wets only the point it touches, and that is dry again within about two seconds', () => {
  const water = [];
  for (let i = 1; i <= 326; i++) { const id = `pb-${String(i).padStart(3, '0')}`, rule = groundRuleOf(id); if (rule?.hit?.look === 'wet') water.push([id, rule]); }
  assert.ok(water.length >= 15);
  for (const [id, rule] of water) {
    assert.equal(rule.path, undefined, `${id} leaves no trail`);
    assert.ok(rule.hit.life.stay + rule.hit.life.heal <= 2.2, id);
    const marks = createGroundMarkField(), blow = groundBlow({ type: 'SKILL_HIT', moveId: id, x: 800, y: 600 });
    marks.add(blow.look, blow.x, blow.y, blow.r, 0, blow.life);
    for (let t = 0; t < 2.4; t += 0.05) marks.compose(t);
    assert.equal(marks.count, 0, `${id} is dry again`);
  }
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
  // Fire does reach the ice of a 3v3 (meltAt): the polar field's own ice stays whole.
  const grid = createDataArenaGrid({ map: relayBattleMap('field_bm05_01') }), own = [...grid.naturalIce.keys()].filter(i => grid.naturalIce[i]);
  assert.ok(own.length > 100);
  for (const i of own) for (let k = 0; k < 40; k++) grid.meltAt((i % grid.cols + .5) * grid.cell, (Math.floor(i / grid.cols) + .5) * grid.cell, 5, []);
  for (let k = 0; k < 600; k++) grid.step?.(1 / 60, []);
  assert.equal(own.filter(i => !(grid.ice[i] > 1)).length, 0);
  const art = fs.readFileSync(new URL('../src/championship/presentation/dataArena/dataArenaRelayMapArt.js', import.meta.url), 'utf8');
  assert.match(art, /\{waterMask,caustics,iceStates,lavaStates,\.\.\.ambient\}=art\.field\.ambient/);
});

/** The real view on a stand-in stage: only the marks are looked at. */
function stage(holes = null) {
  const sprites = [];
  class Node { constructor(o = {}) { Object.assign(this, o); this.position = { set(x, y) { this.x = x; this.y = y; } }; this.scale = { set(k) { this.x = k; } }; this.anchor = { set() {} }; this.uniforms = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v?.value])); } addChild() {} update() {} destroy() {} removeFromParent() {} }
  const PIXI = { RendererType: { WEBGL: 1 }, Mesh: Node, Container: Node, Geometry: Node, Shader: Node, UniformGroup: Node, BufferImageSource: Node, Texture: Node, Rectangle: Node, Graphics: Node, Sprite: class extends Node { constructor(texture) { super(); this.texture = texture; sprites.push(this); } }, GlProgram: { from: () => ({}) } };
  const marks = createDataArenaGroundMarks({ PIXI, renderer: { type: 1 }, layer: new Node(), front: new Node(), sheet: { source: {} }, holes, elementOf: () => null });
  let t = 0;
  return { marks, sprites, run(seconds, arena) { const end = t + seconds; for (; t < end; t += 1 / 60) marks.update(t, arena(t)); } };
}
const nobody = { player: { id: 1, x: 300, y: 650, hp: 9 }, rivals: [{ id: 2, x: 700, y: 650, hp: 9, active: true }], projectiles: [], beams: [], zones: [], puddles: [] };

test('a jet that is turned while it sprays wets the arc it is swung over, and what it left is dry again', () => {
  const { marks, run } = stage(), beam = { id: 5, moveId: 'pb-309', o: { x: 400, y: 650 }, len: 0, dirX: 1, dirY: 0 };
  const place = a => [400 + Math.cos(a) * 320, 650 + Math.sin(a) * 320], turn = t => -0.7 + Math.max(0, t - 0.3) * 0.9;
  run(1.8, t => { const a = turn(t); Object.assign(beam, { len: Math.min(320, t * 1600), dirX: Math.cos(a), dirY: Math.sin(a) }); return { ...nobody, beams: [beam] }; });
  assert.equal(marks.lookAt(...place(turn(1.78))), 'wet', 'where it comes down now');
  assert.equal(marks.lookAt(...place(turn(1.55))), 'wet', 'just left');
  assert.equal(marks.lookAt(...place(turn(0.4))), null, 'left long ago: dry');
  assert.equal(marks.lookAt(550, 650), null, 'nothing under the jet itself');
});

test('the sunlight cannon burns one arc round the caster, through the target and on', () => {
  const { marks, run } = stage(), shot = { id: 9, moveId: 'pb-266', owner: 'player', vx: 920, vy: 0 };
  run(1.4, t => ({ ...nobody, projectiles: t < 0.4 ? [Object.assign(shot, { x: 320 + t * 920, y: 650 })] : [] }));
  assert.equal(marks.lookAt(700, 650), 'burnt');
  const side = [-1, 1].map(s => { for (let x = 740; x > 560; x -= 6) if (marks.lookAt(x, 650 + s * 130) === 'burnt') return x; return null; });
  assert.ok(side[0] && side[1], 'the arc goes on above and below the target');
  assert.ok(side[0] < 712 && side[1] < 712, 'and bends back towards the caster');
  assert.equal(marks.lookAt(500, 650), null, 'no straight line from caster to target');
});

test('a mark takes its shape from the move: long along a dash, never past the size of the blow', () => {
  for (const [shape, along] of [['streak', true], ['band', false]]) {
    const marks = createGroundMarkField({ instant: true });
    marks.add('burnt', 800, 600, 80, 0, { shape, angle: 0 }); marks.compose(0.5);
    const wide = [], high = [];
    for (let d = -160; d <= 160; d += 6) { if (at(marks, 800 + d, 600, 'burnt') > 120) wide.push(d); if (at(marks, 800, 600 + d, 'burnt') > 120) high.push(d); }
    const w = wide.at(-1) - wide[0], h = high.at(-1) - high[0];
    assert.ok(along ? w > h * 1.3 : h > w * 1.1, `${shape} ${w} x ${h}`);
    assert.ok(Math.max(w, h) <= 176, `${shape} stays within the blow`);
  }
  const outline = seedX => { const marks = createGroundMarkField({ instant: true }); marks.add('burnt', seedX, 600, 100, 0, { shape: 'rays' }); marks.compose(0.5); return Array.from({ length: 24 }, (_, i) => at(marks, seedX + Math.cos(i / 24 * 6.283) * 78, 600 + Math.sin(i / 24 * 6.283) * 62, 'burnt') > 120 ? 1 : 0).join(''); };
  assert.notEqual(outline(700), outline(817), 'no two blasts look the same');
});

test('a digger leaves a hole where it goes down and where it comes up, no wider than its own body', () => {
  const { marks, sprites, run } = stage({ texture: { width: 1536, height: 768, source: {} } });
  run(0.1, () => nobody);
  marks.observe({ type: 'SKILL_HIT', moveId: 'pb-054', x: 700, y: 650, actorId: 1, targetId: 2 });
  run(0.4, () => nobody);
  const open = sprites.filter(o => o.visible);
  assert.equal(open.length, 1, 'the hole is there');
  assert.ok(Number.isFinite(open[0].position.x) && open[0].position.x > 0, 'where the blow landed');
  assert.ok(open[0].scale.x <= 0.72, `as wide as a body, not wider: ${open[0].scale.x}`);
});

test('on the lagoon a walking partner leaves rings, one on the wing leaves none and makes one when it comes down', () => {
  class Node { constructor() { this.position = { set() {} }; this.scale = { set() {} }; this.anchor = { set() {} }; this.uniforms = {}; } addChild() {} update() {} destroy() {} removeFromParent() {} clear() {} }
  let drawn = 0; class Graphics extends Node { ellipse() { drawn++; return this; } stroke() { return this; } }
  const PIXI = { RendererType: { WEBGL: 1 }, Mesh: Node, Container: Node, Geometry: Node, Shader: Node, UniformGroup: Node, BufferImageSource: Node, Texture: Node, Rectangle: Node, Graphics, Sprite: Node, GlProgram: { from: () => ({}) } };
  const marks = createDataArenaGroundMarks({ PIXI, renderer: { type: 1 }, layer: new Node(), front: new Node(), sheet: { source: {} }, holes: null, elementOf: () => null, waterAt: () => true });
  let t = 0, x = 300;
  const walk = (seconds, high) => { drawn = 0; for (const end = t + seconds; t < end; t += 1 / 60) { x += 3; marks.update(t, { ...nobody, player: { id: 1, x, y: 650, hp: 9 }, rivals: [] }, () => high); } return drawn; };
  assert.ok(walk(1.5, 0) > 0, 'walking');
  walk(1.5, 30); assert.equal(walk(1, 30), 0, 'flying');
  assert.ok(walk(0.1, 0) > 0, 'coming down');
});
