import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CONTEXT_LOSS_ASK_AGAIN_MS, CONTEXT_LOSS_MIN_UPTIME_MS, CONTEXT_RESTORE_GRACE_MS, createContextLossReload } from '../src/championship/app/contextLossReload.js';

const settle = () => new Promise(resolve => setImmediate(resolve));
function fixture({ save = () => true, answer = () => new Promise(() => {}) } = {}) {
  const f = { lost: true, inUse: true, uptime: CONTEXT_LOSS_MIN_UPTIME_MS, calls: [], timers: [], listeners: new Set(), signals: [], told: [], save, answer };
  f.doc = { visibilityState: 'visible', addEventListener(_type, fn) { f.listeners.add(fn); }, removeEventListener(_type, fn) { f.listeners.delete(fn); } };
  f.guard = createContextLossReload({
    isLost: () => f.lost, inUse: () => f.inUse, reload: () => f.calls.push('reload'), doc: f.doc, uptime: () => f.uptime,
    save: () => { f.calls.push('save'); return f.save(); },
    ask: (signal, saved) => { f.calls.push('ask'); f.signals.push(signal); f.told.push(saved); return f.answer(); },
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
  assert.deepEqual(f.told, [false], 'and told that something would be lost');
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
  f.uptime += CONTEXT_RESTORE_GRACE_MS * 10;
  f.doc.visibilityState = 'visible';
  for (const listener of [...f.listeners]) listener({ type: 'visibilitychange' });
  assert.equal(f.timers[0].ms, CONTEXT_RESTORE_GRACE_MS, 'the event itself is never read as a delay');
  f.guard.look(); await settle();
  assert.deepEqual(f.calls, [], 'nor does a press cut that grace short');
  await f.fire();
  assert.deepEqual(f.calls, ['save', 'reload']);
});

test('a page that has just been reloaded never reloads itself again: it asks, and does not stay frozen without a word', async () => {
  const f = fixture({ answer: async () => false });
  f.uptime = CONTEXT_LOSS_MIN_UPTIME_MS - 1;
  f.guard.arm(); await f.fire();
  assert.deepEqual(f.calls, ['save', 'ask']);
  assert.deepEqual(f.told, [true], 'the save was written, so the question says so');
  assert.equal(f.timers[0].ms, CONTEXT_LOSS_ASK_AGAIN_MS);
});

test('a screen that does not draw on the stage is left alone, and looked at again', async () => {
  const f = fixture();
  f.inUse = false;
  f.guard.arm(); await f.fire(); await f.fire();
  assert.deepEqual(f.calls, [], 'a shop visit or an unconfirmed ranch layout is not interrupted');
  assert.equal(f.timers[0].ms, CONTEXT_RESTORE_GRACE_MS);
  f.inUse = true; // back on the ranch
  await f.fire();
  assert.deepEqual(f.calls, ['save', 'reload']);
});

test('a no to a reload that loses nothing stands: later only a yes reloads', async () => {
  const f = fixture({ answer: async () => false });
  f.uptime = 10_000;
  f.guard.arm(); await f.fire();
  f.uptime = CONTEXT_LOSS_MIN_UPTIME_MS * 2;
  await f.fire(); await f.fire();
  assert.deepEqual(f.calls, ['save', 'ask', 'save', 'ask', 'save', 'ask'], 'the page is old enough by now, and still asks');
  f.guard.arm(); await f.fire(); // the picture came back and was lost once more
  assert.deepEqual(f.calls.slice(-2), ['save', 'reload']);
});

test('pressing something that needs the lost picture answers at once, also from a screen that is left alone', async () => {
  const f = fixture({ save: () => false, answer: async () => false });
  f.inUse = false;
  f.guard.arm(); f.guard.look(); await settle();
  assert.deepEqual(f.calls, [], 'the browser still has its few seconds to bring the picture back');
  assert.equal(f.timers.length, 1);
  f.uptime += CONTEXT_RESTORE_GRACE_MS;
  f.guard.look(); await settle();
  assert.deepEqual(f.calls, ['save', 'ask']);
  assert.equal(f.timers.length, 1, 'the earlier timer is gone');
  await f.fire();
  assert.deepEqual(f.calls, ['save', 'ask'], 'and the screen is left alone again');

  const well = fixture();
  well.guard.arm(); well.lost = false; well.uptime += CONTEXT_RESTORE_GRACE_MS; well.guard.look(); await settle();
  assert.deepEqual(well.calls, []);
});

// The game's own answers, taken from main.js as they are and run on stand-ins.
const main = fs.readFileSync(new URL('../src/championship/app/main.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const cut = (from, to) => { const at = main.indexOf(from), end = main.indexOf(to, at); assert.ok(at >= 0 && end > at, from); return main.slice(at, end); };
function appAnswers(state = {}) {
  const env = { titleHidden: true, connected: true, screen: 'RAISING_HOME', mounted: null, phase: 'SAVED', vnRun: null, storyRun: null, dataArenaSession: null, worldMapSession: null,
    cloudRestorePending: false, room: null, lost: true, looks: 0, toasts: 0, saves: 0, ...state };
  const screens = Object.fromEntries([...main.matchAll(/CHAMPIONSHIP_SCREENS\.([A-Z_]+)/g)].map(([, name]) => [name, name]));
  const save = () => { env.saves++; return { phase: env.phase }; };
  const source = `${cut('const HIDE_SAVE_SCREENS = new Set([', '/**')}${cut('function safeSaveRoute() {', 'function autosaveOnHide')}${cut('function stageInUse() {', 'const contextLossReload =')}
    return { inUse: stageInUse, save: saveBeforeReload, refused: refusedByLostStage };`;
  const names = { CHAMPIONSHIP_SCREENS: screens, app: { getScreen: () => env.screen, save, hasRaisingPresentation: () => false }, mountedScreen: env.mounted ?? env.screen,
    raisingSource: { getFrame: () => ({ lifecycle: {} }), intents: { requestSave: save } }, titleScreen: { hidden: env.titleHidden }, pixiStage: env.noStage ? null : { contextLost: env.lost, app: { canvas: { isConnected: env.connected } } }, contextLossReload: { look() { env.looks++; } }, showGameToast() { env.toasts++; }, uiText: key => key, cloudService: env.room ? { state: { activeRoom: env.room } } : null,
    recordSessionScreenMounted() {}, vnRun: env.vnRun, storyRun: env.storyRun, dataArenaSession: env.dataArenaSession, worldMapSession: env.worldMapSession, cloudRestorePending: env.cloudRestorePending };
  const answers = new Function(...Object.keys(names), source)(...Object.values(names));
  if (state.enter) { const refused = answers.refused(); assert.equal(env.toasts, env.looks, 'a refused press always says why'); return { refused, looks: env.looks }; }
  return { inUse: answers.inUse(), keepsAll: answers.save(), saves: env.saves };
}

test('the game reloads unasked only where a save holds everything', () => {
  assert.deepEqual(appAnswers(), { inUse: true, keepsAll: true, saves: 1 }, 'the ranch');
  for (const screen of ['HUNT_FIELD', 'BATTLE_FIELD']) assert.equal(appAnswers({ screen }).keepsAll, false, screen);
  assert.equal(appAnswers({ phase: 'SAVE_FAILED' }).keepsAll, false, 'a failed write');
  assert.equal(appAnswers({ mounted: 'SHOP' }).keepsAll, false, 'a screen still being mounted');
  // These run over a screen that can be saved, so "saved" alone is not enough.
  for (const open of [{ dataArenaSession: {} }, { dataArenaSession: 'OPENING' }, { worldMapSession: {} }])
    assert.deepEqual(appAnswers({ screen: 'BATTLE_SELECT', ...open }), { inUse: true, keepsAll: false, saves: 1 }, 'a 3v3 match, a cup, a Journey stage or a world map trip');
  assert.equal(appAnswers({ storyRun: {} }).keepsAll, false, 'a chapter on the ranch stage');
  assert.equal(appAnswers({ screen: 'BATTLE_SELECT', connected: false, room: { roomCode: '1234' } }).keepsAll, false, 'a room waiting for a friend');
  assert.deepEqual(appAnswers({ cloudRestorePending: true }), { inUse: true, keepsAll: true, saves: 0 }, 'a cloud copy on its way is not overwritten');
});

test('the title, screens without the stage and a story in dialogue are not interrupted', () => {
  assert.equal(appAnswers({ titleHidden: false }).inUse, false, 'the title and the New Game opening');
  assert.equal(appAnswers({ screen: 'CAGE_EDIT', connected: false }).inUse, false, 'the cage editor');
  assert.equal(appAnswers({ vnRun: {} }).inUse, false, 'the dialogue covers the ranch');
  assert.equal(appAnswers({ vnRun: {}, screen: 'BATTLE_FIELD' }).inUse, true, 'a battle inside the story');
});

test('the battle menu is never a dead end: it reloads by itself, and no mode opens on a lost stage', () => {
  assert.deepEqual(appAnswers({ screen: 'BATTLE_SELECT', connected: false }), { inUse: true, keepsAll: true, saves: 1 }, 'back on the menu after a match');
  assert.deepEqual(appAnswers({ enter: true }), { refused: true, looks: 1 });
  assert.deepEqual(appAnswers({ enter: true, lost: false }), { refused: false, looks: 0 });
  assert.deepEqual(appAnswers({ enter: true, noStage: true }), { refused: false, looks: 0 }, 'the first mode of a page makes the stage');
  // The check stands before anything is opened or paid.
  const before = (from, spend) => { const body = cut(from, '\n}'); const at = body.indexOf('refusedByLostStage()'); assert.ok(at > 0 && at < body.indexOf(spend), from); };
  before('async function enterWorldMap() {', 'worldMapSession = "OPENING"');
  before('async function enterDataArena(', 'dataArenaSession = "OPENING"');
  before('async function startZoneStage(', 'app.startOverclock(');
  before('async function fightWaveRunWave(', 'app.prepareWaveBattle(');
  before('async function runStoryBattle(', 'app.openBattle(');
  // The world map's partner page and the arena's team page may already be open: the stake itself looks once more.
  assert.match(main, /start: \(\) => \{ if \(refusedByLostStage\(\)\) return \{ ok: false, reason: 'BATTLE_NOT_READY' \}; const started = app\.startOverclock\('WORLD'\);/);
  assert.match(main, /begin: \(power\) => \{ if \(refusedByLostStage\(\)\) return null; const result = app\.beginArenaSponsorContract/);
});

test('the question has the right words, and only its reload key is a yes', async () => {
  const asked = [];
  const ask = new Function('showChoiceDialog', 'uiText', 'pixiStage', 'stageInUse', 'saveBeforeReload', 'createContextLossReload',
    `${cut('const contextLossReload = createContextLossReload({', 'async function ensurePixiStage(')} return contextLossReload.ask;`)(
    async options => { asked.push(options); return options.actions.length === 2 ? next : null; }, key => key, null, null, null, deps => deps);
  let next = 'reload';
  const signal = new AbortController().signal;
  assert.equal(await ask(signal, false), true);
  next = 'wait'; assert.equal(await ask(signal, true), false);
  next = null; assert.equal(await ask(signal, true), null, 'another dialog was open');
  assert.match(asked[0].message, /^重新載入會失去/);
  assert.match(asked[1].message, /^進度已經存好/);
  for (const options of asked) { assert.equal(options.cancelId, 'wait'); assert.equal(options.signal, signal); }
});

test('the stage is watched from its first moment, with or without a ranch clock', () => {
  const on = {}, calls = [];
  const watch = clockDriver => new Function('recoveryDiagnostics', 'clockDriver', 'contextLossReload', 'root', `${cut('function watchStageContext(stage) {', '\n}')}\n} return watchStageContext;`)(
    { record: name => calls.push(name) }, clockDriver, { arm: () => calls.push('arm'), disarm: () => calls.push('disarm') }, { dataset: { fieldFallback: 'x' } });
  const stage = { onContextLost: fn => { on.lost = fn; }, onContextRestored: fn => { on.restored = fn; } };
  assert.equal(watch(undefined)(stage), stage);
  on.lost(); on.restored();
  assert.deepEqual(calls, ['CONTEXT_LOST', 'arm', 'disarm', 'CONTEXT_RESTORED']);
});

test('the keys belong to the question while it is open over a match, a trip or a story', () => {
  const read = file => fs.readFileSync(new URL(`../src/championship/${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.match(read('app/dataArenaScreen.js'), /window\.addEventListener\("keydown", \(event\) => \{\n    if \(isChoiceDialogOpen\(\)\) return;/);
  for (const file of ['storyVnTheater.js', 'portraitVnOverlay.js'])
    assert.match(read(`presentation/story/${file}`), /function onKey\(event\) \{\n    if \(root\.hidden[^\n]*\) return;\n    if \(event\.target\?\.closest\?\.\("dialog"\)\) return;/, file);
  assert.match(read('worldMap/worldMapSession.js'), /if \(busy \|\| !hud\.isConnected \|\| isChoiceDialogOpen\(\) \|\| asking\(\)\) return;/);
});
