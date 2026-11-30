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
