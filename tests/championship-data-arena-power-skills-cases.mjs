// POWER_SKILLS_20261228 (Owner 2026-12-28 「27招 PB 強力應該要放回一般招」): the 27 PB power moves are ordinary 3v3 moves.
import { movesTaughtByLook } from "../src/championship/modes/dataArena/dataArenaMoveLooks.js";
import test from "node:test";
import assert from "node:assert/strict";
import { PB324_MOVES, PB324_BY_ID, PB324_POWER_SKILLS, pb324FitsBody, pb324PartnerKit, TOXIC_MOON_SPECIES } from "../src/championship/modes/dataArena/dataArenaPb324Catalog.js";
import { RELAY_LOADOUTS, relayKit, relayMove } from "../src/championship/modes/dataArena/dataArenaRelay.js";
import { RELAY_ROSTER } from "../src/championship/modes/dataArena/dataArenaRelayRoster.js";
import { RELAY_POWER_MOVES } from "../src/championship/modes/dataArena/dataArenaRelayKits.js";
import { ARENA_NET_VERSION } from "../src/championship/modes/dataArena/dataArenaRemote.js";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";

const POWER = new Set(PB324_POWER_SKILLS);

test("no PB move is an ultimate any more, and the 27 cost, hit and wait like the other strong moves", () => {
  assert.equal(POWER.size, 27);
  assert.deepEqual(PB324_MOVES.filter((m) => m.ultimate).map((m) => m.id), []);
  for (const id of POWER) {
    const rule = relayMove(id), kept = relayMove(id, true);
    assert.ok(rule.damage >= 24 && rule.damage <= 44, `${id} damage ${rule.damage}`);
    assert.ok(rule.energy >= 24 && rule.energy <= 35, `${id} TP ${rule.energy}`);
    assert.ok(rule.cooldown <= 10, `${id} cooldown ${rule.cooldown}`);
    assert.ok(kept.damage >= 78 && kept.energy === 80, `${id} keeps its force where it is lent as an ultimate`);
  }
});

test("partners learn them, by element and body, and nobody starts with one", () => {
  const learners = new Map([...POWER].map((id) => [id, 0]));
  for (const p of RELAY_ROSTER) {
    const pool = RELAY_LOADOUTS[p.id], own = pool.filter((id) => POWER.has(id));
    assert.equal(new Set(pool).size, pool.length, p.id);
    assert.ok(own.length <= RELAY_POWER_MOVES, p.id);
    assert.deepEqual(relayKit(p.id, null, 4).moves.filter((id) => POWER.has(id)), [], `${p.id} starts as before`);
    for (const id of own) {
      learners.set(id, learners.get(id) + 1);
      if (!movesTaughtByLook(p.speciesIndex).includes(id)) assert.equal(PB324_BY_ID[id].element, p.element10, `${p.id} ${id}`);
      assert.ok(pb324FitsBody(p.speciesIndex, id), `${p.id} ${id}`);
      if (id === "pb-123") assert.ok(TOXIC_MOON_SPECIES.has(p.speciesIndex) || movesTaughtByLook(p.speciesIndex).includes(id), `${p.id} throws no trash`);
      assert.ok(relayKit(p.id, [id], 4).moves.includes(id), `${p.id} can equip ${id}`);
    }
  }
  for (const [id, count] of learners) assert.ok(count >= (id === "pb-244" ? 4 : 6), /* only machines blow themselves up (Owner 2026-12-29) */ `${id} has ${count} users`);
  assert.ok(pb324PartnerKit(34, "fire").pool.includes("pb-020"), "outside the roster too");
});

test("each of the 27 is cast as an ordinary move: no banner, no weather, one strong move's worth of damage", () => {
  const TEAM = ["relay-species-102", "relay-species-112", "relay-species-143"];
  for (const id of POWER) {
    const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", relayRules: "pb", seed: 7, partnerId: TEAM[0], relayReserveId: TEAM[1], relayThirdId: TEAM[2],
      controlMode: "MANUAL", relayFieldControls: true, relayFilms: false, relayManualBurst: true, relayPlayerSide: "left", relayArenaId: "field_bm01_01", relayAiSkill: 1, aiDifficulty: "hard", relayRivalRaising: 0 });
    const state = sim.getState(), { map } = sim.grid, me = state.player, foe = state.rivals[0];
    sim.reviewPuppetRivals(true);
    for (let i = 0; i < 400 && state.tournament.status !== "FIGHT"; i++) sim.step({});
    me.x = (map.cols * map.cell - 110) / 2; foe.x = me.x + 110; me.y = foe.y = map.rows * map.cell / 2;
    for (const body of [me, foe]) { body.hp = body.maxHp = 9000; body.energy = 100; body.cooldowns = {}; }
    sim.drainEvents();
    assert.ok(sim.internals.beginCast(me, id, foe.x, foe.y), id);
    let sum = 0;
    for (let i = 0; i < 360; i++) {
      sim.step({}); foe.burn = foe.poison = 0;
      for (const e of sim.drainEvents()) {
        if (e.type === "RIVAL_HIT") sum += e.amount;
        assert.ok(e.type !== "ULT_CAST" && e.type !== "WEATHER_START", `${id} ${e.type}`);
      }
    }
    assert.ok(sum >= 28 && sum <= 52, `${id} deals ${sum}`);
    assert.equal(me.hp, 9000, `${id} costs its user no health`);   // the auto partner would knock itself out with it
  }
});

test("a room does not pair this build with one that would cast them as ultimates", () => assert.ok(ARENA_NET_VERSION >= 8));
