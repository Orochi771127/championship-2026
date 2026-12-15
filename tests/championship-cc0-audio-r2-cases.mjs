import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createHash } from "node:crypto";
import {
  GAME_SFX_LOAD_CONCURRENCY,
  GAME_SFX_SAMPLE_PATHS,
  GAME_SFX_STOP_FADE_SECONDS,
  createGameSfxSampleBank,
  setGameSfxBuffer
} from "../src/championship/presentation/gameSfxSampleBank.js";
import { createHuntSoundObserver } from "../src/championship/presentation/vs2/createHuntFieldPixiPresentation.js";
import { outputPeakCurve } from "../src/championship/presentation/audioBus.js";
import { ArcadeSound } from "../src/championship/app/ui/arcadeFx.js";
import { playCeremonyCue } from "../src/championship/presentation/ceremony/ceremonyAudio.js";
import { createHighlightAudio } from "../src/championship/presentation/highlight/highlightAudio.js";
import { playStoryVnCue } from "../src/championship/presentation/story/storyVnAudio.js";
import { createDataArenaAudio, meteorHasImpact, playRelayImpact } from "../src/championship/presentation/dataArena/dataArenaAudio.js";
import { createCombatMoveAudioEngine } from "../src/championship/presentation/combatMoveAudioEngine.js";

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
    assert.equal(allowByPath.get(sound.src), digest, `allowlist ${sound.src}`);
    assert.equal(playtestByPath.get(sound.src), digest, `web-build-inputs ${sound.src}`);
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
    baseUrl: () => "https://orochi771127.github.io/championship-2026/championship.html",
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
