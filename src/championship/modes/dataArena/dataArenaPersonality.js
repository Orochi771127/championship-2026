// Personality as a 3v3 play style -- OWNER_APPROVED_ADAPTATION 2026-12-01 (ARENA_PERSONALITY_20261201, trial rules).
//
// Owner 2026-12-01: 「個性影響對戰中Ai的行為跟判斷如何？」 then, on the proposal, 「性格就照你說的，然後那個差異也要明顯」.
//
// A fighter's personality is the individual's own native word 018 (坦率 任性 急躁 悠閒 熱血 冷靜 大膽 膽小; 8 = unknown,
// read as 坦率). It changes HOW the AI plays - when it attacks, how readily it dodges or guards, how close it fights,
// whether it backs off - and never its numbers: no damage, speed, TP or RNG change, and a player's own command always
// wins (manual play is untouched; a trainer call-out in auto still goes first). The rival rolls one per fighter from
// the match seed, so it is the same on a replay and visible before it acts.
//
// Every knob is a multiplier on an existing trial AI value (1 = unchanged):
//   wait       the pause before the next move          dodge     chance to side-step a threat
//   guard      chance to raise the guard               dodgeLag  delay before that side-step
//   reach      the distance it closes to before acting kite      true: backs off to keep range / false: never
//   favourite  only its first N kit moves              tpFloor   keeps this share of TP before a non-ultimate move
//   noise      move-choice randomness                  counter   waits, then answers the foe's own move at once
//   cover      false: never hides behind cover (presses instead)
//   pressFirst true: while far outside its own gap it walks in instead of attacking
//   hold       the gap (px) it walks to and keeps, whatever its moves reach (null: its moves decide)
//   lowHp      { below, wait, reach, kite, hold } once its HP share falls under `below`

import { deepFreeze } from '../../contracts/championshipContracts.js';

/** In native personality order (word 018). */
export const ARENA_PERSONALITY_IDS = Object.freeze(['STRAIGHT', 'WILFUL', 'HASTY', 'EASYGOING', 'HOTBLOOD', 'CALM', 'BOLD', 'TIMID']);

const NEUTRAL = Object.freeze({ wait: 1, dodge: 1, guard: 1, dodgeLag: 1, reach: 1, kite: null, favourite: 0, tpFloor: 0, noise: 1,
  counter: false, cover: true, pressFirst: false, hold: null, lowHp: null });

export const ARENA_PERSONALITIES = deepFreeze({
  STRAIGHT: {},
  // 任性: only its two favourite moves, chosen with little thought, a little eager.
  WILFUL: { favourite: 2, noise: 0.3, wait: 0.9 },
  // 急躁: acts first and fast, closes in, dodges at once (and so too early), hardly guards.
  HASTY: { wait: 0.6, dodge: 1.2, dodgeLag: 0, reach: 0.8, kite: false, guard: 0.5, hold: 180, cover: false },
  // 悠閒: slow to act, keeps its TP, stands a little off.
  EASYGOING: { wait: 1.5, dodge: 0.75, reach: 1.15, tpFloor: 0.55, hold: 280 },
  // 熱血: up close, never backs off; below 40 % HP it goes all in.
  HOTBLOOD: { wait: 0.85, reach: 0.7, kite: false, hold: 120, cover: false, pressFirst: true, lowHp: { below: 0.4, wait: 0.5, reach: 0.55, hold: 80 } },
  // 冷靜: patient, dodges and guards the most, then answers the foe's own move at once.
  CALM: { wait: 1.3, dodge: 1.5, guard: 1.5, counter: true },
  // 大膽: presses, rarely dodges or guards, never retreats.
  BOLD: { wait: 0.8, dodge: 0.6, guard: 0.25, reach: 0.8, kite: false, hold: 150, cover: false, pressFirst: true },
  // 膽小: keeps its distance, dodges a lot; below 35 % HP it runs.
  TIMID: { wait: 1.1, kite: true, dodge: 1.4, guard: 1.2, reach: 1.3, hold: 320, lowHp: { below: 0.35, kite: true, wait: 1.4, reach: 1.5, hold: 460 } }
});

const BY_INDEX = ARENA_PERSONALITY_IDS.map((id) => deepFreeze({ ...NEUTRAL, ...ARENA_PERSONALITIES[id], id }));

/** The play style of a native personality index (unknown or 8 -> 坦率). */
export function arenaPersonality(index) {
  return BY_INDEX[Number.isInteger(index) && index >= 0 && index < BY_INDEX.length ? index : 0];
}

/** The style in force at an HP share (0..1): the low-HP overrides apply below their threshold. */
export function arenaPersonalityNow(style, hpShare = 1) {
  const low = style?.lowHp;
  return low && hpShare < low.below ? { ...style, ...low, lowHp: null, desperate: true } : style;
}

/** A rival fighter's personality from the match seed and its place (0..2): stable on a replay, no gameplay RNG used. */
export function rivalPersonalityIndex(seed, slot) {
  const h = Math.imul((seed >>> 0) ^ 0x9e3779b9, 2654435761) ^ Math.imul((slot | 0) + 1, 40503);
  return ((h >>> 0) % 0x7fffffff) % ARENA_PERSONALITY_IDS.length;
}
