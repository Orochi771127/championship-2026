import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createHash } from "node:crypto";
import { BATTLE_COMMON_KEYS, battleDistance, battleFlightFrames, battleMoveSound, battleSoundPath, createBattleMoveSounds, drawBattleTakes, BATTLE_RULE_FPS, BATTLE_SFX_CACHE_BYTES } from "../src/championship/presentation/battleFx/battleMoveSounds.js";
import { BATTLE_MOVE_SOUNDS } from "../src/championship/presentation/battleFx/battleMoveSoundTable.js";
import { createBattleImpactAudio } from "../src/championship/presentation/battleFx/battleImpactAudio.js";
import { createBattleFxEventTracker } from "../src/championship/presentation/battleFx/battleFxEvents.js";
import { battleFxMovesOf } from "../src/championship/app/battleFxLookups.js";
import { createBattleRuntime } from "../src/championship/app/battleRuntime.js";
import { createNativeHuntIndividual } from "../src/championship/hunt/capture/nativeHuntIndividual.js";
import { nativeHuntSpeciesByIndex } from "../src/championship/hunt/capture/nativeHuntSources.js";
import { nativeIndividualProfile } from "../src/championship/raising/nativeIndividualProfile.js";

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const MANIFESTS = Object.fromEntries(["auto", "move", "fight"].map((set) => [set, readJson(`assets/production/original-${set}-sfx-r3/manifest.json`)]));
const SECONDS = new Map(Object.values(MANIFESTS).flatMap((manifest) => manifest.sounds.map((sound) => [sound.src, sound.sampleFrames / 48000])));
const MORE = ["bleed", "card", "charm", "confuse", "crit", "curse", "rage", "stone"].map((name) => `a/more/${name}`);
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** A clock the test moves, and a bank that writes down every start and stop. */
function rig({ ready = () => true, pace = 1, movesOf = () => [] } = {}) {
  const context = { currentTime: 0 }, played = [], live = [], asked = new Set(), takes = drawBattleTakes(seeded(7));
  const bank = {
    isReady: (_context, _group, key) => ready(key),
    primeSample: async (_group, key) => { asked.add(key); return {}; },
    play(_group, key, _output, options) {
      const from = options.from ?? 0, at = context.currentTime + (options.delay ?? 0);
      const voice = { key, at, from, gain: options.gain, cut: null, over: at + (SECONDS.get(takes.pathOf(key)) ?? 1) - from,
        stop() { if (!live.includes(voice)) return; live.splice(live.indexOf(voice), 1); voice.cut = context.currentTime; options.onStop(); } };
      played.push(voice); live.push(voice);
      return voice;
    }
  };
  const sounds = createBattleMoveSounds({ output: { context, destination: {} }, bank, pace: () => pace, movesOf, random: seeded(7) });
  return { sounds, context, played, asked, live, to(time) { context.currentTime = time; for (const voice of [...live]) if (voice.over <= time) voice.stop(), voice.cut = null; } };
}
/** A battle that stands still but for what a test changes. */
function stage(patch = {}) {
  const combatants = Array.from({ length: 6 }, (_, slot) => ({ slot, team: slot > 2 ? 1 : 0, present: true, down: false, engaged: false, state: 4, speciesId: null, stand: { x: slot > 2 ? 0.6 : 0.4, y: 0.5 } }));
  return { animationFrame: 0, combatants, nativeLifecycle: { active: [], timing: { pause: 0, slowdown: 0 }, normalFlow: { slots: combatants.map((_, slot) => ({ targetSlot: slot > 2 ? 0 : 3 })) } }, ...patch };
}
const hit = (frame, moveId, more = {}) => ({ type: "HIT", frame, attackerSlot: 0, slot: 3, moveId, ratio: 0.1, hpAfter: 100, ...more });
const planned = (voice, lead) => voice.at + lead - voice.from;
const find = (test) => Number(Object.keys(BATTLE_MOVE_SOUNDS).find((id) => Number(id) > 30 && test(battleMoveSound(Number(id)))));
const ULTIMATE = find((move) => move.weight === 2 && move.release === 84 && move.blows === 1 && !move.slope && move.lead === 1.4);
const OTHER = find((move) => move.weight === 2 && move.cast !== battleMoveSound(ULTIMATE).cast);
const SHOT = find((move) => move.slope > 0.3 && move.release === 84 && move.lead === 1.4);
const COMBO = find((move) => move.blows === 3 && move.last !== move.hit);

test("every move of the battle has its sounds on disk, free to use, pinned in both lists, and nothing more is published", () => {
  const records = readJson("src/data/championship/catalogs/battle-moves.r1.json").records.filter((record) => record.recordIndex > 30 && record.pointer1C);
  assert.ok(records.length > 500);
  for (const record of records) assert.ok(battleMoveSound(record.recordIndex), `move ${record.recordIndex}`);
  const listed = new Map(MANIFESTS.auto.sounds.map((sound) => [sound.src, sound])), used = new Set();
  const packs = new Set(MANIFESTS.auto.sourcePacks.filter((pack) => pack.license === "CC0-1.0").map((pack) => pack.pack));
  assert.equal(packs.size, MANIFESTS.auto.sourcePacks.length);
  for (const id of Object.keys(BATTLE_MOVE_SOUNDS)) for (const key of Object.values(battleMoveSound(Number(id))).filter((value) => /^[maf]\//.test(value))) used.add(key);
  for (const key of [...used, ...MORE]) {
    // Whatever takes a battle draws, the file is there.
    for (let seed = 1; seed < 12; seed += 1) { const takes = drawBattleTakes(seeded(seed * 7919)); for (const path of takes.takesOf(takes.pathOf(key))) assert.ok(SECONDS.has(path) && fs.existsSync(path), path); }
  }
  const web = readJson("docs/contracts/championship/WEB_BUILD_INPUTS.v1.json"), inputs = new Set(web.files);
  const lists = [readJson("docs/contracts/championship/PUBLIC_RUNTIME_ALLOWLIST.v1.json").files, web.publicPlaytest.files].map((rows) => new Map(rows.map((row) => [row.path, row.sha256])));
  for (const [src, sound] of listed) {
    const key = `a/${src.split("original-auto-sfx-r3/")[1].slice(0, -6)}`;
    assert.ok(used.has(key) || MORE.includes(key), `not used: ${src}`);
    assert.equal(createHash("sha256").update(fs.readFileSync(src)).digest("hex"), sound.sha256, src);
    for (const list of lists) assert.equal(list.get(src), sound.sha256, `published ${src}`);
    assert.ok(inputs.has(src) && sound.sources.every((source) => packs.has(source.pack)), src);
  }
  assert.equal(battleSoundPath("a/more/crit", 2), "assets/production/original-auto-sfx-r3/more/crit_c.mp3");
});

test("the wind-up ends on the blow at every playback speed, over the way a shot has to fly", () => {
  assert.equal(battleDistance({ stand: { x: 0.4, y: 0.5 } }, { stand: { x: 0.65, y: 0.5 } }), 104);
  for (const pace of [0.5, 1, 1.5, 2]) for (const [moveId, x] of [[ULTIMATE, 0.6], [SHOT, 0.45], [SHOT, 0.6], [SHOT, 0.8]]) {
    const { sounds, played, to } = rig({ pace }), view = stage(), move = battleMoveSound(moveId), rate = BATTLE_RULE_FPS * pace;
    view.combatants[3].stand = { x, y: 0.5 };
    const lands = move.release + battleFlightFrames(move, battleDistance(view.combatants[0], view.combatants[3]));
    sounds.observe([{ type: "LAUNCH", slot: 0, moveId }], { view });
    for (let frame = 1; frame <= lands; frame += 1) {
      to(frame / rate);
      view.animationFrame = frame;
      view.nativeLifecycle.active = [{ ownerSlot: 0, moveId, phase: frame >= move.release ? "PRIMARY" : "PRELUDE" }];
      sounds.observe(frame === lands ? [hit(frame, moveId)] : [], { view });
    }
    const windup = played.find((voice) => voice.key === move.cast), blow = played.find((voice) => voice.key === move.last);
    assert.ok(windup && blow, `${moveId} at ${pace}`);
    assert.ok(Math.abs(planned(windup, move.lead) - lands / rate) < 0.03, `${moveId} at ${pace}: ${planned(windup, move.lead) - lands / rate}`);
    assert.equal(blow.at, lands / rate, "in the frame of the blow");
    assert.equal(windup.cut, null, "nothing cuts a wind-up that was planned right");
  }
  assert.ok(battleFlightFrames(battleMoveSound(SHOT), 200) > battleFlightFrames(battleMoveSound(SHOT), 80) + 20);
});

test("whatever holds the caster holds its wind-up: an evolution, an ultimate of someone else, a hit it takes, the pause of a hit", () => {
  const holds = {
    evolution: { frames: 0, set() {}, clear() {} },
    ultimate: { frames: 60, set(view, events) { view.combatants[4].engaged = true; events.push({ type: "LAUNCH", slot: 4, moveId: OTHER }); }, clear(view) { view.combatants[4].engaged = false; } },
    thrown: { frames: 60, set(view) { view.combatants[0].state = 23; }, clear(view) { view.combatants[0].state = 4; } },
    pause: { frames: 60, set(view) { view.nativeLifecycle.timing.pause = 61; }, clear(view) { view.nativeLifecycle.timing.pause = 0; }, each(view) { view.nativeLifecycle.timing.pause -= 1; } }
  };
  for (const [name, hold] of Object.entries(holds)) {
    const { sounds, played, to } = rig(), view = stage(), moveId = ULTIMATE, move = battleMoveSound(moveId);
    let frame = 0, time = 0, own = 0;
    const draw = (events = []) => { to(time += 1 / BATTLE_RULE_FPS); view.animationFrame = frame; sounds.observe(events, { view }); };
    view.nativeLifecycle.active = [{ ownerSlot: 0, moveId, phase: "PRELUDE" }];
    draw([{ type: "LAUNCH", slot: 0, moveId }]);
    while (own < 60) { frame += 1; own += 1; draw(); }
    const events = [];
    hold.set(view, events);
    // The hold begins with the next frame; this one still ran.
    frame += 1; own += 1; draw(events);
    for (let i = 0; i < 60; i += 1) { if (hold.frames) frame += 1; hold.each?.(view); draw(); }
    const running = played.filter((voice) => voice.key === move.cast);
    assert.equal(running.length, 1, name);
    assert.notEqual(running[0].cut, null, `${name}: the wind-up fades while its caster is held`);
    hold.clear(view);
    while (own < move.release + move.flight) { frame += 1; own += 1; if (own === move.release) view.nativeLifecycle.active = [{ ownerSlot: 0, moveId, phase: "PRIMARY" }]; draw(own === move.release + move.flight ? [hit(frame, moveId)] : []); }
    const again = played.filter((voice) => voice.key === move.cast).at(-1), blow = played.findLast((voice) => voice.key === move.last);
    assert.notEqual(again, running[0], `${name}: it comes again before the blow`);
    assert.ok(Math.abs(planned(again, move.lead) - time) < 0.06, `${name}: ends ${planned(again, move.lead) - time}`);
    assert.equal(blow.at, time, name);
  }
  // A caster that falls takes it away for good.
  const { sounds, played, to } = rig(), view = stage();
  sounds.observe([{ type: "LAUNCH", slot: 0, moveId: ULTIMATE }], { view });
  for (let frame = 1; frame < 90; frame += 1) { to(frame / 60); view.animationFrame = frame; if (frame === 40) view.combatants[0].down = true; sounds.observe([], { view }); }
  assert.equal(played.filter((voice) => voice.key.includes("/cast/")).length, 1);
  assert.notEqual(played.find((voice) => voice.key.includes("/cast/")).cut, null);
});

test("a combo is one sound for each blow, the last one closes, and one blow over many bodies is one sound", () => {
  const { sounds, played, to } = rig(), view = stage(), move = battleMoveSound(COMBO), heard = () => played.filter((voice) => voice.key === move.hit || voice.key === move.last);
  sounds.observe([{ type: "LAUNCH", slot: 0, moveId: COMBO }], { view });
  for (const [index, frame] of [90, 100, 110].entries()) {
    to(frame / 60); view.animationFrame = frame;
    const events = [3, 4, 5].map((slot) => hit(frame, COMBO, { slot, sound: slot === 5 ? {} : false }));
    assert.equal([...sounds.observe(events, { view })].length, 3, "all three bodies have their sound");
    to((frame + 2) / 60); view.animationFrame = frame + 2;
    assert.equal(sounds.observe([hit(frame + 2, COMBO)], { view }).size, 1, "two frames later is the same blow");
    assert.equal(heard().length, index + 1);
  }
  assert.deepEqual(heard().map((voice) => voice.key), [move.hit, move.hit, move.last]);
  assert.deepEqual(heard().map((voice) => voice.at), [90, 100, 110].map((frame) => frame / 60));
  // A blow that fells its target closes, however many were to come.
  const second = rig(), other = stage();
  second.sounds.observe([{ type: "LAUNCH", slot: 0, moveId: COMBO }], { view: other });
  second.sounds.observe([hit(20, COMBO, { hpAfter: 0 })], { view: other });
  assert.equal(second.played.at(-1).key, move.last);
});

test("a sound that is not here yet leaves its event to the older voice; one that is here never sounds twice", () => {
  const view = stage(), all = [{ type: "LAUNCH", slot: 0, moveId: ULTIMATE }, hit(1, ULTIMATE), hit(1, null, { attackerSlot: null }), { type: "KO", slot: 3 }, { type: "STATUS", slot: 3, code: 1 }];
  const cold = rig({ ready: () => false });
  assert.equal(cold.sounds.observe(all, { view }).size, 0);
  assert.equal(cold.played.length, 0);
  assert.ok(cold.asked.has(battleMoveSound(ULTIMATE).last), "and is asked for");
  const audio = createBattleImpactAudio({ getOutput: () => null });
  assert.equal(audio.observe([], {}), null, "without `begin` only the older voice");
  assert.equal(audio.playSupport("skillCard"), false);
  // The battle asks for the recordings first, and for the older sample layer only when they cannot be had.
  const app = fs.readFileSync("src/championship/app/main.js", "utf8");
  assert.equal(app.match(/mountBattleAudioPresentation\(/g).length, 1);
  assert.match(app, /void \(layered\?layered\.then\(here=>here\|\|disposed\?null:olderAudio\(\)\):olderAudio\(\)\)/);
  // The layer asks for the older voice only for what is not in the set.
  const layer = fs.readFileSync("src/championship/presentation/battleFx/battleFxLayer.js", "utf8");
  const asks = layer.split("\n").filter((line) => /impactAudio\?\.play(?:Ultimate|Move|Support|Status|Ko)\?\.\(/.test(line));
  assert.ok(asks.length >= 5);
  for (const line of asks) assert.match(line, /if \(!sounded\?\.has\(event\)\) impactAudio/);
  assert.match(layer, /event\.sound !== false && !sounded\?\.has\(event\)/);
  assert.match(layer, /sounded = impactAudio\?\.observe\?\.\(events, .+\n\s+handle\(events, ctx\);/);
});

test("a launch is answered whole or left to the older voice: its wind-up and an ultimate's call", () => {
  const move = battleMoveSound(ULTIMATE), launch = { type: "LAUNCH", slot: 0, moveId: ULTIMATE };
  for (const missing of [move.cast, "f/ultimate"]) {
    const { sounds, played } = rig({ ready: (key) => key !== missing });
    assert.equal(sounds.observe([launch], { view: stage() }).size, 0, missing);
    assert.equal(played.length, 0, "nothing beside the older voice");
  }
  assert.equal(rig().sounds.observe([launch], { view: stage() }).size, 1);
});

test("the next wave starts afresh, a heal does not hide a blow, and an evolution has its sounds from the first one on", async () => {
  const { sounds, played, asked, to } = rig({ ready: (key) => !/burst|halo|pillar/.test(key) }), view = stage({ animationFrame: 2500 }), support = { type: "SUPPORT", slot: 0, receipt: { moveId: 1 } };
  assert.equal(sounds.observe([support], { view }).size, 1);
  to(10); view.animationFrame = 4;
  played.length = 0;
  assert.equal(sounds.observe([support, { type: "HEAL", slot: 0 }], { view }).size, 2);
  assert.equal(played.length, 1, "a skill of the second wave is heard");
  // A blow whose number a heal of the same tick changed.
  to(12); view.animationFrame = 100; played.length = 0;
  const blow = hit(100, null, { attackerSlot: null });
  assert.equal(sounds.observe([{ type: "MOVE_CONTACT", contact: { frame: 100, slot: 0, moveId: SHOT, targetSlot: 3, critical: true } }, blow], { view }).has(blow), true);
  assert.deepEqual(played.map((voice) => voice.key), [battleMoveSound(SHOT).last, "a/more/crit"]);
  await sounds.prime(view);
  assert.ok(asked.has("f/burstgo") && asked.has("f/burstfoe"));
  assert.equal(asked.has("f/pillar"), false);
  view.combatants[1].burst = { phase: "WRAP", form: 12, tier: 2, wrapFrame: 0 };
  sounds.observe([], { view });
  for (const key of ["f/burstboom", "f/halo1", "f/halo5", "f/pillar"]) assert.ok(asked.has(key), key);
});

test("one long drawn frame moves the wind-up by the time it cost, and by no more", () => {
  // An ultimate's cut-in took 0.33 s to make ready in the real game, in which the rules ran six frames.
  const { sounds, played, to } = rig(), move = battleMoveSound(ULTIMATE), blow = 100 + move.release;
  let time = 0, frame = 60, landed = 0;
  const look = (seconds, steps, events = []) => { to(time += seconds); frame += steps; sounds.observe(events, { view: stage({ animationFrame: frame }) }); };
  while (frame < 100) look(1 / BATTLE_RULE_FPS, 1);
  look(0, 0, [{ type: "LAUNCH", slot: 0, moveId: ULTIMATE }]);
  for (let i = 0; i < 10; i += 1) look(1 / BATTLE_RULE_FPS, 1);
  look(0.33, 6);
  while (frame < blow) look(1 / BATTLE_RULE_FPS, 1);
  landed = time;
  const windup = played.findLast((voice) => voice.key === move.cast);
  assert.ok(Math.abs(planned(windup, move.lead) - landed) < 0.05, `${(planned(windup, move.lead) - landed).toFixed(3)} s off`);
});

test("a device that stumbles all the time is measured as a slow one", () => {
  // Every fourth frame takes 0.2 s, in which the rules run six frames of twelve.
  const { sounds, played, to } = rig(), move = battleMoveSound(ULTIMATE);
  let time = 0, frame = 60, turn = 0;
  const look = (events = []) => { const long = turn++ % 4 === 3; to(time += long ? 0.2 : 1 / BATTLE_RULE_FPS); frame += long ? 6 : 1; sounds.observe(events, { view: stage({ animationFrame: frame }) }); };
  while (time < 6) look();
  const starts = [], late = [];
  for (let cast = 0; cast < 4; cast += 1) {
    look([{ type: "LAUNCH", slot: 0, moveId: ULTIMATE }]);
    const blow = frame + move.release, before = played.length;
    while (frame < blow) look();
    const windups = played.slice(before).filter((voice) => voice.key === move.cast);
    starts.push(windups.length);
    late.push(Math.abs(planned(windups.at(-1), move.lead) - time));
    look([hit(frame, ULTIMATE)]);
    while (frame < blow + 120) look();
  }
  assert.ok(Math.max(...starts) <= 3, `${starts} starts`);
  assert.ok(Math.max(...late) < 0.2, `${late.map((seconds) => seconds.toFixed(3))} s off`);
});

test("a wind-up whose rules stop in its first frame starts once more, not again and again", () => {
  const { sounds, played, to } = rig(), view = stage(), launch = { type: "LAUNCH", slot: 0, moveId: ULTIMATE }, cast = battleMoveSound(ULTIMATE).cast;
  sounds.observe([launch], { view });
  for (let i = 1; i < 240; i += 1) { to(i / 60); sounds.observe([], { view }); }
  for (let i = 1; i < 90; i += 1) { to(4 + i / 60); view.animationFrame = i; sounds.observe([], { view }); }
  assert.ok(played.filter((voice) => voice.key === cast).length <= 2, String(played.filter((voice) => voice.key === cast).length));
});

test("recordings that cannot be had leave the battle to the older layer for good", async () => {
  const context = { currentTime: 0, state: "running", decodeAudioData: async () => null }, output = { context, destination: {} };
  let here = false;
  const bank = { isReady: () => here, primeSample: async () => (here ? {} : null), play: () => ({ stop() {} }) };
  const audio = createBattleImpactAudio({ getOutput: () => output });
  const view = stage(); view.combatants[0].speciesId = "species-1";
  assert.equal(await audio.begin({ view, movesOf: () => [SHOT], pace: () => 1, bank }), false);
  here = true;
  assert.equal(audio.observe([hit(1, SHOT)], { view }), null, "the older layer hears this hit by itself");
  assert.equal(await audio.begin({ view, movesOf: () => [SHOT], pace: () => 1, bank }), true);
  assert.equal(audio.observe([hit(1, SHOT)], { view }).size, 1);
});

test("whole battles of the real rules: every blow is heard in the frame it lands, and its wind-up ends there", async () => {
  const individual = (id, species, seed) => {
    const profile = structuredClone(nativeIndividualProfile(createNativeHuntIndividual({ species: nativeHuntSpeciesByIndex(species), rng: { next: (n) => Math.floor(seeded(seed)() * (n ?? 216)) } })));
    profile.fields["050"] = profile.fields["058"] = 3000; profile.fields["054"] = profile.fields["05c"] = 900;
    return { instanceId: id, tactic: 1, nativeProfile: profile };
  };
  const ends = []; let blows = 0, most = 0, blocked = 0;
  for (const [index, [left, right]] of [[[173, 113, 161], [74, 217, 23]], [[81, 40, 120], [15, 66, 190]], [[5, 98, 150], [33, 131, 204]]].entries()) {
    const pace = [1, 2, 0.5][index], runtime = createBattleRuntime({ mode: 5, battleType: 0, seed: 21 + index, personalityPolicy: "ORIGINAL", aiPolicy: "IMPROVED_V1", castPolicy: "COMMITTED_V1", taxonomyPolicy: "TAXONOMY_V1",
      playerIndividuals: left.map((species, k) => individual(`A${k}`, species, index * 10 + k + 1)), opponentIndividuals: right.map((species, k) => individual(`B${k}`, species, index * 10 + k + 4)) });
    runtime.choosePracticeBattle({ arenaIndex: 7 });
    const source = runtime.startMatch(), tracker = createBattleFxEventTracker(), { sounds, played, live, to } = rig({ pace, movesOf: battleFxMovesOf }), launched = new Map();
    await sounds.prime(source.getView());
    let ruled = 0;
    for (let tick = 1; tick < 1800; tick += 1) {
      source.tick();
      const view = source.getView(), time = tick / BATTLE_RULE_FPS / pace, before = played.length;
      to(time);
      const events = tracker.consume(view), covered = sounds.observe(events, { view, localTeam: 0 }), now = played.slice(before);
      most = Math.max(most, live.length);
      const reports = view.nativeLifecycle.sound, dull = reports.events.filter((event) => event.id > ruled && event.soundId === 0x211 && event.moveId > 30);
      ruled = reports.emitted;
      if (dull.length && !events.some(({ type }) => type === "HEAL" || type === "HIT")) { blocked += 1; assert.ok(played.some((voice) => voice.key === "f/block" && time - voice.at < 0.1), `blocked ${dull[0].moveId}`); }
      for (const event of events) {
        if (event.type === "LAUNCH") launched.set(`${event.slot}:${event.moveId}`, { time, heard: -1 });
        if (event.type !== "HIT") continue;
        assert.ok(covered.has(event), `hit by ${event.moveId}`);
        const cast = launched.get(`${event.attackerSlot}:${event.moveId}`), move = battleMoveSound(event.moveId);
        if (!cast || cast.heard === time) continue;
        const blow = now.find((voice) => voice.key === move.hit || voice.key === move.last);
        if (cast.heard < 0) {
          assert.ok(blow, `first blow of ${event.moveId}`);
          const last = played.findLast((voice) => voice.at >= cast.time - 1e-9 && voice.at <= time && (voice.key === move.cast || voice.key === move.fly));
          if (last) ends.push(planned(last, last.key === move.fly ? move.flyLength : move.lead) - time);
        }
        if (blow) { blows += 1; assert.equal(blow.at, time); }
        cast.heard = time;
      }
      if (view.outcome.ended) break;
    }
    sounds.dispose(); runtime.dispose();
  }
  ends.sort((a, b) => a - b);
  assert.ok(blows > 60, `${blows} blows`);
  assert.ok(blocked > 0, "some blows took nothing");
  if (process.env.SHOW) console.log("blocked", blocked);
  assert.ok(Math.abs(ends[ends.length >> 1]) <= 0.034, `middle ${ends[ends.length >> 1]}`);
  assert.ok(ends.filter((end) => Math.abs(end) <= 0.1).length >= ends.length * 0.8, JSON.stringify(ends.map((end) => Number(end.toFixed(2)))));
  assert.ok(most <= 18, `${most} voices`);
});

test("a blow that takes nothing is heard as blocked, once, and never on top of a hit or a heal", () => {
  const { sounds, played, to } = rig(), move = battleMoveSound(31), blocks = () => played.filter((voice) => voice.key === "f/block").length;
  const look = (frame, events, ids, moveId = 31, at = frame) => { to(at / BATTLE_RULE_FPS); const view = stage({ animationFrame: frame });
    view.nativeLifecycle.sound = { emitted: Math.max(0, ...ids), events: ids.map((id) => ({ id, frame, moveId, soundId: 0x211, kind: "SEQUENCE" })) }; sounds.observe(events, { view }); };
  look(1, [], [1, 2]);
  assert.equal(blocks(), 0, "what the rules said before the first look is over");
  look(10, [{ type: "LAUNCH", slot: 0, moveId: 31 }], [1, 2]);
  look(10 + move.release, [], [1, 2, 3]);
  assert.equal(blocks(), 1);
  look(40, [], [2, 3]);
  assert.equal(blocks(), 1, "one report, one sound");
  look(60, [hit(60, 31)], [3, 4]);
  look(80, [{ type: "HEAL", slot: 3 }], [4, 5]);
  look(100, [], [5, 6], 5);
  assert.equal(blocks(), 1, "a hit, a heal and a special skill have their own sounds");
  look(2, [], [1], 31, 200);
  assert.equal(blocks(), 2, "the next wave counts from one again");
});

test("the common attack of the ranks' rivals is loaded before the battle, though no fighter lists it", async () => {
  const { sounds, asked } = rig({ ready: () => false, movesOf: () => [SHOT] }), view = stage(), common = battleMoveSound(31);
  view.combatants[4].speciesId = "species-042";
  assert.equal(battleFxMovesOf(42).includes(31), false);
  await sounds.prime(view);
  assert.ok(asked.has(common.hit) && asked.has(common.cast));
  // Nor does a view tell who carries which special skill: every wind-up of theirs is here.
  assert.equal([...asked].filter((key) => BATTLE_COMMON_KEYS.includes(key) && key.startsWith("m/cast/")).length, 15);
});

test("what one battle loads ahead fits the bank, also for the heaviest six, and so do both takes of what they play", () => {
  const takes = drawBattleTakes(seeded(3)), bytes = (files) => [...new Set(files)].reduce((sum, path) => sum + SECONDS.get(path) * 48000 * 8, 0);
  const keysOf = new Map(), most = { ahead: 0, played: 0 };
  for (let species = 1; species <= 260; species += 1) {
    let moves = [];
    try { moves = battleFxMovesOf(species); } catch { continue; }
    const keys = moves.map(battleMoveSound).filter(Boolean).flatMap((move) => [move.cast, move.hit, move.last, move.fly].filter(Boolean));
    if (keys.length) keysOf.set(species, [...new Set(keys)]);
  }
  assert.ok(keysOf.size > 200);
  const all = [...keysOf.keys()], ahead = (team) => bytes([...team.flatMap((species) => keysOf.get(species)), ...BATTLE_COMMON_KEYS].map((key) => takes.pathOf(key)));
  const random = seeded(104729), team = () => Array.from({ length: 6 }, () => all[Math.floor(random() * all.length)]);
  for (let i = 0; i < 2000; i += 1) {
    const six = team();
    most.ahead = Math.max(most.ahead, ahead(six));
    most.played = Math.max(most.played, bytes(six.flatMap((species) => keysOf.get(species)).flatMap((key) => takes.takesOf(takes.pathOf(key)))));
  }
  // The heaviest six: from several teams, change one fighter at a time for the heaviest there is.
  let heaviest = 0;
  for (let i = 0; i < 6; i += 1) {
    const six = team();
    for (let turn = 0; turn < 12; turn += 1) six[turn % 6] = all.reduce((best, species) => {
      const size = ahead(six.with(turn % 6, species));
      return size > best.size ? { species, size } : best;
    }, { species: six[turn % 6], size: 0 }).species;
    heaviest = Math.max(heaviest, ahead(six));
  }
  Object.assign(most, { heaviest });
  if (process.env.SHOW) console.log(Object.fromEntries(Object.entries(most).map(([what, need]) => [what, (need / 1048576).toFixed(1)])));
  for (const [what, need] of Object.entries(most)) assert.ok(need < BATTLE_SFX_CACHE_BYTES, `${what}: ${(need / 1048576).toFixed(1)} MB`);
});
