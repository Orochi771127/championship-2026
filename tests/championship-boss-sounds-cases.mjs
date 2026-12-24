import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createHash } from "node:crypto";
import { BOSS_SOUNDS, bossCacheBytes, bossSoundOf, bossZoneOf, createBossSounds } from "../src/championship/presentation/dataArena/dataArenaBossSounds.js";
import { BOSS_FOLEY, createDataArenaAudio } from "../src/championship/presentation/dataArena/dataArenaAudio.js";
import { bossSound } from "../src/championship/presentation/dataArena/dataArenaBossView.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { campaignMechanic, campaignRivals } from "../src/championship/contracts/productCampaign.js";

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const NAMES = Object.keys(BOSS_SOUNDS);
const MANIFEST = readJson("assets/production/original-boss-sfx-r3/manifest.json");
const IDS = ["DUEL", "TIDE", "FOOT", "SHIELD", "FARSIGHT", "LAMP"];

function rig(mechanicId, { ready = () => true, seconds = 1 } = {}) {
  const context = { currentTime: 0 }, played = [], stops = [], primed = [];
  const bank = {
    isReady: (_context, _group, name) => ready(name),
    getBuffer: () => ({ duration: seconds }),
    primeSample: async (_group, name) => { primed.push(name); return {}; },
    play(_group, name, _output, options) {
      const voice = { name, at: context.currentTime, ...options, stop(how) { stops.push([name, how]); options.onStop(); } };
      played.push(voice);
      return voice;
    }
  };
  const boss = createBossSounds({ output: { context, destination: {} }, mechanicId, bank, random: () => 0 });
  return { boss, context, played, stops, primed, take: () => played.splice(0).map((voice) => voice.name) };
}

test("every boss sound is on disk in its takes, free to use, pinned in both lists, and nothing more is published", () => {
  const listed = new Map(MANIFEST.sounds.map((sound) => [sound.src, sound]));
  const packs = new Set(MANIFEST.sourcePacks.filter((pack) => pack.license === "CC0-1.0").map((pack) => pack.pack));
  assert.equal(packs.size, MANIFEST.sourcePacks.length);
  const web = readJson("docs/contracts/championship/WEB_BUILD_INPUTS.v1.json"), inputs = new Set(web.files);
  const lists = [readJson("docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json").files, web.publicPlaytest.files].map((rows) => new Map(rows.map((row) => [row.path, row.sha256])));
  let files = 0;
  for (const [name, takes] of Object.entries(BOSS_SOUNDS)) for (const take of "abcd".slice(0, takes)) {
    const src = `assets/production/original-boss-sfx-r3/${name}_${take}.mp3`, sound = listed.get(src);
    files += 1;
    assert.ok(sound, src);
    assert.equal(createHash("sha256").update(fs.readFileSync(src)).digest("hex"), sound.sha256, src);
    for (const list of lists) assert.equal(list.get(src), sound.sha256, `published ${src}`);
    assert.ok(inputs.has(src) && sound.sources.every((source) => packs.has(source.pack)), src);
  }
  assert.equal(listed.size, files);
});

test("each part of a blow has its own file, and the beats without a sound stay quiet", () => {
  const land = (move, part, zone) => bossSoundOf({ beat: "LAND", move, part }, zone);
  assert.deepEqual([0, 1, 2].map((part) => land("stomp", part, "b3")), ["b3-stomp-land", "b3-stomp-left", "b3-stomp-land"]);
  assert.deepEqual([0, 1, 2, 5].map((part) => land("wave", part, "b3")), ["b3-wave-land0", "b3-wave-land1", "b3-wave-land2", "b3-wave-land2"]);
  assert.deepEqual([6, 7].map((part) => land("chain", part, "b2")), ["b2-chain-land", "b2-chain-last"]);
  assert.deepEqual([0, 1].map((part) => land("wings", part, "b6")), ["c-left", "c-right"]);
  assert.equal(land("cannons", 0, "b6"), "c-gust");
  for (const beat of ["DUCK", "READY", "VOICE", "SKIP", "HOLD"]) assert.equal(bossSoundOf({ beat }, "b6"), null, beat);
  assert.equal(bossSoundOf({ beat: "LAMP", move: "snuff" }, "b6"), null);
  assert.equal(bossSoundOf({ beat: "BLOCK" }, "b1"), undefined, "no guard: the older voice may answer");
  assert.deepEqual(IDS.map(bossZoneOf), ["b1", "b2", "b3", "b4", "b5", "b6"]);
  assert.equal(bossZoneOf("KNOCK"), null);
});

test("a warning ends on its blow whatever the countdown, and stops when the blow, a kneel, a phase or a rest comes", () => {
  for (const windup of [0.5, 0.9, 1, 1.4, 2.4]) {
    const { boss, played, stops, context } = rig("DUEL", { seconds: 1.4 });
    assert.equal(boss.beat({ beat: "WARN", move: "roots", windup }), true);
    const [voice] = played, ends = (1.4 - 0.02 - voice.from) / voice.playbackRate;
    assert.ok(voice.playbackRate >= 1 && voice.playbackRate <= 1.35, `rate ${voice.playbackRate}`);
    assert.ok(Math.abs(ends - Math.min(windup, 1.38)) < 0.001, `${windup}: ends after ${ends}`);
    assert.equal(boss.warns(), true, "so the older swish before a blow stays quiet");
    context.currentTime = windup;
    assert.equal(boss.beat({ beat: "LAND", move: "roots", part: 0 }), true);
    assert.equal(boss.warns(), false);
    assert.deepEqual(stops, [["b1-roots-warn", { fade: 0.05 }]]);
    assert.equal(played.at(-1).name, "b1-roots-land");
    assert.equal(played.at(-1).at, windup, "in the frame of the blow");
  }
  for (const beat of ["KNEEL", "PHASE", "REST"]) {
    const { boss, stops } = rig("TIDE");
    boss.beat({ beat: "WARN", move: "sweep", windup: 1 }); boss.beat({ beat });
    assert.equal(stops[0][0], "b2-sweep-warn", beat);
  }
});

test("a file that is not here leaves the beat to the older voice, and is asked for", () => {
  let here = false;
  const { boss, primed, take } = rig("SHIELD", { ready: () => here });
  assert.equal(boss.answers({ beat: "PHASE" }), false);
  assert.deepEqual(primed, ["b4-phase"]);
  assert.deepEqual(take(), []);
  here = true;
  assert.equal(boss.answers({ beat: "PHASE" }), true);
  boss.beat({ beat: "PHASE" });
  assert.deepEqual(take(), ["b4-phase"]);
  assert.equal(createBossSounds({ output: null }), null);
});

test("one gatekeeper loads its own files only; the last one brings its transformation", async () => {
  for (const [i, id] of IDS.entries()) {
    const { boss, primed } = rig(id, { ready: () => false });
    const all = boss.prime();
    assert.deepEqual(primed, [`b${i + 1}-enter`], "its landing first, alone on the line");
    await all;
    const flame = primed.filter((name) => name.startsWith("c-"));
    assert.ok(primed.length > 15 && primed.every((name) => name.startsWith(`b${i + 1}-`) || flame.includes(name)), id);
    assert.deepEqual(flame.sort(), id === "LAMP" ? ["c-ash", "c-inhale", "c-leave", "c-out", "c-return", "c-tap", "c-wick"] : [], id);
    primed.length = 0;
    boss.answers({ beat: "PHASE" });
    assert.equal(primed.includes("c-break") && primed.includes("c-gust"), id === "LAMP", "its transformation comes after its first change of stance");
  }
  // Whatever takes a fight draws, both of each sound fit: nothing that was loaded is dropped before it is heard.
  const bytes = new Map();
  for (const sound of MANIFEST.sounds) { const name = sound.src.split("/").pop().slice(0, -6); bytes.set(name, [...(bytes.get(name) ?? []), sound.sampleFrames * 8].sort((a, b) => b - a).slice(0, 2)); }
  for (let zone = 1; zone <= 6; zone += 1) {
    const need = [...bytes].filter(([name]) => name.startsWith(`b${zone}-`) || (zone === 6 && name.startsWith("c-"))).flatMap(([, takes]) => takes).reduce((a, b) => a + b, 0);
    assert.ok(need < bossCacheBytes(`b${zone}`), `b${zone}: ${need}`);
  }
});

test("the gatekeeper's entrance sounds as it stands before the team, never as it falls", () => {
  const { boss, take } = rig("FOOT");
  assert.equal(boss.enter(), true);
  assert.deepEqual(take(), ["b3-enter"]);
  assert.equal(rig(null).boss.enter(), false);
  const mix = fs.readFileSync("src/championship/presentation/dataArena/dataArenaAudio.js", "utf8");
  assert.equal(mix.match(/boss\?\.enter\(/g).length, 1);
  assert.match(mix, /bossEnter: \(older=null\)=>boss\?\.enter\(older\)\?\?false/);
  for (const id of IDS) assert.ok(BOSS_FOLEY[id]?.length > 0, `${id} falls with its own weight`);
  const screen = fs.readFileSync("src/championship/app/dataArenaScreen.js", "utf8");
  assert.match(screen, /case 'RELAY_INTRO': \{\s+if \(bossStage\) \{[^}]+if\(!audio\?\.bossEnter\?\.\(older\)\) older\(\);/);
  assert.match(screen, /bossSound\(audio, event, campaign\?\.mechanic\?\.field, panOf\(event\.x\)\);/);
});

test("the arena's mix: the new sound alone when it is here, the older voices when it is not", () => {
  const calls = [], older = { play: (name) => calls.push(name), cue: (name) => calls.push(name), playWindup() { calls.push("windup"); }, playMove() { calls.push("move"); }, playLamp() { calls.push("lamp"); } };
  bossSound({ ...older, bossBeat: () => true }, { beat: "KNEEL" }, "field_bm01_01");
  assert.deepEqual(calls, []);
  bossSound({ ...older, bossBeat: () => false }, { beat: "KNEEL" }, "field_bm01_01");
  assert.deepEqual(calls, ["slam", "perfect"]);
  const output = { context: { state: "suspended", currentTime: 0 }, destination: {} }, bus = { output: () => output };
  assert.equal(createDataArenaAudio({ bus, relay: true }).bossBeat, undefined, "only a gatekeeper's stage has them");
  assert.equal(typeof createDataArenaAudio({ bus, relay: true, bossStage: true, bossId: "DUEL" }).bossBeat, "function");
  // The older swish before a blow only where no new warning leads up to it; the partner's own fallback stays the engine's.
  const mix = fs.readFileSync("src/championship/presentation/dataArena/dataArenaAudio.js", "utf8");
  assert.match(mix, /if \(stroke\.release\) return Boolean\(boss\?\.warns\(\)\) \|\| older\(\);/);
  assert.match(mix, /return 'shape' in stroke && mix\.fight\?\.play\('wallslam',\{pan:stroke\.pan,gain:\.8,fallback:older\}\) \|\| older\(\);/);
});

test("whole boss fights of the real rules: every beat has its sound in the frame it is reported", () => {
  const team = ["ember-lizard", "frost-drake", "corona-cub"], heard = new Set();
  for (let zone = 1; zone <= 6; zone += 1) for (const power of [1.1, 2.6]) {
    const mechanic = campaignMechanic(zone, 6, power > 2 ? "HARD" : "NORMAL"), { boss, context, played } = rig(mechanic.id, { seconds: 1.4 });
    const sim = createDataArenaSimulation({ seed: 31 + zone, mode: "RELAY", relayRules: "pb", moveSystem: "v2", relayArenaId: "field_bm02_01", relayMechanic: mechanic, relayRivals: campaignRivals(zone, 6),
      relayFieldControls: true, relayManualBurst: false, controlMode: "AUTO", partnerId: team[0], relayReserveId: team[1], relayThirdId: team[2], relayPlayerSide: "left", partnerPower: Object.fromEntries(team.map((id) => [id, power])) });
    let beats = 0, warned = null;
    for (let frame = 0; frame < 60 * 45; frame += 1) {
      sim.step({});
      context.currentTime = frame / 60;
      for (const event of sim.drainEvents()) {
        if (event.type !== "BOSS_BEAT") continue;
        beats += 1;
        const name = bossSoundOf(event, bossZoneOf(mechanic.id)), before = played.length;
        if (event.beat === "BLOCK" && zone < 4) continue;
        assert.notEqual(name, undefined, `${zone}: ${event.beat} ${event.move} ${event.part}`);
        assert.equal(boss.beat(event), true);
        if (played.length > before) {
          const voice = played.at(-1);
          heard.add(voice.name);
          assert.equal(voice.at, frame / 60);
          assert.ok(!voice.delay, "a blow is never planned by a clock");
          // A warning whose blow comes: they meet.
          if (event.beat === "WARN") warned = { move: event.move, ends: frame / 60 + event.windup };
          if (event.beat === "LAND" && warned?.move === event.move && !event.part) { assert.ok(Math.abs(frame / 60 - warned.ends) < 0.06, `${zone} ${event.move}: ${frame / 60 - warned.ends}`); warned = null; }
        }
        for (const voice of [...played]) if (voice.at < frame / 60 - 1.5) voice.stop({});
      }
      if (sim.getState().mode === "ENDED") break;
    }
    assert.ok(beats > 10, `zone ${zone}: ${beats} beats`);
  }
  assert.ok(heard.size > 60, `${heard.size} of ${NAMES.length}`);
});
