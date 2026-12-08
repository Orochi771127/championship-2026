#!/usr/bin/env node
// Scene-loop memory soak (prelaunch audit PL-013, batch 2, 2026-12-08).
//
// One cycle = ranch → free battle (a real match, left after it has played a while) → ranch → hunt (gate → loadout →
// the 3D field → out through the gate) → ranch → shop → ranch → Journey (its three tabs) → ranch. After every cycle
// the page idles at the ranch, two forced GCs run, and the script records:
//   - CDP Performance.getMetrics: JSHeapUsedSize, Nodes (DOM nodes alive, detached ones included), JSEventListeners,
//     Documents, Frames, LayoutObjects;
//   - page-side observers: window/document/body listeners, intervals, pending timeouts, rAF callbacks per frame, live
//     WebGL objects and contexts, blob URLs.
// A value that keeps rising cycle after cycle at the same idle ranch is a leak candidate. Chromium on this machine
// (SwiftShader when headless) is not an iPhone: read the trend, not the absolute numbers.
//
// node scripts/qa/run-scene-loop-soak.cjs --origin http://127.0.0.1:8845 --cycles 25 --out <dir> [--width 375 --height 812]
// Never point it at the Owner's own save server (port 8732): it overwrites the origin's save with the QA save.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const opening = require('../../tests/championship-browser-opening.cjs');

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1]; };
const ORIGIN = String(arg('origin', '')).replace(/\/$/, '');
const CYCLES = Number(arg('cycles', '25'));
const OUT = path.resolve(arg('out', '.tmp/scene-loop-soak'));
const WIDTH = Number(arg('width', '375')), HEIGHT = Number(arg('height', '812'));
const BATTLE_MS = Number(arg('battle-ms', '8000'));
const PER_LEG = process.argv.includes('--per-leg'); // also measure (with GC) after every leg, to find the leg that grows
const LEGS = arg('legs', null)?.split(',') ?? null;
const SNAPSHOT = arg('snapshot', null); // write a heap snapshot here after the last cycle (for retainer analysis)
const SAVE_KEY = 'championshipModernSave:v1';
if (!/^https?:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(ORIGIN)) { console.error('--origin must be a loopback origin such as http://127.0.0.1:8845'); process.exit(2); }
if (/:8732$/.test(ORIGIN)) { console.error('Port 8732 holds the Owner\'s own save; use an isolated QA port.'); process.exit(2); }

function observers() {
  const d = globalThis.__soak = { gl: { texture: 0, buffer: 0, framebuffer: 0, renderbuffer: 0 }, contexts: [], perContext: new WeakMap(), listeners: new Map(), intervals: new Set(),
    timeouts: new Set(), blobs: new Set(), raf: 0, frames: 0 };
  // Objects of a lost or dropped context die with it: per context, so only attached canvases say whether GPU objects grow.
  const per = (c) => { let m = d.perContext.get(c); if (!m) d.perContext.set(c, m = { texture: 0, buffer: 0, framebuffer: 0, renderbuffer: 0 }); return m; };
  for (const proto of [globalThis.WebGLRenderingContext?.prototype, globalThis.WebGL2RenderingContext?.prototype].filter(Boolean)) {
    for (const kind of ['Texture', 'Buffer', 'Framebuffer', 'Renderbuffer']) {
      const create = proto[`create${kind}`], remove = proto[`delete${kind}`], key = kind.toLowerCase();
      proto[`create${kind}`] = function (...a) { const v = create.apply(this, a); if (v) { d.gl[key]++; per(this)[key]++; } return v; };
      proto[`delete${kind}`] = function (o, ...a) { if (o) { d.gl[key]--; per(this)[key]--; } return remove.call(this, o, ...a); };
    }
  }
  const getContext = HTMLCanvasElement.prototype.getContext, seen = new WeakSet();
  HTMLCanvasElement.prototype.getContext = function (type, ...a) {
    const c = getContext.call(this, type, ...a);
    if (c && /webgl/.test(type) && !seen.has(c)) { seen.add(c); d.contexts.push(new WeakRef(this)); this.__soakContext = c; }
    return c;
  };
  const watched = (t) => t === globalThis || t === document || t === document.documentElement || t === document.body || t === globalThis.visualViewport;
  const name = (t) => t === globalThis ? 'window' : t === document ? 'document' : t === globalThis.visualViewport ? 'visualViewport' : 'element';
  const live = new WeakMap(), add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  const bump = (key, n) => d.listeners.set(key, (d.listeners.get(key) ?? 0) + n);
  EventTarget.prototype.addEventListener = function (type, fn, opt) {
    if (fn && watched(this) && !(typeof opt === 'object' && opt?.once)) {
      const capture = typeof opt === 'boolean' ? opt : !!opt?.capture, key = `${name(this)}:${type}`, id = `${key}:${capture}`;
      let set = live.get(fn); if (!set) live.set(fn, set = new Set());
      if (!set.has(id)) { set.add(id); bump(key, 1); opt?.signal?.addEventListener?.('abort', () => { if (set.delete(id)) bump(key, -1); }, { once: true }); }
    }
    return add.call(this, type, fn, opt);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, opt) {
    if (fn && watched(this)) { const capture = typeof opt === 'boolean' ? opt : !!opt?.capture, key = `${name(this)}:${type}`, set = live.get(fn); if (set?.delete(`${key}:${capture}`)) bump(key, -1); }
    return rem.call(this, type, fn, opt);
  };
  const si = globalThis.setInterval, ci = globalThis.clearInterval, st = globalThis.setTimeout, ct = globalThis.clearTimeout;
  globalThis.setInterval = function (...a) { const id = si.apply(this, a); d.intervals.add(id); return id; };
  globalThis.clearInterval = function (id) { d.intervals.delete(id); return ci.call(this, id); };
  globalThis.setTimeout = function (fn, ...a) { let id; const wrapped = typeof fn === 'function' ? function (...x) { d.timeouts.delete(id); return fn.apply(this, x); } : fn; id = st.call(this, wrapped, ...a); d.timeouts.add(id); return id; };
  globalThis.clearTimeout = function (id) { d.timeouts.delete(id); return ct.call(this, id); };
  const raf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = function (fn) { d.raf++; return raf.call(this, fn); };
  const frame = () => { d.frames++; raf.call(globalThis, frame); }; raf.call(globalThis, frame);
  const cu = URL.createObjectURL, ru = URL.revokeObjectURL;
  URL.createObjectURL = function (o) { const u = cu.call(this, o); d.blobs.add(u); return u; };
  URL.revokeObjectURL = function (u) { d.blobs.delete(u); return ru.call(this, u); };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true, args: ['--enable-precise-memory-info'] });
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-TW' });
  await context.addInitScript(observers);
  const page = await context.newPage(); page.setDefaultTimeout(60000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
  const events = []; let at = 'boot';
  const note = (kind, detail) => events.push({ t: Date.now(), at, kind, ...detail });
  page.on('pageerror', (e) => note('pageerror', { message: e.message.slice(0, 300) }));
  page.on('console', (m) => { if (m.type() === 'error') note('console-error', { text: m.text().slice(0, 300) }); });
  page.on('response', (r) => { if (r.status() >= 400) note('http', { url: r.url().slice(0, 200), status: r.status() }); });

  // The harness must not hold page objects: an ElementHandle (waitForSelector) or a JSHandle (waitForFunction) kept alive
  // pins whatever it points at as a "DevTools console" global handle and reads as a leak. Every handle is released here.
  const waitFn = async (fn, value, options) => { const handle = await page.waitForFunction(fn, value, options); await handle.dispose(); };
  const screen = () => page.evaluate(() => document.getElementById('cm-root')?.dataset.activeScreen ?? null);
  const waitScreen = (name, timeout = 60000) => waitFn((n) => document.getElementById('cm-root')?.dataset.activeScreen === n, name, { timeout });
  const ranchReady = () => waitFn(() => {
    const h = document.querySelector('.int-rh2-field-host'); const r = JSON.parse(h?.dataset.residentAssets || '[]');
    return document.getElementById('cm-root')?.dataset.activeScreen === 'RAISING_HOME' && h?.dataset.loadState === 'ready' && r.length && r.every((x) => x.state === 'ready');
  }, null, { timeout: 120000 });
  const dialogOpen = () => page.evaluate(() => [...document.querySelectorAll('[role=dialog],dialog[open],.cm-dialog')].some((e) => e.getClientRects().length && !e.closest('[hidden]')));
  // The quick dock folds behind the Go key (Owner 2026-11-16): unfold it as a player would, until the key shows.
  // A folded entry still has a layout box, so the toolbar's own data-quick-open says whether it is out.
  async function quick(id) {
    const entry = page.locator(`.cm-toolbar__quick-entry[data-quick-id="${id}"]`);
    const open = () => page.evaluate(() => document.querySelector('.cm-toolbar')?.dataset.quickOpen === 'true');
    const fold = page.locator('.cm-toolbar__quick-toggle').filter({ visible: true }).first();
    if (!(await open()) && await fold.count()) { await fold.click(); await page.waitForTimeout(450); }
    try { await entry.click({ timeout: 10000 }); }
    catch (error) {
      const blocker = await page.evaluate((sel) => { const e = document.querySelector(sel); const r = e?.getBoundingClientRect(); if (!r) return 'missing';
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return `${hit?.tagName}.${[...(hit?.classList ?? [])].join('.')} open=${document.querySelector('.cm-toolbar')?.dataset.quickOpen}`; },
      `.cm-toolbar__quick-entry[data-quick-id="${id}"]`);
      throw new Error(`quick ${id} blocked by ${blocker}`);
    }
  }
  async function leaveToRanch() {
    for (let attempt = 0; attempt < 10; attempt++) {
      if (await screen() === 'RAISING_HOME' && !await dialogOpen()) return true;
      if (await dialogOpen()) {
        await page.keyboard.press('Escape'); await page.waitForTimeout(600);
        if (await dialogOpen()) await page.evaluate(() => {
          const open = [...document.querySelectorAll('dialog[open],[role=dialog]')].filter((e) => e.getClientRects().length && !e.closest('[hidden]'));
          const b = open.at(-1) && [...open.at(-1).querySelectorAll('button')].filter((x) => x.getClientRects().length).find((x) => /^(關閉|知道了|返回|取消|完成|×)$/.test(x.textContent.trim()));
          b?.click();
        });
      } else {
        const back = page.locator('.cm-journey__back, .cm-vs5-exit, .cm-vs2-footer .cm-vs2-action, [data-action="back"], [data-action="exit"]').filter({ visible: true });
        if (await back.count()) await back.first().click({ timeout: 3000 }).catch(() => {});
        else {
          const text = page.locator('button:visible').filter({ hasText: /^(返回|返回牧場|返回對戰選單|離開)$/ });
          if (await text.count()) await text.first().click({ timeout: 3000 }).catch(() => {}); else await page.keyboard.press('Escape');
        }
      }
      await page.waitForTimeout(900);
    }
    return await screen() === 'RAISING_HOME' && !await dialogOpen();
  }
  async function battleMenu() {
    await quick('battle'); await waitScreen('BATTLE_SELECT');
    await page.locator('.cm-vs5-cube__canvas').first().waitFor({ state: 'visible', timeout: 15000 });
  }
  async function battleFace(mode) {
    const pillarOf = { FREE_BATTLE: 'HUB_JOURNEY', JOURNEY: 'HUB_JOURNEY' };
    const faceId = () => page.locator('.cm-vs5-prism__caption').getAttribute('data-face-id');
    for (let turn = 0; turn < 8 && ![mode, pillarOf[mode]].includes(await faceId()); turn++) { await page.locator('.cm-vs5-prism__turn--next').click(); await page.waitForTimeout(450); }
    const onPillar = await faceId() === pillarOf[mode];
    await page.locator('.cm-vs5-cube__canvas').first().click();
    if (onPillar) await page.locator(`.cm-vs5-hub__option[data-option="${mode}"]`).click();
  }
  const legs = {
    async battle() {
      await battleMenu(); await battleFace('FREE_BATTLE');
      await page.locator('.cm-vs5-match__enter').first().click();
      await page.locator('.cm-vs5-action--primary').first().waitFor({ state: 'visible', timeout: 15000 });
      await page.locator('.cm-vs5-action:not(.cm-vs5-action--primary)').filter({ hasText: 'HP' }).first().click();
      await page.locator('.cm-vs5-action--primary').first().click();
      await waitScreen('BATTLE_FIELD', 60000);
      await page.waitForTimeout(BATTLE_MS);
      const opened = await screen();
      if (opened === 'BATTLE_FIELD') {
        await page.locator('.cm-vs5-exit').filter({ visible: true }).first().click();
        const leave = page.locator('dialog[open] button, [role=dialog] button').filter({ hasText: '離開對戰' });
        if (await leave.first().waitFor({ state: 'visible', timeout: 5000 }).then(() => true, () => false)) await leave.first().click();
      }
      return { opened, returned: await leaveToRanch() };
    },
    async hunt() {
      // As the viewport health check walks it: the 3D gate map, an enterable gate, the loadout, the field.
      await quick('hunt'); await waitScreen('GATE_SELECT');
      await page.locator('.cm-vs2-shell').first().waitFor({ state: 'attached', timeout: 20000 });
      await waitFn(() => Boolean(document.getElementById('cm-root')?.dataset.gatePresentation), null, { timeout: 30000 });
      await page.waitForTimeout(1200);
      await opening.selectEnterableGate(page).catch(() => opening.selectEnterableGate(page, { selector: '.cm-vs2-gate' }));
      await page.locator(opening.GATE_CONFIRM).click(); await waitScreen('HUNT_LOADOUT', 20000);
      await page.locator('.cm-vs2-footer .cm-vs2-action--primary').click(); await waitScreen('HUNT_FIELD', 60000);
      await page.locator('.cm-hunt-tools .cm-vs2-action').first().waitFor({ state: 'visible', timeout: 120000 });
      await page.waitForTimeout(4000);
      const left = await opening.leaveHuntField(page);
      await page.waitForTimeout(1500);
      return { opened: 'HUNT_FIELD', left, returned: await leaveToRanch() };
    },
    async shop() {
      await quick('shop');
      await waitFn(() => document.getElementById('cm-root')?.dataset.activeScreen !== 'RAISING_HOME', null, { timeout: 15000 });
      await page.waitForTimeout(2500);
      return { opened: await screen(), returned: await leaveToRanch() };
    },
    async journey() {
      await battleMenu(); await battleFace('JOURNEY');
      await page.locator('.cm-journey').waitFor({ state: 'visible', timeout: 20000 });
      for (const tab of ['TOWER', 'FEED', 'ZONES']) { await page.locator(`.cm-journey__tab[data-tab="${tab}"]`).click(); await page.waitForTimeout(700); }
      // The Journey lies over the battle menu: its own back key first, then the menu's exit.
      await page.locator('.cm-journey__back').click();
      await page.locator('.cm-journey').waitFor({ state: 'detached', timeout: 15000 });
      return { opened: 'JOURNEY', returned: await leaveToRanch() };
    }
  };
  async function metrics() {
    await page.waitForTimeout(2000);
    await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
    await page.waitForTimeout(500);
    const { metrics: list } = await cdp.send('Performance.getMetrics');
    const m = Object.fromEntries(list.map((x) => [x.name, x.value]));
    const page_ = await page.evaluate(async () => {
      const d = globalThis.__soak, r0 = d.raf, f0 = d.frames; await new Promise((r) => setTimeout(r, 1000));
      return { listenersWatched: [...d.listeners.values()].reduce((a, b) => a + b, 0), listenersByTarget: Object.fromEntries([...d.listeners].filter(([, n]) => n)),
        intervals: d.intervals.size, timeouts: d.timeouts.size, blobs: d.blobs.size, gl: { ...d.gl },
        contextsAttached: d.contexts.map((r) => r.deref()).filter((c) => c?.isConnected).length, contextsAlive: d.contexts.map((r) => r.deref()).filter(Boolean).length,
        attachedGl: d.contexts.map((r) => r.deref()).filter((c) => c?.isConnected).map((c) => ({ canvas: `${c.className || c.id || 'canvas'} ${c.width}x${c.height}`, ...(d.perContext.get(c.__soakContext) ?? {}) })),
        rafPerFrame: Math.round((d.raf - r0) / Math.max(1, d.frames - f0) * 100) / 100, domInDocument: document.getElementsByTagName('*').length };
    });
    return { heapMB: Math.round(m.JSHeapUsedSize / 1048576 * 100) / 100, heapTotalMB: Math.round(m.JSHeapTotalSize / 1048576 * 100) / 100, nodes: m.Nodes,
      listeners: m.JSEventListeners, documents: m.Documents, frames: m.Frames, layoutObjects: m.LayoutObjects, ...page_ };
  }

  const results = { schemaVersion: 1, origin: ORIGIN, viewport: `${WIDTH}x${HEIGHT}`, cycles: CYCLES, battleMs: BATTLE_MS, startedAt: new Date().toISOString(),
    measurement: 'Loopback source server, headless Chromium; after two forced GCs at the idle ranch. Trend only; not an iPhone measurement.',
    baseline: null, cycleMetrics: [], legs: [], events };
  try {
    await page.goto(`${ORIGIN}/qa/championship-full-qa-save.json`);
    await page.evaluate(async (key) => { const v = (await (await fetch('/qa/championship-full-qa-save.json', { cache: 'no-store' })).text()).trim(); localStorage.clear(); sessionStorage.clear(); localStorage.setItem(key, v); }, SAVE_KEY);
    await page.goto(`${ORIGIN}/championship.html?friends=0`, { waitUntil: 'networkidle' });
    await opening.login(page);
    await page.locator('#cm-continue').click();
    at = 'ranch'; await ranchReady();
    results.baseline = await metrics(); console.log(JSON.stringify({ baseline: results.baseline }));
    for (let cycle = 1; cycle <= CYCLES; cycle++) {
      for (const [leg, run] of Object.entries(legs).filter(([name]) => !LEGS || LEGS.includes(name))) {
        at = leg; const t0 = Date.now(), before = events.length; let outcome = { opened: null, returned: false }, error = null;
        try { outcome = await run(); } catch (e) { error = String(e.message).split('\n')[0].slice(0, 200); }
        const row = { cycle, leg, ...outcome, ms: Date.now() - t0, error, events: events.slice(before).map((e) => e.kind) };
        results.legs.push(row); console.log(JSON.stringify(row));
        if (!row.returned) {
          await page.screenshot({ path: path.join(OUT, `stuck-c${cycle}-${leg}.png`) }).catch(() => {});
          note('recover', { leg }); throw new Error(`STUCK at cycle ${cycle} ${leg}: ${error ?? 'not back at the ranch'}`);
        }
        at = 'ranch'; await ranchReady();
        if (PER_LEG) { const m = await metrics(); row.after = m; console.log(JSON.stringify({ cycle, leg, heapMB: m.heapMB, nodes: m.nodes, listeners: m.listeners, gl: m.attachedGl })); }
      }
      const m = await metrics(); results.cycleMetrics.push({ cycle, ...m }); console.log(JSON.stringify({ cycle, heapMB: m.heapMB, nodes: m.nodes, listeners: m.listeners, watched: m.listenersWatched, intervals: m.intervals, timeouts: m.timeouts, gl: m.gl }));
      fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(results, null, 1));
    }
    if (SNAPSHOT) {
      const file = fs.createWriteStream(SNAPSHOT); const onChunk = ({ chunk }) => file.write(chunk);
      cdp.on('HeapProfiler.addHeapSnapshotChunk', onChunk);
      await cdp.send('HeapProfiler.collectGarbage');
      await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
      cdp.off('HeapProfiler.addHeapSnapshotChunk', onChunk); await new Promise((r) => file.end(r));
      results.snapshot = SNAPSHOT;
    }
    results.status = events.some((e) => e.kind === 'pageerror') ? 'PAGE_ERRORS' : 'COMPLETE';
  } catch (error) {
    results.status = 'FAILED'; results.failure = String(error?.stack ?? error).slice(0, 2000);
    await page.screenshot({ path: path.join(OUT, 'failure.png') }).catch(() => {}); process.exitCode = 1;
  } finally {
    results.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(results, null, 1));
    await context.close().catch(() => {}); await browser.close();
    console.log(`summary: ${path.join(OUT, 'summary.json')} status=${results.status}`);
  }
})();
