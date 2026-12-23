// Faults of the 3v3 arena found in the review of 2026-12-24 (Owner: 「去抓bug根除bug」). Every case here failed before its cure.
import test from "node:test";
import assert from "node:assert/strict";
import { burstFormsFor } from "../src/championship/contracts/productBurstEvolution.js";
import { createRelayReplayPlayer, createRelayReplayRecorder } from "../src/championship/modes/dataArena/dataArenaReplay.js";
import { RELAY_MAP_IDS } from "../src/championship/modes/dataArena/dataArenaRelayMaps.js";
import { RELAY_ROSTER, relayPartner } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";

const TEAM = ["relay-species-102", "relay-species-112", "relay-species-143"], DT = 1 / 60;
const config = (over = {}) => ({ mode: "RELAY", moveSystem: "v2", relayRules: "pb", seed: 7, partnerId: TEAM[0], relayReserveId: TEAM[1], relayThirdId: TEAM[2],
  controlMode: "MANUAL", relayFieldControls: true, relayFilms: false, relayManualBurst: true, relayPlayerSide: "left", relayRivalDraft: false, aiDifficulty: "easy", ...over });
function fight(over) {
  const sim = createDataArenaSimulation(config(over)), state = sim.getState();
  for (let i = 0; i < 400 && state.tournament.status !== "FIGHT"; i++) sim.step({});
  sim.drainEvents(); return { sim, state };
}
const formOf = id => { const form = burstFormsFor(Number(relayPartner(id).speciesId.slice(-3)))[0]; return form ? { ...form } : null; };
const BURSTER = RELAY_ROSTER.map(one => one.id).find(id => relayPartner(id).generationIndex === 4 && formOf(id));

test("a fire shot arrives on the ice field as it does everywhere else", () => {
  const ice = RELAY_MAP_IDS.find(id => /bm05/.test(id));
  assert.ok(ice, "the ice field is in the list");
  for (const moveId of ["pb-091", "pb-035", "pb-194"]) {
    const { sim, state } = fight({ relayArenaId: ice }); sim.reviewPuppetRivals(true);
    const me = state.player, foe = state.rivals[0]; let hit = false;
    foe.x = me.x + 230; foe.y = me.y; foe.hp = foe.maxHp = 1e5; me.energy = 100;
    assert.ok(sim.internals.beginCast(me, moveId, foe.x, foe.y), moveId);
    for (let i = 0; i < 150 && !hit; i++) { sim.step({}); hit = sim.drainEvents().some(e => e.type === "RIVAL_HIT"); }
    assert.ok(hit, `${moveId} on ${ice}`);
  }
});

test("a fighter spent after an over-limit burst stands still in every control mode", () => {
  for (const controlMode of ["MANUAL", "COMMANDER", "AUTO"]) {
    const { sim, state } = fight({ controlMode, seed: 21, partnerId: BURSTER, relayBurstPlans: { [BURSTER]: formOf(BURSTER) } });
    const me = state.player, burst = state.relay.team[0].burst; burst.gauge = 100; let spent = 0, casts = 0, walked = 0;
    for (let i = 0; i < 60 * 45 && !(spent && burst.phase !== "EXHAUSTED"); i++) {
      me.hp = me.maxHp; state.rivals[0].hp = state.rivals[0].maxHp; const was = burst.phase === "EXHAUSTED";
      sim.step({ moveX: 1, cast: i % 40 ? null : 0, autoAim: true, overLimit: burst.phase === "READY" });
      const events = sim.drainEvents(); if (!was || state.relay.active !== 0) continue;
      spent++; if (!me.air && !(me.hitstun > 0)) walked += Math.hypot(me.vx, me.vy) * DT;
      casts += events.filter(e => /^(ULT_)?CAST$/.test(e.type) && e.team === "player").length;
    }
    assert.ok(spent > 100, `${controlMode}: ${spent} steps of exhaustion`);
    assert.equal(casts, 0, `${controlMode} casts`); assert.ok(walked < 12, `${controlMode} walked ${walked.toFixed(0)} px`);
  }
});

test("an encore never leaves a fighter without any move: it ends with the body it was sung to, and with a move that is used up", () => {
  const { sim, state } = fight({ partnerId: BURSTER, relayBurstPlans: { [BURSTER]: formOf(BURSTER) } }); sim.reviewPuppetRivals(true);
  const me = state.player, burst = state.relay.team[0].burst, lock = () => { me.encoreLock = { moveId: me.kit.moves[0], turns: 3 }; };
  burst.gauge = 100; lock();
  for (let i = 0; i < 60 * 8 && burst.phase !== "BURST"; i++) { me.hp = me.maxHp; sim.step({ burst: burst.phase === "READY" }); }
  assert.equal(burst.phase, "BURST"); assert.equal(me.encoreLock, null, "the form does not carry it");
  lock();
  for (let i = 0; i < 60 * 60 && burst.phase === "BURST"; i++) { me.hp = me.maxHp; sim.step({}); }
  assert.notEqual(burst.phase, "BURST"); assert.equal(me.encoreLock, null, "nor does the fighter after its form");
  assert.equal(me.lastEncoreMove, null, "and the next encore cannot name a move of the form");

  const teased = fight(); teased.sim.reviewPuppetRivals(true); const one = teased.state.player;
  one.encoreLock = { moveId: "pb-280", turns: 3 }; one.tauntTurns = 2; one.energy = 100;
  assert.ok(teased.sim.internals.beginCast(one, "pb-091", one.x + 200, one.y), "taunted out of the locked support move, it may strike");

  const other = fight(); other.sim.reviewPuppetRivals(true); const you = other.state.player;
  you.encoreLock = { moveId: "pb-280", turns: 3 }; you.decoyUsed = true; you.energy = 100;
  assert.ok(other.sim.internals.beginCast(you, "pb-091", you.x + 200, you.y), "pb-280 is spent for this battle, so the others are free again");
  const held = fight(); held.sim.reviewPuppetRivals(true); const they = held.state.player;
  they.encoreLock = { moveId: "pb-035", turns: 3 }; they.energy = 100;
  assert.ok(!held.sim.internals.beginCast(they, "pb-091", they.x + 200, they.y), "a lock on a move that still works holds");
  // A silence only pauses it, and looking at the fight (the HUD does so every frame) changes nothing.
  const quiet = fight(); quiet.sim.reviewPuppetRivals(true); const mute = quiet.state.player;
  mute.encoreLock = { moveId: "pb-026", turns: 3 }; mute.energy = 100; mute.silencedUntil = quiet.state.time + 1.3; quiet.sim.getSnapshot();
  assert.equal(mute.encoreLock?.turns, 3, "still sung to"); mute.silencedUntil = 0; quiet.sim.getSnapshot();
  assert.ok(!quiet.sim.internals.beginCast(mute, "pb-091", mute.x + 200, mute.y), "and it holds again when the silence is over");
});

test("the swap key is heard while the fighter attacks: the press waits for the blow to end", () => {
  const press = (at, over = {}, before = () => {}) => {
    const { sim, state } = fight(); sim.reviewPuppetRivals(true); const foe = state.rivals[0], me = state.player; before(state);
    foe.hp = foe.maxHp = 1e5; foe.x = me.x + 60; foe.y = me.y;
    for (let i = 0; i < at; i++) sim.step({ fire: true, autoAim: true });
    sim.step({ fire: true, autoAim: true, switchPartner: 2, ...over }); let waited = 0;
    while (waited < 60 && !state.player.recall && state.relay.active === 0) { sim.step({ fire: true, autoAim: true }); waited++; }
    return { taken: Boolean(state.player.recall) || state.relay.active !== 0, waited, state, sim };
  };
  let taken = 0; for (let at = 30; at < 150; at += 10) taken += press(at).taken ? 1 : 0;
  assert.ok(taken >= 11, `${taken} of 12 presses with the attack key held`);
  const gone = press(60, {}, state => { state.relay.team[1].hp = 0; });
  assert.equal(gone.taken, false); assert.equal(gone.state.relay.swapAsked, null, "a fallen partner is not waited for");
  const early = press(60, {}, state => { state.relay.switchCooldown = 5; });
  assert.equal(early.taken, false, "a press long before the key is ready again is not kept");
});

test("a replay of a fight played by hand shows that fight", () => {
  for (const seed of [3, 11, 29]) {
    const cfg = config({ seed, aiDifficulty: "normal", relayRivalDraft: undefined }), live = createDataArenaSimulation(cfg), tape = createRelayReplayRecorder(cfg);
    let a = seed; const random = () => { a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; return (a >>> 0) / 4294967296; };
    let angle = 0; const end = sim => { const s = sim.getSnapshot(); return JSON.stringify([s.player.x, s.player.y, s.player.hp, s.rivals[0]?.x, s.rivals[0]?.hp, s.stats.movesCast, s.relay.active]); };
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 25 === 0) angle = random() * Math.PI * 2;
      const input = { moveX: Math.cos(angle) * 0.87, moveY: Math.sin(angle) * 0.87, fire: i % 50 < 20, autoAim: true, cast: i % 70 === 0 ? i / 70 % 4 : null, switchPartner: i % 500 === 499 ? 2 : null };
      tape.record(input); live.step(input);
    }
    const saved = JSON.parse(JSON.stringify(tape.finalize())), again = createDataArenaSimulation(saved.config), player = createRelayReplayPlayer(saved);
    while (!player.isDone()) again.step(player.nextInput());
    assert.equal(end(again), end(live), `seed ${seed}`);
  }
});
