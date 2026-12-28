// ONLINE_ARENA_3V3_20261217: 3v3 against another player by room number. Two whole devices without a browser.
import test from "node:test";
import assert from "node:assert/strict";

import { arenaDuel, DUEL_TEAMS } from "./lib/arenaDuel.mjs";
import { ROOM_RULES, createRoomState, dropRoom, isRoomCode, joinRoom, leaveRoom, roomMessage, tickRoom } from "../server/arena-room/roomCore.mjs";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { arenaLoadout, createArenaTimeline, readArenaLoadout, readSnapshot } from "../src/championship/modes/dataArena/dataArenaRemote.js";
import { RELAY_ROSTER } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";
import { TACTICAL_ART_IDS } from "../src/championship/modes/dataArena/dataArenaTacticalArts.js";
import { createArenaRandom } from "../src/championship/modes/dataArena/dataArenaUpgrades.js";
import { burstFormsFor } from "../src/championship/contracts/productBurstEvolution.js";
import { arenaServerOf } from "../src/championship/online/onlineServiceConfig.js";
import { ARENA_ROOM_LINK, createArenaRoomLink } from "../src/championship/online/arenaRoomLink.js";

const near = (a, b, slack = 2) => a.every((value, i) => Math.abs(value - b[i]) <= slack);
const same = (duel, label) => {
  const [a, b] = duel.sides;
  assert.ok(near(duel.hp(a), duel.seen(b)) && near(duel.hp(b), duel.seen(a)), `${label}: ${JSON.stringify([duel.hp(a), duel.seen(b), duel.hp(b), duel.seen(a)])}`);
};
const count = (me, type, side = null) => me.events.filter(event => event.type === type && (!side || event.side === side)).length;

test("two players meet by room number, fight one match and get one result; ready again is a new match", async () => {
  const duel = await arenaDuel({ seed: 3 });
  await duel.meet();
  assert.deepEqual(duel.sides.map(me => [me.link.state.seat, me.link.state.peer.hello.name]), [[0, "p1"], [1, "p0"]]);
  await duel.ready();
  const frames = await duel.play();
  assert.ok(frames < 60 * 300, "the match ended");
  assert.deepEqual(duel.sides.map(me => me.result.winner).sort(), ["me", "peer"]);
  same(duel, "health bars agree");
  const loser = duel.sides.find(me => me.result.winner === "peer");
  assert.deepEqual([duel.hp(loser), loser.result.reason], [[0, 0, 0], "KO"]);
  for (let i = 0; i < 120; i++) await duel.frame();
  assert.deepEqual(duel.sides.map(me => me.sim.getState().result?.outcome).sort(), ["DEFEAT", "VICTORY"]);
  const first = duel.sides[0].link.state.seed;
  await duel.ready();
  assert.deepEqual(duel.sides.map(me => [me.link.state.phase, me.link.state.match]), [["PLAY", 2], ["PLAY", 2]]);
  assert.notEqual(duel.sides[0].link.state.seed, first);
  await duel.play(120);
  assert.ok(duel.sides.every(me => me.sim.getState().time > 1));
});

test("swaps, bursts, guards and orbs on one device are the same ones on the other", async () => {
  const random = createArenaRandom(77), pick = list => list[Math.floor(random() * list.length)];
  const growable = RELAY_ROSTER.filter(row => burstFormsFor(Number(row.speciesId.slice(-3))).length);
  const teams = [0, 1].map(() => { const ids = new Set(); while (ids.size < 3) ids.add(pick(growable).id); return [...ids]; });
  const cfg = teams.map(team => ({ tacticalArt: pick(TACTICAL_ART_IDS),
    relayBurstPlans: Object.fromEntries(team.map(id => { const form = burstFormsFor(Number(RELAY_ROSTER.find(row => row.id === id).speciesId.slice(-3)))[0]; return [id, { form: form.form, tier: form.tier, bond: 80 }]; })),
    partnerPower: Object.fromEntries(team.map(id => [id, 1.2])), relayProfiles: Object.fromEntries(team.map(id => [id, { life: 1.3, melee: 1.2, ranged: 1.1, guard: 1.2, energy: 1.2, speed: 1.1, resist: { melee: 0.4 } }])) }));
  const duel = await arenaDuel({ seed: 8, teams, control: "MANUAL", cfg, lagMs: 120 });
  await duel.meet(); await duel.ready();
  for (const me of duel.sides) { // the rivals stand with the other player's own numbers
    const other = duel.sides[1 - me.i].sim.getState();
    assert.deepEqual(me.sim.getState().relay.rivals.map(rival => rival.maxHp), other.relay.team.map((entry, i) => i === other.relay.active ? other.player.maxHp : entry.maxHp));
  }
  const walk = [{}, {}];
  await duel.play(60 * 320, (i, sides, roll) => sides.map(me => {
    const st = me.sim.getState(), foe = st.rivals[0], dx = foe.x - st.player.x, dy = foe.y - st.player.y, gap = Math.hypot(dx, dy) || 1, r = roll();
    if (i % 12 === 0) walk[me.i] = { moveX: dx / gap * (gap > 180 ? 1 : -0.3) + roll() - 0.5, moveY: dy / gap * (gap > 180 ? 1 : -0.3) + roll() - 0.5 };
    return { ...walk[me.i], aimX: foe.x, aimY: foe.y, ...(r < 0.03 ? { cast: Math.floor(roll() * 4) } : r < 0.035 ? { ult: true } : r < 0.045 ? { dash: true } : r < 0.052 ? { guard: true } : r < 0.056 ? { tactical: true }
      : r < 0.061 ? { switchPartner: 1 + Math.floor(roll() * 3) } : r < 0.07 ? { burst: true } : r < 0.075 ? { overLimit: true } : {}) };
  }));
  same(duel, "health bars agree");
  const seen = { BURST: 0, GUARD_START: 0, RELAY_SWITCH: 0 };
  for (const me of duel.sides) {
    const other = duel.sides[1 - me.i];
    for (const type of ["BURST", "GUARD_START"]) assert.equal(count(me, type, "player"), count(other, type, "rival"), type);
    // A burst that runs out as the match is decided: its end is still on the way when the other device has the result.
    const over = Math.min(...duel.sides.map(side => side.sim.getState().time)) - 0.6;
    const ends = (side, who) => side.events.filter(event => event.type === "BURST_END" && event.side === who && event.t < over).length;
    const all = [count(me, "BURST_END", "player"), count(other, "BURST_END", "rival")];
    assert.ok(ends(me, "player") <= all[1] && ends(other, "rival") <= all[0] && Math.abs(all[0] - all[1]) <= 1, `BURST_END ${all}`);
    assert.equal(count(me, "RELAY_SWITCH"), count(other, "RELAY_RIVAL_SWITCH") + count(other, "RELAY_RIVAL"), "switches");
    for (const type in seen) seen[type] += count(me, type, type === "RELAY_SWITCH" ? null : "player");
  }
  assert.equal(count(duel.sides[0], "ENERGY_ORB_SPAWN"), count(duel.sides[1], "ENERGY_ORB_SPAWN"));
  assert.ok(seen.BURST > 0 && seen.GUARD_START > 0 && seen.RELAY_SWITCH > 0, `the match used them: ${JSON.stringify(seen)}`);
});

test("a special on one device is the same special on the other, for one team meter each", async () => {
  const duel = await arenaDuel({ seed: 5, control: "MANUAL", lagMs: 120 });
  await duel.meet(); await duel.ready();
  await duel.play(60 * 150, (i, sides) => sides.map(me => {
    const st = me.sim.getState(), foe = st.rivals[0], dx = foe.x - st.player.x, dy = foe.y - st.player.y, gap = Math.hypot(dx, dy) || 1;
    if (i % 600 === 300 + me.i * 200) st.relay.meters.player.gauge = 100;
    return { moveX: gap > 150 ? dx / gap : 0, moveY: gap > 150 ? dy / gap : 0, aimX: foe.x, aimY: foe.y, autoAim: true, ult: true };
  }));
  const list = (me, mine) => me.events.filter(event => event.type === "ULT_CAST" && (event.team === "player") === mine).map(event => event.moveId);
  for (const me of duel.sides) {
    const other = duel.sides[1 - me.i], cast = list(me, true);
    assert.ok(cast.length >= 2 && cast.every(id => id.startsWith("special-")), `${cast}`);
    assert.deepEqual(list(other, false), cast);
  }
  same(duel, "health bars agree");
});

test("what the attacker saw land mostly did, on a slow line too; the one who is hit decides", async () => {
  for (const [lagMs, floor] of [[60, 0.65], [300, 0.5]]) {
    let saw = 0, took = 0;
    for (const seed of [1, 2, 4]) {
      const duel = await arenaDuel({ seed, lagMs });
      await duel.meet(); await duel.ready(); await duel.play();
      for (const me of duel.sides) for (const event of me.events) { if (event.type === "RIVAL_HIT") saw += event.amount; if (event.type === "PLAYER_HIT") took += event.amount; }
    }
    assert.ok(took / saw > floor && took / saw < 1.25, `${lagMs} ms: ${(took / saw).toFixed(2)}`);
  }
});

test("a dropped line holds both fights and the same match goes on; past the grace the other one wins", async () => {
  const duel = await arenaDuel({ seed: 6 });
  await duel.meet(); await duel.ready(); await duel.play(240);
  const [a, b] = duel.sides;
  for (const socket of [...b.Socket.open]) socket.cut();
  const held = a.sim.getState().time;
  for (let i = 0; i < 60 * 3; i++) await duel.frame();
  assert.ok(a.sim.getState().time - held > 0.8, "it went on after the line came back");
  assert.ok((a.waits.PEER ?? 0) + (a.waits.QUIET ?? 0) + (b.waits.LINE ?? 0) > 0, "and stood still before that");
  await duel.play();
  assert.deepEqual(duel.sides.map(me => me.result.winner).sort(), ["me", "peer"]); same(duel, "still one match");

  await duel.ready(); await duel.play(200);
  b.away = true; b.link.away(true); // the phone went to another app
  const stood = a.sim.getState().time;
  await duel.advance(1000); for (let i = 0; i < 60 * 5; i++) await duel.frame();
  assert.ok(a.sim.getState().time - stood < 0.3); assert.equal(a.result?.reason, undefined);
  for (let i = 0; i < 60 * 16; i++) await duel.frame();
  assert.deepEqual([a.result.winner, a.result.reason], ["me", "LOST"]);
});

test("giving up and leaving lose the match at once", async () => {
  const duel = await arenaDuel({ seed: 2 });
  await duel.meet(); await duel.ready(); await duel.play(90);
  duel.sides[0].link.claim({ reason: "GIVE_UP" }); await duel.advance(300);
  assert.deepEqual(duel.sides.map(me => me.result.winner), ["peer", "me"]);
  await duel.ready(); await duel.play(90);
  duel.sides[1].link.leave(); await duel.advance(300);
  assert.deepEqual([duel.sides[0].result.winner, duel.sides[0].link.state.peer], ["me", null]);
});

test("a full or unknown room says so", async () => {
  const duel = await arenaDuel(); await duel.meet();
  const other = await arenaDuel();
  assert.deepEqual(await other.settle(other.sides[1].link.join("999999")), { ok: false, reason: "NO_ROOM" });
  const room = [...duel.server.rooms.values()][0];
  assert.equal(joinRoom(room, { newToken: "C" }, 9).reason, "ROOM_FULL");
  assert.equal((await duel.sides[0].link.join("12")).reason, "NO_ROOM");
});

test("nothing the other device can send breaks this one", () => {
  const random = createArenaRandom(5), pick = list => list[Math.floor(random() * list.length)];
  const base = { mode: "RELAY", moveSystem: "v2", relayRules: "pb", relayFilms: true, relayManualBurst: true, controlMode: "AUTO", partnerId: DUEL_TEAMS[0][0], relayReserveId: DUEL_TEAMS[0][1], relayThirdId: DUEL_TEAMS[0][2], relayArenaId: "field_bm02_01" };
  for (const host of [true, false]) {
    const sim = createDataArenaSimulation({ ...base, seed: 9, relayPlayerSide: "left", relayRemote: { team: readArenaLoadout(arenaLoadout({ teamIds: DUEL_TEAMS[1], relayBurstPlans: { "relay-species-072": { form: 146, tier: 1 } } })), host } });
    const junk = () => pick([null, NaN, -1, 1e9, "x", {}, [], true, undefined, "pb-999", "pb-012", 0, 1, 2, 400]);
    for (let i = 0; i < 60 * 40; i++) {
      if (random() < 0.4) sim.remote.apply([pick([null, 5, [], [pick([..."scxhdgptrwbeOof", "zz"]), ...Array.from({ length: pick([0, 2, 9, 16]) }, junk)]])]);
      sim.step({}); sim.remote.drain(); sim.drainEvents();
      const st = sim.getState();
      for (const body of [st.player, st.rivals[0]]) for (const key of ["x", "y", "hp", "energy"]) assert.ok(Number.isFinite(body[key]), key);
    }
    assert.notEqual(sim.getState().tournament.status, "KO", "only the room ends an online match");
  }
  for (const bad of [null, {}, { ids: ["a", "b", "c"] }, { ids: DUEL_TEAMS[0].slice(0, 2) }, { ids: [DUEL_TEAMS[0][0], DUEL_TEAMS[0][0], DUEL_TEAMS[0][1]] }]) assert.equal(readArenaLoadout(bad), null);
  const greedy = readArenaLoadout({ ids: DUEL_TEAMS[0], power: [99, "x", -4], moves: [["pb-012", 5, "../x y"]], profiles: [{ life: 1e9 }], bursts: [{ form: 99999 }] });
  assert.deepEqual([greedy.power, greedy.moves[0], greedy.profiles[0].life, greedy.bursts[0]], [[3, 1, 0.5], ["pb-012"], 4, null]);
  assert.equal(readSnapshot(["s", 0, NaN]), null);
});

test("events keep their rhythm on an uneven line", () => {
  const line = createArenaTimeline(); const played = [];
  const lags = [0.06, 0.12, 0.05, 0.09, 0.07, 0.11, 0.05, 0.06];
  const arrivals = lags.map((lag, i) => ({ sent: i * 0.1, at: i * 0.1 + lag })); let last = 0; for (const a of arrivals) last = a.at = Math.max(last, a.at);
  for (let t = 0; t < 1.2; t += 1 / 60) { while (arrivals.length && arrivals[0].at <= t) line.receive([arrivals[0].sent, ["n", arrivals.shift().sent]], t); for (const [, sent] of line.due(t)) played.push(t - sent); }
  assert.equal(played.length, 8);
  assert.ok(Math.max(...played.slice(2)) - Math.min(...played.slice(2)) < 0.05, played.map(v => v.toFixed(3)).join());
});

test("the room: ready starts both, a fall is final after a moment, two falls are a draw, time is the opener's", () => {
  assert.ok(isRoomCode("000123") && !isRoomCode("12345") && !isRoomCode("12a456"));
  const playing = () => {
    const s = createRoomState("123456", 0); joinRoom(s, { newToken: "A" }, 1); joinRoom(s, { newToken: "B" }, 2);
    for (const i of [0, 1]) roomMessage(s, i, { k: "hello", hello: { name: i } }, 3);
    roomMessage(s, 0, { k: "ready", on: true }, 4); assert.equal(roomMessage(s, 1, { k: "ready", on: true }, 5).out[0].msg.k, "start");
    roomMessage(s, 0, { k: "loaded", match: 1 }, 6); assert.equal(roomMessage(s, 1, { k: "loaded", match: 1 }, 7).out[0].msg.k, "go"); return s;
  };
  const a = playing(); assert.equal(roomMessage(a, 0, { k: "claim", match: 1, reason: "KO" }, 100).out.length, 0);
  assert.equal(tickRoom(a, 200).out.length, 0); assert.equal(tickRoom(a, 100 + ROOM_RULES.drawWindowMs).out[0].msg.winner, 1);
  const b = playing(); roomMessage(b, 0, { k: "claim", match: 1, reason: "KO" }, 100); assert.equal(roomMessage(b, 1, { k: "claim", match: 1, reason: "KO" }, 250).out[0].msg.winner, "draw");
  const c = playing(); assert.equal(roomMessage(c, 1, { k: "claim", match: 1, reason: "TIME", winner: 1 }, 9).out.length, 0); assert.equal(roomMessage(c, 0, { k: "claim", match: 1, reason: "TIME", winner: 1 }, 9).out[0].msg.winner, 1);
  const d = playing(); dropRoom(d, 1, 1000); assert.equal(joinRoom(d, { token: "B", newToken: "X" }, 5000).out[0].msg.phase, "PLAY");
  dropRoom(d, 1, 6000); tickRoom(d, 6000 + ROOM_RULES.graceMs); const late = joinRoom(d, { token: "B", newToken: "Y" }, 30000);
  assert.deepEqual(late.out[0].msg.last, { match: 1, winner: 0, reason: "LOST" }, "a late return learns the result");
  leaveRoom(d, 0, 31000); leaveRoom(d, 1, 31000); assert.equal(tickRoom(d, 31000 + ROOM_RULES.emptyMs).over, true);
});

test("only our own server is ever called", () => {
  assert.equal(arenaServerOf("https://live.cyberpartnergame.com/"), "https://live.cyberpartnergame.com");
  for (const bad of ["", null, "http://live.cyberpartnergame.com", "https://cyberpartnergame.com.evil.test", "https://evilcyberpartnergame.com", "wss://live.cyberpartnergame.com"]) assert.equal(arenaServerOf(bad), "");
});

// ---- code review of 2026-12-17 ----
test("a start that went into a dead line still starts the match, and a new rival or team needs a new ready", async () => {
  const duel = await arenaDuel({ seed: 4 }); await duel.meet();
  const [a, b] = duel.sides;
  a.link.ready(true); await duel.advance(300);
  // A's line dies without a word; B readies, and the room's "start" for A goes nowhere.
  for (const socket of a.Socket.open) socket.mute();
  b.link.ready(true); await duel.advance(400);
  assert.deepEqual([a.link.state.playing, b.link.state.playing], [false, true]);
  // A's link notices the silence, comes back with its token, and the welcome tells it what it missed.
  await duel.advance(ARENA_ROOM_LINK.deadMs + 3000);
  assert.deepEqual([a.link.state.playing, a.link.state.match, a.link.state.seed], [true, 1, b.link.state.seed]);
  assert.ok(await duel.play() < 60 * 320);
  assert.deepEqual(duel.sides.map(me => me.result.winner).sort(), ["me", "peer"]); same(duel, "one match after all");
  // Back in the room: A readies, then B shows another team. A's ready was for the old one.
  a.link.ready(true); await duel.advance(300);
  assert.equal(b.link.state.peer.ready, true);
  b.link.hello({ ...b.hello, name: "p1b" }); await duel.advance(300);
  assert.deepEqual([a.link.state.ready, b.link.state.peer.ready], [false, false]);
  b.link.ready(true); await duel.advance(300);
  assert.equal(a.link.state.playing, false, "no match A did not agree to");
});

test("a give-up said before the fight is on is not kept for later", async () => {
  const duel = await arenaDuel({ seed: 8 }); await duel.meet();
  const [a, b] = duel.sides;
  a.link.ready(true); b.link.ready(true); await duel.advance(70);
  assert.equal(a.link.state.phase, "LOADING");
  assert.equal(a.link.claim({ reason: "GIVE_UP" }), false);
  await duel.play(240);
  assert.equal(a.link.state.phase, "PLAY");
  for (const socket of [...a.Socket.open]) socket.cut(); // the line drops and comes back: nothing old is said again
  for (let i = 0; i < 60 * 4; i++) await duel.frame();
  assert.deepEqual([a.result, b.result, a.link.state.phase], [null, null, "PLAY"]);
  assert.equal(a.link.claim({ reason: "GIVE_UP" }), true); await duel.advance(300);
  assert.deepEqual(duel.sides.map(me => me.result.winner), ["peer", "me"]);
});

test("frames asked for again go out in bounded lots, whoever asks and however often", () => {
  let clock = 5000, socket = null; const out = [];
  const link = createArenaRoomLink({ server: "https://live.cyberpartnergame.com", now: () => clock, setTimer: () => 0, clearTimer: () => {},
    WebSocketImpl: class { readyState = 1; constructor() { socket = this; } send(text) { out.push(text); } close() {} } });
  void link.join("123456");
  const hear = msg => socket.onmessage({ data: JSON.stringify(msg) });
  hear({ k: "welcome", seat: 0, code: "123456", token: "t", phase: "LOBBY", match: 0, seed: 0, last: null, peer: { hello: null, ready: false, online: true } });
  hear(["R", 0]);
  assert.deepEqual(out, [], "no fight, nothing to send again");
  hear({ k: "start", match: 1, seed: 7 }); hear({ k: "go", match: 1 });
  for (let i = 0; i < 400; i++) link.sendFrame(i / 60, [["s", i]]);
  out.length = 0;
  for (let i = 0; i < 50; i++) hear(["R", 0]);
  assert.equal(out.length, ARENA_ROOM_LINK.resendFrames, "one lot, not fifty times everything");
  assert.equal(JSON.parse(out[0])[0], 1);
  clock += ARENA_ROOM_LINK.resendMs; out.length = 0;
  hear(["R", 100]);
  assert.deepEqual([out.length, JSON.parse(out[0])[0]], [ARENA_ROOM_LINK.resendFrames, 101]);
  // What it said it has is not kept: asking from the start again gets what is left, not the whole match.
  clock += ARENA_ROOM_LINK.resendMs; out.length = 0;
  hear(["R", 0]);
  assert.equal(JSON.parse(out[0])[0], 101);
  for (const junk of [["R", -5], ["R", "x"], ["R", 1.5], ["R"], ["R", 1e9]]) { clock += ARENA_ROOM_LINK.resendMs; hear(junk); }
  link.leave();
});

test("a pile of events from the other device has a limit, and the last blow shows when the room calls a knock-out", () => {
  const line = createArenaTimeline();
  assert.equal(line.receive([1.0, ["n", 1]], 1.05), true);
  assert.equal(line.receive([1e9, ["n", 2]], 1.1), false, "a time far ahead would hold everything behind it");
  assert.equal(line.receive([1.1, ...Array.from({ length: 65 }, () => ["n", 3])], 1.15), false, "no step makes that many events");
  assert.equal(line.due(2).length, 1);
  for (let i = 0; i < 400; i++) line.receive([20 + i / 100, ...Array.from({ length: 10 }, () => ["n", i])], 2);
  assert.ok(line.waiting <= 2010, `kept ${line.waiting}`);

  const base = { mode: "RELAY", moveSystem: "v2", relayRules: "pb", relayFilms: true, relayManualBurst: true, controlMode: "AUTO", partnerId: DUEL_TEAMS[0][0], relayReserveId: DUEL_TEAMS[0][1], relayThirdId: DUEL_TEAMS[0][2], relayArenaId: "field_bm02_01" };
  const build = () => createDataArenaSimulation({ ...base, seed: 9, relayPlayerSide: "left", relayRemote: { team: readArenaLoadout(arenaLoadout({ teamIds: DUEL_TEAMS[1] })), host: true } });
  // The verdict arrived before the loser's last report: the winner's card still shows three down.
  let sim = build(); for (let i = 0; i < 120; i++) sim.step({});
  assert.equal(sim.remote.end("player", "KO", { allDown: true }), true);
  assert.deepEqual(sim.getState().relay.rivals.map(rival => rival.hp > 0), [false, false, false]);
  assert.equal(sim.getState().tournament.winner, "player");
  // A give-up or a call on time leaves the other three as they stood.
  sim = build(); for (let i = 0; i < 120; i++) sim.step({});
  sim.remote.end("player", "KO");
  assert.ok(sim.getState().relay.rivals.some(rival => rival.hp > 0));
  // Reports heard and not played yet are played before the end, also while a film is on; a second end changes nothing.
  sim = build(); for (let i = 0; i < 120; i++) sim.step({});
  sim.remote.apply([["b", 0], ["zz"], ["w", 1, 0, 0], ["w", 2, 0, 0]]);
  assert.equal(sim.remote.end("rival", "KO", { allDown: true }), true);
  assert.equal(sim.remote.end("player", "KO", { allDown: true }), false);
  assert.equal(sim.getState().tournament.winner, "rival");
});
