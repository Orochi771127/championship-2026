// Faults of the 3v3 screen found in the review of 2026-12-24 (Owner: 「去抓bug根除bug」). Every case here failed before
// its cure. The shipped lines run here on plain stand-ins: no browser and no device is claimed.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createRelayReplayPlayer, createRelayReplayRecorder } from "../src/championship/modes/dataArena/dataArenaReplay.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { createArenaRandom } from "../src/championship/modes/dataArena/dataArenaUpgrades.js";

const read = path => readFileSync(new URL(`../src/championship/${path}`, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const screen = read("app/dataArenaScreen.js");
function part(source, start, end) {
  const first = source.indexOf(start), last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first, `the tested lines are there: ${start.trim()}`);
  return source.slice(first, last);
}
const plain = value => JSON.parse(JSON.stringify(value));

/** The touch layer of the screen: its keys, its stick and what the three "another body" events do to them. */
function thumbs() {
  const node = (name = "") => { const heard = {}; return { name, dataset: {}, hidden: false, classList: { on: new Set(), add(c) { this.on.add(c); }, remove(c) { this.on.delete(c); }, contains(c) { return this.on.has(c); } },
    addEventListener(type, run) { (heard[type] ??= []).push(run); }, setPointerCapture() {},
    send(type, pointerId, x = 0, y = 0) { for (const run of heard[type] ?? []) run({ pointerId, clientX: x, clientY: y, pointerType: "touch", preventDefault() {}, stopPropagation() {} }); } }; };
  const root = node("root"); root.dataset.state = "PLAY";
  const names = ["switchButton", "switchButton2", "burstButton", "guardTouchButton", "tacticalTouchButton", "dashButton", "surgeButton", "rideButton", "ultButton"];
  const env = { root, signal: new AbortController().signal, gameMode: "RELAY", relayTrial: true, coarse: true, clearTimeout, tick() {}, bindOverLimitPress: () => () => {}, OVER_LIMIT_RULES: {}, isPortrait: () => false,
    pointer: { fire: false }, RELAY_ACTION_PROFILES: {}, sim: { getState: () => ({ player: { kit: { moves: ["a", "b", "c", "d"], ultimate: "u" } }, relay: {} }), moveInfo: id => ({ id, type: "BOLT", range: 300 }) },
    keyHold: new Map(), burstKeyTimer: null, el: () => node(), built: 0, buildHud() { env.built++; }, relayFilmed: () => true, fightSound() {}, toast() {}, banner() {}, t: key => key, speciesName: () => "",
    touch: { querySelectorAll: () => [] }, skillButtons: [0, 1, 2, 3].map(slot => node(`s${slot}`)), ...Object.fromEntries(names.map(name => [name, node(name)])) };
  const cases = ["RELAY_SWITCH", "BURST", "BURST_END"].map(type => part(screen, `        case '${type}':`, "\n        case '").replace(/\n\s*\/\/[^\n]*$/, "")).join("\n");
  runInNewContext(part(screen, "  const keys = new Set();", "  // RELAY_3V3_PB_TRIAL_20261130: the 3v3 plays")
    + part(screen, "  const sticks = {", "  root.dataset.input = touchActive")
    + part(screen, "  function dropCommands()", "\n  field.addEventListener(\"pointermove\"")
    + part(screen, "  const press = (key) => () => {", "    const ring = el(\"span\", \"da-tbtn__cooldown\");") + "}\n"
    + part(screen, "  const endTouch = (event) => {", "  root.addEventListener(\"pointerup\", endTouch")
    + `function hear(event) { switch (event.type) {\n${cases}\n} }
       globalThis.api = { keys, latch, sticks, holds, aimGuide, hear, endTouch, releaseInputs, hold(id, origin) { basicPointerId = id; basicOrigin = origin; }, get basic() { return basicPointerId; }, get origin() { return basicOrigin; } };`, env);
  return { env, ...env.api, get basic() { return env.api.basic; }, get origin() { return env.api.origin; } };
}

test("the stick and the attack key stay in hand when another body takes the field; what was asked of the old one is dropped", () => {
  for (const event of [{ type: "RELAY_SWITCH", x: 0, y: 0 }, { type: "BURST", side: "player" }, { type: "BURST_END", side: "player" }]) {
    const my = thumbs(), stick = { id: 1, vector: { x: 1, y: 0 }, visual: { base: { hidden: false } } }, origin = { ox: 5, oy: 5 };
    my.sticks.move = stick; my.keys.add("KeyD"); my.env.pointer.fire = true; my.hold(2, origin);
    my.latch.cast = 2; my.latch.ult = true; my.env.skillButtons[1].send("pointerdown", 3); my.env.keyHold.set("KeyQ", { cast: 1 });
    my.hear(event);
    assert.equal(my.env.built, 1, event.type);
    assert.equal(my.sticks.move, stick, `${event.type}: the walking thumb`); assert.ok(my.keys.has("KeyD"));
    assert.equal(my.basic, 2, `${event.type}: the attacking thumb`); assert.equal(my.origin, origin); assert.equal(my.env.pointer.fire, true);
    assert.deepEqual([my.latch.cast, my.latch.ult, my.holds.size, my.env.keyHold.size], [null, false, 0, 0], `${event.type}: the old kit's keys`);
    my.env.skillButtons[1].send("pointerup", 3); assert.equal(my.latch.cast, null, "the finger that was still on the old key asks for nothing");
    my.releaseInputs(); // a pause or a lost focus still lets go of everything
    assert.deepEqual([my.sticks.move, my.keys.size, my.basic, my.env.pointer.fire], [null, 0, null, false]);
  }
});

test("two thumbs on two move keys: each one casts when it is let go, in either order", () => {
  for (const order of [[4, 5], [5, 4]]) {
    const my = thumbs(), key = { 4: my.env.skillButtons[0], 5: my.env.skillButtons[2] }, slot = { 4: 0, 5: 2 };
    key[4].send("pointerdown", 4, 100, 100); key[5].send("pointerdown", 5, 200, 200);
    key[order[1]].send("pointermove", order[1], 300, order[1] === 4 ? 100 : 200);
    assert.ok(my.aimGuide(), "the pointed one draws the guide");
    key[order[0]].send("pointerup", order[0]);
    assert.deepEqual([my.latch.cast, my.latch.castAim], [slot[order[0]], null]);
    my.latch.cast = null; key[order[1]].send("pointerup", order[1]);
    assert.equal(my.latch.cast, slot[order[1]]); assert.equal(my.latch.castAim.x, 1);
    assert.equal(my.holds.size, 0); assert.equal(my.aimGuide(), null);
  }
  const my = thumbs(); my.env.ultButton.send("pointerdown", 7, 0, 0); my.env.ultButton.send("pointermove", 7, 90, 0);
  my.endTouch({ pointerId: 7 }); assert.equal(my.aimGuide(), null, "a finger lifted off the key leaves no guide behind"); assert.equal(my.latch.ult, false);
});

test("keys tapped while an online match is on hold are not kept for later; a hiccup loses none", () => {
  const lines = part(screen, "    if (netWait) {", "    else if (root.dataset.state === \"PLAY\" && !paused");
  const NO_COMMAND = { cast: null, dash: false }, run = (hidden, netWait = "PEER") => { const env = { netWait, accumulator: 9, onlineNotice: { hidden }, latch: { cast: 1, dash: true }, NO_COMMAND }; runInNewContext(lines, env); return [env.accumulator, plain(env.latch)]; };
  assert.deepEqual(run(false), [0, NO_COMMAND], "the notice is up"); assert.deepEqual(run(true), [0, { cast: 1, dash: true }], "a hiccup");
  assert.deepEqual(run(true, null), [9, { cast: 1, dash: true }], "no wait at all");
});

test("leaving an online match with Back puts its line down: no timer and no fight stays behind", async () => {
  let disposed = 0, left = 0, out = 0;
  const env = { matchLoad: null, startingMatch: false, onlineMatch: { sync: { dispose() { disposed++; } } }, roomLink: { leave() { left++; } }, lifetime: new AbortController(), cutIn: null, qa: false,
    releaseArenaResource: async () => {}, releaseMatch: async () => {}, setTimeout, clearTimeout, root: { remove() {} }, document: { documentElement: { classList: { remove() {} } } }, onExit() { out++; } };
  runInNewContext(`${part(screen, "  let closed = false;", "\n  if (qa) {")}\nglobalThis.leave = close;`, env);
  await env.leave(); assert.deepEqual([disposed, left, out, env.onlineMatch], [1, 1, 1, null]);
});

test("the replay shows the fight that was played, stick, control mode and all", () => {
  for (const [seed, first] of [[4, "MANUAL"], [5, "COMMANDER"]]) {
    const config = { mode: "RELAY", moveSystem: "v2", relayRules: "pb", relayFilms: true, relayFieldControls: true, relayManualBurst: true, controlMode: first, partnerId: "relay-species-072", relayReserveId: "relay-species-076",
      relayThirdId: "relay-species-081", seed, relayPlayerSide: "left", aiDifficulty: "normal" };
    const live = createDataArenaSimulation(config), tape = createRelayReplayRecorder(config), random = createArenaRandom(seed * 7 + 1), trace = [];
    const shot = sim => { const { player, rivals, relay } = sim.getState(); return [player.x, player.y, player.hp, rivals[0]?.x, rivals[0]?.y, rivals[0]?.hp, relay.active, sim.getControlMode()]; };
    let walk = {};
    for (let i = 0; i < 60 * 60 && live.getState().mode !== "ENDED"; i++) {
      if (i === 600) live.setControlMode("AUTO"); if (i === 1500) live.setControlMode("MANUAL"); if (i === 2400) live.setControlMode("COMMANDER");
      const { player, rivals } = live.getState(), aim = live.autoAimPoint(), luck = random();
      if (i % 15 === 0) { const angle = Math.atan2(rivals[0].y - player.y, rivals[0].x - player.x) + (random() - .5) * 1.4, pull = .4 + .6 * random(); walk = { moveX: Math.cos(angle) * pull, moveY: Math.sin(angle) * pull }; }
      const input = { ...walk, aimX: aim.x, aimY: aim.y, fire: luck < .5, dash: luck > .985, cast: luck > .95 && luck < .98 ? Math.floor(random() * 4) : null, autoAim: true, switchPartner: luck > .94 && luck < .942 ? 1 : false };
      tape.record(input, live.getControlMode()); live.step(input); live.drainEvents(); trace.push(shot(live));
    }
    const replay = plain(tape.finalize(null)), again = createDataArenaSimulation(replay.config), player = createRelayReplayPlayer(replay);
    let at = 0; while (player.step(again)) { again.drainEvents(); assert.deepEqual(shot(again), trace[at], `seed ${seed}, ${(at / 60).toFixed(1)} s`); at++; }
    assert.equal(at, trace.length); assert.ok(at > 2500, `${at} steps`); assert.equal(player.step(again), false);
  }
  assert.equal(part(screen, "  function finishLostVictory(why) {", "  document.addEventListener(\"visibilitychange\"").includes("record(input, sim.getControlMode())"), true);
  assert.ok(part(screen, "  function frameBody(ticker) {", "    const events = sim.drainEvents();").match(/record\(inp, sim\.getControlMode\(\)\)[^]*replayPlayer\.step\(sim\)/), "the screen records and plays it");
});

test("a replay of a Journey stage picks the cards that were picked, and never asks for one", () => {
  const config = { mode: "RELAY", moveSystem: "v2", relayRules: "pb", relayFieldControls: true, relayManualBurst: true, relayBuffPicks: true, controlMode: "AUTO", partnerId: "relay-species-072", relayReserveId: "relay-species-076",
    relayThirdId: "relay-species-081", seed: 11, relayPlayerSide: "left", aiDifficulty: "normal" };
  const live = createDataArenaSimulation(config), tape = createRelayReplayRecorder(config), trace = [], chosen = [];
  const shot = sim => { const { player, rivals, upgrades } = sim.getState(); return plain([player.x, player.y, player.hp, rivals[0]?.x, rivals[0]?.hp, upgrades]); };
  const blow = (sim, i) => { if (i % 900 === 899) sim.getState().rivals[0].hp = 0; }; // the same on both sides, so that a pick comes up soon
  for (let i = 0; i < 60 * 60 && live.getState().mode !== "ENDED"; i++) {
    if (live.getState().mode === "LEVEL_UP") { const id = live.getState().offer.at(-1); assert.ok(live.choose(id)); tape.pick(id); chosen.push(id); }
    blow(live, i); tape.record({}, live.getControlMode()); live.step({}); live.drainEvents(); trace.push(shot(live));
  }
  assert.ok(chosen.length >= 1, "a card was picked");
  const replay = plain(tape.finalize(null)), again = createDataArenaSimulation(replay.config), player = createRelayReplayPlayer(replay);
  let at = 0; while ((blow(again, at), player.step(again))) { again.drainEvents(); assert.deepEqual(shot(again), trace[at], `${(at / 60).toFixed(1)} s`); at++; }
  assert.equal(at, trace.length); assert.deepEqual(replay.picks.map(one => one.id), chosen);
  // On the screen: the panel (it turned the replay into a real fight, settled once more) stays away, and a real pick is kept.
  const offer = part(screen, "        case \"OFFER\":", "\n"), shown = state => { let panels = 0; runInNewContext(`switch ("OFFER") {\n${offer}\n}`, { root: { dataset: { state } }, event: { options: ["patch"] }, showLevelUp() { panels++; } }); return panels; };
  assert.deepEqual([shown("PLAY"), shown("REPLAY")], [1, 0]);
  assert.match(part(screen, "  function showLevelUp(options) {", "      card.append("), /!sim\.choose\(id\)\) return;\s*replayRecorder\?\.pick\(id\);/);
});

test("the desktop attack key is let go wherever the mouse is by then: a swap makes the key again", () => {
  const heard = {}, key = () => { const on = {}; return { hidden: false, append() {}, addEventListener(type, run) { on[type] = run; }, send(type, pointerId) { on[type]?.({ button: 0, pointerId, preventDefault() {} }); } }; };
  const env = { window: { addEventListener(type, run) { heard[type] = run; } }, signal: null, releaseInputs() {}, pointer: { fire: false }, firePointer: null, hudRefs: {}, gameMode: "RELAY", padFamily: null, root: { dataset: { state: "PLAY" } }, el: () => null, t: name => name, button: key };
  runInNewContext(part(screen, "  window.addEventListener(\"blur\", releaseInputs", "  function dropCommands()") + `\nglobalThis.bar = () => {\n${part(screen, "    hudRefs.attack = button(", "    hudRefs.guard = button(")}\n};`, env);
  env.bar(); env.hudRefs.attack.send("pointerdown", 1); assert.equal(env.pointer.fire, true);
  env.bar(); // the swap
  heard.pointerup({ pointerId: 9 }); assert.equal(env.pointer.fire, true, "another finger changes nothing");
  heard.pointerup({ pointerId: 1 }); assert.equal(env.pointer.fire, false);
});

test("the dust of a second rush is at the feet of the one who rushed", () => {
  const lines = part(read("presentation/dataArena/dataArenaPixiScene.js"), "        case \"DASH\": {", "        case \"FIRE_BURNT_OUT\":");
  for (const [x, who] of [[610, "rival"], [90, "player"]]) {
    const state = { player: { x: 100, y: 50 }, rivals: [{ x: 600, y: 70 }] }; let follow = null;
    const env = { state, event: { type: "DASH", x, y: 60 }, sideRise: () => 0, afterimage() {}, puff() {}, purePixelFx: true, elementFx: { dashSmoke(one) { follow = one.follow; } } };
    runInNewContext(`switch (event.type) {\n${lines}\n}`, env);
    const body = who === "rival" ? state.rivals[0] : state.player; body.x += 40;
    assert.deepEqual(plain(follow()), { x: body.x, y: body.y, footY: body.y }, who);
  }
});

test("the statistics know who won an automatic battle, on both sides of an online one too", () => {
  const lines = part(read("app/main.js"), "          // An observer hears the real team number", "        if (settledMatch && !settledMatch.ok)").replace(/\}\s*$/, "");
  const told = (winningTeam, mine) => { let row = null; runInNewContext(lines, { observed: { outcome: { winningTeam } }, runtime: { localTeamIndex: () => mine }, nativeBattleMode: "practice", nativeBattleStartedAt: 0, performance, Math, analyticsBridge: { noteBattleComplete(one) { row = one; } } }); return row.outcome; };
  assert.deepEqual([told(0, 0), told(1, 0), told(1, 1), told(0, 1), told(null, 0)], ["win", "loss", "win", "loss", "draw"]);
});
