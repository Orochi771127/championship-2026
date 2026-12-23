import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createHash } from "node:crypto";
import { FIGHT_HALO_KEYS, FIGHT_SFX_CACHE_BYTES, FIGHT_SOUNDS, FIGHT_START_KEYS, createFightSounds, drawFightTakes, fightSoundOf, sceneSoundOf } from "../src/championship/presentation/dataArena/dataArenaFightSounds.js";
import { createDataArenaAudio, playRelayImpact } from "../src/championship/presentation/dataArena/dataArenaAudio.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { createGameSfxSampleBank } from "../src/championship/presentation/gameSfxSampleBank.js";

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const NAMES = Object.keys(FIGHT_SOUNDS);
const MANIFEST = readJson("assets/production/original-fight-sfx-r3/manifest.json");

function rig({ loaded = () => true } = {}) {
  const context = { currentTime: 0 }, played = [], stops = [], primed = [];
  const bank = {
    primeSample: async (_group, name) => { primed.push(name); },
    play(_group, name, _output, options) {
      if (!loaded(name)) return null;
      played.push({ name, gain: options.gain });
      const entry = { stop: (how) => { stops.push([name, how]); options.onStop(); }, end: options.onStop, miss: () => { options.onStop(); options.onMiss(); } };
      played.at(-1).voice = entry;
      return entry;
    }
  };
  const fight = createFightSounds({ output: { context, destination: {} }, bank, random: () => 0 });
  return { fight, played, stops, primed, context, take: () => played.splice(0).map((sound) => sound.name) };
}

test("every fight sound is on disk in its takes, free to use, pinned in both lists, and nothing more is published", () => {
  const listed = new Map(MANIFEST.sounds.map((sound) => [sound.src, sound]));
  const packs = new Set(MANIFEST.sourcePacks.filter((pack) => pack.license === "CC0-1.0").map((pack) => pack.pack));
  assert.equal(packs.size, MANIFEST.sourcePacks.length);
  const web = readJson("docs/contracts/championship/WEB_BUILD_INPUTS.v1.json"), inputs = new Set(web.files);
  const lists = [readJson("docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json").files, web.publicPlaytest.files].map((rows) => new Map(rows.map((row) => [row.path, row.sha256])));
  let files = 0;
  for (const [name, [onDisk, used, gap]] of Object.entries(FIGHT_SOUNDS)) {
    assert.ok(used >= 1 && used <= onDisk && gap > 0, name);
    for (const take of "abcd".slice(0, onDisk)) {
      const src = `assets/production/original-fight-sfx-r3/${name}_${take}.mp3`, sound = listed.get(src);
      files += 1;
      assert.ok(sound, src);
      assert.equal(createHash("sha256").update(fs.readFileSync(src)).digest("hex"), sound.sha256, src);
      for (const list of lists) assert.equal(list.get(src), sound.sha256, `published ${src}`);
      assert.ok(inputs.has(src) && sound.sources.every((source) => packs.has(source.pack)), src);
    }
  }
  assert.equal(listed.size, files);
  for (const name of [...FIGHT_START_KEYS, ...FIGHT_HALO_KEYS]) assert.ok(NAMES.includes(name), name);
});

test("each event of the rules has the sound the Owner heard for it", () => {
  const cases = { guard: { type: "GUARD_START" }, chain2: { type: "CHAIN", count: 2 }, chain4: { type: "CHAIN", count: 9 }, ultimate: { type: "ULT_CAST", team: "player" }, ultimatefoe: { type: "ULT_CAST", team: "rival" },
    burstgo: { type: "BURST", side: "player" }, burstfoe: { type: "BURST", side: "rival" }, burstready: { type: "BURST_READY", side: "player" }, down: { type: "PLAYER_DOWN" }, ko: { type: "RIVAL_KO" },
    root: { type: "STATUS", status: "ROOT" }, freeze: { type: "STATUS", status: "FREEZE" }, twister: { type: "ZONE_TRANSFORM", kind: "FIRE_TORNADO" }, wake: { type: "STATUS_REACT", kind: "WAKE_SLAP" }, steam: { type: "SURFACE_REACT", kind: "ICE_MELT" } };
  for (const [name, event] of Object.entries(cases)) assert.equal(fightSoundOf(event), name);
  assert.equal(fightSoundOf({ type: "BURST_READY", side: "rival" }), null);
  assert.equal(fightSoundOf({ type: "BOSS_SPAWN" }), null, "a boss keeps its own");
  assert.deepEqual(["surge", "capture", "burst", "haloRing0", "haloRing4", "haloPillar", "wing", undefined].map(sceneSoundOf), ["throwin", "landin", "burstboom", "halo1", "halo5", "pillar", null, null]);
  // Every reaction with a name on the screen.
  const text = fs.readFileSync("src/championship/text/dataArenaText.js", "utf8");
  const kinds = new Set([...text.matchAll(/"react\.([A-Z_]+)"/g)].map((match) => match[1]));
  assert.ok(kinds.size > 25);
  for (const kind of kinds) assert.ok(NAMES.includes(fightSoundOf({ type: "SURFACE_REACT", kind })), kind);
  // Every sound can be reached by an event or a beat of the scene.
  const source = fs.readFileSync("src/championship/presentation/dataArena/dataArenaFightSounds.js", "utf8").split("const REACTIONS")[1];
  for (const name of NAMES) assert.ok(source.includes(`"${name}"`) || /^(chain|halo)\d$/.test(name), name);
});

test("one moment is one sound: repeats too close stay quiet, and never wake the old voice", () => {
  const { fight, context, take } = rig(), old = [];
  assert.equal(fight.answer({ type: "GUARD_BLOCK" }, 0), true);
  const audio = { fight, moves: null, playImpact: (options) => { old.push(options); return true; } };
  assert.equal(playRelayImpact(audio, { contact: { moveId: "pb-002", actionId: 1 }, t: 1 }, { guarded: true, amount: 5 }), null);
  assert.deepEqual(take(), ["block"]); assert.deepEqual(old, []);
  context.currentTime = 1;
  playRelayImpact(audio, { contact: { moveId: "pb-002", actionId: 1 }, t: 2 }, { guarded: true, amount: 5 });
  assert.deepEqual(take(), ["block"]);
  fight.answer({ type: "RELAY_SWITCH" }); fight.answer({ type: "RELAY_TAG_BURST" });
  assert.deepEqual(take(), ["landin"], "the landing and its shockwave");
  assert.equal(fight.answer({ type: "ROUND_WON" }), false, "not one of these sounds");
});

test("a file that is not here leaves the moment to the engine's older voice, also when it comes too late", () => {
  const none = rig({ loaded: () => false }), old = [];
  assert.equal(none.fight.answer({ type: "DASH" }), false);
  playRelayImpact({ fight: none.fight, moves: null, playImpact: (options) => { old.push(options); return true; } }, { contact: null, t: 1 }, { guarded: true, amount: 5 });
  assert.equal(old.length, 1);
  const slow = rig(); let answered = 0;
  assert.equal(slow.fight.answer({ type: "CLASH" }, 0, () => { answered += 1; }), true);
  slow.played[0].voice.miss();
  assert.equal(answered, 1); assert.equal(slow.fight.getDiagnostics().voices, 0);
});

test("the burst: its files are called in time, and the wrap stops under the blast", () => {
  const { fight, stops, primed, take } = rig();
  fight.answer({ type: "BURST_READY", side: "player" });
  assert.deepEqual(primed.splice(0), ["burstgo", "burstboom"]);
  fight.rivalBurstNear(); assert.deepEqual(primed.splice(0), ["burstfoe", "burstboom"]);
  fight.answer({ type: "BURST", side: "player", tier: 2 }); fight.play(sceneSoundOf("burst"));
  assert.deepEqual(primed, ["burstboom", ...FIGHT_HALO_KEYS]);
  assert.deepEqual(take(), ["burstready", "burstgo", "burstboom"]);
  assert.deepEqual(stops, [["burstgo", { fade: 0.06 }]]);
});

test("a hush, a pause and the voice limit", () => {
  const { fight, take, stops, context } = rig();
  fight.answer({ type: "RIVAL_KO" }); fight.hush(true);
  assert.equal(stops.length, 1); take();
  assert.equal(fight.answer({ type: "DASH" }), true); assert.deepEqual(take(), []);
  fight.hush(false);
  for (const name of NAMES) fight.play(name);
  assert.equal(take().length, 12); assert.equal(fight.getDiagnostics().voices, 12);
  context.currentTime = 9; fight.stop(); assert.equal(fight.getDiagnostics().voices, 0);
  assert.equal(createFightSounds({ output: null }), null);
});

test("only the 3v3 fight has them", () => {
  const output = { context: { state: "suspended", currentTime: 0 }, destination: {} }, bus = { output: () => output };
  assert.equal(createDataArenaAudio({ bus }).fight, null);
  assert.equal(typeof createDataArenaAudio({ bus, relay: true }).fight.answer, "function");
  assert.equal(typeof createDataArenaAudio({ bus, relay: true, bossStage: true }).fight.answer, "function");
  const screen = fs.readFileSync("src/championship/app/dataArenaScreen.js", "utf8");
  assert.match(screen, /createDataArenaAudio\(\{ bus: audioBus, bossStage, relay: gameMode === "RELAY" \}\)/);
  // An event that has a new sound must not call the old voice beside it.
  for (const type of ["GUARD_START", "GUARD_BLOCK", "GUARD_PARRY", "DASH", "CLASH", "RIVAL_KO", "RELAY_CHOOSE", "ULT_READY", "WALL_SLAM", "ENERGY_ORB_PICKUP"]) {
    const line = screen.split("\n").find((row) => new RegExp(`case ['"]${type}['"]:`).test(row));
    assert.match(line, /fightSound\(event, /, type);
    assert.doesNotMatch(line.replace(/fightSound\(event, \(\) => audio\?\.\w+\(/, ""), /audio\?\./, type);
  }
});

test("whole fights of the real rules: every sound is ready or on time, the memory stays under its limit", async () => {
  const frames = new Map(MANIFEST.sounds.map((sound) => [sound.src, sound.sampleFrames])), heard = new Map();
  const teams = [["frost-drake", "corona-cub", "ember-lizard"], ["ember-lizard", "frost-drake", "corona-cub"], ["corona-cub", "ember-lizard", "frost-drake"]];
  const lateNames = new Map();
  let asks = 0, late = 0, again = 0, most = 0;
  for (let round = 0; round < 6; round += 1) {
    const held = new Map(), live = new Map(), asked = [];
    let seed = 11 + round;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const node = () => ({ connect() {}, disconnect() {}, start() { queueMicrotask(() => this.onended?.()); }, stop() {}, gain: { value: 1, setValueAtTime() {} } });
    const context = { state: "running", currentTime: 0, createGain: node, createBufferSource: node,
      decodeAudioData: async (bytes) => ({ duration: frames.get(held.get(bytes)) / 48000, length: frames.get(held.get(bytes)), numberOfChannels: 2 }) };
    const drawn = drawFightTakes(random), byFirst = new Map([...drawn.values()].map((paths) => [paths[0], paths]));
    const bank = createGameSfxSampleBank({ random, cacheBytes: FIGHT_SFX_CACHE_BYTES, baseUrl: () => "http://localhost/x.html", resolvePath: (_group, name) => drawn.get(name)[0], takesOf: (path) => byFirst.get(path),
      fetchImpl: () => async (url) => { const src = new URL(url).pathname.slice(1), bytes = new ArrayBuffer(8); held.set(bytes, src); asked.push(src); return { ok: true, arrayBuffer: async () => bytes }; } });
    const output = { context, destination: {} }, fight = createFightSounds({ output, bank });
    const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: teams[round % 3][0], relayReserveId: teams[round % 3][1], relayThirdId: teams[round % 3][2], controlMode: "AUTO", seed: 100 + round, relayRules: "pb" });
    await fight.prime();
    for (let step = 0, over = false; step < 60 * 110 && !over; step += 1) {
      sim.step({});
      context.currentTime = step / 60;
      for (const event of sim.drainEvents()) {
        if (event.type === "RESULT") over = true;
        const name = fightSoundOf(event);
        if (!name) continue;
        asks += 1; heard.set(name, (heard.get(name) ?? 0) + 1);
        if (!bank.isReady(context, "fight", name)) { late += 1; lateNames.set(name, (lateNames.get(name) ?? 0) + 1); }
        assert.equal(fight.answer(event, 0), true, name);
      }
      if (step % 15 === 0) await new Promise((done) => setImmediate(done));
    }
    again += asked.length - new Set(asked).size;
    for (const src of new Set(asked)) live.set(src, frames.get(src) * 8);
    most = Math.max(most, [...live.values()].reduce((sum, bytes) => sum + bytes, 0));
    fight.stop();
  }
  console.log(`${asks} sounds of ${heard.size} kinds, ${late} not loaded yet, ${again} fetched again, a whole fight asks for ${(most / 1048576).toFixed(1)} MB`, Object.fromEntries(lateNames));
  assert.ok(asks > 250 && heard.size >= 20, `${asks} ${heard.size}`);
  assert.ok(late <= asks * 0.05, String(late));
  const start = FIGHT_START_KEYS.reduce((sum, name) => sum + Math.max(...MANIFEST.sounds.filter((sound) => sound.id === name).map((sound) => sound.sampleFrames)) * 8, 0);
  assert.ok(start < FIGHT_SFX_CACHE_BYTES * 0.85, `the start loads ${start}`);
});
