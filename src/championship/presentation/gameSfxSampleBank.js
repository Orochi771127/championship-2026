// CC0 1.0 real-foley sample bank for UI, Ceremony, Highlight, Story VN and Data Arena
// (OWNER_AUTHORIZED_CC0_GAME_SFX_R2).
//
// Design guarantees:
// - Lazy fetch + AudioContext.decodeAudioData with bounded concurrency (<= 4) so boot
//   and screen transitions are never blocked.
// - Per-AudioContext AudioBuffer cache (WeakMap) so disposed contexts garbage-collect cleanly.
// - Routes every played sample through the caller's existing SFX audio bus output (preserving
//   master volume, SFX volume and mute) and exposes a 15 ms fade-out stop() handle.
// - Silent, zero-throw no-op in Node unit tests or offline mock contexts without fetch/decode;
//   callers fall back transparently to their original oscillator voices.

export const GAME_SFX_LOAD_CONCURRENCY = 4;
export const GAME_SFX_STOP_FADE_SECONDS = 0.015;

const ROOT = "assets/production/original-game-sfx-r2/";

const OPENING_ROOT = "assets/production/original-opening-sfx-r1/";
const FIELD_ROOT = "assets/production/original-field-sfx-r1/";
const fieldPaths = keys => Object.freeze(Object.fromEntries(keys.map(key => [key, FIELD_ROOT + key + ".wav"])));

export const GAME_SFX_SAMPLE_PATHS = Object.freeze({
  ranch: fieldPaths(["feed", "protein", "sweep", "bite", "crunch", "stroke", "treatment", "bandage",
    "egg-tap", "hatch", "sleep", "training"]),
  hunt: fieldPaths(["bait", "arm", "trap", "lasso", "pull"]),
  ui: Object.freeze({
    tap: `${ROOT}ui/tap.wav`,
    click: `${ROOT}ui/tap.wav`,
    purchase: `${ROOT}ui/purchase.wav`,
    coin: `${ROOT}ui/purchase.wav`,
    denied: `${ROOT}ui/denied.wav`,
    snap: `${ROOT}ui/snap.wav`,
    unsnap: `${ROOT}ui/unsnap.wav`,
    damage: `${ROOT}ui/damage.wav`,
    hit: `${ROOT}ui/damage.wav`,
    shutter: `${ROOT}ui/shutter.wav`,
    open: `${ROOT}ui/open.wav`,
    whoosh: `${ROOT}ui/open.wav`,
    close: `${ROOT}ui/close.wav`,
    back: `${ROOT}ui/close.wav`,
    toggle: `${ROOT}ui/toggle.wav`,
    sparkle: `${ROOT}ui/sparkle.wav`,
    levelup: `${ROOT}ui/levelup.wav`,
    card: `${ROOT}ui/gacha-card.wav`,
    gachaRatchet: `${ROOT}ui/gacha-crank.wav`,
    "gacha-crank": `${ROOT}ui/gacha-crank.wav`,
    gachaTumble: `${ROOT}ui/gacha-tumble.wav`,
    "gacha-tumble": `${ROOT}ui/gacha-tumble.wav`,
    gachaDrop: `${ROOT}ui/gacha-drop.wav`,
    "gacha-drop": `${ROOT}ui/gacha-drop.wav`,
    gachaRattle: `${ROOT}ui/gacha-rattle.wav`,
    "gacha-rattle": `${ROOT}ui/gacha-rattle.wav`,
    gachaCrack: `${ROOT}ui/gacha-crack.wav`,
    "gacha-crack": `${ROOT}ui/gacha-crack.wav`,
    gachaCard: `${ROOT}ui/gacha-card.wav`,
    "gacha-card": `${ROOT}ui/gacha-card.wav`,
    gachaSmelt: `${ROOT}ui/gacha-smelt.wav`,
    "gacha-smelt": `${ROOT}ui/gacha-smelt.wav`,
    gachaSlot: `${ROOT}ui/gacha-slot.wav`,
    "gacha-slot": `${ROOT}ui/gacha-slot.wav`,
    gachaUse: `${ROOT}ui/gacha-use.wav`,
    "gacha-use": `${ROOT}ui/gacha-use.wav`
  }),
  ceremony: Object.freeze({
    gate: `${ROOT}ceremony-story/ceremony-gate.wav`,
    capture: `${ROOT}ceremony-story/ceremony-capture.wav`,
    reward: `${ROOT}ceremony-story/ceremony-reward.wav`,
    medal: `${ROOT}ceremony-story/ceremony-medal.wav`,
    evolve: `${ROOT}ceremony-story/ceremony-evolve.wav`,
    versus: `${ROOT}ceremony-story/ceremony-versus.wav`,
    morph: `${ROOT}ceremony-story/ceremony-morph.wav`,
    revert: `${ROOT}ceremony-story/ceremony-revert.wav`,
    cutin: `${ROOT}ceremony-story/ceremony-cutin.wav`,
    cocoon: `${ROOT}ceremony-story/ceremony-cocoon.wav`,
    cocoonCrack: FIELD_ROOT + "cocoonCrack.wav",
    cocoonSpread: FIELD_ROOT + "cocoonSpread.wav",
    cocoonShatter: `${ROOT}ceremony-story/ceremony-cocoon.wav`
  }),
  highlight: Object.freeze({
    charge: `${ROOT}ceremony-story/highlight-charge.wav`,
    burst: `${ROOT}ceremony-story/highlight-burst.wav`,
    settle: `${ROOT}ceremony-story/highlight-settle.wav`
  }),
  story: Object.freeze({
    talk: `${ROOT}ceremony-story/story-talk.wav`,
    discover: `${ROOT}ceremony-story/story-discover.wav`,
    step: `${ROOT}ceremony-story/story-step.wav`,
    choice: `${ROOT}ceremony-story/story-choice.wav`,
    bond: `${ROOT}ceremony-story/story-bond.wav`,
    warning: `${ROOT}ceremony-story/story-warning.wav`,
    clear: `${ROOT}ceremony-story/story-clear.wav`
  }),
  // The New Game opening (app/openingSound.js says which page plays which).
  opening: Object.freeze(Object.fromEntries(["replay-hit", "crowd-chant", "noise-wipe", "knock-palm", "crowd-win", "phone-ring",
    "pick-up", "change", "world-gather", "world-born", "glow", "mail-ding", "shell-tap", "knock-egg"]
    .map(key => [key, `${OPENING_ROOT}${key}.wav`]))),
  arena: Object.freeze({
    FIRE: `${ROOT}arena-elements/el-fire.wav`,
    WATER: `${ROOT}arena-elements/el-water.wav`,
    ICE: `${ROOT}arena-elements/el-ice.wav`,
    THUNDER: `${ROOT}arena-elements/el-thunder.wav`,
    WIND: `${ROOT}arena-elements/el-wind.wav`,
    EARTH: `${ROOT}arena-elements/el-earth.wav`,
    WOOD: `${ROOT}arena-elements/el-wood.wav`,
    METAL: `${ROOT}arena-elements/el-metal.wav`,
    SUN: `${ROOT}arena-elements/el-sun.wav`,
    MOON: `${ROOT}arena-elements/el-moon.wav`,
    dash: `${ROOT}arena-elements/act-dash.wav`,
    guard_break: `${ROOT}arena-elements/act-guard_break.wav`,
    beam_charge: `${ROOT}arena-elements/act-beam_charge.wav`,
    heavy_slam: `${ROOT}arena-elements/act-heavy_slam.wav`
  })
});

export const UI_PREWARM_KEYS = Object.freeze([
  "tap", "purchase", "denied", "snap", "unsnap", "open", "close", "toggle", "sparkle", "levelup", "gachaCard"
]);

export function resolveGameSfxPath(group, key) {
  return GAME_SFX_SAMPLE_PATHS[group]?.[key] ?? null;
}

function resolveRequestUrl(relPath, baseUrl) {
  const href = baseUrl ?? globalThis.location?.href ?? null;
  if (!href || typeof href !== "string") return null;
  try {
    return new URL(relPath, new URL("./", href)).href;
  } catch {
    return null;
  }
}

export function createGameSfxSampleBank({
  fetchImpl = () => globalThis.fetch,
  baseUrl = () => globalThis.location?.href ?? null,
  now = () => Date.now(),
  concurrency = GAME_SFX_LOAD_CONCURRENCY
} = {}) {
  const ctxCaches = new WeakMap();
  const maxConcurrent = Math.max(1, Number(concurrency) || GAME_SFX_LOAD_CONCURRENCY);
  let active = 0;
  const queue = [];

  function stateFor(context) {
    let entry = ctxCaches.get(context);
    if (!entry) {
      entry = { buffers: new Map(), pending: new Map(), failed: new Map(), primedGroups: new Set() };
      ctxCaches.set(context, entry);
    }
    return entry;
  }

  function pump() {
    while (active < maxConcurrent && queue.length > 0) {
      const task = queue.shift();
      active += 1;
      Promise.resolve()
        .then(task)
        .catch(() => {})
        .finally(() => {
          active -= 1;
          pump();
        });
    }
  }

  function loadPath(context, relPath, options = {}) {
    if (!context || context.state === "closed" || typeof context.decodeAudioData !== "function") {
      return Promise.resolve(null);
    }
    const cache = stateFor(context);
    if (cache.buffers.has(relPath)) return Promise.resolve(cache.buffers.get(relPath));
    // Retry only on demand. No timers or deferred playback after leaving a scene.
    const failure = cache.failed.get(relPath);
    if (failure && now() < failure.retryAt) return Promise.resolve(null);
    const fail = () => {
      const attempts = Math.min(5, (failure?.attempts ?? 0) + 1);
      cache.failed.set(relPath, { attempts, retryAt: now() + 2000 * 2 ** (attempts - 1) });
    };
    if (cache.pending.has(relPath)) return cache.pending.get(relPath);

    const fetcher = options.fetchImpl ?? (typeof fetchImpl === "function" ? fetchImpl() : fetchImpl);
    const resolvedBase = options.baseUrl ?? (typeof baseUrl === "function" ? baseUrl() : baseUrl);
    const url = resolveRequestUrl(relPath, resolvedBase);
    if (typeof fetcher !== "function" || !url) return Promise.resolve(null);

    const promise = new Promise((resolve) => {
      queue.push(async () => {
        try {
          if (context.state === "closed") { resolve(null); return; }
          const response = await fetcher(url);
          if (!response?.ok) { fail(); resolve(null); return; }
          const bytes = await response.arrayBuffer();
          if (context.state === "closed") { resolve(null); return; }
          const decoded = await context.decodeAudioData(bytes);
          if (decoded) { cache.buffers.set(relPath, decoded); cache.failed.delete(relPath); }
          else fail();
          resolve(decoded ?? null);
        } catch {
          fail();
          resolve(null);
        } finally {
          cache.pending.delete(relPath);
        }
      });
      pump();
    });

    cache.pending.set(relPath, promise);
    return promise;
  }

  function primeSample(group, key, output, options = {}) {
    const context = output?.context;
    const relPath = resolveGameSfxPath(group, key);
    if (!context || !relPath) return Promise.resolve(null);
    return loadPath(context, relPath, options);
  }

  function primeGroup(group, output, options = {}) {
    const context = output?.context;
    const table = GAME_SFX_SAMPLE_PATHS[group];
    if (!context || !table || context.state === "closed") return Promise.resolve([]);
    const cache = stateFor(context);
    const keys = options.keys ?? (group === "ui" && options.commonOnly ? UI_PREWARM_KEYS : Object.keys(table));
    const tag = options.commonOnly ? `${group}:common` : group;
    if (!options.force && cache.primedGroups.has(tag)) return Promise.resolve([]);
    cache.primedGroups.add(tag);
    const uniquePaths = [...new Set(keys.map((k) => table[k]).filter(Boolean))];
    return Promise.all(uniquePaths.map((relPath) => loadPath(context, relPath, options)));
  }

  function setBuffer(context, group, key, buffer) {
    const relPath = resolveGameSfxPath(group, key);
    if (!context || !relPath || !buffer) return false;
    stateFor(context).buffers.set(relPath, buffer);
    return true;
  }

  function getBuffer(context, group, key) {
    const relPath = resolveGameSfxPath(group, key);
    if (!context || !relPath) return null;
    return ctxCaches.get(context)?.buffers.get(relPath) ?? null;
  }

  function play(group, key, output, {
    gain = 0.85,
    delay = 0,
    playbackRate = 1,
    pitchVariance = 0,
    destination = null,
    fadeBy = null,
    onStop = null,
    lazyLoad = true,
    fetchImpl: customFetch = undefined,
    baseUrl: customBase = undefined
  } = {}) {
    const context = output?.context;
    const target = destination ?? output?.destination;
    if (!context || !target || context.state !== "running" || !(gain > 0)) return null;
    const relPath = resolveGameSfxPath(group, key);
    if (!relPath) return null;
    const buffer = ctxCaches.get(context)?.buffers.get(relPath) ?? null;
    if (!buffer) {
      if (lazyLoad) void loadPath(context, relPath, { fetchImpl: customFetch, baseUrl: customBase });
      return null;
    }
    if (typeof context.createBufferSource !== "function" || typeof context.createGain !== "function") return null;

    const source = context.createBufferSource();
    const amp = context.createGain();
    source.buffer = buffer;
    const jitter = pitchVariance > 0 ? 1 + (Math.random() * 2 - 1) * pitchVariance : 1;
    const rate = Math.max(0.5, Math.min(2.0, (Number(playbackRate) || 1) * jitter));
    if (source.playbackRate) {
      if (typeof source.playbackRate === "object" && "value" in source.playbackRate) source.playbackRate.value = rate;
    }

    const startAt = (Number(context.currentTime) || 0) + Math.max(0, Number(delay) || 0);
    if (amp.gain && typeof amp.gain.setValueAtTime === "function") {
      amp.gain.setValueAtTime(gain, startAt);
    } else if (amp.gain) {
      amp.gain.value = gain;
    }

    source.connect(amp);
    amp.connect(target);

    let finished = false;
    const release = () => {
      if (finished) return;
      finished = true;
      try { source.disconnect?.(); } catch { /* already disconnected */ }
      try { amp.disconnect?.(); } catch { /* already disconnected */ }
      if (typeof onStop === "function") {
        try { onStop(); } catch { /* callback error ignored */ }
      }
    };
    source.onended = release;
    let rawDuration = Number(buffer.duration) > 0 ? Number(buffer.duration) / rate : 0.25;
    // Optional duration in playback seconds, independent of sample pitch and start delay.
    const fade = Number.isFinite(fadeBy) && fadeBy > 0 && fadeBy < rawDuration &&
      typeof amp.gain?.setValueAtTime === "function" && typeof amp.gain.linearRampToValueAtTime === "function";
    if (fade) {
      amp.gain.setValueAtTime(gain, startAt + fadeBy * 0.35);
      amp.gain.linearRampToValueAtTime(0, startAt + fadeBy);
      rawDuration = fadeBy;
    }
    source.start(startAt);
    if (fade) source.stop(startAt + fadeBy);
    const durationMs = Math.max(1, Math.round((Math.max(0, Number(delay) || 0) + rawDuration) * 1000));

    return Object.freeze({
      durationMs,
      stop() {
        if (finished) return;
        const now = Number(context.currentTime) || 0;
        try {
          amp.gain?.cancelScheduledValues?.(now);
          amp.gain?.setValueAtTime?.(amp.gain.value ?? gain, now);
          amp.gain?.linearRampToValueAtTime?.(0, now + GAME_SFX_STOP_FADE_SECONDS);
        } catch { /* context closed */ }
        try {
          source.stop(now + GAME_SFX_STOP_FADE_SECONDS + 0.005);
        } catch {
          release();
        }
      }
    });
  }

  return Object.freeze({
    play,
    primeSample,
    primeGroup,
    getBuffer,
    setBuffer,
    getStats: () => Object.freeze({ active, queued: queue.length, concurrency: maxConcurrent })
  });
}

export const defaultGameSfxBank = createGameSfxSampleBank();

export const playGameSfxSample = (group, key, output, options) => defaultGameSfxBank.play(group, key, output, options);
export const primeGameSfxGroup = (group, output, options) => defaultGameSfxBank.primeGroup(group, output, options);
export const primeGameSfxSample = (group, key, output, options) => defaultGameSfxBank.primeSample(group, key, output, options);
export const setGameSfxBuffer = (context, group, key, buffer) => defaultGameSfxBank.setBuffer(context, group, key, buffer);
export const getGameSfxBuffer = (context, group, key) => defaultGameSfxBank.getBuffer(context, group, key);
