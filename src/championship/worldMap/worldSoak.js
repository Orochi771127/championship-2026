// World map: a phone soak, only with ?worldSoak=1 (QA, 2026-12-01).
//
// The Owner asked for a real-phone check of this mode (frame rate and memory over many zone changes).
// The desktop cannot reproduce an iPhone (WebKit headless draws nothing here), so the check runs ON the
// phone: it takes the first partner, fights in each zone for a few seconds, walks out through an exit
// into the next, ten zones in all, and then shows a table the Owner can screenshot.
//
// Measured per zone: load time, frame rate (median) and the slowest frame, the GPU bytes the page holds
// (every texture and buffer upload minus what was freed, counted by wrapping WebGL2 itself: Safari has
// no memory API), live Three textures and geometries, and the JS heap where the browser reports it.
// If iOS kills the page part-way, the reload says in which zone: progress rides in the URL's #hash
// (a killed page reloads the same address), so nothing is written to storage (one save writer only).
//
// QA only: the session loads this module only when the flag is on; the battle is never changed except
// that the tamer cannot fall (a soak measures the zones, not the player).

import { uiText as T } from '../text/uiText.js';

const HASH = 'worldSoakAt=';

/** Count GPU bytes held: textures (level 0, + a third for mipmaps) and buffers. Install once, early. */
export function installWorldGlMeter(scope = globalThis) {
  if (scope.__worldGlMeter) return scope.__worldGlMeter;
  const meter = { bytes: 0, textures: 0, buffers: 0 };
  const proto = scope.WebGL2RenderingContext?.prototype;
  if (!proto) return (scope.__worldGlMeter = meter);
  const sizes = new WeakMap(), unitOf = new WeakMap(), bound = new WeakMap(), boundBuffer = new WeakMap();
  const units = gl => { let u = bound.get(gl); if (!u) bound.set(gl, u = new Map()); return u; };
  const key = (gl, target) => `${unitOf.get(gl) ?? 0}:${target}`;
  const set = (object, bytes, isTexture) => {
    if (!object) return;
    const before = sizes.get(object) ?? 0;
    if (!sizes.has(object)) { if (isTexture) meter.textures++; else meter.buffers++; }
    sizes.set(object, bytes); meter.bytes += bytes - before;
  };
  const drop = (object, isTexture) => {
    if (!object || !sizes.has(object)) return;
    meter.bytes -= sizes.get(object); sizes.delete(object);
    if (isTexture) meter.textures--; else meter.buffers--;
  };
  const wrap = (name, after) => {
    const original = proto[name];
    if (typeof original !== 'function') return;
    proto[name] = function (...args) { const result = original.apply(this, args); try { after(this, args); } catch { /* measuring only */ } return result; };
  };
  wrap('activeTexture', (gl, [unit]) => unitOf.set(gl, unit));
  wrap('bindTexture', (gl, [target, texture]) => units(gl).set(key(gl, target), texture));
  wrap('texStorage2D', (gl, [target, levels, , w, h]) => set(units(gl).get(key(gl, target)), w * h * 4 * (levels > 1 ? 4 / 3 : 1), true));
  wrap('texImage2D', (gl, args) => {
    const [target, level] = args;
    if (level !== 0) return;
    const source = args.length >= 8 ? { width: args[3], height: args[4] } : args[5];
    if (!source) return;
    set(units(gl).get(key(gl, target)), (source.width ?? source.videoWidth ?? 0) * (source.height ?? source.videoHeight ?? 0) * 4, true);
  });
  wrap('deleteTexture', (gl, [texture]) => drop(texture, true));
  wrap('bindBuffer', (gl, [target, buffer]) => { let m = boundBuffer.get(gl); if (!m) boundBuffer.set(gl, m = new Map()); m.set(target, buffer); });
  wrap('bufferData', (gl, [target, data]) => set(boundBuffer.get(gl)?.get(target), typeof data === 'number' ? data : data?.byteLength ?? 0, false));
  wrap('deleteBuffer', (gl, [buffer]) => drop(buffer, false));
  return (scope.__worldGlMeter = meter);
}

/** A run that iOS cut short last time, or null. */
export function worldSoakInterrupted(location = globalThis.location) {
  const match = /worldSoakAt=(\d+):(hm\d+)/.exec(location?.hash ?? '');
  return match ? { index: Number(match[1]), mapId: match[2] } : null;
}
function markProgress(progress, location = globalThis.location, history = globalThis.history) {
  try {
    const base = (location.hash ?? '').replace(new RegExp(`[#&]?${HASH}[^&]*`), '').replace(/^#/, '');
    const next = progress ? `${base ? `${base}&` : ''}${HASH}${progress.index}:${progress.mapId}` : base;
    history.replaceState(history.state, '', `${location.pathname}${location.search}${next ? `#${next}` : ''}`);
  } catch { /* measuring only */ }
}

const median = list => { const sorted = [...list].sort((a, b) => a - b); return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0; };
const mb = bytes => Math.round(bytes / 1048576);

/** Summarise one zone's frame times (ms). */
export function worldSoakFrames(deltas) {
  const usable = deltas.filter(ms => ms > 0 && ms < 1000);
  if (!usable.length) return { fps: 0, worst: 0, hitches: 0 };
  return { fps: Math.round(1000 / median(usable)), worst: Math.round(Math.max(...usable)), hitches: usable.filter(ms => ms > 50).length };
}

/** Is GPU memory flat over the run? Compares the last three zones with zones 2-4 (zone 1 warms caches). */
export function worldSoakVerdict(rows) {
  if (rows.length < 5) return { flat: null, growthMb: 0 };
  const early = median(rows.slice(1, 4).map(row => row.gpuMb)), late = median(rows.slice(-3).map(row => row.gpuMb));
  const growthMb = late - early;
  return { flat: growthMb <= Math.max(24, early * 0.2), growthMb };
}

/**
 * session: the open world map session (start, run, battle, scene, stage, busy, setDrive).
 */
export async function runWorldSoak({ session, zones = 10, secondsPerZone = 8, doc = globalThis.document } = {}) {
  const meter = installWorldGlMeter();
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const until = async (test, ms) => { const end = performance.now() + ms; while (performance.now() < end) { if (test()) return true; await wait(100); } return test(); };
  const rows = [];
  let deltas = [];
  const count = ticker => deltas.push(ticker.deltaMS);
  const started = performance.now();
  await session.start();
  await until(() => session.scene && !session.busy, 60000);
  session.stage?.app.ticker.add(count);
  const guard = setInterval(() => { const tamer = session.battle?.state.tamer; if (tamer) tamer.hp = Math.max(tamer.hp, tamer.maxHp * 0.5); }, 100);
  try {
    let loadMs = performance.now() - started;
    for (let index = 0; index < zones; index++) {
      const mapId = session.run.zone.mapId;
      markProgress({ index, mapId });
      session.battle.setStrategy('ATTACK');
      deltas = [];
      await wait(secondsPerZone * 1000);
      const frames = worldSoakFrames(deltas), three = session.scene?.diagnostics?.().threeMemory ?? null;
      rows.push({ index: index + 1, mapId, loadMs: Math.round(loadMs), ...frames, gpuMb: mb(meter.bytes), glTextures: meter.textures,
        threeTextures: three?.textures ?? null, heapMb: globalThis.performance?.memory ? mb(performance.memory.usedJSHeapSize) : null });
      if (index === zones - 1) break;
      // Out through an exit: stand six tiles inside it and walk out; another exit if a wall blocks the way.
      const before = session.run.crossings;
      const exits = session.run.zone.exits;
      let crossed = false;
      for (let attempt = 0; attempt < exits.length && !crossed; attempt++) {
        const exit = exits[(index + attempt) % exits.length], mid = ((exit.from + exit.to) / 2 + 0.5) * 16, inset = 6 * 16, size = 2880;
        const at = exit.side === 'N' ? [mid, inset] : exit.side === 'S' ? [mid, size - inset] : exit.side === 'W' ? [inset, mid] : [size - inset, mid];
        session.battle.place(at[0], at[1]);
        session.setDrive({ x: exit.side === 'W' ? -1 : exit.side === 'E' ? 1 : 0, y: exit.side === 'N' ? -1 : exit.side === 'S' ? 1 : 0 });
        crossed = await until(() => session.run.crossings > before, 6000);
      }
      session.setDrive(null);
      if (!crossed) break;
      const leaving = performance.now();
      await until(() => !session.busy && session.scene && session.run.zone.mapId !== mapId, 60000);
      loadMs = performance.now() - leaving;
    }
  } finally {
    clearInterval(guard);
    session.stage?.app.ticker.remove(count);
    session.setDrive(null);
  }
  const verdict = worldSoakVerdict(rows);
  markProgress(null);
  globalThis.__worldSoakLast = { rows, verdict };
  showWorldSoakReport({ rows, verdict, doc });
  return { rows, verdict };
}

/** The table, on top of everything; numbers first (Owner: copy short). */
export function showWorldSoakReport({ rows, verdict, interrupted = null, doc = globalThis.document }) {
  const panel = doc.createElement('section');
  panel.className = 'wm-soak';
  const head = interrupted
    ? T('上次測到第 {n} 區時頁面被關掉', { n: interrupted.index + 1 })
    : verdict.flat === null ? T('測試未完成') : verdict.flat ? T('測試完成 · 記憶體穩定') : T('測試完成 · 記憶體一直增加');
  const cells = row => [row.index, row.mapId, (row.loadMs / 1000).toFixed(1), row.fps, row.worst, row.hitches, row.gpuMb, row.glTextures, row.heapMb ?? '–'];
  panel.innerHTML = `<b></b><table><thead><tr>${['#', 'map', 'load s', 'fps', 'worst ms', '>50ms', 'GPU MB', 'tex', 'heap MB'].map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody></tbody></table><button type="button" class="cm-arcade-key wm-btn">✕</button>`;
  panel.querySelector('b').textContent = head + (verdict?.growthMb ? ` (${verdict.growthMb > 0 ? '+' : ''}${verdict.growthMb} MB)` : '');
  const body = panel.querySelector('tbody');
  for (const row of rows ?? []) {
    const tr = doc.createElement('tr');
    for (const value of cells(row)) { const td = doc.createElement('td'); td.textContent = String(value); tr.append(td); }
    body.append(tr);
  }
  panel.querySelector('button').addEventListener('click', () => panel.remove());
  (doc.querySelector('.wm-root') ?? doc.body).append(panel);
  return panel;
}
