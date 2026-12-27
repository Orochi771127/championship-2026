// Arena partner profile -- OWNER_APPROVED_ADAPTATION 2026-11-30 (CORE_LOOP_CONVERGENCE_20261130,
// docs/coordination/OWNER_DIRECTION.md).
//
// NOT original behaviour. The Owner asked for one set of battle numbers: 「你不是應該先把整個戰鬥的數值那些統整嗎？」.
// The auto battle already fights with the individual's real stats. The 3v3 gave every partner 120 or 135 HP by body
// form and counted only its Sync Level and mood. This module is the one conversion from an individual's real stats
// to its 3v3 multipliers, so raising a partner means the same partner in both battles.
//
// How an individual is read:
//
//   The original puts every stat on one shared ladder; a species stands on its own rung and an individual grows
//   from that rung towards three rungs higher (hunt/capture/nativeHuntIndividual.js). A 究極體 therefore has five
//   to seven times the HP and attack of a 成長期, and a 成長期 gains far more from raising, in proportion, than a
//   究極體 does. Neither is carried over. What is carried over is how far each stat has come between the
//   individual's own lower and upper bound:
//
//     completion = clamp((value - lower) / (upper - lower), 0, 1)
//
//   so a fully raised partner of any stage gains the same share, and the stage is a small bonus of its own
//   (Owner 2026-11-30: 「加成」).
//
// Each of the six stats has one job in the 3v3. The gains are starting numbers, to be tuned by measurement:
//
//   HP   058  life                        x (1 + 0.25 c)
//   TP   05c  energy regeneration         x (1 + 0.15 c)
//   ATK  060  damage of close-range moves x (1 + 0.25 c)
//   DEF  064  damage taken                / (1 + 0.20 c)
//   WIS  068  damage of ranged moves      x (1 + 0.25 c)
//   SPD  06c  walking, dash and dodge     x (1 + 0.15 c)   (ARENA_SPEED_RIVAL_20261201: was 0.08)
//
// The stage bonus multiplies life and both damages: 成熟期 +5 %, the fifth stage +10 %, 究極體 +15 %.
//
// ARENA_SPEED_RIVAL_20261201 (Owner 2026-12-01, 「都同意」): the AI rival no longer copies the player's raising.
// It fights at a raising share of its own that grows with the tamer rank (arenaRivalCompletion), the same share in
// every stat, and at its own species' stage.
//
// The Sync Level keeps its own multiplier (productSyncLevel.syncArenaPower) and the mood its own; neither is
// counted here, so nothing is counted twice. Pure: numbers in, numbers out. Nothing is saved.

import { deepFreeze } from "./championshipContracts.js";
import { normalizePartnerGrade } from "./productLineFusion.js";
import { GRADE_SHIFT_SHARE } from "./productPartnerStats.js";

export const ARENA_PROFILE_RECORD = "CORE_LOOP_CONVERGENCE_20261130";

/** The six stats: the word that holds the value, the bound pair index, the job in the 3v3 and the gain when full. */
export const ARENA_PROFILE_STATS = deepFreeze([
  { id: "HP", value: "058", bound: 0, job: "life", gain: 0.25 },
  { id: "TP", value: "05c", bound: 1, job: "energy", gain: 0.15 },
  { id: "ATK", value: "060", bound: 2, job: "melee", gain: 0.25 },
  { id: "DEF", value: "064", bound: 3, job: "guard", gain: 0.2 },
  { id: "WIS", value: "068", bound: 4, job: "ranged", gain: 0.25 },
  { id: "SPD", value: "06c", bound: 5, job: "speed", gain: 0.15 }
]);
/**
 * The AI rival's raising share by tamer rank: base + perRank x rank, at most max. A partner's whole training budget
 * (100 points, 50 a stat) fills a third of its six stats, so a share of 0.33 is a partner trained to the end. The rival
 * of an open match stays near half of that (Owner 2026-12-28: 「AI太強」; it stood at 0.33 at rank 5 and 0.5 at the top,
 * more than any player can reach). `full` is the old curve, for the fights that were not to get easier: gatekeepers
 * (Owner, the same day: 「但王關不會難」) and fights with a stake on stronger rivals (「no easy money」, 2026-11-10).
 */
export const ARENA_RIVAL_RAISING = deepFreeze({ base: 0.05, perRank: 0.012, max: 0.17, full: { base: 0.1, perRank: 0.045, max: 0.5 } });
/** Resistance words in native order (070 heat, 074 cold, 078 light, 07c dark, 080 thunder). */
export const ARENA_RESIST_AXES = Object.freeze(["HEAT", "COLD", "LIGHT", "DARK", "THUNDER"]);
/** The most a fully raised resistance takes off a hit of its elements. */
export const ARENA_RESIST_CUT = 0.1;
/** Generation index -> the share its stage adds to life and damage (1-3: none). */
export const ARENA_STAGE_BONUS = deepFreeze({ 4: 0.05, 5: 0.1, 6: 0.15 });

const hex = (n) => n.toString(16).padStart(3, "0");
const word = (fields, key) => { const n = Number(fields?.[key]); return Number.isFinite(n) ? n : null; };
const round4 = (n) => Math.round(n * 10000) / 10000;

/** How far a stat has come between its own bounds, 0..1. Unknown or empty ranges read as 0. */
export function arenaStatCompletion({ value, lower, upper } = {}) {
  if (![value, lower, upper].every(Number.isFinite) || upper <= lower) return 0;
  return Math.max(0, Math.min(1, (value - lower) / (upper - lower)));
}

/** The stage's multiplier on life and damage. */
export function arenaStageBonus(generation) {
  return 1 + (ARENA_STAGE_BONUS[generation] ?? 0);
}

/**
 * One partner's 3v3 multipliers. `fields` are the individual's own words (null for a partner the player does not
 * hold: it fights at its stage alone). `life`, `melee`, `ranged`, `speed` and `energy` multiply; `guard` divides
 * the damage taken. `raised` is the mean completion, for one glance on a card.
 */
export function arenaPartnerProfile({ fields = null, generation = 3, grade = null } = {}) {
  const stage = arenaStageBonus(generation);
  const completion = {};
  const factor = {};
  // PARTNER_STATS_BUDGET_20261201: the grade is the individual's own values. Its bounds already sit higher, which the
  // completion cannot see, so the 3v3 multiplies each stat by 1 + 0.15 x q / 100 as well (S about +13-15 %).
  const q = normalizePartnerGrade(grade)?.q ?? null;
  const individual = {};
  for (const [i, stat] of ARENA_PROFILE_STATS.entries()) individual[stat.job] = 1 + (q ? GRADE_SHIFT_SHARE * q[i] / 100 : 0);
  for (const stat of ARENA_PROFILE_STATS) {
    const c = fields ? arenaStatCompletion({
      value: word(fields, stat.value), upper: word(fields, hex(0xa8 + stat.bound * 8)), lower: word(fields, hex(0xac + stat.bound * 8))
    }) : 0;
    completion[stat.id] = round4(c);
    factor[stat.job] = (1 + stat.gain * c) * individual[stat.job];
  }
  // The five resistances (heat 070, cold 074, light 078, dark 07c, thunder 080; bounds 6..10): each takes up to 10 % off
  // its two elements in the 3v3 (PARTNER_STATS_BUDGET_20261201, resistances folded into defence).
  const resist = {};
  for (const [i, id] of ARENA_RESIST_AXES.entries()) {
    const at = 6 + i;
    resist[id] = fields ? round4(arenaStatCompletion({ value: word(fields, hex(0x70 + i * 4)), upper: word(fields, hex(0xa8 + at * 8)), lower: word(fields, hex(0xac + at * 8)) })) : 0;
  }
  return deepFreeze({
    stage: round4(stage),
    completion,
    resist,
    raised: round4(ARENA_PROFILE_STATS.reduce((sum, stat) => sum + completion[stat.id], 0) / ARENA_PROFILE_STATS.length),
    life: round4(stage * factor.life),
    melee: round4(stage * factor.melee),
    ranged: round4(stage * factor.ranged),
    guard: round4(factor.guard),
    speed: round4(factor.speed),
    energy: round4(factor.energy)
  });
}

/** The AI rival's raising share at a tamer rank, on the open curve or the `full` one; an unknown rank reads as rank 0. */
export function arenaRivalCompletion(rank, full = false) {
  const r = Number.isSafeInteger(rank) && rank > 0 ? rank : 0, curve = full ? ARENA_RIVAL_RAISING.full : ARENA_RIVAL_RAISING;
  return round4(Math.min(curve.max, curve.base + curve.perRank * r));
}

/** A profile with the same completion in every stat (the AI rival's), without the stage: the caller adds its own. */
export function arenaTierProfile(completion = 0) {
  const c = Math.max(0, Math.min(1, Number.isFinite(completion) ? completion : 0));
  const factor = Object.fromEntries(ARENA_PROFILE_STATS.map((stat) => [stat.job, round4(1 + stat.gain * c)]));
  return deepFreeze({ completion: round4(c), life: factor.life, melee: factor.melee, ranged: factor.ranged, guard: factor.guard,
    speed: factor.speed, energy: factor.energy });
}
