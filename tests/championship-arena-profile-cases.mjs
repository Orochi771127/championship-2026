// CORE_LOOP_CONVERGENCE_20261130: the one conversion from an individual's real stats to its 3v3 multipliers.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  ARENA_PROFILE_STATS, ARENA_STAGE_BONUS, arenaStatCompletion, arenaStageBonus, arenaPartnerProfile
} from "../src/championship/contracts/productArenaProfile.js";
import { createNativeHuntIndividual } from "../src/championship/hunt/capture/nativeHuntIndividual.js";

const require = createRequire(import.meta.url);
const hunt = require("../src/data/championship/catalogs/hunt-entry.r1.json");
const speciesOf = (index) => hunt.species.find((s) => s.speciesIndex === index);
const hex = (n) => n.toString(16).padStart(3, "0");
const fresh = (index, roll = 0) => createNativeHuntIndividual({ species: speciesOf(index), rng: { next: () => roll } }).fields;
/** The same individual with every stat moved to `share` of the way between its own bounds. */
function raisedTo(fields, share) {
  const next = { ...fields };
  for (const stat of ARENA_PROFILE_STATS) {
    const upper = next[hex(0xa8 + stat.bound * 8)], lower = next[hex(0xac + stat.bound * 8)];
    next[stat.value] = Math.round(lower + (upper - lower) * share);
  }
  return next;
}

test("completion is the stat's place between its own bounds, clamped, and 0 when the range is unknown", () => {
  assert.equal(arenaStatCompletion({ value: 600, lower: 600, upper: 1070 }), 0);
  assert.equal(arenaStatCompletion({ value: 1070, lower: 600, upper: 1070 }), 1);
  assert.equal(arenaStatCompletion({ value: 835, lower: 600, upper: 1070 }), 0.5);
  assert.equal(arenaStatCompletion({ value: 5000, lower: 600, upper: 1070 }), 1);
  assert.equal(arenaStatCompletion({ value: 10, lower: 600, upper: 1070 }), 0);
  for (const bad of [{}, { value: 1, lower: 5, upper: 5 }, { value: NaN, lower: 0, upper: 9 }, undefined]) assert.equal(arenaStatCompletion(bad), 0);
});

test("each of the six stats has one job, and the stage is a small bonus", () => {
  assert.deepEqual(ARENA_PROFILE_STATS.map((s) => s.id), ["HP", "TP", "ATK", "DEF", "WIS", "SPD"]);
  assert.deepEqual(ARENA_PROFILE_STATS.map((s) => s.job), ["life", "energy", "melee", "guard", "ranged", "speed"]);
  assert.equal(new Set(ARENA_PROFILE_STATS.map((s) => s.job)).size, 6);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(arenaStageBonus), [1, 1, 1, 1.05, 1.1, 1.15]);
  assert.ok(Object.values(ARENA_STAGE_BONUS).every((share) => share > 0 && share <= 0.15));
});

test("a partner the player does not hold fights at its stage alone", () => {
  assert.deepEqual(arenaPartnerProfile({ generation: 3 }), { stage: 1, completion: { HP: 0, TP: 0, ATK: 0, DEF: 0, WIS: 0, SPD: 0 }, resist: { HEAT: 0, COLD: 0, LIGHT: 0, DARK: 0, THUNDER: 0 }, raised: 0, life: 1, melee: 1, ranged: 1, guard: 1, speed: 1, energy: 1 });
  const ultimate = arenaPartnerProfile({ generation: 6 });
  assert.deepEqual([ultimate.life, ultimate.melee, ultimate.ranged, ultimate.guard, ultimate.speed, ultimate.energy], [1.15, 1.15, 1.15, 1, 1, 1]);
});

test("a fresh catch of a real species starts near the bottom of its own range; raising it to the top gives the full gain", () => {
  for (const [index, generation] of [[34, 3], [121, 4], [187, 6]]) {
    const caught = fresh(index), stage = arenaStageBonus(generation);
    const low = arenaPartnerProfile({ fields: caught, generation });
    for (const stat of ARENA_PROFILE_STATS) assert.ok(low.completion[stat.id] >= 0 && low.completion[stat.id] < 0.2, `${index} ${stat.id} ${low.completion[stat.id]}`);
    const full = arenaPartnerProfile({ fields: raisedTo(caught, 1), generation });
    assert.equal(full.raised, 1);
    assert.equal(full.life, Math.round(stage * 1.25 * 10000) / 10000);
    assert.equal(full.melee, full.life);
    assert.equal(full.ranged, full.life);
    assert.deepEqual([full.guard, full.speed, full.energy], [1.2, 1.15, 1.15]);
  }
});

test("the same raising gives every stage the same share: the stage is the only difference", () => {
  const half = [[34, 3], [121, 4], [187, 6]].map(([index, generation]) => arenaPartnerProfile({ fields: raisedTo(fresh(index), 0.5), generation }));
  for (const profile of half) {
    assert.ok(Math.abs(profile.raised - 0.5) < 0.02);
    assert.ok(Math.abs(profile.life / profile.stage - 1.125) < 0.005);
  }
  assert.ok(half[0].life < half[1].life && half[1].life < half[2].life);
  // 究極體 over 成長期 at the same raising is the stage bonus, not the original's five to seven times.
  assert.ok(Math.abs(half[2].life / half[0].life - 1.15) < 0.01);
});

test("the conversion is pure: the same individual always reads the same, and the fields are not changed", () => {
  const caught = fresh(121, 3), copy = structuredClone(caught);
  const a = arenaPartnerProfile({ fields: caught, generation: 4 }), b = arenaPartnerProfile({ fields: caught, generation: 4 });
  assert.deepEqual(a, b);
  assert.deepEqual(caught, copy);
  assert.ok(Object.isFrozen(a) && Object.isFrozen(a.completion));
});

test("the gains stay inside the band the Owner was shown (life and damage at most +25 %, stage at most +15 %)", () => {
  const top = arenaPartnerProfile({ fields: raisedTo(fresh(187), 1), generation: 6 });
  assert.equal(top.life, 1.4375);
  assert.ok(top.life <= 1.25 * 1.15 + 1e-9);
  // With the Sync Level's own Lv.50 multiplier (1.296) on top this is the x1.86 of the worked table.
  assert.equal(Math.round(top.life * 1.296 * 100) / 100, 1.86);
});

test("the AI rival's own raising share grows with the tamer rank and stops at half (ARENA_SPEED_RIVAL_20261201)", async () => {
  const { arenaRivalCompletion, arenaTierProfile, ARENA_RIVAL_RAISING } = await import("../src/championship/contracts/productArenaProfile.js");
  assert.equal(arenaRivalCompletion(0), ARENA_RIVAL_RAISING.base);
  assert.equal(arenaRivalCompletion(null), ARENA_RIVAL_RAISING.base, "an unknown rank reads as rank 0");
  assert.ok(arenaRivalCompletion(5) > arenaRivalCompletion(2));
  assert.equal(arenaRivalCompletion(99), ARENA_RIVAL_RAISING.max);
  const half = arenaTierProfile(0.5);
  assert.deepEqual([half.life, half.melee, half.ranged, half.guard, half.speed, half.energy], [1.125, 1.125, 1.125, 1.1, 1.075, 1.075]);
});
