// Owner 2026-12-29: scythes, swords and the puppet king's hammer are the bearer's own in its moves, and a thrown scythe has
// to come back to the hand before its bearer does anything else; a dash calls it back at once, even after one hit.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDataArenaSimulation } from "../src/championship/modes/dataArena/dataArenaSimulation.js";
import { SCYTHES, SCYTHE_THROW } from "../src/championship/modes/dataArena/dataArenaMoveLooks.js";
import { OWN_SCYTHES, OWN_WEAPON_PACK, SCYTHE_SWINGS, WEAPON_TOP, ownScytheOf, topWeaponOf } from "../src/championship/presentation/dataArena/dataArenaOwnWeapons.js";
import { missingPbMoveParts } from "../src/championship/presentation/dataArena/dataArenaPbPartLibrary.js";

const TEAM = { partnerId: "relay-species-121", relayReserveId: "relay-species-120", relayThirdId: "relay-species-119" };
function duel(speciesId, gap = 260) {
  const sim = createDataArenaSimulation({ mode: "RELAY", moveSystem: "v2", ...TEAM, controlMode: "MANUAL", seed: 5, relayRules: "pb", relayRivalDraft: false });
  for (let i = 0; i < 200; i++) sim.step({});
  const st = sim.getState(), P = st.player, R = st.rivals[0];
  st.reviewPuppetRivals = true;
  if (speciesId) P.speciesId = speciesId;
  P.kit = { ...P.kit, moves: [SCYTHE_THROW, "pb-013", "pb-015", "pb-037"] };
  Object.assign(P, { x: 520, y: 480, state: "NORMAL", stateTime: 0, dashTimer: 0, dashCharges: 1 }); Object.assign(R, { x: 520 + gap, y: 480 });
  for (const b of [P, R]) Object.assign(b, { vx: 0, vy: 0, kbx: 0, kby: 0, cast: null, lunge: null, recovery: 0, playOut: 0, followThrough: 0, cooldowns: {}, energy: 100, invulnerable: 0, hitstun: 0, guardTimer: 0, guardCooldown: 9, hp: 5000, maxHp: 5000 });
  sim.drainEvents();
  sim.step({ cast: 0, aimX: R.x, aimY: R.y });
  return { sim, st, P, R };
}
const until = (sim, done, most = 400) => { let n = 0; while (!done() && n < most) { sim.step({}); n++; } return n; };

test("a thrown scythe: its bearer stands until it is back, and the next move waits for it", () => {
  const { sim, P, R } = duel("species-183");
  assert.ok(until(sim, () => P.weaponOut) < 200, "it is thrown");
  const from = P.x; let back = null, time = 0;
  while (P.weaponOut && time < 300) {
    sim.step({ moveX: -1, cast: 1, aimX: R.x, aimY: R.y }); time++;
    back ??= sim.drainEvents().find(e => e.type === "WEAPON_BACK") ?? null;
    if (P.weaponOut) { assert.ok(Math.abs(P.x - from) < 1, "no step away"); assert.equal(P.cast, null, "no other move"); }
  }
  assert.ok(time < 150, `back in ${time} steps`);
  assert.ok(back?.seconds >= 0.16 && back.seconds <= 0.42 && back.casterId === P.id);
  until(sim, () => P.cast?.moveId === "pb-013", 40);
  assert.equal(P.cast?.moveId, "pb-013", "the tapped move comes as soon as it is back");
});

test("a dash calls the scythe back at once and gives up the hits still to come", () => {
  const { sim, st, P, R } = duel("species-183");
  until(sim, () => P.weaponOut);
  until(sim, () => R.hp < 5000);
  sim.drainEvents();
  sim.step({ dash: true, moveX: -1 });
  const events = sim.drainEvents();
  assert.equal(events.find(e => e.type === "WEAPON_BACK")?.seconds, 0.16);
  assert.equal(P.state, "DASH"); assert.equal(P.weaponOut, null); assert.equal(P.burstShots, null);
  for (let i = 0; i < 120; i++) { sim.step({}); assert.ok(!st.projectiles.some(p => p.moveId === SCYTHE_THROW && !p.dead), "nothing more is on its way"); }
  assert.equal(P.weaponOut, null);
});

test("anyone else plays the same move to its end as before: a dash waits", () => {
  const { sim, P } = duel(null);
  until(sim, () => P.burstShots);
  assert.equal(P.weaponOut ?? null, null);
  sim.step({ dash: true, moveX: -1 });
  assert.notEqual(P.state, "DASH");
});

test("a dash that cannot be made does not call it back", () => {
  const { sim, P } = duel("species-159");
  until(sim, () => P.weaponOut);
  P.dashCharges = 0; P.dashRecharge = 5;
  sim.step({ dash: true, moveX: -1 });
  assert.ok(P.weaponOut && P.burstShots);
});

test("it answers from the first throw of a match, before anything has set a stagger", () => {
  for (const id of ["species-149", "species-159", "species-183"]) {
    const { sim, P } = duel(id);
    delete P.hitstun;
    until(sim, () => P.weaponOut);
    sim.step({ dash: true, moveX: -1 });
    assert.equal(P.state, "DASH", id); assert.equal(P.weaponOut, null);
  }
});

test("a staggered bearer dashes out of it, and a dash goes before a guard", () => {
  const { sim, P } = duel("species-183");
  until(sim, () => P.weaponOut);
  P.hitstun = 0.5;
  sim.step({ dash: true, moveX: -1 });
  assert.equal(P.state, "DASH"); assert.equal(P.weaponOut, null);
  const both = duel("species-183");
  until(both.sim, () => both.P.weaponOut);
  both.sim.step({ guard: true });
  assert.ok(both.P.weaponOut, "a guard alone waits");
  both.sim.step({ dash: true, guard: true, moveX: -1 });
  assert.equal(both.P.state, "DASH", "the scythe only turns round for a dash that is made");
});

test("a partner knocked out in the middle of a throw leaves none of its shots to the next one", () => {
  const { sim, st, P } = duel("species-183");
  until(sim, () => P.burstShots);
  P.hp = 0;
  for (let i = 0; i < 400 && !(st.relay.active !== 0 && P.hp > 0); i++) { sim.step({}); if (st.relay.active !== 0) break; }
  assert.notEqual(st.relay.active, 0, "another one is in");
  assert.equal(P.burstShots ?? null, null); assert.equal(P.weaponOut ?? null, null);
});

test("every own weapon has its drawing, and its moves load it", () => {
  const pack = JSON.parse(readFileSync(new URL(`../assets/production/data-arena/pb-pixel-parts/${OWN_WEAPON_PACK}.json`, import.meta.url)));
  const clips = Object.keys(pack.clips ?? pack.parts ?? {});
  assert.deepEqual(Object.keys(OWN_SCYTHES).map(Number).sort((a, b) => a - b), [...SCYTHES].sort((a, b) => a - b));
  for (const { clip } of Object.values(OWN_SCYTHES)) assert.ok(clips.includes(clip), clip);
  for (const index of SCYTHES) {
    for (const id of [...SCYTHE_SWINGS, SCYTHE_THROW]) assert.ok(ownScytheOf(`species-${index}`, id), `${index} ${id}`);
    assert.equal(topWeaponOf(`species-${index}`).pack, OWN_WEAPON_PACK);
  }
  for (const index of [220, 138, 186, 198, 113, 162, 193]) assert.ok(topWeaponOf(`species-${index}`), `${index} spins with its sword`);
  assert.equal(topWeaponOf("species-121"), null);
  for (const id of [...SCYTHE_SWINGS, SCYTHE_THROW, WEAPON_TOP]) assert.ok(missingPbMoveParts([id]).includes(OWN_WEAPON_PACK), id);
});
