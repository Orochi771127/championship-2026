// Every power move of the 3v3 follows the one damage rule (TRIAL_ULT_DAMAGE): about twice an ordinary move, never a knock-out on its own.
// Eleven of them flew out as shots and missed it (review 2026-12-24); the Owner asked for the rule to hold for all.
import test from "node:test";
import assert from "node:assert/strict";
import { relayKit, relayMove } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { RELAY_ROSTER } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";

// (This team has no resonance, which would rightly add its own share to a power move; the middle of this field is dry ground.)
const RULE = 0.55, TEAM = ["relay-species-102", "relay-species-112", "relay-species-143"];
const POWER_MOVES = [...new Set(RELAY_ROSTER.map(({ id }) => relayKit(id, null, 4).ultimate))].sort();

function dealt(moveId, side, ultimate) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", relayRules: "pb", seed: 7, partnerId: TEAM[0], relayReserveId: TEAM[1], relayThirdId: TEAM[2],
    controlMode: "MANUAL", relayFieldControls: true, relayFilms: false, relayManualBurst: true, relayPlayerSide: "left", relayArenaId: "field_bm01_01", relayAiSkill: 1, aiDifficulty: "hard", relayRivalRaising: 0 });
  const state = sim.getState(); sim.reviewPuppetRivals(true);
  for (let i = 0; i < 400 && state.tournament.status !== "FIGHT"; i++) sim.step({});
  const [me, foe] = side === "player" ? [state.player, state.rivals[0]] : [state.rivals[0], state.player], { map } = sim.grid;
  me.x = map.cols * map.cell / 2; me.y = map.rows * map.cell / 2; foe.x = me.x + 110; foe.y = me.y;
  foe.hp = foe.maxHp = 9000; me.energy = 100; me.cooldowns = {}; sim.drainEvents();
  assert.ok(sim.internals.beginCast(me, moveId, foe.x, foe.y, { ultimate }), `${moveId} is cast by the ${side}`);
  let sum = 0; const hit = side === "player" ? "RIVAL_HIT" : "PLAYER_HIT";
  for (let i = 0; i < 420; i++) { sim.step({}); foe.burn = foe.poison = 0; for (const e of sim.drainEvents()) if (e.type === hit) sum += e.amount; }
  return sum;
}

test("every power move of the roster hits by the same rule, thrown by the player or by a rival", () => {
  assert.ok(POWER_MOVES.length >= 30, `${POWER_MOVES.length} power moves`);
  const off = [];
  for (const id of POWER_MOVES) for (const side of ["player", "rival"]) {
    const ratio = dealt(id, side, true) / dealt(id, side, false) / (relayMove(id, true).damage / relayMove(id, false).damage);
    if (!(Math.abs(ratio - RULE) < 0.03)) off.push(`${id} ${side} ${ratio.toFixed(2)}`);
  }
  assert.deepEqual(off, []);
});
