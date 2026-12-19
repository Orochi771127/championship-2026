// Tier-2 burst halo descent (BURST_TIER2_HALO_20261130): the 覺醒體 -> 究極體 chain between the two flashes.
import test from 'node:test';
import assert from 'node:assert/strict';
import {BATTLE_BURST_WRAP_FRAMES, BATTLE_BURST_CHAIN_FRAMES} from '../src/championship/battle/battleBurst.js';
import {createBattleBurstShell, BATTLE_BURST_SHELL_CHAIN_FRAMES} from '../src/championship/presentation/vs5/battleBurstShell.js';

// A drawing stub that counts calls: the shell only needs Graphics with chainable path/fill/stroke methods.
function fakePixi() {
  const calls = {count: 0};
  class Graphics {
    constructor() { this.destroyed = false; this.visible = true; this.zIndex = 0; }
    clear() { return this; } destroy() { this.destroyed = true; }
  }
  for (const name of ['poly', 'circle', 'ellipse', 'rect', 'arc', 'moveTo', 'lineTo', 'fill', 'stroke'])
    Graphics.prototype[name] = function () { calls.count++; return this; };
  return {PIXI: {Graphics}, calls, layer: {addChild() {}}};
}

test('the chain runs as long as the battle holds it', () => {
  assert.equal(BATTLE_BURST_CHAIN_FRAMES, BATTLE_BURST_SHELL_CHAIN_FRAMES, 'battle.chainFrames matches the shell');
  assert.equal(BATTLE_BURST_SHELL_CHAIN_FRAMES, 78);
});

test('five rings land one after another, then the pillar rises, then the form bursts out', () => {
  for (const reducedMotion of [false, true]) {
    const {PIXI, layer, calls} = fakePixi();
    const shell = createBattleBurstShell({PIXI, layer, reducedMotion});
    const wrapFrames = BATTLE_BURST_WRAP_FRAMES + BATTLE_BURST_CHAIN_FRAMES, cues = [];
    for (let f = 0; f <= wrapFrames + 2; f++) {
      const burst = f < wrapFrames ? {phase: 'WRAP', tier: 2, wrapFrame: f, wrapFrames} : {phase: 'BURST', tier: 2, phaseFrame: f - wrapFrames};
      const cue = shell.update(0, {x: 100, y: 100, width: 60, height: 80, zIndex: 1, burst});
      if (cue) cues.push(cue);
    }
    assert.deepEqual(cues, ['RING:0', 'RING:1', 'RING:2', 'RING:3', 'RING:4', 'PILLAR', 'BURST'], `reducedMotion ${reducedMotion}`);
    assert.ok(calls.count > 0);
    shell.dispose();
  }
});

test('a shorter chain (the arena clock) is stretched, not cut', () => {
  const {PIXI, layer} = fakePixi();
  const shell = createBattleBurstShell({PIXI, layer}), wrapFrames = BATTLE_BURST_WRAP_FRAMES + 39, cues = [];
  for (let f = 0; f < wrapFrames; f += 0.5) {
    const cue = shell.update(0, {x: 0, y: 0, width: 40, height: 40, zIndex: 0, burst: {phase: 'WRAP', tier: 2, wrapFrame: f, wrapFrames}});
    if (cue) cues.push(cue);
  }
  assert.deepEqual(cues, ['RING:0', 'RING:1', 'RING:2', 'RING:3', 'RING:4', 'PILLAR']);
});

test('reduced motion draws the landed rings without sparks frozen round them', () => {
  const sparks = [];
  class Graphics {
    constructor() { this.zIndex = 0; this.visible = true; this.line = 0; }
    clear() { return this; } destroy() {}
    moveTo() { this.line = 0; return this; }
    lineTo() { this.line++; return this; }
    // A spark is the only single straight line stroked in plain white.
    stroke(style) { if (this.line === 1 && style.color === 0xffffff) sparks.push(style.alpha); this.line = 0; return this; }
  }
  for (const name of ['poly', 'circle', 'ellipse', 'rect', 'arc', 'fill']) Graphics.prototype[name] = function () { this.line = 0; return this; };
  const wrapFrames = BATTLE_BURST_WRAP_FRAMES + BATTLE_BURST_CHAIN_FRAMES, seen = {};
  for (const reducedMotion of [false, true]) {
    const shell = createBattleBurstShell({PIXI: {Graphics}, layer: {addChild() {}}, reducedMotion});
    sparks.length = 0;
    for (let f = BATTLE_BURST_WRAP_FRAMES; f < wrapFrames; f++) shell.update(0, {x: 0, y: 0, width: 50, height: 80, zIndex: 1, burst: {phase: 'WRAP', tier: 2, wrapFrame: f, wrapFrames}});
    seen[reducedMotion] = sparks.length;
    shell.dispose();
  }
  assert.ok(seen.false > 0, 'the sparks fly when motion is on');
  assert.equal(seen.true, 0);
});

test('the rings wrap the fighter: their far half is drawn behind it', () => {
  const front = [], back = [];
  class Graphics {
    constructor() { this.ops = 0; this.zIndex = 0; this.visible = true; }
    clear() { this.ops = 0; return this; } destroy() {}
  }
  for (const name of ['poly', 'circle', 'ellipse', 'rect', 'arc', 'moveTo', 'lineTo', 'fill', 'stroke'])
    Graphics.prototype[name] = function () { this.ops++; return this; };
  const shell = createBattleBurstShell({PIXI: {Graphics}, layer: {addChild: g => front.push(g)}, backLayer: {addChild: g => back.push(g)}});
  const wrapFrames = BATTLE_BURST_WRAP_FRAMES + BATTLE_BURST_CHAIN_FRAMES;
  shell.update(0, {x: 0, y: 0, width: 50, height: 80, zIndex: 10.5, burst: {phase: 'WRAP', tier: 2, wrapFrame: 72 + 30, wrapFrames}});
  assert.equal(front.length, 1); assert.equal(back.length, 2, 'the far half of the rings and an additive glow behind');
  const far = back.find(g => g.label.startsWith('burst shell back')), glow = back.find(g => g.label.startsWith('burst shell glow'));
  assert.equal(far.zIndex, 9.5, 'one step behind the fighter by default');
  assert.equal(glow.blendMode, 'add');
  assert.ok(glow.zIndex < far.zIndex);
  assert.ok(far.ops > 0, 'the far half of the rings is drawn behind');
  assert.ok(front[0].ops > 0, 'the near half in front');
});
