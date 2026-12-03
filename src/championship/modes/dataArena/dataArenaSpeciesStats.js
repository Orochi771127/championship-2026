// Each species' own 3v3 numbers (RELAY_3V3_PB_TRIAL_20261130, trial rules only).
//
// Owner 2026-11-30: "PB 每一隻的強弱都不一樣，甚至 mega 進化都會加數值，那我們當然也可以，只是不要血量太誇張，
// 所以這個就要去計算要去平衡啊，要看他們是怎麼做的".
//
// How the reference does it (read from its public engine and roster, 2026-11-30): every fighter keeps its own base
// stats from the main games (base-stat totals 200-670, base HP 1-190); each stat goes through the level-50 formula
// (2 x base + 31) x 50 / 100 + 5, HP + 60 instead, which squeezes a base spread of about 3x into about 1.9x; battle HP
// is that HP stat times a fixed factor; a Mega takes the Mega form's base stats; damage follows attack / defence.
//
// Ours: a species stands on its own rung of the original's 27-rung stat ladder for each stat (raising/statLadder.js;
// rungs per species in catalogs/hunt-entry.r1.json via productHuntSpecies). The ladder is exponential (HP 200 at rung
// 0, 7,000 at rung 26), so a rung is first read as a linear base stat, then the reference's level-50 formula squeezes
// it. Spread over the 3v3 roster (194 species with data, stages 成長期 to 究極體):
//   HP      about 1.8x strongest to weakest     (reference: about 1.9x)
//   others  about 2.5x                          (reference: typical fighters 80-170, about 2.1x)
// and in a hit the attack / defence ratio is held to 0.5-2x, TP regeneration to +-15 %.
//
// Walking (ARENA_SPEED_RIVAL_20261201, Owner 2026-12-01: 「像寶可夢耿鬼的速度就很快」): a species' walk is its speed
// measured against its OWN other stats, not against the roster - otherwise every 究極體 out-walks every 成長期 and no
// species reads as "the fast one". The original's rungs are flat (that shape spans only 0.91-1.17), so the deviation
// is amplified x SPEED_SHAPE_GAIN and held to +-25 %. Every number is a
// ratio to the roster median, so a median fighter keeps today's 3v3 HP and damage. Burst forms use their own species
// (like a Mega). The stage needs no separate bonus: a later stage already stands on higher rungs.
import { productHuntSpecies } from '../../contracts/productSpeciesData.js';
import { RELAY_ROSTER } from './dataArenaRelayRoster.js';

const HP_BASE = (rung) => 30 + 5 * rung;
const STAT_BASE = (rung) => 35 + 4 * rung;
const level50 = (base, hp) => Math.floor((2 * base + 31) / 2) + (hp ? 60 : 5);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const RELAY_HIT_RATIO_BOUNDS = Object.freeze([0.5, 2]);
export const RELAY_WALK_BOUNDS = Object.freeze([0.75, 1.25]);
export const SPEED_SHAPE_GAIN = 3.5;
const speedShape = (raw) => raw.spd / ((raw.atk + raw.def + raw.wis + raw.tp) / 4);

const indexOf = (speciesId) => Number(String(speciesId ?? '').split('-').at(-1));
function rawStats(speciesId) {
  const index = indexOf(speciesId);
  let rungs = null;
  try { rungs = productHuntSpecies(index)?.rungs ?? null; } catch { rungs = null; }
  if (!Array.isArray(rungs) || rungs.length < 6) return null;
  const [hp, tp, atk, def, wis, spd] = rungs;
  return { generation: productHuntSpecies(index)?.generation ?? null, hp: level50(HP_BASE(hp), true), tp: level50(STAT_BASE(tp)), atk: level50(STAT_BASE(atk)), def: level50(STAT_BASE(def)), wis: level50(STAT_BASE(wis)), spd: level50(STAT_BASE(spd)) };
}
const median = (values) => { const a = values.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 1; };
const ROSTER_RAW = RELAY_ROSTER.map((p) => rawStats(p.speciesId)).filter(Boolean);
export const RELAY_STAT_MEDIANS = Object.freeze(Object.fromEntries(['hp', 'tp', 'atk', 'def', 'wis', 'spd'].map((k) => [k, median(ROSTER_RAW.map((r) => r[k]))])));
const SHAPE_MEDIAN = median(ROSTER_RAW.map(speedShape));

const cache = new Map();
/** A species' 3v3 numbers as ratios to the roster median (1 = a median fighter). Unknown species read as median. */
export function relaySpeciesStats(speciesId) {
  if (cache.has(speciesId)) return cache.get(speciesId);
  const raw = rawStats(speciesId);
  const m = RELAY_STAT_MEDIANS;
  const out = Object.freeze(raw ? {
    hp: raw.hp / m.hp, atk: raw.atk / m.atk, def: raw.def / m.def, wis: raw.wis / m.wis,
    spd: clamp(1 + SPEED_SHAPE_GAIN * (speedShape(raw) / SHAPE_MEDIAN - 1), ...RELAY_WALK_BOUNDS), tp: clamp(raw.tp / m.tp, 0.85, 1.15), generation: raw.generation, raw
  } : { hp: 1, atk: 1, def: 1, wis: 1, spd: 1, tp: 1, generation: null, raw: null });
  cache.set(speciesId, out);
  return out;
}
/** Damage scale of one hit: the attacker's attack (melee) or wisdom (everything else) over the target's defence. */
export function relayHitRatio(attackerSpeciesId, targetSpeciesId, melee) {
  const a = relaySpeciesStats(attackerSpeciesId), d = relaySpeciesStats(targetSpeciesId);
  return clamp((melee ? a.atk : a.wis) / d.def, ...RELAY_HIT_RATIO_BOUNDS);
}
