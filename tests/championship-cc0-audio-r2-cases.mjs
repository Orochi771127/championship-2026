import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createHash } from "node:crypto";
import { FIRST_PRESS_KEYS, TITLE_PAGE_KEYS, UI_PREWARM_KEYS,
  GAME_SFX_LOAD_CONCURRENCY,
  GAME_SFX_R3_TAKES,
  GAME_SFX_SAMPLE_PATHS,
  GAME_SFX_STOP_FADE_SECONDS,
  createGameSfxSampleBank,
  setGameSfxBuffer
} from "../src/championship/presentation/gameSfxSampleBank.js";
import { createHuntSoundObserver } from "../src/championship/presentation/vs2/createHuntFieldPixiPresentation.js";
import { outputPeakCurve } from "../src/championship/presentation/audioBus.js";
import { ArcadeSound, installArcadeFx } from "../src/championship/app/ui/arcadeFx.js";
import { playCeremonyCue } from "../src/championship/presentation/ceremony/ceremonyAudio.js";
import { createHighlightAudio, primeHighlightAudio } from "../src/championship/presentation/highlight/highlightAudio.js";
import { playStoryVnCue } from "../src/championship/presentation/story/storyVnAudio.js";
import { createDataArenaAudio, meteorHasImpact, playRelayImpact } from "../src/championship/presentation/dataArena/dataArenaAudio.js";
import { createCombatMoveAudioEngine } from "../src/championship/presentation/combatMoveAudioEngine.js";

import { createBattleFxEventTracker } from "../src/championship/presentation/battleFx/battleFxEvents.js";
import { statusCueFor } from "../src/championship/presentation/battleFx/battleImpactAudio.js";
import { relayAudioFrame } from "../src/championship/presentation/dataArena/dataArenaAudio.js";
import { createAudioBus } from "../src/championship/presentation/audioBus.js";
import { PUBLIC_PLAYTEST_HTML } from './lib/publicPlaytestUrl.mjs';

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function parseWavHeader(buf) {
  assert.equal(buf.toString("ascii", 0, 4), "RIFF");
  assert.equal(buf.toString("ascii", 8, 12), "WAVE");
  const channels = buf.readUInt16LE(22);
  const sampleRate = buf.readUInt32LE(24);
  const bitsPerSample = buf.readUInt16LE(34);
  let pos = 12;
  while (pos + 8 <= buf.length) {
    const id = buf.toString("ascii", pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    if (id === "data") {
      return {
        channels,
        sampleRate,
        bitsPerSample,
        sampleFrames: Math.floor(size / (channels * (bitsPerSample / 8)))
      };
    }
    pos += 8 + size + (size % 2);
  }
  throw new Error("WAV_DATA_CHUNK_MISSING");
}

function makeMockAudioContext() {
  const events = { osc: 0, bufferSources: [], gains: [], panners: [], stoppedAt: [], ramps: [] };
  const makeParam = () => ({
    value: 1,
    setValueAtTime(v, t) { this.value = v; this._lastSet = [v, t]; },
    linearRampToValueAtTime(v, t) { events.ramps.push({ v, t }); },
    exponentialRampToValueAtTime() {},
    setTargetAtTime() {},
    cancelScheduledValues() {}
  });
  const context = {
    state: "running",
    currentTime: 2.0,
    sampleRate: 24000,
    destination: { id: "sfx-bus" },
    createOscillator() {
      events.osc += 1;
      return { type: "sine", frequency: makeParam(), connect(n) { return n; }, disconnect() {}, start() {}, stop() {} };
    },
    createGain() {
      const g = { gain: makeParam(), connect(n) { return n; }, disconnect() { this.disconnected = true; } };
      events.gains.push(g);
      return g;
    },
    createBiquadFilter() {
      return { type: "lowpass", frequency: makeParam(), Q: makeParam(), gain: makeParam(), connect(n) { return n; }, disconnect() {} };
    },
    createWaveShaper() {
      return { curve: null, oversample: "none", connect(n) { return n; }, disconnect() {} };
    },
    createDynamicsCompressor() {
      return { threshold: makeParam(), knee: makeParam(), ratio: makeParam(), attack: makeParam(), release: makeParam(), connect(n) { return n; }, disconnect() {} };
    },
    createStereoPanner() {
      const p = { pan: makeParam(), disconnected: false, connect(n) { return n; }, disconnect() { this.disconnected = true; } };
      events.panners.push(p);
      return p;
    },
    createBuffer(ch, len) {
      const data = new Float32Array(len);
      return { numberOfChannels: ch, length: len, duration: len / 24000, getChannelData: () => data };
    },
    createBufferSource() {
      const src = {
        buffer: null,
        playbackRate: makeParam(),
        onended: null,
        connect(n) { this.destination = n; return n; },
        disconnect() { this.disconnected = true; },
        start(when = 0) { this.startedAt = when; },
        stop(when = 0) { this.stoppedAt = when; events.stoppedAt.push(when); this.onended?.(); }
      };
      events.bufferSources.push(src);
      return src;
    },
    async decodeAudioData(bytes) {
      return { numberOfChannels: 1, duration: 0.42, bytes };
    }
  };
  return { context, output: { context, destination: context.destination }, events };
}

test("battle-audio.render.v1.json routes all 54 slots to original-battle-sfx-r2 and zero to ROM baseline", () => {
  const render = readJson("assets/production/public-runtime/battle-audio.render.v1.json");
  assert.equal(render.sounds.length, 54);
  for (const sound of render.sounds) {
    assert.match(sound.src, /^assets\/production\/original-battle-sfx-r2\/[0-9a-f]{4}\.wav$/);
    assert.equal(sound.src.includes("internal-faithful-baseline/battle-audio-v1"), false);
    assert.equal(sound.sampleRate, 24000);
    assert.equal(sound.channels, 1);
    assert.equal(sound.loop, false);
  }
});

test("all 109 CC0 r2 WAV files are 24 kHz mono 16-bit PCM matching manifests and allowlists", () => {
  const battleManifest = readJson("assets/production/original-battle-sfx-r2/manifest.json");
  const gameManifest = readJson("assets/production/original-game-sfx-r2/manifest.json");
  const allowlist = readJson("docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json");
  const webInputs = readJson("docs/contracts/championship/WEB_BUILD_INPUTS.v1.json");
  const allowByPath = new Map(allowlist.files.map((row) => [row.path, row.sha256]));
  const playtestByPath = new Map(webInputs.publicPlaytest.files.map((row) => [row.path, row.sha256]));

  assert.equal(battleManifest.assetId, "art:audio:battle:original-sfx:r2");
  assert.equal(battleManifest.license, "CC0-1.0");
  assert.equal(battleManifest.rightsStatus, "ORIGINAL_CREATED");
  assert.equal(battleManifest.shippingReady, false);
  assert.equal(battleManifest.sounds.length, 54);

  assert.equal(gameManifest.assetId, "art:audio:game:original-sfx:r2");
  assert.equal(gameManifest.license, "CC0-1.0");
  assert.equal(gameManifest.rightsStatus, "ORIGINAL_CREATED");
  assert.equal(gameManifest.shippingReady, false);
  assert.equal(gameManifest.sounds.length, 55);

  const allSounds = [...battleManifest.sounds, ...gameManifest.sounds];
  assert.equal(allSounds.length, 109);
  for (const sound of allSounds) {
    const bytes = fs.readFileSync(sound.src);
    const wav = parseWavHeader(bytes);
    assert.equal(wav.sampleRate, 24000, sound.src);
    assert.equal(wav.channels, 1, sound.src);
    assert.equal(wav.bitsPerSample, 16, sound.src);
    assert.equal(wav.sampleFrames, sound.sampleFrames, sound.src);
    const digest = sha256(bytes);
    assert.equal(digest, sound.sha256, sound.src);
    // The r3 set replaced these two folders: their files stay in the repository and are not published.
    const published = /original-game-sfx-r2\/(?:ui|ceremony-story)\//.test(sound.src) ? undefined : digest;
    assert.equal(allowByPath.get(sound.src), published, `allowlist ${sound.src}`);
    assert.equal(playtestByPath.get(sound.src), published, `web-build-inputs ${sound.src}`);
  }
  // Zero legacy ROM battle-audio-v1 WAV entries remain in public allowlist or web inputs.
  const oldPrefix = "assets/production/internal-faithful-baseline/battle-audio-v1/";
  assert.equal(allowlist.files.some((r) => r.path.startsWith(oldPrefix)), false);
  assert.equal(webInputs.files.some((p) => p.startsWith(oldPrefix)), false);
});

test("AUDIO_PROVENANCE_AND_CREDITS.v1.json is 100% CC0 1.0 and contains no local disk paths", () => {
  const raw = fs.readFileSync("docs/contracts/championship/AUDIO_PROVENANCE_AND_CREDITS.v1.json", "utf8");
  assert.equal(/(?:^|[^A-Za-z0-9+.-])[A-Za-z]:[/\\]/.test(raw), false, "no local Windows drive path");
  const prov = JSON.parse(raw);
  assert.equal(prov.totalOutputFiles, 109);
  assert.equal(prov.items.length, 109);
  assert.ok(prov.packsUsed.length >= 15);
  for (const pack of prov.packsUsed) {
    assert.match(pack.license, /CC0/i, pack.pack_id);
  }
  for (const item of prov.items) {
    assert.match(item.licenseCompliance, /CC0/i, item.outputFile);
    assert.ok(item.sources.length >= 1, item.outputFile);
    assert.equal(fs.existsSync(item.outputFile), true, item.outputFile);
  }
  // Every sample path referenced by gameSfxSampleBank.js exists on disk.
  for (const table of Object.values(GAME_SFX_SAMPLE_PATHS)) {
    for (const relPath of Object.values(table)) {
      assert.equal(fs.existsSync(relPath), true, relPath);
    }
  }
});

test("gameSfxSampleBank enforces <=4 concurrency, plays cached samples with 15 ms stop(), and degrades safely", async () => {
  let active = 0;
  let peak = 0;
  const mock = makeMockAudioContext();
  const bank = createGameSfxSampleBank({
    baseUrl: () => PUBLIC_PLAYTEST_HTML,
    fetchImpl: () => async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 5));
      active -= 1;
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
    }
  });

  await bank.primeGroup("story", mock.output);
  assert.ok(peak <= GAME_SFX_LOAD_CONCURRENCY && peak >= 1, `peak concurrency ${peak}`);
  let stopped = 0;
  const handle = bank.play("story", "bond", mock.output, { gain: 0.7, onStop: () => { stopped += 1; } });
  assert.ok(handle && handle.durationMs > 0);
  handle.stop();
  assert.equal(stopped, 1);
  assert.ok(mock.events.ramps.some((r) => r.v === 0 && Math.abs(r.t - (mock.context.currentTime + GAME_SFX_STOP_FADE_SECONDS)) < 1e-6));

  // Offline / no-fetch environment degrades to null without throwing.
  const cold = makeMockAudioContext();
  const offlineBank = createGameSfxSampleBank({ fetchImpl: () => undefined, baseUrl: () => null });
  assert.equal(offlineBank.play("ui", "tap", cold.output), null);
});

test("all 5 audio modules play cached CC0 samples with 15 ms stop() and degrade safely when uncached", () => {
  // 1. Cold fallback (no buffers cached): all 5 modules succeed cleanly via oscillators.
  const cold = makeMockAudioContext();
  assert.equal(new ArcadeSound(() => cold.output).play("tap"), true);
  assert.ok(playCeremonyCue("evolve", cold.output));
  const coldHighlight = createHighlightAudio({ output: cold.output });
  assert.equal(coldHighlight.cue("burst"), true);
  coldHighlight.dispose();
  assert.ok(playStoryVnCue("bond", cold.output));
  const coldArena = createCombatMoveAudioEngine({ getOutput: () => cold.output, now: () => 5000 });
  assert.equal(coldArena.playMove({ archetype: "STREAM_BEAM", element: "FIRE", moveId: "test-1" }), true);
  coldArena.dispose();

  // 2. Warm CC0 sample buffers: every module plays sample buffers and supports 15 ms fade stop().
  const warm = makeMockAudioContext();
  const sampleBuf = { numberOfChannels: 1, duration: 0.55 };
  setGameSfxBuffer(warm.context, "ui", "tap", sampleBuf);
  setGameSfxBuffer(warm.context, "ceremony", "evolve", sampleBuf);
  setGameSfxBuffer(warm.context, "highlight", "burst", sampleBuf);
  setGameSfxBuffer(warm.context, "story", "bond", sampleBuf);
  setGameSfxBuffer(warm.context, "arena", "FIRE", sampleBuf);
  setGameSfxBuffer(warm.context, "arena", "dash", sampleBuf);

  // ArcadeFX uses sample buffer (no oscillator created)
  const oscBeforeUi = warm.events.osc;
  assert.equal(new ArcadeSound(() => warm.output).play("tap"), true);
  assert.equal(warm.events.osc, oscBeforeUi);
  assert.equal(warm.events.bufferSources.at(-1).buffer, sampleBuf);

  // Ceremony uses sample buffer + ducks music + 15 ms stop() restores music
  let ducked = 0;
  let restored = 0;
  const cerHandle = playCeremonyCue("evolve", {
    ...warm.output,
    duckMusic: () => { ducked += 1; return () => { restored += 1; }; }
  });
  assert.ok(cerHandle && cerHandle.durationMs === 550);
  assert.equal(ducked, 1);
  cerHandle.stop();
  assert.equal(restored, 1);

  // Highlight uses sample buffer + silence() stops it
  const hl = createHighlightAudio({ output: warm.output });
  assert.equal(hl.cue("burst"), true);
  assert.equal(hl.silence(), 1);
  hl.dispose();

  // Story VN uses sample buffer + 15 ms stop()
  const storyHandle = playStoryVnCue("bond", warm.output);
  assert.ok(storyHandle && storyHandle.durationMs === 550);
  storyHandle.stop();

  // CombatMoveAudioEngine layers real CC0 arena element + dash buffers
  const beforeSrc = warm.events.bufferSources.length;
  const arena = createCombatMoveAudioEngine({ getOutput: () => warm.output, now: () => 9000 });
  assert.equal(arena.playMove({ archetype: "HOMING_ORB", element: "FIRE", moveId: "fire-1" }), true);
  assert.equal(arena.playCue("dash"), true);
  assert.ok(warm.events.bufferSources.slice(beforeSrc).some((s) => s.buffer === sampleBuf));
  arena.dispose();
});

test("the finish highlight opens with its recording once the battle has fetched it", async () => {
  const kept = { fetch: globalThis.fetch, location: globalThis.location };
  globalThis.location = { href: PUBLIC_PLAYTEST_HTML };
  globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
  try {
    const cold = makeMockAudioContext(), warm = makeMockAudioContext();
    for (const mock of [cold, warm]) mock.context.decodeAudioData = async () => ({ numberOfChannels: 1, duration: 0.5 });
    await primeHighlightAudio(warm.output);
    for (const [mock, tones] of [[cold, 1], [warm, 0]]) {
      const highlight = createHighlightAudio({ output: mock.output });
      assert.equal(highlight.cue("prepare", 420), true);
      assert.equal(mock.events.osc, tones, "the stand-in answers only a file that was not asked for in time");
      highlight.dispose();
    }
  } finally {
    globalThis.fetch = kept.fetch;
    if (kept.location === undefined) delete globalThis.location; else globalThis.location = kept.location;
  }
  // The battle asks for them behind its own sounds, and only while its screen is there.
  const app = fs.readFileSync("src/championship/app/main.js", "utf8"), at = app.indexOf("primeHighlightAudio(settings");
  assert.ok(at > app.indexOf("olderAudio())") && at < app.indexOf("async function mountBattleResult"));
  assert.match(app.slice(at - 90, at), /!disposed/);
});

test("layerArenaSample skips panner creation when uncached and disconnects StereoPannerNode on end/stop", () => {
  // Cold cache + pan !== 0: panner is only created by oscillator fallback, never leaked by uncached sample lookup.
  const cold = makeMockAudioContext();
  const coldEngine = createCombatMoveAudioEngine({ getOutput: () => cold.output, now: () => 12000 });
  coldEngine.playCue("dash", { pan: 0.35 });
  const coldPanners = cold.events.panners.length;
  coldEngine.dispose();

  // Warm cache + pan !== 0: sample layer creates a dedicated StereoPannerNode and disconnects it when playback ends.
  const warm = makeMockAudioContext();
  const sampleBuf = { numberOfChannels: 1, duration: 0.36 };
  setGameSfxBuffer(warm.context, "arena", "dash", sampleBuf);
  const warmEngine = createCombatMoveAudioEngine({ getOutput: () => warm.output, now: () => 15000 });
  assert.equal(warmEngine.playCue("dash", { pan: -0.4 }), true);
  assert.equal(warm.events.panners.length, coldPanners + 1, "one dedicated panner for the cached sample layer");
  const sampleSrc = warm.events.bufferSources.find((s) => s.buffer === sampleBuf);
  assert.ok(sampleSrc, "cached dash sample source created");
  const samplePanner = warm.events.panners[0];
  assert.equal(samplePanner.disconnected, false, "connected while playing");
  // Simulate natural playback end -> onended triggers onStop -> panner.disconnect()
  sampleSrc.onended();
  assert.equal(samplePanner.disconnected, true, "StereoPannerNode disconnected on playback end");
  warmEngine.dispose();

  // Also verify cold uncached path creates zero extra panners for an uncached element/action.
  const uncached = makeMockAudioContext();
  const uncachedEngine = createCombatMoveAudioEngine({ getOutput: () => uncached.output, now: () => 18000 });
  uncachedEngine.playCue("dash", { pan: 0.35 });
  assert.equal(uncached.events.panners.length, coldPanners, "uncached sample path allocates zero StereoPannerNodes");
  uncachedEngine.dispose();
});

test("hunt cues follow rendered transitions, not button presses, redraws or particle counts", () => {
  const played = [];
  const observe = createHuntSoundObserver(cue => played.push(cue));
  const frame = (frame, objects, extra = {}) => observe({ frame, objects, ...extra });
  const meat = { kind: "MEAT" }, bomb = { kind: "BOMB" }, burst = { kind: "TOOL_BURST" };
  frame(1, []);
  frame(2, [], { notice: "BLOCKED_TERRAIN" });
  frame(3, [], { notice: "BLOCKED_TERRAIN" });
  frame(4, [meat]);
  frame(5, [meat, bomb]);
  frame(5, [meat, bomb]);
  frame(6, [meat, burst, burst]);
  frame(7, [burst, burst, burst]);
  frame(8, []);
  frame(9, [{ kind: "MINE" }]);
  frame(10, [burst]);
  frame(11, [{ kind: "CAPTURE_TRAP", triggered: true }]);
  frame(12, [{ kind: "CAPTURE_TRAP", triggered: true }]);
  frame(13, [], { closure: { serial: 1, caught: 0 } });
  frame(14, [], { closure: { serial: 2, caught: 1 } });
  frame(15, [], { rope: { wildId: "a" } });
  frame(16, [], { rope: { wildId: "a" } });
  assert.deepEqual(played, ["hunt-prime", "blocked", "bait", "arm", "detonate", "arm", "detonate", "trap", "lasso", "pull"]);
  // The drawn circle does not say whom it holds; a wire sounds when it is stretched and when somebody runs into it.
  played.length = 0;
  const wire = (state, remaining, hit = false) => ({ kind: "WIRE", state, remaining, hit });
  frame(17, [], { closure: { serial: 3, caught: null } });
  frame(18, [], { closure: { serial: 3, caught: null } });
  frame(19, [wire(3, null)]);
  frame(20, [wire(5, 600)]);
  frame(21, [wire(5, 590)]);
  frame(22, [wire(5, 580, true)]);
  frame(23, [wire(5, 579, true)]);
  frame(24, [wire(5, 400), wire(5, 600)]);
  frame(25, []);
  assert.deepEqual(played, ["lasso", "arm", "struck", "arm"]);
});

test("final peak protection keeps quiet audio linear and bounds both polarities", () => {
  const curve = outputPeakCurve();
  assert.equal(curve[2048], 0);
  for (let i = 0; i < curve.length; i++) {
    const input = (i - 2048) / 2048;
    if (Math.abs(input) < 0.65) assert.equal(curve[i], input);
    assert.ok(Math.abs(curve[i]) < 0.83);
    assert.ok(curve[i] === -curve[4096 - i]);
    if (i) assert.ok(curve[i] >= curve[i - 1]);
  }
});

test("martial release and impact keep the transient while trimming the metal sample only in Data Arena", () => {
  const sampleGain = (moveId, phase, shared = false) => {
    const mock = makeMockAudioContext();
    const sample = { numberOfChannels: 1, duration: 0.36 };
    setGameSfxBuffer(mock.context, "arena", "METAL", sample);
    const engine = shared ? createCombatMoveAudioEngine({ getOutput: () => mock.output })
      : createDataArenaAudio({ bus: { output: () => mock.output } });
    engine[phase]({ moveId, element: "metal", archetype: "HOMING_ORB", amount: 32 });
    const source = mock.events.bufferSources.find(s => s.buffer === sample);
    assert.ok(source);
    assert.ok(mock.events.osc > 0);
    const gain = source.destination.gain.value;
    engine.dispose();
    return gain;
  };
  for (const phase of ["playMove", "playImpact"]) {
    const reference = sampleGain("pb-013", phase, true);
    assert.ok(reference > 0);
    assert.equal(sampleGain("pb-239", phase), reference);
    assert.equal(sampleGain("pb-021", phase), reference);
    assert.ok(Math.abs(sampleGain("pb-013", phase) / reference - 0.24) < 1e-6);
  }
});

test("Data Arena volleys keep every impact and trim only the designated PB layers", () => {
  function gains(moveId, shared = false, impact = false, element = "metal") {
    const mock = makeMockAudioContext();
    const metal = { numberOfChannels: 1, duration: 0.62 };
    const charge = { numberOfChannels: 1, duration: 0.72 };
    setGameSfxBuffer(mock.context, "arena", "METAL", metal);
    setGameSfxBuffer(mock.context, "arena", "beam_charge", charge);
    const engine = shared ? createCombatMoveAudioEngine({ getOutput: () => mock.output })
      : createDataArenaAudio({ bus: { output: () => mock.output } });
    try {
      engine[impact ? 'playImpact' : 'playMove']({ moveId, element, archetype: 'STREAM_BEAM', amount: 16 });
      const gain = buffer => mock.events.bufferSources.find(s => s.buffer === buffer)?.destination.gain.value;
      assert.ok(mock.events.osc > 0);
      return { metal: gain(metal), charge: gain(charge) };
    } finally { engine.dispose(); }
  }
  const charge = (id, shared) => gains(id, shared, false, 'wood').charge;
  assert.ok(Math.abs(charge('pb-223', false) / charge('pb-223', true) - 0.16) < 1e-6);
  assert.equal(charge('pb-266', false), charge('pb-266', true));
  for (const id of ['032','037','087','102','116','196','057','119','229','276','293','239','024']) {
    const moveId = 'pb-' + id;
    for (const impact of [false, true]) {
      const base = gains(moveId, true, impact), arena = gains(moveId, false, impact);
      assert.ok(arena.metal > 0);
      const ratio = arena.metal / base.metal;
      if (['024', '239'].includes(id)) assert.equal(ratio, 1);
      else if (['276', '293'].includes(id)) assert.ok(ratio > 0.3 && ratio < 0.5);
      else assert.ok(ratio > 0.05 && ratio < 0.25);
      if (impact) assert.equal(arena.charge, undefined);
      else if (id === '102' || id === '119') assert.ok(arena.charge > 0 && arena.charge <= base.charge * 0.51);
      else assert.equal(arena.charge, base.charge);
    }
  }
});

test("PB fire contacts separate the finisher from the combo count and keep a ground cue on misses", () => {
  const contact = { moveId: "pb-060", actionId: 4, instanceId: 17, final: false };
  const burst = { ...contact, type: "ZONE_BURST" };
  const calls = [];
  const audio = { playImpact(options) { calls.push(options); return true; } };
  const impact = playRelayImpact(audio, { contact }, { amount: 4, combo: 12 });
  assert.equal(calls.at(-1).tier, null);
  assert.equal(meteorHasImpact(burst, impact), true);
  for (const variant of [{ instanceId: 18 }, { actionId: 7 }, { moveId: "pb-084" }]) {
    assert.equal(meteorHasImpact({ ...burst, ...variant }, impact), false);
  }
  assert.equal(meteorHasImpact(burst, null), false);
  assert.equal(playRelayImpact({ playImpact: () => false }, { contact }, {}), null);
  assert.equal(playRelayImpact(audio, { contact }, { guarded: true }), null);
  for (const moveId of ["pb-060", "pb-193"]) {
    playRelayImpact(audio, { contact: { ...contact, moveId, final: true } }, { amount: 5, combo: 1 });
    assert.equal(calls.at(-1).tier, "heavy");
    assert.equal(calls.at(-1).moveId, moveId);
  }
  const options = { amount: 16, guarded: false };
  playRelayImpact(audio, { contact: { moveId: "pb-021", final: true } }, options);
  assert.equal(calls.at(-1), options);
});

test("Only the two Data Arena fire chains fade their samples early, on the audio clock", () => {
  for (const [moveId, final, duration, shared] of [
    ["pb-060", false, 0.15], ["pb-193", false, 0.23],
    ["pb-060", true, 0.46], ["pb-193", true, 0.46],
    ["pb-021", true, null], ["pb-060", true, null, true], ["pb-193", false, null, true]
  ]) {
    const mock = makeMockAudioContext(), fire = { numberOfChannels: 1, duration: 0.62 };
    setGameSfxBuffer(mock.context, "arena", "FIRE", fire);
    const engine = shared ? createCombatMoveAudioEngine({ getOutput: () => mock.output })
      : createDataArenaAudio({ bus: { output: () => mock.output } });
    try {
      assert.ok(engine.playImpact({ moveId, element: "fire", amount: 12, final, pan: 0.25 }));
      const source = mock.events.bufferSources.find(s => s.buffer === fire);
      assert.ok(source);
      if (duration === null) {
        assert.equal(source.stoppedAt, undefined);
        continue;
      }
      assert.ok(Math.abs(source.stoppedAt - source.startedAt - duration) < 1e-6);
      assert.ok(mock.events.ramps.some(r => r.v === 0 && r.t === source.stoppedAt));
      assert.ok(source.disconnected && source.destination.disconnected);
    } finally { engine.dispose(); }
  }
});

test("Arena chains shorten early hits and preserve the confirmed final sample", () => {
  for (const [moveId, element, early, finish] of [
    ["pb-049", "MOON", 0.105, 0.34],
    ["pb-209", "MOON", 0.090, 0.39],
    ["pb-010", "WATER", 0.085, 0.31],
    ["pb-312", "WATER", 0.115, 0.37],
    ["pb-223", "WOOD", 0.068, 0.26]
  ]) {
    for (const final of [false, true]) {
      const mock = makeMockAudioContext(), sample = { numberOfChannels: 1, duration: 0.62 };
      setGameSfxBuffer(mock.context, "arena", element, sample);
      const engine = createDataArenaAudio({ bus: { output: () => mock.output } });
      try {
        playRelayImpact(engine, { contact: { moveId, final } }, { amount: 4, combo: final ? 1 : 9 });
        const source = mock.events.bufferSources.find(s => s.buffer === sample);
        assert.ok(source, moveId);
        assert.ok(Math.abs(source.stoppedAt - source.startedAt - (final ? finish : early)) < 1e-6);
      } finally { engine.dispose(); }
    }
  }
});

test("damage and skill notifications share one contact, with a modifier per side and step", () => {
  const hit = {type:"RIVAL_HIT", contact:{moveId:"pb-006"}, t:2};
  const incoming = {type:"PLAYER_HIT", contact:{moveId:"pb-035"}, t:2};
  const skill = {type:"SKILL_HIT", contact:hit.contact, t:2};
  const frame = relayAudioFrame([hit, {type:"EFFECTIVE", target:"rival", t:2, mult:2}, skill, incoming,
    {type:"EFFECTIVE", target:"player", t:2, mult:0.5}]);
  assert.equal(frame.contacts.has(skill.contact), true);
  assert.equal(frame.contacts.has({...skill.contact}), false);
  assert.equal(frame.modifiers.get(hit), "super");
  assert.equal(frame.modifiers.get(incoming), "resist");
  assert.equal(relayAudioFrame([incoming, {type:"EFFECTIVE",target:"player",t:3,mult:2}]).modifiers.size,0);
});

test("native status changes have one sound on entry, no refresh or double receipt", () => {
  const tracker = createBattleFxEventTracker();
  const step = (code, history=[]) => tracker.consume({combatants:[{slot:0, present:true, hp:{current:60,maximum:100},status:{code}}],
    nativeLifecycle:{reactions:{history}}}).filter(e=>e.type.startsWith("STATUS"));
  step(0);
  for (const code of [7,9,10,14]) {
    assert.deepEqual(step(code).map(e=>e.code),[code]);
    assert.deepEqual(step(code),[]);
  }
  assert.deepEqual(step(1,[{slot:0,type:"STATUS_APPLIED",code:1,frame:9}]).map(e=>e.type),["STATUS"]);
  assert.deepEqual(step(0),[]);
  assert.deepEqual([7,9,10,14].map(statusCueFor),["poison","sleep","shockArc","burn"]);
  for (let i=1;i<=14;i++) assert.ok(statusCueFor(i));
  assert.equal(statusCueFor(0),null);
});

test("failed samples back off, then retry on demand without replaying a stale request", async () => {
  const {output,events} = makeMockAudioContext();
  let requests=0, ms=0;
  const bank=createGameSfxSampleBank({ now:()=>ms,baseUrl:()=>"http://localhost/",
    fetchImpl:()=>async()=>({ok:++requests>1,arrayBuffer:async()=>new ArrayBuffer(1)})});
  assert.equal(await bank.primeSample("ui","tap",output),null);
  ms=1200;
  assert.equal(await bank.primeSample("ui","tap",output),null);
  assert.equal(requests,1);
  ms=2100;
  assert.ok(await bank.primeSample("ui","tap",output));
  assert.equal(requests,2);
  assert.equal(events.bufferSources.length,0);
});

test("silent SFX cannot duck the music bus", () => {
  const {context,events} = makeMockAudioContext();
  const bus=createAudioBus({AudioContextClass:class {constructor(){return context}},eventTarget:null,levels:{sfxVolume:0}});
  bus.output("music");
  assert.equal(bus.output("sfx").duckMusic({seconds:1}),null);
  assert.equal(events.ramps.length,0);
});

test("a rare capsule shudders twice under a rising light, the crank ends on its peg, a top prize opens louder", () => {
  const listeners = {}, played = [];
  const doc = { documentElement: { dataset: {} }, addEventListener(type, fn) { listeners[type] = fn; }, removeEventListener() {} };
  installArcadeFx({ doc, sound: { play: (...cue) => { played.push(cue); return true; } }, juice: { dispose() {} } });
  const fx = (kind, detail) => { played.length = 0; listeners["cm-fx"]({ target: null, detail: { kind, ...detail } }); return played.map(([cue, at]) => typeof at === "number" ? [cue, at] : [cue]); };
  assert.deepEqual(fx("gacha-rattle", { count: 1 }), [["gachaRattle"]]);
  assert.deepEqual(fx("gacha-rattle", { count: 2 }), [["gachaRattle"], ["gachaRattle", 0.38], ["gachaRise"]]);
  assert.deepEqual(fx("gacha-crank", { ticks: [0, 100, 600] }), [["gachaRatchet", 0], ["gachaRatchet", 0.1], ["gachaRatchet", 0.6], ["gachaClunk", 0.645]]);
  for (const [rarity, open, card] of [["R", "gachaCrack", 1], ["SR", "gachaCrack", 1], ["SSR", "gachaJackpot", 2], ["UR", "gachaJackpot", 2]]) {
    assert.deepEqual(fx("gacha-crack", { rarity }), [[open]]);
    assert.equal(fx("gacha-card", { rarity }).length, card, rarity);
  }
  // The rising danger and a curse are no longer the refused key's buzz.
  assert.deepEqual([...fx("world-danger"), ...fx("world-curse"), ...fx("notice")], [["danger"], ["curse"], ["notice"]]);
  const { context, output, events } = makeMockAudioContext(), sound = new ArcadeSound(() => output);
  setGameSfxBuffer(context, "ui", "gachaRattle", { duration: 0.38 });
  sound.play("gachaRattle"); sound.play("gachaRattle", 0.38);
  assert.deepEqual(events.bufferSources.map(x => x.startedAt), [2, 2.38]);
});

test("the synthesized stand-ins keep the timing of the recordings, and a rope that snaps still shakes the view", async () => {
  // Nothing is loaded and nothing can be: the voices answer. Two shudders of four knocks, 380 ms apart.
  const { context, output } = makeMockAudioContext(), sound = new ArcadeSound(() => output), at = [];
  const create = context.createOscillator;
  context.createOscillator = () => { const voice = create.call(context), start = voice.start; voice.start = when => { at.push(+(when - context.currentTime).toFixed(3)); start?.call(voice, when); }; return voice; };
  sound.play("gachaRattle"); sound.play("gachaRattle", 0.38);
  assert.deepEqual(at, [0, 0.095, 0.19, 0.285, 0.38, 0.475, 0.57, 0.665]);
  for (const key of ["hit", "damage", "danger", "burst", "curse"]) assert.ok(UI_PREWARM_KEYS.includes(key), `${key}: the world map strikes without warning`);
  const listeners = {}, shaken = [];
  const doc = { documentElement: { dataset: {} }, addEventListener(type, fn) { listeners[type] = fn; }, removeEventListener() {} };
  installArcadeFx({ doc, sound: { play: () => true, out: () => null }, juice: { shake: (...args) => shaken.push(args), dispose() {} } });
  listeners["cm-fx"]({ target: "view", detail: { kind: "snapped" } });
  listeners["cm-fx"]({ target: "view", detail: { kind: "lasso" } });
  assert.deepEqual(shaken, [["view", 8, 300]]);
});

test("sounds that pile up are lowered, single ones keep the loudness of their recording", () => {
  const { context, output, events } = makeMockAudioContext();
  const sound = new ArcadeSound(() => output);
  for (const key of ["gachaCard", "gachaDrop", "tap"]) setGameSfxBuffer(context, "ui", key, { duration: 0.3 });
  for (const key of ["cutin", "evolve"]) setGameSfxBuffer(context, "ceremony", key, { duration: 0.6 });
  for (let i = 0; i < 10; i++) {
    sound.play("gachaCard", "SR");
    context.currentTime += 0.055;
  }
  sound.play("gachaDrop", { gain: 0.5 });
  sound.play("tap");
  playCeremonyCue("cutin", output);
  playCeremonyCue("evolve", output);
  const gains = events.bufferSources.map(source => source.destination.gain.value);
  assert.deepEqual(gains, [...Array(10).fill(0.6), 0.4, 1, 0.8, 1]);
});

const R3 = readJson("assets/production/original-game-sfx-r3/manifest.json");

test("layered r3 sounds: every route has its takes on disk, pinned, from CC0 packs, and more than one source", () => {
  const packs = new Set(R3.sourcePacks.filter(pack => pack.license === "CC0-1.0").map(pack => pack.pack));
  assert.equal(packs.size, R3.sourcePacks.length);
  const listed = new Map(R3.sounds.map(sound => [sound.src, sound]));
  assert.equal(new Set(R3.sounds.map(sound => sound.sha256)).size, R3.sounds.length, "no take is a copy of another");
  const lists = [readJson("docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json").files,
    readJson("docs/contracts/championship/WEB_BUILD_INPUTS.v1.json").publicPlaytest.files].map(rows => new Map(rows.map(row => [row.path, row.sha256])));
  let takes = 0;
  for (const [folder, names] of Object.entries(GAME_SFX_R3_TAKES)) for (const [name, count] of Object.entries(names)) {
    for (let i = 0; i < count; i += 1) {
      const src = `assets/production/original-game-sfx-r3/${folder}/${name}_${"abcd"[i]}.mp3`, sound = listed.get(src);
      assert.ok(sound, src);
      const bytes = fs.readFileSync(src);
      assert.equal(sha256(bytes), sound.sha256, src);
      assert.equal(bytes.length, sound.bytes);
      for (const list of lists) assert.equal(list.get(src), sound.sha256, `published ${src}`);
      assert.ok(sound.sources.length >= 1 && sound.sources.every(s => packs.has(s.pack) && /^[a-f0-9]{64}$/.test(s.sha256)), src);
      takes += 1;
    }
  }
  assert.equal(takes, R3.sounds.length, "nothing is published that the game cannot play");
  for (const [group, table] of Object.entries(GAME_SFX_SAMPLE_PATHS)) if (group !== "arena") {
    for (const [key, src] of Object.entries(table)) assert.ok(listed.has(src), `${group}/${key}`);
  }
  assert.equal(new Set(["cocoonCrack", "cocoonSpread", "cocoonShatter"].map(key => GAME_SFX_SAMPLE_PATHS.ceremony[key])).size, 3);
  // One crank tooth is shorter than the gap to the next.
  assert.ok(R3.sounds.filter(sound => sound.id === "gacha/ratchet").every(sound => sound.sampleFrames / sound.sampleRate < 0.1));
});

function takesBank({ random = Math.random, cacheBytes, wait = 0, mock = makeMockAudioContext(), seconds = 0.4, lead = 0 } = {}) {
  const asked = [];
  mock.context.decodeAudioData = async () => {
    const length = Math.round(48000 * seconds), data = new Float32Array(length).fill(0.5);
    data.fill(0, 0, Math.round(48000 * lead));
    return { numberOfChannels: 2, length, sampleRate: 48000, duration: seconds, getChannelData: () => data };
  };
  const bank = createGameSfxSampleBank({ random, cacheBytes, baseUrl: () => PUBLIC_PLAYTEST_HTML, fetchImpl: () => async url => {
    asked.push(new URL(url).pathname.split("/").at(-1));
    if (wait) await new Promise(done => setTimeout(done, wait));
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
  } });
  return { bank, asked, ...mock };
}
const settle = () => new Promise(done => setTimeout(done, 5));

test("a repeated sound changes its take: one more file per play, never the same take twice in a row", async () => {
  const { bank, asked, output, events } = takesBank();
  await bank.primeGroup("ui", output, { keys: ["tap"] });
  assert.deepEqual(asked, ["tap_a.mp3"], "a screen costs one file per sound");
  bank.play("ui", "tap", output); await settle();
  bank.play("ui", "tap", output); await settle();
  assert.deepEqual(asked, ["tap_a.mp3", "tap_b.mp3", "tap_c.mp3"]);
  events.bufferSources.length = 0;
  for (let i = 0; i < 40; i += 1) bank.play("ui", "tap", output);
  const heard = events.bufferSources.map(source => source.buffer);
  assert.equal(new Set(heard).size, 3);
  for (let i = 1; i < heard.length; i += 1) assert.notEqual(heard[i], heard[i - 1]);
});

test("decoder silence is skipped, a soft beginning is not", async () => {
  for (const [lead, offset] of [[0.03, 0.029], [0, undefined], [0.2, undefined]]) {
    const rig = takesBank({ lead });
    await rig.bank.primeSample("ui", "levelup", rig.output);
    const create = rig.context.createBufferSource; let from;
    rig.context.createBufferSource = () => { const source = create(); const start = source.start; source.start = (when, at) => { from = at; start.call(source, when); }; return source; };
    rig.bank.play("ui", "levelup", rig.output);
    if (offset === undefined) assert.equal(from, undefined);
    else assert.ok(Math.abs(from - offset) < 1e-6);
  }
});

test("the first press waits a moment for its file and then lets it go", async () => {
  const rig = takesBank({ wait: 5 });
  assert.ok(rig.bank.play("ui", "tap", rig.output, { late: true }), "no stand-in voice while the file is on its way");
  assert.equal(rig.events.bufferSources.length, 0);
  await new Promise(done => setTimeout(done, 25));
  assert.equal(rig.events.bufferSources.length, 1);
  const slow = takesBank({ wait: 5 }); slow.bank.play("ui", "tap", slow.output, { late: true });
  slow.context.currentTime += 0.5; await new Promise(done => setTimeout(done, 25));
  assert.equal(slow.events.bufferSources.length, 0, "never after its moment");
  const left = takesBank({ wait: 5 }); left.bank.play("ui", "tap", left.output, { late: true }).stop();
  await new Promise(done => setTimeout(done, 25));
  assert.equal(left.events.bufferSources.length, 0);
});

test("a quick series has all its takes before it starts", async () => {
  const { bank, asked, output } = takesBank();
  await bank.primeGroup("ui", output, { keys: ["gachaRatchet"], everyTake: true });
  assert.deepEqual(asked, ["ratchet_a.mp3", "ratchet_b.mp3", "ratchet_c.mp3", "ratchet_d.mp3"]);
  await bank.primeGroup("ui", output, { keys: ["gachaRatchet"], everyTake: true });
  assert.equal(asked.length, 4, "a second visit asks for nothing");
});

test("a window closed by its own key is heard once, closed by other means too", () => {
  const listeners = {}, played = [];
  const doc = { documentElement: { dataset: {} }, addEventListener(type, fn) { listeners[type] = fn; }, removeEventListener() {} };
  installArcadeFx({ doc, sound: { play: (cue) => { played.push(cue); return true; } }, juice: { dispose() {} } });
  const key = { dataset: {}, textContent: "", getAttribute: () => null, matches: selector => selector.includes(".cm-vs2-shop__close"),
    closest(selector) { return selector.includes(".cm-vs2-action") ? this : null; } };
  const close = () => listeners["cm-fx"]({ target: null, detail: { kind: "close" } });
  listeners.pointerdown({ target: key }); close();
  assert.deepEqual(played, ["back"]);
  close();
  assert.deepEqual(played, ["back", "back"], "Escape or a tap beside the window");
  listeners.click({ detail: 0, target: key }); close();
  assert.equal(played.length, 3, "Enter on the key");
});

test("the press that unlocks the page's sound is heard once it runs, a slow unlock is not", async () => {
  for (const [wait, heard] of [[0, 1], [350, 0]]) {
    const { context, output, events } = makeMockAudioContext();
    context.state = "suspended";
    context.resume = () => new Promise(done => setTimeout(() => { context.state = "running"; done(); }, wait));
    const sound = new ArcadeSound(() => output);
    setGameSfxBuffer(context, "ui", "tap", { duration: 0.1 });
    assert.equal(sound.play("tap"), false);
    sound.wake("tap");
    await new Promise(done => setTimeout(done, wait + 20));
    assert.equal(events.bufferSources.length, heard);
  }
});

const aheadBank = (fetchImpl, options) => createGameSfxSampleBank({ fetchImpl: () => fetchImpl, baseUrl: () => "https://example.test/", concurrency: 2, ...options });
const fileOf = url => url.split("/").at(-1);
/** A page whose decoder empties the bytes it is given, as browsers do. */
const strictPage = () => { const mock = makeMockAudioContext(); mock.context.decodeAudioData = async bytes => { assert.equal(bytes.byteLength, 8); structuredClone(bytes, { transfer: [bytes] }); return { numberOfChannels: 1, duration: 0.5 }; }; return mock; };

test("files fetched before there is a context are only decoded at the press; a lost or emptied one is fetched again", async () => {
  const asked = [], keys = [...FIRST_PRESS_KEYS, ...TITLE_PAGE_KEYS];
  const bank = aheadBank(async (url, init) => { asked.push([fileOf(url), init?.priority ?? "auto"]); return { ok: !url.includes("back"), arrayBuffer: async () => new ArrayBuffer(8) }; });
  await bank.fetchAhead("ui", keys);
  assert.deepEqual(asked, keys.map(key => [`${key}_a.mp3`, "low"]));
  asked.length = 0;
  await bank.fetchAhead("ui", keys);
  assert.deepEqual(asked, [], "once is enough");
  const first = strictPage(), second = strictPage();
  await Promise.all([bank.primeSample("ui", "tap", first.output), bank.primeSample("ui", "tap", second.output), bank.primeSample("ui", "back", first.output)]);
  assert.equal(bank.isReady(first.context, "ui", "tap") && bank.isReady(second.context, "ui", "tap"), true);
  assert.deepEqual(asked.map(([file]) => file).sort(), ["back_a.mp3", "tap_a.mp3"]);
  assert.equal(bank.isReady(first.context, "ui", "back"), false);
});

test("a press while the files are still coming waits for its own file, not for a free place", async () => {
  const gates = new Map(), bank = aheadBank(url => new Promise(done => gates.set(fileOf(url), () => done({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }))));
  const { context, output } = strictPage(), turn = () => new Promise(done => setTimeout(done, 0));
  void bank.fetchAhead("ui", ["tap", "hover", "toggle", "open"]);
  await turn();
  const all = ["open", "toggle", "hover", "tap"].map(key => bank.primeSample("ui", key, output));
  gates.get("tap_a.mp3")();
  await all[3];
  assert.equal(bank.isReady(context, "ui", "tap"), true, "three others are still on their way");
  for (const file of ["hover_a.mp3", "toggle_a.mp3", "open_a.mp3"]) { while (!gates.has(file)) await turn(); gates.get(file)(); }
  await Promise.all(all);
  assert.equal(bank.getStats().active + bank.getStats().queued, 0);
});

test("files that hang or fail ahead of the press give their places back, and never more than the limit come at once", async () => {
  for (const hang of [true, false]) {
    let pressed = false, running = 0, most = 0, aborted = 0;
    const bank = aheadBank(async (url, init) => {
      if (!pressed) { if (!hang) throw new TypeError("offline"); return new Promise((_, lost) => init.signal.addEventListener("abort", () => { aborted += 1; lost(init.signal.reason); })); }
      most = Math.max(most, running += 1); await new Promise(done => setTimeout(done, 1)); running -= 1;
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) };
    }, { aheadTimeoutMs: 20 });
    const { context, output } = strictPage(), coming = bank.fetchAhead("ui", FIRST_PRESS_KEYS);
    await new Promise(done => setTimeout(done, 0));
    pressed = true;
    await Promise.all([bank.primeGroup("ui", output, { keys: UI_PREWARM_KEYS }), coming]);
    assert.deepEqual(UI_PREWARM_KEYS.filter(key => !bank.isReady(context, "ui", key)), [], hang ? "hung" : "offline");
    assert.deepEqual([most, aborted], [2, hang ? 2 : 0]);
  }
});

test("the page asks for the entering key's files at once, for the rest behind its pictures, never for a sound device, and never twice", async () => {
  const kept = [globalThis.fetch, Object.getOwnPropertyDescriptor(globalThis, "location")], asked = [], names = keys => keys.map(key => `${key}_a.mp3`);
  const turn = () => new Promise(done => setTimeout(done, 5)), noDevice = () => assert.fail("no device before the press");
  const page = (readyState, getOutput) => {
    const on = {}, sound = new ArcadeSound(getOutput), view = { addEventListener: (type, run) => { on[type] = run; }, removeEventListener: type => { delete on[type]; } };
    asked.length = 0;
    return { on, sound, dispose: installArcadeFx({ doc: { readyState, addEventListener() {}, removeEventListener() {} }, view, sound, juice: { dispose() {} } }) };
  };
  globalThis.fetch = async url => { asked.push(fileOf(url)); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; };
  Object.defineProperty(globalThis, "location", { value: { href: "https://example.test/" }, configurable: true, writable: true });
  try {
    // Pressed before the pictures are there: that press asks for the rest itself.
    const phone = () => { const mock = strictPage(); mock.context.state = "suspended"; mock.context.resume = async () => { mock.context.state = "running"; }; return mock; };
    const { output, events } = phone(), early = page("interactive", () => output);
    await turn(); assert.deepEqual(asked, names(FIRST_PRESS_KEYS));
    early.sound.wake("tap"); await turn();
    assert.equal(events.bufferSources.length, 1, "heard"); assert.equal(events.osc, 0);
    early.on.load(); await turn();
    assert.ok(asked.includes("toggle_a.mp3")); assert.deepEqual(asked.filter((file, at) => asked.indexOf(file) !== at), [], "asked twice");
    early.dispose(); assert.deepEqual(early.on, {});
    // Not pressed yet when they are.
    const slow = page("interactive", noDevice);
    await turn(); assert.deepEqual(asked, names(FIRST_PRESS_KEYS));
    slow.on.load(); await turn(); assert.deepEqual(asked, names([...FIRST_PRESS_KEYS, ...TITLE_PAGE_KEYS]));
    // Installed when they are there already. The press before it used up all that had come but the partner's voice.
    const used = phone(); new ArcadeSound(() => used.output).wake("tap"); await turn();
    page("complete", noDevice); await turn();
    assert.deepEqual(asked, names([...FIRST_PRESS_KEYS, ...TITLE_PAGE_KEYS].filter(key => key !== "chirp")));
  } finally { globalThis.fetch = kept[0]; if (kept[1]) Object.defineProperty(globalThis, "location", kept[1]); else delete globalThis.location; }
});

test("the decoded cache has a ceiling, drops what was unused for longest, and a new visit loads it again", async () => {
  // 0.4 s of 48 kHz stereo is 153,600 bytes: room for three.
  const { bank, asked, output, context } = takesBank({ cacheBytes: 500_000 });
  for (const key of ["gate", "capture", "reward"]) await bank.primeSample("ceremony", key, output);
  bank.play("ceremony", "gate", output);
  await bank.primeSample("ceremony", "medal", output);
  assert.deepEqual(["gate", "capture", "reward", "medal"].map(key => Boolean(bank.getBuffer(context, "ceremony", key))), [true, false, true, true]);
  asked.length = 0;
  await bank.primeGroup("ceremony", output, { keys: ["gate", "capture"] });
  assert.deepEqual(asked, ["capture_a.mp3"]);
});

test("a gun is heard when its shot lands, and what it strikes answers", () => {
  const played = [], observe = createHuntSoundObserver(cue => played.push(cue));
  const shot = (remaining, hit) => ({ kind: "SHOT_IMPACT", remaining, hit });
  let frame = 0, ticks = 1;
  const heard = (...objects) => { played.length = 0; observe({ frame: frame += ticks, objects }); return played.slice(); };
  heard();
  assert.deepEqual(heard(shot(8, false)), ["shot"]);
  assert.deepEqual(heard(shot(7, false)), [], "the same shot, one tick later");
  assert.deepEqual(heard(shot(3, false), shot(8, true)), ["shot", "struck"], "a fast gun");
  assert.deepEqual(heard(shot(3, true), shot(8, false)), [], "painted in the middle of a tick, before the count went down");
  assert.deepEqual(heard(shot(2, true)), []);
  assert.deepEqual(heard(shot(1, true), shot(8, false)), ["shot"], "an older hit still on screen");
  assert.deepEqual(heard(), []);
  assert.deepEqual(heard(shot(8, false), shot(8, true), shot(8, false)), ["shot", "struck"], "one blast, several pellets");
  ticks = 6;
  assert.deepEqual(heard(shot(8, true)), ["shot", "struck"], "ten pictures a second: a new impact where the last one stood");
  assert.deepEqual(heard(shot(2, true)), []);
});

test("a recording that misses its moment hands over to the stand-in voice, once", async () => {
  const wait = ms => new Promise(done => setTimeout(done, ms));
  let missed = 0, stopped = 0, started = [];
  const options = { late: true, onMiss: () => { missed += 1; }, onStop: () => { stopped += 1; }, onStart: ms => started.push(ms) };
  const slow = takesBank({ wait: 260 });
  slow.bank.play("ceremony", "medal", slow.output, options);
  await wait(200); assert.deepEqual([missed, stopped, started.length], [1, 1, 0], "answered before the file came");
  await wait(120); assert.deepEqual([missed, slow.events.bufferSources.length], [1, 0]);
  const quick = takesBank({ wait: 5 });
  quick.bank.play("ceremony", "medal", quick.output, options);
  await wait(200); assert.deepEqual([missed, started], [1, [400]], "the length of the recording, not of the wait");
  const left = takesBank({ wait: 260 });
  left.bank.play("ceremony", "medal", left.output, options).stop();
  await wait(200); assert.deepEqual([missed, stopped], [1, 2], "a sound taken back has no stand-in");
  // A file that fails at once leaves the teeth of the crank where they were asked for.
  const failing = makeMockAudioContext(), waits = [];
  const broken = createGameSfxSampleBank({ baseUrl: () => PUBLIC_PLAYTEST_HTML, fetchImpl: () => async () => ({ ok: false }) });
  for (const delay of [0, 0.06, 0.38]) broken.play("ui", "gachaRatchet", failing.output, { late: true, delay, onMiss: seconds => waits.push(seconds) });
  await wait(20); assert.deepEqual(waits, [0, 0.06, 0.38]);
});

test("a big moment lowers the music for as long as its late recording really plays", async () => {
  const { context } = makeMockAudioContext(), ducks = [];
  const output = { context, destination: { connect() {} }, duckMusic: options => { ducks.push(options.seconds); return () => {}; } };
  const kept = { fetch: globalThis.fetch, location: globalThis.location };
  let answer = 5;
  globalThis.fetch = async () => { await new Promise(done => setTimeout(done, answer)); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; };
  Object.defineProperty(globalThis, "location", { value: { href: PUBLIC_PLAYTEST_HTML }, configurable: true, writable: true });
  context.decodeAudioData = async () => ({ duration: 2.7, length: 10, sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array(10).fill(1) });
  try {
    assert.ok(playCeremonyCue("medal", output)); assert.deepEqual(ducks, [], "nothing is heard yet");
    await new Promise(done => setTimeout(done, 60)); assert.deepEqual(ducks, [2.7]);
  } finally {
    globalThis.fetch = kept.fetch;
    Object.defineProperty(globalThis, "location", { value: kept.location, configurable: true, writable: true });
  }
});

test("a plain menu button clicks unless its own action was heard, and never inside a fight or a story", async () => {
  const listeners = {}, played = [];
  const doc = { documentElement: { dataset: {} }, addEventListener(type, fn) { listeners[type] = fn; }, removeEventListener() {} };
  const sound = { played: 0, play(cue) { this.played += 1; played.push(cue); return true; } };
  installArcadeFx({ doc, sound, juice: { dispose() {}, shake() {}, toast() {} } });
  const button = ({ inside = null, attrs = {}, text = "", role = null } = {}) => ({ dataset: {}, disabled: false, textContent: text,
    getAttribute: name => name === "role" ? role : attrs[name] ?? null, hasAttribute: name => name in attrs, matches: () => false,
    closest(selector) { return selector.startsWith("button") || (inside && selector.includes(inside)) ? this : null; } });
  const press = async (key, during) => { played.length = 0; listeners.click({ detail: 1, target: key }); during?.(); await settle(); return [...played]; };
  assert.deepEqual(await press(button()), ["click"]);
  assert.deepEqual(await press(button({ text: "返回" })), ["back"]);
  assert.deepEqual(await press(button({ role: "tab" })), ["toggle"]);
  assert.deepEqual(await press(button({ attrs: { "aria-pressed": "false" } })), ["toggle"]);
  assert.deepEqual(await press(button(), () => sound.play("coin")), ["coin"]);
  for (const inside of [".cm-story-vn", ".wm-hud", "[data-state='PLAY']", ".cm-opening"]) assert.deepEqual(await press(button({ inside })), [], inside);
});

test("short projectiles wind up without the beam motor, a beam fades it by the release", () => {
  for (const [archetype, count] of [["HOMING_ORB",0],["MULTI_DASH",0],["STREAM_BEAM",1]]) {
    const m=makeMockAudioContext(), motor={duration:.72};
    setGameSfxBuffer(m.context,"arena","beam_charge",motor);
    const engine=createDataArenaAudio({bus:{output:()=>m.output}});
    assert.ok(engine.playWindup({archetype,element:"fire",duration:.2}));
    const sources=m.events.bufferSources.filter(s=>s.buffer===motor);
    assert.equal(sources.length,count);
    if(count) assert.ok(Math.abs(sources[0].stoppedAt-sources[0].startedAt-.225)<1e-6);
    engine.dispose();
  }
});

test("the same element has different impact tails by contact, chain profiles win", () => {
  for(const [archetype,id,seconds] of [["MULTI_DASH","pb-193",.23],["STREAM_BEAM","pb-061",.125],
    ["HOMING_ORB","pb-035",.40],["LEAP_SLAM",null,.24]]) {
    const m=makeMockAudioContext(), fire={duration:.62};
    setGameSfxBuffer(m.context,"arena","FIRE",fire);
    const engine=createDataArenaAudio({bus:{output:()=>m.output}});
    assert.ok(engine.playImpact({archetype,element:"fire",moveId:id,amount:15}));
    const src=m.events.bufferSources.find(s=>s.buffer===fire);
    assert.ok(Math.abs(src.stoppedAt-src.startedAt-seconds)<1e-6);
    engine.dispose();
  }
});
