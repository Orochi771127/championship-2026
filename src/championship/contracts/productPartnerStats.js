// Partner stats: grade as individual values, and a training budget -- OWNER_APPROVED_ADAPTATION 2026-12-01
// (PARTNER_STATS_BUDGET_20261201, docs/coordination/OWNER_DIRECTION.md).
//
// NOT original behaviour; the real-time ranch only. The Owner asked for the Pokémon pattern: each species has its own
// base, a better individual is stronger for good, and training is a budget spent in one direction or another
// (「可能最多就100點吧…HP練滿然後相對應的另一個點數就會比較少」; Pokémon Champions: 66 points, at most 32 in one stat).
//
// How a partner's six stats (HP 058, TP 05c, attack 060, defence 064, wisdom 068, speed 06c) are read:
//
//   species  The native bounds (nativeHuntIndividual: lower = the species' rung, upper = three rungs higher). They are
//            recomputed from the species, never stored as truth here.
//   grade    "Individual values": both bounds move up by shift = floor(0.15 x q / 100 x nativeUpper) for that stat's
//            quality q (C 0-34, B 35-64, A 65-84, S 85-100, UR 100-120), so a fully trained S stays about 13-15 %
//            above a fully trained C of its species. This replaces the 2026-11-17 head start.
//   training The share c of the (shifted) range a stat has climbed. 50 x c is that stat's training points: at most 50
//            in one stat, at most 100 in all six. A partner over 100 has every share scaled by 100 / total, so training
//            one stat further takes from the others (an existing save is scaled back the same way).
//
// The shift is applied only to bounds this module recognises (the native formula, or the native formula plus a
// shift): anything else keeps its bounds and is only held to the budget. Pure: numbers in, numbers out.

import { deepFreeze } from "./championshipContracts.js";
import { creatureStatValue } from "../battle/battleCreatureBuild.js";
import { nativeHuntSpeciesByIndex } from "../hunt/capture/nativeHuntSources.js";
import { GRADE_STATS, normalizePartnerGrade } from "./productLineFusion.js";

export const PARTNER_STATS_RECORD = "PARTNER_STATS_BUDGET_20261201";
export const TRAINING_BUDGET = deepFreeze({ total: 100, perStat: 50 });
export const GRADE_SHIFT_SHARE = 0.15;
export const PARTNER_STAT_IDS = Object.freeze(["HP", "TP", "ATK", "DEF", "WIS", "SPD"]);

const hex = (n) => n.toString(16).padStart(3, "0");
const upperKey = (i) => hex(0xa8 + i * 8);
const lowerKey = (i) => hex(0xac + i * 8);
const floorUnit = (n, unit) => Math.floor(n / unit) * unit;

/** The species' own bounds of stat i (0..5) as the native constructor writes them, or null for an unknown species. */
export function nativeStatBounds(speciesIndex, i) {
  let species = null;
  try { species = nativeHuntSpeciesByIndex(speciesIndex); } catch { return null; }
  const rung = species?.rungs?.[i];
  if (!Number.isInteger(rung)) return null;
  const unit = GRADE_STATS[i].unit;
  try {
    return { lower: creatureStatValue(rung, i), upper: creatureStatValue(Math.min(24, rung + 3), i) - unit, unit };
  } catch { return null; }
}

/** How far stat i of a grade lifts both bounds (0 without a grade). */
export function gradeStatShift(grade, i, nativeUpper) {
  const q = normalizePartnerGrade(grade)?.q?.[i];
  if (!Number.isFinite(q) || !Number.isFinite(nativeUpper) || nativeUpper <= 0) return 0;
  return floorUnit(GRADE_SHIFT_SHARE * (q / 100) * nativeUpper, GRADE_STATS[i].unit);
}

/** The share 0..1 each of the six stats has climbed inside its own (current) bounds. */
export function partnerStatShares(fields) {
  return GRADE_STATS.map((stat, i) => {
    const upper = fields?.[upperKey(i)] | 0, lower = fields?.[lowerKey(i)] | 0, value = fields?.[stat.key] | 0;
    return upper > lower ? Math.max(0, Math.min(1, (value - lower) / (upper - lower))) : 0;
  });
}

/** Training points of each stat (0..50) and their total, for the partner screen (largest remainder, so six stats
 * at 16.67 read 17/17/17/17/16/16 = 100, never 102). */
export function partnerTrainingPoints(fields) {
  const exact = partnerStatShares(fields).map((c) => c * TRAINING_BUDGET.perStat);
  const total = Math.min(TRAINING_BUDGET.total, Math.round(exact.reduce((a, b) => a + b, 0)));
  const points = exact.map(Math.floor);
  let left = total - points.reduce((a, b) => a + b, 0);
  for (const i of exact.map((v, i) => i).sort((a, b) => (exact[b] - points[b]) - (exact[a] - points[a]))) {
    if (left <= 0) break;
    if (points[i] < TRAINING_BUDGET.perStat) { points[i] += 1; left -= 1; }
  }
  return deepFreeze({ points, total: points.reduce((a, b) => a + b, 0), budget: TRAINING_BUDGET.total, perStat: TRAINING_BUDGET.perStat });
}

/**
 * The profile with its grade shift in place and its training held to the budget. Returns the same object when
 * nothing changes, so callers can compare by identity.
 */
export function applyPartnerStatRules(profile, grade = null) {
  const fields = profile?.fields;
  if (!fields) return profile;
  const next = { ...fields };
  let changed = false;
  GRADE_STATS.forEach((stat, i) => {
    const native = nativeStatBounds(fields["000"], i);
    if (!native) return;
    const curUpper = next[upperKey(i)] | 0, curLower = next[lowerKey(i)] | 0;
    const curShift = curLower - native.lower;
    // Recognised: native bounds, or native bounds moved up together by a whole number of units.
    if (curShift < 0 || curUpper - native.upper !== curShift || curShift % native.unit !== 0) return;
    const shift = gradeStatShift(grade, i, native.upper);
    if (shift === curShift) return;
    const delta = shift - curShift, lower = native.lower + shift, upper = native.upper + shift;
    next[upperKey(i)] = upper >>> 0; next[lowerKey(i)] = lower >>> 0;
    // A gachapon boost may sit above the upper bound: that excess is kept, never clamped away.
    const excess = Math.max(0, (next[stat.key] | 0) - curUpper);
    next[stat.key] = (Math.max(lower, Math.min(upper, (next[stat.key] | 0) - excess + delta)) + excess) >>> 0;
    if (stat.current) next[stat.current] = Math.max(0, Math.min(next[stat.key], (next[stat.current] | 0) + Math.max(0, delta))) >>> 0;
    changed = true;
  });
  const shares = partnerStatShares(next);
  const total = shares.reduce((a, b) => a + b, 0) * TRAINING_BUDGET.perStat;
  if (total > TRAINING_BUDGET.total + 1e-9) {
    const scale = TRAINING_BUDGET.total / total;
    const excessOf = GRADE_STATS.map((stat, i) => Math.max(0, (next[stat.key] | 0) - (next[upperKey(i)] | 0)));
    // Floor each stat to its unit, then hand the leftover units back largest remainder first while the total stays
    // within the budget (flooring alone loses up to a unit a stat).
    const plan = GRADE_STATS.map((stat, i) => {
      const upper = next[upperKey(i)] | 0, lower = next[lowerKey(i)] | 0, span = upper - lower;
      const exact = span > 0 ? shares[i] * scale * span : 0, floored = floorUnit(exact, stat.unit);
      return { stat, i, lower, span, offset: floored, remainder: exact - floored };
    });
    const points = () => plan.reduce((sum, p) => sum + (p.span > 0 ? p.offset / p.span : 0), 0) * TRAINING_BUDGET.perStat;
    for (const p of [...plan].sort((a, b) => b.remainder / (b.stat.unit || 1) - a.remainder / (a.stat.unit || 1))) {
      if (p.span <= 0 || p.offset + p.stat.unit > p.span) continue;
      p.offset += p.stat.unit;
      if (points() > TRAINING_BUDGET.total + 1e-9) p.offset -= p.stat.unit;
    }
    for (const { stat, i, lower, span, offset } of plan) {
      if (span <= 0) continue;
      // The budget scales the trained share only; a gachapon boost above the upper bound rides on top untouched.
      const value = lower + offset + excessOf[i];
      if (value !== (next[stat.key] | 0)) {
        next[stat.key] = value >>> 0;
        if (stat.current) next[stat.current] = Math.min(next[stat.current] | 0, value) >>> 0;
        changed = true;
      }
    }
  }
  return changed ? { ...profile, fields: next } : profile;
}
