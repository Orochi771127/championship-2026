// Every power move of the 3v3 follows the one damage rule (TRIAL_ULT_DAMAGE): about twice an ordinary move, never a knock-out on its own.
// Eleven of them flew out as shots and missed it (review 2026-12-24); the Owner asked for the rule to hold for all.
import test from "node:test";
import assert from "node:assert/strict";
import { relayKit, relayMove } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { RELAY_ROSTER } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";
import { createDataArenaSimulation, RELAY_POWER_HOLD_SECONDS } from "../src/championship/modes/dataArena/dataArenaSimulation.js";

// (This team has no resonance, which would rightly add its own share to a power move; the middle of this field is dry ground.)
const RULE = 0.55, TEAM = ["relay-species-102", "relay-species-112", "relay-species-143"];
const POWER_MOVES = [...new Set(RELAY_ROSTER.map(({ id }) => relayKit(id, null, 4).ultimate))].sort();

function onDryGround(gap) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", relayRules: "pb", seed: 7, partnerId: TEAM[0], relayReserveId: TEAM[1], relayThirdId: TEAM[2],
    controlMode: "MANUAL", relayFieldControls: true, relayFilms: false, relayManualBurst: true, relayPlayerSide: "left", relayArenaId: "field_bm01_01", relayAiSkill: 1, aiDifficulty: "hard", relayRivalRaising: 0 });
  const state = sim.getState(), { map } = sim.grid, me = state.player, foe = state.rivals[0]; sim.reviewPuppetRivals(true);
  for (let i = 0; i < 400 && state.tournament.status !== "FIGHT"; i++) sim.step({});
  me.x = (map.cols * map.cell - gap) / 2; foe.x = me.x + gap; me.y = foe.y = map.rows * map.cell / 2;
  for (const body of [me, foe]) { body.hp = body.maxHp = 9000; body.energy = 100; body.cooldowns = {}; }
  sim.drainEvents(); return { sim, player: me, rival: foe };
}
function dealt(moveId, side, ultimate) {
  const { sim, player, rival } = onDryGround(110), [me, foe] = side === "player" ? [player, rival] : [rival, player];
  assert.ok(sim.internals.beginCast(me, moveId, foe.x, foe.y, { ultimate }), `${moveId} is cast by the ${side}`);
  let sum = 0; const hit = side === "player" ? "RIVAL_HIT" : "PLAYER_HIT";
  for (let i = 0; i < 420; i++) { sim.step({}); foe.burn = foe.poison = 0; for (const e of sim.drainEvents()) if (e.type === hit) sum += e.amount; }
  return sum;
}

// A fan of lances lands whole at this distance, and the two dashes of a skill share its blow.
const worth = (id, ultimate) => { const move = relayMove(id, ultimate); return move.damage * (move.type === "LANCE" ? move.count : 1); };

test("every power move of the roster hits by the same rule, thrown by the player or by a rival", () => {
  assert.ok(POWER_MOVES.length >= 30, `${POWER_MOVES.length} power moves`);
  const off = [];
  for (const id of POWER_MOVES) for (const side of ["player", "rival"]) {
    const ratio = dealt(id, side, true) / dealt(id, side, false) / (worth(id, true) / worth(id, false));
    if (!(Math.abs(ratio - RULE) < 0.03)) off.push(`${id} ${side} ${ratio.toFixed(2)}`);
  }
  assert.deepEqual(off, []);
});

test("a power shot still flies through an ordinary shot it meets: the rule is for what it does to a fighter", () => {
  for (const [power, other] of [["pb-194", "pb-074"], ["pb-020", "pb-272"], ["pb-065", "pb-074"], ["pb-138", "pb-137"], ["pb-235", "pb-180"]]) for (const side of ["player", "rival"]) {
    const { sim, player, rival } = onDryGround(420), [me, foe] = side === "player" ? [player, rival] : [rival, player];
    // Both leave so that they meet between the two fighters: the slower windup starts first.
    const lead = Math.round((Math.max(0.18, sim.moveInfo(power, true).windup) + RELAY_POWER_HOLD_SECONDS - sim.moveInfo(other, false).windup) * 60);
    const casts = [[Math.max(0, -lead), me, foe, power, true], [Math.max(0, lead), foe, me, other, false]]; let met = null; const landed = { [power]: 0, [other]: 0 };
    for (let i = 0; i < 300; i++) {
      for (const [at, from, to, id, ultimate] of casts) if (i === at) assert.ok(sim.internals.beginCast(from, id, to.x, to.y, { ultimate }), id);
      sim.step({});
      for (const e of sim.drainEvents()) { if (e.type === "CLASH") met ??= e.kind; if (/^(RIVAL|PLAYER)_HIT$/.test(e.type) && e.contact?.moveId in landed) landed[e.contact.moveId] += e.amount; }
    }
    assert.equal(met, "HEAVY_CLASH", `${power} meets ${other}`); assert.ok(landed[power] > 0, `${power} of the ${side} is not erased by ${other}`); assert.equal(landed[other], 0, `${other} is`);
  }
});
