import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createHash } from "node:crypto";
import { MOVE_SFX_CACHE_BYTES, createMoveSounds, basicSoundKeys, fightTakes, moveSoundKeys } from "../src/championship/presentation/dataArena/dataArenaMoveSounds.js";
import { MOVE_SOUNDS } from "../src/championship/presentation/dataArena/dataArenaMoveSoundTable.js";
import { BASIC_SOUNDS, basicSoundOf } from "../src/championship/presentation/dataArena/dataArenaBasicSounds.js";
import { RELAY_ROSTER } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";
import { playMoveBlow, playRelayImpact, relayAudioFrame } from "../src/championship/presentation/dataArena/dataArenaAudio.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { RELAY_ACTION_PROFILES, RELAY_TRIAL_KIT_SIZE, relayKit } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { createGameSfxSampleBank } from "../src/championship/presentation/gameSfxSampleBank.js";

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const IDS = Object.keys(MOVE_SOUNDS);

function rig({ loaded = () => true, fresh = false } = {}) {
  const context = { currentTime: 0 }, played = [], stops = [], primed = [];
  const bank = {
    isReady: (_context, _group, key) => (loaded(key) && !(fresh && !primed.includes(key))),
    primeSample: async (_group, key) => { primed.push(key); },
    play(_group, key, _output, options) {
      if (!loaded(key)) return null;
      played.push({ key, delay: options.delay, from: options.from, gain: options.gain });
      return { stop: (how) => { stops.push([key, how]); options.onStop(); } };
    }
  };
  const moves = createMoveSounds({ output: { context, destination: {} }, bank });
  return { moves, played, stops, primed, context, take: () => played.splice(0).map((sound) => sound.key) };
}

test("the 326 moves: every sound of the table is on disk in three takes, pinned in both lists", () => {
  assert.equal(IDS.length, 326);
  const manifest = readJson("assets/production/original-move-sfx-r3/manifest.json");
  const listed = new Map(manifest.sounds.map((sound) => [sound.src, sound]));
  const packs = new Set(manifest.sourcePacks.filter((pack) => pack.license === "CC0-1.0").map((pack) => pack.pack));
  assert.equal(packs.size, manifest.sourcePacks.length);
  const web = readJson("docs/contracts/championship/WEB_BUILD_INPUTS.v1.json"), inputs = new Set(web.files);
  const lists = [readJson("docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json").files, web.publicPlaytest.files]
    .map((rows) => new Map(rows.map((row) => [row.path, row.sha256])));
  const wanted = new Set(IDS.flatMap(moveSoundKeys));
  for (const key of wanted) for (const take of "abc") {
    const src = `assets/production/original-move-sfx-r3/${key}_${take}.mp3`, sound = listed.get(src);
    assert.ok(sound, src);
    assert.equal(createHash("sha256").update(fs.readFileSync(src)).digest("hex"), sound.sha256, src);
    for (const list of lists) assert.equal(list.get(src), sound.sha256, `published ${src}`);
    assert.ok(inputs.has(src), src);
    assert.ok(sound.sources.every((source) => packs.has(source.pack)), src);
  }
  assert.equal(listed.size, wanted.size * 3, "nothing is published that the game cannot play");
});

test("the table is in order: counted blow first, times rising, a travel that fits", () => {
  for (const [id, row] of Object.entries(MOVE_SOUNDS)) {
    assert.ok(row.lead > 0, id);
    if (!row.strikes.length) { assert.equal(row.fall, undefined); continue; }
    assert.ok(row.strikes[0] > 0, id);
    for (let i = 1; i < row.strikes.length; i += 1) assert.ok(Math.abs(row.strikes[i]) > Math.abs(row.strikes[i - 1]), id);
    if (row.fly) assert.ok(row.flyLength > 0 && row.travel > -0.2, id);
  }
});

test("every move, played as its rules count it, gives one sound for each blow and closes once", () => {
  for (const [moveId, row] of Object.entries(MOVE_SOUNDS)) {
    const { moves, played, take } = rig();
    assert.equal(moves.cast({ moveId, actionId: 1, windup: 0.3 }), true, moveId);
    assert.deepEqual(take(), [`cast/${row.cast}`]);
    assert.equal(moves.release({ moveId, actionId: 1 }), true, moveId);
    if (!row.strikes.length) { assert.deepEqual(take(), [`main/${moveId}`]); assert.equal(moves.supportNow(), true); continue; }
    assert.deepEqual(take(), row.fly ? [`fly/${row.fly}`] : []);
    const rules = row.strikes.filter((time) => time > 0);
    rules.forEach((at, i) => moves.blow({ moveId, actionId: 1, at, final: i === rules.length - 1 }));
    const falls = played.filter((sound) => sound.key.startsWith("land/")).length;
    assert.equal(falls, row.fall ? 1 : 0, moveId);
    const blows = played.filter((sound) => !sound.key.startsWith("land/"));
    assert.equal(blows.length, row.strikes.length, moveId);
    assert.deepEqual(blows.map((sound) => sound.key.split("/")[0]), row.strikes.map((_, i) => (row.strikes.length > 1 && i === row.strikes.length - 1 ? "last" : "hit")), moveId);
    assert.ok(blows.every((sound) => sound.delay >= 0 && sound.delay < 2), moveId);
  }
});

test("a wind-up ends on the release, whatever its length", () => {
  const { moves, played } = rig();
  moves.cast({ moveId: "pb-004", actionId: 1, windup: 0.3 });
  moves.cast({ moveId: "pb-004", actionId: 2, windup: 0.9 });
  assert.ok(Math.abs(played[0].from - 0.25) < 1e-9 && played[0].delay === 0);
  assert.ok(Math.abs(played[1].delay - 0.35) < 1e-9 && played[1].from === 0);
});

test("two contacts at once are one blow; the same move of the other side counts for itself", () => {
  const { moves, take } = rig(), moveId = "pb-002";
  moves.blow({ moveId, actionId: 1, at: 1 });
  moves.blow({ moveId, actionId: 1, at: 1.03 });
  moves.blow({ moveId, actionId: 2, at: 1.03 });
  assert.deepEqual(take(), [`hit/${moveId}`, `hit/${moveId}`]);
  moves.blow({ moveId, actionId: 1, at: 1.5, final: true });
  assert.deepEqual(take(), [`last/${moveId}`]);
});

test("the water jet sounds until its second blow and a little longer, a broken cast stops at once", () => {
  const { moves, stops } = rig(), moveId = "pb-138";
  moves.cast({ moveId, actionId: 1, windup: 0.3 });
  moves.release({ moveId, actionId: 1 });
  moves.blow({ moveId, actionId: 1, at: 1 });
  assert.equal(stops.length, 0);
  moves.blow({ moveId, actionId: 1, at: 1.5, final: true });
  assert.deepEqual(stops, [["fly/water-jet-125", { after: 0.37, fade: 0.12 }]]);
  moves.cast({ moveId, actionId: 2, windup: 0.3 });
  moves.interrupt({ moveId, actionId: 2 });
  assert.equal(stops.length, 2);
});

test("a beam that keeps burning closes on its true last blow", () => {
  const { moves, take } = rig(), audio = { moves }, moveId = "pb-100";
  for (let i = 0; i < 7; i += 1) playMoveBlow(audio, { t: i / 10, contact: { moveId, actionId: 1, beam: true } }, { beam: i < 6 ? "more" : "last" });
  assert.deepEqual(take(), [...Array(6).fill(`hit/${moveId}`), `last/${moveId}`]);
});

test("a guarded blow is counted but leaves the sound to the guard; a file that is not here leaves it to the engine", () => {
  const contact = { moveId: "pb-002", actionId: 1, final: false }, impacts = [];
  const own = rig(), audio = { moves: own.moves, playImpact: (options) => { impacts.push(options); return true; } };
  playRelayImpact(audio, { contact, t: 1 }, { guarded: true });
  assert.equal(impacts.length, 1);
  assert.deepEqual(own.take(), []);
  playRelayImpact(audio, { contact: { ...contact, final: true }, t: 1.6 }, { guarded: false });
  assert.equal(impacts.length, 1);
  assert.deepEqual(own.take(), ["last/pb-002"]);
  const empty = rig({ loaded: () => false }), other = { ...audio, moves: empty.moves };
  assert.equal(empty.moves.cast({ moveId: "pb-002", actionId: 3 }), false);
  assert.equal(empty.moves.release({ moveId: "pb-002", actionId: 3 }), false);
  playRelayImpact(other, { contact, t: 3 }, { guarded: false });
  assert.equal(impacts.length, 2);
  assert.equal(playMoveBlow({ moves: null }, { contact }), false);
  assert.equal(own.moves.blow({ moveId: "tackle", actionId: 9 }), false, "a move of another mode");
});

test("the bank starts inside a recording and lets it end later", async () => {
  const starts = [], stops = [], ramps = [];
  const context = { state: "running", currentTime: 2, decodeAudioData: async () => ({ duration: 1, length: 48000, numberOfChannels: 2 }),
    createGain: () => ({ connect() {}, disconnect() {}, gain: { value: 1, setValueAtTime() {}, cancelScheduledValues() {}, linearRampToValueAtTime: (_value, at) => ramps.push(at) } }),
    createBufferSource: () => ({ connect() {}, disconnect() {}, start: (...args) => starts.push(args), stop: (at) => stops.push(at) }) };
  const asked = [], bank = createGameSfxSampleBank({ baseUrl: () => "http://localhost/x.html", resolvePath: (_group, key) => `m/${key}_a.mp3`, takesOf: () => undefined,
    fetchImpl: () => async (url) => { asked.push(new URL(url).pathname); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; } });
  const output = { context, destination: {} };
  await bank.primeSample("moves", "hit/x", output);
  assert.deepEqual(asked, ["/m/hit/x_a.mp3"]);
  const voice = bank.play("moves", "hit/x", output, { from: 0.4 });
  assert.deepEqual(starts, [[2, 0.4]]);
  voice.stop({ after: 0.37, fade: 0.12 });
  assert.ok(Math.abs(ramps[0] - 2.49) < 1e-9 && Math.abs(stops[0] - 2.495) < 1e-9);
  assert.equal(bank.play("moves", "hit/x", output, { from: 1 }), null, "nothing is left of it");
});

/** One cast in the real 3v3 rules at 200 px, its events routed as the screen routes them. */
function castInRules(moveId, guarded) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", partnerId: "frost-drake", relayReserveId: "corona-cub", relayThirdId: "ember-lizard",
    controlMode: "MANUAL", seed: 5, relayRules: "pb", relayRivalDraft: false });
  for (let i = 0; i < 200; i += 1) sim.step({});
  const state = sim.getState(), me = state.player, foe = state.rivals[0];
  state.reviewPuppetRivals = true;
  for (const body of [me, foe]) Object.assign(body, { y: 480, vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, followThrough: 0, playOut: 0,
    cooldowns: {}, energy: 100, invulnerable: 0, hitstun: 0, guardTimer: 0, tagShield: 0, ccImmune: 0, maxHp: 30000 });
  Object.assign(me, { x: 520, hp: 9000 }); Object.assign(foe, { x: 720, hp: 30000 });
  sim.drainEvents();
  const { moves, played, context } = rig(), engine = [], audio = { moves, playImpact: (options) => { engine.push(options); return true; } };
  const route = (events) => {
    const frame = relayAudioFrame(events);
    for (const event of events) {
      context.currentTime = event.t;
      if (event.type === "CAST") moves.cast({ ...event, pan: 0 });
      else if (event.type === "CAST_RELEASE") moves.release({ ...event, pan: 0 });
      else if (event.type === "RIVAL_HIT") playRelayImpact(audio, event, { guarded: Boolean(event.guarded), amount: event.amount, owner: frame.owners.get(event) });
      else if ((event.type === "ZONE_BURST" || event.type === "NOVA") && event.moveId) moves.blow({ ...event, pan: 0, at: event.t });
    }
  };
  if (!sim.internals.beginCast(me, moveId, foe.x, foe.y)) return null;
  route(sim.drainEvents());
  let guards = 0;
  for (let i = 0; i < 200; i += 1) {
    if (guarded) foe.guardTimer = 1;
    sim.step({});
    const events = sim.drainEvents();
    guards += events.filter((event) => event.type === "RIVAL_HIT" && event.guarded).length;
    route(events);
  }
  return { blows: played.filter((sound) => /^(hit|last|main)/.test(sound.key)).map((sound) => sound.key), engine, guards };
}

test("cast in the real rules: a move never plays more blows than the picture shows, and never over the engine's own", () => {
  // Beams strike for as long as somebody stands in them.
  const open = new Set(["pb-100", "pb-143", "pb-317"]);
  let cast = 0, struck = 0;
  for (const [moveId, row] of Object.entries(MOVE_SOUNDS)) {
    const run = castInRules(moveId, false);
    if (!run) continue;
    cast += 1;
    assert.equal(run.engine.length, ["pb-299", "pb-318"].includes(moveId) ? 1 : 0, `${moveId}: the engine's impact plays over the move's own`);
    if (!open.has(moveId)) assert.ok(run.blows.length <= Math.max(1, row.strikes.length), `${moveId}: ${run.blows.length} of ${row.strikes.length}`);
    assert.ok(run.blows.filter((key) => key.startsWith("last/")).length <= 1, moveId);
    if (run.blows.length) struck += 1;
  }
  assert.ok(cast > 310 && struck > 280, `${cast} cast, ${struck} sounded`);
});

test("a guarded plain burst answers with the guard alone", () => {
  let guards = 0;
  for (const moveId of ["pb-084", "pb-085", "pb-096", "pb-158", "pb-244", "pb-001"]) {
    const run = castInRules(moveId, true);
    if (!run?.guards) continue;
    guards += 1;
    assert.equal(run.engine.length, run.guards, moveId);
    assert.ok(run.engine.every((options) => options.guarded));
    assert.deepEqual(run.blows, [], moveId);
  }
  assert.ok(guards >= 4, String(guards));
});

test("a hush, a new match and a fast replay", () => {
  const { moves, played, take } = rig();
  moves.cast({ moveId: "pb-004", actionId: 1, windup: 0.3 }); moves.release({ moveId: "pb-004", actionId: 1 }); take();
  moves.cast({ moveId: "pb-004", actionId: 1, windup: 0.3 }); moves.release({ moveId: "pb-004", actionId: 1 });
  assert.equal(take().length, 2, "the same action number in the next match");
  moves.hush(true);
  assert.equal(moves.blow({ moveId: "pb-004", actionId: 1, at: 1 }), true);
  assert.equal(moves.getDiagnostics().voices, 0); assert.deepEqual(take(), []);
  moves.hush(false); moves.setPace(2);
  moves.blow({ moveId: "pb-003", actionId: 2, at: 2, final: true });
  assert.ok(Math.abs(played[1].delay - 0.05) < 1e-9, "a drawn blow comes twice as soon");
});

test("the field's moves load once, and again when somebody else steps in", () => {
  const { moves, primed } = rig({ fresh: true }), kit = (...ids) => ({ moves: ids }), mine = kit("pb-001"), foe = kit("pb-002");
  moves.primeField({ player: { kit: mine }, rivals: [{ active: true, kit: foe }] });
  const first = primed.length;
  assert.ok(primed.includes("hit/pb-001") && primed.includes("last/pb-002"));
  moves.primeField({ player: { kit: mine }, rivals: [{ active: true, kit: foe }] });
  assert.equal(primed.length, first);
  moves.primeField({ player: { kit: kit("pb-003") }, rivals: [{ active: true, kit: foe }] });
  assert.ok(primed.includes("hit/pb-003"));
  moves.primeField(undefined);
});

test("a basic attack borrows an approved move of the fighter's element: wind-up, travel, one light blow for each contact", () => {
  const kinds = new Set(Object.values(RELAY_ACTION_PROFILES).map((profile) => profile.basic)), elements = new Set(RELAY_ROSTER.map((one) => one.element10));
  assert.deepEqual([...kinds].sort(), Object.keys(BASIC_SOUNDS).sort());
  assert.equal(elements.size, 10);
  for (const moveId of kinds) for (const element of elements) {
    const [id, trim] = basicSoundOf(moveId, element), [hit, cast, fly] = basicSoundKeys(moveId, element), { moves, played, take, stops, context } = rig();
    assert.ok(Object.hasOwn(BASIC_SOUNDS[moveId], element.toLowerCase()) && trim <= 1 && trim >= -10, `${moveId} ${element}`);
    assert.ok(MOVE_SOUNDS[id].cast.startsWith(element.toLowerCase()), `${moveId} ${element} ${id}`);
    assert.equal(moves.cast({ moveId, actionId: 1, windup: 0.3, element }), true);
    assert.equal(moves.release({ moveId, actionId: 1 }), true);
    context.currentTime = 1; assert.equal(moves.blow({ moveId, actionId: 1, at: 1 }), true);
    context.currentTime = 1.02; assert.equal(moves.blow({ moveId, actionId: 1, at: 1.02, final: true }), true);
    assert.ok(played.at(-1).gain < 0.7 * 1.13, "never over a move");
    assert.deepEqual(take(), [cast, ...(fly ? [fly] : []), hit]);
    assert.ok(stops.every(([, how]) => how === undefined || how.after <= 0.6), "no long tail");
    // Shots of one breath that are seen to land apart are blows of their own, whatever the rules' clock says; a guard answers for itself.
    context.currentTime = 1.15; moves.blow({ moveId, actionId: 1, at: 1.03 }); context.currentTime = 1.4; moves.blow({ moveId, actionId: 1, at: 1.4, silent: true });
    assert.deepEqual(take(), [hit]);
  }
  const both = rig();
  both.moves.cast({ moveId: "relayRam", actionId: 1, windup: 0.3, element: "FIRE" });
  both.moves.cast({ moveId: "relayRam", actionId: 2, windup: 0.3, element: "ICE" });
  both.take();
  both.moves.blow({ moveId: "relayRam", actionId: 1, at: 1 }); both.moves.blow({ moveId: "relayRam", actionId: 2, at: 1 });
  assert.deepEqual(both.take(), [basicSoundKeys("relayRam", "FIRE")[0], basicSoundKeys("relayRam", "ICE")[0]], "each side sounds after its own fighter");
  const empty = rig({ loaded: () => false }).moves;
  for (const answer of [empty.cast({ moveId: "relayRam", actionId: 1, element: "FIRE" }), empty.release({ moveId: "relayRam", actionId: 1 }), empty.blow({ moveId: "relayRam", actionId: 1 })]) assert.equal(answer, false, "the engine's voice answers");
});

test("a sound that is told to fade as it starts keeps its level until then", async () => {
  // As the browser does it: `.value` follows what was scheduled only once a block is out; setting it counts at once.
  const levels = [];
  const gain = () => { const mine = []; levels.push(mine); let value = 1; return { get value() { return value; }, set value(next) { value = next; }, setValueAtTime: (level) => mine.push(level), cancelScheduledValues() {}, linearRampToValueAtTime() {} }; };
  const context = { state: "running", currentTime: 2, decodeAudioData: async () => ({ duration: 1, length: 48000, numberOfChannels: 2 }),
    createGain: () => ({ connect() {}, disconnect() {}, gain: gain() }), createBufferSource: () => ({ connect() {}, disconnect() {}, start() {}, stop() {} }) };
  const output = { context, destination: {} }, bank = createGameSfxSampleBank({ baseUrl: () => "http://localhost/x.html", resolvePath: (_group, key) => `m/${key}_a.mp3`, takesOf: () => undefined,
    fetchImpl: () => async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }) });
  const moves = createMoveSounds({ output, bank });
  await moves.prime([["relayPunch", "WATER"]]);
  assert.equal(moves.cast({ moveId: "relayPunch", actionId: 1, windup: 0.3, element: "WATER" }), true);
  moves.release({ moveId: "relayPunch", actionId: 1 }); moves.blow({ moveId: "relayPunch", actionId: 1, at: 1 });
  assert.equal(levels.length, 3, "wind-up, travel, blow");
  for (const mine of levels) assert.ok(mine.length >= 2 && mine[0] < 0.7 && mine.every((level) => level === mine[0]), JSON.stringify(levels));
});

test("a basic attack answers for its own late receipt, and leaves a file that is gone to the engine", () => {
  let here = true;
  const { moves, take } = rig({ loaded: () => here }), blow = { moveId: "relayShot", actionId: 4 };
  assert.equal(moves.covers("relayShot"), false);
  moves.cast({ ...blow, windup: 0.3, element: "FIRE" }); moves.release(blow);
  assert.equal(moves.covers("relayShot"), true, "SKILL_HIT and RIVAL_HIT of one shot are one sound");
  assert.equal(moves.covers("relayRam"), false);
  take(); here = false;
  assert.equal(moves.blow({ ...blow, at: 1 }), false);
  assert.equal(moves.blow({ ...blow, at: 1, silent: true }), true, "a guard answers for itself");
});

test("the weather an attack brings is heard in the attack; weather from elsewhere keeps its own voice", () => {
  const { moves, context } = rig(), id = "pb-084";
  context.currentTime = 5;
  assert.equal(moves.spokeNow(), false);
  moves.cast({ moveId: id, actionId: 1, windup: 0.3 });
  assert.equal(moves.spokeNow(), false, "a wind-up is no answer yet");
  moves.release({ moveId: id, actionId: 1 });
  assert.equal(moves.spokeNow() && !moves.supportNow(), true);
  context.currentTime = 6; assert.equal(moves.spokeNow(), false);
  moves.blow({ moveId: id, actionId: 1, at: 6 }); assert.equal(moves.spokeNow(), true);
  const empty = rig({ loaded: () => false }); empty.context.currentTime = 5;
  empty.moves.release({ moveId: "pb-001", actionId: 1 }); empty.moves.blow({ moveId: id, actionId: 2, at: 5 });
  assert.equal(empty.moves.spokeNow(), false, "nothing was heard: the engine answers");
  const screen = fs.readFileSync("src/championship/app/dataArenaScreen.js", "utf8");
  assert.match(screen, /case 'WEATHER_START': if \(!ownSupport\(\) && !audio\?\.moves\?\.spokeNow\(\)\)/);
});

test("a winged fighter's stroke is the recording of the wing moves; without it the engine answers", () => {
  const { moves, take } = rig(), empty = rig({ loaded: () => false });
  assert.equal(moves.wing({ pan: 0.2 }), true);
  assert.deepEqual(take(), ["cast/wind-wing-20"]);
  assert.equal(empty.moves.wing(), false);
});

test("a long fight of any pair stays in the cache: every blow is ready, nothing is fetched twice", async () => {
  const frames = new Map(readJson("assets/production/original-move-sfx-r3/manifest.json").sounds.map((sound) => [sound.src, sound.sampleFrames]));
  const pool = Array.from({ length: 232 }, (_, i) => `relay-species-${String(i + 1).padStart(3, "0")}`)
    .map((id) => { try { return { ...relayKit(id, undefined, RELAY_TRIAL_KIT_SIZE), basic: [RELAY_ACTION_PROFILES[id].basic, RELAY_ROSTER.find((one) => one.id === id).element10] }; } catch { return null; } }).filter((kit) => kit?.moves?.length);
  let seed = 7, refetched = 0, casts = 0, missed = 0, most = 0;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let pair = 0; pair < 60; pair += 1) {
    const asked = [], held = new Map();
    const node = () => ({ connect() {}, disconnect() {}, start() { queueMicrotask(() => this.onended?.()); }, stop() {}, gain: { value: 1, setValueAtTime() {} } });
    const context = { state: "running", currentTime: 0, createGain: node, createBufferSource: node,
      decodeAudioData: async (bytes) => ({ duration: held.get(bytes) / 48000, length: held.get(bytes), numberOfChannels: 2 }) };
    const output = { context, destination: {} };
    const bank = createGameSfxSampleBank({ random, cacheBytes: MOVE_SFX_CACHE_BYTES, baseUrl: () => "http://localhost/x.html", takesOf: fightTakes(random),
      resolvePath: (_group, key) => `assets/production/original-move-sfx-r3/${key}_a.mp3`,
      fetchImpl: () => async (url) => { const src = new URL(url).pathname.slice(1), bytes = new ArrayBuffer(8); held.set(bytes, frames.get(src)); asked.push(src); return { ok: true, arrayBuffer: async () => bytes }; } });
    const moves = createMoveSounds({ output, bank }), kits = [0, 1].map(() => pool[Math.floor(random() * pool.length)]);
    const ids = kits.flatMap((kit) => [...kit.moves, kit.ultimate]).filter(Boolean);
    moves.primeField({ player: { kit: kits[0] }, rivals: [{ active: true, kit: kits[1] }] }, kits.map((kit) => kit.basic));
    await new Promise((done) => setTimeout(done, 2));
    for (let i = 1; i <= 60; i += 1) {
      const moveId = ids[Math.floor(random() * ids.length)], strikes = MOVE_SOUNDS[moveId]?.strikes.filter((time) => time > 0) ?? [];
      if (!MOVE_SOUNDS[moveId]) continue;
      context.currentTime = i * 4; casts += 1;
      moves.cast({ moveId, actionId: i, windup: 0.3 });
      if (!moves.covers(moveId)) missed += 1;
      moves.release({ moveId, actionId: i });
      strikes.forEach((time, k) => moves.blow({ moveId, actionId: i, at: i * 4 + time, final: k === strikes.length - 1 }));
      const [basic, element] = kits[i % 2].basic;
      if (!moves.cast({ moveId: basic, actionId: 1000 + i, windup: 0.3, element })) missed += 1;
      moves.release({ moveId: basic, actionId: 1000 + i }); moves.blow({ moveId: basic, actionId: 1000 + i, at: i * 4 + 3 });
      await new Promise((done) => setImmediate(done));
    }
    refetched += asked.length - new Set(asked).size;
    most = Math.max(most, [...new Set(asked)].reduce((sum, src) => sum + frames.get(src) * 8, 0));
  }
  console.log(`${casts} casts, ${missed} not ready, ${refetched} fetched again, largest pair ${(most / 1048576).toFixed(1)} MB`);
  assert.ok(casts > 3000);
  assert.equal(missed, 0);
  assert.ok(refetched < casts * 0.05, String(refetched));
});
