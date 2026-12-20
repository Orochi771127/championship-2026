// PL-018 (prelaunch batch 2, 2026-12-08): presentation timers leave with their screen.
// - the Data Arena move preview rides animation frames (no 33 ms interval) and cancels its one frame on leave;
// - a story chapter's pause is cancelled outright by Leave (no timer outlives the chapter);
// - the story field's 2.5 s image fallback is cleared once the plate answers.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createStoryVnDirector } from '../src/championship/presentation/story/storyVnDirector.js';

const source = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

test('the Data Arena move preview has no interval timer and cancels its frame on leave', () => {
  const screen = source('src/championship/app/dataArenaScreen.js');
  assert.doesNotMatch(screen, /setInterval\(/);
  assert.match(screen, /const loop = \(\) => \{ frame = view\.requestAnimationFrame\(loop\); draw\(\); \};/);
  assert.match(screen, /previewStop = \(\) => view\.cancelAnimationFrame\(frame\);/);
  // The stage ticker path stays first, and leaving the lobby (abort) stops whichever runs.
  assert.match(screen, /stage\.app\.ticker\.add\(draw\);\s*previewStop = \(\) => stage\.app\.ticker\.remove\(draw\);/);
  assert.match(screen, /signal\.addEventListener\("abort", stopMovePreview, \{ once: true \}\)/);
});

test('the story field clears its image fallback once the plate answers', () => {
  const field = source('src/championship/presentation/story/storyVnField.js');
  assert.match(field, /const finish = \(\) => \{ if \(!done\) \{ done = true; clearTimeout\(timer\); resolve\(\); \} \};\s*timer = setTimeout\(finish, 2500\);/);
});

// A minimal stage/theater pair: every call resolves at once, so the chapter only waits on its own pauses.
function fakes(onFx) {
  const stage = {
    setPlate: async () => {}, enter: async () => {}, exit: async () => {}, move: async () => {}, act: async () => {}, clearActors: () => {}, has: () => true, keys: () => [],
    bubble: () => {}, setTag: async () => {}, speaking: () => {}, setBust: () => {}, bustMood: () => {}, bustKey: () => null, dropBustOf: () => {},
    fx: (kind) => onFx(kind), tapTarget: () => ({ done: Promise.resolve(true) }), dispose: () => {}
  };
  const theater = {
    stageHost: {}, open: () => {}, close: () => {}, dispose: () => {}, setFastForward: () => {}, setHidden: () => {}, titleCard: async () => {}, location: () => {},
    hideBox: () => {}, prompt: () => {}, objectives: () => {}, warning: async () => {}, toast: async () => {}, say: async () => {}, choose: async () => 0,
    card: async () => {}, form: async () => {}, board: async () => null, battleBanner: async () => {}, clearCard: async () => {}, log: () => []
  };
  return { createStage: () => stage, createTheater: () => theater };
}

// Track the timers armed while a chapter plays (the old resonance beat still supports a 900 ms pause).
async function playTracked(leave) {
  const realSet = globalThis.setTimeout, realClear = globalThis.clearTimeout;
  const pending = new Map();
  globalThis.setTimeout = (fn, ms, ...rest) => { const id = realSet(() => { pending.delete(id); fn(...rest); }, ms); pending.set(id, ms); return id; };
  globalThis.clearTimeout = (id) => { pending.delete(id); realClear(id); };
  try {
    let director = null;
    director = createStoryVnDirector({ doc: {}, host: {}, ...fakes((kind) => { if (kind === 'resonance') leave(() => director.stop()); }),
      runBattle: async () => ({ ok: true, won: true }), claim: async () => ({ granted: 1 }) });
    const result = await director.playScene([{ type: 'fx', kind: 'resonance' }], { partner: '小紅', partnerSpecies: 21 });
    return { result, left: [...pending.values()].filter((ms) => ms === 900).length };
  } finally {
    for (const id of pending.keys()) realClear(id);
    globalThis.setTimeout = realSet; globalThis.clearTimeout = realClear;
  }
}

test('Leave during a story pause cancels the pause timer', async () => {
  const { result, left } = await playTracked((stop) => queueMicrotask(stop));
  assert.equal(result.outcome, 'aborted');
  assert.equal(left, 0, 'no 900 ms pause is still armed after the chapter ended');
});

test('a chapter already left arms no pause at all', async () => {
  const { result, left } = await playTracked((stop) => stop());
  assert.equal(result.outcome, 'aborted');
  assert.equal(left, 0);
});
