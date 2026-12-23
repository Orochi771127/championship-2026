// What each 3v3 move does to the ground (display only): digs, breaks, burns, freezes, floods, or only throws dust.
// A move is judged by its name and element; ids are listed where the engine's own kind says something else
// (`pb-054` digs, though the engine runs it as a dash).
import { PB324_BY_ID } from '../../modes/dataArena/dataArenaPb324Catalog.js';
import { MOVE_FX_SIZES } from './dataArenaGroundSizes.js';

const LOOK = Object.freeze({ FIRE: 'burnt', ICE: 'frozen', WATER: 'wet', THUNDER: 'burnt', EARTH: 'broken' });
const list = text => text.trim().split(/\s+/).map(n => `pb-${n}`);
/** Goes under the ground and comes up under the other one. */
const DIGS = new Set(list('054 232'));
/** Whole ground shakes: marks at the caster, along the way and at the end, with a crater. */
const QUAKES = new Set(list('077 078 134 173 278'));
/** Ploughs or rolls along the ground. */
const PLOUGHS = new Set(list('001 073 099 111 124 127 193 236 285 315 010 011 314 101 068'));
/** Heavy landings and throws whose engine kind does not say so. */
const CRASHES = new Set(list('024 069 076 109 126 132 178 220 243 234 235 257 259 279 321 233'));
/** The caster itself is the centre. */
const BLASTS = Object.freeze({ 'pb-085': ['burnt', 150], 'pb-244': ['burnt', 150], 'pb-275': ['broken', 100], 'pb-055': ['burnt', 110], 'pb-149': ['frozen', 110] });
const BEAMS_THAT_SCAR = new Set(list('102 107 276 293 266 239 121'));
/** Wide on the ground: rain of fire, blizzard, whirlpool, breaking waves. */
const WIDE = new Set(list('016 022 060 084 096 131 148 158 187 238 285 295 299 312 313 315 316 318 325 326'));
const CRASH_KINDS = new Set(['LEAP_SLAM', 'GRAB_SLAM', 'GUARD_BREAK_SLAM', 'TELEKINESIS_SLAM', 'SHOCKWAVE_RING']);
/** Mud splashes and leaves its own puddle (drawn by the element effects); the ground does not break. */
const MUD = new Set(list('185 186'));
/** Storms and whirlpools lift what lies on the ground and carry it round. */
const LIFTS = new Set(list('004 022 096 137 140 160 222 224 240 316 318'));
const QUIET_KINDS = new Set(['SELF_BUFF', 'RECOVERY_SUPPORT', 'PROTECT_COUNTER']);
/** Lands in the air or on the body only, whatever its kind. */
const NEVER = new Set(list('026 041 044 090 123 191 212 269 203'));

function read(move) {
  const { id, element, archetype } = move, look = LOOK[element] ?? null;
  if (MUD.has(id)) return { hit: { look: null, r: 44, chips: 9 } };
  if (BLASTS[id]) return { cast: { look: BLASTS[id][0], r: BLASTS[id][1], hole: 2, chips: 16 } };
  if (DIGS.has(id)) return { cast: { look: 'broken', r: 52, hole: 0, chips: 9 }, path: { look: 'broken', r: 26 }, hit: { look: 'broken', r: 100, hole: 1, chips: 18 } };
  if (QUAKES.has(id)) return { cast: { look: 'broken', r: 78, chips: 10 }, path: { look: 'broken', r: 32 }, hit: { look: 'broken', r: 108, hole: id === 'pb-077' ? 1 : 2, chips: 16 } };
  if (QUIET_KINDS.has(archetype) || NEVER.has(id)) return null;
  const ploughs = PLOUGHS.has(id), wide = WIDE.has(id), crash = CRASHES.has(id) || CRASH_KINDS.has(archetype);
  if (BEAMS_THAT_SCAR.has(id)) return { path: { look: 'burnt', r: 20 }, hit: { look: 'burnt', r: 56, chips: 8 } };
  if (crash) return { hit: { look: look ?? 'broken', r: 84, hole: 2, chips: 12 } };
  if (!look) return element === 'WIND' || element === 'METAL' ? { hit: { look: null, r: 30, chips: 4 } } : null;
  const beam = archetype === 'STREAM_BEAM', r = wide ? 122 : beam ? 66 : element === 'THUNDER' ? 40 : archetype === 'HOMING_ORB' || archetype === 'VORTEX_PULL' ? 70 : 48;
  return { path: beam || ploughs || (wide && archetype === 'DRAG_WAVE') ? { look, r: ploughs ? 30 : wide ? 60 : 30 } : null, hit: { look, r, chips: wide ? 14 : 6 } };
}

const between = (v, low, high) => Math.round(Math.min(high, Math.max(low, v)));
/** Owner 2026-12-23: what a move leaves on the ground is as large as the move looks, never larger. `read` says what happens;
 * this sets how large, from the measured effect. Only a body's own hole has a size of its own: the partner must fit in. */
function fit(move, rule) {
  const size = MOVE_FX_SIZES[move.id] ?? { reach: 0, thickness: 0, burst: 0 }, beam = move.archetype === 'STREAM_BEAM' || BEAMS_THAT_SCAR.has(move.id), dig = DIGS.has(move.id);
  // A beam runs on past its target, so its thickness says more than its reach.
  const reach = beam && size.thickness ? Math.min(size.reach || 60, Math.max(44, size.thickness * 1.8)) : size.reach;
  const radius = { cast: dig ? 50 : QUAKES.has(move.id) ? 40 : between(Math.max(size.burst, size.reach) * 0.78, 34, 125), path: dig ? 24 : between((size.thickness || 30) * 0.45, 9, 28), hit: dig ? between(reach * 0.85, 72, 110) : between((reach || 46) * 0.78, 18, 105) };
  const out = { ...rule };
  for (const role of ['cast', 'path', 'hit']) if (rule[role]) {
    const part = rule[role], r = radius[role];
    out[role] = Object.freeze({ ...part, r, ...(part.chips ? { chips: Math.max(2, Math.round(part.chips * Math.min(1.25, Math.max(0.4, r / part.r)))) } : {}) });
  }
  return out;
}

const RULES = new Map();
/** {cast, path, hit}, each {look, r, hole, chips} or missing; null = leaves the ground alone; undefined = not a 3v3 move. */
export function groundRuleOf(moveId) {
  if (RULES.has(moveId)) return RULES.get(moveId);
  const move = PB324_BY_ID[moveId] ?? PB324_BY_ID.get?.(moveId), found = move ? read(move) : null, rule = move ? Object.freeze(found ? fit(move, found) : { quiet: true }) : undefined;
  const value = LIFTS.has(moveId) ? Object.freeze({ ...(rule?.quiet ? {} : rule), lift: true }) : rule?.quiet ? null : rule;
  RULES.set(moveId, value);
  return value;
}
