import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTEXT_LOSS_ASK_AGAIN_MS, CONTEXT_LOSS_MIN_UPTIME_MS, CONTEXT_RESTORE_GRACE_MS, createContextLossReload } from '../src/championship/app/contextLossReload.js';

const settle = () => new Promise(resolve => setImmediate(resolve));
function fixture({ save = () => true, answer = () => new Promise(() => {}) } = {}) {
  const f = { lost: true, uptime: CONTEXT_LOSS_MIN_UPTIME_MS, calls: [], timers: [], listeners: new Set(), signals: [], save, answer };
  f.doc = { visibilityState: 'visible', addEventListener(_type, fn) { f.listeners.add(fn); }, removeEventListener(_type, fn) { f.listeners.delete(fn); } };
  f.guard = createContextLossReload({
    isLost: () => f.lost, reload: () => f.calls.push('reload'), doc: f.doc, uptime: () => f.uptime,
    save: () => { f.calls.push('save'); return f.save(); },
    ask: signal => { f.calls.push('ask'); f.signals.push(signal); return f.answer(); },
    setTimer: (fn, ms) => { const timer = { fn, ms }; f.timers.push(timer); return timer; },
    clearTimer: timer => { f.timers = f.timers.filter(entry => entry !== timer); }
  });
  f.fire = async () => { assert.equal(f.timers.length, 1, 'one timer at a time'); f.timers.shift().fn(); await settle(); };
  return f;
}

test('a lost context that never comes back saves and reloads once, unasked', async () => {
  const f = fixture();
  f.guard.arm();
  assert.equal(f.timers[0].ms, CONTEXT_RESTORE_GRACE_MS);
  await f.fire();
  assert.deepEqual(f.calls, ['save', 'reload']);
  assert.equal(f.timers.length, 0);
});

test('nothing is reloaded without a yes when the progress could not be saved', async () => {
  const f = fixture({ save: () => false });
  f.guard.arm();
  await f.fire();
  assert.deepEqual(f.calls, ['save', 'ask'], 'the player is asked instead');
  assert.equal(f.timers.length, 0, 'and no second question waits behind the first');
});

test('yes reloads; not now asks again later, and saves unasked once the trip is over', async () => {
  const yes = fixture({ save: () => false, answer: async () => true });
  yes.guard.arm(); await yes.fire();
  assert.deepEqual(yes.calls, ['save', 'ask', 'reload']);

  const later = fixture({ save: () => false, answer: async () => false });
  later.guard.arm(); await later.fire();
  assert.deepEqual(later.calls, ['save', 'ask']);
  assert.equal(later.timers[0].ms, CONTEXT_LOSS_ASK_AGAIN_MS);
  later.save = () => true; // the player left the hunt by the screen buttons
  await later.fire();
  assert.deepEqual(later.calls, ['save', 'ask', 'save', 'reload']);
});

test('a question that could not be shown is tried again soon, never taken as a yes', async () => {
  for (const answer of [async () => null, async () => { throw new Error('no dialog'); }]) {
    const f = fixture({ save: () => false, answer });
    f.guard.arm(); await f.fire();
    assert.deepEqual(f.calls, ['save', 'ask']);
    assert.equal(f.timers[0].ms, CONTEXT_RESTORE_GRACE_MS);
  }
});

test('a restored context takes the timer and the open question away', async () => {
  const early = fixture();
  early.guard.arm(); early.guard.disarm();
  assert.equal(early.timers.length, 0);

  let choose;
  const asking = fixture({ save: () => false, answer: () => new Promise(resolve => { choose = resolve; }) });
  asking.guard.arm(); await asking.fire();
  asking.lost = false; asking.guard.disarm();
  assert.equal(asking.signals[0].aborted, true, 'the dialog closes');
  choose(true); await settle();
  assert.deepEqual(asking.calls, ['save', 'ask'], 'a late answer reloads nothing');
  assert.equal(asking.timers.length, 0);

  const back = fixture();
  back.guard.arm(); back.lost = false; await back.fire();
  assert.deepEqual(back.calls, []);
});

test('a hidden page waits for the player, then gives the browser its grace again', async () => {
  const f = fixture();
  f.doc.visibilityState = 'hidden';
  f.guard.arm(); await f.fire();
  assert.deepEqual(f.calls, []);
  f.doc.visibilityState = 'visible';
  for (const listener of [...f.listeners]) listener({ type: 'visibilitychange' });
  assert.equal(f.timers[0].ms, CONTEXT_RESTORE_GRACE_MS, 'the event itself is never read as a delay');
  await f.fire();
  assert.deepEqual(f.calls, ['save', 'reload']);
});

test('a page that has just been reloaded never reloads itself again', async () => {
  const f = fixture();
  f.uptime = CONTEXT_LOSS_MIN_UPTIME_MS - 1;
  f.guard.arm(); await f.fire();
  assert.deepEqual(f.calls, []);
});
