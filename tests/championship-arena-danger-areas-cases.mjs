// Where a rival's move is about to land must read as red on every field. It used to be added as light, which turned it
// white on water and yellow on sand and grass (seen on the official site, 2026-12-24). The shipped lines run here on a
// plain stand-in for the drawing layer; pictures of six fields were looked at by eye, not here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const scene = readFileSync(new URL('../src/championship/presentation/dataArena/dataArenaPixiScene.js', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
function part(start, end) {
  const first = scene.indexOf(start), last = scene.indexOf(end, first);
  assert.ok(first >= 0 && last > first, `the tested lines are there: ${start.trim()}`);
  return scene.slice(first, last);
}
const TAU = Math.PI * 2;

/** One frame of warnings: what each layer was asked to paint, in order. */
function warn(telegraph, { purePixelFx = true } = {}) {
  const layer = () => { const asked = []; const g = { asked, blendMode: 'normal', clear() { asked.length = 0; return g; } };
    for (const key of ['moveTo', 'lineTo', 'arc', 'circle', 'poly']) g[key] = () => g;
    for (const key of ['fill', 'stroke']) g[key] = (how) => { asked.push({ key, color: how.color, alpha: how.alpha ?? 1 }); return g; };
    return g; };
  const env = { marks: layer(), dangerMarks: layer(), state: { telegraphs: [telegraph], player: {} }, relayMode: true, purePixelFx, elapsed: 1, TAU, Math, Array,
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)), pbMoveBody: () => null, relayLook: () => ({ tint: 0 }), arcPath: (g) => g, drawAimGuide() {} };
  runInNewContext(`${part('  const DANGER_RED', '  function drawAimGuide')}\n{${part('    const g = marks;\n', '    // Ground surface pools')}}`, env);
  return env;
}
const mix = (under, { color, alpha }) => [16, 8, 0].map((bit, i) => under[i] * (1 - alpha) + (color >> bit & 255) * alpha);
const FIELDS = { water: [160, 224, 208], sand: [240, 176, 92], grass: [120, 200, 60], turf: [240, 130, 50], stone: [92, 124, 190] };
const at = (kind, t, extra = {}) => ({ kind, t, duration: 1, x: 0, y: 0, angle: 0, length: 300, width: 40, spread: 0.5, count: 3, radius: 90, team: 'rival', danger: true, ...extra });

test('a rival\'s lane, fan and circle are painted, never added as light', () => {
  assert.match(scene, /const dangerMarks = new PIXI\.Graphics\(\)/); assert.doesNotMatch(scene, /dangerMarks\.blendMode/);
  for (const kind of ['LINE', 'CONE', 'CIRCLE']) for (const purePixelFx of [true, false]) {
    const { marks, dangerMarks } = warn(at(kind, 0.5), { purePixelFx });
    assert.equal(marks.asked.length, 0, `${kind}: nothing on the layer of light`);
    assert.ok(dangerMarks.asked.some(({ key }) => key === 'fill') && dangerMarks.asked.some(({ key }) => key === 'stroke'), `${kind}: an area and a rim`);
  }
});

test('inside the filled part red leads on every field, early and in the last moment', () => {
  for (const kind of ['LINE', 'CONE', 'CIRCLE']) for (const t of [0.4, 0.95]) for (const [field, ground] of Object.entries(FIELDS)) {
    const [r, g, b] = warn(at(kind, t)).dangerMarks.asked.filter(({ key }) => key === 'fill').reduce(mix, ground);
    assert.ok(r - Math.max(g, b) >= 40, `${kind} at ${t} on ${field}: ${[r, g, b].map(Math.round)}`);
  }
});

test('the part the sweep has not reached yet stands apart from the ground as well, with a rim', () => {
  for (const kind of ['LINE', 'CONE', 'CIRCLE']) for (const [field, ground] of Object.entries(FIELDS)) {
    const asked = warn(at(kind, 0.1)).dangerMarks.asked, area = mix(ground, asked.find(({ key }) => key === 'fill'));
    const [r, g, b] = ground, apart = (area[0] - Math.max(area[1], area[2])) - (r - Math.max(g, b));
    assert.ok(apart >= 25, `${kind} on ${field}: ${Math.round(apart)} redder than the ground`);
    const rim = asked.filter(({ key }) => key === 'stroke').at(-1); assert.equal(rim.alpha, 1); assert.ok((rim.color >> 16 & 255) - (rim.color >> 8 & 255) >= 100, 'a red rim, fully painted');
  }
});

test('the player\'s own aim keeps its light arrows', () => {
  const { marks, dangerMarks } = warn(at('LINE', 0.5, { team: 'player' }));
  assert.ok(marks.asked.length > 0); assert.equal(dangerMarks.asked.length, 0);
  assert.equal(marks.blendMode, 'add');
});

test('the painted layer hides and shows with its neighbours', () => {
  const lists = [...scene.matchAll(/\n([^\n]*groundVfx\.visible = [^\n]*marks\.visible = [^\n]*)/g)];
  assert.equal(lists.length, 2); for (const [, list] of lists) assert.match(list, /dangerMarks\.visible/);
  assert.match(scene, /for \(const layer of \[[^\]]*\bdangerMarks\b[^\]]*\]\) \{\n\s*layer\.renderable = visible/);
  assert.match(scene, /groundVfx, dangerMarks, marks, zoneSigils, objects,/);
  // sun shafts, rain and sand go under the warnings, so they never cover a danger area
  assert.match(scene, /world\.addChildAt\(sky, world\.getChildIndex\(dangerMarks\)\)/);
});
