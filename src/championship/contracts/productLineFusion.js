// Partner grades and line fusion -- OWNER_APPROVED_ADAPTATION 2026-11-17
// (LINE_FUSION_TAMER_TALENTS_DESIGN_20261117, docs/planning/LINE_FUSION_AND_HUNT_HERDS_PLAN_2026-11-17_ZH_TW.md).
//
// NOT original behaviour. The native hunt roll gives each wild individual only a
// 4-10 % spread between its lower bound and lower bound + half a rung, so two
// catches of one species feel the same. A product grade S/A/B/C, rolled from
// product noise keyed by the individual's own native values (the native RNG is
// never read), gives a caught partner a head start inside its own bounds:
//
//   target = lower + unit * floor(q / 100 * 0.4 * (upper - lower) / unit)
//   value  = min(upper, max(native value, target))
//
// for HP 058, TP 05c, attack 060, defense 064, wisdom 068 and speed 06c, whose
// bounds the native writer 02092FC8 stores at 0xa8 + i*8 (upper) and 0xac + i*8
// (lower). The upper bound never moves: a high grade starts faster, the ceiling
// stays the same for every catch.
//
// Pure: numbers in, numbers out. The grade is saved beside the partner's Sync
// record (progression.syncLevels.partners[id].grade).

import { deepFreeze } from "./championshipContracts.js";

// UR (Owner 2026-12-01): one grade above S, about 1 in 100 catches, taken out of S. Its quality
// runs past 100, so its head start reaches further than any S; a faint rainbow aura marks it.
export const PARTNER_GRADES = deepFreeze([
  { id: "UR", weight: 1, q: [100, 120] },
  { id: "S", weight: 4, q: [85, 100] },
  { id: "A", weight: 20, q: [65, 84] },
  { id: "B", weight: 35, q: [35, 64] },
  { id: "C", weight: 40, q: [0, 34] }
]);
export const PARTNER_GRADE_IDS = Object.freeze(PARTNER_GRADES.map((entry) => entry.id));
/** Wild instincts whose catches are never below A. */
export const GRADE_FLOOR_A_INSTINCTS = Object.freeze(["ELITE", "ANCESTOR"]);
export const GRADE_HEAD_START_SHARE = 0.4;
/** HP, TP, attack, defense, wisdom, speed: [max word, bound index i, unit]. */
export const GRADE_STATS = deepFreeze([
  { key: "058", bound: 0, unit: 10, current: "050" },
  { key: "05c", bound: 1, unit: 1, current: "054" },
  { key: "060", bound: 2, unit: 1 },
  { key: "064", bound: 3, unit: 1 },
  { key: "068", bound: 4, unit: 1 },
  { key: "06c", bound: 5, unit: 1 }
]);
/** Product noise salts: 0x50 the grade, 0x51..0x56 the six q values. */
export const GRADE_SALT = 0x50;

const hex = (n) => n.toString(16).padStart(3, "0");
const unitNoise = (n) => (Number.isFinite(n) && n >= 0 && n < 1 ? n : 0);
const gradeRule = (id) => PARTNER_GRADES.find((entry) => entry.id === id) ?? null;

/**
 * The grade `noise` in [0, 1) lands on (UR first). `highPercent` (the hunter talent 識貨) raises the UR, S and A
 * chances by that much of themselves; the share comes out of C first, then B.
 */
export function gradeFromNoise(noise, highPercent = 0) {
  const weights = PARTNER_GRADES.map((entry) => entry.weight);
  if (highPercent > 0) {
    let moved = 0;
    for (const i of [0, 1, 2]) { const add = weights[i] * highPercent / 100; weights[i] += add; moved += add; }
    for (const i of [4, 3]) { const take = Math.min(weights[i], moved); weights[i] -= take; moved -= take; }
  }
  let at = unitNoise(noise) * 100;
  for (const [i, entry] of PARTNER_GRADES.entries()) { if (at < weights[i]) return entry.id; at -= weights[i]; }
  return PARTNER_GRADES[PARTNER_GRADES.length - 1].id;
}

/**
 * One wild partner's grade. `noise(salt)` returns product noise in [0, 1) for a
 * salt; the caller keys it by the individual's own native values.
 */
export function rollPartnerGrade(noise, { instinct = "NORMAL", highPercent = 0 } = {}) {
  if (typeof noise !== "function") throw new TypeError("GRADE_NOISE_REQUIRED");
  let grade = gradeFromNoise(noise(GRADE_SALT), highPercent);
  if (GRADE_FLOOR_A_INSTINCTS.includes(instinct) && (grade === "B" || grade === "C")) grade = "A";
  const [lo, hi] = gradeRule(grade).q;
  const q = GRADE_STATS.map((_, i) => Math.min(hi, lo + Math.floor(unitNoise(noise(GRADE_SALT + 1 + i)) * (hi - lo + 1))));
  return deepFreeze({ grade, q });
}

/**
 * True when a catch of `grade` is better than every partner it could join at home (`homeGrades`: grade ids, null for a
 * partner without one, which counts as average = B, as in fusionInheritance). The one-tap fusion keeps such a catch.
 */
export function gradeBeatsAll(grade, homeGrades) {
  const rank = (id) => PARTNER_GRADE_IDS.length - PARTNER_GRADE_IDS.indexOf(id);
  return PARTNER_GRADE_IDS.includes(grade) && homeGrades.every((home) => rank(grade) > rank(PARTNER_GRADE_IDS.includes(home) ? home : "B"));
}

/** Accept only the known shape; anything else is "no grade". */
export function normalizePartnerGrade(value) {
  if (!value || typeof value !== "object") return null;
  const rule = gradeRule(value.grade);
  if (!rule || !Array.isArray(value.q) || value.q.length !== GRADE_STATS.length) return null;
  const [lo, hi] = rule.q;
  if (!value.q.every((n) => Number.isSafeInteger(n) && n >= lo && n <= hi)) return null;
  return { grade: rule.id, q: [...value.q] };
}

/** The stat a grade's head start aims for (never below the native value, never above the upper bound). */
export function gradeHeadStartValue({ value, lower, upper, unit }, q) {
  if (![value, lower, upper, unit].every(Number.isSafeInteger) || unit < 1 || upper < lower) return value;
  const steps = Math.floor((q / 100) * GRADE_HEAD_START_SHARE * (upper - lower) / unit);
  return Math.min(upper, Math.max(value, lower + unit * steps));
}

/**
 * The individual with its grade's head start written into the six stats. HP and
 * TP fill their current value to the new maximum. The profile is not changed.
 */
export function applyGradeHeadStart(profile, grade) {
  const normalized = normalizePartnerGrade(grade);
  const next = structuredClone(profile);
  if (!normalized || !next?.fields) return { profile: next, gains: [] };
  const f = next.fields, gains = [];
  GRADE_STATS.forEach((stat, i) => {
    const upper = f[hex(0xa8 + stat.bound * 8)] | 0, lower = f[hex(0xac + stat.bound * 8)] | 0, value = f[stat.key] | 0;
    const after = gradeHeadStartValue({ value, lower, upper, unit: stat.unit }, normalized.q[i]);
    if (after > value) {
      f[stat.key] = after >>> 0;
      if (stat.current) f[stat.current] = after >>> 0;
      gains.push({ key: stat.key, before: value, after });
    }
  });
  return { profile: next, gains };
}

// ---- Inheritance (plan P4, the breeder keystone 傳承, TAMER_TALENTS_T6_20261118) ----
//
// Only a tamer who took 傳承 has this: a fusion then also hands the base a little of what the fodder was better at.
// For each fodder that has a grade, each of the six stats whose quality is above the base's gives the base one
// unit of that stat (10 HP, 1 of the others), never past the individual's own upper bound. HP and TP raise their
// current value by the same amount. A base without a grade is counted as quality 50 in every stat; a fodder
// without a grade hands over nothing.
export const FUSION_INHERIT_DEFAULT_Q = 50;
export function fusionInheritance(profile, baseGrade, fodderGrades = []) {
  const next = structuredClone(profile), gains = [];
  if (!next?.fields) return { profile: next, gains };
  const f = next.fields, base = normalizePartnerGrade(baseGrade)?.q ?? GRADE_STATS.map(() => FUSION_INHERIT_DEFAULT_Q);
  const better = (Array.isArray(fodderGrades) ? fodderGrades : []).map((grade) => normalizePartnerGrade(grade)?.q).filter(Boolean);
  GRADE_STATS.forEach((stat, i) => {
    const upper = f[hex(0xa8 + stat.bound * 8)] | 0, value = f[stat.key] | 0;
    const units = better.filter((q) => q[i] > base[i]).length;
    const after = Math.max(value, Math.min(upper, value + units * stat.unit));
    if (after > value) {
      f[stat.key] = after >>> 0;
      if (stat.current) f[stat.current] = Math.min(after, (f[stat.current] | 0) + (after - value)) >>> 0;
      gains.push({ key: stat.key, before: value, after });
    }
  });
  return { profile: next, gains };
}

// ---- Same-line fusion (plan section 4, P2) ----
//
// A caught or raised partner of the base's own line is spent to feed the base's Sync EXP. Fusion only
// ever writes progression.syncLevels: the base's native individual, the save words and the battle codes
// are untouched, and a fused partner is not written into the native release history.
//
//   one fodder = round(EXP the base needs at its current level x 0.25 x grade x line)
//              + floor(Sync EXP the fodder had gathered x 0.5)

export const FUSION_BASE_SHARE = 0.25;
export const FUSION_CARRIED_EXP_SHARE = 0.5;
export const FUSION_MAX_FODDER = 20;
export const FUSION_LINE = deepFreeze({
  SAME_SPECIES: 1,
  LOWER_STAGE: 0.6,
  LOWER_STAGE_MAX: 0.9,
  CROSS_LINE: 0.35,
  CROSS_LINE_MAX: 0.55
});
export const FUSION_GRADE_MULTIPLIER = deepFreeze({ UR: 2, S: 1.6, A: 1.25, B: 1, C: 0.8 });
/** A fodder at or above this Sync Level asks for a second confirmation. */
export const FUSION_WARN_LEVEL = 10;

/** The fodder's grade multiplier; a partner with no grade counts as 1.0. */
export function fusionGradeMultiplier(grade) {
  return FUSION_GRADE_MULTIPLIER[typeof grade === "string" ? grade : grade?.grade] ?? 1;
}

/**
 * Classify how `fodderSpecies` relates to `baseSpecies` for fusion:
 * 'SAME_SPECIES' (own species), 'LOWER_STAGE' (earlier form in the base's own line),
 * 'CROSS_LINE' (any other valid species, allowed under FULL_LINE_FUSION_20270102), or null for invalid inputs.
 * @param {(speciesIndex:number)=>readonly number[]} ancestorsOf direct earlier forms of a species
 */
export function fusionLineRelation(baseSpecies, fodderSpecies, ancestorsOf) {
  if (!Number.isSafeInteger(baseSpecies) || baseSpecies < 0 || !Number.isSafeInteger(fodderSpecies) || fodderSpecies < 0) return null;
  if (baseSpecies === fodderSpecies) return "SAME_SPECIES";
  const seen = new Set([baseSpecies]), queue = [baseSpecies];
  while (queue.length) {
    for (const earlier of ancestorsOf(queue.shift()) ?? []) {
      if (seen.has(earlier)) continue;
      if (earlier === fodderSpecies) return "LOWER_STAGE";
      seen.add(earlier); queue.push(earlier);
    }
  }
  return "CROSS_LINE";
}

/** True when `fodderSpecies` is the base's own species or a lower stage of its direct line (highest-value match). */
export function isSameLineFusion(baseSpecies, fodderSpecies, ancestorsOf) {
  const relation = fusionLineRelation(baseSpecies, fodderSpecies, ancestorsOf);
  return relation === "SAME_SPECIES" || relation === "LOWER_STAGE";
}

/**
 * FULL_LINE_FUSION_20270102:
 * 1.0 for the base's own species, 0.6..0.9 for a lower stage of the base's own line,
 * and 0.35..0.55 for any cross-line species (lifted by the breeder talent 同線親和); 0 only for invalid inputs.
 * @param {(speciesIndex:number)=>readonly number[]} ancestorsOf direct earlier forms of a species
 */
export function fusionLineMultiplier(baseSpecies, fodderSpecies, ancestorsOf, lowerBonus = 0) {
  const relation = fusionLineRelation(baseSpecies, fodderSpecies, ancestorsOf);
  if (!relation) return 0;
  if (relation === "SAME_SPECIES") return FUSION_LINE.SAME_SPECIES;
  const bonus = Math.max(0, Number.isFinite(lowerBonus) ? lowerBonus : 0);
  if (relation === "LOWER_STAGE") {
    return Math.round(Math.min(FUSION_LINE.LOWER_STAGE_MAX, FUSION_LINE.LOWER_STAGE + bonus) * 1000) / 1000;
  }
  return Math.round(Math.min(FUSION_LINE.CROSS_LINE_MAX, FUSION_LINE.CROSS_LINE + bonus) * 1000) / 1000;
}

/** Sync EXP one fodder pays a base that needs `required` EXP at its current level. */
export function fusionExp({ required, grade = null, line = 1, carried = 0, bonusPercent = 0 } = {}) {
  if (!(required > 0) || !(line > 0)) return 0;
  const own = Number.isSafeInteger(carried) && carried > 0 ? Math.floor(carried * FUSION_CARRIED_EXP_SHARE) : 0;
  // The breeder talent 同調融合 raises the base share only; the fodder's own gathered EXP is carried as it is.
  return Math.round(required * FUSION_BASE_SHARE * fusionGradeMultiplier(grade) * line * (1 + Math.max(0, bonusPercent) / 100)) + own;
}
