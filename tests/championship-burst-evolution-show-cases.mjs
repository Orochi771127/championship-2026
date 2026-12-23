// The evolution show (Owner 2026-12-24): I 4 s, II 5 s, the whole field waits, the approved shell keeps every frame.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {burstShowMarks, burstShowFrames, burstShowBeat} from '../src/championship/contracts/burstEvolutionTimeline.js';
import {clampBattleCameraToMap} from '../src/championship/presentation/battleFx/battleFxCamera.js';
import {burstShowDark, burstShowFocus, burstShowLight, burstShowSwell, burstShowKnock, burstShowPose, burstShellRadius, burstShowCloseUp}
  from '../src/championship/presentation/vs5/burstEvolutionShow.js';
import {relayBurstPerformanceSeconds} from '../src/championship/modes/dataArena/dataArenaRelay.js';
import {battleBurstHoldFrames} from '../src/championship/battle/battleBurst.js';

const ONE = {chained: false}, TWO = {chained: true};

test('evolution I takes 4 s and evolution II 5 s, in the 3v3 arena and in the auto battle alike', () => {
  assert.equal(burstShowFrames(ONE), 240);
  assert.equal(burstShowFrames(TWO), 300);
  assert.equal(relayBurstPerformanceSeconds({form: 139, via: null}), 4);
  assert.equal(relayBurstPerformanceSeconds({form: 203, via: 137}), 5);
  assert.equal(battleBurstHoldFrames(false), 240);
  assert.equal(battleBurstHoldFrames(true), 300);
});

test('a burst that is not held keeps the old length', () => {
  assert.equal(burstShowFrames({chained: false, held: false}), 102);
  assert.equal(burstShowFrames({chained: true, held: false}), 180);
});

test('the approved shell plays every one of its own frames once, in order and at its own speed', () => {
  for (const options of [ONE, TWO]) {
    const wraps = [], scatter = [];
    for (let f = 0; f < burstShowFrames(options); f++) {
      const {shell} = burstShowBeat(f, options);
      if (shell?.phase === 'WRAP') wraps.push(shell.wrapFrame);
      if (shell?.phase === 'BURST') scatter.push(shell.phaseFrame);
    }
    assert.deepEqual(wraps, Array.from({length: options.chained ? 150 : 72}, (_, i) => i));
    assert.deepEqual(scatter, Array.from({length: 30}, (_, i) => i));
  }
});

test('order: wrapped up first, then light and fractures from inside, then it blows open, then the new form', () => {
  for (const options of [ONE, TWO]) {
    const beats = [];
    for (let f = 0; f < burstShowFrames(options); f++) { const {beat} = burstShowBeat(f, options); if (beats.at(-1) !== beat) beats.push(beat); }
    assert.deepEqual(beats, ['WRAP', 'CRACK', 'SPLIT', 'FLASH', ...(options.chained ? ['CHAIN'] : []), 'SCATTER', 'PRESENT']);
    const m = burstShowMarks(options);
    assert.equal(burstShowLight(m.crack - 1, options), 0, 'no light before the first fracture');
    assert.ok(burstShowLight(m.split - 1, options) > 0.3 && burstShowLight(m.split - 1, options) < 0.6);
    assert.ok(burstShowLight(m.flash - 1, options) > 0.95, 'all of it before the flash');
    assert.equal(burstShowBeat(m.reveal - 1, options).form, options.chained ? 'VIA' : 'BASE');
    assert.equal(burstShowBeat(m.reveal, options).form, 'FORM');
  }
});

test('the field is dark while it matters and back to normal at the hand-over', () => {
  for (const options of [ONE, TWO]) {
    const total = burstShowFrames(options), m = burstShowMarks(options);
    assert.equal(burstShowDark(0, options), 0);
    for (let f = 14; f <= m.scattered; f++) assert.ok(burstShowDark(f, options) > 0.99);
    assert.ok(burstShowDark(total - 1, options) < 0.01);
    assert.ok(burstShowFocus(total - 1, options) < 0.01);
    for (let f = 1; f < total; f++) {
      assert.ok(Math.abs(burstShowDark(f, options) - burstShowDark(f - 1, options)) < 0.16, 'no jump in the light');
      assert.ok(Math.abs(burstShowFocus(f, options) - burstShowFocus(f - 1, options)) < 0.12, 'no jump of the camera');
      const knock = burstShowKnock(f, options);
      assert.ok(Math.hypot(knock.x, knock.y) <= 14.2, 'the knock stays small');
    }
  }
});

test('the shell holds the whole picture, wings and horns too, and never shrinks below its old size', () => {
  for (const [width, height] of [[60, 80], [160, 90], [70, 190], [220, 210]]) {
    const radius = burstShellRadius({width, height, least: 50});
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) assert.ok(Math.hypot(x * width / 2, y * height / 2) < radius);
  }
  assert.equal(burstShellRadius({width: 10, height: 10, least: 50}), 50);
  const m = burstShowMarks(ONE);
  assert.equal(burstShowSwell(m.crack, ONE), 1);
  assert.ok(burstShowSwell(m.flash, ONE) > 1.1, 'the light pushes it wider before it opens');
});

test('the close-up puts the evolving body in the middle of the free area and leaves the view alone at 0', () => {
  const view = {zoom: 0.8, x: -120, y: -60}, viewport = {width: 812, height: 375}, insets = {left: 0, right: 0, top: 40, bottom: 20};
  assert.equal(burstShowCloseUp(view, viewport, {x: 500, y: 300, radius: 60}, 0, {insets}), view);
  const near = burstShowCloseUp(view, viewport, {x: 500, y: 300, radius: 60}, 1, {insets});
  assert.ok(Math.abs(near.x + 500 * near.zoom - 406) < 1e-6);
  assert.ok(Math.abs(near.y + 300 * near.zoom - (40 + (375 - 60) / 2)) < 1e-6);
  assert.ok(near.zoom > view.zoom);
  // A very large body still fits.
  const large = burstShowCloseUp(view, viewport, {x: 500, y: 300, radius: 400}, 1, {insets});
  assert.ok(2 * 400 * large.zoom <= 315, 'the whole shell is on the screen');
  // A phone that was just turned still reports the tall rows: 300 of 390 px. The shot must come nearer all the same.
  const turned = burstShowCloseUp({zoom: 0.4, x: 0, y: 0}, {width: 844, height: 390}, {x: 900, y: 500, radius: 70}, 1, {insets: {top: 149, bottom: 151}});
  assert.ok(turned.zoom * 2 * 70 >= 80, `${(turned.zoom * 140).toFixed(0)} px of shell`);
});

test('beside the edge of the field the close-up still shows field on the whole screen', () => {
  // Numbers of the island field on a phone held wide (found by the live browser check: 31 px of nothing on the right).
  const viewport = {width: 844, height: 390}, insets = {left: 0, right: 0, top: 137, bottom: 30}, art = {x: 0, y: 0, width: 1664, height: 1088}, canvas = {x: -896, y: -576, width: 3456, height: 2240};
  let bare = 0, seen = 0;
  for (const target of [{x: 1640, y: 540}, {x: 20, y: 540}, {x: 800, y: 1080}, {x: 800, y: 10}, {x: 1655, y: 1085}]) for (const radius of [60, 160, 420]) for (let k = 0; k <= 1.0001; k += 0.05) {
    const zoom = 0.26, view = clampBattleCameraToMap({viewport, art, canvas, insets, transform: {zoom, x: 422 - target.x * zoom, y: 230 - target.y * zoom}});
    const covers = v => v.x + canvas.x * v.zoom <= 0.01 && v.y + canvas.y * v.zoom <= 0.01 && v.x + (canvas.x + canvas.width) * v.zoom >= 843.99 && v.y + (canvas.y + canvas.height) * v.zoom >= 389.99;
    seen++; if (!covers(burstShowCloseUp(view, viewport, {...target, radius}, k, {insets}))) bare++;
    const kept = burstShowCloseUp(view, viewport, {...target, radius}, k, {insets, cover: {art, canvas}});
    assert.ok(covers(kept), JSON.stringify({target, radius, k, kept}));
    const x = kept.x + target.x * kept.zoom, y = kept.y + target.y * kept.zoom; assert.ok(x > 0 && x < 844 && y > 0 && y < 390, 'and the body is on it');
  }
  assert.ok(bare > 0, `${bare} of ${seen} shots needed it`);
});

test('the new form shows itself only after the plates have opened', () => {
  const m = burstShowMarks(ONE);
  assert.equal(burstShowPose(m.reveal, ONE).pose, 'idle');
  assert.equal(burstShowPose(m.scattered, ONE).pose, 'win');
  for (let f = 0; f <= m.total; f++) { const {phase} = burstShowPose(f, ONE); assert.ok(phase >= 0 && phase <= 1); }
});

test('no timer, clock or random number drives the show', () => {
  for (const file of ['contracts/burstEvolutionTimeline.js', 'presentation/vs5/burstEvolutionShow.js']) {
    const code = fs.readFileSync(new URL(`../src/championship/${file}`, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(code, /Math\.random|Date\.now|performance\.now|setTimeout|setInterval|requestAnimationFrame|Ticker/);
  }
});
