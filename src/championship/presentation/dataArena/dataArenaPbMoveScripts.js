import { OWN_WEAPON_PACK, OWN_WEAPON_TEXEL, ownHammerOf } from "./dataArenaOwnWeapons.js";
import { OWN_SWORD_PACK, OWN_SWORD_TEXEL, ownSwordOf } from "./dataArenaOwnSwords.js";
import { createForgeFire, stamp } from './dataArenaPbForge.js';
import { ink, bindTarget } from './dataArenaPbCombatInk.js';
import { blossomFall, briar, groundRoots, jawParts, petalColumn, powderPlume, rockScatter, rootRing, rootRun } from './dataArenaPbOrganicParts.js';
// Data Arena -- move-by-move presentation scripts (PB_MOVE_BY_MOVE_20261127).
//
// Owner 2026-11-27: every pool move is staged like its reference move, one move at a
// time, instead of sharing one of 19 archetype looks (76 moves were all "multi dash").
// Each script is written from watching the reference preview frame by frame (beat
// sheets are kept outside the repo); no reference code, sprite or pixel is used,
// only what was seen: beats, distances, shapes, colours, durations.
//
// A script has two halves:
//   * `body`  -- how the caster's own drawn sprite acts (read by the scene's motion block);
//   * `fx`    -- handlers the pixel layer runs instead of the archetype's generic effect:
//                cast (through the windup), release (through the dash or flight), hit.
// Handlers draw with hard-edged shapes in the move's own colour steps only.
//
// Presentation only: no rule, timing, damage or collision reads anything here.
import { brush, sunlight, solarRay, scorch, impact as pixelImpact } from "./arenaPixelParts.js";
import { createPixelBrushKit, pbTemplateBodyCue, PB_DECLARATIVE_MOVES } from "./dataArenaPbMoveTemplates.js";

import { createPbFoliageScripts } from './dataArenaPbFoliage.js';
import { createPbElectricContactScripts } from './dataArenaPbElectricContact.js';
import { drawFireJet, drawStream, drawWaterJet } from './dataArenaPixelJets.js';
import { drawTaperedPixelRibbon } from './dataArenaPbVfxPrimitives.js';
import { castTurn } from './dataArenaMoveVariants.js';
import { BEAM_DRESS, followStream } from './dataArenaBeamDress.js';

const FIRE = Object.freeze({ white: 0xfff6d8, hot: 0xffe05c, main: 0xff8a1c, deep: 0xd8360f, dark: 0x7a2412, ash: 0x4a3a34 });
const SCORCH_STOPS = Object.freeze([[0, [58, 40, 34], 0.78], [0.7, [58, 40, 34], 0.6], [1, [58, 40, 34], 0]]);

/**
 * Body cues per move id (the scene reads these; all optional). Sizes are world px; a body is ~72 px tall.
 *   windup {tint, shake, crouch, lean (+ back / - forward), hop (rises and stays up)}
 *   dash   {tint, hide, low, lean, arc (leap height), dive (start height), afterimage (tint)}
 *   ready  {lean, low, hop, tint}  -- standing at the target while the blow winds up (strikeDelay)
 *   combo  {jab (px forward on each strike), lean, low}  -- while a multi-hit blow keeps striking
 *   strike {lean, low, tint, lift (held in the air on the target), hold (seconds held at the contact point)}
 *   after  {hop (height), time, spin (turns)}  -- lets go of the contact point and hops back to where the rules put it
 *   target {topple (seconds tripped on its side)} or {lift: {height, up, hang, down}} (carried up and dropped)
 *   dim: seconds the scene stays dimmed after the windup;
 *   impactFrame: the ink impact frame on its hit (true, or 'first' / 'final' strike of a multi-hit blow);
 *   impactStyle: 'white' (white field, black lines; default), 'black', or two in a row ['white', 'black'];
 *   fireballHop: the fireball keeps the body through its rebound.
 */
export const PB_MOVE_BODY = Object.freeze({
  'pb-281': { key: 'suckerPunch', attachToSprite: true,
    pose: { windup:'idle', release:'melee', holdKey:0.33 }, windup: { vanishStart:0.03, vanish:1.1 },
    strike: { low:0.22, lean:0.35, hold:0.43, offX:12 }, after: { time:0.14 }, target: { topple:0.58 } },
  'pb-292': { key: 'taunt', attachToSprite: true,
    pose: { windup:'charge', release:'special', holdKey:0.22 }, windup: { lean:0.23, crouch:0.13 },
    strike: { lean:-0.27, hold:0.20 }, after: { time:0.12 } },
  'pb-294': { key:'throatChop', attachToSprite:true, impactFrame:true, impactStyle:'black',
    pose:{ windup:'charge', release:'melee', holdKey:0.50 }, windup:{ lean:-0.18 },
    dash:{ low:0.14, lean:0.28 }, strike:{ low:0.32, lean:0.50, offX:25, hold:0.48 },
    after:{ time:0.16 }, target:{ topple:0.52 } },
  'pb-157': { key: 'kowtowCleave', attachToSprite: true, dim: 0.64, impactFrame: true, impactStyle: 'white',
    pose: { windup: 'charge', release: 'melee', holdKey: 0.42 }, windup: { squash: 0.34, lean: -0.54 },
    dash: { low: 0.42, lean: 0.55, afterimage: 0x992c35 }, ready: { low: 0.38 },
    strike: { low: 0.38, lean: 0.45, hold: 0.49 }, after: { time: 0.15 } },
  'pb-189': { key: 'nastyPlot', stationaryPose: true, attachToSprite: true,
    pose: { windup: 'idle', release: 'idle', holdKey: 0.30 }, windup: { tintTo: 0xf599b1, jump: { height: 39, crouch: 0.28, hang: 0.10 } },
    strike: { tint: 0xeb91a6, hold: 0.26 }, after: { time: 0.14 } },
  'pb-190': { key: 'nightDaze', attachToSprite: true, dim: 1.12,
    pose: { windup: 'charge', release: 'melee', holdKey: 0.81 }, windup: { jump: { height: 79, crouch: 0.15, hang: 0.43 } },
    strike: { low: 0.32, lean: 0.34, hold: 1.07 }, after: { time: 0.16 }, target: { topple: 0.36 } },
  'pb-197': { key: 'payback', attachToSprite: true,
    pose: { windup: 'charge', release: 'melee', holdKey: 0.28 }, windup: { crouch: 0.12, tintTo: 0xbe8fe0 },
    dash: { arc: 108, lean: 0.12, glide: 30, afterimage: 0x9567b3 }, strike: { lift: 28, lean: 0.29, hold: 0.25 },
    after: { hop: 13, time: 0.20 } },
  'pb-049': { key: 'darkPulse', attachToSprite: true, hideShotShadow: true, sustainVolley: true,
    pose: { windup: 'charge', release: 'ranged', holdKey: 0.58 },
    windup: { crouch: 0.12, tintTo: 0x825897 }, strike: { lean: -0.08, hold: 0.71 } },
  'pb-092': { key: 'fieryWrath', scriptedGround: true, attachToSprite: true, dim: 1.24, impactFrame: 'first', impactStyle: 'black',
    pose: { windup: 'charge', release: 'special', holdKey: 0.48 },
    windup: { crouch: 0.18, tintTo: 0xf65faf }, strike: { lift: 9, lean: -0.12, hold: 0.54 }, after: { time: 0.16 } },
  'pb-112': { key: 'foulPlay', attachToSprite: true, impactFrame: true, impactStyle: 'white',
    pose: { windup: 'charge', release: 'melee', holdKey: 0.27 }, windup: { back: 9, hop: 16 },
    dash: { glide: 43, arc: 12, lean: 0.22, afterimage: 0x772142 }, ready: { hop: 12, lean: 0.18 },
    strike: { offX: 8, lift: 46, lean: 0.16, hold: 0.29 }, after: { hop: 27, time: 0.27 } },
  'pb-156': { key: 'knockOff', attachToSprite: true, impactFrame: true, impactStyle: ['white','black'],
    pose: { windup: 'charge', release: 'melee', holdKey: 0.23 }, windup: { back: 8, lean: -0.26 },
    dash: { lean: 0.30, low: 0.08 }, ready: { lean: -0.36, hop: 7 },
    strike: { low: 0.24, lean: 0.46, hold: 0.29 }, after: { time: 0.18 } },
  'pb-178': {
    key: 'meteorMash', attachToSprite: true, pose: { windup: 'idle', release: 'melee', holdKey: 0.46 },
    windup: { hop: 100, tintTo: 0xccedff }, dash: { lean: 0.33, landAt: 0.33, tint: 0xc5eaff },
    strike: { lean: 0.35, hold: 0.50, tint: 0xe5f5ff }, after: { time: 0.15 },
    target: { lift: { height: 35, up: 0.12, hang: 0.07, down: 0.20 } },
    impactFrame: true, impactStyle: ['white','black']
  },
  'pb-151': {
    key: 'ironDefense', attachToSprite: true, pose: { windup: 'idle', release: 'charge', holdKey: 0.18 },
    windup: { crouch: 0.21, tintTo: 0xb1c1d1 }, strike: { low: 0.10, tint: 0x929eaf, hold: 1.85 },
  },
  'pb-152': {
    key: 'ironHead', attachToSprite: true, plantFeet: true, pose: { windup: 'charge', release: 'melee', holdKey: 0.18 },
    windup: { lean: -0.19, back: 9 }, dash: { low: 0.05, lean: 0.19 },
    strike: { lean: -0.14, hold: 0.12 }, impactFrame: true, impactStyle: 'white',
  },
  'pb-153': {
    key: 'ironTail', attachToSprite: true, pose: { windup: 'charge', release: 'melee', holdKey: 0.18 },
    windup: { crouch: 0.12, lean: -0.32 }, strike: { low: 0.19, lean: 0.48, hold: 0.22 },
    target: { topple: 0.28 }, impactFrame: true, impactStyle: 'white',
  },
  'pb-176': {
    key: 'metalClaw', attachToSprite: true, pose: { windup: 'charge', release: 'melee', holdKey: 0.14 },
    windup: { crouch: 0.16, lean: -0.12 }, dash: { low: 0.18, lean: 0.42 },
    strike: { low: 0.14, lean: 0.28, hold: 0.23 },
  },
  'pb-155': {
    key: 'kingsShield', attachToSprite: true, pose: { windup: 'idle', release: 'idle', holdKey: 0.28 },
    windup: { lean: -0.04 }, strike: { lean: -0.06, hold: 1.4 },
  },
  'pb-175': {
    key: 'metalBurst', attachToSprite: true, pose: { windup: 'charge', release: 'charge', holdKey: 0.24 },
    windup: { crouch: 0.14 }, strike: { low: 0.16, lean: 0.18, hold: 2.02 },
  },
  'pb-032': {
    key: 'forgeCharge',
    pose: { windup: 'charge', release: 'melee', holdKey: 0.05 },
    windup: { crouch: 0.12, hop: 9, lean: -0.22, back: 9, tint: 0xddefff, sheen: 0.88 },
    dash: { lean: 0.26 },
    combo: { jab: 9, lean: 0.20, recoverAfter: 0.075 },
    strike: { offX: 39, lean: 0.40, low: 0.14, free: true, hold: 0.05 },
    after: { hop: 15, time: 0.13 },
  },
  'pb-015': { key: 'ironSurge', pose: { windup: 'charge', release: 'idle', holdKey: 0.12 }, windup: { crouch: 0.22 }, strike: { hold: 0.24 } },
  'pb-102': { key: 'primeJet', pose: { windup: 'charge', release: 'ranged', holdKey: 0.55 }, windup: { lean: 0.16 }, strike: { lean: -0.12, hold: 0.62 }, hideShotShadow: true, sustainVolley: true },
  'pb-119': { key: 'millPress', pose: { windup: 'charge', release: 'ranged', holdKey: 0.20 }, windup: { crouch: 0.14 }, strike: { offX: -22, lean: -0.28, hold: 0.18 }, after: { time: 0.14 }, hideShotShadow: true, sustainVolley: true },
  'pb-124': { key: 'edgeRoll', axialTurnHz: 4, pose: { windup: 'charge', release: 'charge', holdKey: 0.20 }, windup: { crouch: 0.24 }, dash: { low: 0.14, lean: 0.18, tint: 0xa8e7e5 }, strike: { hold: 0.20 }, after: { hop: 20, time: 0.16 }, impactFrame: true, impactStyle: 'white' },
  // ---- fire
  'pb-098': { key: 'flameCharge', windup: { tint: 0xff5a2a, shake: 1.6 }, dash: { tint: 0xff7a3a, afterimage: 0xff7a3a }, impactFrame: true },
  'pb-099': { key: 'flameWheel', windup: { crouch: 0.26 }, dash: { hide: true }, fireballHop: 42 },
  'pb-094': { key: 'fireFang', windup: { lean: 0.3 }, dash: { low: 0.16, afterimage: 0xff8a3a } },
  // ---- fighting
  // Mach Punch: barely a windup, crosses the gap as a streak of light, holds the long punch, hops back up and away.
  'pb-170': { key: 'machPunch', windup: { crouch: 0.08 }, dash: { hide: true }, strike: { lean: 0.22, hold: 0.3 }, after: { hop: 62, time: 0.3 } },
  // Karate Chop: bends in with a blade of energy on the arm, chops down and presses, jumps back off.
  'pb-154': { key: 'karateChop', windup: { crouch: 0.14, lean: -0.22 }, strike: { lean: 0.32, low: 0.1, hold: 0.35 }, after: { hop: 66, time: 0.25 } },
  // Cross Chop: arms crossed, leaps in a high arc, lands on the target with both arms and stays.
  'pb-042': { key: 'crossChop', windup: { crouch: 0.12 }, dash: { arc: 74 }, strike: { lean: 0.3, low: 0.08, hold: 0.35 } },
  // Brick Break: hops with a glowing hand raised, brings the chop down from that height, stays pressed.
  'pb-029': { key: 'brickBreak', windup: { hop: 38 }, strike: { lean: 0.34, low: 0.12, hold: 0.4 }, impactFrame: true },
  // Low Kick: drops almost flat, slides in along the ground, sweeps and rises slowly.
  'pb-167': { key: 'lowKick', windup: { crouch: 0.38, lean: -0.5 }, dash: { low: 0.45, lean: 0.5 }, strike: { low: 0.36, lean: 0.3, hold: 0.2 }, target: { topple: 0.5 } },
  // Close Combat: one big step in, feet planted, arms jab in turn seven times, then one heavy blow.
  'pb-037': { key: 'closeCombat', windup: { crouch: 0.06 }, combo: { brawl: true, jab: 13, lean: 0.16 }, strike: { lean: -0.12, hold: 0.16 }, impactFrame: 'final' },
  // Double Kick: springs straight up, dives foot first onto the target, crouches and kicks again from the ground.
  'pb-057': { key: 'doubleKick', windup: { crouch: 0.1, hop: 110 }, dash: { lean: 0.5 }, combo: { brawl: 'half', jab: 16, low: 0.2 }, strike: { low: 0.22, hold: 0.2 }, impactFrame: 'first' },
  // High Jump Kick: crouch, straight up three bodies, dives knee first, stays pressed in the air, bounces back.
  'pb-135': { key: 'highJumpKick', windup: { crouch: 0.15, hop: 210, tint: 0xffb050 }, dash: { lean: 0.6, tint: 0xffa040 }, strike: { lift: 34, lean: 0.5, tint: 0xffa040, hold: 0.35 }, after: { hop: 40, time: 0.25 } },
  // Sky Uppercut: low run, crouch, then spins straight up three bodies with the target carried on the fist.
  'pb-257': { key: 'skyUppercut', windup: { crouch: 0.3 }, dash: { low: 0.3 }, after: { hop: 200, time: 0.75 }, target: { lift: { height: 160, up: 0.4, hang: 0.1, down: 0.25 } }, impactFrame: true, impactStyle: 'black' },
  // Thunderous Kick: runs in, hops with the leg drawn back, stomps and pins, then shoves with the same leg.
  'pb-301': { key: 'thunderousKick', ready: { lean: 0.25, hop: 26 }, combo: { jab: 22, lean: 0.3 }, strike: { hold: 0.12 }, impactFrame: 'first' },
  // Dynamic Punch: walks in with the fist burning, one punch, stands in the blast.
  'pb-076': { key: 'dynamicPunch', strike: { lean: 0.3, hold: 0.5 }, impactFrame: true, dim: 0.9 },
  // Focus Punch: bent low and still for 0.7 s, then a flat-out lunge with the body level.
  'pb-109': { key: 'focusPunch', windup: { crouch: 0.25, lean: -0.3, shake: 1 }, dash: { lean: 0.9, low: 0.2 }, strike: { lean: 0.9, low: 0.2, hold: 0.3 }, impactFrame: true, impactStyle: ['white', 'black'] },
  // Drain Punch: straight dash and a pressed punch, then stands and takes the energy back.
  'pb-069': { key: 'drainPunch', dash: { lean: 0.4 }, strike: { lean: 0.35, low: 0.1, hold: 0.3 }, impactFrame: true, impactStyle: 'black' },
  // Force Palm: slides in along the ground with pale-blue mist and holds the flat palm on the target.
  'pb-111': { key: 'forcePalm', windup: { crouch: 0.12 }, dash: { low: 0.15, afterimage: 0x7cb8ff }, strike: { lean: 0.32, low: 0.08, hold: 0.3 }, impactFrame: true, impactStyle: 'black' },
  // Hammer Arm: the body only walks in and crouches; the giant arm does the hitting.
  'pb-126': { key: 'hammerArm', ready: { low: 0.12 }, strike: { low: 0.25, hold: 0.35 }, impactFrame: true, impactStyle: 'black' },
  // Aura Sphere: stands in place charging a blue orb, recoils on fire, black-bg impact frame on hit.
  'pb-013': { key: 'auraSphere', windup: { lean: -0.14 }, strike: { lean: -0.22, hold: 0.26 }, impactFrame: true, impactStyle: 'black', hideShotShadow: true },
  // Focus Blast: stands in place gathering an orange spiked sphere, recoils on launch, topples target on blast.
  'pb-107': { key: 'focusBlast', windup: { lean: -0.18, shake: 1.2 }, strike: { lean: -0.22, hold: 0.28 }, target: { topple: 0.45 }, impactFrame: true, impactStyle: 'black', hideShotShadow: true },
  // Bulk Up: stands in place, swells twice with foot dust and body sparks, then twin roaring orange pillars erupt.
  'pb-031': { key: 'bulkUp', pose: { windup: 'charge', release: 'special', holdKey: 0.72 }, windup: { pump: { count: 2, amount: 0.34 } }, strike: { tint: 0xffc88a, hold: 0.58 } },
  // Body Press: flattens wide before leaping in a high belly-flop arc and squashing onto the target.
  'pb-023': { key: 'bodyPress', windup: { squash: 0.46 }, dash: { arc: 148, bellyFlop: true, lean: 1.35 }, strike: { squash: 0.46, lean: 0.28, hold: 0.36 }, impactFrame: true, impactStyle: 'black' },
  // Rock Smash: stands in place, rears up with glowing fist, slams a big boulder whose chunks soar high to the target.
  'pb-233': { key: 'rockSmash', windup: { lean: -0.35, hop: 16 }, strike: { lean: 0.55, squash: 0.34, hold: 0.4 }, hideShotShadow: true },
  // Sacred Sword: stands back, dims scene and lifts camera for the colossal golden sword, then cleaves down.
  'pb-239': { key: 'sacredSword', windup: { camLift: 130 }, strike: { lean: 0.22, hold: 0.44 }, dim: 0.45, impactFrame: true, impactStyle: 'white', hideShotShadow: true },
  // Flying Press: hops onto ring ropes, springs into a front-flip arc, dives vertically and squashes onto target.
  'pb-106': { key: 'flyingPress', windup: { hop: 54, crouch: 0.2, camLift: 60 }, dash: { arc: 185, lean: 0.42 }, strike: { squash: 0.36, lean: 0.3, hold: 0.32 }, impactFrame: true, impactStyle: ['white', 'black'] },
  // Seismic Toss: short grab dash, carries target straight up spinning 2 turns, plunges straight down into rubble.
  'pb-243': { key: 'seismicToss', dash: { low: 0.2 }, combo: { lift: { height: 205, up: 0.34, hang: 0.66, down: 0.15, turns: 2, spinDelay: 0.16 } }, strike: { hold: 0.12 }, after: { hop: 112, time: 0.55 }, target: { lift: { height: 192, up: 0.34, hang: 0.66, down: 0.15, orbit: { radius: 28, turns: 2, delay: 0.16 } } }, impactFrame: 'final', impactStyle: ['white', 'black'] },
  // Superpower: dimmed crouch with battle aura, flame-jet high leap slam into blue-purple crystal pillars.
  'pb-283': { key: 'superpower', windup: { crouch: 0.34, shake: 1.6 }, dash: { arc: 155, lean: 0.45 }, strike: { low: 0.25, hold: 0.45 }, dim: 0.9, impactFrame: true, impactStyle: 'white' },
  // Counter: dimmed crimson silhouette stance, then white-bg impact frame + crimson starburst + 3 red slash marks.
  'pb-040': { key: 'counter', windup: { tint: 0xd82038, crouch: 0.18, shake: 1.4 }, dash: { tint: 0xd82038, lean: 0.32 }, strike: { lean: 0.35, hold: 0.28 }, dim: 0.72, impactFrame: true, impactStyle: 'white' },
  // Revenge: quick backward-and-up recoil hop coil, snappy diagonal dive-punch, extended forward punch hold.
  'pb-230': { key: 'revenge', windup: { hop: 66, back: 48, lean: -0.35, camLift: 55 }, dash: { lean: 0.95 }, strike: { lean: 0.52, hold: 0.28 } },
  // ---- flying
  // Aerial Ace: a dark-blue silhouette that cuts straight through the target and lands flat on its far side.
  'pb-003': { key: 'aerialAce', windup: { crouch: 0.2, tint: 0x2a3a8c }, dash: { tint: 0x2a3a8c, lean: 0.4 }, strike: { lean: 1.15, low: 0.2, hold: 0.28 }, after: { hop: 22, time: 0.16 }, impactFrame: true, impactStyle: 'black' },
  // Air Cutter: stationary swirl windup, flings a spinning purple-white shuriken blade, dual W/B impact frame.
  'pb-006': { key: 'airCutter', windup: { hop: 16 }, strike: { lean: 0.22, hold: 0.16 }, impactFrame: true, impactStyle: ['white', 'black'], hideShotShadow: true },
  // Air Slash: stationary rhythmic wing-sweeps launching 3 sequential cyan-white crescent wind blades.
  'pb-007': { key: 'airSlash', windup: { lean: -0.18, hop: 12 }, strike: { lean: 0.3, hold: 0.16 }, hideShotShadow: true },
  // Drill Peck: elevated hop & diagonal dive, spiral cone drill jabs 5 times rapidly, hops straight back on explosive finale.
  'pb-072': { key: 'drillPeck', windup: { hop: 54, lean: -0.28 }, dash: { lean: 0.65 }, combo: { jab: 10, lean: 0.5 }, strike: { lean: 0.3, hold: 0 }, after: { hop: 58, time: 0.28 } },
  // Dual Wingbeat: hover rise, low horizontal dash, two curved wing slashes with white-bg impact frame on 2nd hit.
  'pb-075': { key: 'dualWingbeat', windup: { hop: 34, lean: -0.2 }, dash: { lean: 0.35 }, combo: { brawl: 'half', jab: 18, lean: 0.32 }, strike: { hold: 0.2 }, after: { hop: 42, time: 0.26 }, impactFrame: 'final', impactStyle: 'white' },
  // Wing Attack: hovering double wing-flap, sweeping dive, two wing slashes with circular 2nd hit + black-bg impact.
  'pb-319': { key: 'wingAttack', windup: { hop: 44, pump: { count: 2, amount: 0.18 } }, dash: { lean: 0.5 }, combo: { brawl: 'half', jab: 16, lean: 0.35 }, strike: { hold: 0.24 }, impactFrame: 'final', impactStyle: 'black' },
  // Defog: stationary rhythmic flapping emitting a wide spiky white wind ring and field-wide wind streaks.
  'pb-052': { key: 'defog', pose: { holdKey: 0.95 }, windup: { hop: 14 }, strike: { hold: 0.85 } },
  // Roost: stationary crouch-sit on glowing white disc, brief white flash, rising golden-tan feathers.
  'pb-237': { key: 'roost', windup: { crouch: 0.26 }, strike: { low: 0.28, hold: 0.72 } },
  // Acrobatics: spin-coil hover, wide downward U-swoop hit 1, crosses over to far-right flank & slashes back right-to-left for hit 2, < ricochet V-vault & smooth descent.
  'pb-002': { key: 'acrobatics', windup: { hop: 56, pump: { count: 2, amount: 0.18 }, shake: 1.4 }, dash: { swoop: 74, lean: 0.65 }, combo: { cross: { over: 162, rise: 84 } }, strike: { lift: 92, offX: 46, hold: 0.45 }, after: { hop: 12, time: 0.32 } },
  // Bounce: squash crouch, straight vertical off-screen launch, contracting landing ring, vertical drop slam + black impact frame.
  'pb-027': { key: 'bounce', windup: { squash: 0.44 }, skyDrop: { crouchFrac: 0.44, maxLift: 265, trackLanding: true, fadeAt: 180, stretch: 0.42, fallAt: 0.69, dropHeight: 205 }, strike: { squash: 0.42, hold: 0.24 }, impactFrame: true, impactStyle: 'black' },
  // Brave Bird: rising hop wrapped in cobalt-blue aura, diving tackle, blinding white impact frame + recoil bounce.
  'pb-028': { key: 'braveBird', windup: { hop: 78, tint: 0x54a8ff }, dash: { lean: 0.72, tint: 0x3b88ff, afterimage: 0x5eb8ff }, strike: { hold: 0.14 }, after: { hop: 54, time: 0.28 }, impactFrame: true, impactStyle: 'white' },
  // Fly: vertical off-screen takeoff, dark tracking bird shadow slides to target, vertical plunge slam + black impact frame.
  'pb-105': { key: 'fly', skyDrop: { crouchFrac: 0.08, maxLift: 280, trackLanding: true, fadeAt: 190, stretch: 0.3, fallAt: 0.74, dropHeight: 222 }, strike: { low: 0.26, hold: 0.26 }, impactFrame: true, impactStyle: 'black' },
  // Hurricane: stationary dimmed wing-flap sends towering dark-capped tornado that lifts and spirals target high in the storm.
  'pb-137': { key: 'hurricane', windup: { hop: 48, lean: -0.22 }, strike: { lift: 44, hold: 1.5 }, dim: 2.2, hideShotShadow: true,
    target: { lift: { height: 155, up: 0.95, hang: 0.35, down: 0.32, orbit: { radius: 24, turns: 4, delay: 0 } } } },
  // Mirror Move: stationary caster raises an upright pale blue-white mirror, flashes white, then fires reflected prism wave.
  'pb-181': { key: 'mirrorMove', windup: { hop: 12 }, strike: { lean: 0.18, hold: 0.24 }, hideShotShadow: true },
  // Sky Attack: dimmed golden charge, vertical takeoff, shallow diagonal golden comet dive + black impact frame.
  'pb-256': { key: 'skyAttack', windup: { tint: 0xffd258 }, skyDrop: { crouchFrac: 0.46, maxLift: 270, trackLanding: true, fadeAt: 185, stretch: 0.32, fallAt: 0.62, diveBack: 236, diveLift: 155, diveTilt: 0.36, tint: 0xffd258 }, strike: { lift: 24, tint: 0xffd258, hold: 0.34 }, dim: 1.6, impactFrame: true, impactStyle: 'black' },
  // Tailwind: stationary rapid wing-flaps pushing 4 tall thin mint-cyan wind arcs mid-field.
  'pb-290': { key: 'tailwind', pose: { holdKey: 1.32 }, windup: { hop: 16, pump: { count: 2, amount: 0.18 } }, strike: { hold: 0.72 } },
  // ---- rock
  // Accelerock: lean windup, fast ground sprint leaving tan afterimages & floor scrape, white-bg impact frame.
  'pb-001': { key: 'accelerock', pose: { holdKey: 0.2 }, windup: { lean: -0.22 }, dash: { lean: 0.45, afterimage: 0xd8a862 }, strike: { lean: 0.2, hold: 0.14 }, impactFrame: true, impactStyle: 'white' },
  // Ancient Power: stationary caster raises and orbits 6 mossy boulders, launching them one by one.
  'pb-009': { key: 'ancientPower', pose: { holdKey: 0.4 }, windup: { hop: 8 }, strike: { hold: 0.16 }, hideShotShadow: true },
  // Head Smash: head-down tan-rock charge, high-speed ram into starburst & huge dust cloud, recoil hop back.
  'pb-127': { key: 'headSmash', pose: { holdKey: 0.55 }, windup: { tint: 0xd4a25e, crouch: 0.18, lean: -0.25, shake: 1.4 }, dash: { tint: 0xd4a25e, lean: 0.65, afterimage: 0xd4a25e }, strike: { tint: 0xd4a25e, lean: 0.45, hold: 0.36 }, after: { hop: 34, time: 0.24 }, impactFrame: true, impactStyle: 'black' },
  // Power Gem: stationary red chest gem charge, forward crouch beam streaming multicolored jewel beads.
  'pb-210': { key: 'powerGem', pose: { holdKey: 0.62 }, windup: { lean: -0.1 }, strike: { lean: 0.36, low: 0.14, hold: 0.52 }, hideShotShadow: true },
  // Rock Tomb: stationary high vertical jump & stomp triggers dual W/B impact frame + massive conical stone tomb.
  'pb-234': { key: 'rockTomb', pose: { holdKey: 1.15 }, windup: { jump: { crouch: 0.26, height: 185, hang: 0.24, camLift: 120 } }, strike: { low: 0.28, hold: 0.24 }, impactFrame: true, impactStyle: ['white', 'black'], hideShotShadow: true },
  // Rock Wrecker: stationary rock shards converge into a giant faceted purple-grey boulder hurled with recoil.
  'pb-235': { key: 'rockWrecker', pose: { holdKey: 0.5 }, windup: { lean: -0.14 }, strike: { lean: -0.28, hold: 0.45 }, impactFrame: true, impactStyle: 'white', hideShotShadow: true },
  // Rock Slide: burrows to 3 ambush spots around target (left, right, below), pops out of mounds to hoist & lob 3 boulders onto target's head.
  'pb-232': { key: 'rockSlide', windup: { crouch: 0.32 }, dash: { hide: true }, ready: { lean: -0.22, hop: 10 }, combo: { popupSpots: [{ ox: 158, oy: -6, flip: true }, { ox: 58, oy: 66 }] }, strike: { lean: 0.24, hold: 0.14 }, after: { hop: 42, time: 0.24 } },
  // Rollout: curled 360-degree spinning charge looping in widening 2D arcs across 4 hits, white impact on hit 3, heavy knockback on hit 4.
  'pb-236': { key: 'rollout', pose: { holdKey: 0.55 }, windup: { crouch: 0.34 }, dash: { low: 0.26, flip: 2 }, combo: { rollLoop: { back: 112, step: 52 } }, strike: { low: 0.18, hold: 0.16 }, after: { hop: 48, time: 0.28, spin: 1 }, impactFrame: 2, impactStyle: 'white' },
  // Sandstorm: stationary crouch conjures inverted sand funnel, 4x ground ring, sweeping sandstorm pillar and drifting streaks.
  'pb-240': { key: 'sandstorm', pose: { holdKey: 1.6 }, windup: { crouch: 0.2 }, strike: { hop: 12, hold: 0.68 } },
  // Stealth Rock: short hop & stomp erupts pointed stone cluster at feet and lobs 9 bobbing floating rocks around opponent's side.
  'pb-275': { key: 'stealthRock', pose: { holdKey: 1.14 }, windup: { jump: { crouch: 0.3, height: 48, hang: 0.14 } }, strike: { low: 0.24, hold: 0.28 } },
  // Stone Edge: crouched ring of 8 stone pillars -> stomp sends continuous marching palisade of jagged spikes -> black impact + lift.
  'pb-278': { key: 'stoneEdge', windup: { crouch: 0.28, shake: 1.2 }, strike: { low: 0.2, lean: 0.34, hold: 0.38 }, target: { lift: { height: 115, up: 0.18, hang: 0.18, down: 0.22 } }, impactFrame: true, impactStyle: 'black', hideShotShadow: true },
  // ---- Ground Batch D2 (pb-078 Earthquake, pb-173 Magnitude, pb-185 Mud Bomb, pb-186 Mud Shot, pb-269 Spikes) ----
  // Earthquake: stationary double leap-stomp releasing 2 rugged jagged seismic rupture waves on g.under + black HS on 2nd.
  'pb-078': { key: 'earthquake', pose: { windup: 'charge', release: 'special' }, windup: { hop: 24, crouch: 0.18 }, strike: { low: 0.34, hold: 0.62, beat: { every: 0.38, amount: 0.30 } }, impactFrame: 'final', impactStyle: 'black', hideShotShadow: true },
  // Magnitude: stationary squash-tremor -> expanding 6x pebble-studded seismic ring synced to bolt hit + black HS + persistent cracks.
  'pb-173': { key: 'magnitude', pose: { windup: 'charge', release: 'special' }, windup: { squash: 0.32, shake: 2.0 }, strike: { low: 0.30, hold: 0.45 }, impactFrame: true, impactStyle: 'black', hideShotShadow: true },
  // Mud Bomb: stationary upward head-toss lobs a plump shaded brown mud orb in a low parabolic arc -> black HS -> mud splatter & plastered mud glob.
  'pb-185': { key: 'mudBomb', pose: { windup: 'charge', release: 'cast' }, windup: { crouch: 0.14, lean: -0.10 }, strike: { hop: 12, lean: 0.16, hold: 0.26 }, impactFrame: true, impactStyle: 'black', hideShotShadow: true },
  // Mud Shot: stationary forward lean sprays continuous undulating beaded brown mud hose -> piles & bursts into upward spiky mud crown.
  'pb-186': { key: 'mudShot', pose: { windup: 'charge', release: 'cast', holdKey: 0.72 }, windup: { lean: 0.18, crouch: 0.12 }, strike: { lean: 0.26, hold: 0.72 }, hideShotShadow: true },
  // Spikes: crisp hop-and-spin turn scattering 10 tumbling white-rimmed caltrop spikes broadly across foe's half on g.under.
  'pb-269': { key: 'spikes', pose: { windup: 'charge', release: 'cast' }, windup: { hop: 18, spin: 0.38 }, strike: { hold: 0.36 } },
  // ---- Ground Batch D1 (pb-025 Bone Rush, pb-054 Dig, pb-073 Drill Run, pb-077 Earth Power, pb-134 High Horsepower) ----
  // Bone Rush: low dash cleanly left of target, feet planted, 5 glowing-bone strikes, overhead twirl, huge white-cyan smash.
  'pb-025': { key: 'boneRush', pose: { windup: 'charge', release: 'melee', holdKey: 0.85 }, windup: { crouch: 0.10 }, dash: { low: 0.12, lean: 0.16 }, combo: { brawl: 'half', jab: 0, lean: 0.08 }, strike: { lean: 0.18, hop: 28, hold: 0.24 } },
  // Dig: squash, small hop, dives head first and vanishes; braided ridge runs along g.under; bursts up under target + white HS.
  'pb-054': { key: 'dig', pose: { windup: 'charge', release: 'melee', holdKey: 0.52 }, windup: { crouch: 0.34, hop: 10 }, dash: { hide: true }, strike: { low: 0.32, hold: 0.55 }, target: { lift: { height: 140, up: 0.18, hang: 0.38, down: 0.24 } }, impactFrame: true, impactStyle: 'white' },
  // Drill Run: pulls back, grows spiral drill, ploughs persistent furrow along g.under, bores target 3 times + black HS.
  'pb-073': { key: 'drillRun', pose: { windup: 'charge', release: 'melee', holdKey: 0.68 }, windup: { crouch: 0.22, lean: -0.24 }, dash: { low: 0.10, lean: 0.18 }, combo: { jab: 11, lean: 0.22 }, strike: { lean: 0.26, hold: 0.28 }, impactFrame: 'final', impactStyle: 'black' },
  // Earth Power: heavy ground press; stone cluster & black fissure slide along g.under; towering rock pillar erupts + white HS.
  'pb-077': { key: 'earthPower', pose: { windup: 'charge', release: 'special' }, windup: { squash: 0.44, crouch: 0.18 }, strike: { hold: 0.32 }, target: { lift: { height: 165, up: 0.12, hang: 0.42, down: 0.34 } }, impactFrame: true, impactStyle: 'white', hideShotShadow: true },
  // High Horsepower: leans back, 6 heavy stomping strides stamping footprints on g.under, belly-flop ram + black HS + turf heave.
  'pb-134': { key: 'highHorsepower', pose: { windup: 'charge', release: 'melee', holdKey: 0.45 }, windup: { crouch: 0.28, lean: -0.26 }, dash: { lean: 0.20, bob: { count: 6, height: 18 } }, strike: { lean: 0.72, low: 0.30, hold: 0.30 }, target: { lift: { height: 78, up: 0.18, hang: 0.08, down: 0.24 } }, impactFrame: true, impactStyle: 'black' },
  // ---- normal (batch 7A)
  // Tackle: stands, low straight charge with a sky-blue cone wake, white-blue starburst, bounces back up and away.
  'pb-289': { key: 'tackle', stationaryPose: true, pose: { windup: 'move', release: 'melee' }, dash: { reach: 56, low: 0.17, lean: 0.42 }, strike: { offX: 46, lean: 0.28, hold: 0.17 }, after: { hop: 31, time: 0.20 } },
  // Quick Attack: blinks onto the target along a white line, then pops round it (right, upper left) for three quick hits.
  'pb-218': { key: 'quickAttack', dash: { hide: true }, combo: { popupSpots: [{ ox: 58, oy: -74 }, { ox: 46, oy: -62 }] }, strike: { hold: 0.2 }, after: { hop: 30, time: 0.4 } },
  // Headbutt: hops up a body high, floats across, curls head first and dives onto the target, bounces up and lands beside it.
  'pb-128': { key: 'headbutt', windup: { crouch: 0.1, hop: 60 }, dash: { lean: 0.3, bob: { count: 3, height: 12 } }, strike: { lean: 0.85, low: 0.08, hold: 0.55 }, impactFrame: true, impactStyle: 'white' },
  // Take Down: low reckless charge with a cream bat-shaped wake and scratches along the ground, rebounds off the target.
  'pb-291': { key: 'takeDown', stationaryPose: true, pose: { windup: 'move', release: 'melee' }, dash: { reach: 58, low: 0.17, lean: 0.52 }, strike: { offX: 47, lean: 0.25, hold: 0.2 }, after: { hop: 64, time: 0.3 }, impactFrame: true, impactStyle: 'black' },
  // Double-Edge: glows white inside 3 concentric rings, straight-line charge, huge feathered white blast, recoils back.
  'pb-059': { key: 'doubleEdge', pose: { windup: 'charge', release: 'melee', holdKey: 0.45 }, windup: { crouch: 0.20, tint: 0xffffff }, dash: { tint: 0xffffff, low: 0.08, lean: 0.44, afterimage: 0xeaf4ff }, strike: { tint: 0xffffff, hold: 0.28 }, after: { hop: 42, time: 0.24 }, impactFrame: true, impactStyle: 'white' },
  // Body Slam: squats, stretches up, leaps a high arc turning belly down with tracking ground shadow, flattens onto target + black HS.
  'pb-024': { key: 'bodySlam', pose: { windup: 'charge', release: 'melee', holdKey: 0.55 }, windup: { squash: 0.44, crouch: 0.14 }, dash: { arc: 165, bellyFlop: true, lean: 1.15 }, strike: { squash: 0.48, low: 0.34, hold: 0.55 }, target: { lift: { height: 75, up: 0.18, hang: 0.30, down: 0.25 } }, impactFrame: true, impactStyle: 'black' },
  // Slam: a purple-white flash, a long low leap from far away, smashes flat onto the target, a grey rock-wave ring.
  'pb-259': { key: 'slam', pose: { windup: 'charge', release: 'melee' }, windup: { tint: 0xc890ff, back: 9, squash: 0.36 }, dash: { arc: 39, lean: 0.76 }, strike: { squash: 0.48, relax: 0.26, lean: 0.32, hold: 0.6 }, target: { lift: { height: 58, up: 0.18, hang: 0.32, down: 0.24 } }, impactFrame: true, impactStyle: 'black' },
  // Horn Attack: head down, short low charge, presses the target, then flicks the horn up and tosses it.
  'pb-136': { key: 'hornAttack', windup: { crouch: 0.22, lean: -0.24 }, dash: { low: 0.22, lean: 0.6 }, strike: { lean: -0.4, low: 0.1, hold: 0.5 }, target: { lift: { height: 74, up: 0.22, hang: 0.26, down: 0.26 } } },
  // ---- normal (batch 7B)
  // Giga Impact: long glowing charge inside shrinking rings, a pink-white blaze across the field, white blast, stands spent in a crater.
  'pb-121': { key: 'gigaImpact', pose: { windup: 'charge', release: 'melee', holdKey: 2.35 },
    windup: { tint: 0xffe0f0, shake: 1.2, crouch: 0.28, back: 13, lean: 0.22 },
    dash: { tint: 0xffe0f0, low: 0.18, lean: 0.48 },
    strike: { tint: 0xffe0f0, lean: 0.46, low: 0.32, hold: 2.35 },
    target: { lift: { height: 108, up: 0.2, hang: 0.05, down: 0.22 } }, impactFrame: true, impactStyle: 'white' },
  // Extreme Speed: vanishes at once; five crisp golden cuts cross target in luminous X-star freeze; reappears cleanly lower-right with dust pop.
  'pb-087': { key: 'extremeSpeed', pose: { windup: 'charge', release: 'melee', holdKey: 0.42 }, dash: { hide: true }, combo: { hide: true }, strike: { offX: 140, offY: 32, hold: 0.44 } },
  // Fake Out: quick run pulling up cleanly short of foe, sits upright while sculpted green palms hover & clap, crouches then hops back.
  'pb-089': { key: 'fakeOut', pose: { windup: 'charge', release: 'melee', holdKey: 0.46 }, dash: { low: 0.14, lean: 0.30 }, ready: { lean: -0.18 }, strike: { low: 0.32, lean: 0.36, hold: 0.34 }, after: { hop: 28, time: 0.20 } },
  // Fury Attack: low dash with a blue-violet afterimage, a yellow horn over the head, five head-first jabs.
  'pb-116': { key: 'furyAttack', windup: { crouch: 0.1 }, dash: { low: 0.15, lean: 0.4, tint: 0xb8acff }, combo: { brawl: true, jab: 15, lean: 0.25 }, strike: { lean: 0.2, hold: 0.4 } },
  // Crush Claw: leans back under a giant dark-outlined 3-talon rose-white claw, slams down pinning foe, hops back leaving 3 gouges.
  'pb-045': { key: 'crushClaw', pose: { windup: 'charge', release: 'melee', holdKey: 0.45 }, windup: { lean: -0.34, crouch: 0.10 }, dash: { lean: 0.26, low: 0.08 }, strike: { lean: 0.56, low: 0.26, hold: 0.34 }, after: { hop: 66, time: 0.24 }, target: { topple: 0.85 } },
  // Slash: a short dash with a sand-coloured band behind, claws swipe, cream claw marks.
  'pb-260': { key: 'slash', dash: { lean: 0.42 }, strike: { lean: 0.42, offX: 40, hold: 1.4 }, impactFrame: true, impactStyle: ['white', 'black'] },
  // Skull Bash: turns into a spinning shell disc that grows, shoots up and dives onto the target in an arc.
  'pb-255': { key: 'skullBash', windup: { tint: 0xf0b070 }, dash: { hide: true, arc: 150 }, strike: { hold: 0.25 }, target: { topple: 0.3 } },
  // Strength: lunges low and grabs, hoists the target overhead and spins with it, then slams it into the ground.
  'pb-279': { key: 'strength', pose: { windup: 'charge', release: 'melee' }, windup: { hop: 17, preloadSquash: 0.32, lean: -0.38 }, dash: { lean: 0.22 }, combo: { carryPose: true, lift: { height: 6, up: 0.3, hang: 0.5, down: 0.12, turns: 2, spinDelay: 0.3 } }, strike: { lean: 0.3, low: 0.2, hold: 0.4 }, target: { lift: { grip: true, height: 46, up: 0.24, hang: 0.56, down: 0.12, orbit: { radius: 9, turns: 2, delay: 0.3 } } } },
  // ---- normal (batch 7C)
  // Cut: crouched blade behind -> 1-frame flip -> uninterrupted pass-through -> delayed diagonal crescent slash -> turn back to face foe.
  'pb-048': { key: 'cut', pose: { windup: 'charge', release: 'melee', holdKey: 0.40 }, windup: { crouch: 0.22, lean: -0.28 }, dash: { low: 0.14, lean: 0.42 }, ready: { low: 0.16, lean: 0.36 }, strike: { lean: 0.34, low: 0.16, hold: 0.38 }, after: { turnBack: true, time: 0.16 }, target: { topple: 0.18 } },
  // Dizzy Punch: white fist ring and rose-pink aura slide dash, 2-frame W/B HS, huge feathered white blast & rays, dizzy swirls, hops back.
  'pb-056': { key: 'dizzyPunch', pose: { windup: 'charge', release: 'melee', holdKey: 0.42 }, windup: { lean: -0.18, tint: 0xffd8ec }, dash: { low: 0.10, lean: 0.34, tint: 0xffd8ec, afterimage: 0xf8a8d4 }, strike: { lean: 0.34, hold: 0.36 }, after: { hop: 28, time: 0.22 }, impactFrame: true, impactStyle: ['white', 'black'] },
  // Facade: poised in white g.under ring, stretches forward sprinting flanked by twin curved speed lines, white HS + silky flash.
  'pb-088': { key: 'facade', pose: { windup: 'charge', release: 'melee', holdKey: 0.42 }, windup: { crouch: 0.10 }, dash: { lean: 0.58, low: 0.08 }, strike: { lean: 0.24, hold: 0.30 }, impactFrame: true, impactStyle: 'white' },
  // Feint: arcs cleanly over target leaving cream afterimages, plants on far right with dust pillar, pounces back via afterPass.
  'pb-090': { key: 'feint', pose: { windup: 'charge', release: 'melee', holdKey: 0.44 }, dash: { arc: 66, lean: 0.32, afterimage: 0xf4e8cc }, ready: { lean: -0.12 }, strike: { lean: -0.34, low: 0.12, hold: 0.32 } },
  // Rapid Spin: pulls into a blue shell spinning in place, slides into the target, loops round and hits again.
  'pb-222': { key: 'rapidSpin', top: true, windup: { crouch: 0.2 }, dash: { low: 0.16, flip: 3 }, combo: { rollLoop: { back: 150, step: 60 } }, strike: { low: 0.16, hold: 0.12 }, after: { hop: 30, time: 0.5, spin: 2 }, target: { topple: 0.5 } },
  // Retaliate: pounces onto the target, claws left and right, then one heavy shove.
  'pb-229': { key: 'retaliate', dash: { lean: 0.55 }, combo: { brawl: 'half', jab: 12, lean: 0.24 }, strike: { lean: 0.2, hold: 0.2 }, after: { hop: 30, time: 0.25 } },
  // Rock Climb: a rock pillar pushes the body up, it leaps off the top and drops onto the target.
  'pb-231': { key: 'rockClimb', windup: { hop: 64, lean: -0.12 }, dash: { arc: 50, lean: 0.42 }, strike: { low: 0.16, lean: 0.3, hold: 0.3 }, impactFrame: true, impactStyle: 'black' },
  // Raging Bull: a flaming outline, paws the ground three times, charges horns first, tosses the target over its back.
  'pb-220': { key: 'ragingBull', windup: { shake: 1.2, crouch: 0.16 }, dash: { low: 0.16, lean: 0.55, afterimage: 0xff5030 }, strike: { lean: -0.42, hold: 0.42 }, target: { lift: { height: 108, up: 0.2, hang: 0.2, down: 0.22, shiftX: 130 } }, impactFrame: true, impactStyle: 'white' },
  // ---- normal (batch 7D, ranged)
  // Boomburst: throws head back roaring, jagged white-purple cocoon pulses twice, 3 thick violet sonic rings expand -> black HS -> 12-puff smoke ring.
  'pb-026': { key: 'boomburst', pose: { windup: 'charge', release: 'special', holdKey: 0.62 }, windup: { lean: -0.34, shake: 1.4 }, strike: { lean: 0.24, hold: 0.60 }, impactFrame: true, impactStyle: 'black', hideShotShadow: true },
  // Hyper Voice: leans in and roars four pale yellow-green crescent sound waves that grow as they fly.
  'pb-141': { key: 'hyperVoice', pose: { windup: 'charge', release: 'cast', holdKey: 0.66 },
    windup: { lean: 0.28, back: 8, preloadSquash: 0.16 },
    strike: { lean: 0.34, hold: 0.66, sway: { every: 0.15, tilt: 0.14, shift: 3 }, beat: { every: 0.15, amount: 0.16 } },
    impactFrame: true, impactStyle: 'white', hideShotShadow: true },
  // Swift: a white glow, then five spinning yellow stars in a wavy line.
  'pb-286': { key: 'swift', stationaryPose: true, pose: { windup: 'charge', release: 'ranged' }, windup: { crouch: 0.16 }, strike: { lean: 0.14, hold: 0.6, beat: { every: 0.18, amount: 0.20 } }, hideShotShadow: true },
  // Tri Attack: fire, ice and lightning orbs spread into a spinning triangle that bursts on the target in all three.
  'pb-304': { key: 'triAttack', stationaryPose: true, pose: { windup: 'charge', release: 'ranged' }, windup: { back: 7, lean: -0.12 }, strike: { lean: -0.24, hold: 0.5 }, impactFrame: true, impactStyle: 'black', hideShotShadow: true },
  // Sonic Boom: a cream fan of air flares behind, a white crescent shock flies out, a crescent pillar of light on the target.
  'pb-267': { key: 'sonicBoom', stationaryPose: true, aimGesture: { pose: 'ranged', reach: 0.08, holdUntil: 0.19, end: 0.42 }, windup: { yawCycles: 1, back: 6 }, strike: { lean: 0.18, hold: 0.3 }, target: { topple: 0.6 }, hideShotShadow: true },
  // Razor Wind: wrapped in spinning wind rings, swings three times, three crescent wind blades fly.
  'pb-224': { key: 'razorWind', pose: { windup:'charge', release:'melee' },
    windup: { lean:0.28, back:7, crouch:0.15 },
    strike: { lean:0.30, hold:0.94, path: [
      {t:0, ox:12, oy:-5}, {t:0.14, ox:-6, oy:0}, {t:0.25, ox:14, oy:-6},
      {t:0.38, ox:-6, oy:0}, {t:0.50, ox:14, oy:-6},
      {t:0.78, ox:14, oy:-6}, {t:0.94, ox:0, oy:0}
    ] }, hideShotShadow: true },
  // Egg Bomb: leans far back with spotted cream egg overhead, flings in high tumbling arc -> white HS -> fiery explosion, smoke & shells.
  'pb-079': { key: 'eggBomb', pose: { windup: 'charge', release: 'cast' }, windup: { lean: -0.42 }, strike: { lean: 0.18, hold: 0.42 }, impactFrame: true, impactStyle: 'white', hideShotShadow: true },
  // Pay Day: a yellow star on the forehead, a head flick sprays a fan of gold coins that rain on the target and stay.
  'pb-196': { key: 'payDay', strike: { lean: 0.4, low: 0.2, hold: 0.12 }, hideShotShadow: true },
  // ---- normal (batch 7E, self moves)
  // Swords Dance: a ring of crystal blades spins flat round the feet, stands up like a crown, a pink pillar of light comes down.
  'pb-287': { key: 'swordsDance', pose: { windup: 'charge', release: 'special' }, windup: { yawCycles: 1, preloadSquash: 0.22 }, strike: { lean: -0.16, tint: 0xffb8d8, hold: 0.5 } },
  // Belly Drum: 6 snappy rhythmic squash/stretch drum beats with faceted orange-red ground aura, rising belly flames, and parenthesis shockwaves.
  'pb-018': { key: 'bellyDrum', pose: { windup: 'charge', release: 'special', holdKey: 0.96 }, windup: { hop: 6 }, strike: { hold: 1.05, beat: { every: 0.175, amount: 0.28 } } },
  // Focus Energy: square dim aura around caster, blue sparks, dashed blue aim line to live foe + rotating crosshair reticle on foe, blue flash + 3 white g.under rings.
  'pb-108': { key: 'focusEnergy', pose: { windup: 'charge', release: 'special', holdKey: 0.65 }, windup: { shake: 0.8, tint: 0x9cd0ff }, strike: { tint: 0x62b4ff, hold: 0.22 }, dim: 0.42 },
  // Recover: mint-green rings rise round the body over and over like a spring.
  'pb-225': { key: 'recover', stationaryPose: true,
    aimGesture: { pose: 'move', direction: 'D', phase: 0, reach: 0.10, holdUntil: 0.92, end: 1.08 },
    strike: { hold: 1.08 } },
  // Morning Sun: diagonal beams of white light pour down from above onto the caster, who glows cream.
  'pb-184': { key: 'morningSun', stationaryPose: true, windup: { crouch: 0.22 },
    strike: { tint: 0xfff0d0, lean: -0.24, hold: 1.18,
      rise: {height:8, at:0, up:0.26, hang:0.66, down:0.26} } },
  // Slack Off: flops flat on its belly, pink rings ripple out from under it, then gets up.
  'pb-258': { key: 'slackOff', stationaryPose: true, strike: { squash: 0.53, relax: 0.30, hold: 1.3, beat: { every: 0.61, amount: 0.17 } } },
  // Shell Smash: an orange ring, the shell bursts into flying grey and red shards, the body glows orange-red.
  'pb-250': { key: 'shellSmash', pose: { windup: 'charge', release: 'special', holdKey: 0.56 }, windup: { squash: 0.42 }, strike: { lean: -0.17, tint: 0xff7a4a, hold: 0.6, beat: { every: 0.6, amount: 0.22 } } },
  // Wish: gold panels at both sides, a gold star rises and hangs overhead, then falls back down in a column of light.
  'pb-320': { key: 'wish', stationaryPose: true, aimGesture: { pose: 'move', direction: 'D', phase: 0, reach: 0.08, holdUntil: 0.47, end: 0.66 }, windup: { lean: -0.14 }, strike: { low: 0.12, hold: 0.5 } },
  // ---- normal (batch 7F)
  // Explosion: body bleaches pale blue-white and trembles, hot orange-white orb engulfs torso, whiteout flash, growing cartoon cloud + blue-grey shockwave + shards.
  'pb-085': { key: 'explosion', pose: { windup: 'charge', release: 'special', holdKey: 0.58 }, windup: { tint: 0xd8ecff, shake: 2.0 }, strike: { hold: 0.58 } },
  // Self-Destruct: a long writhing charge as the scene darkens and white streaks are sucked in, the body whitens from the core, a fire blast and a burnt crater.
  'pb-244': { key: 'selfDestruct', pose: { windup: 'charge', release: 'special' }, windup: { yawCycles: 2, sheen: 1, squash: 0.27, pump: { count: 3, amount: 0.36 }, shake: 2.8 }, strike: { low: 0.32, hold: 0.6 }, dim: 0.7 },
  // Endeavor: crouched late orange glint, earthy clod-kicking sprint, clear rear-back, flat horizontal slam cleanly left of foe buried in jagged earth mound + black HS.
  'pb-082': { key: 'endeavor', pose: { windup: 'charge', release: 'melee', holdKey: 0.55 }, windup: { crouch: 0.24, hop: 8 }, dash: { low: 0.15, lean: 0.52 }, ready: { lean: -0.46, hop: 10 }, strike: { lean: 0.86, low: 0.34, hold: 0.42 }, after: { hop: 14, time: 0.18 }, target: { squash: 0.48 }, impactFrame: true, impactStyle: 'black' },
  // Spit Up: three swallowing pulses grow a cream blob, spat out as a white-blue orb, the recoil slides the body back.
  'pb-272': { key: 'spitUp', windup: { pump: { count: 3, amount: 0.18 } }, strike: { lean: -0.32, hold: 0.32 }, impactFrame: true, impactStyle: ['white', 'black'], hideShotShadow: true },
  // Protect: a pale blue bell-shaped shield snaps over the body in one frame and holds.
  'pb-211': { key: 'protect', strike: { hold: 1.2 } },
  // Substitute: hands pushed forward, a pale green doll forms beside the body from a shadow and stays there.
  'pb-280': { key: 'substitute', stationaryPose: true, aimGesture: { pose: 'ranged', reach: 0.17, holdUntil: 1.28, end: 1.5 }, windup: { crouch: 0.15 }, strike: { lean: 0.16, hold: 1.4 } },
  // Double Team: brief dark silhouette flash, white ground orbit ring on g.under, 7 well-spaced figures whirl cleanly and snap back into one.
  'pb-058': { key: 'doubleTeam', pose: { windup: 'charge', release: 'special', holdKey: 0.92 }, windup: { tint: 0x262d3d, crouch: 0.08 }, strike: { hold: 0.94, clones: { count: 6, radius: 94, spin: 5.4 } } },
  // Sing: sways in place while pink and blue notes drift toward the foe, white rings pulse at the feet.
  'pb-254': { key: 'sing', stationaryPose: true, aimGesture: { pose: 'move', direction: 'D', phase: 0, reach: 0.10, holdUntil: 1.28, end: 1.5 }, windup: { lean: -0.12 }, strike: { hold: 1.4, sway: { every: 0.56, tilt: 0.15, shift: 3 } } },
  // ---- normal (batch 7G, status moves aimed at the foe)
  // Follow Me: a spotlight from above, a white glove wags a finger then beckons, a row of yellow arrows points from the foe to the user.
  'pb-110': { key: 'followMe', stationaryPose: true,
    beckon: { pointTime: 0.55, cycle: 0.38, calls: 2, settle: 0.19 },
    windup: { back: 5, crouch: 0.12 },
    strike: { hold: 1.5, sway: { every: 0.40, tilt: 0.32, shift: 6 } } },
  // Lock-On: a blue ring, the body turns red, thin red lasers reach the foe, grey arrows close in, a red triangle sight locks on.
  'pb-166': { key: 'lockOn', stationaryPose: true, aimGesture: { pose: 'ranged', reach: 0.16, holdUntil: 0.98, end: 1.26 }, windup: { back: 4, crouch: 0.12 },
    strike: { tint: 0xff6a6a, lean: 0.28, hold: 1.26, path: [
      {t:0, ox:0, oy:0}, {t:0.18, ox:8, oy:-6}, {t:0.92, ox:8, oy:-6}, {t:1.26, ox:0, oy:0}
    ] } },
  // Metronome: sways like a metronome, a starburst pops over the head, then a shot of a random-looking colour flies.
  'pb-179': { key: 'metronome', pose: { windup: 'charge', release: 'ranged' },
    windup: { sway: {every:0.24, tilt:0.38, shift:5}, pump:{count:1, amount:0.14} },
    strike: { lean: 0.34, hold: 0.22, rise: { height: 9, at: 0, up: 0.05, hang: 0.04, down: 0.13 } },
    hideShotShadow: true },
  // Pain Split: a purple spike aura, two purple bands reach the foe and twist with green blocks flowing, then snap in the middle.
  'pb-195': { key: 'painSplit', stationaryPose: true, aimGesture: { pose: 'melee', reach: 0.22, holdUntil: 0.84, end: 1.12 }, windup: { back: 5, squash: 0.20 },
    strike: { hold: 1.12, low: 0.14, sway: {every:0.55, tilt:0.16, shift:3}, path: [
      {t:0, ox:0, oy:0}, {t:0.15, ox:9, oy:-4}, {t:0.62, ox:9, oy:-4}, {t:0.84, ox:-8, oy:-3}, {t:0.92, ox:-8, oy:-3}, {t:1.12, ox:0, oy:0}
    ] } },
  // Perish Song: a blue staff ribbon with notes waves to the foe, coils over the head into a disc with a countdown card.
  'pb-198': { key: 'perishSong', aimGesture: { pose: 'ranged', reach: 0.18, holdUntil: 1.20, end: 1.43 }, pose: { windup:'charge', release:'cast', holdKey:1.35 },
    windup: { back: 6, crouch: 0.2 },
    strike: { lean:-0.26, hold:1.40, beat:{every:0.36, amount:0.20}, sway:{every:0.42, tilt:0.11, shift:2} } },
  // Splash: squashes, then two big flailing hops on the spot, a puddle and a splash on each landing.
  'pb-273': { key: 'splash', windup: { crouch: 0.3 }, strike: { hold: 1.6, hops: { count: 4, height: 52 } } },
  // Supersonic: the body glows teal and pours out a horn-shaped train of teal ")" sound arcs that grow toward the foe.
  'pb-284': { key: 'supersonic', strike: { tint: 0x40e8d8, hold: 0.9 } },
  // Yawn: a lavender puff at the mouth, four growing crescent waves each carrying a purple Z roll over the foe.
  'pb-323': { key: 'yawn', stationaryPose: true, pose: { windup: 'charge', release: 'ranged' }, windup: { back: 8, lean: -0.26, pump: { count: 1, amount: 0.28 } }, strike: { lean: 0.22, hold: 0.9 }, hideShotShadow: true },
  // ---- Grass Batch G1 (pb-033, pb-074, pb-083, pb-115, pb-120, pb-122, pb-150) ----
  'pb-033': { key: 'bulletSeed', pose: { windup: 'cast', release: 'cast' }, windup: { lean: 0.08 }, strike: { hold: 0.78, beat: { every: 0.14, amount: 0.11 } }, hideShotShadow: true },
  'pb-074': { key: 'drumBeating', pose: { windup: 'charge', release: 'cast' }, windup: { crouch: 0.14 }, strike: { hold: 0.72, beat: { every: 0.18, amount: 0.10 } }, impactFrame: true, impactStyle: 'black', hideShotShadow: true },
  'pb-083': { key: 'energyBall', pose: { windup: 'charge', release: 'cast' }, windup: { lean: -0.06, hop: 8, tint: 0x9cff8c }, strike: { lean: -0.24, hold: 0.28 }, hideShotShadow: true },
  'pb-115': { key: 'frenzyPlant', pose: { windup: 'charge', release: 'cast' }, windup: { crouch: 0.34 }, strike: { hold: 0.90 }, target: { lift: { height: 118, up: 0.10, hang: 0.30, down: 0.20 }, onFinal: true }, impactFrame: 'final', impactStyle: 'white', hideShotShadow: true },
  'pb-120': { key: 'gigaDrain', pose: { windup: 'cast', release: 'cast' }, strike: { hold: 0.90 }, hideShotShadow: true },
  'pb-122': { key: 'grassyGlide', pose: { windup: 'dash', release: 'melee', holdKey: 0.24 }, dash: { lean: 0.20 }, ready: { lean: 0.12 }, strike: { lean: 0.54, hold: 0.28 }, impactFrame: true, impactStyle: 'black' },
  'pb-150': { key: 'ingrain', pose: { windup: 'charge', release: 'charge', holdKey: 0.42 }, windup: { crouch: 0.28 }, strike: { crouch: 0.12, hold: 0.75, beat: { every: 0.24, amount: 0.08 } } },
  // ---- Grass Batch G2 (pb-159, pb-160, pb-162, pb-171, pb-199, pb-200, pb-223) ----
  'pb-159': { key: 'leafBlade', pose: { windup: 'charge', release: 'melee', holdKey: 0.26 }, windup: { lean: 0.10 }, dash: { lean: 0.22 }, strike: { lean: 0.34, hold: 0.36 }, impactFrame: true, impactStyle: 'white' },
  'pb-160': { key: 'leafStorm', pose: { windup: 'charge', release: 'cast' }, windup: { crouch: 0.10 }, strike: { hold: 0.85 }, target: { lift: { height: 52, up: 0.10, hang: 0.12, down: 0.22 }, onFinal: true }, hideShotShadow: true },
  'pb-162': { key: 'leechSeed', pose: { windup: 'cast', release: 'cast' }, windup: { lean: -0.08 }, strike: { lean: 0.10, hold: 0.88 }, hideShotShadow: true },
  'pb-171': { key: 'magicalLeaf', pose: { windup: 'charge', release: 'cast' }, windup: { lean: -0.10, hop: 8 }, strike: { hold: 0.65 }, impactFrame: 'final', impactStyle: 'white', hideShotShadow: true },
  'pb-199': { key: 'petalBlizzard', pose: { windup: 'charge', release: 'cast' }, windup: { crouch: 0.10 }, strike: { lean: 0.20, hold: 0.85 }, hideShotShadow: true },
  'pb-200': { key: 'petalDance', pose: { windup: 'charge', release: 'special' }, windup: { hop: 6 }, dash: { lean: 0.14 }, strike: { hold: 0.65, beat: { every: 0.10, amount: 0.14 } }, dim: 1.25 },
  'pb-223': { key: 'razorLeaf', pose: { windup: 'charge', release: 'cast' }, windup: { crouch: 0.08 }, strike: { hold: 0.78, beat: { every: 0.12, amount: 0.05 } }, hideShotShadow: true },
  // ---- Grass Batch G3 (pb-242, pb-261, pb-266, pb-270, pb-274, pb-288, pb-307, pb-321) ----
  'pb-242': { key: 'seedBomb', pose: { windup: 'charge', release: 'cast' }, windup: { lean: 0.18 }, strike: { hold: 0.78, beat: { every: 0.15, amount: 0.10 } }, hideShotShadow: true },
  'pb-261': { key: 'sleepPowder', pose: { windup: 'cast', release: 'cast' }, windup: { lean: -0.06 }, strike: { lean: 0.08, hold: 0.72 }, hideShotShadow: true },
  'pb-266': { key: 'solarBeam', solarFlight: true, attachToSprite: true, pose: { windup: 'charge', release: 'special', holdKey: 0.95 }, windup: { crouch: 0.10 }, strike: { lean: 0.22, hold: 0.95 }, hideShotShadow: true },
  'pb-270': { key: 'spikyShield', pose: { windup: 'charge', release: 'charge', holdKey: 0.90 }, windup: { crouch: 0.12, lean: -0.08 }, strike: { crouch: 0.10, lean: -0.06, hold: 0.88 } },
  'pb-274': { key: 'spore', pose: { windup: 'cast', release: 'cast' }, windup: { lean: -0.10 }, strike: { lean: -0.12, hold: 0.72 }, hideShotShadow: true },
  'pb-288': { key: 'synthesis', pose: { windup: 'charge', release: 'cast' }, windup: { crouch: 0.14 }, strike: { hop: 64, hold: 0.68 } },
  'pb-307': { key: 'vineWhip', pose: { windup: 'charge', release: 'melee' }, windup: { tint: 0x52e83c, crouch: 0.10 }, strike: { tint: 0x52e83c, lean: 0.18, hold: 0.56, beat: { every: 0.26, amount: 0.14 } }, impactFrame: 'final', impactStyle: 'white', hideShotShadow: true },
  'pb-321': { key: 'woodHammer', pose: { windup: 'charge', release: 'melee', holdKey: 0.30 }, windup: { crouch: 0.10 }, dash: { lean: 0.06 }, ready: { lean: 0.22 }, strike: { lean: 0.68, hold: 0.30 }, after: { hop: 16, time: 0.20 }, impactFrame: true, impactStyle: 'black' },
  // ---- water (Batch W1: body-first physical water moves)
  // Aqua Cutter: steep forward-pitched lunge into grounded melee, 3 rapid active slashes + committed braced finisher follow-through.
  'pb-010': { key: 'aquaCutter', pose: { windup: 'charge', release: 'special', holdKey: 0.36 }, windup: { crouch: 0.18, lean: 0.25 }, dash: { lean: 0.56 }, combo: { jab: 28, lean: 0.48 }, strike: { lean: 0.54, hold: 0.3 } },
  // Aqua Jet: crouches behind curved water nose-shield, rockets straight riding inside torpedo cone, backflip vaults away as 3D water crown erupts.
  'pb-011': { key: 'aquaJet', pose: { windup: 'charge', release: 'special' }, windup: { crouch: 0.16, tint: 0x70c8ff }, dash: { lean: 0.36, tint: 0x62beff }, strike: { hold: 0.06 }, after: { hop: 88, time: 0.38, spin: -0.35 } },
  // Aqua Tail: dashes in, turns back to foe, grows huge segmented water tail with 5-blade fish-fin tip, body+tail spin sweeping foe up-right cleanly.
  'pb-012': { key: 'aquaTail', pose: { windup: 'charge', release: 'melee' }, windup: { crouch: 0.18 }, dash: { low: 0.12, lean: 0.25 }, ready: { turnBack: 0.45, low: 0.18, spin: -0.22 }, strike: { hold: 0.04 }, after: { spinFrom: -0.22, spin: -0.78, time: 0.25, turnBack: true }, target: { lift: { height: 92, up: 0.16, hang: 0.12, down: 0.24 } }, impactFrame: true, impactStyle: 'white', hideShotShadow: true },
  // Crabhammer: forms giant overhead translucent water pincer, high leaping dive slam with claw locked to arm, black impact + chunky water geyser + rebound hop.
  'pb-041': { key: 'crabhammer', pose: { windup: 'charge', release: 'special' }, windup: { crouch: 0.24, lean: -0.15 }, dash: { arc: 158, lean: 0.38 }, strike: { squash: 0.28, lean: 0.42, hold: 0.18 }, after: { hop: 46, time: 0.26 }, impactFrame: true, impactStyle: 'black' },
  // Flip Turn: dives into ground, swims U-curve carving mud-cored water channel, vaults up & front-flips water crescent slam, back-flips home.
  'pb-103': { key: 'flipTurn', pose: { windup: 'charge', release: 'special' }, windup: { crouch: 0.32, lean: 0.45 }, dash: { low: 0.24, curveY: 64, lean: 0.32 }, ready: { hop: 104, spin: 1 }, strike: { hold: 0.08 }, after: { hop: 112, spin: -1, time: 0.46 }, impactFrame: true, impactStyle: 'black' },
  // Liquidation: forms glowing water orb in hand, leaps pulling curved water stream from takeoff puddle, dives into white impact + arching geysers + pixel puddle->crack.
  'pb-165': { key: 'liquidation', pose: { windup: 'charge', release: 'special' }, windup: { crouch: 0.18, lean: -0.12 }, dash: { arc: 138, lean: 0.4, tint: 0xbce8ff }, strike: { squash: 0.26, hold: 0.2 }, after: { hop: 68, time: 0.28 }, impactFrame: true, impactStyle: 'white' },
  // Waterfall: swirling cyan-white waterfall aura around crouched body, horizontal rush dragging foaming cascade wake into white impact + frothy torrent burst & rebound.
  'pb-314': { key: 'waterfall', pose: { windup: 'charge', release: 'special' }, windup: { crouch: 0.22 }, dash: { lean: 0.42 }, strike: { squash: 0.12, lean: 0.28, hold: 0.14 }, after: { hop: 38, time: 0.22 }, impactFrame: true, impactStyle: 'white', hideShotShadow: true },
  // ---- Water Batch W2 (waves & beams) ----
  // Hydro Cannon: deep crouch inward-vortex charge, sweeping ribbed mega cannon with white HS & tired recharge crouch.
  'pb-138': { waterFlight: true, key: 'hydroCannon', pose: { windup: 'charge', release: 'ranged', holdKey: 1.35 }, windup: { crouch: 0.34, lean: -0.16 }, strike: { lean: -0.18, low: 0.28, hold: 1.5 }, impactFrame: 'first', impactStyle: 'white', dim: 2.1, hideShotShadow: true },
  // Hydro Pump: inhale lean-back, wide pressurized tapered water jet & tail-detach splash.
  'pb-139': { waterFlight: true, key: 'hydroPump', pose: { windup: 'charge', release: 'ranged', holdKey: 0.9 }, windup: { lean: -0.28, crouch: 0.14 }, strike: { lean: 0.22, hold: 1.0 }, dim: 1.25, hideShotShadow: true },
  // Muddy Water: deep ground slam, crouched surge launching elongated layered brown mud wave & white HS.
  'pb-187': { key: 'muddyWater', pose: { windup: 'charge', release: 'special', holdKey: 0.85 }, windup: { crouch: 0.36, lean: 0.42 }, strike: { low: 0.32, lean: 0.44, hold: 0.9 }, impactFrame: true, impactStyle: 'white', dim: 1.2, hideShotShadow: true },
  // Scald: small boiling orb at mouth, lean forward firing thin wavy scalding jet with rising steam & puddle.
  'pb-241': { waterFlight: true, key: 'scald', pose: { windup: 'charge', release: 'ranged', holdKey: 0.65 }, windup: { crouch: 0.12, lean: -0.1 }, strike: { lean: 0.18, hold: 0.72 }, hideShotShadow: true },
  // Snipe Shot: poised aim hold with dotted sight & closing crosshair reticle, sharp backward recoil on dart shot.
  'pb-265': { key: 'snipeShot', pose: { windup: 'ranged', release: 'ranged', holdKey: 0.28 }, windup: { lean: 0.12 }, strike: { lean: -0.36, hold: 0.32 }, hideShotShadow: true },
  // Surf: rises high into the upper barrel pocket of a towering vertical-backed ocean wall and sweeps cleanly through foe.
  'pb-285': { key: 'surf', pose: { windup: 'charge', release: 'special', holdKey: 0.68 }, windup: { crouch: 0.18 }, dash: { arc: 66, bob: { count: 3, height: 6 }, lean: 0.24 }, strike: { lean: 0.22, hold: 0.16 }, after: { hop: 26, time: 0.2 }, hideShotShadow: true },
  // Wave Crash: crouched under concave Hokusai hook wave, rushes dragging wet skid wake, slams crest down & crisply hops back.
  'pb-315': { key: 'waveCrash', pose: { windup: 'charge', release: 'special', holdKey: 0.24 }, windup: { crouch: 0.34 }, dash: { low: 0.22, lean: 0.38 }, strike: { squash: 0.24, hold: 0.14 }, after: { hop: 34, spin: -0.14, time: 0.24 }, hideShotShadow: true },
  // ---- Water Batch W3 (projectiles, vortex & weather) ----
  // Rain Dance: stationary weather ritual raising undulating blue water ribbon pillar into dark storm clouds & pouring diagonal rain.
  'pb-221': { key: 'rainDance', pose: { windup: 'charge', release: 'special', holdKey: 1.38 }, windup: { crouch: 0.18 }, strike: { lean: -0.16, hold: 1.0 }, dim: 1.35, hideShotShadow: true },
  // Water Gun: mouth orb -> segmented bulging cylindrical water tube with big faceted puddle & tail detach.
  'pb-309': { waterFlight: true, key: 'waterGun', pose: { windup: 'charge', release: 'ranged', holdKey: 0.72 }, windup: { crouch: 0.12, lean: -0.1 }, strike: { lean: 0.18, hold: 0.78 }, hideShotShadow: true },
  // Water Pledge: ground stomp erupting jagged splash crown -> floor spike wave -> white HS + towering multi-pillar geyser.
  'pb-310': { key: 'waterPledge', pose: { windup: 'charge', release: 'special', holdKey: 0.88 }, windup: { crouch: 0.26 }, strike: { lean: 0.22, hold: 0.45 }, impactFrame: true, impactStyle: 'white', hideShotShadow: true },
  // Water Pulse: glowing orb lobbed on high parabolic arc trailing vertical sonic water rings -> concentric floor ripples.
  'pb-311': { key: 'waterPulse', pose: { windup: 'charge', release: 'ranged', holdKey: 0.36 }, windup: { crouch: 0.14, lean: -0.14 }, strike: { lean: 0.2, hold: 0.34 }, hideShotShadow: true },
  // Water Shuriken: vanishes in smoke -> zips diagonally to lower flank (shots 1-2 up-right) -> 2nd smoke vanish & zip below foe (shot 3 steeply upward) -> clean dash return!
  'pb-312': { key: 'waterShuriken', pose: { windup: 'charge', release: 'ranged', holdKey: 0.60 }, windup: { crouch: 0.22, vanishStart: 0.18, vanish: 0.54, shiftX: 118, shiftY: 66 }, strike: { lean: 0.24, hold: 0.60, path: [
    { t: 0.13, ox: 118, oy: 66 }, { t: 0.26, ox: 118, oy: 66, hide: true }, { t: 0.30, ox: 292, oy: 118, snap: true }, { t: 0.60, ox: 292, oy: 118 }
  ] }, after: { time: 0.18 }, impactFrame: 'final', impactStyle: 'white', hideShotShadow: true },
  // Water Spout: crouched bracing while blasting towering vertical off-screen geyser -> 5 water-bomb droplets raining from sky.
  'pb-313': { waterFlight: true, key: 'waterSpout', pose: { windup: 'charge', release: 'special', holdKey: 0.95 }, windup: { crouch: 0.24 }, strike: { crouch: 0.16, hold: 1.0 }, hideShotShadow: true },
  // Whirlpool: swirling C-ring around caster -> 3 curving crescent blades -> perspective spinning blue whirlpool spiral on g.under.
  'pb-316': { waterFlight: true, key: 'whirlpool', pose: { windup: 'charge', release: 'ranged', holdKey: 0.44 }, windup: { crouch: 0.16, lean: -0.14 }, strike: { lean: 0.22, hold: 0.48 }, hideShotShadow: true },
  // ---- Psychic Batch P1 (pb-005, pb-008, pb-017, pb-034, pb-039, pb-086) ----
  // Agility: instant glowing sky-blue silhouette rapid zigzag dashes with shrinking amplitude -> clean return.
  'pb-005': { key: 'agility', pose: { windup: 'hop', release: 'hop', holdKey: 0.88 }, windup: { tint: 0x62d4ff, alpha: 0.86 }, strike: { tint: 0x62d4ff, alpha: 0.86, hold: 0.86, path: [
    { t: 0.0, ox: 0, oy: 0 }, { t: 0.12, ox: 176, oy: -82 }, { t: 0.25, ox: 158, oy: 76 }, { t: 0.38, ox: 174, oy: -58 },
    { t: 0.51, ox: 156, oy: 52 }, { t: 0.64, ox: 168, oy: -34 }, { t: 0.76, ox: 154, oy: 24 }, { t: 0.86, ox: 150, oy: 0 }
  ] }, after: { time: 0.18 }, hideShotShadow: true },
  // Amnesia: stands completely still -> soft expanding white oval rings -> bold pixel '?' pops overhead.
  'pb-008': { key: 'amnesia', pose: { windup: 'idle', release: 'idle', holdKey: 0.90 }, strike: { hold: 0.88 }, after: { hop: 12, time: 0.14 }, hideShotShadow: true },
  // Barrier: stands still facing foe while building staggered 3-2-3 magenta honeycomb hex wall -> white flash -> absorb.
  'pb-017': { key: 'barrier', pose: { windup: 'charge', release: 'special', holdKey: 0.96 }, strike: { hold: 0.96 }, hideShotShadow: true },
  // Calm Mind: dimmed arena, orbiting pink ribbons -> white-pink egg cocoon -> wide dashed oval ring + 7 pink diamonds.
  'pb-034': { key: 'calmMind', pose: { windup: 'charge', release: 'special', holdKey: 0.96 }, strike: { hold: 0.96 }, dim: 0.82, hideShotShadow: true },
  // Cosmic Power: dark starry night, purple spiral galaxy + white constellation -> starbeam -> cosmic sphere + orange/cyan chevrons.
  'pb-039': { key: 'cosmicPower', pose: { windup: 'charge', release: 'special', holdKey: 1.02 }, strike: { hold: 1.02 }, dim: 1.05, hideShotShadow: true },
  // Extrasensory: dimmed arena, cyan-pink diamond core + magenta lozenge wave + converging colorful hexes -> white HS + geometric rings.
  'pb-086': { key: 'extrasensory', pose: { windup: 'charge', release: 'special', holdKey: 0.44 }, strike: { hold: 0.44 }, dim: 0.72, impactFrame: true, impactStyle: 'white', hideShotShadow: true },
  // ---- Psychic Batch P2 (pb-114, pb-118, pb-129, pb-142, pb-164, pb-180) ----
  // Freezing Glare: dimmed arena, upright gaze windup -> black HS on first beam hit -> sustained eye laser + crystal trap -> ice cube.
  'pb-114': { key: 'freezingGlare', pose: { windup: 'charge', release: 'special', holdKey: 0.72 }, strike: { hold: 0.72 }, dim: 0.92, impactFrame: 'first', impactStyle: 'black', hideShotShadow: true },
  // Future Sight: quick foresight wisp -> swirling overhead funnel -> winged white lance plunge -> black HS + white light pillar.
  'pb-118': { key: 'futureSight', pose: { windup: 'special', release: 'idle', holdKey: 0.42 }, strike: { hold: 0.42 }, impactFrame: true, impactStyle: 'black', hideShotShadow: true },
  // Healing Wish: pink ribbon + sparkle gather -> animated opening/closing pink doors framing glowing caster -> vivid glossy heart rises high -> slumped sacrifice hold.
  'pb-129': { key: 'healingWish', pose: { windup: 'charge', release: 'special', holdKey: 0.96 }, windup: { tint: 0xffd4ee }, strike: { tint: 0xffe4f4, low: 0.32, lean: 0.38, hold: 0.94 }, hideShotShadow: true },
  // Hypnosis: stands still emitting slanted concentric magenta-purple hypnotic oval ripples sweeping across foe.
  'pb-142': { key: 'hypnosis', pose: { windup: 'idle', release: 'special', holdKey: 0.90 }, strike: { hold: 0.90 }, hideShotShadow: true },
  // Light Screen: converging pale-cyan hex prism plates -> bright white-cyan flash -> body-hugging honeycomb shield ring.
  'pb-164': { key: 'lightScreen', pose: { windup: 'charge', release: 'special', holdKey: 0.94 }, windup: { tint: 0xe6faff }, strike: { hold: 0.94 }, hideShotShadow: true },
  // Mirror Coat: crouched behind multicolored stained-glass honeycomb mirror wall -> white-pink flare + magenta lance -> black HS + starburst.
  'pb-180': { key: 'mirrorCoat', pose: { windup: 'charge', release: 'special', holdKey: 0.44 }, windup: { crouch: 0.28, lean: 0.18 }, strike: { lean: 0.16, hold: 0.44 }, dim: 0.58, impactFrame: true, impactStyle: 'black', hideShotShadow: true },
  // ---- Psychic Batch P3 (pb-212, pb-213, pb-214, pb-215, pb-226, pb-228, pb-324) ----
  // Psychic: extended-arm telekinesis hold while foe physically levitates inside pink-white orb & slams down.
  'pb-212': { key: 'psychic', pose: { windup: 'ranged', release: 'special', holdKey: 0.86 }, windup: { lean: 0.12 }, strike: { lean: 0.14, hold: 0.86 }, hideShotShadow: true },
  // Psychic Fangs: elevated purple-pink hover charge -> billowing pink mist lunge -> glowing translucent jaws clamp on target -> clean drop.
  'pb-213': { key: 'psychicFangs', pose: { windup: 'charge', release: 'melee', holdKey: 0.32 }, windup: { tint: 0xb058e8, hop: 44 }, dash: { tint: 0xc268f4, arc: 18, squash: 0.20, lean: 0.30 }, strike: { tint: 0xc268f4, lift: 14, squash: 0.16, lean: 0.26, hold: 0.30 }, after: { hop: 20, time: 0.16 }, hideShotShadow: true },
  // Psycho Cut: dimmed arena, rooted blade-pointing stance launching 5 crescent cyan blades -> black HS on giant 5th cleave.
  'pb-214': { key: 'psychoCut', pose: { windup: 'charge', release: 'ranged', holdKey: 0.72 }, windup: { crouch: 0.14, lean: 0.14 }, strike: { lean: 0.20, hold: 0.72 }, dim: 0.94, impactFrame: 'final', impactStyle: 'black', hideShotShadow: true },
  // Psyshock: rooted stance fanning 5 pink crystal shards -> sequential embed -> white HS + pink crystal flower blast.
  'pb-215': { key: 'psyshock', pose: { windup: 'charge', release: 'special', holdKey: 0.68 }, windup: { lean: -0.10 }, strike: { lean: 0.16, hold: 0.68 }, impactFrame: 'final', impactStyle: 'white', hideShotShadow: true },
  // Reflect: rooted stance projecting cream-gold hourglass shield wall -> pure-white honeycomb shield ring.
  'pb-226': { key: 'reflect', pose: { windup: 'charge', release: 'special', holdKey: 0.94 }, strike: { hold: 0.94 }, hideShotShadow: true },
  // Rest: immediately tips 90 degrees onto back sleeping horizontally -> stacked rising white Zs + white healing puff.
  'pb-228': { key: 'rest', pose: { windup: 'idle', release: 'idle', holdKey: 0.96 }, windup: { lean: -0.75, low: 0.20 }, strike: { lean: -1.52, low: 0.38, hold: 0.96 }, after: { hop: 16, time: 0.14 }, hideShotShadow: true },
  // Zen Headbutt: dimmed arena, leaning psychic head-charge -> horizontal dash -> white HS -> high mid-air bounce!
  'pb-324': { key: 'zenHeadbutt', pose: { windup: 'charge', release: 'melee', holdKey: 0.22 }, windup: { crouch: 0.18, lean: 0.24 }, dash: { low: 0.26, lean: 0.72 }, strike: { lift: 18, lean: 0.45, hold: 0.12 }, after: { hop: 74, time: 0.30 }, dim: 0.78, impactFrame: true, impactStyle: 'white', hideShotShadow: true }
});

// Dragon Energy keeps its existing ultimate, projectile and impact renderers.
const dragonEnergyBody = Object.freeze({
  pose: { windup: 'charge', release: 'ranged', holdKey: 0.56 },
  windup: { crouch: 0.32, back: 13, lean: 0.32, preloadSquash: 0.15 },
  strike: { lean: 0.38, low: 0.12, hold: 0.62, path: [
    {t:0, ox:0, oy:0}, {t:0.08, ox:15, oy:-7}, {t:0.17, ox:7, oy:-5},
    {t:0.46, ox:7, oy:-5}, {t:0.62, ox:0, oy:0}
  ] }
});
export const pbActorBody = id => id === 'pb-065' ? dragonEnergyBody : pbMoveBody(id);
export const pbMoveBody = moveId => PB_MOVE_BODY[moveId] ?? pbTemplateBodyCue(PB_DECLARATIVE_MOVES[moveId]) ?? null;
/** A move without an attack clip gives its fighter no heading: standing, it would cast with the back to the target. */
export const pbStandingAim = (action, vx = 0, vy = 0) => Number.isFinite(action?.angle) && Math.hypot(vx, vy) < 1 && pbActorBody(action.moveId)?.stationaryPose
  ? { x: Math.cos(action.angle), y: Math.sin(action.angle) } : null;

/**
 * Effect handlers per script key. `api` is the pixel layer's own toolbox:
 * {spawnP, addHero, addDecal, rand, puff(g, x, y, r, rgb, alpha), px}.
 * A follow function returns {x, y, footY} while its phase lasts and null when it ends.
 */
export function createPbMoveScripts(api) {
  const { spawnP, addHero, addDecal, rand } = api;
  const px = api.px ?? createPixelBrushKit(api), sharedInk = api.sharedInk ?? null;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const TAU = Math.PI * 2;
  const live = (life, draw, extra = {}) => addHero({ kind: 'PB_SCRIPT', life, draw, ...extra });
  const waterOrb = (g, x, y, r, alpha = 1) => {
    if (!g || alpha <= 0.02 || r < 3 || sharedInk?.orb(g.top, x, y, r + 1, 0x4fb4f6, alpha)) return;
    px.disc(g.top, x, y, r + 2.5, 0x0b3a84, alpha * 0.94);
    px.disc(g.top, x, y, r, 0x2488ee, alpha * 0.88);
    px.disc(g.top, x - r * 0.2, y - r * 0.22, r * 0.62, 0x76d6ff, alpha * 0.9);
    px.disc(g.top, x - r * 0.34, y - r * 0.36, r * 0.28, 0xffffff, alpha * 0.96);
  };
  // Organic flaring 3D circular anime water splash crown: wide joined splash skirt + curving tapered arched water plumes & foam beads!
  const waterCrown = (g, x, fy, w, h, columns = 8, alpha = 1) => {
    if (!g || alpha <= 0.02 || h < 8 || sharedInk?.crown(g.top, x, fy + 4, w, h, alpha)) return;
    const rx = w * 0.44, ry = w * 0.17;
    px.ring(g.under ?? g.top, x, fy + 2, rx * 1.15, 0x0b3a84, 0xc8f4ff, 0.9 * alpha, 5);
    // Low continuous splashing water collar joining the plumes around the base!
    const collarH = Math.min(28, h * 0.34);
    g.top.poly([x - rx * 1.06, fy + 4, x - rx * 1.18, fy - collarH, x + rx * 1.18, fy - collarH, x + rx * 1.06, fy + 4])
      .fill({ color: 0x0b3a84, alpha: 0.86 * alpha });
    g.top.poly([x - rx * 1.0, fy + 2, x - rx * 1.12, fy - collarH + 3, x + rx * 1.12, fy - collarH + 3, x + rx * 1.0, fy + 2])
      .fill({ color: 0x2688ee, alpha: 0.88 * alpha });
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < columns; i++) {
        const ang = (i / columns) * TAU + 0.28;
        const sinA = Math.sin(ang);
        if ((pass === 0 && sinA >= 0) || (pass === 1 && sinA < 0)) continue;
        const cosA = Math.cos(ang);
        const bx = x + cosA * rx * 0.88, by = fy + sinA * ry;
        const ch = h * (0.58 + 0.38 * Math.abs(Math.sin(i * 2.1 + 0.5)) + (pass === 0 ? 0.14 : 0));
        // Curve strongly outward like splashing liquid sheets (wide flared base -> curved arch -> rounded droplet lobe!).
        const midX = bx + cosA * w * 0.16, midY = by - ch * 0.62;
        const tx = bx + cosA * w * 0.34, ty = by - ch;
        const bw = Math.max(11, (w / columns) * 1.18);
        const mw = bw * 0.68, tw = bw * 0.38;
        g.top.poly([bx - bw - 2, by + 3, midX - mw - 2, midY, tx - tw - 2, ty + 2, tx + tw + 2, ty + 2, midX + mw + 2, midY, bx + bw + 2, by + 3])
          .fill({ color: 0x0b3a84, alpha: 0.94 * alpha });
        px.disc(g.top, tx, ty, tw + 4, 0x0b3a84, 0.94 * alpha);
        g.top.poly([bx - bw, by + 1, midX - mw, midY, tx - tw, ty + 1, tx + tw, ty + 1, midX + mw, midY, bx + bw, by + 1])
          .fill({ color: pass === 0 ? 0x2688ee : 0x3ea8ff, alpha: 0.96 * alpha });
        px.disc(g.top, tx, ty, tw + 2, 0x3ea8ff, 0.96 * alpha);
        // Bright curved water highlight ribbon + bubbly white splash crest!
        g.top.poly([bx - bw * 0.45, by - 1, midX - mw * 0.35, midY, tx - tw * 0.4, ty + 1, tx + tw * 0.25, ty + 1, midX + mw * 0.15, midY, bx + bw * 0.1, by - 1])
          .fill({ color: 0xb4eeff, alpha: 0.94 * alpha });
        px.disc(g.top, tx - tw * 0.15, ty - 1, tw * 0.95, 0xffffff, 0.94 * alpha);
        px.disc(g.top, tx + cosA * 12, ty - tw - 6, 4.5, 0x0b3a84, 0.88 * alpha);
        px.disc(g.top, tx + cosA * 12, ty - tw - 6, 3.0, 0xe8faff, 0.96 * alpha);
      }
    }
    // Frothy white collar foam puffs right along the splash base.
    for (let i = -2; i <= 2; i++) {
      px.puff(g.top, x + i * rx * 0.42, fy - 4, 11 + (2 - Math.abs(i)) * 3, 0xeefaff, 0.86 * alpha);
    }
  };
  // Organic irregular cel-shaded multi-lobe pixel puddle (never a flat single vector ellipse!).
  const waterPuddle = (g, x, fy, rx, ry, alpha = 1, seed = 1) => {
    if (!g || alpha <= 0.02 || rx < 6) return;
    const floor = g.under ?? g.top;
    if (sharedInk?.pool(floor, x, fy, rx * 1.25, 0x4aa8ee, alpha, seed)) return;
    const lobes = [
      [0, 0, 1.0, 1.0],
      [-0.58, -0.14, 0.64, 0.68],
      [0.62, 0.12, 0.58, 0.62],
      [-0.24, 0.44, 0.56, 0.54],
      [0.34, -0.36, 0.52, 0.5],
      [0.88, -0.18, 0.24, 0.28],
      [-0.86, 0.24, 0.22, 0.24]
    ];
    const snap = (v) => Math.round(v / 2) * 2;
    const drawBlob = (ox, oy, sx, sy, pad, color, a) => {
      const pts = [];
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * TAU;
        const wob = 0.88 + 0.16 * Math.sin(ang * 3 + seed + ox * 0.1);
        pts.push(snap(x + ox * rx + Math.cos(ang) * (rx * sx + pad) * wob), snap(fy + oy * ry + Math.sin(ang) * (ry * sy + pad * 0.45) * wob));
      }
      floor.poly(pts).fill({ color, alpha: a });
    };
    for (const [ox, oy, sx, sy] of lobes) drawBlob(ox, oy, sx, sy, 3.5, 0x0b3678, 0.9 * alpha);
    for (const [ox, oy, sx, sy] of lobes) drawBlob(ox, oy, sx, sy, 0.5, 0x1a68c8, 0.92 * alpha);
    drawBlob(-0.12, -0.06, 0.72, 0.64, 0, 0x3ea8ff, 0.86 * alpha);
    drawBlob(-0.28, -0.16, 0.36, 0.3, 0, 0x9ee8ff, 0.88 * alpha);
    // Crisp stepped white specular water glints.
    floor.rect(snap(x - rx * 0.38), snap(fy - ry * 0.28), 10, 3).fill({ color: 0xffffff, alpha: 0.88 * alpha });
    floor.rect(snap(x + rx * 0.16), snap(fy + ry * 0.12), 8, 3).fill({ color: 0xd8f8ff, alpha: 0.82 * alpha });
  };
  const waterDrops = (x, y, count = 16, speed = 160, life = 0.45) => {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI * 0.5 + (rand() - 0.5) * TAU;
      spawnP({ shape: 'px', x: x + (rand() - 0.5) * 32, y: y - 10 + (rand() - 0.5) * 24,
        vx: Math.cos(a) * (speed * (0.45 + rand() * 0.85)), vy: Math.sin(a) * speed * 0.65 - 40,
        vz: 110 + rand() * 120, gravity: 380, size: 4.5 + rand() * 3, size1: 2,
        stops: [[0, [255, 255, 255], 0.98], [0.45, [136, 226, 255], 0.92], [1, [34, 130, 230], 0]], add: false, life: life * (0.75 + rand() * 0.45) });
    }
  };
  const scorchDash = (x, y) => spawnP({ shape: 'px', x, y, size: 5, size1: 5, stops: SCORCH_STOPS, add: false, life: 0.9, drag: 1 });
  const ember = (x, y, vx, vy, size = 4, life = 0.32) => spawnP({ shape: 'px', x, y, vx, vy, size, size1: 1.5, pal: 'fire', add: true, life, drag: 0.9 });
  // A drawn ground ring: a flat ellipse outline under a body (the reference draws these as plain ellipses).
  const groundRing = (g, x, y, r, color, alpha, width = 3) => {
    if (!g || alpha <= 0.02 || r < 2 || sharedInk?.ring(g, x, y, r, color, alpha)) return;
    g.ellipse(x, y, r, r * 0.42).stroke({ color, width, alpha });
  };
  // A jagged flame spike standing on the ground at (x, baseY).
  const flameSpike = (g, x, baseY, height, half, color, alpha, lean = 0) => {
    if (!g || alpha <= 0.02 || height < 3 || sharedInk?.flame(g, x, baseY, height, color, alpha, lean)) return;
    g.poly([x - half, baseY, x - half * 0.55 + lean * 0.3, baseY - height * 0.45, x - half * 0.9 + lean * 0.6, baseY - height * 0.62,
      x + lean, baseY - height, x + half * 0.7 + lean * 0.6, baseY - height * 0.58, x + half * 0.4 + lean * 0.3, baseY - height * 0.4, x + half, baseY])
      .fill({ color, alpha });
  };

  // A four-point star, the "dizzy" stars over a struck head, pebbles left on the ground.
  const star4 = (g, x, y, r, color, alpha) => { if (g && alpha > 0.02 && !sharedInk?.star(g, x, y, r, color, alpha)) g.poly([x, y - r, x + r * 0.28, y - r * 0.28, x + r, y, x + r * 0.28, y + r * 0.28, x, y + r, x - r * 0.28, y + r * 0.28, x - r, y, x - r * 0.28, y - r * 0.28]).fill({ color, alpha }); };
  // A solid flat ring band on the ground (one filled shape, no tiles).
  const bandRing = (g, x, y, r, thick, color, alpha, ry = 0.42) => {
    if (!g || alpha <= 0.02 || r < 4 || (ry > 0.3 && ry < 0.56 && sharedInk?.ring(g, x, y, r, color, alpha))) return;
    const pts = [], n = 36, ri = Math.max(1, r - thick);
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r * ry); }
    for (let i = n; i >= 0; i--) { const a = (i / n) * TAU; pts.push(x + Math.cos(a) * ri, y + Math.sin(a) * ri * ry); }
    g.poly(pts).fill({ color, alpha });
  };
  // The whole scene darkening round a charge (alpha up to `a`).
  const screenDim = (g, x, y, a) => { if (g && a > 0.02) g.top.rect(Math.round(x - 900), Math.round(y - 700), 1800, 1400).fill({ color: 0x0a0c18, alpha: a }); };
  // The whole screen lighting up for a moment: the 閃光強度 setting scales every such flash and reduced motion leaves
  // it out (`flashPeak`, read once when the match is set up).
  const flashPeak = api.flashPeak ?? 1;
  const screenFlash = (g, x, y, a) => { if (g && a * flashPeak > 0.01) g.top.rect(Math.round(x - 900), Math.round(y - 700), 1800, 1400).fill({ color: 0xffffff, alpha: a * flashPeak }); };
  // A big chevron (^) pointing up or down, outlined.
  const chevron = (g, x, y, w, up, color, alpha) => {
    if (!g || alpha <= 0.02) return;
    const d = up ? -1 : 1, t = w * 0.32;
    g.poly([x - w, y - d * w * 0.1, x, y + d * w * 0.7, x + w, y - d * w * 0.1, x + w, y - d * w * 0.1 + d * -t, x, y + d * (w * 0.7 - t * 1.4), x - w, y - d * w * 0.1 + d * -t]).fill({ color: 0x3a1e08, alpha });
    g.poly([x - w + 2, y - d * w * 0.1, x, y + d * (w * 0.7 - 2), x + w - 2, y - d * w * 0.1, x + w - 2, y - d * w * 0.1 + d * -(t - 3), x, y + d * (w * 0.7 - t * 1.4 + 1), x - w + 2, y - d * w * 0.1 + d * -(t - 3)]).fill({ color, alpha });
  };
  // Up / down stat arrows over a head: a rise in orange, a fall in blue.
  const statArrowDraw = (g, x, y, up, color, alpha) => {
    if (!g || alpha <= 0.02) return;
    const d = up ? -1 : 1;
    g.top.poly([x - 9, y, x, y + d * 11, x + 9, y, x + 4, y, x + 4, y - d * 10, x - 4, y - d * 10, x - 4, y]).fill({ color: 0x3a2010, alpha });
    g.top.poly([x - 7, y, x, y + d * 9, x + 7, y, x + 3, y, x + 3, y - d * 8, x - 3, y - d * 8, x - 3, y]).fill({ color, alpha });
  };
  const dizzy = (x, y, seconds = 0.45) => live(seconds, (h, t, dt, g) => {
    for (let i = 0; i < 3; i++) { const a = h.age * 9 + i * 2.094; star4(g.add, x + Math.cos(a) * 15, y - 48 + Math.sin(a) * 5, 4.5, 0xffffff, 0.95 * (1 - t * 0.4)); }
  });
  const pebbles = (x, y, count, spread, rgb = [112, 90, 70], life = 3.2, big = 5) => {
    const stops = [[0, rgb, 0.95], [0.8, rgb, 0.85], [1, rgb, 0]];
    for (let i = 0; i < count; i++) { const sz = 3 + rand() * big; spawnP({ shape: 'px', x: x + (rand() - 0.5) * spread, y: y + (rand() - 0.5) * spread * 0.4, size: sz, size1: sz, stops, add: false, life: life * (0.7 + rand() * 0.5), drag: 1 }); }
  };
  const whiteBloom = (x, y, from, to, life = 0.18) => spawnP({ shape: 'glow', x, y, size: from * 0.8, size1: to * 0.8, stops: [[0, [255, 255, 255], 0.95], [0.6, [255, 255, 255], 0.7], [1, [255, 255, 255], 0]], add: false, life });
  const martialContact = (x, y, scale) => live(0.14, (h, t, dt, g) => {
    if (!g.part?.("martial", "hit-petals", t, x, y, { scale, alpha: 1 - t })) {
      spiky(g.add, x, y, 30 * scale * (1 - t), 8, 0xfff2bc, 1 - t, h.seed);
    }
  });
  const sparks = (x, y, angle, count, pal, speed = 260, spread = 2.2) => {
    for (let i = 0; i < count; i++) { const a = angle + (rand() - 0.5) * spread; spawnP({ shape: 'streak', x, y, vx: Math.cos(a) * (speed * (0.6 + rand() * 0.7)), vy: Math.sin(a) * speed * 0.6 - 30, size: 5, size1: 1, rot: a, pal, add: true, life: 0.2 + rand() * 0.1 }); }
  };

  // A streak trail in one flat colour behind a moving body (the reference blurs a dash in the move's own colour).
  const trail = (follow, angle, rgb, { life = 0.6, every = 0.014, spread = 30, size = 9 } = {}) => {
    const c = Math.cos(angle), s = Math.sin(angle), stops = [[0, rgb, 0.95], [1, rgb, 0]];
    live(life, (h, t, dt) => {
      const at = follow?.(); if (!at) { h.age = h.life; return; }
      h.acc = (h.acc ?? 0) + dt;
      while (h.acc >= every) { h.acc -= every; const off = (rand() - 0.5) * spread; spawnP({ shape: 'streak', x: at.x - s * off - c * 8, y: at.y + c * off * 0.6 + (rand() - 0.5) * 12, vx: -c * 110, vy: -s * 110, size, size1: 1, stretch: 2.8, rot: angle + Math.PI, stops, add: true, life: 0.14 + rand() * 0.08 }); }
    });
  };
  // A comet tail: a tapering wedge of flame drawn behind a body along the way it is really moving.
  const comet = (follow, outer, inner, { life = 0.6, long = 150, wide = 26 } = {}) => live(life, (h, t, dt, g) => {
    const at = follow?.(); if (!at) { h.age = h.life; return; }
    if (h.px !== undefined) { const dx = at.x - h.px, dy = at.y - h.py, d = Math.hypot(dx, dy); if (d > 0.5) { h.ux = dx / d; h.uy = dy / d; } }
    h.px = at.x; h.py = at.y;
    if (h.ux === undefined) return;
    const nx = -h.uy, ny = h.ux, flick = 0.9 + 0.1 * Math.sin(h.age * 50), tx = at.x - h.ux * long * flick, ty = at.y - h.uy * long * flick;
    g.top.poly([at.x + nx * wide, at.y + ny * wide, at.x + h.ux * wide * 0.8, at.y + h.uy * wide * 0.8, at.x - nx * wide, at.y - ny * wide, tx, ty]).fill({ color: outer, alpha: 0.88 });
    g.add.poly([at.x + nx * wide * 0.5, at.y + ny * wide * 0.5, at.x - nx * wide * 0.5, at.y - ny * wide * 0.5, at.x - h.ux * long * 0.6, at.y - h.uy * long * 0.6]).fill({ color: inner, alpha: 0.85 });
  });
  // Puffs of dust or dirt kicked off the ground.
  const dust = (x, y, count, rgb = [176, 150, 118], speed = 70) => {
    const stops = [[0, rgb, 0.85], [0.6, rgb, 0.6], [1, rgb, 0]];
    for (let i = 0; i < count; i++) { const a = rand() * TAU; spawnP({ shape: 'pxpuff', x: x + Math.cos(a) * 8, y: y + Math.sin(a) * 4, vx: Math.cos(a) * speed * (0.5 + rand()), vy: Math.sin(a) * speed * 0.4 - 22, size: 6 + rand() * 4, size1: 11 + rand() * 5, stops, add: false, drag: 0.9, life: 0.32 + rand() * 0.2 }); }
  };
  // A crescent slash: a curved blade of one colour, `tall` px high, bulging toward +dir.
  const crescent = (g, x, y, tall, dir, color, alpha, thick = 15) => {
    if (!g || alpha <= 0.02 || sharedInk?.crescent(g, x, y, tall, dir, color, alpha)) return;
    const pts = [], inner = [];
    for (let i = 0; i <= 9; i++) { const a = (i / 9 - 0.5) * 2.4, r = tall * 0.5; pts.push(x + dir * Math.cos(a) * r * 0.78, y + Math.sin(a) * r); inner.unshift(x + dir * (Math.cos(a) * r * 0.78 - thick * Math.cos(a * 1.3)), y + Math.sin(a) * r); }
    g.poly([...pts, ...inner]).fill({ color, alpha });
  };
  // A jagged many-pointed burst.
  const spiky = (g, x, y, r, points, color, alpha, seed = 0) => {
    if (!g || alpha <= 0.02 || sharedInk?.burst(g, x, y, r, color, alpha, seed)) return;
    const pts = [];
    for (let i = 0; i < points * 2; i++) { const a = (i / (points * 2)) * TAU + seed, rr = i % 2 ? r * (0.42 + 0.12 * Math.sin(seed * 3 + i)) : r * (0.85 + 0.2 * Math.sin(seed * 5 + i * 1.7)); pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.92); }
    g.poly(pts).fill({ color, alpha });
  };

  return Object.freeze({
    'pb-249': {
      cast({x,y,windup=0.36}) {
        live(windup,(h,t,dt,g)=>{
          if (!g.part?.('glacier','hail-core',t,x,y-10,{scale:0.16+0.53*t,alpha:0.9})) {
            g.top.circle(x,y-10,3+8*t).fill(0xaaf2f0);
          }
        });
      },
      projectile({follow,life=1.2,angle=0}) {
        live(life,(h,t,dt,g)=>{
          const at=follow?.();
          if (!at) {h.age=h.life;return;}
          const phase=(h.age*2.4)%1;
          if (g.part?.('glacier','hail-core',phase,at.x,at.y,{scale:0.76,rotation:angle})) {
            g.part('glacier','snow-star',phase,at.x-Math.cos(angle)*17,at.y-Math.sin(angle)*17,{scale:0.39});
          } else g.top.circle(at.x,at.y,10).fill(0x79cbea);
        });
      },
      hit({x,y,follow}) {
        const feet=follow?.();
        live(0.39,(h,t,dt,g)=>{
          if (feet && h.age<0.26) {
            const phase=h.age/0.26,alpha=Math.min(1,(1-phase)*4);
            for (const side of [-1,1]) {
              g.part?.('glacier','snow-star',phase,feet.x+side*(15+3*phase),feet.y-3-side*2,
                {scale:side>0?0.44:0.55,alpha});
            }
          }
          if (!g.part?.('glacier','ice-shards',t,x,y,{scale:0.62,alpha:0.85})) {
            g.top.circle(x,y,7+t*9).stroke({color:0xaaf2f0,width:2,alpha:1-t});
          }
        });
      }
    },
    ...createPbElectricContactScripts(live),
    ...createForgeFire(live),
    'pb-100': {
      cast({ follow, angle = 0, windup }) {
        live(windup, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const x = at.x + Math.cos(angle) * 17, y = at.y - 3 + Math.sin(angle) * 10;
          if (!stamp(g,'ember',t,x,y,{scale:.32+.50*t})) {
            for (let i = 0; i < 4; i++) {
              const a = angle + i * Math.PI / 2, radius = 3 + 12 * (1 - t);
              const cx = Math.round(x + Math.cos(a) * radius), cy = Math.round(y + Math.sin(a) * radius);
              g.top.rect(cx, cy, 3, 3).fill(i % 2 ? 0xffbb48 : 0xff8138);
            }
          }
        });
      },
      beam({ followStart, followEnd, durationSec }) {
        const tail = .085;
        let lastStart = null, lastEnd = null;
        live(durationSec + tail, (h, t, dt, g) => {
          if (h.age <= durationSec) {
            const end = followEnd();
            const start = end && followStart(end);
            if (start) {
              lastStart = {x:start.x, y:start.y};
              lastEnd = {x:end.x, y:end.y};
            }
          }
          if (!lastStart) return;
          const spent = Math.max(0, Math.min(1, (h.age - durationSec) / tail));
          const origin = {x:lastStart.x + (lastEnd.x-lastStart.x)*spent, y:lastStart.y + (lastEnd.y-lastStart.y)*spent};
          drawFireJet(g.top, origin, lastEnd, h.age, g.part);
        });
        return true;
      },
      hit({ x, y, angle = 0 }) {
        live(.30, (h, t, dt, g) => {
          if (stamp(g,'flare-burst',t,x,y,{scale:.72,alpha:1-t})) return;
          if (t < .3) px.burst(g.top, x, y, 16 * (1 - t), 6, 0xffa13a, 0xffefbb, .9, angle);
          for (let i = 0; i < 7; i++) {
            const a = angle + (i - 3) * .64, dist = (8 + i % 3 * 6) * (1 - (1 - t) ** 2);
            const cx = Math.round(x + Math.cos(a) * dist), cy = Math.round(y + Math.sin(a) * dist - 10 * t * t);
            g.top.rect(cx, cy, 3, 2).fill({ color: i % 2 ? 0xffc14c : 0xe06c39, alpha: 1 - t });
          }
        });
      }
    },
    shadowSneakInk: {
      cast({x,y,follow,windup}) {
        const origin=follow?.() ?? {x,y};
        live(windup+.17,(h,t,dt,g)=>{
          if(!ink(g,'vanish-smoke',t,origin.x,origin.y,0xb49bcc,1.35,0,1-t))
            px.puff(g.top,origin.x,origin.y,18,0x82738e,1-t);
        });
      },
      release({follow,angle=0}) {
        live(.32,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          ink(g,'wingtip-wake',t,at.x,at.y,0xb397cd,.95,angle,1-t);
        });
      },
      hit({x,y,angle=0}){
        live(.25,(h,t,dt,g)=>{
          if(!ink(g,'back-cut',t,x,y,0xd6a4f3,1.42,angle+.32,1-t))
            px.slash(g.top,x,y,37,angle,1.3,9,0x9372af,0xf5e0ff,1-t);
          if(t<.5)ink(g,'hit-spark',t*2,x,y,0xefcdff,.9,angle,1-t*2);
        });
      }
    },
    suckerPunch: {
      cast({ x,y }) {
        live(0.29,(h,t,dt,g)=>{
          for(let i=0;i<5;i++){
            const a=i*2.4;
            g.top.ellipse(x+Math.cos(a)*(9+8*t),y+Math.sin(a)*7-5*t,5+6*t,5+5*t)
              .fill({color:i%2?0x593c66:0x39263f,alpha:(1-t)*0.8});
          }
        });
      },
      hit({x,y,angle,follow}){
        const dx=Math.cos(angle),dy=Math.sin(angle);
        live(0.69,(h,t,dt,g)=>{
          const at=follow?.(),cx=(at?.x??x)-dx*13,cy=(at?.y??y)-dy*10-5;
          if(h.age<0.18)for(let i=0;i<4;i++){
            const a=angle+Math.PI+(i-1.5)*0.56, len=62+i*9, fade=1-h.age/0.18;
            drawTaperedPixelRibbon({g,sharedInk,pts:[[cx+Math.cos(a)*len,cy+Math.sin(a)*len],[cx+Math.cos(a)*(len*0.5),cy+Math.sin(a)*(len*0.5)],[cx,cy]],mainColor:0x6b2f82,coreColor:0xdcb8f2,deepColor:0x220c30,headWidth:9*fade,alpha:fade,dark:true,sparkle:false,clock:h.age});
          }
          if(h.age<0.13)px.puff(g.top,cx+dx*6,cy+11,12,0xf0dabb,1-h.age/0.13);
          if(h.age<0.37){
            for (let j=0;j<5;j++) {
              const a=j*2.4,spread=10+8*h.age;
              g.top.ellipse(cx+Math.cos(a)*spread,cy+Math.sin(a)*spread,6,5)
                .fill({color:0x412547,alpha:0.86});
            }
            g.top.circle(cx,cy,17).stroke({color:0x37203e,width:6});
            g.top.circle(cx,cy,13).stroke({color:0xb47cdf,width:4});
            g.top.moveTo(cx-6,cy).lineTo(cx-2,cy-5).lineTo(cx+4,cy-3).lineTo(cx+3,cy+2)
              .stroke({color:0xfaf0fa,width:3});
            if(h.age>0.17)px.burst(g.top,cx,cy,24,12,0xa06ac4,0xf7dcff,0.95,angle);
          }else for(let i=0;i<5;i++){
            const a=i*2.4, k=(h.age-0.37)/0.32;
            g.top.ellipse(cx-dx*18+Math.cos(a)*(9+10*k),cy+12+Math.sin(a)*7-8*k,7+k*4,5+k*4)
              .fill({color:0x563c62,alpha:0.72*(1-k)});
          }
        });
      }
    },
    taunt: {
      cast({follow,foe,angle,windup}){
        const dir=Math.cos(angle)>=0?1:-1;
        live(windup+0.32,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          const x=(at.waistX??at.x)+dir*25,y=(at.waistY??at.y)-4;
          if(h.age<windup-0.18){
            const wiggle=4*Math.sin(h.age*22);
            g.top.poly([x-6*dir,y+8,x+4*dir,y+8,x+8*dir,y+2,x+(8+wiggle)*dir,y-13,x+(3+wiggle)*dir,y-17,x+dir,y-12,x+dir,y-4,x-6*dir,y-3])
              .fill({color:0xcf283d}).stroke({color:0x6c2032,width:2});
          }else{
            for(let i=0;i<7;i++){
              const a=(i-3)*0.37,reach=33-3*Math.abs(i-3);
              g.top.poly([x,y-3+i*.8,x+dir*(12+Math.cos(a)*reach),y+Math.sin(a)*40,x+dir*9,y+4+i*.8])
                .fill({color:i%2?0xcb243b:0xf2474c}).stroke({color:0x792437,width:1.5});
            }
            const dest=foe?.(), flight=(h.age-(windup-0.13))/0.13;
            if(dest && flight>=0 && flight<1.15)for(let i=0;i<3;i++){
              const u=flight-i*0.18;if(u<0||u>1)continue;
              const sx=x+(dest.x-x)*u,sy=y+(dest.y-y)*u;
              const a=Math.atan2(dest.y-y,dest.x-x),dx=Math.cos(a),dy=Math.sin(a);
              g.top.poly([sx+dx*12,sy+dy*12,sx-dx*8-dy*6,sy-dy*8+dx*6,sx-dx*8+dy*6,sy-dy*8-dx*6]).fill({color:0xf24b51}).stroke({color:0x842235,width:2});
            }
          }
        });
      }
    },
    throatChop: {
      cast({follow,angle,windup}){
        const dir=Math.cos(angle)>=0?1:-1;
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          const x=at.waistX??at.x,y=at.waistY??at.y;
          g.top.poly([x-dir*10,y+17,x+dir*8,y-24,x+dir*16,y-31,x+dir*11,y-7,x-dir*4,y+18])
            .fill({color:0x523960}).stroke({color:0x241a33,width:3});
          g.top.moveTo(x-dir*6,y+12).lineTo(x+dir*12,y-22).stroke({color:0xafa2db,width:2});
        });
      },
      release({follow}){
        const from=follow?.();if(!from)return;
        live(0.34,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          g.under.moveTo(from.x,from.footY).lineTo(at.x,at.footY).stroke({color:0xbba2bf,width:11,alpha:0.28*(1-t)});
        });
      },
      hit({x,y,groundY,angle,caster,follow}){
        const dir=Math.cos(angle)>=0?1:-1;
        live(0.68,(h,t,dt,g)=>{
          const target=follow?.(),sx=caster?.(),tx=target?.x??x,ty=(target?.footY??groundY)-13;
          const ax=sx?.x??tx-dir*48,ay=(sx?.y??y)-19,k=Math.min(1,(1-t)*5);
          const endX=ax+(tx-ax+dir*18)*k,endY=ay+(ty-ay)*k;
          g.top.poly([ax-dir*4,ay-7,ax+dir*13,ay+2,endX,endY-3,endX+dir*5,endY-10,endX+dir*1,endY+4,ax+dir*15,ay+15,ax-dir*6,ay+4])
            .fill({color:0x4c365f}).stroke({color:0x251c31,width:4});
          g.top.moveTo(ax,ay-4).lineTo(ax+dir*16,ay+5).lineTo(endX,endY-1).stroke({color:0xb0a2cf,width:3});
          if(h.age<0.10)px.burst(g.top,tx,ty,22,6,0xc1a8c6,0xfff9f1,1-h.age/0.10,angle);
        });
        addDecal({ x:x-dir*9,y:groundY,kind:'crack',radius:15,pal:'moon',life:4 });
      }
    },
    kowtowCleave: {
      cast({follow,angle,windup}) {
        live(windup,(h,t,dt,g)=>{
          const at=follow?.(); if(!at) return;
          const x=at.waistX ?? at.x,y=at.waistY ?? at.y, r=46-27*t;
          for(let i=0;i<7;i++) {
            const a=i*TAU/7, dx=Math.cos(a),dy=Math.sin(a);
            g.top.moveTo(x+dx*r,y+dy*r*0.65).lineTo(x+dx*(r+9),y+dy*(r+9)*0.65)
              .stroke({color:0x8b3845,width:3,alpha:0.85*t});
          }
          px.burst(g.top,x+Math.cos(angle)*21,y+5,8,4,0xc98a36,0xfff2b4,t,0);
        });
      },
      release({follow,angle}) {
        const first=follow?.(); if(!first)return;
        const dx=Math.cos(angle),dy=Math.sin(angle), x=first.x,y=first.footY;
        let endX=x,endY=y;
        live(1.30,(h,t,dt,g)=>{
          const at=follow?.();
          if(at && h.age<0.28) {
            endX=at.x;endY=at.footY;
            const sy=at.waistY ?? at.y;
            px.slash(g.top,at.x+dx*16,sy,43,angle,1.63,14,0x9c5a20,0xffe593,1);
            drawTaperedPixelRibbon({g,sharedInk,pts:[[at.x-dx*68,sy-dy*68],[at.x-dx*34,sy-dy*34],[at.x,sy]],mainColor:0xd98a2b,coreColor:0xfff2be,deepColor:0x5e1828,headWidth:12,alpha:0.88,sparkle:false,clock:h.age});
          }
          const trailAlpha = Math.max(0, 1 - h.age / 0.69);
          if (trailAlpha && Math.hypot(endX-x,endY-y)>18) {
            const ox=-dy*13, oy=dx*13;
            for(let j=0;j<3;j++){
              const z=j*5;
              g.under.poly([x+ox,y+oy-z,endX+ox,endY+oy-z-7,endX-ox,endY-oy-z-6,x-ox,y-oy-z])
                .fill({color:[0x57192c,0x862239,0xaa3747][j],alpha:trailAlpha*0.57});
            }
          }
          for(let i=0;i<8;i++){
            const u=i/8, tx=x+(endX-x)*u,ty=y+(endY-y)*u;
            g.under.moveTo(tx,ty+2).lineTo(tx+(endX-x)/11,ty+(endY-y)/11+2).stroke({color:0x593d40,width:2,alpha:1-t});
          }
        });
      },
      hit({ x, y, groundY = y, angle = 0, follow }) {
        const first = follow?.();
        const floorX = first?.x ?? x, floorY = first?.footY ?? groundY;
        live(1.22, (h, t, dt, g) => {
          const at = follow?.();
          const cx = at?.x ?? x, cy = at?.y ?? y;
          if (h.age < 0.18) px.burst(g.top, cx, cy, 37, 7, 0xb23d44, 0xffe5b1, 1-h.age/0.18, angle);
          // Twin cuts stay on the struck body while the attacker travels through.
          const cutAlpha = Math.min(1, Math.max(0, (0.93-h.age)/0.24));
          if (cutAlpha > 0) for (const slope of [-0.81, 0.81]) {
            const dx = Math.cos(angle+slope), dy = Math.sin(angle+slope);
            const tipX = cx+dx*43, tipY = cy+dy*43, tailX = cx-dx*34, tailY = cy-dy*34;
            g.top.poly([tailX,tailY,cx-dy*6,cy+dx*6,tipX,tipY,cx+dy*6,cy-dx*6])
              .fill({color:0x401a24,alpha:cutAlpha}).stroke({color:0x72232f,width:2,alpha:cutAlpha});
            g.top.poly([tailX,tailY,cx-dy*3,cy+dx*3,tipX,tipY,cx+dy*2,cy-dx*2])
              .fill({color:0xffcf8f,alpha:cutAlpha});
          }
          if (h.age < 0.30) return;
          const k = Math.min(1,(h.age-0.30)/0.66);
          const radius = 20+76*(1-(1-k)*(1-k)), alpha = Math.min(1,(1-t)*5);
          const rim = [];
          for (let i=0;i<24;i++) {
            const a=i*TAU/24, r=radius*(1+0.045*Math.sin(i*2.7));
            rim.push(floorX+Math.cos(a)*r, floorY+Math.sin(a)*r*0.35);
          }
          g.under.poly(rim).stroke({color:0x5f1726,width:9,alpha});
          g.under.poly(rim).stroke({color:0xc75356,width:4,alpha});
        });
      }
    },
    nastyPlot: {
      cast({follow,windup}){
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();if(!at || t<0.15)return;
          const x=at.waistX ?? at.x,y=(at.waistY ?? at.y)-22;
          const count=t<0.48?2:6;
          for(let i=0;i<count;i++){
            const a=(i-(count-1)/2)*0.34, len=24+t*33+4*Math.sin(h.age*18+i);
            const bx=x+(i-(count-1)/2)*3;
            g.top.poly([bx-4,y,bx+Math.sin(a)*len,y-Math.cos(a)*len,bx+5,y-3])
              .fill({color:i%2?0x65287e:0x9350aa}).stroke({color:0x482452,width:2});
          }
        });
      },
      release({x,y,follow}){
        const a=follow?.();const ground=a?.footY ?? y+26,cx=a?.x ?? x;
        addDecal({ x:cx, y:ground, kind:'crack', radius:52, pal:'moon', life:7 });
        live(3.12,(h,t,dt,g)=>{
          const rise=Math.min(1,h.age/0.10),alpha=Math.min(1,(1-t)*9);
          for(let i=0;i<8;i++){
            const angle=i*TAU/8,side=Math.sin(angle),bx=cx+Math.cos(angle)*67,by=ground+side*26;
            const height=(58-18*side+6*Math.cos(i*2))*rise,tip=bx+Math.cos(angle)*10;
            const layer=side<0?g.under:g.top;
            layer.poly([bx-11,by,tip,by-height,bx+12,by,bx+1,by+4]).fill({color:0x512364,alpha});
            layer.poly([bx+2,by+2,tip,by-height,bx+10,by-1]).fill({color:0x9265a7,alpha});
          }
          if(h.age<0.38)for(let i=0;i<12;i++){
            const a=i*2.4,p=h.age/0.38;
            g.top.rect(cx+Math.cos(a)*(22+60*p),ground+Math.sin(a)*19-42*Math.sin(Math.PI*p),4,4)
              .fill({color:0x9764aa,alpha:1-p});
          }
        });
      }
    },
    nightDaze: {
      release({follow}){
        const at=follow?.();if(!at)return;
        const wave=at.groundWave;
        if(!wave)return;
        const x=wave.x,y=wave.y;
        live(wave.duration,(h,t,dt,g)=>{
          const r=wave.radius, fade=Math.min(1,(1-t)*6);
          // The moving rim shares the rule's radial speed. A hit is resolved when the band reaches a body.
          g.under.circle(x,y,r).fill({color:0x361d3e,alpha:0.16*fade}).stroke({color:0x5c1b30,width:23,alpha:0.88*fade});
          g.under.circle(x,y,r+10).stroke({color:0xb14054,width:4,alpha:fade});
          g.under.circle(x,y,Math.max(5,r-13)).stroke({color:0x2b1926,width:3,alpha:fade});
          for(let i=0;i<72;i++){
            const a=i*TAU/72,bx=x+Math.cos(a)*r,by=y+Math.sin(a)*r;
            g.under.poly([bx-3,by,bx+1,by-10,bx+4,by]).fill({color:0x291423,alpha:fade});
          }
          px.crater(g.under,x,y+2,34,0x382533,0x80616d,fade,1);
        });
      },
      hit({x,y,groundY=y}){
        live(0.77,(h,t,dt,g)=>{
          if(h.age<0.19)px.burst(g.top,x,y,34,9,0xa12437,0xffeddb,1-h.age/0.19,0.5);
          if(h.age>0.18){
            const k=(h.age-0.18)/0.59,ht=110*Math.min(1,k*5,(1-k)*4);
            g.top.poly([x-15,groundY,x+3,groundY-ht,x+15,groundY+1]).fill({color:0x5a172e,alpha:0.92});
            g.top.poly([x+2,groundY,x+3,groundY-ht,x+13,groundY]).fill({color:0xbf4b60,alpha:0.88});
            px.crater(g.under,x,groundY,29,0x4a2739,0x85656f,1-k,2);
          }
        });
      }
    },
    payback: {
      cast({follow,windup,foe}) {
        const origin=follow?.();
        if (origin && foe) live(windup+0.24,(h,t,dt,g)=>{
          const enemy=foe();
          if (!enemy || !['pb-019','pb-044'].includes(enemy.moveId)) return;
          const gap=Math.hypot(origin.x-enemy.x,origin.footY-enemy.footY) || 1;
          const dx=(origin.x-enemy.x)/gap, dy=(origin.footY-enemy.footY)/gap;
          const reach=Math.min(142,gap)*Math.min(1,h.age/0.22);
          for(let i=0;i<7;i++){
            const step=reach*(i+1)/8, bx=enemy.x+dx*step, by=enemy.footY+dy*step;
            const height=19+23*Math.sin((i+1)*Math.PI/8);
            g.top.poly([bx-8,by-2,bx+dx*8,by-height,bx+8,by]).fill({color:0x4b245e,alpha:0.88});
          }
        });
        live(windup,(h,t,dt,g)=>{
          const at=follow?.();if(!at)return;
          const x=at.waistX ?? at.x,y=at.waistY ?? at.y;
          for(let i=0;i<11;i++){
            const a=TAU*i/11,dx=Math.cos(a),dy=Math.sin(a);
            g.top.poly([x+dx*21-dy*4,y+dy*24+dx*4,x+dx*(30+t*9),y+dy*(32+t*8),x+dx*21+dy*4,y+dy*24-dx*4])
              .fill({color:0x622873,alpha:0.80*t});
          }
        });
      },
      hit({x,y,groundY=y}){
        live(0.88,(h,t,dt,g)=>{
          if(h.age<0.33){
            px.burst(g.top,x,y,46,9,0xc496d7,0xfff7dd,1-h.age/0.33,0.6);
            g.top.ellipse(x,y-23,21,7).stroke({color:0x692a7d,width:5,alpha:1-h.age/0.33});
          }
          if(h.age>0.18){
            const p=(h.age-0.18)/0.70, rise=Math.min(1,p*7),alpha=Math.min(1,(1-p)*5);
            g.under.ellipse(x,groundY,42,13).stroke({color:0x76348b,width:3,alpha});
            for(let i=0;i<6;i++){
              const a=i*TAU/6,bx=x+Math.cos(a)*37,by=groundY+Math.sin(a)*13;
              const height=(52+20*(1-Math.sin(a)))*rise;
              const layer=Math.sin(a)<0?g.under:g.top;
              layer.poly([bx-7,by,bx+5,by-height,bx+9,by]).fill({color:0x4f205f,alpha});
              layer.poly([bx,by,bx+5,by-height,bx+8,by]).fill({color:0x9261a5,alpha});
            }
          }
        });
      }
    },
    darkPulse: {
      cast({ follow, angle = 0, windup = 0.24 }) {
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? at.y + 24) + 2;
          const easeIn = t * t;
          // Dark-element anticipation: opaque deep-umbra ground vortex + contracting violet rings on normal blend (never washed white!).
          groundRing(g.under ?? g.top, at.x, fy, 46 * (1.2 - 0.55 * easeIn), 0x42186a, 0.85 * Math.min(1, t * 3), 5);
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * TAU - t * 4.2;
            const rad = 36 * (1 - easeIn * 0.8);
            px.disc(g.top, at.x + Math.cos(a) * rad, at.y - 6 + Math.sin(a) * rad * 0.65, 5 + 3 * t, i % 2 ? 0x26103e : 0x8e4ce0, 0.9);
          }
          px.disc(g.top, at.x + Math.cos(angle) * 16, at.y - 6 + Math.sin(angle) * 10, 8 + 8 * easeIn, 0x2a1044, 0.9);
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.(); if (!at0) return;
        const mx = at0.x + Math.cos(angle) * 20, my = at0.y - 6 + Math.sin(angle) * 14;
        live(0.24, (h, t, dt, g) => {
          const fade = 1 - t;
          px.burst(g.top, mx, my, 24 + 26 * t, 8, 0x5c2496, 0xddb6ff, 0.92 * fade, h.seed);
          groundRing(g.under ?? g.top, at0.x, (at0.footY ?? at0.y + 24) + 2, 22 + 44 * t, 0x6a2ca4, 0.78 * fade, 5);
        });
      },
      projectile({ follow, life = 1.2 }) {
        live(life, (h,t,dt,g) => {
          const at = follow?.();
          if (!at) { h.age = h.life; return; }
          h.pts = (h.pts ?? []).concat([[at.x, at.y]]).slice(-7);
          drawTaperedPixelRibbon({ g, sharedInk, pts: h.pts, mainColor: 0x7c3cc4, coreColor: 0xe6c8ff, deepColor: 0x21102f, headWidth: 18, alpha: 0.88, dark: true, sparkle: true, clock: h.age });
          const size = 16 + 71 * Math.min(1,h.age/0.52);
          const points = [];
          for (let i=0; i<28; i++) {
            const a = TAU*i/28, edge = i%2 ? 1 : 1.10;
            points.push(at.x+size*0.31*Math.cos(a)*edge,at.y+size*Math.sin(a)*edge);
          }
          g.top.poly(points).stroke({color:0x21102f,width:12});
          g.top.poly(points).stroke({color:0xa868cc,width:5});
          g.top.poly(points).stroke({color:0xd69bff,width:3,alpha:0.42});
        });
      },
      hit({ x,y,groundY=y,final,angle=0,follow }) {
        live(final ? 0.43 : 0.24, (h,t,dt,g) => {
          const target=follow?.(), tx=(target?.x ?? x)-Math.cos(angle)*12, ty=target?.y ?? y;
          // Carry the last arriving rim into the first impact frame before it collapses into the star.
          if(t<0.45) g.top.ellipse(tx,ty,18*(1-t),59*(1-1.9*t)).stroke({color:0x613183,width:6,alpha:1-2*t});
          px.burst(g.top,tx,ty,final ? 38 : 29,8,0x6a3082,0xffedff,Math.min(1,(1-t)*2),0.5);
          g.top.ellipse(tx,groundY,17+39*t,6+13*t).stroke({color:0x6e348f,width:4,alpha:1-t});
        });
      }
    },
    fieryWrath: {
      release({ foe }) {
        const at = foe?.();
        if (at?.footY == null) return;
        const x=at.x, y=at.footY;
        live(1.55,(h,t,dt,g) => {
          const fade=Math.min(1,(1-t)*4);
          for (let i=0;i<7;i++) {
            const a=TAU*i/7, dx=Math.cos(a), dy=Math.sin(a)*0.43;
            const reach=Math.min(1,h.age/0.23)*(48+i%3*9);
            g.under.moveTo(x,y).lineTo(x+dx*reach*0.47-4,y+dy*reach*0.47+3)
              .lineTo(x+dx*reach,y+dy*reach).stroke({color:0x541a3e,width:3,alpha:fade});
          }
          if (h.age<0.20) return;
          const rise=Math.min(1,(h.age-0.20)/0.14), pulse=Math.max(0,1-Math.abs(h.age-0.76)*5);
          const sink=Math.min(1,Math.max(0,(1.20-h.age)/0.22));
          for (let i=0;i<9;i++) {
            const a=i*TAU/9-1.5, bx=x+Math.cos(a)*39, by=y+Math.sin(a)*12;
            const height=rise*sink*(47+21*(1-Math.sin(a))+19*pulse+9*Math.sin(i*2.1));
            if(height<2) continue;
            const layer=Math.sin(a)<0 ? g.under : g.top;
            const tx=bx+Math.cos(a)*8;
            layer.poly([bx-9,by,bx-5,by-height*0.54,tx,by-height,bx+9,by-height*0.22,bx+8,by+2])
              .fill({color:0x260d26,alpha:0.98}).stroke({color:0x53132e,width:2});
            layer.poly([bx-4,by-3,bx,by-height*0.53,tx+1,by-height*0.66,bx+5,by-6])
              .fill({color:0xa4225b,alpha:0.93});
            g.add.ellipse(bx,by-7,6,9).fill({color:0xe83680,alpha:0.22*sink});
          }
          if (h.age>0.98) g.under.ellipse(x,y,39,11).fill({color:0x461d32,alpha:0.64*fade});
        });
      },
      hit({x,y,groundY=y}) {
        live(0.22,(h,t,dt,g) => g.under.ellipse(x,groundY,32+40*t,9+16*t)
          .stroke({color:0xb83468,width:4,alpha:1-t}));
      }
    },
    foulPlay: {
      release({follow,foe,angle=0}) {
        const start=follow?.(), target=foe?.();
        if (!start || !target) return;
        const fy=start.footY, endY=target.footY ?? target.y+24;
        live(0.46,(h,t,dt,g) => {
          const reach=Math.min(1,t*3), x=start.x+(target.x-start.x)*reach, y=fy+(endY-fy)*reach;
          g.under.moveTo(start.x,fy).lineTo(x,y).stroke({color:0x361527,width:7,alpha:0.68*(1-t)});
          const at=follow?.();
          if (!at || h.age < 0.17) return;
          px.slash(g.top,target.x,target.y-12,43,Math.PI/2,1.45,16,0x7a1647,0xfe6e9d,Math.min(1,t*3));
        });
      },
      hit({x,y,groundY=y}) {
        live(0.66,(h,t,dt,g) => {
          const fade=1-t;
          g.under.ellipse(x,groundY+3,25+10*t,8).fill({color:0x411528,alpha:fade*0.88});
          g.top.ellipse(x,groundY+2,17+58*t,7+19*t).stroke({color:0xab3761,width:4,alpha:fade});
          for (let i=0; i<4; i++) {
            const sx=x+(i-1.5)*9+Math.sin(i*2)*t*11, sy=groundY-3-i%2*7-29*t;
            g.top.ellipse(sx,sy,6+4*t,8+3*t).fill({color:0x412634,alpha:fade*0.67});
          }
          if(t<0.5) px.slash(g.top,x,y+5,28+21*t,Math.PI/2,2.4,7,0xa52559,0xff8db6,1-2*t);
        });
      }
    },
    knockOff: {
      release({follow,foe,angle=0}) {
        const dir=Math.cos(angle)>=0 ? 1 : -1;
        live(0.4,(h,t,dt,g) => {
          const at=follow?.(), target=foe?.();
          if (!at || !target || Math.abs(at.x-target.x)>115) return;
          const x=at.waistX ?? at.x, y=at.waistY ?? at.y;
          px.slash(g.top,x+dir*13,y-5,42,dir>0 ? -0.72 : Math.PI+0.72,1.25,13,0x4c265c,0xd5a5e0,0.95);
        });
      },
      hit({x,y,groundY=y,angle=0,caster}) {
        const dir=Math.cos(angle)>=0 ? 1 : -1;
        const at = caster?.();
        const sx=at?.x ?? x-dir*48, sy=at?.y ?? y;
        live(0.82,(h,t,dt,g) => {
          if(h.age<0.48) {
            const sweep=Math.min(1,h.age/0.12), alpha=Math.min(1,(0.48-h.age)*8);
            const sweepAngle=dir>0 ? -0.8+0.91*sweep : Math.PI+0.8-0.91*sweep;
            px.slash(g.top,sx+dir*17,sy,51,sweepAngle,1.63,18,0x4c265c,0xcb9cdd,alpha);
          }
          if(h.age<0.19) return;
          const k=Math.min(1,(h.age-0.19)/0.39);
          const bx=x+dir*(11+59*k), by=groundY+30*k-43*Math.sin(k*Math.PI);
          const fade=Math.min(1,(1-t)*5);
          g.under.ellipse(bx,groundY+30*k,5,2).fill({color:0x493c36,alpha:0.5*fade});
          g.top.poly([bx-6,by,bx-3,by-7,bx+5,by-6,bx+7,by,bx,by+4])
            .fill({color:0xb94d55,alpha:fade}).stroke({color:0x452635,width:1.5,alpha:fade});
          for(let i=0;i<4;i++) {
            const p=k*1.45-i/5;
            if(p>0 && p<1) g.under.rect(x+dir*(15+i*14),groundY+10+i*11-p*5,3,3)
              .fill({color:0x936f5f,alpha:(1-p)*0.7});
          }
        });
      }
    },
    meteorMash: {
      cast({ follow,windup }) {
        live(windup, (_h,t,_dt,g) => {
          const at = follow?.();
          if (!at || t < 0.22) return;
          const x = at.waistX ?? at.x, y = at.waistY ?? at.y;
          g.top.moveTo(x,y+14).lineTo(x,y+18+32*t).stroke({color:0xf4fbff,width:2.5,alpha:0.85});
        });
      },
      release({ follow,angle }) {
        const points = [];
        let landed = false, timer = 0;
        live(0.94, (h,t,dt,g) => {
          timer += dt;
          const at = follow?.();
          if (at && timer >= 0.024 && h.age < 0.50) {
            timer = 0;
            const x = at.waistX ?? at.x, y = at.waistY ?? at.y;
            points.push({ x, y, born: h.age });
            if (!landed && h.age > 0.07 && at.footY - at.y < 48) {
              landed = true;
              const groundX = at.x, groundY = at.footY;
              live(1.28, (mark,u,_dt,layers) => {
                for (let i=0;i<5;i++) layers.under.ellipse(groundX+(i-2)*(4+4*u),groundY+2-Math.sin(i)*3,6+4*u,4+2*u)
                  .fill({color:i%2 ? 0x987349 : 0xb09567,alpha:0.52*(1-u)});
              });
            }
          }
          for (let i=1;i<points.length;i++) {
            const a=points[i-1], b=points[i], age=h.age-b.born, strength=Math.max(0,1-age/0.41);
            if (strength<=0) continue;
            const x=(a.x+b.x)*0.5, y=(a.y+b.y)*0.5+(i%2 ? -4 : 4);
            for (const [layer,color,width,alpha] of [[g.add,0x70adff,10,0.26],[g.top,0xa3caff,5,0.86],[g.top,0xf5fdff,2.5,1]]) {
              layer.moveTo(a.x,a.y).lineTo(x,y).lineTo(b.x,b.y).stroke({color,width:width*(0.45+strength*0.55),alpha:alpha*strength});
            }
            if (i%3===1) star4(g.top,x,y-3,3.5,0xeaf9ff,strength);
          }
        });
      },
      hit({ x,y,groundY }) {
        live(0.83, (h,t,_dt,g) => {
          const bloom=Math.min(1,h.age/0.06)*Math.min(1,(1-t)*4);
          for (let i=0;i<3;i++) g.add.ellipse(x,y,53-i*11,50-i*10).fill({color:i ? 0xf3fbff : 0x99caff,alpha:bloom*0.22});
          const ray=Math.max(0,(t-0.53)/0.47);
          if (ray>0) {
            px.burst(g.top,x,y,40+32*ray,15,0xd4eaff,0xffffff,1-ray,h.seed);
            groundRing(g.under,x,groundY,18+60*ray,0xe7f5ff,1-ray,2.5);
            groundRing(g.under,x,groundY,16+45*ray,0xbadfff,1-ray,2);
          }
        });
      },
    },
    metalBurst: {
      release({ follow }) {
        live(1.40, (h,t,_dt,g) => {
          const at = follow?.();
          if (!at || at.braceHit) return;
          const x = at.waistX ?? at.x, y = at.waistY ?? at.y;
          for (let i = 0; i < 3; i++) {
            const phase = h.age*7 + i*TAU/3;
            const stroke = g.top;
            for (let j = 0; j <= 14; j++) {
              const a = phase + j*0.25;
              const cx = x + Math.cos(a)*32, cy = y + Math.sin(a)*11 + Math.cos(a)*(i-1)*12;
              if (j === 0) stroke.moveTo(cx,cy);
              else stroke.lineTo(cx,cy);
            }
            stroke.stroke({color: i === 1 ? 0x8898ad : 0xf2f7fc, width: 2, alpha: Math.min(1, t*14)});
          }
        });
      },
      hit({ x,y,groundY,angle,caster }) {
        const at = caster?.(), dx = Math.cos(angle), dy = Math.sin(angle);
        const ox = x-dx*19, oy = y-dy*19;
        live(0.55,(h,t,_dt,g) => {
          if (h.age < 0.12) {
            g.top.circle(ox,oy,15+40*h.age).stroke({color:0xf2f7ff,width:3});
            star4(g.top,ox,oy,12+120*h.age,0xffffff,1);
          } else if (h.age < 0.32) {
            px.burst(g.top,ox,oy,43+55*(h.age-0.12),14,0xaebbc8,0xffffff,1-t,h.seed);
          }
          if (at) groundRing(g.under,at.x,at.footY ?? groundY,19+58*t,0xc8d4de,1-t,2);
          if (h.age < 0.16) return;
          const k = (h.age-0.16)/0.39;
          for (let i=0;i<9;i++) {
            const side = (i%3-1)*19, travel = (49+i*8)*k;
            const sx = ox+dx*travel-dy*side*k, sy = oy+dy*travel+dx*side*k-(26+i%4*12)*Math.sin(k*Math.PI);
            g.top.poly([sx-6*dx,sy-6*dy,sx+2*dy,sy-2*dx,sx+8*dx,sy+8*dy])
              .fill({color:i%2 ? 0x9daebd : 0xedf5ff,alpha:1-k});
          }
        });
      },
    },
    kingsShield: {
      release({ follow, angle }) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        live(1.44, (h, t, _dt, g) => {
          const at = follow?.();
          if (!at) return;
          const x = (at.waistX ?? at.x) + 29*dx, y = (at.waistY ?? at.y) + 20*dy;
          const fade = Math.min(1, h.age/0.08, (1-t)*10);
          const silhouette = (w, height) => [x,y-height,x+w,y-height*0.69,x+w*0.88,y+height*0.27,x,y+height,
            x-w*0.88,y+height*0.27,x-w,y-height*0.69];
          g.top.poly(silhouette(17,39)).fill({ color: 0x76572e, alpha: fade }).stroke({color: 0xfbe192, width: 3, alpha: fade});
          g.top.poly(silhouette(13,32)).fill({color: 0xe0ba65, alpha: fade}).stroke({color: 0xffebad, width: 2, alpha: fade});
          g.top.moveTo(x,y-26).lineTo(x,y+26).stroke({color: 0xfbdb93, width: 2, alpha: fade});
          g.top.poly([x,y-13,x+7,y-7,x,y+1,x-7,y-7]).fill({color: 0x9c4450, alpha: fade});
          g.top.poly([x,y+1,x+5,y-3,x,y+10,x-5,y-3]).fill({color: 0x426283, alpha: fade});
          if (h.age < 0.23) star4(g.top,x+8,y-25,7,0xffffff,fade);
        });
      },
      hit({ x, y, groundY, angle }) {
        const sx = x+29*Math.cos(angle), sy = y+20*Math.sin(angle);
        live(0.27, (h,t,_dt,g) => {
          px.burst(g.top,sx,sy,15+40*Math.sin(Math.PI*t),10,0xe4b752,0xfff4c4,1-t,h.seed);
          groundRing(g.under,sx,groundY,21+57*t,0xe2bf72,1-t,2.5);
        });
      },
    },
    ironHead: {
      cone(g, at, angle, size) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const bx = (at.waistX ?? at.x) + dx * 19, by = (at.waistY ?? at.y) - 18 + dy * 19;
        const tx = bx + dx * 57 * size, ty = by + dy * 57 * size;
        const w = 14 * size;
        g.top.poly([bx - dy*w, by + dx*w, bx + dy*w, by - dx*w, tx, ty]).fill({ color: 0x3b4d68 });
        g.top.poly([bx + dy*w*0.85, by - dx*w*0.85, tx, ty, bx, by + 2]).fill({ color: 0xd8e8f8 });
        g.top.poly([bx - dy*w*0.35, by + dx*w*0.35, bx + dy*w*0.35, by - dx*w*0.35, tx, ty]).fill({ color: 0xffffff, alpha: 0.85 });
      },
      cast({ follow, angle, windup }) {
        live(Math.max(0.16, windup), (_h, t, _dt, g) => {
          const at = follow?.();
          if (!at) return;
          this.cone(g, at, angle, 0.16 + 0.84 * t);
          const mx = (at.waistX ?? at.x) + Math.cos(angle) * 26, my = (at.waistY ?? at.y) - 16 + Math.sin(angle) * 20;
          star4(g.add ?? g.top, mx, my, 8 + 10 * t, 0xf2fbff, 0.94 * Math.min(1, t * 2.5));
        });
      },
      release({ follow, foe, angle }) {
        const start = follow?.();
        if (!start) return;
        let last = start;
        live(0.45, (h, t, _dt, g) => {
          const at = follow?.();
          if (!at) return;
          if (h.age > 0.055 && Math.hypot(at.x - last.x, at.footY - last.footY) < 0.8) h.stopped = true;
          h.pts = (h.pts ?? []).concat([[at.waistX ?? at.x, (at.waistY ?? at.y) - 12]]).slice(-7);
          drawTaperedPixelRibbon({ g, sharedInk, pts: h.pts, mainColor: 0x9cb8d4, coreColor: 0xffffff, deepColor: 0x3b4d68, headWidth: 16, alpha: 0.88 * (1 - t * 0.7), clock: h.age });
          if (!h.stopped) {
            this.cone(g, at, angle, 1);
            px.puff(g.under ?? g.top, at.x - Math.cos(angle) * 16, at.footY + 2, 10 + 5 * t, 0x9aa4b2, 0.65 * (1 - t));
          }
          const target = foe?.();
          if (!h.contactGlint && target && Math.hypot(target.x-(at.waistX ?? at.x), target.y-(at.waistY ?? at.y)) < 115) {
            h.contactGlint = true;
            star4(g.top,target.x-Math.cos(angle)*24,target.y,34,0xffffff,0.97);
          }
          last = at;
        });
      },
      hit({ x, y, groundY, angle }) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        x -= dx*28; y -= dy*28;
        live(0.48, (h, t, _dt, g) => {
          const fade = Math.min(1,(1-t)*2.8);
          const radius = 29 + 17*(0.5+0.5*Math.cos(t*14));
          for (let i=0; i<11; i++) {
            const a = i*TAU/11 + 0.13;
            const ux = Math.cos(a), uy = Math.sin(a), tip = radius*(i%2 ? 0.84 : 1.1);
            g.top.poly([x+ux*5-uy*4,y+uy*5+ux*4,x+ux*tip,y+uy*tip,x+ux*5+uy*4,y+uy*5-ux*4])
              .fill({color:i%3 ? 0xf1f5fc : 0x8599b2,alpha:fade});
          }
          const r = 18 + 48*t, ringX = x+dx*31;
          groundRing(g.under,ringX,groundY,r,0xb28c59,0.90*(1-t),4);
          for(let i=0;i<7;i++){
            const a=i*0.39+0.20;
            g.under.ellipse(ringX+dx*Math.cos(a)*r,groundY+Math.sin(a)*r*0.34,6,2.8)
              .fill({color:i%2 ? 0xac845d : 0xcaa27a,alpha:fade*0.63});
          }
        });
      },
    },
    ironTail: {
      cast({ follow, windup, angle }) {
        const dir = Math.cos(angle) < 0 ? -1 : 1;
        live(windup, (_h, t, _dt, g) => {
          const at = follow?.();
          if (!at || t < 0.46) return;
          const progress = (t - 0.46) / 0.54;
          const x = (at.waistX ?? at.x) + dir*14, y = (at.waistY ?? at.y) - 4;
          const end = -1.44 + progress*2.82;
          const points = [];
          for (let i = 0; i <= 16; i++) {
            const a = -1.52 + (end + 1.52)*i/16;
            points.push(x + dir*Math.cos(a)*54, y + Math.sin(a)*58);
          }
          for (let i = 16; i >= 0; i--) {
            const a = -1.52 + (end + 1.52)*i/16, w = 8*Math.sin(Math.PI*i/16);
            points.push(x + dir*Math.cos(a)*(54-w), y + Math.sin(a)*(58-w));
          }
          g.top.poly(points).fill({ color: 0xf7fcff }).stroke({ color: 0x9babbe, width: 1.6 });
        });
      },
      hit({ x, y, groundY, angle }) {
        const dir = Math.cos(angle) < 0 ? -1 : 1;
        live(0.34, (h, t, _dt, g) => {
          if (t < 0.42) px.burst(g.top, x, y, 47 + t*30, 8, 0xe1eafa, 0xffffff, 1-t, h.seed);
          else {
            g.top.circle(x, y, 24 + 18*t).stroke({ color: 0xf3fbff, width: 3, alpha: 1-t });
            for (let i = 0; i < 8; i++) {
              const a = i*TAU/8, r = 27 + 20*t;
              g.top.moveTo(x + Math.cos(a)*r, y + Math.sin(a)*r)
                .lineTo(x + Math.cos(a)*(r+10), y + Math.sin(a)*(r+10)).stroke({ color: 0xffffff, width: 3, alpha: 1-t });
            }
          }
          for (let i = 0; i < 3; i++) {
            const p = Math.max(0, t - i*0.16);
            if (p > 0) g.under.ellipse(x + dir*(16+i*21), groundY + 3 - 4*p, 5+10*p, 2+4*p)
              .fill({ color: 0xb18a67, alpha: 0.54*(1-t) });
          }
        });
      },
    },
    metalClaw: {
      cast({ follow, windup, angle }) {
        live(windup, (_h, t, _dt, g) => {
          const at = follow?.();
          if (!at) return;
          const x = (at.waistX ?? at.x) + Math.cos(angle)*23, y = (at.waistY ?? at.y) - 18 + Math.sin(angle)*19;
          const shine = Math.sin(Math.PI*t);
          star4(g.top, x, y, 11*shine, 0xffffff, shine);
          g.top.moveTo(x - 25*shine, y).lineTo(x + 25*shine, y).stroke({ color: 0xf8fcff, width: 2, alpha: shine });
        });
      },
      release({ follow, angle }) {
        const start = follow?.();
        if (!start) return;
        let end = start;
        live(1.38, (h, t, _dt, g) => {
          if (h.age < 0.33) end = follow?.() ?? end;
          for (let i = 1; i <= 10; i++) {
            const u = i/11, x = start.x + (end.x-start.x)*u, y = start.footY + (end.footY-start.footY)*u;
            g.under.ellipse(x, y + i%3*2, 3 + i%3, 2).fill({ color: 0xc3a079, alpha: 0.67*(1-t) });
          }
          if (h.age > 0.23) return;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          for (const offset of [-12, -2, 8]) {
            const x = end.x - dx*15, y = end.y + offset - dy*15;
            const len = 45 + offset;
            drawTaperedPixelRibbon({g,sharedInk,pts:[[x-dx*len,y-dy*len],[x-dx*(len*0.5),y-dy*(len*0.5)],[x,y]],mainColor:0xb8d4f0,coreColor:0xf6fbff,deepColor:0x4a5d75,headWidth:7,alpha:0.84,sparkle:false,clock:h.age});
          }
        });
      },
      hit({ x, y, groundY, angle }) {
        const dir = Math.cos(angle) < 0 ? -1 : 1;
        live(0.40, (_h, t, _dt, g) => {
          const fade = Math.min(1,(1-t)*3);
          for (let i = -1; i <= 1; i++) {
            const cx = x + dir*i*(14 + t*6), lean = dir*(9 + t*17), width = 7*(1-t);
            g.top.poly([cx-lean,y-41,cx+width,y-3,cx+lean,y+41,cx-width,y+5])
              .fill({ color: 0xf7fbff, alpha: fade }).stroke({ color: 0x6e809a, width: 1.8, alpha: fade });
            if (t > 0.32) g.top.moveTo(cx+dir*17,y-26).lineTo(cx-dir*12,y+35)
              .stroke({ color: 0xe0e8f2, width: 2.8*(1-t), alpha: fade });
          }
          if (t > 0.45) groundRing(g.under, x, groundY, 22+48*t, 0xb0b7bb, fade, 2.6);
        });
      },
    },
    ironDefense: {
      cast({ follow, windup, angle }) {
        const dir = Math.cos(angle) < 0 ? -1 : 1;
        const plates = [[48,-18,12,-9], [-45,4,-14,-4], [-29,-41,-8,-19], [34,-34,8,-16]];
        live(windup, (_h, t, _dt, g) => {
          const at = follow?.();
          if (!at) return;
          const beat = Math.min(t * plates.length, plates.length - 0.001);
          const [sx, sy, ex, ey] = plates[Math.floor(beat)];
          const progress = Math.min(1, (beat % 1) / 0.52);
          const x = (at.waistX ?? at.x) + dir * (sx + (ex - sx) * progress);
          const y = (at.waistY ?? at.y) + sy + (ey - sy) * progress;
          if (progress < 1) {
            g.top.poly([x-9,y+5,x-4,y-8,x+10,y]).fill({color:0x718397}).stroke({color:0xceddea,width:2});
            g.top.poly([x-4,y-8,x+10,y,x-2,y-1]).fill({color:0xf4fbff});
          } else {
            const flash = Math.sin(Math.PI * ((beat % 1) - 0.52) / 0.48);
            star4(g.top, x, y, 6 + 10*flash, 0xffffff, 0.75 + 0.25*flash);
          }
        });
      },
      release({ follow }) {
        const at = follow?.();
        if (!at) return;
        const { x, footY } = at;
        live(1.9, (h, t, _dt, g) => {
          const alpha = Math.min(1, 4 * (1 - t));
          g.under.moveTo(x-2,footY+4).lineTo(x+10,footY+2).lineTo(x+14,footY+7)
            .lineTo(x+26,footY+8).lineTo(x+22,footY+13).stroke({color:0x353842,width:2.8,alpha});
          const fall = Math.min(1, h.age / 0.37);
          for (let i = 0; i < 7; i++) {
            const a = i * TAU / 7;
            const dx = Math.cos(a) * (16 + (28 + i % 3 * 8) * fall);
            const dy = Math.sin(a) * 12 * fall - (17 + i % 4 * 5) * Math.sin(Math.PI * fall);
            const layer = fall < 1 ? g.top : g.under;
            layer.rect(x+dx,footY+dy-3,5+i%3,5).fill({color:i%2 ? 0x8d674b : 0x65554b,alpha});
            layer.rect(x+dx+1,footY+dy-3,3,2).fill({color:0xc19368,alpha});
          }
        });
      },
    },
    ironSurge: {
      cast({ follow, windup }) {
        live(windup, (_h, t, _dt, g) => {
          const at = follow?.();
          if (!at) return;
          for (let i = 0; i < 3; i++) {
            const x = at.x + (i - 1) * 14, y = at.y - 12 + (i % 2) * 14;
            px.slash(g.top, x, y, 12 + 12 * t, -0.6, 0.8, 7, 0xd7672e, 0xffe0ac, t);
          }
        });
      },
      release({ follow }) {
        const at = follow?.();
        if (!at) return;
        live(1.9, (h, t, _dt, g) => {
          const fall = Math.min(1, h.age / 0.55), fade = Math.min(1, (1 - t) * 2.8);
          for (let i = 0; i < 8; i++) {
            const a = i * TAU / 8 + 0.26;
            const x = at.x + Math.cos(a) * (12 + 62 * fall);
            const y = at.footY + Math.sin(a) * 27 * fall - 26 * (1 - fall) - 47 * Math.sin(Math.PI * fall);
            const layer = fall < 1 ? g.top : g.under;
            layer.poly([x-8,y-2,x+3,y-6,x+9,y-2,x+5,y+4,x-4,y+5]).fill({color: fall < 0.72 ? 0xff9952 : 0x58666d, alpha: fade});
            layer.moveTo(x-6,y-2).lineTo(x+3,y-5).lineTo(x+7,y-2).stroke({ color: fall < 0.72 ? 0xffeec0 : 0xb4c9cb, width: 2, alpha: fade });
          }
          if (h.age < 0.18) px.burst(g.top, at.x, at.y, 36, 6, 0xff9d54, 0xffe9a9, 1-h.age/0.18, h.seed);
          if (h.age < 0.64) {
            const p = h.age / 0.64, center = follow?.() ?? at;
            px.ring(g.under, at.x, at.footY, 22 + 65 * p, 0x7a9eab, 0xd5faff, 1-p, 4);
            for (let i = 0; i < 2; i++) px.slash(g.top, center.x, center.y + 6 - i * 14, 41, i * Math.PI + p * 5, 1.4, 4, 0x74afcd, 0xe2fbff, 1-p);
          }
        });
      },
    },
    primeJet: {
      cast({ follow, windup, angle }) {
        live(windup, (_h, t, _dt, g) => {
          const at = follow?.();
          if (!at) return;
          const x = at.x + Math.cos(angle) * 32, y = at.y + Math.sin(angle) * 32;
          for (let i = 0; i < 4; i++) {
            const a = i * TAU / 4 + t, r = 6 + 28 * (1-t);
            g.top.moveTo(x + Math.cos(a)*(r+13), y + Math.sin(a)*(r+13)).lineTo(x + Math.cos(a)*r,y + Math.sin(a)*r).stroke({color:0xc1ecff,width:5,alpha:0.94});
          }
          px.burst(g.top,x,y,8+16*t,4,0x93c4e6,0xffffff,t,0);
        });
      },
      release({ follow, foe, angle }) {
        const src = follow?.(), target = foe?.();
        if (!src) return;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const reach = target ? Math.max(40, Math.min(640, (target.x-src.x)*dx+(target.y-src.y)*dy)) : 640;
        live(0.72, (h, t, _dt, g) => {
          const at = follow?.() ?? src;
          const x = at.x + dx*24, y = at.y + dy*24;
          const length = Math.max(4, reach - 24) * Math.min(1, h.age / 0.105);
          const taper = Math.min(1, (1-t)*7);
          const endX = x + length*dx, endY = y + length*dy;
          for (const [width,color] of [[22,0x536b93],[14,0xb6daed],[6,0xfbffff]]) {
            g.top.moveTo(x,y).lineTo(endX,endY).stroke({width:width*taper,color,alpha:taper});
          }
          for (let d = (h.age*285)%42; d < length; d+=42) {
            const cx=x+dx*d, cy=y+dy*d, r=10*taper;
            g.top.moveTo(cx-dy*r-dx*4,cy+dx*r-dy*4).lineTo(cx+dx*4,cy+dy*4).lineTo(cx+dy*r-dx*4,cy-dx*r-dy*4).stroke({color:0x6587ac,width:3,alpha:taper});
          }
        });
      },
      projectile() {},
      hit({ x, y }) { live(0.18,(h,t,_dt,g) => px.burst(g.top,x,y,30 + 17*t,6,0x9ecbde,0xffffff,1-t,h.seed)); },
    },
    millPress: {
      wheel(g, x, y, r, rotation, heat) {
        if (r < 3) return;
        const teeth = [];
        for (let i = 0; i < 32; i++) {
          const a = rotation + i*TAU/32, radius = i%4 < 2 ? r : r*0.81;
          teeth.push(x+Math.cos(a)*radius,y+Math.sin(a)*radius);
        }
        g.poly(teeth).fill({color:0x546779}).stroke({width:3,color:0x293848});
        g.circle(x,y,r*0.61).stroke({width:3,color:0x314452});
        g.poly(teeth).stroke({width:Math.max(3,r*0.19),color:heat ? 0xebad68 : 0xabc5d6});
        for (let i = 0; i < 3; i++) {
          const a = rotation+i*TAU/3;
          g.moveTo(x+Math.cos(a)*5,y+Math.sin(a)*5).lineTo(x+Math.cos(a+0.3)*r*0.78,y+Math.sin(a+0.3)*r*0.78).stroke({width:Math.max(3,r*0.24),color:0x8297a8});
        }
        const hub = Math.max(2,r*0.15);
        g.rect(x-hub,y-hub,hub*2,hub*2).fill(heat ? 0xffb765 : 0xbd5243);
      },
      cast({ follow, angle, windup }) {
        live(windup,(_h,t,_dt,g) => {
          const at = follow?.();
          if (!at) return;
          for (const side of [-1,1]) this.wheel(g.top, at.x + side*33, at.y-25, 24*Math.sin(t*Math.PI/2), angle+side*t*5, false);
        });
      },
      release({ follow, foe, angle }) {
        const src=follow?.(), target=foe?.();
        if (!src) return;
        const tx=target?.x ?? src.x+320*Math.cos(angle), ty=target?.y ?? src.y+320*Math.sin(angle);
        const flight=Math.max(0.12,Math.min(0.62,Math.hypot(tx-src.x,ty-src.y)/1450));
        live(flight+0.59,(h,t,_dt,g) => {
          const p=Math.min(1,h.age/flight), end=Math.max(0,(h.age-flight-0.29)/0.3);
          const cx=src.x+(tx-src.x)*p, cy=src.y+(ty-src.y)*p-56*Math.sin(Math.PI*p);
          for (const side of [-1,1]) {
            const spread=40+26*Math.sin(Math.PI*p)+78*end;
            this.wheel(g.top,cx+side*spread,cy-9-22*end, (26+17*p)*(1-end),side*(h.age*12),p>=1);
          }
          if (p>=1 && end===0) {
            const phase=(h.age*8)%1;
            px.burst(g.top,cx+Math.sin(h.age*38)*9,cy+13,14+12*phase,5,0xe9954c,0xffe89b,0.9-phase*0.4,h.seed);
          }
        });
      },
      projectile() {},
      hit({ x, y, groundY, final }) {
        live(0.25,(h,t,_dt,g) => px.burst(g.top,x,y,(final ? 65 : 32)+12*t,7,0xe2a04c,0xfff7c3,1-t,h.seed));
        if (final) live(1.9,(h,t,_dt,g) => px.crater(g.under,x,groundY,43,0x2d2928,0xb19872,Math.min(1,3*(1-t)),h.seed));
      },
    },
    edgeRoll: {
      rotor(g, at, phase, size, alpha) {
        for (let i=0;i<3;i++) {
          const a=phase+i*TAU/3;
          const band=g.top.moveTo(at.x+size*Math.cos(a),at.y+8*Math.sin(a));
          for(let j=1;j<=6;j++) {
            const b=a+j*0.25;
            band.lineTo(at.x+size*Math.cos(b),at.y+8*Math.sin(b));
          }
          band.stroke({color:i===0 ? 0xf5ffff : 0x6cdece,width:i===0 ? 5 : 8,alpha});
        }
      },
      cast({ follow, windup }) {
        live(windup,(_h,t,_dt,g) => {
          const at=follow?.();
          if (at) this.rotor(g,{x:at.waistX ?? at.x,y:at.waistY ?? at.y},t*t*7,16+25*t,t);
        });
      },
      release({ follow, angle }) {
        live(0.60,(h,t,_dt,g) => {
          const at=follow?.();
          if (!at) return;
          const waist={x:at.waistX ?? at.x,y:at.waistY ?? at.y};
          this.rotor(g,waist,h.age*28,42,Math.min(1,(1-t)*5));
          for (let i=1;i<=3;i++) {
            const d=20+i*18, x=waist.x-Math.cos(angle)*d, y=at.footY-Math.sin(angle)*d;
            g.under.moveTo(x,y+i%2*4).lineTo(x-Math.cos(angle)*12,y-Math.sin(angle)*12+i%2*4).stroke({color:0xd1eee5,width:3,alpha:0.85*(1-t)});
          }
        });
      },
      hit({ x, y, angle }) {
        live(0.27,(h,t,_dt,g) => {
          px.burst(g.top,x,y,30+14*t,6,0xffa456,0xffe3a4,1-t,h.seed);
          px.slash(g.top,x,y,33,angle+1.6+t*5,1.1,5,0x62a9af,0xc7ffff,1-t);
        });
      },
    },
    forgeCharge: {
      // Two bevels on a sliver of steel. The short bright edge keeps the travel direction legible.
      sliver(g, x, y, angle, length, width, alpha, edge, face) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const bx = x - dx * length, by = y - dy * length;
        const mx = x - dx * length * 0.32, my = y - dy * length * 0.32;
        g.poly([bx, by, mx - dy * width, my + dx * width, x, y]).fill({ color: face, alpha });
        g.poly([bx, by, mx + dy * width, my - dx * width, x, y]).fill({ color: edge, alpha });
      },
      cast({ follow, angle = 0, windup = 0.12 }) {
        live(windup, (_h, t, _dt, g) => {
          const at = follow?.();
          if (!at) return;
          const x = at.x + Math.cos(angle) * 19, y = at.y + Math.sin(angle) * 19;
          const size = 3 + 7 * Math.sin(Math.PI * t);
          this.sliver(g.top, x, y, angle - 1.12, size, 2, 0.95, 0xe9ffff, 0x55bbd5);
        });
      },
      release({ follow, angle = 0 }) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        live(0.24, (_h, t, _dt, g) => {
          const at = follow?.();
          if (!at) return;
          const extension = Math.sin(Math.PI * t);
          const reach = 16 + 44 * extension;
          const tipX = at.x + dx * reach, tipY = at.y + dy * reach;
          // Three knuckle plates travel on the punching arm, clear of the face.
          for (const side of [-1, 0, 1]) {
            const offset = side * 5;
            this.sliver(g.top, tipX - dy * offset, tipY + dx * offset, angle,
              12 + 16 * extension, 4, extension, 0xc9faff, 0x397a99);
          }
          for (const offset of [-11, 8]) {
            const x = at.x - dx * 15 - dy * offset, y = at.y - dy * 15 + dx * offset;
            this.sliver(g.top, x, y, angle, (offset < 0 ? 64 : 41) * (1 - t), 2.7, 0.88 * (1 - t), 0xd9ffff, 0x4787ab);
          }
        });
      },
      hit({ x, y, groundY, angle = 0, final, hitIndex }) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        if (final) {
          dust(x + dx * 20, groundY, 5, [139, 107, 81], 75);
          live(0.25, (_h, t, _dt, g) => {
            // Seven tapered air streaks spring from the last knuckle, bounded by two shock fronts.
            const radius = 58 + 65 * (1 - (1 - t) ** 2);
            const fade = Math.min(1, (1 - t) * 2);
            const ox = x - dx * 26, oy = y - dy * 26;
            for (let i = -3; i <= 3; i++) {
              const a = angle + i * 0.17;
              const reach = radius * (1 - Math.abs(i) * 0.075);
              this.sliver(g.top, ox + Math.cos(a) * reach, oy + Math.sin(a) * reach,
                a, reach * 0.94, i === 0 ? 4.8 : 3.1, fade, 0xfaffff, 0x9aacc0);
            }
            for (const scale of [0.72, 1]) {
              px.slash(g.top, ox, oy, radius * scale, angle, 1.28, 4, 0x889bae, 0xf3ffff, fade);
            }
            px.burst(g.top, ox, oy, 45 * (1 - t) + 12, 9, 0xb6c7da, 0xffffff, fade, 0);
          });
          return;
        }
        live(0.14, (h, t, _dt, g) => {
          const fade = 1 - t;
          const length = 48 * (0.8 + 0.2 * fade);
          const tipX = x - dx * (8 + 15*t), tipY = y - dy * (8 + 15*t) - ((hitIndex ?? 0)%2)*8;
          for (const lane of [-1, 0, 1]) {
            const off = lane * 6;
            const ex = tipX - dy * off, ey = tipY + dx * off;
            this.sliver(g.top, ex, ey, angle, length - Math.abs(lane)*9, 7, fade, 0xe3ffff, 0x66a6bf);
          }
          px.burst(g.top,x,y,26,4,0xd7eaff,0xffffff,fade,h.seed);
          const spread = 1 - (1 - t) ** 3;
          for (const [offset, reach] of [[-1.23, 44], [-0.72, 71], [-0.26, 40], [0.61, 62], [1.20, 32]]) {
            const a = angle + offset, radius = 4 + reach * spread;
            this.sliver(g.top, x + Math.cos(a) * radius, y + Math.sin(a) * radius + 8 * t * t,
              a, (8 + reach * 0.3) * (1 - t), 3.5 * (1 - t), 1 - t, 0xffefac, 0xee944d);
          }
          if (t < 0.38) {
            const flash = 1 - t / 0.38;
            for (const sign of [-1, 1]) {
              this.sliver(g.top, x, y, angle + sign * 1.65, 22 * flash, 4.5 * flash, flash, 0xffffff, 0xa5e9ff);
            }
          }
        });
      },
    },
    // ------------------------------------------------------------------ Mach Punch
    machPunch: {
      cast({ follow }) { const at = follow?.(); if (at) dust(at.x, at.footY, 3, [190, 176, 150], 50); },
      release({ follow, angle = 0 }) {
        const s = Math.sin(angle), c = Math.cos(angle), nx = -s, ny = c;
        // The body is a line of light from where it stood to where it is; it is gone 0.1 s after it arrives.
        live(0.6, (h, t, dt, g) => {
          const at = follow?.();
          if (at) { h.last = at; h.start ??= at; } else if (h.endedAt === undefined) h.endedAt = h.age;
          if (!h.start || !h.last) return;
          const fade = h.endedAt === undefined ? 1 : 1 - (h.age - h.endedAt) / 0.12;
          if (fade <= 0) { h.age = h.life; return; }
          g.part?.("martial", "drive", t, h.last.x + c * 14, h.last.y + s * 14, {rotation: angle, scaleX: 1.25, scaleY: 0.67, alpha: fade});
          const band = (g2, half, color, alpha) => g2.poly([h.start.x + nx * half, h.start.y + ny * half, h.last.x + nx * half, h.last.y + ny * half,
            h.last.x - nx * half, h.last.y - ny * half, h.start.x - nx * half, h.start.y - ny * half]).fill({ color, alpha });
          band(g.top, 10, 0x9ee8a0, 0.8 * fade); band(g.add, 4.5, 0xffffff, 0.95 * fade);
          g.top.circle(h.start.x, h.start.y, 18 * fade).fill({ color: 0x9ee8a0, alpha: 0.5 * fade });
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        whiteBloom(x, y, 34, 72, 0.16);
        // Three quick jets of orange sparks out of the target's back, a pale glow on the ground under it.
        live(0.24, (h, t, dt, g) => {
          (g.under ?? g.add).ellipse(x, groundY + 4, 40, 13).fill({ color: 0xffffff, alpha: 0.5 * (1 - t) });
          star4(g.add, x, y, 30 * (1 - t * 0.5), 0xffb040, 1 - t);
          const pulse = Math.min(2, Math.floor(h.age / 0.07));
          if (pulse !== h.pulse) {
            h.pulse = pulse; const bx = x + Math.cos(angle) * 22, by = y + Math.sin(angle) * 14;
            for (let i = 0; i < 8; i++) { const a = angle + (rand() - 0.5) * 0.5; spawnP({ shape: 'streak', x: bx, y: by, vx: Math.cos(a) * (340 + rand() * 300), vy: Math.sin(a) * (340 + rand() * 300), size: 7, size1: 1, stretch: 2.6, rot: a, pal: 'fire', add: true, life: 0.2 + rand() * 0.08 }); }
          }
        });
        dizzy(x, y, 0.4);
      }
    },

    // ------------------------------------------------------------------ Close Combat
    closeCombat: {
      release({ follow, angle = 0 }) { trail(follow, angle, [255, 150, 200], { life: 0.3, spread: 26 }); },
      hit({ x: hitX, y: hitY, follow, groundY, angle = 0, hitIndex = 0, final = false }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        const contact = () => follow?.() ?? {x:hitX,y:hitY};
        const {x,y} = contact();
        if (!final) {
          const offset = hitIndex % 2 ? -6 : 5;
          // Each jab: a pink lance thrust from the striker into the body, a green cut flickers on the target.
          live(0.11, (h, t, dt, g) => {
            const {x,y} = contact();
            const yy = y + offset, k = 1 - t;
            if (ink(g,hitIndex%2?'jab-right':'jab-left',t,x,yy,hitIndex%2?0xffc398:0x9ee6f2,1.15,angle,k)) return;
          g.top.poly([x - c * 82, yy - 5, x + c * 6, yy - 2, x + c * 14, yy, x + c * 6, yy + 2, x - c * 82, yy + 5]).fill({ color: 0xff8ac0, alpha: 0.9 * k });
            g.add.poly([x - c * 70, yy - 2, x + c * 10, yy, x - c * 70, yy + 2]).fill({ color: 0xffffff, alpha: 0.9 * k });
            crescent(g.add, x + c * 6, yy, 40, c, 0x8affc8, 0.85 * k, 8);
          });
          whiteBloom(x, y + offset, 10, 28, 0.09);
          // The last jab before the heavy blow: a pale teal glow gathers at the striker's feet.
          if (hitIndex === 6) live(0.45, (h, t, dt, g) => { g.add.ellipse(x - c * 84, groundY + 2, 34 + 10 * t, 13).fill({ color: 0xb8fff0, alpha: 0.6 * Math.min(1, t * 3) }); });
          return;
        }
        // The heavy blow: a tall cyan-green crescent through the target, a band of force behind it, a ring on the ground.
        live(0.3, (h, t, dt, g) => {
          const {x,y} = contact();
          const fade = t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5;
          if (ink(g,'hit-spark',t,x,y,0x96ffe0,2.1,angle,fade)) {
            groundRing(g.under,hitX,groundY+3,22+56*t,0xa5ecdc,.8*(1-t),3);
            return;
          }
          g.add.poly([x - c * 120, y - 9, x + c * 10, y - 15, x + c * 10, y + 15, x - c * 120, y + 9]).fill({ color: 0xc8fff2, alpha: 0.7 * (1 - t) });
          crescent(g.top, x + c * 4, y - 4, 112, c, 0x58e8b8, 0.95 * fade, 20);
          crescent(g.add, x + c * 2, y - 4, 92, c, 0xeafff6, 0.9 * fade, 9);
          groundRing(g.top, hitX, groundY + 4, 26 + 60 * t, 0x58e8b8, 0.85 * (1 - t), 3);
        });
        spawnP({ shape: 'glow', x, y, size: 40, size1: 150, stops: [[0, [255, 255, 255], 1], [0.4, [190, 255, 240], 0.85], [1, [150, 240, 225], 0]], add: true, life: 0.3 });
        sparks(x, y, angle, 10, 'wind', 320, 1.6);
      }
    },

    // ------------------------------------------------------------------ Double Kick
    doubleKick: {
      cast({ follow, windup = 0.35 }) {
        // A small blue whirl at the feet, then a blue crescent streak where it left the ground.
        live(Math.max(0.2, windup) + 0.1, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (t < 0.4) groundRing(g.top, at.x, at.footY + 2, 12 + 10 * (t / 0.4), 0x8ab8ff, 0.8, 2);
          else { const k = (t - 0.4) / 0.6; crescent(g.top, at.x, at.footY - 34, 70, -1, 0x8ab8ff, 0.7 * (1 - k), 10); }
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        trail(follow, angle, [150, 190, 255], { life: 0.5, spread: 24 });
        // Orange fire on the leading foot all the way down, with a short flame tail.
        live(0.6, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const fx = at.x + c * 20, fy = at.y + 22;
          g.top.poly([fx + c * 12, fy + 6, fx - c * 4, fy - 12, fx - c * 30, fy - 22, fx - c * 10, fy + 4]).fill({ color: 0xff8a1c, alpha: 0.9 });
          g.add.circle(fx + c * 3, fy, 7).fill({ color: 0xffe9a0, alpha: 0.95 });
        });
      },
      hit({ x, y, groundY, angle = 0, hitIndex = 0 }) {
        const second = hitIndex === 1, c = Math.cos(angle) >= 0 ? 1 : -1;
        whiteBloom(x, y, second ? 16 : 26, second ? 44 : 60, 0.12);
        if (second) { live(0.2, (h, t, dt, g) => { if(ink(g,'heel-low',t,x,groundY-8,0xffc27a,1.3,angle,1-t))return; star4(g.add, x, y, 34 * (1 - t * 0.4), 0xff9a2c, 1 - t); }); sparks(x, y, angle, 9, 'fire', 300, 1.4); dust(x, groundY + 2, 4); return; }
        // The stomp: four quick orange starbursts on the body, cracks and pebbles where it landed.
        live(0.36, (h, t, dt, g) => {
          if(ink(g,'heel-high',t,x,y-3,0xffdfa1,1.35,angle,1-t))return;
          const n = Math.min(3, Math.floor(h.age / 0.085)), k = (h.age % 0.085) / 0.085;
          const ox = [0, 12, -8, 6][n] * c, oy = [0, -12, 8, -4][n];
          star4(g.add, x + ox, y + oy, 36 * (1 - k * 0.5), n % 2 ? 0xff9a2c : 0xfff0d0, 1 - k * 0.7); star4(g.add, x + ox, y + oy, 15, 0xffffff, 1 - k);
        });
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 26, pal: 'earth', life: 3 }); pebbles(x, groundY + 8, 6, 50, [112, 90, 70], 2.4); dust(x, groundY + 2, 4); dizzy(x, y, 0.6);
      }
    },

    // ------------------------------------------------------------------ High Jump Kick
    highJumpKick: {
      cast({ follow, windup = 0.5 }) {
        // An orange rim on the crouched body; a burst of grey-brown dust where it leaves the ground.
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (t < 0.4) g.add.ellipse(at.x, at.y + 4, 26, 34).stroke({ color: 0xff9a2c, width: 3, alpha: 0.7 * (t / 0.4) });
          else if (!h.dusted) { h.dusted = true; dust(at.x, at.footY, 9, [150, 132, 110], 120); addDecal({ x: at.x, y: at.footY + 6, kind: 'crack', radius: 16, pal: 'earth', life: 6 }); }
        });
      },
      release({ follow }) { comet(follow, 0xff8a1c, 0xffe9a0, { life: 0.6, long: 150, wide: 24 }); },
      hit({ x, y, groundY, angle = 0 }) {
        // The screen round the target blows out white and holds; an orange starburst on the knee; dust on the target.
        live(0.3, (h, t, dt, g) => { const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4; g.add.circle(x, y, 82).fill({ color: 0xffffff, alpha: 0.28 * fade }); g.add.circle(x, y, 48).fill({ color: 0xffffff, alpha: 0.34 * fade }); });
        live(0.5, (h, t, dt, g) => { const beat = 0.75 + 0.25 * Math.abs(Math.sin(h.age * 26)); if (g.part?.("martial", "heel", t, x, y, {rotation: angle, scale: 1.58 * beat, alpha: 1 - t})) return;
        spiky(g.top, x, y, 58 * beat, 9, 0xff8a1c, 1 - t * 0.6, h.seed + Math.floor(h.age / 0.1)); spiky(g.add, x, y, 30 * beat, 9, 0xffe9a0, 1 - t, h.seed + 0.5); });
        dust(x, groundY, 7, [150, 124, 100], 90);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 54, pal: 'earth', life: 6 });
        pebbles(x, groundY + 8, 8, 90, [120, 104, 88], 4);
        dizzy(x, y, 0.6);
      }
    },

    // ------------------------------------------------------------------ Sky Uppercut
    skyUppercut: {
      cast({ follow }) { live(0.12, (h, t, dt, g) => { const at = follow?.(); if (at) { g.add.circle(at.x + 10, at.y + 14, 9).fill({ color: 0xff9a2c, alpha: 0.8 }); g.add.circle(at.x + 10, at.y + 14, 4.5).fill({ color: 0xffffff, alpha: 0.95 }); } }); },
      release({ follow, angle = 0 }) {
        live(0.5, (h, t, dt) => { const at = follow?.(); if (!at) { h.age = h.life; return; } h.acc = (h.acc ?? 0) + dt; while (h.acc >= 0.05) { h.acc -= 0.05; dust(at.x - Math.cos(angle) * 14, at.footY, 1, [226, 150, 90], 40); } });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1, px0 = x - Math.cos(angle) * 24;
        whiteBloom(x, y, 24, 54, 0.12);
        // A coiling pillar of orange flame climbs under the rising body, then lets go from the bottom up.
        live(0.75, (h, t, dt, g) => {
          const top = 216 * Math.min(1, t / 0.55), base = t > 0.6 ? 216 * (t - 0.6) / 0.4 : 0, fade = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
          if (g.part?.("martial", "ascent", t, px0, groundY - base - (top - base) * 0.34 - 12 * Math.sin(angle), {scaleX: 1, scaleY: Math.max(0.02, (top - base) / 90), alpha: fade})) return;
          for (let yy = base; yy < top; yy += 9) {
            const wob = Math.sin(yy * 0.085 + h.age * 22) * 24;
            g.top.poly([px0 + wob - 24, groundY - yy, px0 + wob + 24, groundY - yy - 5, px0 - wob * 0.4 + 20, groundY - yy - 15, px0 - wob * 0.4 - 20, groundY - yy - 10]).fill({ color: (yy / 9) % 2 ? 0xff8a1c : 0xffc44a, alpha: 0.92 * fade });
          }
          if (t > 0.72 && !h.smoke) { h.smoke = true; dust(px0, groundY - 216, 4, [176, 150, 130], 30); }
        });
        // Where the target comes back down: a pale purple ring for a moment.
        live(1.05, (h, t, dt, g) => { if (t > 0.72) { const k = (t - 0.72) / 0.28; groundRing(g.under ?? g.top, x, groundY + 4, 26 + 18 * k, 0xc8b4f0, 0.8 * (1 - k), 3); } });
        dizzy(x, y - 80, 0.7);
      }
    },

    // ------------------------------------------------------------------ Thunderous Kick
    thunderousKick: {
      release({ follow }) { comet(follow, 0xff8a1c, 0xffe9a0, { life: 0.6, long: 140, wide: 22 }); },
      // A swept ring of orange flame turns round a point: three arcs chasing each other.
      sweep(g, x, y, r, spin, alpha) {
        if (g.part?.("martial", "orbit-ribbon", (spin / TAU) % 1, x, y, {scale: r / 66, alpha})) return;
        for (let i = 0; i < 3; i++) {
          const a0 = spin + i * 2.094, pts = [];
          for (let j = 0; j <= 7; j++) { const a = a0 + j * 0.2; pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5); }
          for (let j = 7; j >= 0; j--) { const a = a0 + j * 0.2; pts.push(x + Math.cos(a) * (r - 12 - j), y + Math.sin(a) * (r - 12 - j) * 0.5); }
          g.top.poly(pts).fill({ color: 0xff8a1c, alpha });
        }
      },
      hit({ x, y, groundY, angle = 0, hitIndex = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        if (hitIndex === 1) {
          // The shove: the leg is one long bar of orange light and the ring sweeps wide.
          live(0.22, (h, t, dt, g) => {
            const fade = 1 - t;
            if (!g.part?.("martial", "heel", t, x, y, {scaleX: 1.65, scaleY: 0.82, rotation: angle, alpha: fade})) {
              g.top.poly([x - c * 100, y + 4, x + c * 44, y - 6, x + c * 52, y + 6, x + c * 44, y + 18, x - c * 100, y + 16]).fill({ color: 0xff9a2c, alpha: 0.9 * fade });
            g.add.poly([x - c * 90, y + 8, x + c * 44, y + 6, x - c * 90, y + 12]).fill({ color: 0xfff0d0, alpha: 0.9 * fade });
            }
            this.sweep(g, x - c * 20, groundY - 6, 80 + 30 * t, h.age * 22, 0.9 * fade);
            groundRing(g.under ?? g.top, x, groundY + 4, 60 + 50 * t, 0xf2e8d0, 0.85 * fade, 4);
          });
          dust(x, groundY + 2, 4);
          return;
        }
        whiteBloom(x, y, 22, 52, 0.12);
        // The stomp: an orange burst, a pale ring under the target, then a ring of flame turning round both bodies.
        live(0.34, (h, t, dt, g) => {
          spiky(g.add, x, y, 40 * (1 - t * 0.4), 8, 0xffc060, 1 - t, h.seed); star4(g.add, x, y, 16, 0xffffff, 1 - t);
          groundRing(g.under ?? g.top, x, groundY + 4, 26 + 30 * t, 0xf2e8d0, 0.9 * (1 - t * 0.5), 4);
          if (t > 0.25) this.sweep(g, x - c * 24, groundY - 8, 86, h.age * 22, 0.9 * Math.min(1, (t - 0.25) / 0.2));
        });
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Dynamic Punch
    dynamicPunch: {
      cast({ follow, angle = 0 }) { this.aura(follow, angle, 0.2); },
      release({ follow, angle = 0 }) { this.aura(follow, angle, 1.2, true); },
      // A spiky blaze of orange spirit shakes on the raised fist all the way in.
      aura(follow, angle, life, untilEnd = false) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { if (untilEnd) h.age = h.life; return; }
          const fx = at.x + Math.cos(angle) * 20 + Math.sin(h.age * 70) * 2, fy = at.y - 6 + Math.sin(angle) * 20 + Math.cos(h.age * 62) * 2;
          if (g.part?.("martial", "drive", t, fx, fy, {rotation: angle, scale: 0.85})) return;
          spiky(g.top, fx, fy, 26, 7, 0xff8a1c, 0.92, h.age * 9); spiky(g.add, fx, fy, 15, 7, 0xffe9a0, 0.9, h.age * 11 + 1);
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1, bx = x - c * 20;
        // A round fireball stands on the punch for most of half a second, a ring runs out, smoke caps it.
        live(0.62, (h, t, dt, g) => {
          const grow = Math.min(1, t / 0.12), fade = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3, r = 62 * grow * (1 + 0.04 * Math.sin(h.age * 40));
          if (!g.part?.("martial", "hit-petals", t, x, y, {scale: 1.22 + r / 90, rotation: angle, alpha: fade})) {
            g.top.circle(bx, y, r).fill({ color: 0xa82410, alpha: 0.92 * fade });
            g.top.circle(bx, y, r * 0.78).fill({ color: 0xff7a1c, alpha: 0.95 * fade });
            g.add.circle(bx, y, r * 0.45).fill({ color: 0xffd070, alpha: 0.9 * fade });
          }
          groundRing(g.under ?? g.top, x, groundY + 4, 30 + 80 * Math.min(1, t / 0.6), 0xff8a1c, 0.85 * (1 - Math.min(1, t / 0.6)), 4);
          if (t > 0.74 && !h.smoke) { h.smoke = true; dust(bx, y - 50, 6, [70, 66, 66], 40); for (let i = 0; i < 6; i++) { const a = rand() * TAU; spawnP({ shape: 'px', x: bx, y, vx: Math.cos(a) * 220, vy: Math.sin(a) * 160 - 60, vz: 80, gravity: 380, size: 5, size1: 4, stops: [[0, [130, 124, 118], 1], [1, [130, 124, 118], 0]], add: false, life: 0.5 }); } }
        });
        // Confusion: yellow and purple marks circle the struck head.
        live(0.9, (h, t, dt, g) => { for (let i = 0; i < 4; i++) { const a = h.age * 7 + i * 1.571; star4(g.top, x + Math.cos(a) * 18, y - 52 + Math.sin(a) * 6, 5, i % 2 ? 0xffe14a : 0xb478ff, 0.95 * (1 - t * 0.3)); } });
        // Floor marks under the struck body (not in the gap in front of it), 2026-12-13.
        addDecal({ x, y: groundY + 8, kind: 'scorch', radius: 46, pal: 'fire', life: 6 });
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 54, pal: 'earth', life: 6 });
        pebbles(x, groundY + 8, 8, 80, [112, 96, 84], 4);
      }
    },

    // ------------------------------------------------------------------ Focus Punch
    focusPunch: {
      cast({ follow, angle = 0, windup = 0.7 }) {
        // Short orange sparks crowd round the still body, more of them as it focuses; the ground lights white at the end.
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fistX = at.x - Math.cos(angle) * 16, fistY = at.y - Math.sin(angle) * 16 - 4;
          g.part?.("martial", "drive", t, fistX, fistY, {rotation: angle, scale: 0.64, tint: 0xffdc9a});
          g.part?.("martial", "focus-lines", t, fistX, fistY, {scale: 1.18 - 0.54 * t});
          h.acc = (h.acc ?? 0) + dt; const every = 0.09 - 0.07 * t;
          while (h.acc >= every) { h.acc -= every; const a = rand() * TAU; spawnP({ shape: 'streak', x: at.x + Math.cos(a) * 34, y: at.y + Math.sin(a) * 30, vx: -Math.cos(a) * 60, vy: -Math.sin(a) * 60 - 20, size: 6, size1: 1, rot: a, pal: 'fire', add: true, life: 0.2 }); }
          if (t > 0.8) (g.under ?? g.add).ellipse(at.x, at.footY + 2, 30, 11).fill({ color: 0xffffff, alpha: 0.7 * (t - 0.8) / 0.2 });
          if (!h.mark) { h.mark = true; h.sx = at.x; h.sy = at.footY; }
          if (t > 0.9 && !h.cracked) { h.cracked = true; addDecal({ x: h.sx, y: h.sy + 6, kind: 'crack', radius: 16, pal: 'earth', life: 3.2 }); }
        });
      },
      release({ follow, angle = 0 }) {
        const at = follow?.(); if (at) live(0.2, (h, t, dt, g) => g.top.ellipse(at.x, at.y, 22, 30).fill({ color: 0xfff0a0, alpha: 0.5 * (1 - t) }));
        trail(follow, angle, [255, 236, 150], { life: 0.4, every: 0.01, spread: 30, size: 11 });
      },
      hit({ x, y, groundY, angle = 0 }) {
        live(0.22, (h, t, dt, g) => { g.add.circle(x, y, 74).fill({ color: 0xffffff, alpha: 0.4 * (1 - t) }); g.add.circle(x, y, 44).fill({ color: 0xffffff, alpha: 0.5 * (1 - t) }); });
        live(0.45, (h, t, dt, g) => {
          if (!g.part?.("martial", "thrust-flare", t, x + Math.cos(angle) * 16, y + Math.sin(angle) * 16, {rotation: angle, scaleX: 1.32, scaleY: 1 - 0.7 * t, alpha: 1 - t})) {
            spiky(g.top, x, y, 66 * (0.6 + 0.4 * Math.min(1, t / 0.2)), 10, 0xff8a1c, 1 - t * 0.7, h.seed); spiky(g.add, x, y, 36, 10, 0xffe9a0, 1 - t, h.seed + 0.5);
          }
          groundRing(g.under ?? g.top, x, groundY + 4, 40 + 76 * t, 0xc8a878, 0.95 * (1 - t), 6);
          groundRing(g.under ?? g.top, x, groundY + 4, 24 + 60 * t, 0xe8d4a8, 0.7 * (1 - t), 3);
          const pulse = Math.min(2, Math.floor(h.age / 0.07));
          if (pulse !== h.pulse) { h.pulse = pulse; const bx = x + Math.cos(angle) * 22, by = y + Math.sin(angle) * 14; for (let i = 0; i < 9; i++) { const a = angle + (rand() - 0.5) * 0.45; spawnP({ shape: 'streak', x: bx, y: by, vx: Math.cos(a) * (460 + rand() * 360), vy: Math.sin(a) * (460 + rand() * 360), size: 8, size1: 1, stretch: 2.8, rot: a, pal: 'fire', add: true, life: 0.22 + rand() * 0.08 }); } }
        });
        pebbles(x, groundY + 8, 5, 60, [120, 110, 100], 1.2);
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Drain Punch
    drainPunch: {
      cast({ follow, angle = 0 }) { this.orb(follow, angle, 0.14); },
      release({ follow, angle = 0 }) { this.orb(follow, angle, 0.6, true); comet(follow, 0x38c85a, 0xc8ffd0, { life: 0.4, long: 120, wide: 14 }); },
      orb(follow, angle, life, untilEnd = false) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        live(life, (h, t, dt, g) => { const at = follow?.(); if (!at) { if (untilEnd) h.age = h.life; return; } if (g.part?.("martial", "return-seed", t, at.x + 20 * Math.cos(angle), at.y + 20 * Math.sin(angle), {rotation: angle, scale: 0.61})) return;
        g.top.circle(at.x + c * 20, at.y, 12).fill({ color: 0x4cd86a, alpha: 0.9 }); g.add.circle(at.x + c * 20, at.y, 6).fill({ color: 0xe8ffe8, alpha: 0.95 }); });
      },
      hit({ x, y, groundY, caster = null }) {
        // A green spiky burst, then a ring of thin green needles; a pale ring on the ground.
        live(0.36, (h, t, dt, g) => {
          spiky(g.top, x, y, 52 * (0.7 + 0.3 * Math.min(1, t / 0.2)), 10, 0x38c85a, 0.95 * (1 - t * 0.5), h.seed); spiky(g.top, x, y, 28, 10, 0xc8ffd0, 0.95 * (1 - t), h.seed + 0.5);
          if (t > 0.6) { const k = (t - 0.6) / 0.4; for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + h.seed; g.top.poly([x + Math.cos(a) * 34, y + Math.sin(a) * 30, x + Math.cos(a + 0.035) * 108, y + Math.sin(a + 0.035) * 94, x + Math.cos(a - 0.035) * 108, y + Math.sin(a - 0.035) * 94]).fill({ color: 0x4cd86a, alpha: 0.9 * (1 - k) }); } }
          groundRing(g.under ?? g.top, x, groundY + 4, 30 + 60 * t, 0xd8c8a8, 0.85 * (1 - t), 3);
        });
        dust(x, groundY + 2, 3, [150, 120, 90]);
        // Thick green tendrils run from the target into the striker for half a second; then green rings spiral up it.
        live(1.5, (h, t, dt, g) => {
          const to = caster?.(); if (!to) return;
          if (t > 0.25 && t < 0.62) {
            const k = (t - 0.25) / 0.37;
            for (let j = 0; j < 3; j++) {
              const progress = Math.min(1, Math.max(0, k * 1.38 - j * 0.18));
              const lift = Math.sin(progress * Math.PI) * (14 + 11 * j);
              const heading = Math.atan2(to.y - y, to.x - x);
              if (g.part?.("martial", "return-seed", progress, x + (to.x - x) * progress, y + (to.y - y) * progress - lift, {rotation: heading, scale: 0.46, alpha: Math.sin(Math.PI * progress) ** 0.45})) continue;
              const pts = [], back = [], off = (j - 1) * 12;
              for (let i = 0; i <= 8; i++) { const f = i / 8, px0 = x + (to.x - x) * f, py0 = y + off * (1 - f) + (to.y - y) * f + Math.sin(f * 6 + h.age * 16 + j * 2) * 7; pts.push(px0, py0 - 4); back.unshift(px0, py0 + 4); }
              g.top.poly([...pts, ...back]).fill({ color: j === 1 ? 0x8af0a0 : 0x38c85a, alpha: 0.9 * Math.sin(Math.PI * k) });
            }
          }
          if (t > 0.66) { const k = (t - 0.66) / 0.34; for (let i = 0; i < 3; i++) { const yy = to.y + 34 - 70 * Math.min(1, k * 1.5) - i * 14; groundRing(g.under ?? g.top, to.x, yy, 26, i % 2 ? 0xc8ffd0 : 0x38c85a, 0.95 * (1 - k), 4); } g.add.ellipse(to.x, to.y, 24, 34).fill({ color: 0xc8ffd0, alpha: 0.5 * (1 - k) }); }
        });
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Force Palm
    forcePalm: {
      cast({ follow, angle = 0, windup = 0.15 }) { this.orb(follow, angle, Math.max(0.14, windup)); },
      release({ follow, angle = 0 }) {
        this.orb(follow, angle, 0.45, true);
        const c = Math.cos(angle), s = Math.sin(angle);
        const mistStops = [[0, [156, 206, 255], 0.52], [0.55, [120, 178, 255], 0.36], [1, [120, 178, 255], 0]];
        const streakStops = [[0, [215, 236, 255], 0.72], [1, [110, 174, 255], 0]];
        // Soft wispy pale-blue mist behind the gliding body; fades quickly once contact lands.
        live(0.5, (h, t, dt) => {
          const at = follow?.();
          if (!at) { h.age = h.life; return; }
          if (h.px !== undefined && Math.hypot(at.x - h.px, at.y - h.py) < 1) return;
          h.px = at.x; h.py = at.y;
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.012) {
            h.acc -= 0.012;
            const spread = (rand() - 0.5) * 26;
            spawnP({ shape: 'pxpuff', x: at.x - c * (10 + rand() * 18), y: at.y + spread * 0.65, vx: -c * (35 + rand() * 55), vy: (rand() - 0.5) * 18 - 6,
              size: 10 + rand() * 5, size1: 18 + rand() * 6, stops: mistStops, add: false, drag: 0.9, life: 0.16 + rand() * 0.08 });
            spawnP({ shape: 'streak', x: at.x - c * 14, y: at.y + spread, vx: -c * 110, vy: -s * 110,
              size: 6, size1: 1.5, stretch: 2.4, rot: angle + Math.PI, stops: streakStops, add: true, life: 0.12 + rand() * 0.05 });
          }
        });
      },
      orb(follow, angle, life, untilEnd = false) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        live(life, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) { if (untilEnd) h.age = h.life; return; }
          const r = 8 + 3 * Math.min(1, t * 1.5);
          if (g.part?.("martial", "palm-pulse", t, at.x + Math.cos(angle) * 24, at.y + Math.sin(angle) * 24, {scale: 0.64, rotation: angle})) return;
          g.top.circle(at.x + c * 22, at.y - 2, r).fill({ color: 0x5ca8ff, alpha: 0.68 });
          g.add.circle(at.x + c * 22, at.y - 2, r * 0.52).fill({ color: 0xffffff, alpha: 0.92 });
        });
      },
      hit({ x, y, groundY, angle = 0, follow = null }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        // Post-impact white-blue flash, compact palm glow, and expanding pale-blue ground ripple + wash.
        live(0.42, (h, t, dt, g) => {
          const at = follow?.() ?? { x, y };
          const post = Math.max(0, h.age - 0.06);
          // Bright white-blue flash right after the ink impact frame clears.
          if (post < 0.14) {
            const fk = 1 - post / 0.14;
            g.add.circle(x - c * 4, y - 2, 22 + 26 * (1 - fk)).fill({ color: 0xd8ecff, alpha: 0.72 * fk });
            g.add.circle(x - c * 4, y - 2, 14 + 14 * (1 - fk)).fill({ color: 0xffffff, alpha: 0.92 * fk });
          }
          // Compact blue palm light held briefly on the contact side.
          if (post < 0.24) {
            const pk = 1 - post / 0.24;
            g.top.circle(x - c * 14, y - 2, 13 + 3 * pk).fill({ color: 0x5ea6ff, alpha: 0.78 * pk });
            g.add.circle(x - c * 14, y - 2, 7 + 2 * pk).fill({ color: 0xffffff, alpha: 0.92 * pk });
          }
          // Expanding organic pale-blue ground shockwave ripple + soft translucent energy wash over target.
          const rk = Math.min(1, post / 0.34);
          const fade = rk < 0.65 ? 1 : 1 - (rk - 0.65) / 0.35;
          const rx = x;
          const rOut = 22 + 56 * rk;
          g.part?.("martial", "palm-pulse", rk, x + Math.cos(angle) * 19 * rk, y + Math.sin(angle) * 19 * rk, {scale: 0.6 + rk * 0.7, rotation: angle, alpha: fade});
          (g.under ?? g.top).ellipse(rx, groundY + 4, rOut, rOut * 0.42).fill({ color: 0x7cb8ff, alpha: 0.16 * fade });
          groundRing(g.under ?? g.top, rx, groundY + 4, rOut, 0x5ca8ff, 0.85 * fade, 4.5 - 2 * rk);
          groundRing(g.under ?? g.top, rx, groundY + 4, 14 + 42 * rk, 0xc4e2ff, 0.65 * fade, 2.5);
          if (rk < 0.75) {
            const wk = 1 - rk / 0.75;
            g.add.ellipse(at.x, at.y - 2, 26 + 10 * rk, 28 + 8 * rk).fill({ color: 0x8ec4ff, alpha: 0.34 * wk });
          }
        });
        // Short horizontal pushback skid streak on the ground that fades cleanly.
        live(0.95, (h, t, dt, g) => {
          const fade = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
          const sx = x - c * 14, ex = x + c * 34;
          (g.under ?? g.top).poly([sx, groundY + 5, ex, groundY + 6, ex, groundY + 10, sx, groundY + 9]).fill({ color: 0x5c4632, alpha: 0.42 * fade });
          (g.under ?? g.top).poly([sx + c * 6, groundY + 7, ex - c * 4, groundY + 7, ex - c * 4, groundY + 9, sx + c * 6, groundY + 9]).fill({ color: 0x2c2016, alpha: 0.38 * fade });
        });
        // Paralysis: the struck body flickers yellow-white as it slides off, with jagged bolts tracking its real position.
        const bolt = [-13, -3, -2, -7, -1, -2, 13, -6, 3, 4, 1, -1, -9, 6];
        live(0.88, (h, t, dt, g) => {
          const at = follow?.() ?? { x: x + c * 36, y };
          const fade = 1 - t * 0.35;
          if (Math.floor(h.age / 0.065) % 2 === 0) g.top.ellipse(at.x, at.y, 24, 28).fill({ color: 0xfff2a0, alpha: 0.42 * fade });
          for (let i = 0; i < 3; i++) {
            const a = h.seed + i * 2.1 + Math.floor(h.age / 0.09) * 1.7;
            const bx = at.x + Math.cos(a) * 22, by = at.y + Math.sin(a) * 22;
            const ca = Math.cos(a * 3), sa = Math.sin(a * 3), pts = [];
            for (let j = 0; j < bolt.length; j += 2) pts.push(bx + bolt[j] * ca - bolt[j + 1] * sa, by + bolt[j] * sa + bolt[j + 1] * ca);
            g.top.poly(pts).fill({ color: 0xffd81e, alpha: fade });
          }
        });
        dust(x + c * 16, groundY + 2, 4, [176, 150, 118], 75);
        dizzy(x + c * 28, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Hammer Arm
    hammerArm: {
      // The giant fist and forearm, drawn from its elbow at `tilt` (0 = upright): a narrow forearm with a
      // yellow cuff under a wide fist with four knuckles and a thumb.
      arm(g, ex, ey, tilt, scale, alpha = 1) {
        if (!g || alpha <= 0.02 || scale <= 0.05) return;
        const heading = tilt - Math.PI / 2;
        if (g.part?.("martial", "fist-arm", 0.4, ex + Math.cos(heading) * 88 * scale, ey + Math.sin(heading) * 88 * scale, {rotation: heading, scaleX: 1.18 * scale, scaleY: 1.75 * scale, alpha})) return;
        g = g.top;
        const ux = Math.sin(tilt), uy = -Math.cos(tilt), vx = Math.cos(tilt), vy = Math.sin(tilt), w = 26 * scale, len = 130 * scale;
        const quad = (a0, a1, h0, h1, color) => g.poly([ex + ux * a0 + vx * h0, ey + uy * a0 + vy * h0, ex + ux * a1 + vx * h0, ey + uy * a1 + vy * h0, ex + ux * a1 + vx * h1, ey + uy * a1 + vy * h1, ex + ux * a0 + vx * h1, ey + uy * a0 + vy * h1]).fill({ color, alpha });
        quad(-3, len * 0.6, -w * 0.62 - 3, w * 0.62 + 3, 0x4a1410);                 // forearm outline
        quad(len * 0.52, len + 4, -w * 1.2 - 3, w * 1.2 + 3, 0x4a1410);             // fist outline
        quad(0, len * 0.56, -w * 0.62, w * 0.62, 0xd83c18);                         // forearm
        quad(0, len * 0.56, -w * 0.62, -w * 0.2, 0xf06a34);                         // forearm light
        quad(len * 0.4, len * 0.52, -w * 0.78, w * 0.78, 0xffd24a);                 // cuff
        quad(len * 0.55, len * 0.92, -w * 1.2, w * 1.2, 0xf05a26);                  // fist
        quad(len * 0.6, len * 0.88, -w * 1.1, -w * 0.5, 0xffa066);                  // fist light
        for (let i = 0; i < 4; i++) quad(len * 0.9, len, -w * 1.2 + i * w * 0.6 + 1.5, -w * 1.2 + (i + 1) * w * 0.6 - 1.5, 0xf05a26); // knuckles
        quad(len * 0.58, len * 0.76, w * 0.7, w * 1.5, 0xd83c18);                   // thumb
      },
      shadow(g, x, y, wide = 34) { (g.under ?? g.top).ellipse(x, y, wide, wide * 0.32).fill({ color: 0x1a1210, alpha: 0.34 }); },
      cast({ follow, windup = 0.3 }) {
        // A red line shoots up from the raised hand, then the arm grows out of it.
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          this.shadow(g, at.x, at.footY + 4, 20 + 14 * t);
          if (t < 0.3) g.top.rect(at.x - 1.5, at.y - 50 - 140 * (t / 0.3), 3, 140 * (t / 0.3)).fill({ color: 0xe0461c, alpha: 0.9 });
          else this.arm(g, at.x, at.y - 44, 0, (t - 0.3) / 0.7);
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        // Carried upright on the walk in; once it stands at the target it leans back, then swings down in an arc.
        live(2, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          if (h.lx !== undefined && Math.abs(at.x - h.lx) + Math.abs(at.y - h.ly) < 0.4) h.still = (h.still ?? 0) + dt; else if (h.arrived === undefined) h.still = 0;
          h.lx = at.x; h.ly = at.y;
          if (h.arrived === undefined && (h.still ?? 0) > 0.04) h.arrived = h.age;
          const since = h.arrived === undefined ? -1 : h.age - h.arrived;
          const tilt = since < 0 ? 0 : since < 0.28 ? -c * 0.8 * (since / 0.28) : c * (-0.8 + 2.3 * Math.min(1, Math.pow((since - 0.28) / 0.3, 2)));
          this.shadow(g, at.x + Math.sin(tilt) * 70, at.footY + 4, 36);
          this.arm(g, at.x, at.y - 44, Math.atan2(Math.cos(angle) * Math.sin(tilt * c), Math.cos(tilt) - Math.sin(angle) * Math.sin(tilt * c)), 1);
          if (since > 0.28) for (let i = 0; i < 7; i++) { const a = c * (-0.8 + 2.3 * Math.min(1, Math.pow((since - 0.28) / 0.3, 2)) * (i / 6)); g.add.circle(at.x + Math.sin(a) * 136, at.y - 44 - Math.cos(a) * 136, 4).fill({ color: 0xff9a2c, alpha: 0.85 }); }
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1, ex = x - Math.cos(angle) * 110, ey = y - Math.sin(angle) * 110;
        whiteBloom(x, y, 26, 60, 0.12);
        // The arm lies flat on the target for a third of a second; an orange ring and dust under it.
        live(0.42, (h, t, dt, g) => {
          const fade = t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;
          this.shadow(g, x, groundY + 6, 60);
          this.arm(g, ex, ey, angle + Math.PI / 2, 1, fade);
          spiky(g.add, x, y, 40 * (1 - t), 8, 0xff9a2c, Math.max(0, 1 - t * 2.5), h.seed);
          groundRing(g.under ?? g.top, x, groundY + 4, 30 + 46 * Math.min(1, t / 0.6), 0xff8a1c, 0.9 * (1 - Math.min(1, t / 0.6)), 4);
        });
        dust(x, groundY, 9, [150, 150, 150], 110);
        sparks(x, groundY - 10, -Math.PI / 2, 12, 'fire', 300, 2.4);
        pebbles(x, groundY + 8, 14, 130, [120, 104, 88], 5, 6);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 62, pal: 'earth', life: 6 });
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Aura Sphere
    auraSphere: {
      cast({ follow, angle = 0, windup = 0.6 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const ox = at.x + c * 22, oy = at.y - 10 + s * 10;
          const r = 9 + 10 * t;
          if (g.part?.("martial", "aura-core", (h.age * 3) % 1, ox, oy, {scale: r / 24})) return;
          g.top.circle(ox, oy, r + 2).fill({ color: 0x1b4ec4, alpha: 0.85 });
          g.top.circle(ox, oy, r).fill({ color: 0x4ca2ff, alpha: 0.95 });
          g.add.circle(ox - 2, oy - 2, r * 0.55).fill({ color: 0xdcf4ff, alpha: 0.95 });
          g.add.circle(ox - 3, oy - 3, r * 0.28).fill({ color: 0xffffff, alpha: 1 });
          const pulse = (h.age % 0.2) / 0.2;
          if (pulse < 0.72) {
            const pr = r + 3 + 16 * (pulse / 0.72);
            g.top.circle(ox, oy, pr).stroke({ color: 0x5c7ea8, width: 2.5, alpha: 0.8 * (1 - pulse / 0.72) });
          }
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        const at0 = follow?.();
        if (!at0) return;
        const ox = at0.x + c * 22, oy = at0.y - 10 + s * 10;
        // Muzzle blue spiky burst + expanding grey-blue ring + lingering white steam puff.
        live(0.46, (h, t, dt, g) => {
          if (h.age < 0.16) {
            const k = 1 - h.age / 0.16;
            spiky(g.top, ox, oy, 32 * (0.7 + 0.4 * (1 - k)), 9, 0x3b86ff, 0.92 * k, h.seed);
            spiky(g.add, ox, oy, 18 * k, 9, 0xe4f6ff, 0.95 * k, h.seed);
          }
          if (h.age < 0.28) {
            const rk = h.age / 0.28;
            g.top.circle(ox, oy, 20 + 64 * rk).stroke({ color: 0x6280a0, width: 3.5 - 2 * rk, alpha: 0.85 * (1 - rk) });
          }
          const pk = 1 - t;
          g.top.circle(ox - c * 4, oy - 2, 13 + 5 * t).fill({ color: 0xffffff, alpha: 0.65 * pk });
          g.top.circle(ox + c * 4, oy - 6, 9 + 4 * t).fill({ color: 0xdcf0ff, alpha: 0.5 * pk });
        });
      },
      projectile({ follow, angle = 0, life = 1.4 }) {
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const a = at.angle ?? angle, c = Math.cos(a), s = Math.sin(a);
          // Tapered 5-segment conical blue tail behind the flying sphere.
          for (let i = 5; i >= 1; i--) {
            const f = i / 5;
            const tx = at.x - c * (14 * i), ty = at.y - s * (14 * i);
            const rr = 15 * (1 - f * 0.62);
            g.top.circle(tx, ty, rr).fill({ color: i > 3 ? 0x2256b8 : 0x3f88f0, alpha: 0.78 * (1 - f * 0.55) });
          }
          if (g.part?.("martial", "aura-core", (h.age * 5) % 1, at.x, at.y, {rotation: a, scale: 0.76})) return;
          g.top.circle(at.x, at.y, 18).fill({ color: 0x1d52c8, alpha: 0.95 });
          g.top.circle(at.x, at.y, 15).fill({ color: 0x4ca6ff, alpha: 0.98 });
          g.add.circle(at.x - 2, at.y - 2, 9).fill({ color: 0xd6f2ff, alpha: 0.95 });
          g.add.circle(at.x - 3, at.y - 3, 4.5).fill({ color: 0xffffff, alpha: 1 });
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        // Post-HS blue gear-sun disc expanding into a 12-point radiant starburst inside double rings + wide blue ground ellipse.
        live(0.56, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          const k = Math.min(1, post / 0.46);
          const fade = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
          const rDisc = 24 + 34 * Math.min(1, k * 1.45);
          // Expanding flat blue ground shockwave ellipse.
          groundRing(g.under ?? g.top, x, groundY + 4, 28 + 90 * k, 0x3e78cc, 0.88 * fade, 5 - 2 * k);
          groundRing(g.under ?? g.top, x, groundY + 4, 18 + 62 * k, 0x9ecaff, 0.55 * fade, 2.5);
          // Blue disc with white rim and 12-pointed radiant starburst inside.
          if (g.part?.("martial", "aura-burst", k, x, y, {rotation: angle, scale: 1.05 + 0.2 * k, alpha: fade})) return;
          g.top.circle(x, y, rDisc + 3).stroke({ color: 0x2b5088, width: 3, alpha: 0.85 * fade });
          g.top.circle(x, y, rDisc).fill({ color: 0x3574e0, alpha: 0.72 * fade }).stroke({ color: 0xffffff, width: 3.5, alpha: 0.9 * fade });
          spiky(g.add, x, y, rDisc * (0.58 + 0.38 * Math.min(1, k * 1.6)), 12, 0xbce6ff, 0.9 * fade, 0.15);
          g.add.circle(x, y, rDisc * (0.42 - 0.18 * k)).fill({ color: 0xffffff, alpha: 0.95 * fade });
          // Outer short gear ticks in early phase.
          if (k < 0.55) {
            const gk = 1 - k / 0.55;
            for (let i = 0; i < 12; i++) {
              const a = (i / 12) * TAU;
              g.top.poly([
                x + Math.cos(a - 0.07) * rDisc, y + Math.sin(a - 0.07) * rDisc,
                x + Math.cos(a) * (rDisc + 8), y + Math.sin(a) * (rDisc + 8),
                x + Math.cos(a + 0.07) * rDisc, y + Math.sin(a + 0.07) * rDisc
              ]).fill({ color: 0xffffff, alpha: 0.9 * gk });
            }
          }
        });
        // Brief ground scuff mark that fades in 0.45 s.
        live(0.45, (h, t, dt, g) => {
          (g.under ?? g.top).ellipse(x, groundY + 6, 18, 7).fill({ color: 0x7c6650, alpha: 0.38 * (1 - t) });
        });
        dizzy(x + c * 18, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Focus Blast
    focusBlast: {
      cast({ follow, angle = 0, windup = 0.36 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const ox = at.x + c * 24, oy = at.y - 4 + s * 10;
          const r = 10 + 14 * t;
          if (g.part?.("martial", "focus-core", (h.age * 3) % 1, ox, oy, {scale: r / 24})) return;
          spiky(g.top, ox, oy, r * 1.35, 11, 0xd84610, 0.9, h.age * 12);
          g.top.circle(ox, oy, r).fill({ color: 0xff821c, alpha: 0.95 });
          g.add.circle(ox, oy, r * 0.56).fill({ color: 0xfff0b0, alpha: 0.98 });
          // Energy flaring backward from caster.
          if (Math.floor(h.age * 30) % 2 === 0) {
            spiky(g.add, at.x - c * 14, at.y - 8, 16 * (0.6 + 0.4 * t), 7, 0xff9a28, 0.72, h.age * 16);
          }
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.(); if (!at0) return;
        const c = Math.cos(angle), s = Math.sin(angle), nx = -s, ny = c;
        const ox = at0.x + c * 22, oy = at0.y - 4 + s * 10;
        // Perpendicular sonic-boom launch rings.
        live(0.32, (h, t, dt, g) => {
          const fade = 1 - t;
          for (let rIdx = 0; rIdx < 2; rIdx++) {
            const dist = 8 + rIdx * 18 + t * 14;
            const rx = ox + c * dist, ry = oy + s * dist;
            const ryLen = (24 + rIdx * 10) * (0.7 + 0.65 * t), rxLen = ryLen * 0.34;
            const pts = [];
            for (let i = 0; i <= 16; i++) {
              const a = (i / 16) * TAU;
              pts.push(rx + c * Math.cos(a) * rxLen + nx * Math.sin(a) * ryLen, ry + s * Math.cos(a) * rxLen + ny * Math.sin(a) * ryLen);
            }
            g.top.poly(pts).stroke({ color: rIdx === 0 ? 0xffb454 : 0xffe0a4, width: 3 - rIdx, alpha: 0.82 * fade });
          }
        });
      },
      projectile({ follow, angle = 0, life = 1.4 }) {
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const a = at.angle ?? angle, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c;
          // Fiery tapered orange tail + trailing sonic ring perpendicular to flight.
          const tailLen = 58 + 8 * Math.sin(h.age * 45);
          g.top.poly([
            at.x + nx * 16, at.y + ny * 16,
            at.x + c * 14, at.y + s * 14,
            at.x - nx * 16, at.y - ny * 16,
            at.x - c * tailLen, at.y - s * tailLen
          ]).fill({ color: 0xe64810, alpha: 0.85 });
          g.add.poly([
            at.x + nx * 9, at.y + ny * 9,
            at.x - nx * 9, at.y - ny * 9,
            at.x - c * (tailLen * 0.72), at.y - s * (tailLen * 0.72)
          ]).fill({ color: 0xffb838, alpha: 0.88 });
          // Sonic ring trailing behind sphere.
          const rx = at.x - c * 18, ry = at.y - s * 18;
          const pts = [];
          for (let i = 0; i <= 14; i++) {
            const p = (i / 14) * TAU;
            pts.push(rx + c * Math.cos(p) * 10 + nx * Math.sin(p) * 32, ry + s * Math.cos(p) * 10 + ny * Math.sin(p) * 32);
          }
          g.top.poly(pts).stroke({ color: 0xffd288, width: 2.5, alpha: 0.72 });
          // Spiky fiery core sphere.
          if (g.part?.("martial", "focus-core", (h.age * 5) % 1, at.x, at.y, {rotation: a, scale: 1.02})) return;
          spiky(g.top, at.x, at.y, 26, 12, 0xd93c0a, 0.95, h.age * 18);
          g.top.circle(at.x, at.y, 19).fill({ color: 0xff7a18, alpha: 0.98 });
          g.add.circle(at.x, at.y, 11).fill({ color: 0xfff4c2, alpha: 0.98 });
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        // Post-HS: orange sphere engulfs target -> giant 11-point spiky orange starburst -> warm smoke & scattered pebbles.
        live(0.62, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          if (post < 0.18) {
            const ek = post / 0.18;
            if (g.part?.("martial", "focus-core", ek, x, y, {scale: 1.1 + ek * 0.32})) return;
            spiky(g.top, x, y, 36 + 18 * ek, 12, 0xe84810, 0.94, h.seed);
            g.top.circle(x, y, 28 + 10 * ek).fill({ color: 0xff841c, alpha: 0.92 });
            g.add.circle(x, y, 16 + 8 * ek).fill({ color: 0xffffff, alpha: 0.96 });
            g.top.ellipse(x - c * 22, y, 11, 34 + 10 * ek).stroke({ color: 0xffc878, width: 3, alpha: 0.85 });
          } else {
            const bk = Math.min(1, (post - 0.18) / 0.38);
            const fade = bk < 0.55 ? 1 : 1 - (bk - 0.55) / 0.45;
            const rBurst = 56 + 44 * Math.min(1, bk * 1.4);
            if (g.part?.("martial", "hit-petals", bk, x, y, {rotation: angle, scale: 1.7, alpha: fade})) return;
            spiky(g.top, x, y, rBurst + 5, 11, 0x6a1a08, 0.92 * fade, h.seed);
            spiky(g.top, x, y, rBurst, 11, bk < 0.6 ? 0xff6e18 : 0xb8764c, 0.94 * fade, h.seed);
            spiky(g.add, x, y, rBurst * 0.62, 11, 0xffe49c, 0.9 * fade, h.seed);
            g.add.circle(x, y, 20 * (1 - bk * 0.7)).fill({ color: 0xffffff, alpha: 0.9 * fade });
          }
        });
        dust(x, groundY + 2, 8, [138, 124, 112], 125);
        pebbles(x, groundY + 6, 16, 130, [96, 88, 82], 4.5, 6);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 42, pal: 'earth', life: 4.5 });
        dizzy(x, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Bulk Up
    bulkUp: {
      // Organic roaring flame arm-pillar rising from (bx, by) on side `side` (-1 left, +1 right), flexing then shooting up & tapering off.
      flexArm(g, bx, by, side, flex, liftOff, scale, alpha, age) {
        if (!g || alpha <= 0.02 || scale <= 0.05) return;
        const flick = Math.sin(age * 42 + side * 2) * 3;
        const baseY = by - liftOff * 28;
        const h = (56 + 68 * (1 - flex)) * scale * (1 - liftOff * 0.25);
        const w = (15 - liftOff * 5) * scale;
        const bend = side * (16 * flex) * scale;
        if (g.part?.("martial", "charge-column", (age * 3) % 1, bx + bend * 0.5, baseY - h * 0.31, {flip: side, scaleX: w / 24, scaleY: h / 90, alpha})) return;
        const pts = [
          bx - w * 1.15, baseY,
          bx - w * 0.72 + bend * 0.4 + flick * 0.4, baseY - h * 0.42,
          bx - w * 0.95 + bend - flick * 0.5, baseY - h * 0.76,
          bx - w * 0.55 + bend, baseY - h * 0.96,
          bx + bend * 0.9 + flick * 0.3, baseY - h * 1.06,
          bx + w * 0.55 + bend, baseY - h * 0.94,
          bx + w * 0.92 + bend * 0.5 + flick * 0.5, baseY - h * 0.72,
          bx + w * 0.72 + bend * 0.2 - flick * 0.4, baseY - h * 0.42,
          bx + w * 1.15, baseY
        ];
        g.top.poly(pts).fill({ color: 0x9c2808, alpha });
        const inner = [
          bx - w * 0.78, baseY - 2,
          bx - w * 0.45 + bend * 0.4, baseY - h * 0.42,
          bx - w * 0.58 + bend, baseY - h * 0.78,
          bx + bend * 0.9, baseY - h * 0.98,
          bx + w * 0.55 + bend * 0.6, baseY - h * 0.74,
          bx + w * 0.45 + bend * 0.2, baseY - h * 0.42,
          bx + w * 0.78, baseY - 2
        ];
        g.top.poly(inner).fill({ color: 0xff7a18, alpha });
        g.add.poly([bx - w * 0.26 + bend * 0.4, baseY - h * 0.14, bx + bend * 0.9, baseY - h * 0.92, bx + w * 0.26 + bend * 0.4, baseY - h * 0.14]).fill({ color: 0xfff0a0, alpha: alpha * 0.9 });
        // Wide flared fiery base crown at the foot of the pillar (dissolves cleanly as pillar lifts off).
        if (liftOff < 0.7) {
          const bf = (1 - liftOff / 0.7) * alpha;
          flameSpike(g.top, bx, by + 3, 30 * scale, 22 * scale, 0xd83c08, bf * 0.95, side * 5 + flick * 0.5);
          flameSpike(g.top, bx - side * 8, by + 4, 22 * scale, 14 * scale, 0xff7a18, bf * 0.9, -side * 3);
          flameSpike(g.add, bx, by + 3, 18 * scale, 11 * scale, 0xffe478, bf * 0.88, side * 2);
        }
      },
      cast({ follow, windup = 0.42 }) {
        const dustStops = [[0, [218, 210, 198], 0.85], [0.6, [170, 162, 152], 0.55], [1, [140, 134, 126], 0]];
        live(Math.max(0.25, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          // Two rhythmic pumps: billowing grey-white dust-puff rings around feet + warm orange foot glow + pre-release shockwave.
          const pulse = (t * 2) % 1;
          const isSecond = t >= 0.5;
          const ringR = 24 + 44 * pulse;
          (g.under ?? g.top).ellipse(at.x, at.footY + 3, 24, 10).fill({ color: 0xff8a24, alpha: 0.32 + 0.25 * t });
          groundRing(g.under ?? g.top, at.x, at.footY + 3, ringR, isSecond ? 0xff9a38 : 0xe4dcd0, 0.92 * (1 - pulse * 0.55), 5.5 - 2 * pulse);
          groundRing(g.under ?? g.top, at.x, at.footY + 3, 14 + 34 * pulse, 0xb8aea2, 0.72 * (1 - pulse * 0.6), 3.5);
          // Billowing grey dust puffs emitted along the expanding foot ring on each pump.
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.045) {
            h.acc -= 0.045;
            for (let k = 0; k < 3; k++) {
              const a = rand() * TAU;
              spawnP({ shape: 'pxpuff', x: at.x + Math.cos(a) * (18 + 18 * pulse), y: at.footY + 2 + Math.sin(a) * 8,
                vx: Math.cos(a) * 55, vy: Math.sin(a) * 20 - 12, size: 9 + rand() * 5, size1: 15 + rand() * 5,
                stops: dustStops, add: false, drag: 0.88, life: 0.26 });
            }
          }
          // Prominent repeated bright orange starburst sparkles popping across the flexing body.
          const beat = Math.floor(h.age / 0.09);
          const frac = (h.age % 0.09) / 0.09;
          for (let i = 0; i < 3; i++) {
            const a = beat * 2.1 + i * 2.1;
            const sx = at.x + Math.cos(a) * 18, sy = at.y - 6 + Math.sin(a) * 16;
            const sr = (18 + 6 * t) * (1 - frac * 0.55);
            spiky(g.top, sx, sy, sr + 2, 8, 0xb83808, 0.88, a);
            spiky(g.add, sx, sy, sr, 8, 0xff9828, 0.96, a);
            g.add.circle(sx, sy, sr * 0.34).fill({ color: 0xffffff, alpha: 0.95 });
          }
        });
      },
      release({ follow }) {
        live(0.72, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const grow = Math.min(1, t / 0.14);
          const liftOff = t < 0.72 ? 0 : (t - 0.72) / 0.28;
          const fade = t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22;
          const flex = t < 0.2 ? 1 - t / 0.2 : 0;
          // Wide outer pale shockwave ring + jagged fiery orange ground crown under the caster.
          if (t < 0.55) {
            const sk = t / 0.55;
            groundRing(g.under ?? g.top, at.x, at.footY + 4, 48 + 56 * sk, 0xe8dfd0, 0.82 * (1 - sk), 4.5 - 2 * sk);
          }
          groundRing(g.under ?? g.top, at.x, at.footY + 3, 44 + 14 * Math.min(1, t * 2), 0xff7a18, 0.88 * fade, 4);
          // Jagged fiery crown teeth ring at ground level during eruption.
          if (t < 0.65) {
            const cf = 1 - t / 0.65;
            for (let i = 0; i < 8; i++) {
              const a = (i / 8) * TAU + 0.2;
              flameSpike(g.top, at.x + Math.cos(a) * 34, at.footY + 4 + Math.sin(a) * 14, 16 * cf, 7, 0xff6e14, 0.85 * cf, Math.cos(a) * 4);
            }
          }
          // Twin roaring orange flame arm-pillars flanking left and right, tapering upward on exit.
          this.flexArm(g, at.x - 36, at.footY + 2, -1, flex, liftOff, grow, 0.96 * fade, h.age);
          this.flexArm(g, at.x + 36, at.footY + 2, 1, flex, liftOff, grow, 0.96 * fade, h.age);
          // Multiple large starburst flashes across the body during early eruption.
          if (t < 0.5) {
            const sk = 1 - t / 0.5;
            const pulse = 0.75 + 0.25 * Math.sin(h.age * 48);
            spiky(g.add, at.x, at.y - 4, 28 * sk * pulse, 9, 0xff8a1c, 0.92 * sk, h.age * 14);
            spiky(g.add, at.x + 12, at.y - 16, 18 * sk * pulse, 8, 0xffb840, 0.88 * sk, h.age * 19 + 1);
            spiky(g.add, at.x - 10, at.y + 4, 16 * sk * pulse, 8, 0xff9828, 0.85 * sk, h.age * 17 + 2);
            star4(g.add, at.x, at.y - 4, 17 * sk, 0xffffff, 0.96 * sk);
          }
          // Brief pair of small dark dust flecks left at the two pillar bases as the flames vanish.
          if (t > 0.75) {
            const df = (1 - t) / 0.25;
            (g.under ?? g.top).ellipse(at.x - 36, at.footY + 3, 7, 3.5).fill({ color: 0x5c544a, alpha: 0.65 * df });
            (g.under ?? g.top).ellipse(at.x + 36, at.footY + 3, 7, 3.5).fill({ color: 0x5c544a, alpha: 0.65 * df });
          }
        });
      },
      hit() {}
    },

    // ------------------------------------------------------------------ Body Press
    bodyPress: {
      cast({ follow, windup = 0.22 }) {
        live(Math.max(0.12, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          groundRing(g.under ?? g.top, at.x, at.footY + 3, 24 + 10 * t, 0xb8a894, 0.65 * (1 - t * 0.4), 3);
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.();
        if (at0) {
          dust(at0.x, at0.footY + 2, 8, [148, 126, 102], 105);
          pebbles(at0.x, at0.footY + 6, 8, 56, [104, 92, 80], 4.5, 5);
          addDecal({ x: at0.x, y: at0.footY + 6, kind: 'crack', radius: 26, pal: 'earth', life: 4.5 });
        }
        const c = Math.cos(angle), s = Math.sin(angle);
        // Dark-grey elliptical shadow grows ahead on the ground underneath the diving body.
        live(0.65, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const k = Math.min(1, h.age / 0.42);
          g.part?.("martial", "floor-wave", k, at.x + c * 8, at.footY + 3 + s * 8,
            {layer: "under", scale: 0.86 - 0.32 * k, alpha: Math.sin(Math.PI * k) * 0.7});
          const sx = at.x + c * 22 * (1 - k * 0.5), sy = at.footY + 4;
          (g.under ?? g.top).ellipse(sx, sy, 22 + 24 * k, (22 + 24 * k) * 0.42).fill({ color: 0x262830, alpha: 0.48 * k });
        });
      },
      hit({ x, y, groundY }) {
        martialContact(x, y, 0.82);
        // Post-HS: white squash flash + 3 concentric white/beige expanding flat ground rings + beige dust cloud + flying pebbles.
        live(0.56, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          const k = Math.min(1, post / 0.48);
          const fade = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
          if (g.part?.("martial", "floor-wave", k, x, groundY + 3, {scale: 0.62 + 1.48 * k, alpha: fade, layer: "under"})) {
            g.part?.("martial", "dust-shear", k, x, groundY, {scale: 1.2, alpha: fade, layer: "under"});
            return;
          }
          if (post < 0.14) {
            const fk = 1 - post / 0.14;
            (g.under ?? g.add).ellipse(x, groundY, 44 + 20 * (1 - fk), 20 + 8 * (1 - fk)).fill({ color: 0xffffff, alpha: 0.92 * fk });
          }
          // Cream-beige central dust cloud + 3 concentric shockwave rings.
          (g.under ?? g.top).ellipse(x, groundY + 2, 26 + 38 * k, (26 + 38 * k) * 0.44).fill({ color: 0xf4ead8, alpha: 0.52 * fade });
          groundRing(g.under ?? g.top, x, groundY + 4, 24 + 84 * k, 0xffffff, 0.92 * fade, 4.5 - 2 * k);
          groundRing(g.under ?? g.top, x, groundY + 4, 16 + 64 * k, 0xd8cab8, 0.85 * fade, 3.5 - 1.5 * k);
          groundRing(g.under ?? g.top, x, groundY + 4, 10 + 44 * k, 0x9c8e7e, 0.7 * fade, 2.5);
        });
        dust(x, groundY + 2, 10, [224, 212, 192], 125);
        for (let i = 0; i < 10; i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'shard', x: x + Math.cos(a) * 14, y: groundY, vx: Math.cos(a) * (60 + rand() * 90), vy: Math.sin(a) * 35 - 40,
            vz: 120 + rand() * 110, gravity: 460, size: 5 + rand() * 4, size1: 3, rot: a, vrot: (rand() - 0.5) * 10,
            stops: [[0, [118, 96, 74], 0.95], [1, [92, 76, 58], 0]], add: false, life: 0.52 + rand() * 0.16 });
        }
        pebbles(x, groundY + 8, 14, 110, [110, 92, 74], 4.5, 6);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 48, pal: 'earth', life: 4.5 });
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Rock Smash
    rockSmash: {
      rockPoly(g, x, y, r, alpha = 1, layer = "top") {
        if (!g || alpha <= 0.02) return;
        if (g.part?.("martial", "stone", 0, x, y, {scale: r / 36, alpha, layer})) return;
        g = g[layer] ?? g.top;
        const pts = [x - r, y + r * 0.35, x - r * 0.84, y - r * 0.58, x - r * 0.14, y - r * 0.96, x + r * 0.72, y - r * 0.64, x + r, y + r * 0.26, x + r * 0.54, y + r * 0.72, x - r * 0.5, y + r * 0.72];
        g.poly(pts).fill({ color: 0x352e26, alpha });
        const inner = [x - r * 0.84, y + r * 0.26, x - r * 0.7, y - r * 0.46, x - r * 0.12, y - r * 0.8, x + r * 0.6, y - r * 0.52, x + r * 0.84, y + r * 0.2, x + r * 0.44, y + r * 0.56, x - r * 0.42, y + r * 0.56];
        g.poly(inner).fill({ color: 0x8d7e6a, alpha });
        g.poly([x - r * 0.64, y - r * 0.42, x - r * 0.1, y - r * 0.74, x + r * 0.5, y - r * 0.46, x, y - r * 0.1]).fill({ color: 0xc2b39c, alpha });
        g.poly([x - r * 0.4, y + r * 0.15, x + r * 0.38, y + r * 0.15, x + r * 0.42, y + r * 0.52, x - r * 0.38, y + r * 0.52]).fill({ color: 0x5c5042, alpha });
      },
      cast({ follow, angle = 0, windup = 0.3 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        // Growing spiky orange starburst held high above the raised fist.
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const sx = at.x + c * 6, sy = at.y - 46;
          const r = 12 + 20 * t;
          spiky(g.top, sx, sy, r + 4, 8, 0x7a2206, 0.94, h.seed);
          spiky(g.top, sx, sy, r, 8, 0xff841c, 0.96, h.seed);
          g.add.circle(sx, sy, r * 0.44).fill({ color: 0xfff4c0, alpha: 0.96 });
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.(); if (!at0) return;
        const c = Math.cos(angle), s = Math.sin(angle);
        const bx = at0.x + c * 40, by = at0.footY - 4 + s * 16;
        // Large faceted boulder erupts in front of caster, takes a fiery orange slam flash beneath it, and shatters.
        live(0.38, (h, t, dt, g) => {
          const shrink = t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5;
          this.rockPoly(g, bx, by - 16, 35 * shrink, 0.98 * Math.min(1, shrink * 1.45));
          if (t < 0.65) {
            const fk = 1 - t / 0.65;
            spiky(g.top, bx, by + 3, 38 * fk, 9, 0xd84610, 0.92 * fk, h.seed);
            spiky(g.add, bx, by + 3, 26 * fk, 9, 0xffb838, 0.95 * fk, h.seed);
            groundRing(g.under ?? g.top, bx, by + 5, 22 + 34 * (1 - fk), 0xff8c24, 0.78 * fk, 3.5);
          }
        });
        dust(bx, by + 4, 11, [164, 146, 124], 115);
        pebbles(bx, by + 6, 16, 108, [96, 84, 70], 4.5, 7);
        addDecal({ x: bx, y: by + 6, kind: 'crack', radius: 54, pal: 'earth', life: 4.5 });
      },
      projectile({ follow, angle = 0, life = 1.2 }) {
        const chunks = [
          { dx: 4, dy: -4, peak: 98, r: 17 },
          { dx: -24, dy: -10, peak: 76, r: 14.5 },
          { dx: 20, dy: 8, peak: 62, r: 13 },
          { dx: -12, dy: 12, peak: 46, r: 11.5 }
        ];
        const trailStops = [[0, [176, 162, 142], 0.65], [1, [150, 138, 122], 0]];
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const a = at.angle ?? angle, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c;
          const arcPhase = Math.sin(Math.min(1, h.age / 0.48) * Math.PI);
          for (const ch of chunks) {
            const gx = at.x + c * ch.dx + nx * ch.dy;
            const gy = (at.footY ?? (at.y + 12)) + s * ch.dx + ny * ch.dy;
            const lift = Math.max(6, ch.peak * arcPhase);
            // Crisp ground shadow directly under each high-arcing angular boulder.
            (g.under ?? g.top).ellipse(gx, gy + 4, ch.r * 1.05, ch.r * 0.42).fill({ color: 0x1e1a16, alpha: 0.45 });
            this.rockPoly(g, gx, gy - lift, ch.r, 0.98);
          }
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.04) {
            h.acc -= 0.04;
            spawnP({ shape: 'pxpuff', x: at.x - c * 12, y: (at.footY ?? at.y) - 68 * arcPhase, vx: -c * 30, vy: 12,
              size: 8, size1: 14, stops: trailStops, add: false, drag: 0.9, life: 0.22 });
          }
        });
      },
      hit({ x, y, groundY }) {
        // Bright warm yellow-orange impact starburst + bouncing rock chunks + persistent rubble piles & wide fissure.
        live(0.36, (h, t, dt, g) => {
          const fade = 1 - t;
          const r = 34 + 26 * Math.min(1, t * 2.2);
          spiky(g.top, x, y - 4, r + 4, 10, 0xc84e10, 0.9 * fade, h.seed);
          spiky(g.add, x, y - 4, r, 10, 0xffd24a, 0.95 * fade, h.seed);
          g.add.circle(x, y - 4, 16 * fade).fill({ color: 0xffffff, alpha: 0.96 * fade });
          groundRing(g.under ?? g.top, x, groundY + 4, 24 + 44 * t, 0xd8a868, 0.8 * fade, 3.5);
        });
        dust(x, groundY + 2, 11, [168, 150, 128], 130);
        for (let i = 0; i < 12; i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'shard', x, y, vx: Math.cos(a) * (100 + rand() * 140), vy: Math.sin(a) * 65 - 55,
            vz: 140 + rand() * 120, gravity: 460, size: 8 + rand() * 6, size1: 4, rot: a, vrot: (rand() - 0.5) * 14,
            stops: [[0, [142, 128, 110], 0.98], [0.7, [104, 92, 76], 0.92], [1, [80, 70, 58], 0]], add: false, life: 0.55 + rand() * 0.18 });
        }
        // Persistent dark rubble piles around the target lasting 4.5 s.
        live(4.5, (h, t, dt, g) => {
          const fade = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          this.rockPoly(g, x - 34, groundY + 4, 11, 0.88 * fade, "under");
          this.rockPoly(g, x + 36, groundY + 6, 10, 0.88 * fade, "under");
          this.rockPoly(g, x - 18, groundY + 13, 8.5, 0.85 * fade, "under");
          this.rockPoly(g, x + 22, groundY - 4, 8, 0.82 * fade, "under");
        });
        pebbles(x, groundY + 6, 18, 130, [96, 84, 70], 4.5, 7);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 52, pal: 'earth', life: 4.5 });
        dizzy(x, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Sacred Sword
    sacredSword: {
      // Giant golden-cream broadsword pivoted at hilt (px, py), angle `tilt` (0 = straight up, +PI/2 = lying right).
      drawBlade(g, px, py, tilt, scale, alpha = 1, own = null) {
        if (!g || alpha <= 0.02 || scale <= 0.05) return;
        if (own && g.part?.(OWN_SWORD_PACK, own.clip, 0, px, py, {rotation: tilt - Math.PI / 2, scale: scale * OWN_SWORD_TEXEL, alpha})) return;
        if (g.part?.("martial", "sunblade", 0.48, px, py, {rotation: tilt - Math.PI / 2, scaleX: scale * 2.76, scaleY: scale * 1.85, alpha})) return;
        const ux = Math.sin(tilt), uy = -Math.cos(tilt), vx = Math.cos(tilt), vy = Math.sin(tilt);
        const len = 242 * scale, hw = 13.5 * scale;
        const pt = (along, side) => [px + ux * along + vx * side, py + uy * along + vy * side];
        const poly = (list, color, a = alpha) => {
          const flat = [];
          for (const [al, si] of list) { const p = pt(al, si); flat.push(p[0], p[1]); }
          g.top.poly(flat).fill({ color, alpha: a });
        };
        // Pommel and crossguard.
        poly([[-14 * scale, -5 * scale], [2, -5 * scale], [2, 5 * scale], [-14 * scale, 5 * scale]], 0x6a4208);
        poly([[-4 * scale, -26 * scale], [7 * scale, -26 * scale], [7 * scale, 26 * scale], [-4 * scale, 26 * scale]], 0x6a4208);
        poly([[-1 * scale, -23 * scale], [5 * scale, -23 * scale], [5 * scale, 23 * scale], [-1 * scale, 23 * scale]], 0xf4bc2a);
        // Outer dark gold-brown outline -> golden trim -> luminous cream blade.
        poly([[5 * scale, -hw - 3], [len * 0.86, -hw * 0.72 - 3], [len + 5, 0], [len * 0.86, hw * 0.72 + 3], [5 * scale, hw + 3]], 0x6a4208);
        poly([[6 * scale, -hw], [len * 0.86, -hw * 0.72], [len, 0], [len * 0.86, hw * 0.72], [6 * scale, hw]], 0xf5be32);
        poly([[10 * scale, -hw * 0.56], [len * 0.84, -hw * 0.42], [len * 0.94, 0], [len * 0.84, hw * 0.42], [10 * scale, hw * 0.56]], 0xfff8dc);
        // Row of glowing white-gold gems down the centerline.
        for (let i = 1; i <= 7; i++) {
          const p = pt(len * (i / 8.4), 0);
          g.add.circle(p[0], p[1], 3.8 * scale).fill({ color: 0xffffff, alpha: 0.95 * alpha });
        }
      },
      // The windup owns the swing. Release and contact share the same simulation tick.
      bladeAim(at, angle, foe) {
        const x = at.x, y = at.y - 18, target = foe?.();
        if (target) {
          const dx = target.x - x, dy = target.y - y, span = Math.hypot(dx, dy);
          const forward = dx * Math.cos(angle) + dy * Math.sin(angle);
          if (span > 12 && span <= 248 && forward > span * 0.70)
            return {x, y, heading: Math.atan2(dy, dx), span: Math.min(242, span + 7)};
        }
        return {x, y, heading: angle, span: 242};
      },
      cast({ follow, foe, angle = 0, windup = 0.64, speciesId = null }) {
        const own = ownSwordOf(speciesId);
        live(Math.max(0.12, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const aim = this.bladeAim(at, angle, foe);
          const side = Math.cos(aim.heading) < -0.01 ? -1 : 1;
          const raised = Math.sin(aim.heading) < -0.72 ? -0.46 : -Math.PI / 2 - side * 0.32;
          const travel = Math.atan2(Math.sin(aim.heading - raised), Math.cos(aim.heading - raised));
          const k = Math.max(0, Math.min(1, (t - 0.70) / 0.29));
          const swing = raised + travel * k * k;
          const length = aim.span / 242 * Math.min(1, t / 0.16);
          if (k > 0.14 && k < 1) {
            this.drawBlade(g, aim.x, aim.y, swing + Math.PI / 2 - travel * 0.16, length, 0.22 * Math.sin(k * Math.PI), own);
          }
          this.drawBlade(g, aim.x, aim.y, swing + Math.PI / 2, length, 0.98, own);
          groundRing(g.under ?? g.add, at.x, at.footY + 3, 24 + 14 * Math.sin(t * Math.PI), own?.ring ?? 0xffd858, 0.65, 2.5);
        });
      },
      release({ follow, foe, angle = 0, x, y, speciesId = null }) {
        const own = ownSwordOf(speciesId);
        const at = follow?.() ?? {x, y: y + 18};
        const aim = this.bladeAim(at, angle, foe);
        live(0.20, (h, t, dt, g) => {
          const fade = 1 - t * t;
          this.drawBlade(g, aim.x, aim.y, aim.heading + Math.PI / 2, aim.span / 242, fade, own);
        });
      },
      projectile() {},
      hit({ x, y, groundY, angle = 0, caster = null, speciesId = null }) {
        const own = ownSwordOf(speciesId);
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        const from = caster?.() ?? { x: x - c * 220, y };
        // Post-HS gold-white star blooming into a fine 14-needle golden starburst.
        live(0.46, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          const k = Math.min(1, post / 0.38);
          const fade = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
          const r = 34 + 58 * Math.min(1, k * 1.5);
          spiky(g.top, x, y, r * 0.65, 10, own?.glow ?? 0xf2b422, 0.85 * fade, h.seed);
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU + 0.12;
            const rr = r * (i % 2 ? 0.72 : 1.0);
            g.add.poly([
              x + Math.cos(a - 0.04) * 8, y + Math.sin(a - 0.04) * 8,
              x + Math.cos(a) * rr, y + Math.sin(a) * rr,
              x + Math.cos(a + 0.04) * 8, y + Math.sin(a + 0.04) * 8
            ]).fill({ color: own?.star ?? 0xfff0a4, alpha: 0.95 * fade });
          }
          g.add.circle(x, y, 16 * (1 - k * 0.5)).fill({ color: 0xffffff, alpha: 0.96 * fade });
        });
        // Segmented golden-earth pixel ground cleave sparks + scorched earth puffs (no skinny 4.5s straight wire!).
        live(0.65, (h, t, dt, g) => {
          const fade = 1 - t;
          const dx = Math.cos(angle), dy = Math.sin(angle), sx = from.x + dx * 20, sy = from.y + 26 + dy * 14;
          const ex = x + dx * 14, ey = groundY + 6 + dy * 14;
          for (let i = 0; i < 6; i++) {
            const u = (i + 0.5) / 6;
            const px0 = sx + (ex - sx) * u, py0 = sy + (ey - sy) * u;
            if (h.age < 0.36) {
              star4(g.add ?? g.top, px0, py0 - 6 * (1 - u), (7 - i * 0.5) * (1 - h.age / 0.36), own?.ring ?? 0xffe478, 0.92 * (1 - h.age / 0.36));
            }
            px.puff(g.under ?? g.top, px0, py0, 9 + (i % 2) * 3, 0x6e5a3e, 0.55 * fade);
          }
        });
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 26, pal: 'earth', life: 3.6 });
        dizzy(x, y, 0.45);
      }
    },

    // ------------------------------------------------------------------ Flying Press
    flyingPress: {
      // Wrestling ring corner turnbuckles + 3 horizontal ropes (red top, white middle, green bottom), sagging when pressed.
      drawRopes(g, x, footY, sag, alpha) {
        if (!g || alpha <= 0.02) return;
        if (g.part?.("martial", "corner", Math.max(0, Math.min(1, sag / 12)), x, footY - 13, {scale: 1.2, alpha})) return;
        const lx = x - 34, rx = x + 34, botY = footY + 4, h = 54;
        // Ground shadow under the ring posts.
        (g.under ?? g.top).ellipse(x, botY + 2, 40, 10).fill({ color: 0x1a1816, alpha: 0.3 * alpha });
        // Twin dark turnbuckle posts with metallic caps.
        for (const px of [lx, rx]) {
          g.top.rect(px - 5, botY - h - 4, 10, h + 4).fill({ color: 0x262832, alpha });
          g.top.rect(px - 3, botY - h - 2, 6, h).fill({ color: 0x586074, alpha });
          g.top.rect(px - 6, botY - h - 6, 12, 6).fill({ color: 0xd83232, alpha });
        }
        // Three horizontal ropes (red / white / green) with parabolic sag at center.
        const ropes = [
          { y: botY - h + 4, col: 0xe63636, bend: sag },
          { y: botY - h * 0.62, col: 0xf4f4f8, bend: sag * 0.55 },
          { y: botY - h * 0.28, col: 0x36b85a, bend: sag * 0.25 }
        ];
        for (const rp of ropes) {
          const pts = [];
          for (let i = 0; i <= 8; i++) {
            const f = i / 8;
            const px = lx + (rx - lx) * f;
            const py = rp.y + Math.sin(f * Math.PI) * rp.bend;
            pts.push(px, py);
          }
          g.top.poly(pts).stroke({ color: 0x1a1820, width: 6, alpha });
          g.top.poly(pts).stroke({ color: rp.col, width: 3.5, alpha });
        }
      },
      cast({ follow, windup = 0.45 }) {
        const at0 = follow?.();
        if (!at0) return;
        const rx = at0.x, rFoot = at0.footY;
        // Brief white entry flash, then the ring corner ropes stand at takeoff through the leap (~1.05 s) and vanish.
        live(1.05, (h, t, dt, g) => {
          if (h.age < 0.12) {
            const fk = 1 - h.age / 0.12;
            g.add.circle(rx, rFoot - 28, 18 + 14 * (1 - fk)).fill({ color: 0xffffff, alpha: 0.85 * fk });
          }
          if (h.age >= 0.08) {
            const sag = h.age < windup ? Math.max(0, (h.age - windup * 0.45) / (windup * 0.55)) * 16 : Math.max(0, 16 * (1 - (h.age - windup) / 0.16));
            const fade = h.age < 0.92 ? 1 : 1 - (h.age - 0.92) / 0.13;
            this.drawRopes(g, rx, rFoot, sag, 0.96 * fade);
          }
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        // Front-flip beige crescent arc in mid-flight, then 4 crisp white vertical dive speed lines on descent.
        live(0.68, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          if (h.age > 0.12 && h.age < 0.36) {
            const fk = Math.sin(((h.age - 0.12) / 0.24) * Math.PI);
            crescent(g.top, at.x + c * 6, at.y, 68, c, 0xf2dec0, 0.88 * fk, 11);
            crescent(g.add, at.x + c * 4, at.y, 56, c, 0xffffff, 0.72 * fk, 5);
          }
          if (h.age >= 0.32) {
            for (let i = 0; i < 4; i++) {
              const ox = (i - 1.5) * 14, len = 46 + (i % 2) * 20;
              g.add.rect(at.x + ox - 1.5, at.y - 16 - len, 3, len).fill({ color: 0xffffff, alpha: 0.84 });
            }
          }
        });
      },
      hit({ x, y, groundY }) {
        martialContact(x, y, 1.03);
        // Post-HS: white squash flash + orange spiky starburst + white->orange expanding ground ring + white dust + crack.
        live(0.48, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.12);
          const k = Math.min(1, post / 0.34);
          const fade = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
          if (g.part?.("martial", "dust-shear", k, x, groundY, {scale: 1.52, alpha: fade, layer: "under"})) return;
          if (post < 0.14) {
            const fk = 1 - post / 0.14;
            (g.under ?? g.add).ellipse(x, groundY, 46, 20).fill({ color: 0xffffff, alpha: 0.94 * fk });
          }
          spiky(g.top, x, y - 2, 48 * (0.7 + 0.3 * (1 - k)), 10, 0xff7818, 0.92 * fade, h.seed);
          spiky(g.add, x, y - 2, 26 * (1 - k * 0.4), 10, 0xfff4c8, 0.95 * fade, h.seed);
          groundRing(g.under ?? g.top, x, groundY + 4, 24 + 62 * k, k < 0.4 ? 0xffffff : 0xff8a24, 0.9 * fade, 4.5 - 2 * k);
          groundRing(g.under ?? g.top, x, groundY + 4, 14 + 44 * k, 0xffd288, 0.65 * fade, 2.5);
        });
        dust(x, groundY + 2, 7, [232, 228, 220], 95);
        pebbles(x, groundY + 8, 12, 95, [96, 92, 88], 4.5, 6);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 46, pal: 'earth', life: 4.5 });
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Seismic Toss
    seismicToss: {
      release({ follow }) {
        // Dust puffs behind the short grab dash.
        live(0.28, (h, t, dt) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.05) { h.acc -= 0.05; dust(at.x, at.footY + 2, 2, [178, 154, 126], 60); }
        });
      },
      hit({ x, y, groundY, hitIndex = null, final = null }) {
        // Hit 0 = Grab: curved orange & white spin arcs follow the 2-turn ascent, then a tall vertical orange plunge pillar!
        if (hitIndex === 0 && final === false) {
          whiteBloom(x, y, 16, 36, 0.1);
          live(1.38, (h, t, dt, g) => {
            if (h.age < 1 / 7) g.part?.("martial", "clinch", t, x, y, {scale: 0.9, alpha: Math.max(0, 1 - h.age * 7)});
            const age = h.age;
            if (age < 1.0) {
              // Climbing + spinning 2 turns: height mirrors target lift (up 0.34s, hang 0.66s).
              const lift = age < 0.34 ? 195 * (1 - Math.pow(1 - age / 0.34, 2)) : 195;
              const cy = y - lift;
              if (g.part?.("martial", "orbit-ribbon", (age * 2) % 1, x, cy, {scale: 1.16, alpha: 0.9})) return;
              for (let i = 0; i < 3; i++) {
                const a0 = age * 14 + i * 2.1;
                const pts = [];
                for (let k = 0; k <= 8; k++) {
                  const a = a0 + k * 0.24;
                  pts.push(x + Math.cos(a) * (40 + i * 8), cy + Math.sin(a) * (16 + i * 4));
                }
                g.top.poly(pts).stroke({ color: i % 2 === 0 ? 0xff9a38 : 0xffffff, width: 4 - i * 0.6, alpha: 0.78 });
              }
            } else {
              // Vertical plunge (1.00s -> 1.15s) + lingering vertical orange light pillar (~0.3s after slam).
              const pk = Math.min(1, (age - 1.0) / 0.15);
              const fade = age < 1.16 ? 0.85 : Math.max(0, 0.85 * (1 - (age - 1.16) / 0.24));
              const topY = groundY - 210 * (1 - Math.max(0, (age - 1.16) / 0.24) * 0.3);
              const botY = groundY - 210 * (1 - pk);
              g.top.rect(x - 22, topY, 44, Math.max(12, botY - topY)).fill({ color: 0xff8c28, alpha: fade * 0.65 });
              g.add.rect(x - 10, topY, 20, Math.max(12, botY - topY)).fill({ color: 0xffe49c, alpha: fade * 0.72 });
            }
          });
          return;
        }
        // Final Hit = Slam: ring of 9 grey boulder chunks + brown dust cloud + persistent black radial crack & rock ring.
        martialContact(x, y, 1.18);
        const rocks = Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * TAU + 0.18;
          return { a, dist: 38 + (i % 3) * 14, r: 9 + (i % 3) * 3 };
        });
        live(4.5, (h, t, dt, g) => {
          const fade = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          const spread = Math.min(1, h.age / 0.18);
          if (h.age < 0.45) {
            const rf = 1 - h.age / 0.45;
            groundRing(g.under ?? g.top, x, groundY + 4, 28 + 74 * (h.age / 0.45), 0xd8a868, 0.85 * rf, 4);
          }
          for (const rk of rocks) {
            const rx = x + Math.cos(rk.a) * rk.dist * spread;
            const ry = groundY + 4 + Math.sin(rk.a) * rk.dist * 0.46 * spread;
            const r = rk.r;
            if (g.part?.("martial", "stone", t, rx, ry, {rotation: rk.a, scale: r / 34, alpha: fade, layer: "under"})) continue;
            (g.under ?? g.top).poly([rx - r, ry + r * 0.3, rx - r * 0.7, ry - r * 0.7, rx + r * 0.2, ry - r * 0.85, rx + r, ry + r * 0.1, rx + r * 0.4, ry + r * 0.6, rx - r * 0.5, ry + r * 0.6])
              .fill({ color: 0x423e3a, alpha: 0.95 * fade });
            (g.under ?? g.top).poly([rx - r * 0.75, ry + r * 0.2, rx - r * 0.5, ry - r * 0.52, rx + r * 0.15, ry - r * 0.65, rx + r * 0.75, ry, rx + r * 0.3, ry + r * 0.42, rx - r * 0.4, ry + r * 0.42])
              .fill({ color: 0x98948e, alpha: 0.95 * fade });
          }
        });
        dust(x, groundY + 2, 12, [166, 144, 118], 130);
        pebbles(x, groundY + 6, 16, 120, [110, 102, 94], 4.5, 6);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 58, pal: 'earth', life: 4.5 });
        dizzy(x, y, 0.6);
      }
    },

    // ------------------------------------------------------------------ Superpower
    superpower: {
      // Faceted blue-purple crystal/rock pillar tilted at angle `tilt` from base (bx, by).
      crystalPillar(g, bx, by, tilt, len, hw, alpha) {
        if (!g || alpha <= 0.02 || len < 6) return;
        if (g.part?.("martial", "crystal", 0.5, bx + Math.sin(tilt) * len * 0.31, by - Math.cos(tilt) * len * 0.31, {rotation: tilt, scaleX: hw / 17, scaleY: len / 91, alpha, layer: "under"})) return;
        const ux = Math.sin(tilt), uy = -Math.cos(tilt), vx = Math.cos(tilt), vy = Math.sin(tilt);
        const pt = (al, si) => [bx + ux * al + vx * si, by + uy * al + vy * si];
        const poly = (list, col, a = alpha) => {
          const flat = [];
          for (const [al, si] of list) { const p = pt(al, si); flat.push(p[0], p[1]); }
          (g.under ?? g.top).poly(flat).fill({ color: col, alpha: a });
        };
        poly([[0, -hw - 2.5], [len * 0.84, -hw * 0.88 - 2.5], [len + 4, 0], [len * 0.84, hw * 0.88 + 2.5], [0, hw + 2.5]], 0x222a5a);
        poly([[0, -hw], [len * 0.84, -hw * 0.86], [len, 0], [len * 0.84, hw * 0.86], [0, hw]], 0x627ae0);
        poly([[2, -hw * 0.9], [len * 0.82, -hw * 0.78], [len * 0.95, 0], [len * 0.8, -hw * 0.06], [2, -hw * 0.08]], 0xaec2ff);
        poly([[2, hw * 0.15], [len * 0.82, hw * 0.12], [len * 0.82, hw * 0.78], [2, hw * 0.86]], 0x4256b0);
      },
      cast({ follow, windup = 0.6 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, sFoot = at0.footY;
        // Orange spiky battle aura behind crouching caster during 0.6 s charge.
        live(Math.max(0.25, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const flick = Math.sin(h.age * 46) * 4;
          for (let i = -2; i <= 2; i++) {
            flameSpike(g.top, at.x + i * 12, at.footY + 2, (36 + 24 * t - Math.abs(i) * 7) + flick * (i % 2 ? 1 : -1), 10, 0xe85a14, 0.9, i * 4);
            flameSpike(g.add, at.x + i * 10, at.footY + 2, (22 + 16 * t - Math.abs(i) * 4), 5, 0xffd868, 0.85, i * 2);
          }
          groundRing(g.under ?? g.top, at.x, at.footY + 3, 28 + 24 * t, 0xff8c28, 0.75 * (1 - t * 0.3), 3.5);
        });
        // 7 blue-purple rock chunks erupting around the takeoff feet and staying on ground for 4.5 s (greying later).
        const chips = Array.from({ length: 7 }, (_, i) => {
          const a = (i / 7) * TAU + 0.3;
          return { x: sx + Math.cos(a) * (32 + (i % 2) * 14), y: sFoot + 4 + Math.sin(a) * 16, r: 7 + (i % 3) * 2.5, delay: i * 0.065 };
        });
        live(4.5, (h, t, dt, g) => {
          const fade = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          const grey = h.age > 2.0;
          for (const ch of chips) {
            if (h.age < ch.delay) continue;
            const pop = Math.min(1, (h.age - ch.delay) / 0.1);
            const r = ch.r * pop;
            g.top.poly([ch.x - r, ch.y + r * 0.3, ch.x - r * 0.6, ch.y - r * 0.8, ch.x + r * 0.4, ch.y - r * 0.7, ch.x + r, ch.y + r * 0.2, ch.x, ch.y + r * 0.6])
              .fill({ color: grey ? 0x4c4a48 : 0x2a3264, alpha: 0.92 * fade });
            g.top.poly([ch.x - r * 0.7, ch.y + r * 0.2, ch.x - r * 0.4, ch.y - r * 0.6, ch.x + r * 0.3, ch.y - r * 0.5, ch.x + r * 0.7, ryFix(ch.y, r)])
              .fill({ color: grey ? 0x8e8c88 : 0x7a92f0, alpha: 0.94 * fade });
          }
        });
        function ryFix(cy, r) { return cy + r * 0.15; }
      },
      release({ follow }) {
        const smokeStops = [[0, [242, 186, 172], 0.72], [1, [200, 152, 144], 0]];
        // Fiery orange rocket-jet flame under feet throughout the high parabolic leap + pale pink-orange smoke puffs.
        live(0.55, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const flick = Math.sin(h.age * 55) * 4;
          flameSpike(g.top, at.x, at.y + 44, -42 - flick, 18, 0xe84c10, 0.94, flick);
          flameSpike(g.add, at.x, at.y + 38, -28 - flick * 0.5, 10, 0xffe068, 0.92, -flick * 0.5);
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.08) {
            h.acc -= 0.08;
            spawnP({ shape: 'pxpuff', x: at.x, y: at.y + 24, vx: (rand() - 0.5) * 30, vy: 16, size: 12, size1: 22, stops: smokeStops, add: false, drag: 0.9, life: 0.34 });
          }
        });
      },
      hit({ x, y, groundY }) {
        martialContact(x, y, 0.94);
        // Thick orange-brown shockwave ring + fan of 6 tall blue-purple crystal pillars standing ~1.6 s + smoke & blue shards.
        const pillars = [
          { ox: -54, oy: 4, tilt: -0.62, len: 86, hw: 13 },
          { ox: -34, oy: -4, tilt: -0.32, len: 108, hw: 14.5 },
          { ox: -12, oy: -6, tilt: -0.08, len: 96, hw: 13.5 },
          { ox: 14, oy: -6, tilt: 0.12, len: 102, hw: 14 },
          { ox: 36, oy: -2, tilt: 0.34, len: 112, hw: 14.5 },
          { ox: 56, oy: 4, tilt: 0.6, len: 84, hw: 13 }
        ];
        live(1.6, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          const grow = Math.min(1, post / 0.16);
          const fade = h.age < 1.15 ? 1 : (1.6 - h.age) / 0.45;
          if (post < 0.48) {
            const rk = post / 0.48;
            groundRing(g.under ?? g.top, x, groundY + 6, 36 + 104 * rk, 0xd86e22, 0.92 * (1 - rk), 8 - 4 * rk);
            groundRing(g.under ?? g.top, x, groundY + 6, 22 + 78 * rk, 0xffbe68, 0.72 * (1 - rk), 4 - 2 * rk);
          }
          for (const p of pillars) {
            this.crystalPillar(g, x + p.ox, groundY + 8 + p.oy, p.tilt, p.len * grow, p.hw, 0.96 * fade);
          }
          // Billowing grey-white smoke at center of crystal fan during first 1.0 s.
          if (post < 1.05) {
            const sf = 1 - post / 1.05;
            (g.under ?? g.top).ellipse(x, groundY - 12, 34 + 14 * (1 - sf), 24).fill({ color: 0xe6e8ee, alpha: 0.46 * sf });
          }
        });
        for (let i = 0; i < 14; i++) {
          const a = -Math.PI / 2 + (rand() - 0.5) * 1.9;
          const spd = 120 + rand() * 180;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 44, y: groundY - 8, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.7,
            vz: 160 + rand() * 140, gravity: 440, size: 5 + rand() * 4, size1: 3, rot: a, vrot: (rand() - 0.5) * 12,
            stops: [[0, [140, 168, 255], 0.95], [1, [76, 98, 210], 0]], add: false, life: 0.65 + rand() * 0.25 });
        }
        dust(x, groundY + 2, 10, [216, 218, 224], 115);
        pebbles(x, groundY + 8, 14, 120, [104, 102, 100], 4.5, 6);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 56, pal: 'earth', life: 4.5 });
        dizzy(x, y, 0.6);
      }
    },

    // ------------------------------------------------------------------ Counter
    counter: {
      cast({ follow, windup = 0.44 }) {
        // Spiky crimson crystal-cluster aura wrapping the caster + 2 concentric red ground rings during counter brace.
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          g.part?.("martial", "clinch", t, at.x, at.y, {scale: 1.1, alpha: 0.84});
          const pulse = 0.85 + 0.15 * Math.sin(h.age * 38);
          groundRing(g.under ?? g.top, at.x, at.footY + 3, 28 + 22 * t, 0xd81c3a, 0.9, 3.5);
          groundRing(g.under ?? g.top, at.x, at.footY + 3, 18 + 14 * t, 0xff5a7a, 0.78, 2.5);
          for (let i = -2; i <= 2; i++) {
            const ox = i * 11;
            const len = (36 + 18 * t - Math.abs(i) * 6) * pulse;
            flameSpike(g.top, at.x + ox, at.footY + 2, len, 9, 0x9c0e24, 0.92, i * 5);
            flameSpike(g.add, at.x + ox, at.footY + 2, len * 0.68, 4.5, 0xff3864, 0.85, i * 3);
          }
        });
      },
      release({ follow }) {
        // Crimson aura lingers briefly into the riposte strike.
        live(0.24, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fade = 1 - t;
          groundRing(g.under ?? g.top, at.x, at.footY + 3, 38 + 16 * t, 0xd81c3a, 0.85 * fade, 3.5);
          spiky(g.top, at.x, at.y, 32 * fade, 9, 0xc81434, 0.72 * fade, h.seed);
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        // Post-HS: magenta-red spiky starburst with bright white core (0.26s) -> 3 parallel diagonal crimson slash gashes (0.34s).
        live(0.62, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          if (post < 0.28) {
            const bk = post / 0.28;
            const bf = bk < 0.6 ? 1 : 1 - (bk - 0.6) / 0.4;
            const r = 46 + 22 * Math.min(1, bk * 1.6);
            spiky(g.top, x - c * 8, y - 4, r + 4, 11, 0x6a0a1c, 0.94 * bf, h.seed);
            spiky(g.top, x - c * 8, y - 4, r, 11, 0xd81842, 0.95 * bf, h.seed);
            spiky(g.add, x - c * 8, y - 4, r * 0.56, 11, 0xff82a4, 0.92 * bf, h.seed);
            g.add.circle(x - c * 8, y - 4, 15 * bf).fill({ color: 0xffffff, alpha: 0.98 * bf });
            groundRing(g.under ?? g.top, x, groundY + 4, 34 + 38 * bk, 0xd81c3a, 0.85 * bf, 3.5);
          }
          if (post >= 0.16) {
            const sk = Math.min(1, (post - 0.16) / 0.38);
            const sf = sk < 0.65 ? 1 : 1 - (sk - 0.65) / 0.35;
            if (g.part?.("martial", "triple-scar", sk, x, y - 4, {rotation: angle - 0.78, scale: 1.4, alpha: sf})) return;
            const draw = Math.min(1, sk / 0.22);
            // 3 parallel diagonal crimson claw gashes sweeping top-right to bottom-left across target.
            for (let i = -1; i <= 1; i++) {
              const ox = i * 16, oy = i * 8;
              const x0 = x + 36 + ox, y0 = y - 48 + oy;
              const x1 = x0 - 76 * draw, y1 = y0 + 96 * draw;
              g.top.poly([x0 - 4, y0 - 3, x0 + 5, y0 + 3, x1 + 4, y1 + 2, x1 - 4, y1 - 2]).fill({ color: 0x5c0818, alpha: 0.94 * sf });
              g.top.poly([x0 - 2, y0 - 1.5, x0 + 3, y0 + 1.5, x1 + 2, y1 + 1, x1 - 2, y1 - 1]).fill({ color: 0xe6223c, alpha: 0.96 * sf });
              g.add.poly([x0, y0, x0 + 1.5, y0 + 1, x1 + 1, y1 + 0.5, x1 - 0.5, y1 - 0.5]).fill({ color: 0xffa6bc, alpha: 0.78 * sf });
            }
          }
        });
        pebbles(x, groundY + 8, 12, 95, [96, 86, 82], 4.5, 6);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 44, pal: 'earth', life: 4.5 });
        dizzy(x, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Revenge
    revenge: {
      cast({ follow, angle = 0, windup = 0.3 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        // Brief glint at the apex of the backward recoil hop right before snapping into the dive-punch.
        live(Math.max(0.16, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (t < 0.6) {
            const drag = t / 0.6;
            g.part?.("martial", "dust-shear", drag, at.x - Math.cos(angle) * 15, at.footY + 3 - Math.sin(angle) * 15,
              {layer: "under", scaleX: 0.85, scaleY: 0.45, alpha: 1 - drag});
          }
          if (t > 0.65) {
            const gk = Math.sin(((t - 0.65) / 0.35) * Math.PI);
            star4(g.add, at.x - c * 42, at.y - 60, 14 * gk, 0xfff4d0, 0.92 * gk);
          }
        });
      },
      release({ follow, angle = 0 }) {
        live(0.24, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          g.part?.("martial", "drive", t, at.x + Math.cos(angle) * 21, at.y + Math.sin(angle) * 21,
            {rotation: angle, scaleX: 1.08, scaleY: 0.72, alpha: 1 - t * t});
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        // Tight warm orange-red spiky starburst right at fist contact + beige dust puff rising at target's feet.
        live(0.26, (h, t, dt, g) => {
          const fade = t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5;
          const r = 24 + 14 * Math.min(1, t * 2.2);
          if (g.part?.("martial", "hit-petals", t, x, y - 6, {scale: 1.35, rotation: angle, alpha: fade})) return;
          spiky(g.top, x, y - 6, r + 3, 9, 0xa8240c, 0.92 * fade, h.seed);
          spiky(g.top, x, y - 6, r, 9, 0xff521c, 0.96 * fade, h.seed);
          spiky(g.add, x, y - 6, r * 0.54, 9, 0xfff8e2, 0.98 * fade, h.seed);
        });
        dust(x, groundY + 2, 7, [196, 176, 146], 90);
        dizzy(x, y, 0.45);
      }
    },

    // ------------------------------------------------------------------ Karate Chop
    karateChop: {
      cast({ follow, angle = 0, windup = 0.12 }) { this.blade(follow, angle, Math.max(0.12, windup)); const at = follow?.(); if (at) dust(at.x, at.footY, 3); },
      release({ follow, angle = 0 }) { this.blade(follow, angle, 0.5, true); },
      // A thick wedge of orange energy stands off the leading arm, point down, with a ring at the feet.
      blade(follow, angle, life, untilEnd = false) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { if (untilEnd) h.age = h.life; return; }
          const bx = at.x + Math.cos(angle) * 20, top = at.y - 40 + Math.sin(angle) * 20;
          if (g.part?.("martial", "knife-hand", t, bx, top + 30, {rotation: Math.PI / 2 + 0.2 * Math.cos(angle), scaleX: 1.15, scaleY: 0.87})) return;
          g.top.poly([bx - 9, top, bx + 10, top + 6, bx + 4, top + 76]).fill({ color: 0xff8a1c, alpha: 0.94 });
          g.add.poly([bx - 3, top + 6, bx + 6, top + 9, bx + 3, top + 56]).fill({ color: 0xffe9b0, alpha: 0.9 });
          groundRing(g.under ?? g.top, at.x, at.footY + 2, 22, 0xff8a1c, 0.6, 2);
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        whiteBloom(x, y, 22, 50, 0.12);
        sparks(x, y - 8, -Math.PI / 2, 12, 'fire', 280, 2.8);
        // A wide blade of flame stands through the struck point with a hot burst at its base, gone in a third of a second.
        live(0.36, (h, t, dt, g) => {
          const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4, height = 150 * Math.min(1, t / 0.12 + 0.45), flick = 1 + 0.18 * Math.sin(h.age * 50);
          if (g.part?.("martial", "ascent", t, x, groundY - height * 0.34, {scaleX: flick * 0.72, scaleY: height / 90, alpha: fade})) return;
          g.top.poly([x - 13 * flick, groundY, x - 8, groundY - height * 0.8, x, groundY - height, x + 8, groundY - height * 0.8, x + 13 * flick, groundY]).fill({ color: 0xff8a1c, alpha: 0.9 * fade });
          g.add.poly([x - 5, groundY, x, groundY - height * 0.92, x + 5, groundY]).fill({ color: 0xfff2c8, alpha: 0.95 * fade });
          spiky(g.add, x, groundY - 8, 34 * (1 - t * 0.4), 8, 0xff9a2c, 0.9 * fade, h.seed);
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.04) { h.acc -= 0.04; const a = h.age * 16 + rand(); spawnP({ shape: 'pxpuff', x: x + Math.cos(a) * 26, y: groundY - 10 + Math.sin(a) * 9, vx: -Math.sin(a) * 80, vy: Math.cos(a) * 28 - 30, size: 8, size1: 13, stops: [[0, [150, 112, 78], 0.85], [1, [150, 112, 78], 0]], add: false, life: 0.3 }); }
        });
        // An orange ring turns brown as it spreads wide under the target; rocks stay on the ground.
        live(0.55, (h, t, dt, g) => {
          if (t < 0.25) return; const k = (t - 0.25) / 0.75;
          groundRing(g.under ?? g.top, x, groundY + 4, 30 + 52 * k, k < 0.4 ? 0xff8a1c : 0x9a6a3c, 0.95 * (1 - k * 0.8), 5);
          groundRing(g.under ?? g.top, x, groundY + 4, 18 + 40 * k, 0xc89058, 0.6 * (1 - k), 3);
        });
        pebbles(x, groundY + 6, 24, 150, [112, 90, 70], 2.8, 7);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 20, pal: 'earth', life: 4.5 });
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Cross Chop
    crossChop: {
      cast({ follow, windup = 0.16 }) {
        // The chest flashes white as the arms cross.
        live(Math.max(0.12, windup), (h, t, dt, g) => { const at = follow?.(); if (!at) return;
          if (!g.part?.("martial", "clinch", t, at.x, at.y - 4, {scale: 0.64 + 0.25 * t, alpha: 0.75}))
            g.add.circle(at.x, at.y - 4, 8 + 10 * t).fill({ color: 0xffffff, alpha: 0.9 * (1 - t * 0.5) }); });
      },
      release({ follow, angle = 0 }) {
        // Pink dust where it took off; a faint pink blur follows the leap.
        const at = follow?.(); if (at) dust(at.x, at.footY, 5, [236, 170, 190], 60);
        trail(follow, angle, [255, 150, 190], { life: 0.5, every: 0.03, spread: 20, size: 7 });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1, seed = rand() * 6;
        live(0.5, (h, t, dt, g) => {
          // A dark red crescent comes down in front of the target as the body lands...
          if (g.part?.("martial", "split-cut", t, x, y - 4, {rotation: angle, scale: 1.34 + 0.25 * Math.sin(t * Math.PI), alpha: Math.min(1, (1 - t) * 2)})) return;
          if (t < 0.4) { const k = t < 0.2 ? 1 : 1 - (t - 0.2) / 0.2; crescent(g.top, x - c * 22, y - 6, 124, c, 0x7a0e1a, 0.97 * k, 24); crescent(g.top, x - c * 24, y - 6, 100, c, 0xc81e2e, 0.9 * k, 9); }
          // ...then a red jagged splash sits on the body and flickers.
          const flick = 0.7 + 0.3 * Math.sin(h.age * 64), fade = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3, grow = Math.min(1, t / 0.16);
          spiky(g.top, x, y, 62 * grow, 11, 0x7a0e1a, 0.96 * fade, seed);
          spiky(g.top, x, y, 40 * grow, 11, 0xc81e2e, 0.92 * fade * flick, seed + 0.4);
        });
        pebbles(x, groundY + 6, 7, 50, [120, 118, 116], 1.8);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 12, pal: 'earth', life: 1.8 });
        dizzy(x, y, 0.4);
      }
    },

    // ------------------------------------------------------------------ Brick Break
    brickBreak: {
      cast({ follow, windup = 0.25 }) {
        // An orange-white light sits in the raised fist as the body rises; a ring under the feet.
        live(Math.max(0.12, windup) + 0.12, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const yy = at.y - 44 - 38 * Math.min(1, t * 1.4);
          g.part?.("martial", "drive", t, at.x + 8, yy, {rotation: -1.42, scale: 0.60});
          g.add.circle(at.x + 8, yy, 12).fill({ color: 0xff8a1c, alpha: 0.8 }); g.add.circle(at.x + 8, yy, 6).fill({ color: 0xffffff, alpha: 0.95 });
          groundRing(g.under ?? g.top, at.x, at.footY + 2, 20 + 6 * t, 0xff8a1c, 0.6, 2);
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        whiteBloom(x, y, 26, 56, 0.12);
        const seed = rand() * 10;
        // A wide white web of cracks holds on the target, a ring spreads on the ground, then it all bursts into shards.
        live(0.36, (h, t, dt, g) => {
          const grow = Math.min(1, t / 0.16);
          if (!g.part?.("martial", "break-face", t, x, y, {rotation: angle, scale: 1.2 + grow * 0.85, alpha: 1 - 0.4 * t})) {
            for (let i = 0; i < 11; i++) {
              const a = (i / 11) * TAU + Math.sin(seed + i * 2.3) * 0.2, r = (92 + 22 * Math.sin(seed * 2 + i)) * grow;
              const mx = x + Math.cos(a + 0.1) * r * 0.55, my = y + Math.sin(a + 0.1) * r * 0.5;
              g.top.poly([x, y, mx - 2, my - 2, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.9, mx + 2, my + 2]).fill({ color: 0xffffff, alpha: 0.96 });
            }
            for (const rr of [30, 58, 84]) { const pts = []; for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + Math.sin(seed + i * 2.3) * 0.2; pts.push(x + Math.cos(a) * rr * grow, y + Math.sin(a) * rr * 0.9 * grow); } g.top.poly(pts).stroke({ color: 0xffffff, width: 2, alpha: 0.9 }); }
            groundRing(g.under ?? g.top, x, groundY + 4, 30 + 80 * t, 0xffb060, 0.8 * (1 - t), 3);
          }
          if (t > 0.84 && !h.burst) {
            h.burst = true;
            for (let i = 0; i < 24; i++) { const a = rand() * TAU, spd = 520 + rand() * 420; spawnP({ shape: 'shard', x: x + Math.cos(a) * 20, y: y + Math.sin(a) * 16, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.8, vz: 60 + rand() * 80, gravity: 300, drag: 0.93, size: 10 + rand() * 6, size1: 3, rot: a, vrot: (rand() - 0.5) * 12, stops: [[0, [255, 255, 255], 1], [0.5, [206, 228, 255], 0.9], [1, [176, 206, 255], 0]], add: false, life: 0.42 + rand() * 0.14 }); }
            dust(x, groundY, 6, [170, 140, 110], 90);
          }
        });
        // A brown crater, black cracks and pebbles stay under the struck body (2026-12-13; they used to sit between the two bodies).
        addDecal({ x, y: groundY + 8, kind: 'scorch', radius: 40, pal: 'earth', life: 6 });
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 54, pal: 'earth', life: 6 });
        pebbles(x, groundY + 8, 12, 80, [104, 78, 56], 5.5);
      }
    },

    // ------------------------------------------------------------------ Low Kick
    lowKick: {
      release({ follow, angle = 0 }) { trail(follow, angle, [190, 150, 255], { life: 0.3, every: 0.02, spread: 14, size: 7 }); },
      hit({ x, y, groundY, angle = 0 }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        martialContact(x, y, 0.58);
        dust(x, groundY + 2, 3);
        // A pale purple sweep mark lies low between the two bodies, open side up.
        live(0.24, (h, t, dt, g) => {
          const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4, pts = [], inner = [];
          if (g.part?.("martial", "sweep", t, x - Math.cos(angle) * 12, groundY - Math.sin(angle) * 12, {rotation: angle, tint: 0xd3beff, scale: 1.03, alpha: fade})) return;
          for (let i = 0; i <= 10; i++) { const a = Math.PI * (i / 10); pts.push(x - c * 28 + Math.cos(a) * 62, groundY + 2 + Math.sin(a) * 18); inner.unshift(x - c * 28 + Math.cos(a) * 62, groundY + 2 + Math.sin(a) * 7); }
          g.top.poly([...pts, ...inner]).fill({ color: 0xc8a8ff, alpha: 0.92 * fade });
        });
        dizzy(x, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Aerial Ace
    aerialAce: {
      cast({ follow, windup = 0.12 }) {
        // White lines whip round the curled body before it goes.
        live(Math.max(0.12, windup), (h, t, dt) => {
          const at = follow?.(); if (!at) return;
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.03) { h.acc -= 0.03; const a = rand() * TAU; spawnP({ shape: 'streak', x: at.x + Math.cos(a) * 26, y: at.y + Math.sin(a) * 20, vx: -Math.sin(a) * 180, vy: Math.cos(a) * 140, size: 8, size1: 1, stretch: 2.6, rot: a + Math.PI / 2, stops: [[0, [255, 255, 255], 1], [1, [210, 226, 255], 0]], add: true, life: 0.1 }); }
        });
      },
      release({ follow, angle = 0 }) { trail(follow, angle, [226, 238, 255], { life: 0.6, every: 0.012, spread: 50, size: 10 }); },
      hit({ x, y, angle = 0 }) {
        whiteBloom(x, y, 26, 58, 0.14);
        // One thin white cut slants through the target while the body lies across it.
        live(0.3, (h, t, dt, g) => {
          const fade = t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5, k = Math.min(1, t / 0.15);
          const cut = angle - Math.PI / 3, dx = Math.cos(cut) * 132, dy = Math.sin(cut) * 132;
          const ax = x - dx / 2, ay = y - dy / 2;
          if (g.part?.("flight", "reed-cut", t, ax + dx * k / 2, ay + dy * k / 2,
            {rotation: cut, scaleX: 1.45 * k, scaleY: 1.55, alpha: fade})) return;
          drawTaperedPixelRibbon({g,sharedInk,pts:[[ax,ay],[ax+dx*k*0.5,ay+dy*k*0.5],[ax+dx*k,ay+dy*k]],mainColor:0x82d8ff,coreColor:0xffffff,deepColor:0x2b6da8,headWidth:12*fade,alpha:0.95*fade,sparkle:true,clock:h.age});
        });
        sparks(x, y, 0, 6, 'wind', 200, 6.2);
      }
    },

    // ------------------------------------------------------------------ Air Cutter
    airCutter: {
      // Spinning 5-blade purple-white wind shuriken centered at (x, y).
      shuriken(g, x, y, r, rot, alpha = 1) {
        if (!g || alpha <= 0.02) return;
        if (g.part?.("blades", "rotor", (rot / TAU) % 1, x, y, {scale:r/31, alpha})) return;
        for (let i = 0; i < 5; i++) {
          const a = rot + (i / 5) * TAU;
          const b1 = a + 0.35, b2 = a + 0.92;
          g.top.poly([
            x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25,
            x + Math.cos(b1) * r * 0.72, y + Math.sin(b1) * r * 0.72,
            x + Math.cos(b2) * r, y + Math.sin(b2) * r,
            x + Math.cos(b1 + 0.22) * r * 0.44, y + Math.sin(b1 + 0.22) * r * 0.44
          ]).fill({ color: 0x7c4ad8, alpha: 0.92 * alpha });
          g.add.poly([
            x + Math.cos(a) * r * 0.22, y + Math.sin(a) * r * 0.22,
            x + Math.cos(b1) * r * 0.62, y + Math.sin(b1) * r * 0.62,
            x + Math.cos(b2 - 0.08) * r * 0.82, y + Math.sin(b2 - 0.08) * r * 0.82
          ]).fill({ color: 0xeee4ff, alpha: 0.92 * alpha });
        }
        g.add.circle(x, y, r * 0.28).fill({ color: 0xffffff, alpha: 0.96 * alpha });
      },
      cast({ follow, windup = 0.2 }) {
        // 4 purple-white swirling wind lines wrapping the stationary caster.
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          for (let i = 0; i < 4; i++) {
            const a0 = h.age * 18 + i * 1.57;
            const pts = [];
            for (let k = 0; k <= 7; k++) {
              const a = a0 + k * 0.28;
              pts.push(at.x + Math.cos(a) * (24 + (i % 2) * 8), at.y + Math.sin(a) * 20 - (i - 1.5) * 6);
            }
            g.top.poly(pts).stroke({ color: i % 2 ? 0x9b68f0 : 0xf0e8ff, width: 3, alpha: 0.85 });
          }
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.(); if (!at0) return;
        const mx = at0.x + Math.cos(angle) * 20, my = at0.y - 6 + Math.sin(angle) * 14;
        live(0.22, (h, t, dt, g) => {
          const fade = 1 - t;
          px.burst(g.add ?? g.top, mx, my, 20 + 20 * t, 6, 0x9b68f0, 0xf2ecff, 0.9 * fade, h.seed);
          groundRing(g.under ?? g.top, at0.x, (at0.footY ?? at0.y + 24) + 2, 18 + 34 * t, 0x9b68f0, 0.72 * fade, 4);
        });
      },
      projectile({ follow, life = 1.2 }) {
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const fy = at.footY ?? (at.y + 18);
          h.pts = (h.pts ?? []).concat([[at.x, at.y - 4]]).slice(-7);
          // Tapered wind-violet pixel slipstream ribbon behind the spinning wind shuriken!
          drawTaperedPixelRibbon({ g, sharedInk, pts: h.pts, mainColor: 0x8e5ef0, coreColor: 0xf4f0ff, deepColor: 0x4b2a8c, headWidth: 16, alpha: 0.88, clock: h.age });
          g.under.ellipse(at.x, fy + 4, 22, 8).fill({ color: 0x5c3c88, alpha: 0.28 });
          this.shuriken(g, at.x, at.y - 4, 30, h.age * 20, 0.96);
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.045) {
            h.acc -= 0.045;
            spawnP({ shape: 'px', x: at.x, y: at.y - 4, vx: (rand() - 0.5) * 40, vy: -18 - rand() * 20, size: 4, size1: 1.5, pal: 'wind', add: true, life: 0.24, drag: 0.9 });
          }
        });
      },
      hit({ x, y }) {
        // Post-dual-HS: the spinning purple-white wind shuriken stays grinding on the target ~0.4 s then scatters shards.
        live(0.46, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.12);
          const fade = post < 0.24 ? 1 : Math.max(0, 1 - (post - 0.24) / 0.14);
          this.shuriken(g, x, y - 4, 32 * (0.95 + 0.15 * Math.sin(h.age * 40)), h.age * 24, fade);
          if (post > 0.26 && !h.burst) {
            h.burst = true;
            for (let i = 0; i < 10; i++) {
              const a = rand() * TAU;
              spawnP({ shape: 'shard', x, y, vx: Math.cos(a) * (120 + rand() * 110), vy: Math.sin(a) * 90 - 20,
                size: 6 + rand() * 3, size1: 1.5, rot: a, vrot: (rand() - 0.5) * 14,
                stops: [[0, [240, 232, 255], 1], [0.5, [150, 96, 235], 0.9], [1, [110, 60, 195], 0]], add: true, life: 0.26 });
            }
          }
        });
        dizzy(x, y, 0.45);
      }
    },

    // ------------------------------------------------------------------ Air Slash
    airSlash: {
      // Wide, sweeping hollow C-shaped crescent arc bulging toward `dir`, tapering to razor points.
      wideCrescent(g, cx, cy, rx, ry, thick, dir, color, alpha) {
        if (!g || alpha <= 0.02) return;
        const pts = [], inner = [];
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          const a = (u - 0.5) * 2.55;
          const ox = cx + dir * (Math.cos(a) * rx - rx * 0.32);
          const oy = cy + Math.sin(a) * ry;
          pts.push(ox, oy);
          const taper = Math.pow(Math.max(0, Math.cos((u - 0.5) * Math.PI)), 0.85);
          inner.unshift(ox - dir * thick * taper, oy);
        }
        g.poly([...pts, ...inner]).fill({ color, alpha });
      },
      release({ follow, angle = 0 }) {
        // Crisp expanding white ground ring + brief forming crescent flash on every one of the 3 wing-sweeps.
        const at = follow?.();
        if (!at) return;
        const rx = at.x, ry = at.footY + 3, dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(0.28, (h, t, dt, g) => {
          const fade = t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55;
          groundRing(g.top, rx, ry, 20 + 36 * t, 0x70d8ff, 0.72 * fade, 4.5 - 2 * t);
          groundRing(g.add, rx, ry, 18 + 34 * t, 0xffffff, 0.94 * fade, 3.5 - 1.5 * t);
          if (h.age < 0.12) {
            const fk = 1 - h.age / 0.12;
            this.wideCrescent(g.add, rx + dir * 14, at.y - 6, 36, 44, 14, dir, 0xffffff, 0.85 * fk);
          }
        });
      },
      projectile({ follow, angle = 0, life = 1.0 }) {
        const dotStops = [[0, [164, 144, 120], 0.65], [1, [164, 144, 120], 0]];
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const a = at.angle ?? angle, dir = Math.cos(a) >= 0 ? 1 : -1;
          const fy = at.footY ?? (at.y + 18);
          // Large (~1.2x body height) sweeping hollow C-crescent wave with feathered cyan bloom + razor white core.
          if (!g.part?.("blades", "crescent", (h.age*3)%1, at.x, at.y-6, {scale:1.26, flip:dir})) {
            this.wideCrescent(g.top, at.x - dir * 4, at.y - 6, 48, 54, 24, dir, 0x2cb6f8, 0.76);
          this.wideCrescent(g.top, at.x, at.y - 6, 44, 50, 17, dir, 0x86e6ff, 0.94);
          this.wideCrescent(g.add, at.x + dir * 2, at.y - 6, 41, 46, 11, dir, 0xffffff, 0.98);
          }
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.03) {
            h.acc -= 0.03;
            spawnP({ shape: 'pxpuff', x: at.x - dir * 6, y: fy + 4, vx: -dir * 35, vy: -8, size: 6, size1: 10, stops: dotStops, add: false, life: 0.42, drag: 0.9 });
          }
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Bold engulfing white-cyan starburst flash + scuff dust on every crescent hit.
        live(0.32, (h, t, dt, g) => {
          const fade = t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5;
          const grow = Math.min(1, t / 0.16);
          spiky(g.top, x, y - 6, 62 * (0.72 + 0.38 * grow), 10, 0x2cb8ff, 0.92 * fade, h.seed);
          spiky(g.top, x, y - 6, 48 * (0.78 + 0.28 * grow), 10, 0xbef2ff, 0.96 * fade, h.seed + 0.3);
          spiky(g.add, x, y - 6, 36 * fade, 8, 0xffffff, 0.98 * fade, h.seed + 0.6);
          star4(g.add, x, y - 6, 42 * fade, 0xffffff, 0.98 * fade);
          this.wideCrescent(g.add, x + dir * 4, y - 6, 38, 44, 12, dir, 0xffffff, 0.85 * fade);
          groundRing(g.top, x, groundY + 4, 24 + 34 * t, 0x7ae2ff, 0.75 * fade, 3);
        });
        dust(x, groundY + 2, 5, [178, 156, 128], 85);
      }
    },

    // ------------------------------------------------------------------ Drill Peck
    drillPeck: {
      // Spiral tan-gold cone drill projecting forward from (bx, by) along `angle`.
      drawDrill(g, bx, by, angle, len, baseHalf, age, alpha = 1) {
        if (!g || alpha <= 0.02) return;
        if (g.part?.("flight", "beak-drill", (age * 6) % 1, bx, by,
          {rotation: angle, scaleX: len / 68, scaleY: baseHalf / 18, alpha})) return;
        const c = Math.cos(angle), s = Math.sin(angle), nx = -s, ny = c;
        const tipX = bx + c * len, tipY = by + s * len;
        g.top.poly([bx + nx * (baseHalf + 2.5), by + ny * (baseHalf + 2.5), tipX + c * 4, tipY + s * 4, bx - nx * (baseHalf + 2.5), by - ny * (baseHalf + 2.5)])
          .fill({ color: 0x46341a, alpha });
        g.top.poly([bx + nx * baseHalf, by + ny * baseHalf, tipX, tipY, bx - nx * baseHalf, by - ny * baseHalf])
          .fill({ color: 0xdcb46c, alpha });
        g.add.poly([bx + nx * baseHalf * 0.45, by + ny * baseHalf * 0.45, tipX, tipY, bx, by])
          .fill({ color: 0xfff0c4, alpha: alpha * 0.72 });
        // Animated spiral grooves racing along the cone.
        const phase = (age * 16) % 1;
        for (let i = 0; i < 4; i++) {
          const f = (i + phase) / 4;
          const r = baseHalf * (1 - f);
          const mx = bx + c * (len * f), my = by + s * (len * f);
          g.top.moveTo(mx + nx * r, my + ny * r).lineTo(mx - nx * r + c * 7, my - ny * r + s * 7)
            .stroke({ color: 0x6a4e26, width: 2.5, alpha: 0.9 * alpha });
        }
      },
      cast({ follow, windup = 0.22 }) {
        const at0 = follow?.();
        if (at0) dust(at0.x, at0.footY + 2, 6, [176, 152, 122], 78);
        // Brief airborne spin-tuck wind swirl as the caster rises before diving diagonally.
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (t > 0.35) {
            const k = Math.sin(((t - 0.35) / 0.65) * Math.PI);
            g.add.ellipse(at.x, at.y - 16, 26, 12).stroke({ color: 0xfff2d2, width: 2.5, alpha: 0.85 * k });
          }
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle), dir = c >= 0 ? 1 : -1;
        // Giant spiral cone drill tilts diagonally downward during the elevated dive, then grinds flat through all 5 rapid hits.
        live(0.76, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const air = Math.max(0, (at.footY - 30) - at.y);
          const tiltAng = angle + dir * Math.min(0.32, air * 0.006);
          const vib = Math.sin(h.age * 95) * 3;
          this.drawDrill(g, at.x + Math.cos(tiltAng) * 8, at.y - 2 + vib, tiltAng, 82, 18, h.age, 0.98);
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.028) {
            h.acc -= 0.028;
            spawnP({ shape: 'streak', x: at.x - c * 18, y: at.y + (rand() - 0.5) * 26, vx: -c * 145, vy: -s * 145,
              size: 6, size1: 1, stretch: 2.5, rot: tiltAng + Math.PI, stops: [[0, [255, 255, 255], 0.88], [1, [230, 224, 196], 0]], add: true, life: 0.13 });
          }
        });
      },
      hit({ x, y, groundY, angle = 0, final = null }) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        if (final === false) {
          // Rapid bright white-gold drill sparks on each of the 5 rapid jabs.
          const ox = (rand() - 0.5) * 12, oy = (rand() - 0.5) * 10;
          live(0.095, (h, t, dt, g) => {
            const k = 1 - t;
            spiky(g.top, x + ox, y - 4 + oy, 22 * k, 6, 0xffd862, 0.88 * k, h.seed);
            star4(g.add, x + ox, y - 4 + oy, 18 * k, 0xffffff, 0.98 * k);
          });
          return;
        }
        // Final pop-off burst: huge golden-white spiky starburst explosion + trailing brown skid dust cloud along knockback!
        live(0.42, (h, t, dt, g) => {
          const fade = t < 0.58 ? 1 : 1 - (t - 0.58) / 0.42;
          const grow = Math.min(1, t / 0.16);
          spiky(g.top, x, y - 4, 74 * (0.72 + 0.34 * grow), 12, 0xb86a14, 0.92 * fade, h.seed);
          spiky(g.top, x, y - 4, 64 * (0.76 + 0.3 * grow), 12, 0xffc838, 0.96 * fade, h.seed + 0.25);
          spiky(g.add, x, y - 4, 42 * fade, 10, 0xffffff, 0.98 * fade, h.seed + 0.5);
          star4(g.add, x, y - 4, 52 * fade, 0xffffff, 0.98 * fade);
          groundRing(g.under ?? g.top, x, groundY + 4, 28 + 64 * t, 0xffd268, 0.88 * fade, 4);
        });
        // Trailing brown skid dust cloud following the knocked-back target.
        for (let i = 0; i < 4; i++) {
          dust(x + dx * (14 + i * 24), groundY + 3 + dy * (14 + i * 24), 4, [166, 138, 104], 92);
        }
        pebbles(x + dx * 32, groundY + 6 + dy * 32, 10, 90, [132, 106, 78], 2.2, 5);
        dizzy(x + dx * 48, y + dy * 48, 0.5);
      }
    },

    // ------------------------------------------------------------------ Dual Wingbeat
    dualWingbeat: {
      release({ follow, angle = 0 }) {
        // 5-6 cyan-white horizontal streak trails behind the low aerial rush.
        live(.32,(h,t,dt,g)=>{const at=follow?.();if(at)ink(g,'wingtip-wake',t,at.x,at.y+3,0xa3ddff,1.15,angle,1-t);});
          trail(follow, angle, [196, 232, 255], { life: 0.35, every: 0.014, spread: 34, size: 8 });
      },
      hit({ x, y, groundY, angle = 0, final = null }) {
        const c = Math.cos(angle) >= 0 ? 1 : -1;
        // Curved cyan-white wing-blade arc on each of the 2 hits.
        live(0.26, (h, t, dt, g) => {
          const fade = 1 - t;
          const dir = final ? -c : c;
          if(ink(g,final?'wing-falling':'wing-rising',t,x,y-7,final?0xb2f5ff:0x8ccfff,final?1.75:1.45,angle,fade))return;
          crescent(g.top, x - dir * 8, y - 10, final ? 96 : 74, dir, 0x8ad8ff, 0.9 * fade, final ? 16 : 12);
          crescent(g.add, x - dir * 6, y - 10, final ? 80 : 60, dir, 0xffffff, 0.95 * fade, final ? 8 : 6);
          if (!final) g.add.circle(x, y - 6, 18 * fade).fill({ color: 0xffffff, alpha: 0.9 * fade });
        });
        if (!final) return;
        // Second hit: shattered red-brown ground crater + slow-drifting grey pebbles lasting 4.5 s.
        dust(x, groundY + 2, 8, [164, 128, 108], 105);
        for (let i = 0; i < 8; i++) {
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 44, y: groundY + 2, vx: (rand() - 0.5) * 35, vy: -35 - rand() * 45,
            size: 5 + rand() * 3, size1: 3, rot: rand() * TAU, vrot: (rand() - 0.5) * 6,
            stops: [[0, [142, 136, 132], 0.9], [1, [120, 114, 110], 0]], add: false, life: 0.75 + rand() * 0.35 });
        }
        addDecal({ x, y: groundY + 8, kind: 'scorch', radius: 42, pal: 'earth', life: 4.5 });
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 46, pal: 'earth', life: 4.5 });
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Wing Attack
    wingAttack: {
      cast({ follow }) {
        const at = follow?.();
        if (at) dust(at.x, at.footY + 2, 4, [176, 152, 122], 65);
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        const dotStops = [[0, [156, 132, 106], 0.65], [1, [156, 132, 106], 0]];
        // Cyan-white leading wing blade + orange/blue dual streak trail + ground dust dots along dive.
        live(0.42, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const dir = c >= 0 ? 1 : -1;
          if (!ink(g,'wingtip-wake',t,at.x,at.y-4,0x8ce1ff,1.25,angle,.94)) crescent(g.top, at.x + dir * 18, at.y - 4, 68, dir, 0x8ee2ff, 0.88, 12);
          crescent(g.add, at.x + dir * 20, at.y - 4, 58, dir, 0xffffff, 0.94, 6);
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.022) {
            h.acc -= 0.022;
            spawnP({ shape: 'streak', x: at.x - c * 14, y: at.y + (rand() - 0.5) * 18, vx: -c * 110, vy: -s * 110,
              size: 7, size1: 1.5, stretch: 2.8, rot: angle + Math.PI, stops: [[0, [255, 162, 68], 0.85], [1, [156, 224, 255], 0]], add: true, life: 0.22 });
            spawnP({ shape: 'px', x: at.x, y: at.footY + 4, size: 5, size1: 3, stops: dotStops, add: false, life: 0.8, drag: 1 });
          }
        });
      },
      hit({ x, y, groundY, angle=0, final = null }) {
        if (final === false) {
          live(.16,(h,t,dt,g)=>ink(g,'wing-rising',t,x,y-4,0x9fe8ff,1.3,angle,1-t));
          whiteBloom(x, y - 4, 18, 42, 0.14);
          return;
        }
        // Hit 2: full circular cyan-white spinning wing-slash ring sweeping around target + brown scuff mark.
        live(0.32, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          const fade = Math.max(0, 1 - post / 0.24);
          if(ink(g,'wing-falling',t,x,y,0xb8ebff,1.74,angle+t*2.1,fade)){
            ink(g,'wing-rising',t,x,y,0x72cfff,1.4,angle+t*2.1+Math.PI,fade*.8);return;
          }
          const rot = h.age * 16;
          for (let i = 0; i < 2; i++) {
            const a0 = rot + i * Math.PI;
            const pts = [];
            for (let k = 0; k <= 10; k++) {
              const a = a0 + k * 0.22;
              pts.push(x + Math.cos(a) * 48, y - 4 + Math.sin(a) * 26);
            }
            g.top.poly(pts).stroke({ color: 0x7ad8ff, width: 10, alpha: 0.88 * fade });
            g.add.poly(pts).stroke({ color: 0xffffff, width: 4.5, alpha: 0.96 * fade });
          }
        });
        pebbles(x, groundY + 6, 8, 65, [132, 108, 86], 1.8, 5);
        addDecal({ x, y: groundY + 6, kind: 'scorch', radius: 24, pal: 'earth', life: 1.8 });
        dizzy(x, y, 0.45);
      }
    },

    // ------------------------------------------------------------------ Defog
    defog: {
      release({ follow }) {
        const at0 = follow?.();
        if (!at0) return;
        const cx = at0.x, fy = at0.footY + 3;
        const wisps = Array.from({ length: 28 }, (_, i) => ({
          a: (i / 28) * TAU + (i % 3) * 0.08,
          r0: 36 + (i % 4) * 14,
          spd: 220 + (i % 5) * 48,
          len: 18 + (i % 3) * 10
        }));
        // Expanding white ground wind ring -> spiky glass-shard wind ring -> dozens of horizontal wind wisps sweeping the arena!
        live(0.95, (h, t, dt, g) => {
          if (h.age < 0.52) {
            const rk = h.age / 0.52;
            const r = 24 + 240 * rk;
            const fade = rk < 0.65 ? 0.92 : 0.92 * (1 - (rk - 0.65) / 0.35);
            if (!g.part?.("flight", "clear-ring", rk, cx, fy, {layer: "under", scale: r / 35, alpha: fade})) {
              groundRing(g.under ?? g.top, cx, fy, r, 0xffffff, fade, 4 - 2 * rk);
              groundRing(g.under ?? g.top, cx, fy, r * 0.72, 0xdcf4ff, fade * 0.65, 2);
            }
            // Spiky white radial wind teeth protruding outward around the expanding ring.
            for (let i = 0; i < 18; i++) {
              const a = (i / 18) * TAU + h.age * 1.4;
              const rx0 = cx + Math.cos(a) * r, ry0 = fy + Math.sin(a) * r * 0.42;
              const len = 14 + 14 * (1 - rk);
              (g.under ?? g.top).moveTo(rx0, ry0).lineTo(rx0 + Math.cos(a) * len, ry0 + Math.sin(a) * len * 0.42)
                .stroke({ color: 0xffffff, width: 2.5, alpha: fade * 0.9 });
            }
          }
          // Field-wide drifting horizontal white wind wisps.
          if (h.age > 0.22) {
            const wk = (h.age - 0.22) / 0.73;
            const wf = wk < 0.6 ? 0.82 : 0.82 * (1 - (wk - 0.6) / 0.4);
            for (const w of wisps) {
              const dist = w.r0 + w.spd * (h.age - 0.22);
              const wx = cx + Math.cos(w.a) * dist;
              const wy = fy + Math.sin(w.a) * dist * 0.42;
              if (g.part?.("flight", "reed-cut", t, wx, wy, {scaleX: w.len / 90, scaleY: 0.92, alpha: wf})) continue;
              g.add.moveTo(wx - w.len * 0.5, wy).lineTo(wx + w.len * 0.5, wy)
                .stroke({ color: 0xffffff, width: 2.2, alpha: wf });
            }
          }
        });
      },
      hit() {}
    },

    // ------------------------------------------------------------------ Roost
    roost: {
      release({ follow }) {
        const at0 = follow?.();
        if (!at0) return;
        const cx = at0.x, fy = at0.footY + 2;
        const feathers = Array.from({ length: 8 }, (_, i) => ({
          ox: (i - 3.5) * 14,
          oy: -10 - (i % 3) * 10,
          vx: (i - 3.5) * 12,
          vy: -42 - (i % 3) * 14,
          phase: i * 1.1
        }));
        // Soft glowing white elliptical disc under crouching body + mid-rest white flash + 8 floating golden-tan feathers.
        live(0.92, (h, t, dt, g) => {
          const at = follow?.() ?? { x: cx, y: fy - 24, footY: fy };
          if (h.age < 0.55) {
            const df = h.age < 0.35 ? 0.85 : 0.85 * (1 - (h.age - 0.35) / 0.2);
            g.top.ellipse(at.x, at.footY + 3, 44, 18).fill({ color: 0xffffff, alpha: df * 0.75 });
            g.add.ellipse(at.x, at.footY + 3, 30, 12).fill({ color: 0xffffff, alpha: df * 0.92 });
          }
          if (h.age >= 0.24 && h.age < 0.36) {
            const fk = Math.sin(((h.age - 0.24) / 0.12) * Math.PI);
            g.add.circle(at.x, at.y, 28).fill({ color: 0xffffff, alpha: 0.85 * fk });
          }
          if (h.age >= 0.26) {
            const ft = (h.age - 0.26) / 0.66;
            const ff = ft < 0.65 ? 1 : 1 - (ft - 0.65) / 0.35;
            for (const f of feathers) {
              const fx = at.x + f.ox + f.vx * ft + Math.sin(h.age * 10 + f.phase) * 7;
              const fyPos = at.y + f.oy + f.vy * ft;
              const tilt = Math.sin(h.age * 7 + f.phase) * 0.6;
              if(ink(g,'feather',(h.age*2+f.phase)%1,fx,fyPos,0xffdf9b,.95,tilt,ff))continue;
          const ca = Math.cos(tilt), sa = Math.sin(tilt);
              g.top.poly([fx - ca * 7, fyPos - sa * 7, fx - sa * 3, fyPos + ca * 3, fx + ca * 7, fyPos + sa * 7, fx + sa * 3, fyPos - ca * 3])
                .fill({ color: 0x5c4628, alpha: 0.9 * ff });
              g.top.poly([fx - ca * 5.5, fyPos - sa * 5.5, fx - sa * 2, fyPos + ca * 2, fx + ca * 5.5, fyPos + sa * 5.5, fx + sa * 2, fyPos - ca * 2])
                .fill({ color: 0xe6c87c, alpha: 0.96 * ff });
            }
          }
        });
      },
      hit() {}
    },

    // ------------------------------------------------------------------ Acrobatics
    "pb-004": {
      cast({ x, y, angle = 0, follow, windup = 0.48 }) {
        live(windup, (h, t, dt, g) => {
          const at = follow?.() ?? { x, y };
          const muzzleX = at.x + Math.cos(angle) * 29, muzzleY = at.y + Math.sin(angle) * 29;
          const scale = 1.76 - 1.03 * t;
          if (!g.part?.("flight", "clear-ring", t, muzzleX, muzzleY, {scaleX: scale, scaleY: scale * 1.55, alpha: 0.94}))
            groundRing(g.top, muzzleX, muzzleY, 35 * scale, 0xcefff1, 0.94, 3);
          if (t > 0.73) g.part?.("flight", "cross-hit", t, muzzleX, muzzleY, {scale: 0.38 + (t - 0.73), rotation: angle});
        });
      },
      projectile({ follow, angle = 0, life = 0.6 }) {
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const a = at.angle ?? angle;
          if (!g.part?.("flight", "pressure-ribbon", (h.age * 5) % 1, at.x, at.y,
            {rotation: a + Math.PI, scaleX: 0.78, scaleY: 1.25}))
            star4(g.top, at.x, at.y, 15, 0xd6fff4, 0.95);
        });
      },
      hit({ x, y, angle = 0 }) {
        live(0.24, (h, t, dt, g) => {
          if (!g.part?.("flight", "cross-hit", t, x, y, {rotation: angle, scale: 1.75, alpha: 1 - t}))
            star4(g.top, x, y, 44, 0xe2fff7, 1 - t);
        });
      }
    },

    acrobatics: {
      cast({ follow, windup = 0.24 }) {
        const at0 = follow?.();
        // Soft pale-blue air mist at launch + crisp horizontal spin-blur wind arcs around hovering caster (no closed diamond!).
        if (at0) dust(at0.x, at0.footY + 2, 7, [152, 214, 255], 76);
        live(Math.max(0.18, windup + 0.08), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fade = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
          groundRing(g.under ?? g.top, at.x, at.footY + 3, 24 + 34 * t, 0x74ccff, 0.78 * fade, 3.5);
          for (let i = 0; i < 3; i++) {
            const a0 = h.age * 24 + i * 2.094;
            for (let k = 0; k < 5; k++) {
              const a1 = a0 + k * 0.24, a2 = a1 + 0.24;
              g.add.moveTo(at.x + Math.cos(a1) * 32, at.y + Math.sin(a1) * 14)
                .lineTo(at.x + Math.cos(a2) * 32, at.y + Math.sin(a2) * 14)
                .stroke({ color: i % 2 ? 0x62c8ff : 0xe4f8ff, width: 3, alpha: 0.88 * fade });
            }
          }
        });
      },
      release({ follow }) {
        // Bold continuous sky-blue & white contrail ribbon persisting 0.36s through U-swoop, up-right bounce, right-flank dive, and reverse slash!
        const trailPts = [];
        live(1.45, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const last = trailPts[trailPts.length - 1];
          if (!last || Math.hypot(at.x - last.x, at.y - last.y) > 3) {
            trailPts.push({ x: at.x, y: at.y, born: h.age });
          }
          while (trailPts.length > 0 && h.age - trailPts[0].born > 0.36) trailPts.shift();
          if (trailPts.length >= 2) {
            let drewPart = false;
            for (let i = 1; i < trailPts.length; i++) {
              const p0 = trailPts[i - 1], p1 = trailPts[i];
              const a = Math.max(0, 1 - (h.age - p1.born) / 0.36);
              const dx = p1.x - p0.x, dy = p1.y - p0.y;
              if (g.part?.("flight", "reed-cut", (h.age * 3) % 1, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2,
                {rotation: Math.atan2(dy, dx), scaleX: (Math.hypot(dx, dy) + 3) / 90, scaleY: 1.45, alpha: a})) drewPart = true;
            }
            if (!drewPart) {
              drawTaperedPixelRibbon({g,sharedInk,pts:trailPts.map(p=>[p.x,p.y]),mainColor:0x4cc2ff,coreColor:0xf0fbff,deepColor:0x1b5c9e,headWidth:14,alpha:0.9,sparkle:true,clock:h.age});
            }
          }
        });
      },
      hit({ x, y, angle = 0, final = null }) {
        const ux = Math.cos(angle), uy = Math.sin(angle);
        const side = ux < -0.001 ? -1 : 1;
        // Sharp 6-point white-blue radial star-slash burst with tapered wind-cut wedges on each hit.
        live(0.24, (h, t, dt, g) => {
          const fade = t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55;
          if (!g.part?.("flight", "cross-hit", t, x, y, {scale: 1.5, rotation: angle, alpha: fade})) {
            spiky(g.top, x, y, 54 * (0.75 + 0.35 * t), 6, 0x4cc2ff, 0.92 * fade, h.seed);
            spiky(g.add, x, y, 38 * fade, 6, 0xffffff, 0.98 * fade, h.seed + 0.25);
          }
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + h.seed;
            const len = (64 + (i % 2) * 16) * (0.65 + 0.35 * t);
            drawTaperedPixelRibbon({g,sharedInk,pts:[[x+Math.cos(a)*len,y-6+Math.sin(a)*len*0.85],[x+Math.cos(a)*(len*0.45),y-6+Math.sin(a)*(len*0.45)*0.85],[x,y-6]],mainColor:0x5cc8ff,coreColor:0xf2fbff,deepColor:0x1c62a6,headWidth:8*fade,alpha:0.9*fade,sparkle:false,clock:h.age});
          }
        });
        // On Hit 2, draw the iconic sharp '<' ricochet V-trail using tapered wind ribbons!
        if (final) {
          live(0.52, (h, t, dt, g) => {
            const fade = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
            const k1 = Math.min(1, h.age / 0.09);
            const k2 = Math.max(0, Math.min(1, (h.age - 0.07) / 0.14));
            const sx = x, sy = y - 8;
            const cx = sx + (-ux * 64 + side * uy * 44) * k1, cy = sy + (-uy * 64 - side * ux * 44) * k1;
            const ex = cx + (ux * 74 + side * uy * 68) * k2, ey = cy + (uy * 74 - side * ux * 68) * k2;
            const vPts = k2 > 0.02 ? [[sx, sy], [cx, cy], [ex, ey]] : [[sx, sy], [cx, cy]];
            drawTaperedPixelRibbon({g,sharedInk,pts:vPts,mainColor:0x4cc2ff,coreColor:0xf0fbff,deepColor:0x1b5c9e,headWidth:12*fade,alpha:0.94*fade,sparkle:true,clock:h.age});
          });
        }
      }
    },

    // ------------------------------------------------------------------ Bounce
    bounce: {
      cast({ follow, windup = 0.34 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, sFoot = at0.footY;
        // Takeoff brown dust puff + pale yellow-white vertical light column when shooting straight off-screen.
        live(Math.max(0.32, windup + 0.2), (h, t, dt, g) => {
          if (h.age >= windup * 0.44 && !h.dusted) {
            h.dusted = true;
            dust(sx, sFoot + 2, 9, [164, 138, 108], 96);
          }
          if (h.age >= windup * 0.44) {
            const k = (h.age - windup * 0.44) / 0.28;
            if (k < 1) {
              const fade = k < 0.35 ? k / 0.35 : 1 - (k - 0.35) / 0.65;
              if (!g.part?.("flight", "reed-cut", k, sx, sFoot - 112, {rotation: -Math.PI / 2, scaleX: 2.45, scaleY: 2, alpha: fade})) {
                g.add.rect(sx - 12, sFoot - 212, 24, 212).fill({ color: 0xfff8d8, alpha: 0.58 * fade });
                g.add.rect(sx - 5, sFoot - 226, 10, 226).fill({ color: 0xffffff, alpha: 0.85 * fade });
              }
            }
          }
        });
      },
      release({ follow }) {
        // The body leaves the frame during the high bounce. Contract the landing
        // cue over its real ground position, then hand off to the descending body.
        live(0.85, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) { h.age = h.life; return; }
          if (at.alpha > 0.1) return;
          const k = Math.min(1, h.age / 0.55);
          const alpha = Math.min(1, k * 6);
          const fy = at.footY + 3;
          const radius = 60 - 32 * k;
          groundRing(g.under ?? g.top, at.x, fy, radius, 0x32455c, alpha * 0.78, 6);
          if (!g.part?.("flight", "clear-ring", k, at.x, fy,
            {layer: "under", scale: radius / 35, alpha})) {
            groundRing(g.under ?? g.top, at.x, fy, radius, 0xffefb4, alpha);
          }
        });
      },
      hit({ x, y, groundY }) {
        // Post-black-HS: huge bright white orb + 14 fine needle rays + expanding white ground ring + brief brown floor dent.
        live(0.46, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          const k = Math.min(1, post / 0.38);
          const fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
          if (post < 0.34) {
            const df = 1 - post / 0.34;
            if (!g.part?.("flight", "takeoff-dust", k, x, groundY + 4, {layer: "under", scale: 1.65 + k, alpha: df}))
            (g.under ?? g.top).ellipse(x, groundY + 4, 54, 22).fill({ color: 0x5c422c, alpha: 0.72 * df });
          }
          if (post < 0.28) {
            const of = 1 - post / 0.28;
            g.top.circle(x, y - 4, 56 * (0.75 + 0.35 * (post / 0.28))).fill({ color: 0xf4f8ff, alpha: 0.86 * of });
            g.add.circle(x, y - 4, 40 * of).fill({ color: 0xffffff, alpha: 0.98 * of });
          }
          for (let i = 0; i < 14; i++) {
            const a = (i / 14) * TAU + h.seed;
            const r0 = 26 + 34 * k, r1 = 84 + 90 * k;
            g.add.moveTo(x + Math.cos(a) * r0, y - 4 + Math.sin(a) * r0 * 0.78)
              .lineTo(x + Math.cos(a) * r1, y - 4 + Math.sin(a) * r1 * 0.78)
              .stroke({ color: 0xffffff, width: 2.5, alpha: 0.92 * fade });
          }
          groundRing(g.under ?? g.top, x, groundY + 4, 34 + 98 * k, 0xffffff, 0.94 * fade, 4.5 - 2 * k);
        });
        dust(x, groundY + 2, 7, [186, 164, 134], 98);
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Brave Bird
    braveBird: {
      cast({ follow, angle = 0, windup = 0.48 }) {
        const at0 = follow?.();
        if (at0) dust(at0.x, at0.footY + 2, 6, [176, 152, 122], 78);
        // Wraps rising caster in a blazing cobalt-blue aura shell as it reaches apex.
        live(Math.max(0.24, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (t > 0.35) {
            const k = (t - 0.35) / 0.65;
            if (!g.part?.("flight", "pinion", k, at.x, at.y - 2, {rotation: angle, scale: 0.85 + 0.6 * k, alpha: k})) {
              spiky(g.top, at.x, at.y - 2, 34 + 14 * k, 10, 0x2674f0, 0.86 * k, h.age * 14);
              spiky(g.add, at.x, at.y - 2, 22 + 10 * k, 8, 0xa8dcff, 0.92 * k, h.age * 16 + 0.5);
            }
          }
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        const dotStops = [[0, [240, 248, 255], 0.98], [0.5, [90, 178, 255], 0.85], [1, [38, 114, 240], 0]];
        // Blazing cobalt-blue shell + stream of bright blue-white luminous spark dots trailing the dive.
        comet(follow, 0x2a78f4, 0xb8e8ff, { life: 0.52, long: 120, wide: 24 });
        live(0.52, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          if (!g.part?.("flight", "pinion", (h.age * 4) % 1, at.x, at.y, {rotation: angle, scale: 1.45})) {
            spiky(g.top, at.x, at.y, 44, 10, 0x2472f2, 0.92, h.age * 20);
            spiky(g.add, at.x, at.y, 28, 8, 0xb8e4ff, 0.95, h.age * 22 + 0.4);
          }
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.018) {
            h.acc -= 0.018;
            spawnP({ shape: 'px', x: at.x - c * 14 + (rand() - 0.5) * 20, y: at.y - s * 14 + (rand() - 0.5) * 20,
              vx: -c * 60 + (rand() - 0.5) * 40, vy: -s * 60 + (rand() - 0.5) * 40, size: 7, size1: 2, stops: dotStops, add: true, life: 0.34, drag: 0.94 });
          }
        });
      },
      hit({ x, y, groundY }) {
        // Post-white-HS: blinding white-blue burst + cobalt shock ring + scattered small pebbles.
        live(0.38, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          const k = Math.min(1, post / 0.32);
          const fade = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5;
          g.add.circle(x, y, 54 * (0.7 + 0.4 * k)).fill({ color: 0xffffff, alpha: 0.92 * fade });
          if (!g.part?.("flight", "plume-burst", k, x, y, {scale: 1.85, alpha: fade})) {
            spiky(g.top, x, y, 64 * (0.75 + 0.35 * k), 11, 0x2878f4, 0.92 * fade, h.seed);
            spiky(g.add, x, y, 42 * fade, 10, 0xdcf4ff, 0.96 * fade, h.seed + 0.3);
          }
          groundRing(g.under ?? g.top, x, groundY + 4, 30 + 76 * k, 0x58a8ff, 0.88 * fade, 4.5 - 2 * k);
        });
        pebbles(x, groundY + 6, 10, 95, [118, 106, 94], 2.6, 5);
        dust(x, groundY + 2, 8, [186, 174, 158], 105);
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Fly
    fly: {
      cast({ follow, windup = 0.28 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, sFoot = at0.footY;
        // Twin concentric brown takeoff dust rings expanding outward + upward pale-purple afterimage trail.
        live(0.56, (h, t, dt, g) => {
          const rk = Math.min(1, h.age / 0.48);
          const rf = rk < 0.65 ? 0.9 : 0.9 * (1 - (rk - 0.65) / 0.35);
          if (!g.part?.("flight", "takeoff-dust", rk, sx, sFoot + 4, {layer: "under", scale: (24 + 78 * rk) / 32, alpha: rf})) {
            groundRing(g.under ?? g.top, sx, sFoot + 4, 24 + 78 * rk, 0x7c5c3e, rf, 6 - 3 * rk);
            groundRing(g.under ?? g.top, sx, sFoot + 4, 14 + 46 * rk, 0xb8946c, rf * 0.8, 3.5);
          }
          if (h.age < windup) {
            const at = follow?.();
            if (at) g.top.ellipse(at.x, at.y + 24, 18, 32).fill({ color: 0x9872d8, alpha: 0.42 * (1 - h.age / windup) });
          }
        });
        pebbles(sx, sFoot + 4, 7, 65, [126, 96, 68], 0.9, 4);
      },
      release({ follow }) {
        // Dark grey-black tracking bird shadow gliding onto the target's feet during dwell, then white V-speed-lines on plunge!
        const at0 = follow?.();
        const startX = at0?.x ?? 0, startY = at0?.footY ?? 0;
        live(0.96, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          if (at.alpha <= 0.1) {
            // Slide shadow from takeoff midpoint onto target's feet over first 0.25s, then lock onto target!
            const sk = Math.min(1, h.age / 0.34);
            const sx = startX + (at.x - startX) * (0.45 + 0.55 * sk);
            const sy = startY + (at.footY - startY) * (0.45 + 0.55 * sk);
            // Stylized dark bird shadow (body + swept wings) on ground.
            if (!g.part?.("flight", "bird-shadow", (h.age * 3) % 1, sx, sy, {layer: "under", scale: 1.35, alpha: 0.91})) {
              (g.under ?? g.top).poly([sx - 30, sy + 2, sx - 8, sy - 9, sx + 22, sy - 2, sx - 6, sy + 10]).fill({ color: 0x16181e, alpha: 0.72 });
              (g.under ?? g.top).ellipse(sx, sy + 2, 22, 9).fill({ color: 0x16181e, alpha: 0.65 });
            }
          } else {
            // Vertical plunge: crisp white V-shaped dive speed lines above the plunging body!
            for (let i = -2; i <= 2; i++) {
              const ox = i * 11, len = 48 - Math.abs(i) * 9;
              g.add.rect(at.x + ox - 1.5, at.y - 20 - len, 3, len).fill({ color: 0xffffff, alpha: 0.88 });
            }
          }
        });
      },
      hit({ x, y, groundY }) {
        // A short torso flash reads separately from the dust below the fighter.
        live(0.16, (h, t, dt, g) => {
          if (!g.part?.("flight", "cross-hit", t, x, y, {scale: 1.26, rotation: Math.PI / 2, alpha: 1 - t}))
            star4(g.top, x, y, 36 * (1 - t), 0xe2fff7, 1 - t);
        });
        // Post-black-HS: brown dirt mound + expanding thick brown earth shock ring + flying debris + persistent radial crack!
        live(0.56, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          const k = Math.min(1, post / 0.48);
          const fade = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
          if (post < 0.22) {
            const mf = 1 - post / 0.22;
            (g.under ?? g.top).ellipse(x, groundY + 4, 52, 22).fill({ color: 0x6b4c30, alpha: 0.92 * mf });
            (g.under ?? g.top).ellipse(x, groundY + 2, 38, 15).fill({ color: 0xa47a52, alpha: 0.85 * mf });
          }
          groundRing(g.under ?? g.top, x, groundY + 4, 38 + 92 * k, 0x745438, 0.92 * fade, 11 - 6 * k);
          groundRing(g.under ?? g.top, x, groundY + 4, 28 + 74 * k, 0xb88e64, 0.78 * fade, 5 - 2.5 * k);
        });
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (rand() - 0.5) * 2.0;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 34, y: groundY, vx: Math.cos(a) * (100 + rand() * 140), vy: Math.sin(a) * 110,
            vz: 120 + rand() * 110, gravity: 420, size: 6 + rand() * 3, size1: 3, rot: a, vrot: (rand() - 0.5) * 10,
            stops: [[0, [196, 128, 72], 0.95], [1, [118, 80, 48], 0]], add: false, life: 0.55 + rand() * 0.2 });
        }
        dust(x, groundY + 2, 10, [158, 126, 94], 115);
        addDecal({ x, y: groundY + 6, kind: 'crack', radius: 52, pal: 'earth', life: 5.5 });
        dizzy(x, y, 0.5);
      }
    },

    // ------------------------------------------------------------------ Hurricane
    hurricane: {
      // Towering inverted-cone tornado funnel with dark jagged storm-cloud cap and spiraling white wind ribbons.
      drawFunnel(g, cx, fy, scale, age, alpha = 1) {
        if (!g || alpha <= 0.02 || scale <= 0.04) return;
        const h = 215 * scale, topW = 68 * scale, botW = 14 * scale;
        const sway = Math.sin(age * 9) * 8 * scale;
        const phase = age < 0.18 ? "start" : "loop";
        const u = phase === "start" ? age/0.18 : ((age-0.18)*1.35)%1;
        const part = (name, layer) => g.part?.("wind", name+"-"+phase, u, cx, fy, {scale:scale*2, alpha, layer});
        const atlas = part("ground-shadow", "under");
        if (atlas) {
          part("ground-dust", "under"); part("rear-ribbons", "under");
          part("vortex-core", "top"); part("front-ribbons", "top"); part("air-debris", "top");
          return;
        } else {
        // Translucent pale blue-white funnel body (dark outer rim + pale core).
        g.top.poly([cx - botW, fy, cx - topW + sway, fy - h, cx + topW + sway, fy - h, cx + botW, fy])
          .fill({ color: 0x627c98, alpha: 0.44 * alpha });
        g.top.poly([cx - botW * 0.7, fy, cx - topW * 0.78 + sway, fy - h, cx + topW * 0.78 + sway, fy - h, cx + botW * 0.7, fy])
          .fill({ color: 0xc8dff0, alpha: 0.54 * alpha });
        // Spiraling white cross-ribbons climbing the funnel.
        for (let i = 0; i < 6; i++) {
          const u = ((i / 6) + age * 1.4) % 1;
          const yy = fy - h * u;
          const rw = (botW + (topW - botW) * u) * 0.92;
          const sx = cx + sway * u;
          g.add.moveTo(sx - rw, yy + 6).lineTo(sx + rw, yy - 8)
            .stroke({ color: 0xffffff, width: 2.8, alpha: 0.82 * alpha });
          g.add.moveTo(sx + rw * 0.85, yy + 3).lineTo(sx - rw * 0.85, yy - 10)
            .stroke({ color: 0xd6f0ff, width: 1.8, alpha: 0.62 * alpha });
        }
        }
        // Dark blue-grey jagged storm cloud disc capping the funnel top!
        const capX = cx + sway, capY = fy - h;
        const capR = 76 * scale;
        g.top.ellipse(capX, capY, capR + 6, 26 * scale).fill({ color: 0x263246, alpha: 0.94 * alpha });
        g.top.ellipse(capX, capY - 3 * scale, capR - 6, 20 * scale).fill({ color: 0x485c78, alpha: 0.92 * alpha });
        g.top.ellipse(capX, capY - 6 * scale, capR * 0.62, 12 * scale).fill({ color: 0x768ca8, alpha: 0.75 * alpha });
        // Base swirl rings & debris.
        groundRing(g.top, cx, fy + 3, (26 + Math.sin(age * 16) * 5) * scale, 0xc8e4f8, 0.72 * alpha, 2.5);
      },
      cast({ follow, windup = 0.32 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, sFoot = at0.footY;
        // Twin white ground rings + brown dust at caster's shadow + 1-frame white body flash.
        live(Math.max(0.28, windup + 0.12), (h, t, dt, g) => {
          const fade = 1 - t;
          groundRing(g.add, sx, sFoot + 3, 28 + 72 * t, 0xffffff, 0.88 * fade, 3.5);
          groundRing(g.top, sx, sFoot + 3, 16 + 44 * t, 0xc8e4ff, 0.72 * fade, 2.5);
          if (h.age < 0.08) {
            const at = follow?.();
            if (at) g.add.circle(at.x, at.y, 28).fill({ color: 0xffffff, alpha: 0.85 });
          }
        });
        dust(sx, sFoot + 2, 7, [164, 144, 120], 90);
      },
      projectile({ follow, life = 1.6 }) {
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const grow = Math.min(1, 0.45 + h.age / 0.18);
          this.drawFunnel(g, at.x, at.footY ?? (at.y + 18), grow, h.age, 0.96);
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.06) {
            h.acc -= 0.06;
            dust(at.x, (at.footY ?? at.y + 18) + 2, 1, [146, 136, 126], 55);
          }
        });
      },
      hit({ x, y, groundY }) {
        // Tornado locks onto target for 1.55s while lifting & spinning target up to the storm cloud, then slams target down!
        whiteBloom(x, y - 6, 20, 48, 0.14);
        live(1.75, (h, t, dt, g) => {
          if (h.age < 1.52) {
            const endK = h.age < 1.25 ? 0 : (h.age - 1.25) / 0.27;
            const scale = 1 + 0.32 * endK;
            const alpha = 0.96 * (1 - endK);
            this.drawFunnel(g, x, groundY + 2, scale, h.age + 1.0, alpha);
            if (endK > 0) {
              groundRing(g.add, x, groundY + 4, 34 + 108 * endK, 0xffffff, 0.85 * (1 - endK), 3.5);
              groundRing(g.top, x, groundY + 4, 22 + 78 * endK, 0xc8e4ff, 0.65 * (1 - endK), 2.5);
            }
          }
          // Target landing flash + white ground ring right at drop (~1.58s).
          if (h.age >= 1.50) {
            const dk = (h.age - 1.50) / 0.25;
            const df = 1 - dk;
            g.add.circle(x, groundY - 12, 36 * (0.7 + 0.5 * dk)).fill({ color: 0xffffff, alpha: 0.9 * df });
            groundRing(g.add, x, groundY + 4, 24 + 54 * dk, 0xffffff, 0.9 * df, 3.5);
          }
        });
        dust(x, groundY + 2, 7, [156, 146, 134], 85);
      }
    },

    // ------------------------------------------------------------------ Mirror Move
    mirrorMove: {
      cast({ follow, angle = 0, windup = 0.48 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Upright pale blue-white rectangular mirror held right in front of stationary caster (~0.45s, flashes pure white mid-hold).
        live(Math.max(0.42, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const mx = at.x + Math.cos(angle) * 30, my = at.y - 6 + Math.sin(angle) * 30;
          const w = 44, hh = 64;
          const flash = t >= 0.45 && t <= 0.65;
          const fade = t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15;
          if (g.part?.("flight", "sky-mirror", t, mx, my, {flip: dir, scale: 1.22, alpha: fade})) return;
          // Crisp dark-slate rim + pure white inner border + pale sky-blue mirror glass.
          g.top.rect(mx - w / 2 - 2, my - hh / 2 - 2, w + 4, hh + 4).fill({ color: 0x3c5878, alpha: 0.92 * fade });
          g.top.rect(mx - w / 2, my - hh / 2, w, hh).fill({ color: 0xffffff, alpha: 0.96 * fade });
          g.top.rect(mx - w / 2 + 4, my - hh / 2 + 4, w - 8, hh - 8).fill({ color: flash ? 0xffffff : 0xbce4ff, alpha: 0.94 * fade });
          // Diagonal white specular reflection band across the glass.
          if (!flash) {
            g.add.poly([mx - w / 2 + 6, my - hh / 2 + 16, mx - w / 2 + 18, my - hh / 2 + 6, mx + w / 2 - 6, my + hh / 2 - 22, mx + w / 2 - 18, my + hh / 2 - 8])
              .fill({ color: 0xffffff, alpha: 0.86 * fade });
          } else {
            g.add.rect(mx - w / 2 - 4, my - hh / 2 - 4, w + 8, hh + 8).fill({ color: 0xffffff, alpha: 0.85 });
          }
        });
      },
      release({ x, y, angle = 0 }) {
        live(0.105, (h, t, dt, g) => {
          const reach = 20 + 102 * t;
          g.part?.("flight", "reed-cut", t, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach,
            {rotation: angle, scaleX: 0.78, scaleY: 0.68, alpha: 1 - t});
        });
      },
      projectile({ follow, angle = 0, life = 1.0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Crisp reflected cyan-white prism energy crescent launching out of the mirror.
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const heading = at.angle ?? angle;
          if (g.part?.("flight", "airfoil", t, at.x, at.y - 4, {rotation: heading, scale: 1.02})) return;
          g.top.poly([at.x + dir * 24, at.y - 4, at.x - dir * 8, at.y - 26, at.x - dir * 22, at.y - 4, at.x - dir * 8, at.y + 18])
            .fill({ color: 0x72c8ff, alpha: 0.92 });
          g.add.poly([at.x + dir * 18, at.y - 4, at.x - dir * 6, at.y - 16, at.x - dir * 14, at.y - 4, at.x - dir * 6, at.y + 8])
            .fill({ color: 0xffffff, alpha: 0.96 });
        });
      },
      hit({ x, y }) {
        live(0.28, (h, t, dt, g) => {
          const fade = 1 - t;
          if (!g.part?.("flight", "cross-hit", t, x, y, {scale: 1.38, alpha: fade}))
            spiky(g.top, x, y, 48 * (0.7 + 0.4 * t), 8, 0x86d8ff, 0.9 * fade, h.seed);
          star4(g.add, x, y, 38 * fade, 0xffffff, 0.98 * fade);
        });
      }
    },

    // ------------------------------------------------------------------ Sky Attack
    skyAttack: {
      cast({ follow, windup = 0.62 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, sFoot = at0.footY;
        // Golden aura charge (0..0.46) -> twin grey-brown takeoff dust rings + tall thin white vertical light pillar!
        live(Math.max(0.65, windup + 0.24), (h, t, dt, g) => {
          const takeAt = windup * 0.46;
          if (h.age < takeAt) {
            const k = h.age / Math.max(0.01, takeAt);
            groundRing(g.under ?? g.top, sx, sFoot + 3, 24 + 14 * k, 0xffd258, 0.78, 3);
            const at = follow?.();
            if (at) spiky(g.add, at.x, at.y, 26 + 8 * k, 8, 0xffe488, 0.55 * k, h.age * 12);
          } else {
            const post = h.age - takeAt;
            if (post < 0.46) {
              const rk = post / 0.46;
              const rf = rk < 0.6 ? 0.9 : 0.9 * (1 - (rk - 0.6) / 0.4);
              (g.under ?? g.top).ellipse(sx, sFoot + 4, 28 * (1 - rk * 0.3), 11).fill({ color: 0x484440, alpha: 0.6 * rf });
              if (!g.part?.("flight", "takeoff-dust", rk, sx, sFoot + 4, {layer: "under", scale: (26 + 106 * rk) / 32, alpha: rf})) {
                groundRing(g.under ?? g.top, sx, sFoot + 4, 26 + 106 * rk, 0x8e7c68, rf, 7 - 4 * rk);
                groundRing(g.under ?? g.top, sx, sFoot + 4, 16 + 64 * rk, 0xb8a690, rf * 0.8, 3.5);
              }
            }
            if (post < 0.34) {
              const pf = 1 - post / 0.34;
              g.add.rect(sx - 5, sFoot - 210, 10, 210).fill({ color: 0xfff8dc, alpha: 0.85 * pf });
              g.add.rect(sx - 2.5, sFoot - 230, 5, 230).fill({ color: 0xffffff, alpha: 0.98 * pf });
            }
          }
        });
      },
      release({ follow, angle = 0 }) {
        let last = null, heading = angle;
        // During shallow diagonal dive (at.alpha > 0.5): yellow crescent shock bow ahead + long tapering orange-gold comet tail behind!
        live(0.95, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          if (at.alpha <= 0.5) {
            last = null;
            const k = Math.min(1, h.age / 0.54);
            g.part?.("flight", "bird-shadow", k, at.x, at.footY + 3,
              {layer: "under", scale: 0.72 + 0.62 * k, flip: Math.cos(angle) < 0 ? -1 : 1, alpha: 0.8 * Math.min(1, k * 5)});
            return;
          }
          if (last && Math.hypot(at.x - last.x, at.y - last.y) > 1.5) heading = Math.atan2(at.y - last.y, at.x - last.x);
          last = {x: at.x, y: at.y};
          const ux = Math.cos(heading), uy = Math.sin(heading), nx = -uy, ny = ux;
          const tailX = at.x - ux * 175, tailY = at.y - uy * 175;
          if (!g.part?.("flight", "sun-wake", (h.age * 4) % 1, at.x, at.y, {rotation: Math.atan2(uy, ux), scaleX: 1.46, scaleY: 1.52})) {
            g.top.poly([at.x + nx * 26, at.y + ny * 26, at.x + ux * 26, at.y + uy * 26, at.x - nx * 26, at.y - ny * 26, tailX, tailY])
              .fill({ color: 0xf49824, alpha: 0.86 });
            g.add.poly([at.x + nx * 14, at.y + ny * 14, at.x + ux * 20, at.y + uy * 20, at.x - nx * 14, at.y - ny * 14, at.x - ux * 125, at.y - uy * 125])
              .fill({ color: 0xffe88c, alpha: 0.88 });
          }
          // Leading pale-yellow crescent shockwave bow in front of diving body.
          if (!g.part?.("flight", "airfoil", t, at.x + ux * 24, at.y + uy * 24,
            {rotation: heading, scale: 0.78, tint: 0xffeea2}))
            crescent(g.add, at.x + ux * 24, at.y + uy * 24, 72, ux < 0 ? -1 : 1, 0xfff0a8, 0.94, 12);
        });
      },
      hit({ x, y, groundY }) {
        // Post-black-HS: golden orb (0.2s) -> yellow-white spiky starburst + expanding orange octagonal ring + dark pebbles + persistent crack!
        live(0.56, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          const k = Math.min(1, post / 0.48);
          const fade = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
          if (post < 0.22) {
            const of = 1 - post / 0.22;
            g.top.circle(x, y, 58 * (0.8 + 0.25 * (post / 0.22))).fill({ color: 0xffb824, alpha: 0.92 * of });
            g.add.circle(x, y, 38 * of).fill({ color: 0xfff8d4, alpha: 0.98 * of });
          }
          if (post >= 0.05) {
            const sk = Math.min(1, (post - 0.05) / 0.43);
            const sf = sk < 0.55 ? 1 : 1 - (sk - 0.55) / 0.45;
            if (!g.part?.("flight", "plume-burst", sk, x, y, {tint: 0xffc453, scale: 2.15, alpha: sf})) {
              spiky(g.top, x, y - 4, 68 * (0.75 + 0.35 * sk), 12, 0xff981c, 0.94 * sf, h.seed);
              spiky(g.add, x, y - 4, 44 * sf, 10, 0xfffce0, 0.98 * sf, h.seed + 0.3);
            }
            // Expanding pixel-stepped orange ground shockwave ring + sunlit pixel dust clouds.
            const rr = 58 + 76 * sk;
            px.ring(g.under ?? g.top, x, groundY + 4, rr, 0xff8c1c, 0xfff0a8, 0.94 * sf, 7 - 3 * sk);
            px.puff(g.under ?? g.top, x - rr * 0.45, groundY - 4, 15 * (0.7 + 0.35 * sk), 0x8e7c66, 0.78 * sf);
            px.puff(g.under ?? g.top, x + rr * 0.45, groundY - 4, 15 * (0.7 + 0.35 * sk), 0x8e7c66, 0.78 * sf);
          }
        });
        pebbles(x, groundY + 6, 12, 110, [86, 82, 78], 4.5, 6);
        addDecal({ x, y: groundY + 6, kind: 'crack', radius: 58, pal: 'earth', life: 5.5 });
        dizzy(x, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Tailwind
    tailwind: {
      release({ follow, angle = 0 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, sy = at0.y - 6, fy = at0.footY, dx = Math.cos(angle), dy = Math.sin(angle), dir = dx >= 0 ? 1 : -1;
        // 4 sequential tall, very slender mint-cyan crescent wind arcs drifting smoothly mid-field (~1.3s total) + floor wind wisps.
        const arcs = [0, 0.16, 0.32, 0.48];
        const wisps = Array.from({ length: 14 }, (_, i) => ({
          delay: (i % 4) * 0.16 + 0.04,
          oy: (i % 5 - 2) * 18,
          spd: 230 + (i % 3) * 45,
          len: 22 + (i % 3) * 10
        }));
        live(1.32, (h, t, dt, g) => {
          for (const d0 of arcs) {
            const age = h.age - d0;
            if (age < 0 || age > 0.82) continue;
            const k = age / 0.82;
            const fade = k < 0.15 ? k / 0.15 : k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
            const reach = 28 + 250 * k, ax = sx + dx * reach, ay = sy + dy * reach;
            // Tall (~1.5x body = 108px) very thin mint-cyan crescent bulging forward!
            if (!g.part?.("flight", "airfoil", k, ax, ay, {rotation: angle, scaleX: 1.52, scaleY: 1.55, tint: 0xabffe0, alpha: fade})) {
              crescent(g.top, ax, ay, 108, dir, 0x7ef5dc, 0.84 * fade, 9);
              crescent(g.add, ax + dx * 1.5, ay + dy * 1.5, 100, dir, 0xe8fff8, 0.94 * fade, 4.5);
            }
          }
          for (const w of wisps) {
            const age = h.age - w.delay;
            if (age < 0 || age > 0.72) continue;
            const k = age / 0.72;
            const fade = k < 0.6 ? 0.85 : 0.85 * (1 - (k - 0.6) / 0.4);
            const reach = 22 + w.spd * age;
            const wx = sx + dx * reach - dy * w.oy, wy = fy - 12 + dy * reach + dx * w.oy;
            g.add.moveTo(wx - dx * w.len * 0.5, wy - dy * w.len * 0.5).lineTo(wx + dx * w.len * 0.5, wy + dy * w.len * 0.5)
              .stroke({ color: 0xc8fff0, width: 3, alpha: fade });
          }
        });
      },
      hit() {}
    },

    // ------------------------------------------------------------------ Accelerock
    accelerock: {
      cast({ follow, angle = 0, windup = 0.3 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, fy = at0.footY + 3, dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Hollow white expanding starting ring behind feet with 3 short horizontal launch dashes.
        live(Math.max(0.36, windup + 0.18), (h, t, dt, g) => {
          const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
          const r = 16 + 34 * Math.min(1, t * 1.4);
          if (g.part?.("granite", "ripple", t, sx - Math.cos(angle) * 9, fy - Math.sin(angle) * 9, {layer: "under", scale: r / 50, alpha: fade})) return;
          groundRing(g.under ?? g.add, sx - dir * 10, fy, r, 0xffffff, 0.92 * fade, 3.5);
          for (let i = -1; i <= 1; i++) {
            (g.under ?? g.add).moveTo(sx - dir * 24, fy + i * 5).lineTo(sx - dir * 4, fy + i * 5)
              .stroke({ color: 0xffffff, width: 2.2, alpha: 0.85 * fade });
          }
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, sy = at0.y, sfy = at0.footY + 4, dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Continuous sand-tan afterimage band connecting takeoff to striker + persistent dark-grey floor scrape track!
        let endX = sx, endY = sy, endFy = sfy;
        live(0.56, (h, t, dt, g) => {
          const at = follow?.();
          if (at) { endX = at.x; endY = at.y; endFy = at.footY + 4; }
          else if (h.endedAt === undefined) h.endedAt = h.age;
          const fade = h.endedAt === undefined ? 1 : Math.max(0, 1 - (h.age - h.endedAt) / 0.28);
          if (fade <= 0.02) { h.age = h.life; return; }
          const tailStart = h.endedAt === undefined ? 0 : Math.min(0.85, (h.age - h.endedAt) / 0.28);
          const x0 = sx + (endX - sx) * tailStart, y0 = sy + (endY - sy) * tailStart;
          if (at && h.age < 0.26) {
            const fx = Math.cos(angle), fy = Math.sin(angle);
            const front = 20 + 42 * h.age;
            for (const side of [-1, 1]) {
              const flank = side * (19 + 28 * h.age);
              g.part?.("granite", "grit-wake", t, endX + fx * front - fy * flank, endY + fy * front + fx * flank,
                {rotation: angle + side * 0.12, scaleX: 0.36, scaleY: 0.38, alpha: 1 - h.age / 0.32});
            }
          }
          if (g.part?.("granite", "grit-wake", t, x0 * 0.38 + endX * 0.62, y0 * 0.38 + endY * 0.62, {rotation: Math.atan2(endY - y0, endX - x0), scaleX: Math.hypot(endX - x0, endY - y0) / 112, scaleY: 0.82, alpha: fade})) return;
          g.top.poly([x0, y0 - 24, endX, endY - 24, endX, endY + 18, x0, y0 + 18]).fill({ color: 0xd6a662, alpha: 0.42 * fade });
          g.add.poly([x0, y0 - 12, endX, endY - 12, endX, endY + 8, x0, y0 + 8]).fill({ color: 0xffe4a8, alpha: 0.34 * fade });
        });
        // Kicked-up granite dust clouds & scattered skid pebbles along takeoff -> dash (no skinny 5.5s straight ground wire!).
        pebbles(sx, sfy, 8, 28, [96, 80, 62], 2.2, 5);
        live(0.62, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.age < 0.36) { endX = at.x; endFy = at.footY + 4; }
          const fade = 1 - t;
          for (let i = 0; i < 5; i++) {
            const u = (i + 0.5) / 5;
            const px0 = sx + (endX - sx) * u, py0 = sfy + (endFy - sfy) * u;
            px.puff(g.under ?? g.top, px0, py0, 10 + (i % 2) * 4, 0x8e7960, 0.68 * fade);
          }
        });
      },
      hit({ x, y, angle = 0 }) {
        // Post-white-HS: bright white flash bloom + crisp flying white rock chips.
        live(0.20, (h, t, dt, g) => { g.part?.("granite", "shale-spray", t, x, y, {rotation: angle, scale: 0.95, alpha: 1 - t}); });
        whiteBloom(x, y, 34, 72, 0.16);
        for (let i = 0; i < 8; i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'shard', x, y: y - 4, vx: Math.cos(a) * (110 + rand() * 140), vy: Math.sin(a) * 90 - 40,
            vz: 80 + rand() * 80, gravity: 380, size: 5 + rand() * 3, size1: 2, rot: a, vrot: (rand() - 0.5) * 12,
            stops: [[0, [255, 255, 255], 0.98], [1, [220, 214, 200], 0]], add: true, life: 0.35 });
        }
        dizzy(x, y, 0.4);
      }
    },

    // ------------------------------------------------------------------ Ancient Power
    ancientPower: {
      // Grey-brown rounded stone topped with a bright green moss tuft.
      mossyStone(g, x, y, r, alpha = 1) {
        if (!g || alpha <= 0.02 || r < 2) return;
        if (g.part?.("granite", "moss-boulder", 0, x, y, {scale: r / 39, alpha})) return;
        g.top.poly([x - r, y + r * 0.25, x - r * 0.8, y - r * 0.65, x - r * 0.1, y - r * 0.95, x + r * 0.75, y - r * 0.6, x + r, y + r * 0.2, x + r * 0.55, y + r * 0.82, x - r * 0.55, y + r * 0.82])
          .fill({ color: 0x3a342c, alpha });
        g.top.poly([x - r * 0.8, y + r * 0.2, x - r * 0.62, y - r * 0.5, x - r * 0.05, y - r * 0.76, x + r * 0.6, y - r * 0.46, x + r * 0.8, y + r * 0.15, x + r * 0.44, y + r * 0.65, x - r * 0.44, y + r * 0.65])
          .fill({ color: 0x8d8272, alpha });
        g.top.poly([x - r * 0.45, y - r * 0.35, x + r * 0.1, y - r * 0.85, x + r * 0.55, y - r * 0.45, x + r * 0.15, y - r * 0.2])
          .fill({ color: 0x5da444, alpha });
        g.add.circle(x + r * 0.28, y - r * 0.32, r * 0.2).fill({ color: 0xd8e8c8, alpha: 0.55 * alpha });
      },
      cast({ follow, windup = 0.72 }) {
        const at0 = follow?.();
        if (!at0) return;
        const cx = at0.x, cy = at0.y, fy = at0.footY + 3;
        // 6 erupting pits around caster -> 6 mossy boulders orbit like a planetary ring, decreasing 1 by 1 as each fires!
        const pits = Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * TAU + 0.25;
          return { x: cx + Math.cos(a) * 54, y: fy + Math.sin(a) * 24 };
        });
        for (const pt of pits) pebbles(pt.x, pt.y, 4, 24, [82, 78, 72], 5.5, 4);
        live(windup + 1.15, (h, t, dt, g) => {
          const at = follow?.() ?? { x: cx, y: cy, footY: fy - 3 };
          // Double grey eruption rings at pits during rise (0..0.28s).
          if (h.age < 0.28) {
            const rk = h.age / 0.28, rf = 1 - rk;
            for (const pt of pits) {
              groundRing(g.under ?? g.top, pt.x, pt.y, 12 + 16 * rk, 0x726e68, 0.82 * rf, 2.5);
              groundRing(g.under ?? g.top, pt.x, pt.y, 6 + 10 * rk, 0xb8b2a8, 0.65 * rf, 1.5);
            }
          }
          // Number of boulders still orbiting drops by 1 every 0.19s after windup.
          const launched = h.age < windup ? 0 : Math.min(6, 1 + Math.floor((h.age - windup) / 0.19));
          const remain = 6 - launched;
          if (remain <= 0) return;
          const rise = Math.min(1, h.age / 0.2);
          for (let i = 0; i < remain; i++) {
            const a = h.age * 5.6 + (i / 6) * TAU;
            const ox = at.x + Math.cos(a) * 54;
            const oy = (at.footY - 26 * rise) + Math.sin(a) * 22;
            this.mossyStone(g, ox, oy, 13, 0.98);
          }
        });
        // Persistent dark-grey pit cracks around caster lasting 5.5 s.
        live(5.5, (h, t, dt, g) => {
          const fade = t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15;
          for (const pt of pits) {
            (g.under ?? g.top).ellipse(pt.x, pt.y, 11, 5).fill({ color: 0x3a3834, alpha: 0.72 * fade });
          }
        });
      },
      projectile({ follow, life = 0.9 }) {
        const pts = [];
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const arcY = -Math.sin(Math.min(1, h.age / 0.34) * Math.PI) * 22;
          const bx = at.x, by = at.y + arcY * (1 - (at.approach ?? 0));
          pts.push({ x: bx, y: by, born: h.age });
          while (pts.length > 0 && h.age - pts[0].born > 0.14) pts.shift();
          if (pts.length >= 2) {
            for (let i = 1; i < pts.length; i++) {
              const a = Math.max(0, 1 - (h.age - pts[i].born) / 0.14);
              g.top.moveTo(pts[i - 1].x, pts[i - 1].y).lineTo(pts[i].x, pts[i].y)
                .stroke({ color: 0xd8c488, width: 4 * a, alpha: 0.78 * a });
            }
          }
          this.mossyStone(g, bx, by, 14, 0.98);
        });
      },
      hit({ x, y, groundY }) {
        whiteBloom(x, y - 4, 12, 26, 0.1);
        live(0.24, (h, t, dt, g) => {
          const fade = 1 - t;
          g.part?.("granite", "shale-spray", t, x, y, {scale: 0.60, alpha: fade});
          groundRing(g.under ?? g.top, x, groundY + 4, 18 + 34 * t, 0x8a847c, 0.88 * fade, 3.5);
        });
        pebbles(x, groundY + 5, 5, 76, [84, 80, 74], 5.5, 4);
      }
    },

    // ------------------------------------------------------------------ Head Smash
    headSmash: {
      cast({ follow, angle = 0, windup = 0.48 }) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        // Continuous backward brown dirt dust spray behind feet + warm sand-tan rocky sheen on head during charge.
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (!g.part?.("granite", "shield-brow", t, at.x + dx * 15, at.y - 7 + dy * 15, {rotation: angle, scale: 0.48 + 0.28 * t})) g.add.circle(at.x + dx * 10, at.y - 10 + dy * 10, 14 + 8 * t).fill({ color: 0xffe098, alpha: 0.38 });
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.055) {
            h.acc -= 0.055;
            spawnP({ shape: 'pxpuff', x: at.x - dx * 16, y: at.footY - dy * 16, vx: -dx * (110 + rand() * 70), vy: -dy * 90 - 18 - rand() * 24,
              size: 8, size1: 15, stops: [[0, [168, 138, 102], 0.85], [1, [140, 114, 86], 0]], add: false, life: 0.32, drag: 0.9 });
          }
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.();
        const sx = at0?.x ?? 0, sfy = (at0?.footY ?? 0) + 4;
        const c = Math.cos(angle), s = Math.sin(angle), dir = c >= 0 ? 1 : -1;
        let endX = sx, endFy = sfy;
        // 4 crisp white horizontal speed lines ahead of head + sand-tan rush dust along dash path.
        live(0.45, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          endX = at.x; endFy = at.footY + 4;
          if (!g.part?.("granite", "shield-brow", t, at.x + c * 22, at.y + s * 22 - 4, {rotation: angle, scale: 0.92})) {
            for (let i = -1.5; i <= 1.5; i += 1) {
              const lx = at.x + c * 24 - s * i * 10, ly = at.y + s * 24 + c * i * 10;
              g.add.moveTo(lx, ly).lineTo(lx + c * 48, ly + s * 48).stroke({color: 0xffffff, width: 2.6, alpha: 0.90});
            }
          }
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.025) {
            h.acc -= 0.025;
            spawnP({ shape: 'pxpuff', x: at.x - c * 18, y: at.footY, vx: -c * 55, vy: -12, size: 9, size1: 16,
              stops: [[0, [186, 154, 112], 0.78], [1, [154, 128, 96], 0]], add: false, life: 0.42, drag: 0.9 });
          }
        });
        // Stepped earthen dust & pebble wake along dash (replaces 5.5s skinny straight ground wire).
        pebbles(sx, sfy, 9, 32, [108, 88, 66], 2.4, 5.5);
        live(0.68, (h, t, dt, g) => {
          const fade = 1 - t;
          for (let i = 0; i < 5; i++) {
            const u = (i + 0.5) / 5;
            px.puff(g.under ?? g.top, sx + (endX - sx) * u, sfy + (endFy - sfy) * u, 12 + (i % 2) * 4, 0x887258, 0.62 * fade);
          }
        });
      },
      hit({ x, y, groundY }) {
        // Post-black-HS: 0.36s bright 10-point yellow-white starburst -> HUGE billowing grey-brown dust cloud + wide ground ring + persistent black spiderweb crack!
        const puffs = Array.from({ length: 11 }, (_, i) => {
          const a = (i / 11) * TAU + 0.3;
          return { ox: Math.cos(a) * (32 + (i % 3) * 18), oy: Math.sin(a) * (16 + (i % 2) * 14) - 18, r: 22 + (i % 3) * 8 };
        });
        live(0.95, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          if (post < 0.38) {
            const sk = post / 0.38;
            const sf = sk < 0.72 ? 1 : 1 - (sk - 0.72) / 0.28;
            const beat = 0.88 + 0.12 * Math.sin(h.age * 48);
            g.part?.("granite", "shale-spray", sk, x, y, {scale: 1.45, alpha: sf});
            spiky(g.top, x, y, 62 * beat, 10, 0xd88820, 0.94 * sf, h.seed);
            spiky(g.top, x, y, 52 * beat, 10, 0xffd258, 0.96 * sf, h.seed + 0.2);
            spiky(g.add, x, y, 34 * beat, 10, 0xffffff, 0.98 * sf, h.seed + 0.4);
          }
          if (post >= 0.3) {
            const ck = Math.min(1, (post - 0.3) / 0.56);
            const cf = ck < 0.25 ? ck / 0.25 : ck < 0.65 ? 1 : 1 - (ck - 0.65) / 0.35;
            px.ring(g.under ?? g.top, x, groundY + 4, 48 + 96 * ck, 0x8e7c66, 0xe8dac4, 0.92 * cf, 7 - 3.5 * ck);
            if (g.part?.("granite", "salt-dust", ck, x, groundY, {layer: "under", scale: 1.98, alpha: cf})) return;
            for (const pf of puffs) {
              const ex = 0.6 + 0.65 * ck;
              px.puff(g.under ?? g.top, x + pf.ox * ex, groundY + pf.oy * ex, pf.r * (0.72 + 0.32 * ck), 0x8a7d6d, 0.88 * cf);
            }
          }
        });
        for (let i = 0; i < 14; i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'shard', x, y: groundY - 4, vx: Math.cos(a) * (130 + rand() * 170), vy: Math.sin(a) * 90 - 60,
            vz: 140 + rand() * 120, gravity: 430, size: 5 + rand() * 3, size1: 3, rot: a, vrot: (rand() - 0.5) * 12,
            stops: [[0, [94, 88, 82], 0.96], [1, [68, 64, 60], 0]], add: false, life: 0.62 });
        }
        pebbles(x, groundY + 6, 16, 128, [82, 78, 74], 5.5, 5);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 64, pal: 'earth', life: 5.5 });
        dizzy(x, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Power Gem
    powerGem: {
      cast({ follow, angle = 0, windup = 0.32 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Glowing red chest gem + soft pink halo + 5 flashing pink light rays radiating outward.
        live(Math.max(0.22, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const gx = at.x + Math.cos(angle) * 19, gy = at.y - 6 + Math.sin(angle) * 19;
          g.add.circle(gx, gy, 20 + 12 * t).fill({ color: 0xff62b8, alpha: 0.36 * (0.5 + 0.5 * t) });
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * TAU + h.age * 5;
            g.add.moveTo(gx + Math.cos(a) * 10, gy + Math.sin(a) * 10)
              .lineTo(gx + Math.cos(a) * (24 + 14 * t), gy + Math.sin(a) * (24 + 14 * t))
              .stroke({ color: 0xff9ad8, width: 2.5, alpha: 0.85 });
          }
          if (g.part?.("granite", "ruby", t, gx, gy, {scale: 0.52 + 0.16 * t})) return;
          g.top.circle(gx, gy, 9 + 2 * t).fill({ color: 0x7c1230, alpha: 0.95 });
          g.top.circle(gx, gy, 7 + 1.5 * t).fill({ color: 0xff2854, alpha: 0.98 });
          g.add.circle(gx + 2, gy - 2, 3.2).fill({ color: 0xffffff, alpha: 0.96 });
        });
      },
      projectile({ follow, life = 0.85 }) {
        const at0 = follow?.();
        const ox = at0?.x ?? 0, oy = at0?.y ?? 0;
        const colors = [0xff2a5a, 0xffd22a, 0xa84cff];
        const col = colors[Math.floor(rand() * 3)];
        // A short, stepped trail follows each jewel without drawing a solid beam through the caster.
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const bx = at.x, by = at.y;
          const dx = bx - ox, dy = by - oy;
          const tail = Math.min(1, 52 / Math.max(1, Math.hypot(dx, dy)));
          for (let i = 1; i <= 5; i++) {
            const u = tail * i / 5;
            px.disc(g.top, bx - dx * u, by - dy * u, 7 - i, i < 3 ? 0xffe4be : col, 0.96 - i * 0.12);
          }
          if (g.part?.("granite", "ruby", (h.age * 4) % 1, bx, by, {scale: 0.72, tint: col === 0xffd22a ? 0xffdf9d : col === 0xa84cff ? 0xdab1ff : 0xffffff})) return;
          g.top.circle(bx, by, 12).fill({ color: 0x3a1230, alpha: 0.94 });
          g.top.circle(bx, by, 9.5).fill({ color: col, alpha: 0.98 });
          g.add.circle(bx + 3, by - 3, 4).fill({ color: 0xffffff, alpha: 0.98 });
        });
      },
      hit({ x, y }) {
        // Spread shots carry no final flag. Let the last actual glint decay in place.
        live(0.31, (h, t, dt, g) => {
          const fade = 1 - t * t;
          if (g.part?.("granite", "prism-flash", t, x, y, {scale: 1.12 - 0.2 * t, alpha: fade})) return;
          spiky(g.top, x, y, 34 * (0.75 + 0.35 * t), 8, 0xff58b4, 0.92 * fade, h.seed);
          star4(g.add, x, y - 4, 28 * fade, 0xffffff, 0.98 * fade);
        });
      }
    },

    // ------------------------------------------------------------------ Rock Tomb
    rockTomb: {
      cast({ follow, windup = 0.72 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, sFoot = at0.footY + 3;
        // Jagged brown takeoff dust ring at p=0.26, then landing dust ring + persistent caster crack at p=0.96!
        live(windup + 0.34, (h, t, dt, g) => {
          const takeAt = windup * 0.26, landAt = windup * 0.94;
          if (h.age >= takeAt && h.age < takeAt + 0.34) {
            const rk = (h.age - takeAt) / 0.34, rf = 1 - rk;
            groundRing(g.under ?? g.top, sx, sFoot, 24 + 86 * rk, 0x866848, 0.9 * rf, 6 - 3 * rk);
            groundRing(g.under ?? g.top, sx, sFoot, 16 + 58 * rk, 0xb8966e, 0.75 * rf, 3);
          }
          if (h.age >= landAt) {
            if (!h.landed) {
              h.landed = true;
              dust(sx, sFoot, 8, [160, 134, 104], 100);
              pebbles(sx, sFoot + 2, 10, 76, [98, 86, 74], 5.5, 5);
              addDecal({ x: sx, y: sFoot + 3, kind: 'crack', radius: 42, pal: 'earth', life: 5.5 });
            }
            const lk = Math.min(1, (h.age - landAt) / 0.32), lf = 1 - lk;
            (g.under ?? g.top).ellipse(sx, sFoot, 34 + 62 * lk, 15 + 26 * lk).fill({ color: 0x9e886e, alpha: 0.35 * lf });
            groundRing(g.under ?? g.top, sx, sFoot, 24 + 78 * lk, 0x7e6042, 0.92 * lf, 6 - 3.5 * lk);
          }
        });
      },
      hit({ x, y, groundY }) {
        // Five slabs break the surface on contact and crumble from the crown.
        const slabs = [
          { bx0: -76, bx1: -44, tipX: -12, tipH: 176, col: 0x6a543c },
          { bx0: -50, bx1: -18, tipX: -6, tipH: 196, col: 0x8e7252 },
          { bx0: -22, bx1: 14, tipX: 0, tipH: 204, col: 0xa68864 },
          { bx0: 10, bx1: 46, tipX: 8, tipH: 194, col: 0x886c4e },
          { bx0: 40, bx1: 76, tipX: 14, tipH: 174, col: 0x644e38 }
        ];
        const fy = groundY + 8;
        live(0.88, (h, t, dt, g) => {
          const post = h.age;
          if (post < 0.16) {
            const k = post / 0.16;
            if (!g.part?.("granite", "shale-spray", k, x, y, {scale: 1.24, alpha: 1 - k})) {
              px.burst(g.add, x, y, 38, 8, 0xffc584, 0xfff0cc, 1 - k, h.seed);
            }
          }
          if (!h.erupted) {
            h.erupted = true;
            for (let i = 0; i < 12; i++) {
              const a = -Math.PI / 2 + (rand() - 0.5) * 2.2;
              spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 90, y: fy - 6, vx: Math.cos(a) * (120 + rand() * 140), vy: Math.sin(a) * 110,
                vz: 140 + rand() * 120, gravity: 430, size: 7 + rand() * 4, size1: 5, rot: a, vrot: (rand() - 0.5) * 10,
                stops: [[0, [118, 96, 72], 0.96], [1, [82, 68, 52], 0]], add: false, life: 0.65 });
            }
          }
          if (post < 0.88) {
            const grow = 0.17 + 0.83 * Math.min(1, post / 0.12);
            const crumble = post < 0.72 ? 0 : (post - 0.72) / 0.16;
            const scaleH = grow * (1 - crumble * 0.85);
            const alpha = 1 - crumble * 0.75;
            if (crumble > 0.05 && !h.shattered) {
              live(0.44, (chip, u, step, draw) => { draw.part?.("granite", "shale-spray", u, x, y, {scale: 1.85, alpha: 1 - u}); });
              h.shattered = true;
              for (let i = 0; i < 28; i++) {
                const a = -Math.PI / 2 + (rand() - 0.5) * 2.6;
                const spd = 120 + rand() * 210;
                spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 100, y: fy - 30 - rand() * 140, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.7,
                  vz: 160 + rand() * 160, gravity: 380, size: 8 + rand() * 5, size1: 6, rot: a, vrot: (rand() - 0.5) * 12,
                  stops: [[0, [126, 102, 76], 0.98], [0.75, [96, 78, 58], 0.9], [1, [74, 60, 46], 0]], add: false, life: 1.2 + rand() * 0.35 });
              }
              dust(x, fy - 12, 10, [160, 138, 112], 125);
            }
            for (const sl of slabs) {
              const th = sl.tipH * scaleH;
              const mid = (sl.bx0 + sl.bx1) * 0.5, lean = sl.tipX - mid;
              if (g.part?.("granite", "strata-pillar", grow, x + mid, fy, {layer: "under", rotation: Math.atan2(lean * grow, Math.max(1, th)), scaleX: (sl.bx1 - sl.bx0) / 50, scaleY: Math.hypot(th, lean * grow) / 92, tint: sl.col === 0xa68864 ? 0xffebcc : 0xd3bbac, alpha})) continue;
              (g.under ?? g.top).poly([x + sl.bx0 - 2, fy + 2, x + sl.tipX, fy - th - 4, x + sl.bx1 + 2, fy + 2]).fill({ color: 0x34281c, alpha });
              (g.under ?? g.top).poly([x + sl.bx0, fy, x + sl.tipX, fy - th, x + sl.bx1, fy]).fill({ color: sl.col, alpha });
            }
          }
        });
        addDecal({ x, y: fy, kind: 'crack', radius: 56, pal: 'earth', life: 5.5 });
        dizzy(x, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Rock Wrecker
    rockWrecker: {
      // Massive faceted purple-grey polyhedron boulder with bright upper-right face and deep lower-left shadow.
      facetedBoulder(g, x, y, r, alpha = 1) {
        if (!g || alpha <= 0.02 || r < 3) return;
        if (g.part?.("granite", "basalt-core", 0, x, y, {scale: r / 40, alpha})) return;
        const pts = [
          x - r * 0.92, y + r * 0.25, x - r * 0.78, y - r * 0.62, x - r * 0.12, y - r * 0.98,
          x + r * 0.68, y - r * 0.76, x + r * 0.98, y - r * 0.08, x + r * 0.76, y + r * 0.72,
          x + r * 0.06, y + r * 0.96, x - r * 0.64, y + r * 0.78
        ];
        g.top.poly(pts.map((v, i) => i % 2 === 0 ? x + (v - x) * 1.08 : y + (v - y) * 1.08)).fill({ color: 0x222030, alpha });
        g.top.poly(pts).fill({ color: 0x5c5872, alpha });
        // Bright upper-right lit facet.
        g.top.poly([x - r * 0.12, y - r * 0.92, x + r * 0.64, y - r * 0.72, x + r * 0.92, y - r * 0.08, x + r * 0.14, y + r * 0.04, x - r * 0.22, y - r * 0.28])
          .fill({ color: 0x9490ac, alpha });
        // Deep lower-left shadow facet.
        g.top.poly([x - r * 0.86, y + r * 0.22, x - r * 0.22, y - r * 0.12, x + r * 0.14, y + r * 0.08, x + r * 0.06, y + r * 0.9, x - r * 0.6, y + r * 0.74])
          .fill({ color: 0x3b384e, alpha });
      },
      cast({ follow, angle = 0, windup = 0.85 }) {
        const at0 = follow?.();
        if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        pebbles(at0.x, at0.footY + 4, 12, 86, [114, 98, 86], 5.5, 5);
        const shards = Array.from({ length: 6 }, (_, i) => ({
          a: (i / 6) * TAU + 0.4,
          dist: 64 + (i % 2) * 20
        }));
        // 6 purple-grey fragments fly inward (0..0.42s) -> form & swell into giant 1x body boulder (0.42..0.85s) lifted high right before throw!
        live(Math.max(0.4, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const bx = at.x + Math.cos(angle) * 32, by = at.y + Math.sin(angle) * 32 - 8 - (t > 0.82 ? ((t - 0.82) / 0.18) * 20 : 0);
          if (t < 0.48) {
            const k = t / 0.48;
            for (const s of shards) {
              const sx = bx + Math.cos(s.a) * s.dist * (1 - k);
              const sy = by + Math.sin(s.a) * s.dist * 0.55 * (1 - k);
              this.facetedBoulder(g, sx, sy, 8 + 4 * k, 0.95);
            }
            if (k > 0.45) this.facetedBoulder(g, bx, by, 18 * ((k - 0.45) / 0.55), 0.96);
          } else {
            const k = (t - 0.48) / 0.52;
            const r = 18 + 18 * Math.min(1, k * 1.4);
            this.facetedBoulder(g, bx, by, r, 0.98);
          }
        });
      },
      release({ follow, angle = 0 }) {
        const at = follow?.();
        if (!at) return;
        const rx = at.x, ry = at.y - 6, dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Crisp tall white curved arm-throw sweep arc right at launch + dust puff behind.
        dust(rx - dir * 18, at.footY + 2, 5, [152, 146, 142], 70);
        live(0.18, (h, t, dt, g) => {
          // CAST_RELEASE precedes the first projectile draw by one simulation step.
          if (!h.thrown) {
            h.thrown = true;
            this.facetedBoulder(g, rx + Math.cos(angle) * 48, ry + Math.sin(angle) * 48 - 9, 35, 0.98);
          }
          crescent(g.add, rx + dir * 24, ry, 84, dir, 0xffffff, 0.94 * (1 - t), 11);
        });
      },
      projectile({ follow, life = 1.2 }) {
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const fy = at.footY ?? (at.y + 20);
          // Ground shadow directly beneath the massive straight-flying boulder.
          (g.under ?? g.top).ellipse(at.x, fy + 5, 34, 12).fill({ color: 0x262630, alpha: 0.45 });
          this.facetedBoulder(g, at.x, at.y, 35, 0.98);
        });
      },
      hit({ x, y, groundY }) {
        // Post-white-HS: bright white star burst + 3 expanding concentric purple-grey elliptical rings (1x -> 3.5x) + purple-grey smoke + 14 shards + persistent black crack!
        live(0.46, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          const k = Math.min(1, post / 0.38);
          const fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
          if (post < 0.24) {
            const sf = 1 - post / 0.24;
            spiky(g.add, x, y, 48 * (0.8 + 0.3 * (post / 0.24)), 10, 0xffffff, 0.98 * sf, h.seed);
          }
          g.part?.("granite", "shale-spray", k, x, y, {scale: 1.72, tint: 0xd9bffa, alpha: fade});
          groundRing(g.under ?? g.top, x, groundY + 4, 34 + 102 * k, 0x56526c, 0.92 * fade, 5 - 2.5 * k);
          groundRing(g.under ?? g.top, x, groundY + 4, 24 + 78 * k, 0x8a86a4, 0.84 * fade, 3.5 - 1.5 * k);
          groundRing(g.under ?? g.top, x, groundY + 4, 14 + 52 * k, 0xb8b4cc, 0.72 * fade, 2);
          (g.under ?? g.top).circle(x, groundY - 12, 34 * (0.7 + 0.4 * k)).fill({ color: 0x6e6a82, alpha: 0.55 * fade });
        });
        for (let i = 0; i < 14; i++) {
          const a = -Math.PI / 2 + (rand() - 0.5) * 2.4;
          spawnP({ shape: 'shard', x, y: y - 4, vx: Math.cos(a) * (130 + rand() * 170), vy: Math.sin(a) * 110,
            vz: 140 + rand() * 120, gravity: 430, size: 7 + rand() * 4, size1: 3, rot: a, vrot: (rand() - 0.5) * 12,
            stops: [[0, [132, 128, 152], 0.96], [1, [74, 70, 92], 0]], add: false, life: 0.62 });
        }
        pebbles(x, groundY + 6, 14, 110, [94, 90, 108], 5.5, 5);
        addDecal({ x, y: groundY + 8, kind: 'crack', radius: 54, pal: 'earth', life: 5.5 });
        dizzy(x, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Rock Slide (v2 api.px, 3-side ambush mounds)
    rockSlide: {
      greyBoulder(g, x, y, r, alpha = 1) {
        if (!g || alpha <= 0.02 || r < 3) return;
        px.disc(g.top, x, y, r + 2, 0x262422, alpha);
        px.disc(g.top, x, y, r, 0x5c5854, alpha);
        px.disc(g.top, x - r * 0.26, y - r * 0.28, r * 0.62, 0x8e8a84, alpha);
        px.disc(g.top, x - r * 0.34, y - r * 0.36, r * 0.26, 0xc8c4be, alpha * 0.94);
      },
      rubbleMound(g, x, y, alpha = 1) {
        if (!g || alpha <= 0.02) return;
        px.disc(g.top, x - 12, y + 2, 10, 0x38322c, alpha);
        px.disc(g.top, x + 12, y + 2, 9, 0x38322c, alpha);
        px.disc(g.top, x, y - 2, 13, 0x564e46, alpha);
        px.disc(g.top, x - 3, y - 5, 6, 0x867c72, alpha * 0.9);
      },
      cast({ follow, windup = 0.22 }) {
        live(Math.max(0.16, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = at.footY ?? (at.y + 22);
          px.ring(g.top, at.x, fy + 3, 18 + 14 * t, 0x6c645a, 0xb8b0a6, 0.85, 4);
          this.rubbleMound(g, at.x, fy + 2, 0.85 * t);
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        let baseX = null, baseY = null;
        const mounds = [];
        // Tracks 3 ambush spots around target (left at ~0.12s, right at ~0.64s, below at ~1.20s):
        // each pops up a persistent rubble mound, hoists a round dark-grey boulder overhead, then short-lobs it onto target's head!
        live(1.78, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) { h.age = h.life; return; }
          if (h.age >= 0.12 && baseX === null) {
            baseX = at.x;
            baseY = at.footY ?? (at.y + 22);
          }
          if (baseX === null) {
            // Brief underground burrow dust trail from start to Spot 0.
            px.puff(g.top, at.x, (at.footY ?? (at.y + 22)) - 2, 11, 0x766c62, 0.82);
            return;
          }
          const tgtX = baseX + dir * 78;
          const tgtY = baseY - 26;
          const spots = [
            { x: baseX, y: baseY, t0: 0.12, hoistEnd: 0.30, hitAt: 0.48 },
            { x: baseX + dir * 158, y: baseY - 6, t0: 0.62, hoistEnd: 0.82, hitAt: 1.04 },
            { x: baseX + dir * 58, y: baseY + 66, t0: 1.18, hoistEnd: 1.38, hitAt: 1.60 }
          ];
          for (let i = 0; i < spots.length; i++) {
            const sp = spots[i];
            if (h.age >= sp.t0 && !mounds[i]) {
              mounds[i] = { x: sp.x, y: sp.y, born: h.age };
              pebbles(sp.x, sp.y + 2, 6, 44, [94, 88, 82], 4.5, 4.5);
              addDecal({ x: sp.x, y: sp.y + 3, kind: 'crack', radius: 28, pal: 'earth', life: 4.8 });
            }
            if (h.age >= sp.t0 && h.age < sp.t0 + 0.16) {
              const ek = (h.age - sp.t0) / 0.16;
              px.puff(g.top, sp.x, sp.y - 6, 13 * (1 - ek * 0.4), 0x82786e, 0.84 * (1 - ek));
            }
            if (h.age >= sp.t0 && h.age < sp.hoistEnd) {
              const hk = (h.age - sp.t0) / Math.max(0.01, sp.hoistEnd - sp.t0);
              const bx = sp.x, by = sp.y - 38 - 18 * Math.min(1, hk * 1.4);
              if (!g.part?.('rocks','boulder',hk*.15,bx,by,{scale:1.23})) this.greyBoulder(g,bx,by,14,.98);
            } else if (h.age >= sp.hoistEnd && h.age <= sp.hitAt + 0.03) {
              const u = Math.min(1, (h.age - sp.hoistEnd) / Math.max(0.01, sp.hitAt - sp.hoistEnd));
              const gx = sp.x + (tgtX - sp.x) * u;
              const gy = sp.y + (baseY - sp.y) * u;
              const arcY = -56 * (1 - u) - 26 * u - Math.sin(u * Math.PI) * 92;
              if (!g.part?.('rocks','shadow',1-Math.min(1,-arcY/130),gx,gy+3,{layer:'under',scale:1.2})) g.top.ellipse(gx, gy + 3, 13, 5.5).fill({ color: 0x22201e, alpha: 0.42 });
              if (!g.part?.('rocks','boulder',u,gx,gy+arcY,{scale:1.3})) this.greyBoulder(g,gx,gy+arcY,15,.98);
            }
          }
        });
        // All 3 surrounding rubble mounds persist for 4.8 s around target.
        live(4.8, (h, t, dt, g) => {
          const fade = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          for (const m of mounds) {
            if (m) this.rubbleMound(g, m.x, m.y + 2, 0.92 * fade);
          }
        });
      },
      hit({ x, y, groundY, final = false, angle = 0 }) {
        rockScatter(live,x,groundY ?? y+20,angle,final?1.5:1.1);
        const headY = y - 16;
        // Crisp top-of-head white shatter burst + upward white/light-grey rock shards!
        live(final ? 0.46 : 0.32, (h, t, dt, g) => {
          const fade = 1 - t;
          if (t < 0.55) {
            const bf = 1 - t / 0.55;
            px.burst(g.add, x, headY, (final ? 56 : 42) * (0.8 + 0.35 * t), final ? 10 : 8, 0xe8e4dc, 0xffffff, 0.98 * bf, h.seed);
          }
          px.ring(g.top, x, groundY + 4, (18 + (final ? 58 : 38) * t), 0x867e76, 0xe8e4dc, 0.84 * fade, 4);
          px.puff(g.top, x - 12 * t, headY + 10, (12 + 6 * t), 0x8a827a, 0.72 * fade);
          px.puff(g.top, x + 12 * t, headY + 10, (11 + 6 * t), 0x766e66, 0.7 * fade);
        });
        for (let i = 0; i < (final ? 12 : 7); i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 1.9;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 16, y: headY, vx: Math.cos(a) * (95 + rand() * 135), vy: Math.sin(a) * (110 + rand() * 90),
            vz: 140 + rand() * 110, gravity: 460, size: 5 + rand() * 3, size1: 3, rot: a, vrot: (rand() - 0.5) * 12,
            stops: [[0, [246, 244, 240], 0.98], [0.5, [180, 176, 170], 0.9], [1, [110, 106, 100], 0]], add: false, life: 0.48 });
        }
        pebbles(x, groundY + 4, final ? 9 : 4, 58, [96, 92, 86], 4.2, 4.5);
        if (final) addDecal({ x, y: groundY + 5, kind: 'crack', radius: 42, pal: 'earth', life: 4.8 });
      }
    },

    // ------------------------------------------------------------------ Rollout (v2 api.px, 2D widening curved loops)
    rollout: {
      cast({ follow, windup = 0.2 }) {
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = at.footY ?? (at.y + 22);
          px.ring(g.under ?? g.top, at.x, fy + 3, 18 + 16 * t, 0xc8965c, 0xfff0cc, 0.86, 4);
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const trackPts = [];
        live(1.48, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const fy = at.footY ?? (at.y + 22);
          const previous = trackPts[trackPts.length - 1];
          const heading = previous && Math.hypot(at.x - previous.x, fy + 3 - previous.y) > 1 ? Math.atan2(fy + 3 - previous.y, at.x - previous.x) : (h.heading ?? angle);
          h.heading = heading;
          const stage = Math.min(3, Math.floor(h.age / 0.36));
          trackPts.push({ x: at.x, y: fy + 3 });
          if (trackPts.length > 72) trackPts.shift();
          // Curved white brush speed arcs wrapping right around the spinning body on Passes 3-4!
          if (!g.part?.("granite", "roll-rim", (h.age * (2.4 + stage)) % 1, at.x, at.y, {rotation: heading, scale: 0.68 + stage * 0.12, alpha: 0.86}) && stage >= 2) {
            const spinA = h.age * (20 + stage * 5) * dir;
            px.slash(g.add, at.x, at.y, 34 + stage * 8, spinA, 1.45, 11 + stage * 2, 0xf0e4d0, 0xffffff, 0.95);
            px.slash(g.top, at.x, at.y, 28 + stage * 6, spinA + Math.PI, 1.2, 8 + stage * 2, 0xc8965c, 0xfff0cc, 0.86);
          }
          // Drifting ground dust puffs & pebbles strictly behind rolling trajectory (never a detached static boulder!).
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.04) {
            h.acc -= 0.04;
            spawnP({ shape: 'pxpuff', x: at.x - Math.cos(heading) * 12 + (rand() - 0.5) * 10, y: fy - Math.sin(heading) * 12, vx: -Math.cos(heading) * 48, vy: -Math.sin(heading) * 48 - 18,
              size: 7 + stage * 2, size1: 12 + stage * 2, stops: [[0, [166, 144, 118], 0.8], [1, [126, 108, 86], 0]], add: false, life: 0.26, drag: 0.9 });
            pebbles(at.x, fy + 3, 2, 22, [104, 88, 70], 3.4, 4);
          }
        });
        // Persistent 2D curved intersecting rolling ground tracks!
        live(4.8, (h, t, dt, g) => {
          const fade = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          for (let i = 1; i < trackPts.length; i++) {
            const a = trackPts[i - 1], b = trackPts[i];
            if (Math.hypot(b.x - a.x, b.y - a.y) > 95) continue;
            if (i % 3 === 0) continue;
            (g.under ?? g.top).moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color: 0x4c3d30, width: 4.5, alpha: 0.72 * fade });
          }
        });
      },
      hit({ x, y, groundY, angle = 0, hitIndex = 0, final = false, caster }) {
        const idx = hitIndex ?? (final ? 3 : 0);
        const big = final || idx >= 3;
        const sc = 0.74 + idx * 0.22;
        // Trace the rolling body's leading edge into the actual contact, including curved passes.
        live(0.12, (h, t, dt, g) => {
          const body = caster?.();
          if (!body) return;
          const dx = x - body.x, dy = y - body.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 12) return;
          const bend = Math.min(16, distance * 0.14) * (idx % 2 ? 1 : -1);
          const midX = body.x + dx * 0.54 - dy / distance * bend;
          const midY = body.y + dy * 0.54 + dx / distance * bend;
          const segments = [[body.x, body.y, midX, midY], [midX, midY, x, y]];
          for (const [ax, ay, bx, by] of segments) {
            g.part?.("granite", "grit-wake", t, ax + (bx - ax) * 0.63, ay + (by - ay) * 0.63, {
              rotation: Math.atan2(by - ay, bx - ax), scaleX: Math.hypot(bx - ax, by - ay) / 104,
              scaleY: (big ? 0.92 : 0.62) * (1 - t * 0.45), alpha: 1 - t * t
            });
          }
        });
        const puffs = Array.from({ length: big ? 8 : 4 }, (_, i) => {
          const a = (i / (big ? 8 : 4)) * TAU + 0.3;
          return { ox: Math.cos(a) * (24 + (i % 2) * 18) * sc, oy: Math.sin(a) * 14 * sc - 10, r: (12 + (i % 3) * 5) * sc };
        });
        live(big ? 0.72 : 0.34, (h, t, dt, g) => {
          const fade = t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5;
          const sprayed = g.part?.("granite", "shale-spray", t, x, y, {scale: big ? 1.8 : 0.65 + idx * 0.18, rotation: angle, alpha: fade});
          if (!sprayed && t < 0.5) {
            const bf = 1 - t / 0.5;
            if (big) {
              // Massive spiky white starburst finisher!
              px.burst(g.top, x, y, 76 * (0.85 + 0.3 * t), 12, 0xf2e4cc, 0xffffff, 0.98 * bf, h.seed);
              px.burst(g.add, x, y, 58 * (0.88 + 0.25 * t), 12, 0xffffff, 0xffffff, 0.98 * bf, h.seed + 0.25);
            } else {
              px.burst(g.top, x, y, 34 * sc * (0.82 + 0.3 * t), 8, idx >= 2 ? 0xffe49c : 0xc8965c, 0xffffff, 0.96 * bf, h.seed);
            }
            if (idx >= 2) {
              px.slash(g.add, x, y, (big ? 58 : 46) * sc, angle, 1.4, (big ? 15 : 12) * sc, 0xf2e4cc, 0xffffff, 0.96 * bf);
            }
          }
          px.ring(g.under ?? g.top, x, groundY + 4, (22 + (big ? 96 : 50) * t) * sc, 0xb88652, 0xfff0cc, 0.9 * fade, (big ? 7 : 5) * (1 - t * 0.4));
          if (big) {
            px.ring(g.under ?? g.top, x, groundY + 4, (14 + 64 * t) * sc, 0x8e6c46, 0xe8dac4, 0.78 * fade, 4);
          }
          for (const pf of puffs) {
            px.puff(g.under ?? g.top, x + pf.ox * (0.5 + 0.65 * t), groundY + pf.oy * (0.5 + 0.65 * t), pf.r * (0.7 + 0.35 * t), 0x94806a, 0.85 * fade);
          }
        });
        pebbles(x, groundY + 5, big ? 14 : 5, big ? 112 : 60, [98, 84, 68], 4.2, big ? 5.5 : 4);
        if (big) {
          for (let i = 0; i < 12; i++) {
            const a = -Math.PI * 0.5 + (rand() - 0.5) * 2.5;
            spawnP({ shape: 'shard', x, y: groundY - 4, vx: Math.cos(a) * (130 + rand() * 170), vy: Math.sin(a) * 90 - 40,
              vz: 140 + rand() * 110, gravity: 430, size: 6 + rand() * 3, size1: 3, rot: a, vrot: (rand() - 0.5) * 12,
              stops: [[0, [138, 114, 86], 0.96], [1, [82, 68, 52], 0]], add: false, life: 0.55 });
          }
          addDecal({ x, y: groundY + 6, kind: 'crack', radius: 54, pal: 'earth', life: 5.0 });
          dizzy(x, y, 0.55);
        }
      }
    },

    // ------------------------------------------------------------------ Sandstorm (v2 api.px)
    sandstorm: {
      cast({ follow, windup = 0.16 }) {
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = at.footY ?? (at.y + 22);
          px.ring(g.under ?? g.top, at.x, fy + 3, 28 + 16 * t, 0xd4a058, 0xfff0cc, 0.88, 5);
          px.puff(g.top, at.x - 16, fy - 12 * t, 12 + 6 * t, 0xc89a60, 0.82);
          px.puff(g.top, at.x + 16, fy - 16 * t, 11 + 6 * t, 0xb8864c, 0.8);
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.();
        if (!at0) return;
        const cx = at0.x, cy = at0.y, fy = (at0.footY ?? (cy + 22)) + 3;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Phase 1 (0..0.42s): inverted sand-brown funnel around caster + Phase 2 (0.18..0.72s): 4x expanding sand shockwave ring!
        live(0.82, (h, t, dt, g) => {
          if (h.age < 0.44) {
            const fk = h.age / 0.44;
            const ff = fk < 0.25 ? fk / 0.25 : 1 - (fk - 0.25) / 0.75;
            if (!g.part?.("granite", "sand-column", (h.age * 1.2) % 1, cx, fy, {layer: "under", scale: 1.18, tint: 0xf2c48b, alpha: ff})) {
              for (let k = 0; k < 6; k++) {
                const tierY = fy - 4 - k * 20;
                const tierR = 16 + k * 12;
                const wob = Math.sin(h.age * 24 + k * 1.1) * 7;
                px.ring(g.under ?? g.top, cx + wob, tierY, tierR, k % 2 ? 0xd8a258 : 0xb87e3c, 0xfff0cc, 0.9 * ff, 6);
                if (k % 2 === 1) px.puff(g.under ?? g.top, cx + wob * 1.4, tierY - 4, 14 + k * 2, 0xc89454, 0.72 * ff);
              }
            }
          }
          if (h.age >= 0.16) {
            const rk = Math.min(1, (h.age - 0.16) / 0.62);
            const rf = rk < 0.2 ? rk / 0.2 : 1 - (rk - 0.2) / 0.8;
            px.ring(g.under ?? g.top, cx, fy, 30 + 172 * rk, 0xc88e48, 0xffe8b0, 0.92 * rf, 8 - 4 * rk);
            px.ring(g.under ?? g.top, cx, fy, 18 + 120 * rk, 0x9c6c34, 0xe8c488, 0.76 * rf, 5 - 2 * rk);
          }
        });
        // Keep the recovery column around the caster. The rolling sand clears with the pose.
        live(1.6, (h, t, dt, g) => {
          if (h.age < 0.3) return;
          const pk = (h.age - 0.3) / 1.3;
          const pf = pk < 0.12 ? pk / 0.12 : pk < 0.8 ? 1 : 1 - (pk - 0.8) / 0.2;
          // A shallow sweep keeps the funnel distinct from a travelling attack.
          const travel = -44 + 88 * pk;
          const tx = cx + Math.cos(angle) * travel, baseY = fy + Math.sin(angle) * travel;
          if (!g.part?.("granite", "sand-column", (h.age * 1.15) % 1, tx, baseY, {layer: "under", scaleX: 1.72, scaleY: 1.64, tint: 0xe7b87c, alpha: pf})) {
            for (let k = 0; k < 10; k++) {
              const frac = k / 9;
              const sy = baseY - k * 22;
              const sway = Math.sin(h.age * 16 + k * 0.85) * (10 + k * 2.5);
              const rw = 24 + frac * 68;
              px.ring(g.under ?? g.top, tx + sway, sy, rw, k % 2 ? 0xd69a4e : 0xb07634, 0xffebc2, 0.86 * pf, 7);
              if (k % 2 === 0) {
                px.puff(g.under ?? g.top, tx + sway + (k % 4 === 0 ? -rw * 0.45 : rw * 0.45), sy - 4, 16 + frac * 14, 0xc8904c, 0.76 * pf);
              }
            }
          }
          // Continuous diagonal drifting orange-tan sand streaks around the caster.
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.035) {
            h.acc -= 0.035;
            const sx = cx + (rand() - 0.5) * 188;
            const sy = cy - 128 + rand() * 158;
            spawnP({ shape: 'streak', x: sx, y: sy, vx: Math.cos(angle) * (280 + rand() * 140), vy: Math.sin(angle) * 280 + 45 + rand() * 40,
              size: 6 + rand() * 4, size1: 2, stretch: 3.4, rot: angle + 0.16,
              stops: [[0, [238, 186, 108], 0.88], [0.6, [198, 140, 68], 0.72], [1, [160, 108, 48], 0]], add: false, life: 0.42 + rand() * 0.18 });
            if (rand() < 0.5) {
              spawnP({ shape: 'px', x: sx, y: sy, vx: Math.cos(angle) * (210 + rand() * 110), vy: Math.sin(angle) * 210 + 28 + rand() * 32,
                size: 4, size1: 3, stops: [[0, [224, 174, 98], 0.85], [1, [168, 120, 62], 0]], add: false, life: 0.48 });
            }
          }
        });
        pebbles(cx, fy, 10, 120, [168, 128, 78], 4.5, 4);
        addDecal({ x: cx, y: fy, kind: 'crack', radius: 44, pal: 'earth', life: 4.5 });
      }
    },

    // ------------------------------------------------------------------ Stealth Rock (v2 api.px)
    stealthRock: {
      pointedStone(g, x, y, r, alpha = 1) {
        if (!g || alpha <= 0.02 || r < 3) return;
        if (g.part?.("granite", "trap-flint", 0, x, y, {scale: r / 27, alpha})) return;
        const pts = [
          x, y - r * 1.38, x + r * 0.74, y - r * 0.18, x + r * 0.48, y + r * 0.96,
          x - r * 0.1, y + r * 1.15, x - r * 0.76, y + r * 0.35, x - r * 0.62, y - r * 0.52
        ];
        g.top.poly(pts.map((v, i) => i % 2 === 0 ? x + (v - x) * 1.14 : y + (v - y) * 1.14)).fill({ color: 0x2a2018, alpha });
        g.top.poly(pts).fill({ color: 0x7c6854, alpha });
        // Lit upper-left facet.
        g.top.poly([x, y - r * 1.28, x + r * 0.12, y + r * 0.12, x - r * 0.68, y + r * 0.3, x - r * 0.56, y - r * 0.48]).fill({ color: 0xb8a084, alpha });
        // Bright tip highlight.
        g.top.poly([x, y - r * 1.26, x + r * 0.24, y - r * 0.45, x - r * 0.2, y - r * 0.48]).fill({ color: 0xe6d4bc, alpha: alpha * 0.92 });
      },
      cast({ follow, windup = 0.26 }) {
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = at.footY ?? (at.y + 22);
          px.ring(g.under ?? g.top, at.x, fy + 3, 18 + 18 * t, 0xa88662, 0xe8d4b8, 0.82 * (1 - t * 0.3), 4);
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.();
        if (!at0) return;
        const cx = at0.x, cy = at0.y, fy = (at0.footY ?? (cy + 22)) + 3;
        const c = Math.cos(angle), s = Math.sin(angle);
        const dir = c >= 0 ? 1 : -1;
        const tgtX = cx + c * 158, tgtY = fy + s * 158;
        const stones = Array.from({ length: 9 }, (_, i) => {
          const a = -1.6 + (i / 8) * 3.2;
          return {
            delay: 0.24 + i * 0.048,
            dur: 0.44 + (i % 3) * 0.05,
            arcH: 108 + (i % 3) * 26,
            r: 10 + (i % 3) * 2.5,
            sx: cx - s * (i - 4) * 10,
            sy: fy - 4 + c * (i - 4) * 10,
            ex: tgtX + c * Math.cos(a) * 57 - s * Math.sin(a) * 46,
            ey: tgtY + s * Math.cos(a) * 57 + c * Math.sin(a) * 46,
            hoverH: 22 + (i % 3) * 14,
            phase: i * 0.95
          };
        });
        // Stomp eruption cluster at caster's feet (0..0.46s).
        live(0.48, (h, t, dt, g) => {
          const fade = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
          px.ring(g.under ?? g.top, cx, fy, 22 + 54 * t, 0x9c7c58, 0xe8d4b8, 0.9 * fade, 6 - 3 * t);
          px.crater(g.under ?? g.top, cx, fy + 2, 34, 0x30241a, 0x9c7c58, 0.84 * fade, h.seed);
          for (let i = 0; i < 6; i++) {
            const ox = cx + (i - 2.5) * 22;
            const rise = Math.sin(Math.min(1, t * 1.4) * Math.PI);
            this.pointedStone(g, ox, fy - 8 - 18 * rise, 9 + (i % 2) * 3, 0.96 * fade);
            px.puff(g.under ?? g.top, ox, fy - 4, 11 * (0.6 + 0.4 * t), 0x8e7c68, 0.72 * fade);
          }
        });
        pebbles(cx, fy + 2, 8, 76, [108, 92, 74], 4.2, 4.5);
        addDecal({ x: cx, y: fy + 2, kind: 'crack', radius: 34, pal: 'earth', life: 4.5 });
        // 9 pointed stones lobbed in high parabolic arcs with tan trails & shadows -> bobbing floating hazard ring around opponent's side!
        live(5.4, (h, t, dt, g) => {
          const fade = t < 0.86 ? 1 : 1 - (t - 0.86) / 0.14;
          for (const st of stones) {
            if (h.age < st.delay) continue;
            const fl = h.age - st.delay;
            if (fl < st.dur) {
              const u = fl / st.dur;
              const gx = st.sx + (st.ex - st.sx) * u;
              const gy = st.sy + (st.ey - st.sy) * u;
              const lift = Math.sin(u * Math.PI) * st.arcH + st.hoverH * u;
              // Dashed tan arc trail behind stone.
              for (let k = 1; k <= 3; k++) {
                const pu = Math.max(0, u - k * 0.08);
                const px0 = st.sx + (st.ex - st.sx) * pu;
                const py0 = st.sy + (st.ey - st.sy) * pu - (Math.sin(pu * Math.PI) * st.arcH + st.hoverH * pu);
                px.disc(g.top, px0, py0, Math.max(2, 4.5 - k), 0xd8be94, 0.72 * (1 - k * 0.22));
              }
              (g.under ?? g.top).ellipse(gx, gy + 3, st.r * 0.9, st.r * 0.36).fill({ color: 0x241e18, alpha: 0.38 });
              this.pointedStone(g, gx, gy - lift, st.r, 0.98);
            } else {
              const bob = Math.sin((fl - st.dur) * 4.2 + st.phase) * 6;
              const sx = st.ex, sy = st.ey - st.hoverH + bob;
              (g.under ?? g.top).ellipse(st.ex, st.ey + 4, st.r * 0.95, st.r * 0.38).fill({ color: 0x241e18, alpha: 0.4 * fade });
              this.pointedStone(g, sx, sy, st.r, 0.96 * fade);
              if (Math.sin(h.age * 7 + st.phase) > 0.72) {
                px.disc(g.add, sx - 2, sy - st.r * 0.7, 3, 0xfff6dc, 0.9 * fade);
              }
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Stone Edge (v2 api.px)
    stoneEdge: {
      stoneSpire(g, x, baseY, w, h, lean = 0, alpha = 1) {
        if (!g || alpha <= 0.02 || h < 5 || sharedInk?.spire(g.top, x, baseY, w, h, lean, alpha)) return;
        const hw = w * 0.5;
        const tipX = x + lean, tipY = baseY - h;
        const pts = [x - hw, baseY, x - hw * 0.72 + lean * 0.35, baseY - h * 0.56, tipX, tipY, x + hw * 0.68 + lean * 0.42, baseY - h * 0.5, x + hw, baseY];
        g.top.poly([x - hw - 3, baseY + 2, x - hw * 0.78 + lean * 0.35, baseY - h * 0.58, tipX, tipY - 4, x + hw * 0.74 + lean * 0.42, baseY - h * 0.52, x + hw + 3, baseY + 2])
          .fill({ color: 0x2c2016, alpha });
        g.top.poly(pts).fill({ color: 0xb49062, alpha });
        // Sunlit cream-tan left facet.
        g.top.poly([x - hw + 2, baseY, x - hw * 0.66 + lean * 0.35, baseY - h * 0.55, tipX, tipY + 2, x + lean * 0.18, baseY]).fill({ color: 0xead4b0, alpha });
        // Deep sandstone right shadow facet.
        g.top.poly([x + lean * 0.18, baseY, tipX, tipY + 4, x + hw * 0.64 + lean * 0.42, baseY - h * 0.5, x + hw - 1, baseY]).fill({ color: 0x765838, alpha });
      },
      cast({ follow, windup = 0.56 }) {
        const at0 = follow?.();
        if (!at0) return;
        const cx = at0.x, fy = (at0.footY ?? (at0.y + 22)) + 3;
        const ringPillars = Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * TAU + 0.25;
          return { ox: Math.cos(a) * 58, oy: Math.sin(a) * 24, h: 48 + (i % 3) * 16, w: 16 + (i % 2) * 4, lean: Math.cos(a) * 10 };
        });
        // Ring of 8 cream-tan pointed stone pillars rises around crouched caster and vanishes right before stomp!
        live(Math.max(0.28, windup), (h, t, dt, g) => {
          const at = follow?.() ?? { x: cx, footY: fy - 3 };
          const bx = at.x, by = (at.footY ?? fy) + 3;
          const rise = t < 0.28 ? t / 0.28 : t < 0.76 ? 1 : 1 - (t - 0.76) / 0.24;
          px.ring(g.top, bx, by, 56 + 10 * rise, 0xc89a60, 0xfff0cc, 0.85 * rise, 5);
          for (const p of ringPillars) {
            this.stoneSpire(g, bx + p.ox, by + p.oy, p.w, p.h * rise, p.lean * rise, 0.96 * Math.min(1, rise * 1.4));
            if (t < 0.35) px.puff(g.top, bx + p.ox, by + p.oy - 4, 10 * (1 - t / 0.35), 0x9c8870, 0.75);
          }
        });
      },
      release({ follow }) {
        const at = follow?.();
        if (!at) return;
        const sx = at.x, sfy = (at.footY ?? (at.y + 22)) + 3;
        live(0.32, (h, t, dt, g) => {
          const fade = 1 - t;
          px.ring(g.top, sx, sfy, 24 + 54 * t, 0xc4945c, 0xfff0cc, 0.9 * fade, 6 - 3 * t);
          px.crater(g.under ?? g.top, sx, sfy + 2, 32, 0x30241a, 0xa8865c, 0.82 * fade, h.seed);
        });
      },
      projectile({ follow, angle = 0, life = 1.0 }) {
        const c = Math.cos(angle), dir = c >= 0 ? 1 : -1;
        const spires = [];
        let lastX = null, lastY = null;
        // Continuous marching palisade of dense jagged cream-tan stone spikes erupting along ground from caster to target!
        live(life + 1.15, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.age < life) {
            const fy = (at.footY ?? (at.y + 22)) + 4;
            if (lastX === null || Math.hypot(at.x - lastX, fy - lastY) >= 24) {
              lastX = at.x; lastY = fy;
              const idx = spires.length;
              spires.push({
                x: at.x, y: fy + ((idx % 2) ? 6 : -4), born: h.age,
                w: 22 + (idx % 3) * 5, h: 72 + (idx % 4) * 18, lean: dir * (10 + (idx % 3) * 5)
              });
              spires.push({
                x: at.x - dir * 8, y: fy + ((idx % 2) ? -8 : 8), born: h.age,
                w: 16 + (idx % 2) * 4, h: 52 + (idx % 3) * 14, lean: dir * (6 + (idx % 2) * 4)
              });
              pebbles(at.x, fy + 2, 3, 28, [120, 98, 74], 4.2, 4.5);
            }
          }
          for (const sp of spires) {
            const age = h.age - sp.born;
            if (age < 0 || age > 0.95) continue;
            const grow = age < 0.08 ? age / 0.08 : age < 0.62 ? 1 : 1 - (age - 0.62) / 0.33;
            this.stoneSpire(g, sp.x, sp.y, sp.w, sp.h * grow, sp.lean * grow, 0.98 * Math.min(1, grow * 1.4));
            if (age < 0.22) {
              px.puff(g.top, sp.x, sp.y - 4, 12 * (1 - age / 0.22), 0x9c8870, 0.78);
            }
          }
        });
        // Persistent brown rubble line left behind after the palisade subsides.
        live(4.6, (h, t, dt, g) => {
          const fade = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          for (let i = 0; i < spires.length; i += 2) {
            const sp = spires[i];
            if (h.age < sp.born + 0.55) continue;
            px.disc(g.top, sp.x, sp.y + 1, 8, 0x5c4836, 0.78 * fade);
            px.disc(g.top, sp.x - 2, sp.y - 1, 4, 0x9c8062, 0.76 * fade);
          }
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        rockScatter(live,x,groundY ?? y+20,angle,1.2);
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const fy = groundY + 6;
        const cluster = [
          { ox: -34, oy: 4, w: 22, h: 108, lean: -14 },
          { ox: -14, oy: -4, w: 26, h: 146, lean: -4 },
          { ox: 6, oy: 2, w: 28, h: 158, lean: dir * 6 },
          { ox: 26, oy: -2, w: 24, h: 126, lean: 14 },
          { ox: 42, oy: 5, w: 20, h: 92, lean: 20 }
        ];
        const puffs = Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * TAU + 0.2;
          return { ox: Math.cos(a) * (32 + (i % 2) * 20), oy: Math.sin(a) * 16 - 14, r: 16 + (i % 3) * 6 };
        });
        // Post-black-bg impact frame: towering skewering spike cluster + starburst + double rings + dust billows!
        live(0.95, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.06);
          if (post <= 0) return;
          const grow = post < 0.1 ? post / 0.1 : post < 0.62 ? 1 : 1 - (post - 0.62) / 0.27;
          const k = Math.min(1, post / 0.85);
          const fade = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
          for (const sp of cluster) {
            this.stoneSpire(g, x + sp.ox, fy + sp.oy, sp.w, sp.h * Math.max(0, grow), sp.lean * Math.max(0, grow), 0.98 * Math.min(1, Math.max(0, grow) * 1.4));
          }
          if (post < 0.34) {
            const bf = 1 - post / 0.34;
            px.burst(g.add, x, y - 16, 62 * (0.85 + 0.3 * (post / 0.34)), 12, 0xffd272, 0xffffff, 0.98 * bf, h.seed);
          }
          px.ring(g.top, x, fy, 32 + 96 * k, 0xc4945c, 0xfff0cc, 0.92 * fade, 7 - 3.5 * k);
          px.ring(g.top, x, fy, 18 + 64 * k, 0x866440, 0xead4b0, 0.8 * fade, 4);
          for (const pf of puffs) {
            px.puff(g.top, x + pf.ox * (0.55 + 0.6 * k), fy + pf.oy * (0.55 + 0.6 * k), pf.r * (0.7 + 0.35 * k), 0x94806a, 0.86 * fade);
          }
        });
        for (let i = 0; i < 16; i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 2.4;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 44, y: fy - 18, vx: Math.cos(a) * (130 + rand() * 190), vy: Math.sin(a) * 110 - 30,
            vz: 150 + rand() * 130, gravity: 430, size: 7 + rand() * 4, size1: 3, rot: a, vrot: (rand() - 0.5) * 12,
            stops: [[0, [224, 198, 158], 0.96], [1, [118, 92, 62], 0]], add: false, life: 0.62 });
        }
        pebbles(x, fy + 2, 14, 118, [120, 98, 74], 5.0, 5.5);
        addDecal({ x, y: fy + 2, kind: 'crack', radius: 58, pal: 'earth', life: 5.5 });
        dizzy(x, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Earthquake (v2 api.px, wave-front synced double stomp)
    // ------------------------------------------------------------------ Earthquake (pb-078, Ground D2)
    // Stationary double leap-stomp releasing 2 rugged jagged seismic rupture waves cleanly on g.under (ZERO caster
    // occlusion!) + radial 360-deg ground dust ring, erupting rock ridges along wavefront, jagged radial fissures,
    // and heavy rocky target upheaval + BLACK B&W impact frame on stomp 2!
    earthquake: {
      jaggedQuakeWave(layer, cx, cy, r, mainHex, coreHex, alpha, thick = 6, seed = 0) {
        if (!layer || alpha <= 0.02 || r < 8) return;
        const segs = 32;
        const pts = [];
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * TAU;
          const jag = 1 + (i % 2 ? 0.09 : -0.05) + Math.sin(i * 3.7 + seed) * 0.04;
          pts.push([cx + Math.cos(a) * r * jag, cy + Math.sin(a) * r * 0.44 * jag]);
        }
        const pass = (dy, style) => { layer.moveTo(pts[0][0], pts[0][1] + dy); for (let i = 1; i <= segs; i++) layer.lineTo(pts[i][0], pts[i][1] + dy); layer.stroke(style); };
        pass(2.5, { color: 0x26180c, width: thick + 3.2, alpha: alpha * 0.90 });
        pass(0, { color: mainHex, width: thick, alpha });
        pass(-1.2, { color: coreHex, width: Math.max(1.8, thick * 0.36), alpha: alpha * 0.88 });
      },
      earthSpike(layer, x, y, w, h, alpha = 1) {
        if (!layer || alpha <= 0.02 || h < 3) return;
        layer.poly([x - w * 0.55, y, x - w * 0.12, y - h, x + w * 0.55, y])
          .fill({ color: 0x7d542e, alpha }).stroke({ color: 0x24160a, width: 2.2, alpha });
        layer.poly([x - w * 0.45, y - 1, x - w * 0.12, y - h * 0.88, x + w * 0.08, y - 1])
          .fill({ color: 0xc29258, alpha: 0.85 * alpha });
      },
      cast({ follow, windup = 0.16 }) {
        this._stompCount = 0;
        live(Math.max(0.10, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 3;
          baseL.ellipse(at.x, fy, 18 + 20 * t, 8 + 9 * t).stroke({ color: 0x8e6234, width: 3.4, alpha: 0.86 });
        });
      },
      release({ follow }) {
        const at0 = follow?.();
        if (!at0) return;
        const cx = at0.x, fy = (at0.footY ?? (at0.y + 22)) + 3;
        const second = ((this._stompCount = (this._stompCount ?? 0) + 1) % 2) === 0;
        const dur = second ? 0.62 : 0.50;
        // Expanding rugged jagged seismic rupture waves + popping rock-ridge shards along the wavefront, ALL cleanly on g.under!
        live(dur, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const rad = 26 + 660 * h.age;
          const fade = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
          this.jaggedQuakeWave(baseL, cx, fy, rad, second ? 0x986834 : 0xa67844, 0xffe4b0, 0.96 * fade, (second ? 6.4 : 5.2) * (1 - t * 0.35), second ? 2.1 : 0.4);
          if (second) {
            this.jaggedQuakeWave(baseL, cx, fy, Math.max(14, rad - 44), 0x7e542a, 0xdfb882, 0.80 * fade, 4.2 * (1 - t * 0.35), 4.3);
          }
          // Popping jagged earth-plate teeth riding around the expanding seismic wavefront!
          const toothCount = second ? 14 : 10;
          for (let i = 0; i < toothCount; i++) {
            const a = (i / toothCount) * TAU + (second ? 0.2 : 0);
            const tx = cx + Math.cos(a) * rad, ty = fy + Math.sin(a) * rad * 0.44;
            const th = (second ? 20 : 14) * (1 - t * 0.45);
            this.earthSpike(baseL, tx, ty, second ? 15 : 12, th, 0.94 * fade);
          }
          // Clean 360-degree radial dust burst on g.under strictly beneath/around caster's feet (ZERO body occlusion!)
          if (h.age < 0.34) {
            const dk = h.age / 0.34, df = 1 - dk;
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * TAU + 0.3;
              const dr = 34 + (second ? 66 : 48) * dk;
              px.puff(baseL, cx + Math.cos(a) * dr, fy + Math.sin(a) * dr * 0.44, (second ? 17 : 13) + 6 * dk, k % 2 ? 0x9c7c58 : 0x826444, 0.78 * df);
            }
          }
        });
        // Flung dark-outlined rock chips arching outward!
        for (let i = 0; i < (second ? 14 : 9); i++) {
          const a = (i / (second ? 14 : 9)) * TAU + rand() * 0.3;
          spawnP({ shape: 'shard', x: cx + Math.cos(a) * 24, y: fy - 4, vx: Math.cos(a) * (95 + rand() * 115), vy: Math.sin(a) * 45 - 65,
            vz: 135 + rand() * 95, gravity: 460, size: 5.5 + rand() * 3, size1: 3.5, rot: a, vrot: (rand() - 0.5) * 10,
            stops: [[0, [138, 102, 64], 0.98], [1, [64, 44, 24], 0]], add: false, life: 0.48 });
        }
        // Persistent jagged radial fault cracks & crater cleanly on g.under (1.7s, zero cross-move bleed)!
        live(1.7, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const pf = t < 0.80 ? 1 : 1 - (t - 0.80) / 0.20;
          px.crater(baseL, cx, fy + 2, second ? 66 : 48, 0x20160c, 0x987248, 0.92 * pf, second ? 2.4 : 1.1);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU + 0.18;
            const len = (second ? 78 : 54) + (i % 2) * 18;
            baseL.moveTo(cx, fy).lineTo(cx + Math.cos(a) * len * 0.55, fy + Math.sin(a) * len * 0.24)
              .lineTo(cx + Math.cos(a + 0.12) * len, fy + Math.sin(a + 0.12) * len * 0.42)
              .stroke({ color: 0x22160c, width: second ? 3.0 : 2.2, alpha: 0.88 * pf });
          }
        });
      },
      projectile() {},
      hit({ x, y, groundY, final = false, angle = 0 }) {
        rockScatter(live,x,groundY ?? y+20,angle,final?1.8:1.3);
        const fy = (groundY ?? (y + 22)) + 4;
        // Dramatic rocky upheaval + jagged earth spikes + radial fissures right under target on BOTH waves (2x bigger on final after BLACK HS)!
        live(final ? 0.52 : 0.34, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const fade = 1 - t;
          const rise = Math.min(1, h.age / 0.08);
          baseL.ellipse(x, fy, 26 + (final ? 76 : 48) * t, 11 + (final ? 32 : 20) * t).stroke({ color: 0xbc8c54, width: (final ? 4.4 : 3.2) * fade, alpha: 0.94 * fade });
          px.crater(baseL, x, fy, final ? 54 : 34, 0x20140a, 0x8e663c, 0.92 * fade, 3.3);
          const sc = final ? 1.4 : 0.9;
          this.earthSpike(g.top, x - 24 * sc, fy + 2, 18 * sc, 36 * sc * rise * fade, 0.96 * fade);
          this.earthSpike(g.top, x + 22 * sc, fy + 2, 17 * sc, 32 * sc * rise * fade, 0.96 * fade);
          this.earthSpike(baseL, x, fy - 4, 22 * sc, 44 * sc * rise * fade, 0.96 * fade);
          if (h.age < 0.14) {
            const bf = 1 - h.age / 0.14;
            spiky(g.top, x, y - 4, (final ? 58 : 34) * (0.85 + 0.25 * (1 - bf)), 10, 0xd8a866, 0.94 * bf, 0.5);
            spiky(g.top, x, y - 4, (final ? 28 : 16) * (0.85 + 0.25 * (1 - bf)), 10, 0xfff8e4, 0.98 * bf, 0.8);
          }
          px.puff(baseL, x - 22 * t, fy - 4, (final ? 22 : 14), 0x947a5e, 0.84 * fade);
          px.puff(baseL, x + 22 * t, fy - 4, (final ? 20 : 14), 0x846c52, 0.82 * fade);
        });
        for (let i = 0; i < (final ? 14 : 7); i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 2.6;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 32, y: fy - 6, vx: Math.cos(a) * (85 + rand() * 130), vy: Math.sin(a) * 65 - 60,
            vz: 140 + rand() * 110, gravity: 470, size: 6 + rand() * 3.5, size1: 4, rot: a, vrot: (rand() - 0.5) * 11,
            stops: [[0, [164, 124, 78], 0.98], [1, [76, 52, 28], 0]], add: false, life: 0.52 });
        }
      }
    },

    // ------------------------------------------------------------------ Magnitude (pb-173, Ground D2)
    // Ref ground_Magnitude_2.jpg: stationary squash-tremor -> jagged black horizontal ground fault cracks under caster
    // persisting across entire clip + wide expanding 6x seismic ring on g.under edged with 20 bouncing/scattering brown
    // pebbles synced 1:1 with bolt arrival & FULL-SCREEN BLACK B&W IMPACT FRAME at wave contact!
    magnitude: {
      cast({ follow, foe, angle = 0, windup = 0.16 }) {
        live(Math.max(0.10, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          const target = foe?.();
          const run = Math.min(88, target ? Math.hypot(target.x - at.x, (target.footY ?? fy) - fy) * 0.78 : 65);
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const front = (0.12 + 0.88 * t * t) * run;
          g.part?.("terrain", "seismic-front", t, at.x + dx * front, fy + dy * front,
            {rotation: angle, scaleX: 1.18, scaleY: 1.26, alpha: Math.min(1, 0.35 + t * 2)});
          baseL.ellipse(at.x, fy, 20 + 18 * t, 8 + 8 * t).stroke({ color: 0x6e5c48, width: 3.0, alpha: 0.82 * t });
        });
      },
      release({ follow }) {
        const at0 = follow?.();
        if (!at0) return;
        const cx = at0.x, fy = (at0.footY ?? (at0.y + 22)) + 3;
        // Jagged black horizontal seismic fault cracks lingering steadily under caster past 1.05s (1.75s, ref 1854-2603ms)!
        live(1.75, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const fade = t < 0.84 ? 1 : 1 - (t - 0.84) / 0.16;
          if (g.part?.("terrain", "fault", Math.min(0.94, t * 5 + 0.08), cx, fy, {scaleX: 2.4, scaleY: 1.3, layer: "under", alpha: fade})) return;
          const left = [[cx, fy], [cx - 18, fy - 4], [cx - 36, fy + 3], [cx - 54, fy - 5], [cx - 72, fy + 1]];
          const right = [[cx, fy], [cx + 18, fy + 4], [cx + 36, fy - 3], [cx + 54, fy + 5], [cx + 72, fy - 1]];
          for (const seg of [left, right]) {
            baseL.moveTo(seg[0][0], seg[0][1]);
            for (let i = 1; i < seg.length; i++) baseL.lineTo(seg[i][0], seg[i][1]);
            baseL.stroke({ color: 0x1a140e, width: 4.4, alpha: 0.96 * fade });
            baseL.moveTo(seg[0][0], seg[0][1] - 1);
            for (let i = 1; i < seg.length; i++) baseL.lineTo(seg[i][0], seg[i][1] - 1);
            baseL.stroke({ color: 0x887864, width: 1.8, alpha: 0.84 * fade });
          }
          px.crater(baseL, cx, fy, 44, 0x1e160e, 0x7e7264, 0.90 * fade, 3.1);
        });
        pebbles(cx, fy + 2, 10, 120, [104, 88, 68], 0.55, 4.2);
      },
      projectile({follow, angle = 0, life}) {
        live(life, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) { h.age = h.life; return; }
          const y = at.footY ?? at.y + 18;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          if (!g.part?.("terrain", "seismic-front", (h.age * 5) % 1, at.x, y,
            {rotation: angle, scaleX: 1.25, scaleY: 1.40, layer: "under"})) {
            px.puff(g.top, at.x, y - 6, 18, 0xab815b, 0.86);
          }
          g.part?.("granite", "grit-wake", t, at.x - dx * 26, y - dy * 26, {rotation: angle, scale: 0.68, layer: "under"});
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const fy = (groundY ?? (y + 22)) + 4;
        live(0.42, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const fade = 1 - t;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const front = 4 + 34 * (1 - (1 - t) ** 3);
          g.part?.("terrain", "seismic-front", t, x + dx * front, fy + dy * front,
            {rotation: angle, scaleX: 1.34, scaleY: 1.35 + 0.52 * t, alpha: fade});
          g.part?.("terrain", "fault", Math.min(0.90, t + 0.2), x, fy,
            {layer: "under", rotation: angle, scaleX: 1.7, scaleY: 1.18, alpha: fade});
          if (g.part?.("granite", "shale-spray", t, x, y - 4, {scale: 1.42, alpha: fade})) return;
          spiky(g.top, x, y - 6, 48 * (0.85 + 0.3 * t), 9, 0xc49c6c, 0.96 * fade, h.seed);
          spiky(g.top, x, y - 6, 24 * (0.85 + 0.3 * t), 9, 0xffffff, 0.98 * fade, h.seed + 0.4);
          baseL.ellipse(x, fy, 24 + 66 * t, 10 + 28 * t).stroke({ color: 0x987e60, width: 4.2 * fade, alpha: 0.92 * fade });
          px.crater(baseL, x, fy, 36, 0x221810, 0x8a7052, 0.88 * fade, 2.7);
        });
        pebbles(x, fy, 10, 74, [118, 94, 68], 0.50, 4.4);
      }
    },

    // ------------------------------------------------------------------ Mud Bomb (pb-185, Ground D2)
    // Ref ground_MudBomb_2.jpg & ground_MudBomb_3.jpg: upward head-toss lobs a plump bumpy dark-outlined brown mud orb
    // in a low parabolic arc with ground shadow on g.under & 5 trailing mud droplets -> BLACK B&W impact frame ->
    // mud burst + 22 radial splashing mud droplets + thin brown ground ring + chunky brown mud glob plastered over foe
    // + persistent dark-brown smeared mud stain on g.under!
    mudBomb: {
      drawGlob(g, x, y, r, alpha = 1) {
        const layer = g.top;
        if (!layer || alpha <= 0.02) return;
        if (g.part?.("terrain", "clay-clod", 0, x, y, {scale: r / 12, alpha})) return;
        const pts = [];
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU;
          const bump = 0.86 + (i % 3 === 0 ? 0.22 : (i % 2 === 0 ? 0.06 : -0.06));
          pts.push(x + Math.cos(a) * r * bump, y + Math.sin(a) * r * 0.88 * bump);
        }
        layer.poly(pts).fill({ color: 0x6f4826, alpha }).stroke({ color: 0x26160a, width: 2.8, alpha });
        layer.ellipse(x - r * 0.22, y - r * 0.24, r * 0.44, r * 0.32).fill({ color: 0xa67442, alpha: 0.92 * alpha });
        layer.ellipse(x - r * 0.32, y - r * 0.34, r * 0.18, r * 0.12).fill({ color: 0xdab482, alpha: 0.88 * alpha });
      },
      cast({ follow, angle = 0, windup = 0.12 }) {
        live(Math.max(0.08, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const lift = Math.abs(dy) * 18 * Math.sin(t * Math.PI * 0.75);
          const bx = at.x + dx * 24 * t - dy * lift, by = at.y - 17 - 11 * t + dy * 18 * t;
          this.drawGlob(g, bx, by, 11 + 7 * t, 0.98);
          if (t > 0.40) this.drawGlob(g, bx - dx * 10 - dy * 8, by - dy * 10 + dx * 8, 4.4, 0.85);
        });
      },
      projectile({ follow, angle = 0 }) {
        const trail = [];
        live(0.65, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const u = Math.min(1, h.age / 0.40);
          // Asymmetric low parabolic lob peaking early around u=0.38 (ref 2455-3054ms)!
          const arcY = Math.sin(Math.pow(u, 0.82) * Math.PI) * 24;
          const bend = Math.abs(Math.sin(angle)) * 23 * Math.min(1, h.age * 50) * Math.max(0, 1 - h.age * 8);
          const bx = at.x - Math.sin(angle) * bend, by = at.y - 9 - arcY;
          const dx = Math.cos(angle), dy = Math.sin(angle);
          this.drawGlob(g, bx - dx * 14 - dy * 5, by - dy * 14 + dx * 5, 5.4, 0.93);
          const groundY = (at.footY ?? (at.y + 22)) + 2;
          // Soft dark grey ground shadow tracking beneath the lobbed mud ball on g.under!
          baseL.ellipse(bx, groundY, 12 - arcY * 0.04, 4.5 - arcY * 0.015).fill({ color: 0x1e1812, alpha: 0.42 });
          if (Math.floor(h.age / 0.035) !== h.b) {
            h.b = Math.floor(h.age / 0.035);
            trail.push({ x: bx, y: by, born: h.age, r: 3.5 + (trail.length % 3) * 1.2 });
            if (trail.length > 6) trail.shift();
          }
          for (const d of trail) {
            const df = Math.max(0, 1 - (h.age - d.born) / 0.18);
            if (df <= 0.05) continue;
            px.disc(g.top, d.x, d.y + (h.age - d.born) * 45, d.r + 1.2, 0x26160a, 0.85 * df);
            px.disc(g.top, d.x, d.y + (h.age - d.born) * 45, d.r, 0x82562e, 0.92 * df);
          }
          this.drawGlob(g, bx, by, 18, 1);
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const fy = (groundY ?? (y + 22)) + 4;
        const drops = Array.from({ length: 22 }, (_, i) => {
          const a = (i / 22) * TAU + ((i * 19) % 7) * 0.08;
          const spd = 95 + ((i * 43) % 135);
          return { vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.72 - 85 - (i % 4) * 28, r: 3.6 + (i % 4) * 1.4 };
        });
        // Mud explosion + 22 radial mud droplets + brown ground ring + lingering mud glob plastered on target + mud stain on g.under!
        live(1.4, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const a = h.age;
          const sf = a < 1.05 ? 1 : Math.max(0, 1 - (a - 1.05) / 0.35);
          // 1) Persistent dark-brown smeared mud stain on g.under (ref 3505-4405ms)!
          if (!g.part?.("terrain", "mud-splat", Math.min(0.92, a * 5 + 0.08), x, fy, {layer: "under", scaleX: 2.2, scaleY: 1.45, alpha: sf})) baseL.ellipse(x - dir * 10, fy, 36, 13).fill({ color: 0x4c3018, alpha: 0.74 * sf }).stroke({ color: 0x28180a, width: 1.8, alpha: 0.65 * sf });
          baseL.ellipse(x - dir * 24, fy + 3, 18, 7).fill({ color: 0x5c3c20, alpha: 0.66 * sf });
          // 2) Initial mud splash + white core flash + expanding thin brown mud ring (0.00-0.36s)!
          if (a < 0.16) {
            const bf = 1 - a / 0.16;
            spiky(g.top, x, y - 6, 48 * (0.8 + 0.35 * (1 - bf)), 10, 0x865830, 0.95 * bf, 0.4);
            spiky(g.top, x, y - 6, 22 * (0.8 + 0.35 * (1 - bf)), 10, 0xfff8ec, 0.96 * bf, 0.8);
          }
          if (a < 0.38) {
            const rp = a / 0.38;
            baseL.ellipse(x, fy, 22 + 64 * rp, 9 + 26 * rp).stroke({ color: 0x7c502a, width: 3.2 * (1 - rp * 0.4), alpha: 0.90 * (1 - rp) });
            px.puff(baseL, x - 16, fy - 4, 18 + 10 * rp, 0x8c6c4a, 0.70 * (1 - rp));
            px.puff(baseL, x + 16, fy - 4, 16 + 10 * rp, 0x7c5e40, 0.68 * (1 - rp));
          }
          // 3) 22 splashing dark-outlined brown mud droplets flying outward & landing (0.00-0.46s, ref 3405-3705ms)!
          if (a < 0.46) {
            const df = a < 0.32 ? 1 : 1 - (a - 0.32) / 0.14;
            for (const d of drops) {
              const dx = x + d.vx * a;
              const dy = (y - 6) + d.vy * a + 440 * a * a;
              if (dy > fy + 22) continue;
              px.disc(g.top, dx, dy, d.r + 1.3, 0x241408, 0.94 * df);
              px.disc(g.top, dx, dy, d.r, 0x7c5028, 0.96 * df);
            }
          }
          // 4) Iconic lumpy brown mud glob plastered right over foe's upper body lingering across aftermath (ref 3505-4405ms)!
          if (a >= 0.06) {
            const gf = Math.min(1, (a - 0.06) / 0.08) * sf;
            this.drawGlob(g, x, y - 10, 17, 0.96 * gf);
            this.drawGlob(g, x - 9, y - 2, 10, 0.94 * gf);
            this.drawGlob(g, x + 10, y - 3, 9, 0.94 * gf);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Mud Shot (pb-186, Ground D2)
    // Ref ground_MudShot_2.jpg & ground_MudShot_3.jpg: forward lean with foot dust on g.under -> continuous arching
    // beaded chain of 16 shaded brown mud spheres streaming to live foe() undulating like a hose (3 hits) -> tail
    // detaches & piles onto foe -> explodes upward into a 7-spike brown mud crown + blue-violet slow shimmer!
    mudShot: {
      mudBead(layer, x, y, r, alpha = 1) {
        if (!layer || alpha <= 0.02 || r < 2.5) return;
        px.disc(layer, x, y, r + 2.2, 0x26160a, alpha);
        px.disc(layer, x, y, r, 0x7c522c, alpha);
        px.disc(layer, x - r * 0.25, y - r * 0.28, r * 0.56, 0xaa7846, alpha);
        px.disc(layer, x - r * 0.34, y - r * 0.36, r * 0.22, 0xdcb888, alpha * 0.92);
      },
      cast({ follow, angle = 0, windup = 0.14 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        this._hoseActive = false;
        live(Math.max(0.10, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          px.puff(baseL, at.x - c * 16, fy - 2, 9 + 6 * t, 0x947454, 0.78 * (1 - t * 0.3));
          if (!g.part?.("terrain", "clay-clod", t, at.x + c * 22, at.y - 8 + s * 10, {scale: 0.4 + 0.6 * t})) this.mudBead(g.top, at.x + c * 22, at.y - 8 + s * 10, 6 + 6 * t, 0.98);
        });
      },
      release({follow, foe, angle = 0}) {
        const at = follow?.();
        if (!at) return;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const start = {x: at.x + dx * 14, y: at.y + dy * 14 - 5};
        const target = foe?.();
        const span = Math.min(190, target ? Math.hypot(target.x - start.x, target.y - start.y) : 100);
        live(0.22, (h, t, dt, g) => {
          const front = Math.min(1, 0.12 + t * 1.9);
          for (let i = 0; i < 4; i++) {
            const u = front - i * 0.18;
            if (u <= 0) continue;
            const x = start.x + dx * span * u, y = start.y + dy * span * u - 8 * Math.sin(Math.PI * u);
            g.part?.("terrain", "mud-dart", t, x, y, {rotation: angle, scale: 0.9 - i * 0.14, alpha: 1 - t * t});
          }
        });
      },
      projectile({follow, angle = 0, life}) {
        live(life, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) { h.age = h.life; return; }
          if (!g.part?.("terrain", "mud-dart", (h.age * 4) % 1, at.x, at.y,
            {rotation: angle, scale: 1.12})) this.mudBead(g.top, at.x, at.y, 11);
        });
      },
      hit({ x, y, groundY, final = false }) {
        live(final ? 0.40 : 0.25, (h, t, dt, g) => {
          g.part?.("terrain", "mud-splat", Math.min(0.95, t * 1.5 + 0.1), x, groundY ?? y + 16,
            {scale: final ? 1.65 : 1.05, layer: "under", alpha: 1 - t * t});
        });
        for (let i = 0; i < (final ? 12 : 6); i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 2.4;
          spawnP({ shape: 'px', x, y: y - 4, vx: Math.cos(a) * (80 + rand() * 110), vy: Math.sin(a) * 90 - 20,
            vz: 90 + rand() * 80, gravity: 420, size: 5 + rand() * 2.5, size1: 3,
            stops: [[0, [142, 96, 52], 0.96], [1, [74, 48, 26], 0]], add: false, life: 0.34 });
        }
        pebbles(x, (groundY ?? (y + 22)) + 4, final ? 7 : 3, 46, [104, 70, 38], 0.45, 3.8);
      }
    },

    // ------------------------------------------------------------------ Spikes (pb-269, Ground D2)
    // Ref ground_Spikes.jpg & ground_Spikes_2.jpg: hop-and-spin turn -> loose curved scatter cloud of 10 tumbling
    // white-rimmed dark-grey metallic caltrop spikes fanning broadly across foe's half -> crisp orange-yellow metallic
    // landing sparks & tiny dust pops -> all 10 unified caltrops stay planted cleanly on g.under!
    spikes: {
      entry(x, y, layers) {
        live(0.34, (h, t, dt, g) => {
          const fade = 1 - t * t;
          const count = 3 + Math.min(2, layers ?? 1);
          for (let i = 0; i < count; i++) {
            const a = (i / count) * TAU + 0.45;
            const radius = 10 + 26 * t;
            const tx = x + Math.cos(a) * radius;
            const ty = y + Math.sin(a) * radius * 0.45 - 24 * Math.sin(Math.PI * t);
            if (!g.part?.("terrain", "caltrop", t, tx, ty, {rotation: a * 0.16 + t * 2, scale: 1.05 - t * 0.3, alpha: fade})) {
              this.caltrop(g.top, tx, ty, 9, a * 0.16, fade);
            }
          }
          if (t < 0.36) star4(g.top, x, y - 13, 34 * (1 - t / 0.36), 0xffedbb, fade);
        });
      },
      caltrop(layer, x, y, r, rot = 0, alpha = 1) {
        if (!layer || alpha <= 0.02) return;
        const c = Math.cos(rot), s = Math.sin(rot);
        const raw = [
          [0, -r * 1.38], [r * 0.42, -r * 0.15], [r * 1.22, r * 0.74],
          [0, r * 0.46], [-r * 1.22, r * 0.74], [-r * 0.42, -r * 0.15]
        ];
        const rotPts = (sc) => raw.flatMap(([px0, py0]) => [x + (px0 * c - py0 * s) * sc, y + (px0 * s + py0 * c) * sc]);
        layer.poly(rotPts(1.28)).fill({ color: 0xf4f6fa, alpha: alpha * 0.96 });
        layer.poly(rotPts(1.0)).fill({ color: 0x3e444e, alpha });
        const hi = [[0, -r * 1.22], [r * 0.18, r * 0.1], [-r * 0.36, -r * 0.12]]
          .flatMap(([px0, py0]) => [x + (px0 * c - py0 * s), y + (px0 * s + py0 * c)]);
        layer.poly(hi).fill({ color: 0x9098a6, alpha });
      },
      release({ follow, foe, angle = 0 }) {
        const at0 = follow?.();
        if (!at0) return;
        const c = Math.cos(angle), s = Math.sin(angle);
        const dir = c >= 0 ? 1 : -1;
        const sx = at0.x + c * 16, sy = at0.y - 34 + s * 16;
        const fy = (at0.footY ?? (at0.y + 22)) + 3;
        const fo0 = foe?.();
        const tgtX = fo0 ? (fo0.x - c * 12) : (at0.x + c * 215);
        const tgtY = fo0 ? ((fo0.footY ?? (fo0.y + 22)) + 3) : (fy + s * 215);
        // Broad organic scatter across foe's half (ref 6956-8057ms) with varied arc heights & staggered times (NO vertical wall)!
        const offsets = [
          [-84, -28], [-44, -36], [6, -30], [52, -22],
          [-68, 0], [-24, -6], [24, 6], [62, 12],
          [-50, 30], [10, 32]
        ];
        const items = offsets.map(([ox, oy], i) => ({
          delay: (i * 0.018) % 0.11,
          dur: 0.28 + ((i * 7) % 5) * 0.042,
          arcH: 78 + ((i * 11) % 6) * 14,
          spin: (i % 2 ? 1 : -1) * (10 + (i % 4) * 3.5),
          ox: sx + ((i % 3) - 1) * 9,
          oy: sy + (Math.floor(i / 3) - 1) * 7,
          ex: tgtX + c * ox - s * oy,
          ey: tgtY + s * ox + c * oy,
          spark: i === 0 || i === 2 || i === 5 || i === 7 || i === 9
        }));
        live(2.0, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const fade = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          for (const it of items) {
            if (h.age < it.delay) continue;
            const fl = h.age - it.delay;
            if (fl < it.dur) {
              const u = fl / it.dur;
              const gx = it.ox + (it.ex - it.ox) * u;
              const gy = it.oy + (it.ey - it.oy) * u - Math.sin(u * Math.PI) * it.arcH;
              const shadowY = fy + (it.ey - fy) * u;
              baseL.ellipse(gx, shadowY + 2, 6, 2.5).fill({ color: 0x1e2026, alpha: 0.34 });
              if (!g.part?.("terrain", "caltrop", 0, gx, gy, {rotation: fl * it.spin, scale: 0.90})) this.caltrop(g.top, gx, gy, 7.8, fl * it.spin, 0.98);
            } else {
              const landAge = fl - it.dur;
              baseL.ellipse(it.ex, it.ey + 4, 7.5, 3).fill({ color: 0x1e2026, alpha: 0.38 * fade });
              if (!g.part?.("terrain", "caltrop", 0, it.ex, it.ey, {layer: "under", scale: 0.88, alpha: fade})) this.caltrop(baseL, it.ex, it.ey, 8.2, 0, 0.98 * fade);
              if (landAge < 0.16) {
                const sf = 1 - landAge / 0.16;
                px.puff(baseL, it.ex, it.ey + 2, 8 + 6 * (landAge / 0.16), 0xa48a68, 0.60 * sf);
                if (it.spark) {
                  star4(g.top, it.ex, it.ey - 4, 17 * (0.7 + 0.45 * (landAge / 0.16)), 0xffaa28, 0.96 * sf);
                  star4(g.top, it.ex, it.ey - 4, 8 * (0.7 + 0.45 * (landAge / 0.16)), 0xfff8cc, 0.98 * sf);
                }
              }
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Bone Rush (pb-025, Ground D1)
    // Ref ground_BoneRush_2.jpg: fast low dash with compact knobbed white/cyan bone club & thin tapering white speed
    // whisker -> feet planted, 5 rapid alternating strikes (thrust / 45-deg slash / front spin wheel) with blazing
    // white hit cores & X-sparks -> overhead whirling bone arc -> heavy slam detonating a huge soft-feathered
    // white-cyan radial bloom on target while caster stays clearly visible on the left!
    boneRush: {
      bone(g, x1, y1, x2, y2, alpha = 1) {
        if (!g || alpha <= 0.02) return;
        const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
        if (g.part?.("terrain", "bone-rod", 0, (x1 + x2) / 2, (y1 + y2) / 2, {rotation: Math.atan2(dy, dx), scaleX: (d + 8) / 41, scaleY: 1.35, alpha})) return;
        const band = (gg, half, color, a) => gg.poly([x1 + nx * half, y1 + ny * half, x2 + nx * half, y2 + ny * half, x2 - nx * half, y2 - ny * half, x1 - nx * half, y1 - ny * half]).fill({ color, alpha: a });
        if (g.add) band(g.add, 8.5, 0x60beff, 0.36 * alpha);
        band(g.top, 5.4, 0x184896, 0.94 * alpha);
        band(g.top, 3.6, 0x5ab8ff, 0.96 * alpha);
        band(g.top, 1.8, 0xffffff, alpha);
        // Classic twin-lobed bone knobs at BOTH ends so it unmistakably reads as a bone club!
        for (const [ex, ey] of [[x1, y1], [x2, y2]]) {
          for (const side of [-1, 1]) {
            const kx = ex + nx * side * 3.8, ky = ey + ny * side * 3.8;
            px.disc(g.top, kx, ky, 5.8, 0x184896, 0.94 * alpha);
            px.disc(g.top, kx, ky, 4.2, 0x62beff, 0.96 * alpha);
            px.disc(g.top, kx, ky, 2.7, 0xffffff, alpha);
          }
        }
      },
      cast({ follow, angle = 0, windup = 0.08 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.06, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          this.bone(g, at.x - Math.cos(angle) * 8, at.y - 6 - Math.sin(angle) * 8, at.x + Math.cos(angle) * (22 + 12 * t), at.y - 4 + Math.sin(angle) * (22 + 12 * t), 0.96);
        });
      },
      release({ follow, angle = 0 }) {
        const s = Math.sin(angle), c = Math.cos(angle), nx = -s, ny = c;
        const dir = c >= 0 ? 1 : -1;
        this._hit = false;
        // Compact held bone club + thin tapering white-cyan speed whisker trailing cleanly behind the dashing caster (ref 3306ms)!
        live(0.22, (h, t, dt, g) => {
          if (this._hit && h.endedAt === undefined) h.endedAt = h.age;
          const at = follow?.();
          if (at && h.endedAt === undefined) { h.last = at; h.start ??= at; } else if (h.endedAt === undefined) h.endedAt = h.age;
          if (!h.start || !h.last) return;
          const fade = h.endedAt === undefined ? 1 : 1 - (h.age - h.endedAt) / 0.04;
          if (fade <= 0) { h.age = h.life; return; }
          const handX = h.last.x + c * 24, handY = h.last.y - 2 + s * 24;
          const len = Math.min(110, Math.hypot(handX - h.start.x, handY - h.start.y));
          const tx = handX - c * len, ty = handY + 4 - s * len;
          // Razor-thin tapering white-cyan speed whisker (NOT a thick rigid bar)!
          g.top.poly([handX + nx * 3.2, handY + 4 + ny * 3.2, tx, ty, handX - nx * 3.2, handY + 4 - ny * 3.2])
            .fill({ color: 0x76c6ff, alpha: 0.65 * fade });
          if (g.add) {
            g.add.poly([handX + nx * 1.6, handY + 4 + ny * 1.6, tx + c * 14, ty + s * 14, handX - nx * 1.6, handY + 4 - ny * 1.6])
              .fill({ color: 0xffffff, alpha: 0.92 * fade });
          }
          if (h.endedAt === undefined) this.bone(g, handX - c * 14, handY - s * 14, handX + c * 28, handY + s * 28, 0.98);
        });
      },
      hit({ x, y, groundY, angle = 0, hitIndex = 0, final = false, caster = null }) {
        this._hit = true;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const fy = (groundY ?? (y + 22)) + 4;
        // Anchor bone pivot cleanly to the caster's live front hand facing the target (zero rear drift)!
        const hand = () => {
          const body = caster?.();
          const dx = Math.cos(angle), dy = Math.sin(angle);
          return body ? {x: body.x + dx * 18, y: body.y + dy * 18 - 4} : {x: x - dx * 40, y: y - dy * 40};
        };
        const swing = (g, hand, turn, reach, alpha) => {
          const bearing = Math.atan2(y - 4 - hand.y, x - hand.x) + turn;
          const dx = Math.cos(bearing), dy = Math.sin(bearing);
          this.bone(g, hand.x - dx * 7, hand.y - dy * 7, hand.x + dx * reach, hand.y + dy * reach, alpha);
        };
        if (!final) {
          const pose = (hitIndex ?? 0) % 3;
          live(0.11, (h, t, dt, g) => {
            const p = hand(), fade = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
            if (pose === 0) {
              const reach = 36 + 24 * Math.min(1, t * 3.5);
              swing(g, p, 0, reach, fade);
            } else if (pose === 1) {
              const a = -1.15 + 2.05 * Math.min(1, t * 3.5);
              swing(g, p, a * dir, 52, fade);
              if (g.add) px.slash(g.add, p.x, p.y, 48, Math.atan2(y - p.y, x - p.x), 1.7, 7, 0x8cd2ff, 0xffffff, 0.92 * fade);
            } else {
              const a = h.age * 40;
              const cx = p.x + (x - p.x) * 0.61, cy = p.y + (y - 4 - p.y) * 0.61;
              g.top.circle(cx, cy, 24).stroke({ color: 0x8cd2ff, width: 3.6, alpha: 0.72 * fade });
              g.top.circle(cx, cy, 24).stroke({ color: 0xffffff, width: 1.8, alpha: 0.94 * fade });
              for (let k = 0; k < 4; k++) {
                const ak = a - k * 0.55, r = 24;
                this.bone(g, cx - Math.cos(ak) * r, cy - Math.sin(ak) * r, cx + Math.cos(ak) * r, cy + Math.sin(ak) * r, (k === 0 ? 1 : 0.36 - k * 0.06) * fade);
              }
            }
            if (t < 0.65) {
              const sf = 1 - t / 0.65;
              const touch = Math.atan2(y - 4 - p.y, x - p.x);
              const close = Math.min(26, Math.hypot(p.x - x, p.y - y) * 0.55);
              this.bone(g, x - Math.cos(touch) * close, y - 4 - Math.sin(touch) * close, x, y - 4, sf * 0.78);
              if (g.add) {
                for (let j = 0; j < 4; j++) g.add.circle(x, y - 4, 34 - j * 6).fill({ color: j < 2 ? 0xaad8ff : 0xffffff, alpha: 0.18 * sf });
              }
              star4(g.top, x, y - 4, 30 * (0.85 + 0.3 * t), 0xffffff, 0.98 * sf);
              const xl = 18 * sf;
              g.top.moveTo(x - xl, y - 4 - xl).lineTo(x + xl, y - 4 + xl).stroke({ color: 0xffffff, width: 3.0, alpha: 0.96 * sf });
              g.top.moveTo(x + xl, y - 4 - xl).lineTo(x - xl, y - 4 + xl).stroke({ color: 0xffffff, width: 3.0, alpha: 0.96 * sf });
            }
          });
          if (hitIndex === 4) {
            // Overhead whirling bone arc anchored directly OVER the live caster's head/front hands (ref 4462ms)!
            live(0.18, (h, t, dt, g) => {
              if (h.age < 0.02) return;
              const p = hand(), a = (h.age - 0.02) * 42;
              const cx = p.x + (x - p.x) * 0.36, cy = p.y + (y - 4 - p.y) * 0.36 - 22;
              if (g.add) px.slash(g.add, cx, cy, 28, a, 3.8, 6, 0x8cd2ff, 0xffffff, 0.92);
              this.bone(g, cx - Math.cos(a) * 28, cy - Math.sin(a) * 24, cx + Math.cos(a) * 28, cy + Math.sin(a) * 24, 1);
            });
          }
          return;
        }
        // Final 6th blow: bone slams down -> huge sustained 3.5x-width silky feathered white-cyan radial bloom on target
        // (holding bright white-hot across 0.85s-0.90s!) while attacker stays cleanly framed on the left (ref 4563-4662ms)!
        const bx = x + Math.cos(angle) * 5, by = y + 2;
        live(0.42, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const p = hand();
          if (h.age < 0.08) {
            const k = h.age / 0.08, a = -1.4 + 1.7 * k;
            swing(g, p, dir * a, 60, 1);
          } else if (h.age < 0.30) {
            swing(g, p, dir * 0.15, 57, 1 - (h.age - 0.08) / 0.22);
          }
          g.part?.("granite", "shale-spray", t, x, y - 3, {scale: 1.18, rotation: angle, alpha: 1 - t});
          // Huge silky 12-layer feathered white-cyan radiant bloom sustaining peak brilliance across 0.00-0.18s then smooth fade!
          if (h.age < 0.32) {
            const u = h.age / 0.32;
            const bf = u < 0.45 ? 1 : Math.max(0, 1 - (u - 0.45) / 0.55);
            const rMax = 55 + 18 * Math.min(1, u * 1.4);
            if (g.add) {
              for (let j = 0; j < 12; j++) {
                const f = 1 - j / 12;
                const col = j < 4 ? 0x9cd8ff : (j < 7 ? 0xdcf4ff : 0xffffff);
                g.add.circle(bx, by, rMax * f).fill({ color: col, alpha: (j < 6 ? 0.08 : 0.16) * bf });
              }
            }
            if (u < 0.55) {
              const sf = u < 0.28 ? 1 : (1 - (u - 0.28) / 0.27);
              spiky(g.top, bx, by, rMax * 0.62, 12, 0xffffff, 0.92 * sf, 0.4);
            }
          }
          const rk = Math.min(1, h.age / 0.32), rf = 1 - t;
          baseL.ellipse(bx, fy, 36 + 88 * rk, 15 + 36 * rk).stroke({ color: 0xecf8ff, width: 4.0 * (1 - rk * 0.45), alpha: 0.92 * rf });
          if (h.age > 0.08) {
            px.puff(baseL, bx - 26 - 18 * rk, fy - 2, 16, 0xcab090, 0.72 * rf);
            px.puff(baseL, bx + 26 + 18 * rk, fy - 2, 15, 0xbca080, 0.72 * rf);
          }
        });
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU + rand() * 0.3;
          spawnP({ shape: 'px', x: bx, y: by, vx: Math.cos(a) * (120 + rand() * 130), vy: Math.sin(a) * (90 + rand() * 95) - 40,
            vz: 40, gravity: 180, size: 5.5, size1: 1.5, stops: [[0, [255, 255, 255], 0.98], [0.5, [185, 232, 255], 0.88], [1, [100, 180, 255], 0]], add: true, life: 0.32 });
        }
        pebbles(bx, fy, 6, 62, [168, 136, 102], 0.50, 3.8);
        live(0.70, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          px.crater(baseL, bx, fy, 32, 0x4c3a28, 0xb49674, 0.64 * (1 - t), 1.5);
        });
      }
    },

    // ------------------------------------------------------------------ Dig (pb-054, Ground D1)
    // Ref ground_Dig_2.jpg & ground_Dig_3.jpg: squash + burrow dive spraying dark blue-grey rubble on g.under ->
    // braided twin-strand twisted dark blue-grey tunnel ridge with 3 orange digging claw tips runs along g.under ->
    // erupts right underneath target with WHITE B&W impact frame -> vertical target launch + towering grey-white
    // smoke pillar + flying slate shards + persistent entry/exit rubble craters & collapsed pebble line on g.under!
    dig: {
      rubble(layer, x, y, w, alpha = 1) {
        if (!layer || alpha <= 0.02) return;
        px.disc(layer, x - w * 0.34, y + 2, w * 0.28, 0x262c34, alpha);
        px.disc(layer, x + w * 0.32, y + 2, w * 0.26, 0x262c34, alpha);
        px.disc(layer, x, y - 1, w * 0.38, 0x485260, alpha);
        px.disc(layer, x - w * 0.08, y - 4, w * 0.18, 0x828e9e, alpha * 0.92);
      },
      cast({ follow, foe, angle = 0, windup = 0.18 }) {
        live(Math.max(0.12, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          const aim = foe?.();
          if (aim) {
            const run = Math.min(78, Math.hypot(aim.x - at.x, (aim.footY ?? aim.y + 22) - fy));
            const k = Math.min(1, t * 1.18);
            const dx = Math.cos(angle), dy = Math.sin(angle);
            const dist = run * (0.07 + 0.67 * k * k);
            g.part?.("burrow", "mound", 0.18 + k * 0.66, at.x + dx * dist, fy + dy * dist,
              {scale: 0.64 + 0.40 * k, alpha: Math.min(1, 0.32 + t * 3)});
          }
          if (t > 0.45 && !g.part?.("burrow", "dig-clods", (t - 0.45) / 0.55, at.x, fy, {scale: 0.8})) this.rubble(baseL, at.x, fy, 44 * (t - 0.45) / 0.55, 0.96);
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle), nx = -s, ny = c;
        const pts = [];
        let entry = null;
        live(2.1, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const at = follow?.();
          if (at && h.endAt === undefined) {
            const fy = (at.footY ?? (at.y + 22)) + 2;
            if (!entry) {
              entry = { x: at.x, y: fy };
              for (let i = 0; i < 16; i++) {
                const a = -Math.PI * 0.5 + (rand() - 0.5) * 3.0;
                spawnP({ shape: 'shard', x: at.x + (rand() - 0.5) * 16, y: fy - 6, vx: Math.cos(a) * (95 + rand() * 135), vy: Math.sin(a) * 55, vz: 130 + rand() * 110, gravity: 430,
                  size: 5.5 + rand() * 3, size1: 4, rot: a, vrot: (rand() - 0.5) * 10, stops: [[0, [76, 86, 100], 0.98], [1, [40, 46, 54], 0]], add: false, life: 0.52 });
              }
            }
            const last = pts[pts.length - 1];
            if (!last || Math.hypot(at.x - last.x, fy - last.y) >= 8) {
              pts.push({ x: at.x, y: fy });
              if (pts.length % 4 === 0) pebbles(at.x, fy, 1, 20, [70, 80, 92], 0.55, 3.2);
            }
          } else if (h.endAt === undefined && entry) h.endAt = h.age;
          if (!entry) return;
          const fade = t < 0.88 ? 1 : 1 - (t - 0.88) / 0.12;
          if (!g.part?.("burrow","hole-back",Math.min(1,h.age*4),entry.x,entry.y,{layer:"under",scale:0.85,alpha:fade})) this.rubble(baseL, entry.x, entry.y, 46, 0.96 * fade);
          const collapse = h.endAt === undefined ? 0 : Math.min(1, (h.age - h.endAt) / 0.95);
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i];
            if (collapse < 1) {
              const isFront = i === pts.length - 1 && h.endAt === undefined;
              if (g.part?.("burrow", isFront ? "mound" : "settling-ridge", isFront ? (h.age * 4) % 1 : Math.min(0.93, 0.25 + collapse * 0.67),
                p.x, p.y, {layer: "under", scale: isFront ? 1.12 : 0.58, alpha: fade * (1 - collapse)})) continue;
              const r = 8.2 * (1 - collapse * 0.68), ph = i * 0.72, w = Math.sin(ph) * 8.5, front = Math.cos(ph) > 0;
              baseL.ellipse(p.x, p.y + 5, 13, 4.5).fill({ color: 0x1a1e24, alpha: 0.34 * (1 - collapse) });
              const a1 = [p.x + nx * w * 0.45, p.y - 4 + w, 0x364252], a2 = [p.x - nx * w * 0.45, p.y - 4 - w, 0x627082];
              for (const [sx, sy, col] of front ? [a2, a1] : [a1, a2]) {
                px.disc(baseL, sx, sy, r + 1.8, 0x1a2028, 0.96);
                px.disc(baseL, sx, sy, r, col, 0.96);
                px.disc(baseL, sx - 2, sy - 2, r * 0.38, 0xa0aebc, 0.88);
              }
            }
            if (collapse > 0 && i % 2 === 0) px.disc(baseL, p.x, p.y + 1, 3.2, 0x2c323a, 0.88 * fade);
          }
          if (h.endAt === undefined && pts.length) {
            const f = pts[pts.length - 1];
            for (let k = 0; k < 3; k++) {
              px.disc(g.top, f.x + c * 11 + nx * (k - 1) * 6.5, f.y - 7 + ny * (k - 1) * 3.5, 3.2, 0x2a1808, 0.96);
              px.disc(g.top, f.x + c * 11 + nx * (k - 1) * 6.5, f.y - 7 + ny * (k - 1) * 3.5, 2.2, 0xff9a34, 1);
            }
          }
        });
      },
      hit({ x, y, groundY }) {
        const fy = (groundY ?? (y + 22)) + 4;
        // Towering grey-white eruption smoke pillar + dark rubble burst + persistent exit crater cleanly on g.under!
        live(0.85, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const k = Math.min(1, h.age / 0.52), fade = t < 0.52 ? 1 : 1 - (t - 0.52) / 0.48;
          if (g.part?.("burrow", "eruption-clods", t, x, fy, {scale: 1.36, alpha: fade})) return;
          for (let i = 0; i < 6; i++) {
            const rise = (14 + i * 24) * (0.42 + 0.82 * k);
            px.puff(g.top, x + Math.sin(i * 2.1 + h.age * 4) * 7, fy - rise, 19 - i * 1.4 + 6 * k, 0xc4c8ce, 0.86 * fade);
          }
          baseL.ellipse(x, fy, 26 + 44 * k, 11 + 19 * k).stroke({ color: 0xc4ccd6, width: 3.8 * (1 - k * 0.4), alpha: 0.90 * fade });
        });
        for (let i = 0; i < 16; i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 2.8;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 22, y: fy - 8, vx: Math.cos(a) * (95 + rand() * 145), vy: Math.sin(a) * 70, vz: 155 + rand() * 135, gravity: 430,
            size: 5.5 + rand() * 3.2, size1: 4, rot: a, vrot: (rand() - 0.5) * 12, stops: [[0, [74, 84, 98], 0.98], [1, [38, 44, 52], 0]], add: false, life: 0.58 });
        }
        live(1.8, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const fade = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          if (g.part?.("burrow", "ground-cracks", Math.min(0.80, t * 4 + 0.16), x, fy, {layer: "under", scale: 1.12, alpha: fade})) return;
          px.crater(baseL, x, fy, 38, 0x22262c, 0x7c848e, 0.92 * fade, 2.3);
          this.rubble(baseL, x, fy, 50, 0.94 * fade);
        });
      }
    },

    // ------------------------------------------------------------------ Drill Run (pb-073, Ground D1)
    // Ref ground_DrillRun_2.jpg & ground_DrillRun_3.jpg: rear crouch growing giant brown/ochre spiral drill cone ->
    // continuous grounded high-speed plow carving a persistent ragged dark-brown trench cleanly on g.under ->
    // 3 stationary grinding bores into foe (crisp white sparks + dirt spray + BLACK B&W impact frame on 3rd)!
    drillRun: {
      drill(g, x, y, angle, len, wid, phase, alpha = 1) {
        if (!g || alpha <= 0.02 || len < 4) return;
        const dx = Math.cos(angle), dy = Math.sin(angle), dir = dx >= 0 ? 1 : -1;
        if (g.part?.("terrain", "drill", (phase % 5) / 5, x + dx * len * 0.47, y + dy * len * 0.47,
          {rotation: angle, scaleX: len / 38, scaleY: wid / 27, alpha})) return;
        const tipX = x + dir * len, hw = wid * 0.5;
        g.top.poly([x - dir * 3, y - hw - 3.5, tipX + dir * 5, y, x - dir * 3, y + hw + 3.5]).fill({ color: 0x2a1a0c, alpha });
        g.top.poly([x, y - hw, tipX, y, x, y + hw]).fill({ color: 0xb8864c, alpha });
        const n = 5;
        for (let i = 0; i < n; i++) {
          const f0 = ((i + phase) % n) / n, f1 = f0 + 0.52 / n;
          if (f1 > 1) continue;
          const w0 = hw * (1 - f0), w1 = hw * (1 - f1), x0 = x + dir * len * f0, x1 = x + dir * len * f1, slant = dir * 6;
          g.top.poly([x0, y - w0, x1, y - w1, x1 + slant, y + w1, x0 + slant, y + w0]).fill({ color: 0x6a4422, alpha });
        }
        g.top.poly([x, y - hw, tipX, y, x + dir * len * 0.34, y - hw * 0.48]).fill({ color: 0xead09c, alpha: alpha * 0.88 });
      },
      cast({ follow, angle = 0, windup = 0.22 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const grow = t < 0.18 ? 0 : (t - 0.18) / 0.82;
          if (grow > 0) this.drill(g, at.x + Math.cos(angle) * 16, at.y - 4 + Math.sin(angle) * 16, angle, 96 * grow, 62 * grow, h.age * 20, 0.98);
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const furrow = [];
        this._boring = false;
        // Giant spinning drill held ahead of dashing caster; ragged dark-brown earthen trench carved cleanly on g.under!
        live(2.1, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const at = follow?.();
          if (at && h.endAt === undefined && !this._boring) {
            const lead =  Math.min(30, h.age * 240);
            const px0 = at.x + Math.cos(angle) * lead;
            const fy = (at.footY ?? (at.y + 22)) + 2;
            const last = furrow[furrow.length - 1];
            if (!last || Math.abs(px0 - last.x) + Math.abs(fy - last.y) >= 6) {
              furrow.push({ x: px0, y: fy, j: (furrow.length * 37) % 5 });
              if (furrow.length % 3 === 0) pebbles(px0, fy - 2, 2, 26, [120, 88, 56], 0.45, 3.2);
            }
            this.drill(g, at.x + Math.cos(angle) * 14, at.y - 4 + Math.sin(angle) * 14, angle, 65, 42, h.age * 26, 1);
          } else if (h.endAt === undefined && furrow.length) h.endAt = h.age;
          const fade = t < 0.88 ? 1 : 1 - (t - 0.88) / 0.12;
          for (let i = 1; i < furrow.length; i++) {
            const a = furrow[i - 1], b = furrow[i], lip = 20 + b.j * 1.4;
            if (g.part?.("granite", "grit-wake", 0, (a.x+b.x)/2, (a.y+b.y)/2, {rotation: angle, layer: "under", scaleX: Math.hypot(b.x-a.x,b.y-a.y)/74, scaleY: 0.56, alpha: fade})) continue;
            baseL.poly([a.x, a.y - lip * 0.5, b.x, b.y - lip * 0.5, b.x, b.y + lip * 0.5 + 2, a.x, a.y + lip * 0.5 + 2]).fill({ color: 0x8a643c, alpha: 0.92 * fade });
            baseL.poly([a.x, a.y - 4.5, b.x, b.y - 4.5, b.x, b.y + 5.5, a.x, a.y + 5.5]).fill({ color: 0x362210, alpha: 0.96 * fade });
          }
        });
      },
      hit({ x, y, groundY, angle = 0, final = false, caster = null }) {
        this._boring = true;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const fy = (groundY ?? (y + 22)) + 2;
        live(final ? 0.40 : 0.18, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const c = caster?.();
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const heading = c ? Math.atan2(y - c.y, x - c.x) : angle;
          const bx = c ? c.x + Math.cos(heading) * 5 : x - dx * 50;
          const by = c ? c.y + Math.sin(heading) * 5 : y - dy * 50;
          const keep = final ? (h.age < 0.24 ? 1 : 1 - (h.age - 0.24) / 0.16) : 1;
          this.drill(g, bx, by, Math.atan2(y - by, x - bx), Math.max(26, Math.hypot(x - bx, y - by) + 4) * (0.75 + 0.25 * keep), 38 * (0.55 + 0.45 * keep), h.age * 34, keep);
          if (final && h.age < 0.24 && Math.floor(h.age / 0.06) !== h.spray) {
            h.spray = Math.floor(h.age / 0.06);
            px.puff(baseL, x, fy, 16, 0x987854, 0.72 * keep);
            pebbles(x, fy, 3, 38, [120, 88, 56], 0.5, 3.4);
          }
          g.part?.("granite", "grit-wake", t, (bx + x) / 2, (by + y) / 2 + 7,
            {rotation: heading, scaleX: Math.max(12, Math.hypot(x - bx, y - by)) / 86, scaleY: 0.48, alpha: keep});
          if (t < 0.55) {
            const sf = 1 - t / 0.55;
            star4(g.top, x - dir * 8, y - 4, (final ? 38 : 22) * sf, 0xffffff, 0.98 * sf);
            if (final && g.add) g.add.circle(x, y - 4, 34 * sf).fill({ color: 0xffe4a8, alpha: 0.55 * sf });
          }
        });
        if (final) {
          dust(x, fy, 8, [150, 118, 84], 90);
          pebbles(x, fy, 8, 58, [120, 88, 56], 1.1, 4.2);
        }
      }
    },

    // ------------------------------------------------------------------ Earth Power (pb-077, Ground D1)
    // Ref ground_EarthPower_2.jpg & ground_EarthPower_3.jpg: heavy ground-press stomp -> fast-sliding ochre stone
    // cluster carving a black fissure line on g.under (0.12-0.34s) -> dramatic 220ms pre-eruption cracked circular
    // crater + bubbling earth mounds & rising tan dust clouds under foe (0.34-0.56s, ref 3069-3304ms) -> WHITE B&W
    // impact frame -> colossal craggy turbulent rock geyser flaring upward & engulfing lifted foe + 12 jagged dark
    // radial ground spikes + outer shockwave ring + 24 parabolic flying boulders & crumbling rock collapse!
    earthPower: {
      block(g, x, y, s, alpha = 1) {
        if (!g || alpha <= 0.02) return;
        if (g.part?.("terrain", "fault-slab", 0, x, y - s / 2, {scale: s / 27, alpha})) return;
          g.top.rect(Math.round(x - s / 2) - 2, Math.round(y - s) - 2, s + 4, s + 4).fill({ color: 0x362614, alpha });
        g.top.rect(Math.round(x - s / 2), Math.round(y - s), s, s).fill({ color: 0xc89c5c, alpha });
        g.top.rect(Math.round(x - s / 2), Math.round(y - s), s, Math.round(s * 0.32)).fill({ color: 0xefd6a0, alpha });
        g.top.rect(Math.round(x + s / 2) - Math.round(s * 0.28), Math.round(y - s * 0.7), Math.round(s * 0.28), Math.round(s * 0.7)).fill({ color: 0x886236, alpha });
      },
      cragPoly(g, cx, cy, rx, ry, seed, colMain, colHi, alpha = 1) {
        const layer = g.top;
        if (!layer || alpha <= 0.02) return;
        if (g.part?.("terrain", "stratum", 0, cx, cy, {rotation: Math.sin(seed) * 0.47, scaleX: rx / 14, scaleY: ry / 14, alpha})) return;
        const pts = [];
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU + seed * 0.4;
          const j = 0.78 + ((Math.sin(seed * 9.3 + i * 2.7) + 1) * 0.22);
          pts.push(cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j);
        }
        layer.poly(pts).fill({ color: colMain, alpha }).stroke({ color: 0x26180c, width: 2.8, alpha });
        layer.ellipse(cx - rx * 0.24, cy - ry * 0.24, rx * 0.42, ry * 0.32).fill({ color: colHi, alpha: 0.78 * alpha });
      },
      cast({ follow, angle = 0, windup = 0.12 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        this._erupted = false;
        live(Math.max(0.10, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          if (t > 0.3) px.puff(baseL, at.x + dir * 20, fy - 2, 10 + 8 * t, 0x9c7c58, 0.86);
        });
      },
      release({ follow, foe, angle = 0 }) {
        this._foe = foe;
        this._start = follow?.() ?? null;
        this._erupted = false;
        const at = this._start;
        if (!at) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        dust(at.x + dir * 24, (at.footY ?? (at.y + 22)) + 2, 5, [156, 124, 88], 65);
        // Fast sliding ochre stone cluster (0.00-0.22s) -> 220ms pre-eruption cracked circular crater + bubbling mud
        // mounds & swirling tan dust buildup right under foe BEFORE the impact frame (ref 2913-3304ms)!
        const sx = at.x + Math.cos(angle) * 22, sfy = (at.footY ?? (at.y + 22)) + 4 + Math.sin(angle) * 22;
        const path = [];
        live(1.9, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const fo = foe?.();
          const ex = fo ? fo.x : (sx + Math.cos(angle) * 215);
          const efy = fo ? ((fo.footY ?? (fo.y + 22)) + 5) : sfy + Math.sin(angle) * 215;
          const fade = h.age < 1.55 ? 1 : Math.max(0, 1 - (h.age - 1.55) / 0.35);
          if (h.age < 0.22 && !this._erupted) {
            const u = h.age / 0.22;
            const cx = sx + (ex - sx) * u, cy = sfy + (efy - sfy) * u;
            const last = path[path.length - 1];
            if (!last || Math.hypot(cx - last.x, cy - last.y) >= 7) {
              path.push({ x: cx, y: cy, jy: ((path.length * 53) % 7) - 3 });
              if (path.length % 2 === 0) px.puff(baseL, cx, cy - 4, 11, 0x987854, 0.72);
            }
            const wob = Math.sin(h.age * 36) * 2;
            this.block(g, cx - 10, cy + wob, 18, 1);
            this.block(g, cx + 9, cy - wob, 15, 1);
            this.block(g, cx, cy - 15 + wob, 17, 1);
            this.block(g, cx + 16, cy - 10, 12, 1);
          } else if (!this._erupted && h.age < 0.56) {
            // Pre-eruption cracked ring + rumbling brown mud mounds & rising tan dust plumes under foe (ref 3069-3304ms)!
            const bu = Math.min(1, (h.age - 0.22) / 0.22);
            const rum = Math.sin(h.age * 52) * 3;
            baseL.ellipse(ex, efy, 32 + 28 * bu, 13 + 12 * bu).fill({ color: 0x3e2c1c, alpha: 0.48 * bu }).stroke({ color: 0x24180e, width: 3.6, alpha: 0.94 });
            baseL.ellipse(ex, efy, 20 + 18 * bu, 8 + 8 * bu).stroke({ color: 0x8a643c, width: 2.6, alpha: 0.88 });
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * TAU + h.age * 1.4;
              const mx = ex + Math.cos(a) * (18 + 20 * bu) + rum * 0.5;
              const my = efy + Math.sin(a) * (8 + 9 * bu) - 6 * bu;
              this.cragPoly(g, mx, my, 12 * (0.6 + 0.5 * bu), 9 * (0.6 + 0.5 * bu), k + 2, 0x8a6038, 0xc89a64, 0.96);
              px.puff(g.top, mx, my - 14 * bu, 11 + 8 * bu, 0xb8966e, 0.74 * bu);
            }
          }
          for (const p of path) {
            baseL.rect(Math.round(p.x) - 2, Math.round(p.y + p.jy * 0.6) - 1, 6, 3).fill({ color: 0x1a120a, alpha: 0.92 * fade });
          }
        });
      },
      projectile() {},
      hit({ x, y, groundY }) {
        this._erupted = true;
        const fy = (groundY ?? (y + 22)) + 6;
        // 24 parabolic flying boulders bursting outward across the arena (ref 3903-4870ms)!
        const boulders = Array.from({ length: 24 }, (_, i) => {
          const ang = -Math.PI * 0.5 + ((i / 23) - 0.5) * 2.55;
          const spd = 110 + ((i * 47) % 150);
          return {
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 95 - (i % 4) * 35,
            r: 5.5 + (i % 4) * 2.8,
            delay: (i < 10) ? 0.04 : (0.18 + ((i - 10) / 14) * 0.24),
            seed: i * 1.7
          };
        });
        // Colossal craggy, turbulent, top-flaring rock geyser + 12 bold radial dark ground spikes + outer ripple ring + crumbling debris!
        live(1.25, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const a = h.age;
          const rise = Math.min(1, a / 0.09);
          const crumble = a < 0.34 ? 0 : Math.min(1, (a - 0.34) / 0.32);
          const colH = 215 * rise * (1 - crumble * 0.85);
          // 1) Bold dark jagged radial fissure spikes blasting outward on g.under (ref 3605-3770ms)!
          if (a < 0.34) {
            const sf = 1 - a / 0.34;
            for (let k = 0; k < 12; k++) {
              const ang = (k / 12) * TAU + 0.14;
              const r0 = 32, r1 = 56 + (k % 2 ? 52 : 34) * rise;
              const c0 = Math.cos(ang), s0 = Math.sin(ang);
              const nx = -s0 * 7, ny = c0 * 3.5;
              baseL.poly([x + c0 * r0 + nx, fy + s0 * r0 * 0.42 + ny, x + c0 * r1, fy + s0 * r1 * 0.42 - 6, x + c0 * r0 - nx, fy + s0 * r0 * 0.42 - ny])
                .fill({ color: 0x322010, alpha: 0.96 * sf });
              baseL.poly([x + c0 * r0 + nx * 0.6, fy + s0 * r0 * 0.42 + ny * 0.6, x + c0 * (r1 * 0.9), fy + s0 * (r1 * 0.9) * 0.42 - 4, x + c0 * r0 - nx * 0.6, fy + s0 * r0 * 0.42 - ny * 0.6])
                .fill({ color: 0x8a5e36, alpha: 0.92 * sf });
            }
          }
          // 2) Wide crisp concentric ground shockwave ring + irregular billowing tan dust ring on g.under (ref 3903-4169ms)!
          if (a >= 0.08 && a < 0.78) {
            const k2 = (a - 0.08) / 0.70;
            const df = 1 - k2 * 0.72;
            baseL.ellipse(x, fy, 68 + 108 * k2, 28 + 46 * k2).stroke({ color: 0x4c3a28, width: 3.4 * (1 - k2 * 0.5), alpha: 0.85 * df });
            baseL.ellipse(x, fy, 54 + 86 * k2, 22 + 36 * k2).stroke({ color: 0xa0825e, width: 2.2, alpha: 0.70 * df });
            for (let k = 0; k < 11; k++) {
              const ang = (k / 11) * TAU + (k % 3) * 0.14;
              const rr = (58 + (k % 3) * 14) + 74 * k2;
              const pr = 14 + ((k * 7) % 10) + 6 * k2;
              px.puff(baseL, x + Math.cos(ang) * rr, fy + Math.sin(ang) * rr * 0.42 - 4, pr, k % 2 ? 0xa48058 : 0x8c6844, 0.84 * df);
            }
          }
          // 3) Towering craggy turbulent rock geyser flaring wider at the crown, with churning upward dust wrapping around lifted target!
          if (colH > 18 && !g.part?.("granite", "strata-pillar", rise, x, fy, {scaleX: 1.9 + 0.16 * Math.sin(a * 30), scaleY: colH / 90, alpha: 1 - crumble * 0.8})) {
            const tiers = 7;
            for (let i = 0; i < tiers; i++) {
              const u = i / (tiers - 1);
              const ty = fy - u * colH - 14;
              if (ty < fy - colH - 28) continue;
              // Flare wider at the roaring rocky crown (u > 0.65) and narrow slightly at waist like PB 3605-4005ms!
              const tierW = 46 + (u > 0.6 ? (u - 0.6) * 58 : (1 - u) * 18);
              const churn = ((a * 7 + i * 0.9) % 1) * 14;
              const crags = [-0.52, -0.14, 0.24, 0.54];
              for (let c = 0; c < crags.length; c++) {
                const cx = x + crags[c] * tierW + Math.sin(i * 3.1 + c * 2.2) * 7;
                const cy = ty - churn + Math.cos(i * 2.3 + c * 1.7) * 6;
                const rx = 18 + ((i + c) % 3) * 6;
                const ry = 15 + ((i * 2 + c) % 3) * 5;
                this.cragPoly(g, cx, cy, rx, ry, i * 4 + c, c < 2 ? 0x9e7044 : 0x744c2c, 0xcfa46e, 0.98);
              }
              if (i % 2 === 1) {
                px.puff(g.top, x + (i % 4 === 1 ? -26 : 26), ty - 6, 18, 0xb8966e, 0.72 * (1 - crumble * 0.5));
              }
            }
          }
          // 4) Parabolic jagged flying boulders arcing outward across the arena (ref 3903-4870ms)!
          for (const b of boulders) {
            const ba = a - b.delay;
            if (ba <= 0 || ba > 0.72) continue;
            const bx = x + b.vx * ba;
            const by = (fy - 80 * Math.min(1, rise)) + b.vy * ba + 460 * ba * ba;
            if (by > fy + 26) continue;
            const bf = ba < 0.52 ? 1 : 1 - (ba - 0.52) / 0.20;
            this.cragPoly(g, bx, by, b.r, b.r * 0.82, b.seed + ba * 5, 0x8e643c, 0xd2a874, 0.96 * bf);
          }
          // 5) Lingering crumbling brown dust plume!
          if (crumble > 0.2 && a < 1.2) {
            const df = a < 0.80 ? 1 : Math.max(0, 1 - (a - 0.80) / 0.40);
            for (const [ox, oy, r] of [[-38, -12, 26], [36, -16, 24], [0, -34, 28], [-20, -54, 22], [22, -50, 20]]) {
              px.puff(g.top, x + ox, fy + oy, r, 0xa28868, 0.82 * df);
            }
          }
        });
        live(1.8, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const fade = t < 0.80 ? 1 : 1 - (t - 0.80) / 0.20;
          px.crater(baseL, x, fy, 44, 0x22160e, 0x7a5a3a, 0.94 * fade, 1.7);
        });
        dizzy(x, y - 145, 0.45);
      }
    },

    // ------------------------------------------------------------------ High Horsepower (pb-134, Ground D1)
    // Ref ground_HighHorsepower_2.jpg & ground_HighHorsepower_3.jpg: rear-back crouch -> 6 heavy stomping charge
    // strides stamping persistent dark cracked footprints & brown ground rings cleanly on g.under -> flat full-body
    // belly-flop ram + BLACK B&W impact frame -> black radial cracks & wide brown shockwave ring on g.under +
    // heaved pile of 10 green-topped / brown-sided square turf clods tossing foe up & back!
    highHorsepower: {
      footprint(layer, x, y, alpha) {
        px.disc(layer, x, y, 7.5, 0x26180e, alpha);
        px.disc(layer, x + 1, y - 1, 4.2, 0x4c3420, alpha);
        layer.rect(Math.round(x) - 12, Math.round(y) - 1, 6, 2.2).fill({ color: 0x18100a, alpha });
        layer.rect(Math.round(x) + 7, Math.round(y) + 1, 6, 2.2).fill({ color: 0x18100a, alpha });
        layer.rect(Math.round(x) - 1, Math.round(y) + 6, 2.2, 5).fill({ color: 0x18100a, alpha });
      },
      heapBlock(layer, x, y, s, alpha, dark = 0) {
        const top = dark ? 0x627452 : 0x62b440, side = dark ? 0x584636 : 0x7e5432;
        layer.rect(Math.round(x - s / 2) - 2, Math.round(y - s) - 2, s + 4, s + 4).fill({ color: 0x20140a, alpha });
        layer.rect(Math.round(x - s / 2), Math.round(y - s), s, s).fill({ color: side, alpha });
        layer.rect(Math.round(x - s / 2), Math.round(y - s), s, Math.round(s * 0.38)).fill({ color: top, alpha });
      },
      cast({ follow, windup = 0.16 }) {
        live(Math.max(0.10, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          px.puff(baseL, at.x, (at.footY ?? (at.y + 22)) + 1, 9 + 7 * t, 0x9c7c58, 0.74);
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const prints = [];
        live(2.1, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const at = follow?.();
          if (at && h.endAt === undefined) {
            h.acc = (h.acc ?? 0.07) + dt;
            if (h.acc >= 0.068) {
              h.acc = 0;
              const fy = (at.footY ?? (at.y + 22)) + 2;
              const side = prints.length % 2 ? 7 : -7;
              prints.push({ x: at.x + Math.cos(angle) * 7 - Math.sin(angle) * side, y: fy + Math.sin(angle) * 7 + Math.cos(angle) * side, born: h.age });
              dust(at.x + dir * 10, fy, 2, [156, 124, 88], 55);
            }
          } else if (h.endAt === undefined && prints.length) h.endAt = h.age;
          const fade = t < 0.88 ? 1 : 1 - (t - 0.88) / 0.12;
          for (const p of prints) {
            const age = h.age - p.born;
            if (age < 0.16) {
              const ap = age / 0.16;
              baseL.ellipse(p.x, p.y, 16 + 24 * ap, 7 + 10 * ap).stroke({ color: 0x9a7448, width: 3.4 * (1 - ap * 0.4), alpha: 0.88 * (1 - ap) });
            }
            if (!g.part?.("terrain", "hoof", 0, p.x, p.y, {rotation: angle + Math.PI / 2, layer: "under", scale: 1.65, alpha: fade})) this.footprint(baseL, p.x, p.y, 0.92 * fade);
          }
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const fy = (groundY ?? (y + 22)) + 6;
        const heap = Array.from({ length: 10 }, (_, i) => ({
          ox: ((i * 29) % 82) - 40 + dir * 12,
          oy: ((i * 17) % 22) - 10,
          s: 15 + (i % 3) * 5,
          d: 0.04 + (i % 4) * 0.025
        }));
        live(2.0, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const a = h.age, fade = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          if (a < 0.28) g.part?.("granite", "shale-spray", a / 0.28, x, y, {rotation: angle, scale: 1.4, alpha: 1 - a / 0.28});
          // Bold dark radial ground cracks on g.under right from contact frame!
          for (let i = 0; i < 10; i++) {
            const ang = (i / 10) * TAU + 0.15;
            const len = 36 + (i % 3) * 16;
            baseL.moveTo(x, fy).lineTo(x + Math.cos(ang) * len, fy + Math.sin(ang) * len * 0.42)
              .stroke({ color: 0x20160e, width: 2.8, alpha: 0.90 * fade });
          }
          if (a < 0.45) {
            const rp = a / 0.45;
            baseL.ellipse(x, fy, 34 + 78 * rp, 15 + 34 * rp).stroke({ color: 0x9a7448, width: 4.5 * (1 - rp * 0.4), alpha: 0.92 * (1 - rp) });
          }
          const sorted = heap.slice().sort((p, q) => p.oy - q.oy);
          for (const b of sorted) {
            const k = Math.min(1, Math.max(0, (a - b.d) / 0.16));
            if (k <= 0) continue;
            const bx = x + b.ox, by = fy + b.oy - 14 * Math.sin(Math.PI * k) * (1 - k * 0.4);
            if (!g.part?.("terrain", "fault-slab", 0, bx, by - b.s * k / 2, {rotation: b.ox * 0.015, scale: b.s / 29 * k, alpha: fade})) this.heapBlock(b.oy < 2 ? baseL : g.top, bx, by, b.s * (0.5 + 0.5 * k), 0.98 * fade, a > 1.0 ? 1 : 0);
          }
        });
        for (let i = 0; i < 12; i++) {
          const ang = -Math.PI * 0.5 + (rand() - 0.5) * 2.2;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 44, y: fy - 8, vx: Math.cos(ang) * (75 + rand() * 110), vy: Math.sin(ang) * 55, vz: 145 + rand() * 115, gravity: 450,
            size: 4.5 + rand() * 3.2, size1: 3, rot: ang, vrot: (rand() - 0.5) * 10, stops: [[0, [140, 104, 66], 0.98], [1, [96, 70, 44], 0]], add: false, life: 0.58 });
        }
        dizzy(x, y, 0.45);
      }
    },

    // ------------------------------------------------------------------ Tackle (v2 api.px)
    tackle: {
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle), nx = -s, ny = c;
        const at0 = follow?.();
        if (at0) dust(at0.x, at0.footY ?? (at0.y + 22), 3, [156, 124, 88], 50);
        // A sky-blue cone wake behind the low charge: wide at the body, tapering to a point behind it.
        live(0.5, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) { h.age = h.life; return; }
          const bx = at.x - c * 10, by = at.y + 6, tx = bx - c * 160, ty = by - s * 160, half = 26;
          g.top.poly([bx + nx * (half + 3), by + ny * (half + 3), tx - c * 6, ty, bx - nx * (half + 3), by - ny * (half + 3)]).fill({ color: 0x2c6cb0, alpha: 0.9 });
          g.top.poly([bx + nx * half, by + ny * half, tx, ty, bx - nx * half, by - ny * half]).fill({ color: 0x8ed0ff, alpha: 0.9 });
          g.add.poly([bx + nx * 2.5, by + ny * 2.5, tx + c * 30, ty + s * 30, bx - nx * 2.5, by - ny * 2.5]).fill({ color: 0xffffff, alpha: 0.95 });
        });
      },
      hit({ x, y, groundY, angle = 0, caster = null }) {
        // A target-sized jagged blue-white star, flickering ~0.2 s, then a blue arc round the front.
        live(0.34, (h, t, dt, g) => {
          if (h.age < 0.2) px.burst(g.top, x, y, 34 + (Math.floor(h.age / 0.04) % 2) * 8, 9, 0x6cb8f0, 0xffffff, 0.98, h.seed + Math.floor(h.age / 0.04));
          else px.slash(g.add, x - Math.cos(angle) * 14, y, 40, angle, 1.4, 8, 0x8ec8f0, 0xffffff, 0.9 * (1 - (h.age - 0.2) / 0.14));
        });
        live(0.5, (h) => {
          if (h.age < 0.24) return;
          const c = caster?.(); if (c && !h.dusted) { h.dusted = true; dust(c.x, c.y + 30, 4, [156, 124, 88], 50); }
        });
        dizzy(x, y, 0.6);
      }
    },

    // ------------------------------------------------------------------ Quick Attack (v2 api.px)
    quickAttack: {
      release({ follow }) {
        // One straight white line from where it stood to the target, shrinking from the start end over ~0.2 s.
        live(0.3, (h, t, dt, g) => {
          const at = follow?.();
          if (at) { h.last = at; h.start ??= at; } else if (h.endedAt === undefined) h.endedAt = h.age;
          if (!h.start || !h.last) return;
          const k = h.endedAt === undefined ? 0 : Math.min(1, (h.age - h.endedAt) / 0.2);
          if (k >= 1) { h.age = h.life; return; }
          const sx = h.start.x + (h.last.x - h.start.x) * k, sy = h.start.y + (h.last.y - h.start.y) * k;
          const dx = h.last.x - sx, dy = h.last.y - sy, d = Math.hypot(dx, dy) || 1, nx = -dy / d * 3.5, ny = dx / d * 3.5;
          g.add.poly([sx + nx, sy + ny, h.last.x + nx, h.last.y + ny, h.last.x - nx, h.last.y - ny, sx - nx, sy - ny]).fill({ color: 0xffffff, alpha: 0.98 });
        });
      },
      hit({ x, y, groundY, caster = null }) {
        live(0.12, (h, t, dt, g) => {
          px.puff(g.top, x - 8, groundY - 10, 14 * (1 - t * 0.4), 0xf4f4f4, 0.95 * (1 - t));
          px.puff(g.top, x + 10, groundY - 16, 11 * (1 - t * 0.4), 0xffffff, 0.95 * (1 - t));
        });
        // A pale yellow halo and a couple of yellow glints on the body as it pops to its next spot.
        live(0.16, (h, t, dt, g) => {
          const c = caster?.(); if (!c) return;
          px.puff(g.add, c.x, c.y, 24, 0xfff0a0, 0.4 * (1 - t));
          star4(g.add, c.x + 18, c.y - 22, 6 * (1 - t), 0xffe060, 1 - t);
          star4(g.add, c.x - 14, c.y + 4, 4 * (1 - t), 0xffe060, 1 - t);
        });
      }
    },

    // ------------------------------------------------------------------ Headbutt (v2 api.px)
    headbutt: {
      release({ follow }) {
        // A low glide: small green sparkles and brown dust smudges under it.
        live(0.7, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          h.acc = (h.acc ?? 0) + dt;
          if (h.acc > 0.08) { h.acc = 0; dust(at.x, at.footY ?? (at.y + 22), 1, [156, 124, 88], 20); }
          star4(g.add, at.x - 20 + Math.sin(h.age * 30) * 6, at.y + 10, 4, 0x9cf07c, 0.9);
        });
      },
      hit({ x, y }) {
        // A run of five orange stars, each larger than the last, over ~0.3 s; green chips knocked up.
        live(0.42, (h, t, dt, g) => {
          for (let k = 0; k < 5; k++) {
            const a = h.age - k * 0.06;
            if (a < 0 || a > 0.14) continue;
            const r = 18 + k * 13;
            px.burst(g.top, x + ((k * 13) % 17) - 8, y - 10 - ((k * 7) % 11), r, 8, 0xff9a2a, 0xfff2b0, 0.98 * (1 - a / 0.14 * 0.5), h.seed + k);
          }
        });
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 1.8;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 16, y: y - 16, vx: Math.cos(a) * (60 + rand() * 80), vy: Math.sin(a) * 40, vz: 130 + rand() * 80, gravity: 420,
            size: 5, size1: 3, rot: a, vrot: (rand() - 0.5) * 12, stops: [[0, [120, 200, 96], 0.98], [1, [60, 130, 60], 0]], add: false, life: 0.5 });
        }
      }
    },

    // ------------------------------------------------------------------ Take Down (v2 api.px)
    takeDown: {
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle), nx = -s, ny = c;
        const marks = [];
        // A cream wake from the start point to the body, thick and round at the start, thin at the body (a bat laid flat).
        live(4.4, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            h.last = { x: at.x, y: at.y + 8 }; h.start ??= h.last;
            const fy = (at.footY ?? (at.y + 22)) + 2, lm = marks[marks.length - 1];
            if (!lm || Math.hypot(at.x - lm.x, fy - lm.y) >= 36) marks.push({ x: at.x, y: fy });
            if (h.age < 0.02) dust(at.x, fy, 3, [156, 124, 88], 50);
          } else if (h.endAt === undefined && h.start) h.endAt = h.age;
          if (h.start && h.last) {
            const k = h.endAt === undefined ? 0 : Math.min(1, (h.age - h.endAt - 0.1) / 0.3);
            if (k < 1) {
              const a = 1 - Math.max(0, k), S = h.start, L = h.last;
              g.top.poly([S.x + nx * 24, S.y + ny * 24, L.x + nx * 6, L.y + ny * 6, L.x - nx * 6, L.y - ny * 6, S.x - nx * 24, S.y - ny * 24]).fill({ color: 0xb89c64, alpha: 0.9 * a });
              g.top.poly([S.x + nx * 20, S.y + ny * 20, L.x + nx * 4, L.y + ny * 4, L.x - nx * 4, L.y - ny * 4, S.x - nx * 20, S.y - ny * 20]).fill({ color: 0xf0dca8, alpha: 0.92 * a });
              px.disc(g.top, S.x, S.y, 22, 0xf0dca8, 0.92 * a);
            }
          }
          const fade = t < 0.9 ? 1 : 1 - (t - 0.9) / 0.1;
          for (const m of marks) g.top.rect(Math.round(m.x) - 5, Math.round(m.y), 10, 3).fill({ color: 0x3a2818, alpha: 0.85 * fade });
        });
      },
      hit({ x, y, groundY }) {
        live(0.5, (h, t, dt, g) => {
          if (t < 0.4) px.burst(g.top, x, y - 6, 54 + 14 * t, 9, 0xd8bc7c, 0xfff6dc, 0.98 * (1 - t / 0.4), h.seed);
          px.ring(g.top, x, groundY + 4, 18 + 30 * t, 0xe8e0d0, 0xffffff, 0.85 * (1 - t), 4);
          if (t > 0.3) px.puff(g.top, x, groundY - 4, 16, 0x9c7c58, 0.8 * (1 - t));
        });
        dizzy(x, y, 0.6);
      }
    },

    // ------------------------------------------------------------------ Double-Edge (v2 api.px)
    doubleEdge: {
      drawHalo(g, cx, cy, r, alpha, w = 2.6) {
        g.top.circle(cx, cy, r).stroke({ color: 0xb8d4f4, width: w + 1.6, alpha: alpha * 0.55 });
        g.top.circle(cx, cy, r).stroke({ color: 0xffffff, width: w, alpha });
        g.add.circle(cx, cy, r).stroke({ color: 0xe6f4ff, width: w * 0.85, alpha: alpha * 0.45 });
      },
      cast({ follow, windup = 0.15 }) {
        live(Math.max(0.12, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const cy = at.y - 6, sc = 0.68 + 0.32 * t;
          for (let k = 0; k < 3; k++) this.drawHalo(g, at.x, cy, (22 + k * 14) * sc, 0.92 - k * 0.08, 2.8 - k * 0.35);
          for (let i = 0; i < 6; i++) g.add.circle(at.x, cy, 46 - i * 6).fill({ color: 0xffffff, alpha: 0.06 * t });
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle), dir = c >= 0 ? 1 : -1;
        const ghosts = [];
        live(0.85, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            const cx = at.x + dir * 42, cy = at.y - 6;
            const lg = ghosts[ghosts.length - 1];
            if (!lg || Math.hypot(cx - lg.x, cy - lg.y) >= 88) ghosts.push({ x: cx, y: cy, born: h.age });
            for (let k = 0; k < 3; k++) this.drawHalo(g, cx, cy, 24 + k * 14, 0.94 - k * 0.08, 2.8 - k * 0.35);
            for (let k = 0; k < 5; k++) {
              const ox = cx - c * (38 + k * 24), oy = cy - 22 + k * 11 - s * (20 + k * 10);
              const len = 34 + (k % 2) * 18;
              g.top.poly([ox, oy - 1.5, ox - c * len, oy - s * len, ox, oy + 1.5]).fill({ color: 0xffffff, alpha: 0.85 });
            }
          } else if (h.endAt === undefined) h.endAt = h.age;
          for (const gh of ghosts) {
            const a = h.age - gh.born;
            if (a < 0.42) {
              const f = 1 - a / 0.42;
              this.drawHalo(g, gh.x, gh.y, 38 + a * 18, 0.78 * f, 2.4);
            }
          }
        });
      },
      hit({ x, y, groundY }) {
        // Silky 14-layer feathered pure-white impact blast -> 14 crisp white rays + ground ring on g.under + dusty flecks.
        live(0.56, (h, t, dt, g) => {
          const a = h.age;
          if (a < 0.30) {
            const bf = a < 0.06 ? a / 0.06 : 1 - (a - 0.06) / 0.24;
            const maxR = 148 * (0.72 + 0.34 * Math.min(1, a / 0.14));
            for (let i = 13; i >= 0; i--) {
              const frac = i / 13;
              const r = maxR * (0.14 + frac * 0.86);
              const al = (0.025 + 0.14 * Math.pow(1 - frac, 1.55)) * bf;
              g.add.circle(x, y - 4, r).fill({ color: 0xffffff, alpha: al });
            }
          }
          if (a > 0.12 && a < 0.34) {
            const rk = (a - 0.12) / 0.22, rf = 1 - rk;
            const len = 115 + 68 * rk;
            for (let i = 0; i < 14; i++) {
              const ang = (i / 14) * TAU + 0.18 + (i % 2) * 0.09;
              const cs = Math.cos(ang), sn = Math.sin(ang), nx = -sn, ny = cs;
              const r0 = 24 + 28 * rk, r1 = len * (i % 2 ? 1.0 : 0.78), w = 4.2 * rf;
              g.top.poly([x + cs * r0 + nx * w, y - 4 + sn * r0 + ny * w, x + cs * r1, y - 4 + sn * r1, x + cs * r0 - nx * w, y - 4 + sn * r0 - ny * w]).fill({ color: 0xffffff, alpha: 0.94 * rf });
              g.add.poly([x + cs * r0 + nx * w * 1.6, y - 4 + sn * r0 + ny * w * 1.6, x + cs * r1, y - 4 + sn * r1, x + cs * r0 - nx * w * 1.6, y - 4 + sn * r0 - ny * w * 1.6]).fill({ color: 0xdcf0ff, alpha: 0.42 * rf });
            }
          }
          if (a > 0.04 && a < 0.44) {
            const gk = (a - 0.04) / 0.40, gf = 1 - gk;
            const gr = 32 + 112 * gk;
            g.under.ellipse(x, groundY + 4, gr, gr * 0.46).stroke({ color: 0xb8cde4, width: 6.5 * gf + 1.5, alpha: 0.65 * gf });
            g.under.ellipse(x, groundY + 4, gr, gr * 0.46).stroke({ color: 0xffffff, width: 3.4 * gf + 1, alpha: 0.92 * gf });
          }
          if (a > 0.08) {
            const df = Math.max(0, 1 - (a - 0.08) / 0.46);
            for (const [ox, oy, rad] of [[-42, 6, 13], [36, 9, 12], [6, -4, 11], [-18, 12, 10]]) {
              px.puff(g.under, x + ox * (0.7 + 0.4 * (1 - df)), groundY + oy, rad, 0x9c8264, 0.72 * df);
            }
          }
        });
        dizzy(x, y, 0.55);
      }
    },

    // ------------------------------------------------------------------ Body Slam (v2 api.px)
    bodySlam: {
      release({ follow, target }) {
        const at0 = follow?.(); if (!at0) return;
        const fx0 = at0.x, fy0 = (at0.footY ?? (at0.y + 22)) + 3;
        // Takeoff small dark X crack on g.under + flying gray stone chips.
        live(1.85, (h, t, dt, g) => {
          const f = t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15;
          g.under.poly([fx0 - 15, fy0 - 6, fx0 + 15, fy0 + 6]).stroke({ color: 0x26221e, width: 3, alpha: 0.82 * f });
          g.under.poly([fx0 + 14, fy0 - 6, fx0 - 14, fy0 + 6]).stroke({ color: 0x26221e, width: 2.6, alpha: 0.78 * f });
          g.under.ellipse(fx0, fy0, 10, 4.5).fill({ color: 0x484038, alpha: 0.35 * f });
        });
        for (let i = 0; i < 7; i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 1.7;
          spawnP({ shape: 'shard', x: fx0, y: fy0 - 4, vx: Math.cos(a) * 85, vy: Math.sin(a) * 32, vz: 120 + rand() * 70, gravity: 460, size: 5, size1: 3, rot: a, vrot: 9,
            stops: [[0, [160, 156, 148], 0.96], [1, [96, 92, 86], 0]], add: false, life: 0.48 });
        }
        // Tracking ground shadow ellipse under the airborne parabolic arc on g.under.
        live(0.56, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const arcLift = Math.sin(Math.min(1, h.age / 0.46) * Math.PI);
          const sc = 1 - 0.42 * arcLift;
          const sy = (target?.footY ?? fy0) * Math.min(1, h.age / 0.46) + fy0 * (1 - Math.min(1, h.age / 0.46));
          g.under.ellipse(at.x, sy + 2, 24 * sc, 10 * sc).fill({ color: 0x1a1e24, alpha: 0.42 - 0.12 * arcLift });
        });
      },
      hit({ x, y, groundY }) {
        const gy = groundY + 4;
        // Pale icy-blue-white rippling ground shockwave ring + warm yellow-white starburst.
        live(0.42, (h, t, dt, g) => {
          if (h.age < 0.22) {
            const sf = 1 - h.age / 0.22;
            px.burst(g.add, x, y - 6, 48 * (0.75 + 0.45 * (1 - sf)), 10, 0xffe478, 0xffffff, 0.98 * sf, h.seed);
          }
          const k = Math.min(1, h.age / 0.34), f = 1 - k * 0.82;
          const rx = 38 + 104 * k, ry = rx * 0.48;
          // Organic wavy shockwave ring on g.under.
          const pts = [];
          for (let i = 0; i < 28; i++) {
            const ang = (i / 28) * TAU;
            const wob = 1 + Math.sin(ang * 7 + h.age * 16) * 0.045;
            pts.push(x + Math.cos(ang) * rx * wob, gy + Math.sin(ang) * ry * wob);
          }
          g.under.poly(pts).stroke({ color: 0x4878b4, width: 11 * (1 - k * 0.45), alpha: 0.72 * f });
          g.under.poly(pts).stroke({ color: 0xbce4ff, width: 7 * (1 - k * 0.45), alpha: 0.88 * f });
          g.under.poly(pts).stroke({ color: 0xf4fbff, width: 2.8, alpha: 0.94 * f });
        });
        // Persistent jagged 10-ray black radial ground fracture web on g.under (1.9s, zero bleed).
        const rays = Array.from({ length: 10 }, (_, i) => {
          const ang = (i / 10) * TAU + (i % 2 ? 0.14 : -0.11);
          const len = 46 + ((i * 19) % 34);
          return { ang, len, bend: ((i % 3) - 1) * 0.18 };
        });
        live(1.90, (h, t, dt, g) => {
          const f = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          g.under.ellipse(x, gy, 34, 16).fill({ color: 0x26221e, alpha: 0.55 * f });
          g.under.ellipse(x, gy, 38, 18).stroke({ color: 0x161412, width: 2.4, alpha: 0.82 * f });
          for (const r of rays) {
            const mx = x + Math.cos(r.ang + r.bend) * r.len * 0.52, my = gy + Math.sin(r.ang + r.bend) * r.len * 0.25;
            const ex = x + Math.cos(r.ang) * r.len, ey = gy + Math.sin(r.ang) * r.len * 0.48;
            g.under.poly([x + Math.cos(r.ang) * 14, gy + Math.sin(r.ang) * 7, mx, my, ex, ey]).stroke({ color: 0x181512, width: 2.8, alpha: 0.88 * f });
            g.under.poly([mx, my, mx + Math.cos(r.ang + 0.55) * 14, my + Math.sin(r.ang + 0.55) * 7]).stroke({ color: 0x2a2420, width: 1.6, alpha: 0.72 * f });
          }
        });
        pebbles(x, gy, 16, 145, [138, 134, 128], 1.2, 4.5);
      }
    },

    // ------------------------------------------------------------------ Slam (v2 api.px)
    slam: {
      cast({ follow, windup = 0.05 }) {
        live(Math.max(0.16, windup + 0.05), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          star4(g.top, at.x, at.y - 6, 46 * (1 - t * 0.5), 0xa860f0, 1 - t * 0.6);
          star4(g.add, at.x, at.y - 6, 20, 0xf0dcff, 1 - t * 0.6);
          if (h.age < 0.02) dust(at.x, at.footY ?? (at.y + 22), 4, [156, 124, 88], 50);
        });
      },
      release({ follow }) {
        // A run of small hops: a dust puff left on the ground at every landing.
        live(1.2, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          h.acc = (h.acc ?? 0.12) + dt;
          if (h.acc >= 0.12) { h.acc = 0; dust(at.x, at.footY ?? (at.y + 22), 3, [168, 140, 104], 40); }
        });
      },
      hit({ x, y, groundY }) {
        const fy = groundY + 4;
        live(0.95, (h, t, dt, g) => {
          const a = h.age;
          // A flat grey-beige dust cloud about four bodies wide, a white star in the middle.
          // A wide flat slab of grey-beige dust under the target, a white star in the middle.
          if (a < 0.65) {
            const sk = Math.min(1, a / 0.15), sf = a < 0.4 ? 1 : 1 - (a - 0.4) / 0.25;
            for (let i = -5; i <= 5; i++) px.puff(g.top, x + i * 22 * (0.6 + 0.4 * sk), fy - 4 + Math.abs(i) * 1.5, 26 - Math.abs(i) * 1.5, 0xc4b498, 0.9 * sf);
          }
          if (a < 0.35) px.burst(g.add, x, y, 52, 10, 0xffffff, 0xffffff, 0.98 * (1 - a / 0.35), h.seed);
          // A thick grey shockwave ring rolls out to about three bodies and fades.
          if (a > 0.1 && a < 0.42) {
            const k = (a - 0.1) / 0.32;
            px.ring(g.top, x, fy, 50 + 110 * k, 0x5c5854, 0xb8b2aa, 0.95 * (1 - k * 0.7), 12 - 5 * k);
          }
        });
        for (let i = 0; i < 16; i++) {
          const ang = -Math.PI * 0.5 + (rand() - 0.5) * 2.6;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 30, y: fy - 6, vx: Math.cos(ang) * (100 + rand() * 140), vy: Math.sin(ang) * 60, vz: 180 + rand() * 120, gravity: 440,
            size: 7, size1: 4, rot: ang, vrot: 10, stops: [[0, [96, 92, 88], 0.98], [1, [60, 58, 56], 0]], add: false, life: 0.8 });
        }
        live(4.2, (h, t, dt, g) => px.crater(g.top, x, fy, 48, 0x1a1816, 0x5c5650, 0.92 * (t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15), 2.7));
        addDecal({ x, y: fy, kind: 'crack', radius: 70, pal: 'earth', life: 4.2 });
      }
    },

    // ------------------------------------------------------------------ Horn Attack (v2 api.px)
    hornAttack: {
      cast({ follow, angle = 0, windup = 0.25 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (t > 0.5 && !h.kick) { h.kick = true; dust(at.x - dir * 20, at.footY ?? (at.y + 22), 5, [156, 124, 88], 70); }
        });
      },
      release({ follow }) {
        const stars = [];
        // Orange four-point sparks left on the ground about every body length behind the charge.
        live(0.9, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            const fy = (at.footY ?? (at.y + 22)) - 4, ls = stars[stars.length - 1];
            if (!ls || Math.hypot(at.x - ls.x, fy - ls.y) >= 64) { stars.push({ x: at.x, y: fy, born: h.age }); dust(at.x, fy + 4, 1, [156, 124, 88], 30); }
          } else if (h.endAt === undefined) h.endAt = h.age;
          for (const st of stars) {
            const a = h.age - st.born;
            if (a < 0.3) star4(g.add, st.x, st.y, 12 * (1 - a / 0.3 * 0.5), 0xffa040, 1 - a / 0.3);
          }
        });
      },
      hit({ x, y, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(0.15, (h, t, dt, g) => px.burst(g.top, x - dir * 10, y, 26, 8, 0xe8f0ff, 0xffffff, 0.98 * (1 - t), h.seed));
        // The horn flicks up: a white crescent swept from below to above in front of the target.
        live(0.32, (h, t, dt, g) => {
          if (h.age < 0.14) return;
          const k = (h.age - 0.14) / 0.18;
          px.slash(g.add, x - dir * 18, y - 10, 46, -Math.PI * 0.5 + dir * 0.6, 1.5, 10, 0xe8f2ff, 0xffffff, 0.95 * (1 - k));
        });
      }
    },

    // ------------------------------------------------------------------ Giga Impact (v2 api.px)
    gigaImpact: {
      cast({ follow, windup = 0.7 }) {
        // Concentric white rings closing in on the body, over and over, through the whole charge.
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          // Three white rings of light beads standing round the body at different tilts, turning.
          for (let k = 0; k < 3; k++) {
            const tilt = -0.7 + k * 0.7, r = 46 + 8 * k, ct = Math.cos(tilt), st = Math.sin(tilt);
            for (let i = 0; i < 22; i++) {
              const a = (i / 22) * TAU + h.age * (3 + k);
              const ex = Math.cos(a) * r * 0.42, ey = Math.sin(a) * r;
              px.disc(g.add, at.x + ex * ct - ey * st, at.y - 4 + ex * st + ey * ct, 3, 0xffffff, 0.9 * Math.min(1, t * 3));
            }
          }
          if (h.age % 0.2 < dt) pebbles(at.x, at.footY ?? (at.y + 22), 2, 30, [120, 96, 72], 0.5, 3);
        });
      },
      release({ follow }) {
        const pts = [];
        // The blaze: white-yellow beads near the body, orange-brown embers further back, fading from the tail forward.
        live(1.2, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            if (!pts.length) h.start = { x: at.x, y: (at.footY ?? (at.y + 22)) + 2 };
            pts.push({ x: at.x, y: at.y + 8, born: h.age });
            for (let k = 0; k < 3; k++) px.ring(g.top, at.x, at.y + 6, 30 + k * 14, 0xf0e0ff, 0xffffff, 0.85, 3);
          } else if (h.endAt === undefined) h.endAt = h.age;
          if (h.start && h.age < 0.6) px.ring(g.top, h.start.x, h.start.y, 70 + 30 * (h.age / 0.6), 0xe8e8f0, 0xffffff, 0.85 * (1 - h.age / 0.6), 3);
          const n = pts.length;
          for (let i = 0; i < n; i++) {
            const p = pts[i], back = (n - 1 - i) / Math.max(1, n - 1), gone = h.endAt === undefined ? 0 : (h.age - h.endAt) / 0.7;
            if (back < gone) continue;
            const hot = back < 0.3, wob = Math.sin(i * 1.7 + h.age * 20) * 8;
            px.disc(g.top, p.x, p.y + wob * 0.5, hot ? 16 : 13, hot ? 0xffd860 : 0xd8783a, 0.95);
            px.disc(g.top, p.x, p.y - 6 + wob, hot ? 9 : 7, hot ? 0xfff6c0 : 0xffa040, 0.95);
            if (i % 3 === 0) star4(g.add, p.x + wob, p.y - 14, hot ? 7 : 5, 0xfff6c0, 0.95);
          }
        });
      },
      hit({ x, y, groundY }) {
        live(0.9, (h, t, dt, g) => {
          if (h.age < 0.4) { px.burst(g.top, x, y, 120, 14, 0xfff0f8, 0xffffff, 0.95, h.seed); px.disc(g.top, x, y, 40, 0xffffff, 0.98); }
          if (h.age > 0.25) { const k = Math.min(1, (h.age - 0.25) / 0.5); px.ring(g.top, x, groundY + 4, 50 + 130 * k, 0xe8e8f4, 0xffffff, 0.9 * (1 - k), 6); }
        });
        // A grey shattered crater with rubble that stays.
        const rubble = Array.from({ length: 9 }, (_, i) => ({ ox: Math.cos(i * 0.7) * (34 + (i % 3) * 10), oy: Math.sin(i * 0.7) * 12, r: 4 + (i % 3) * 2 }));
        live(5.5, (h, t, dt, g) => {
          const fade = t < 0.9 ? 1 : 1 - (t - 0.9) / 0.1;
          px.crater(g.top, x, groundY + 4, 52, 0x2a2826, 0x7a7670, 0.92 * fade, 4.1);
          for (const r of rubble) px.disc(g.top, x + r.ox, groundY + 4 + r.oy, r.r, 0x6a6660, 0.9 * fade);
        });
        addDecal({ x, y: groundY + 4, kind: 'crack', radius: 70, pal: 'earth', life: 5.5 });
      }
    },

    // ------------------------------------------------------------------ Extreme Speed (v2 api.px)
    extremeSpeed: {
      cut(g, x, y, ang, len, thick, alpha) {
        const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c;
        const beam = (layer, half, color, a) => {
          layer.poly([
            x - c * len, y - s * len,
            x - c * len * 0.78 + nx * half, y - s * len * 0.78 + ny * half,
            x + c * len * 0.78 + nx * half, y + s * len * 0.78 + ny * half,
            x + c * len, y + s * len,
            x + c * len * 0.78 - nx * half, y + s * len * 0.78 - ny * half,
            x - c * len * 0.78 - nx * half, y - s * len * 0.78 - ny * half
          ]).fill({ color, alpha: a });
        };
        beam(g.top, thick + 2.4, 0x8a5c08, alpha * 0.85);
        beam(g.top, thick, 0xf4c430, alpha);
        beam(g.top, thick * 0.45, 0xfff8cc, alpha);
        beam(g.add, thick * 0.65, 0xfff4a8, alpha * 0.55);
      },
      cast({ follow }) {
        const at = follow?.(); if (!at) return;
        const fy = (at.footY ?? (at.y + 22)) + 2;
        live(0.32, (h, t, dt, g) => {
          const f = 1 - t;
          px.puff(g.under, at.x - 16 - t * 14, fy, 15 * (0.8 + 0.3 * t), 0x9c8264, 0.75 * f);
          px.puff(g.under, at.x - 30 - t * 18, fy - 4, 11, 0xb89c7c, 0.62 * f);
          if (t < 0.5) {
            for (let k = 0; k < 3; k++) {
              const ly = at.y - 14 + k * 11;
              g.top.poly([at.x - 12, ly - 1.5, at.x - 62, ly, at.x - 12, ly + 1.5]).fill({ color: 0xffffff, alpha: 0.92 * (1 - t * 2) });
            }
          }
        });
      },
      hit({ x, y, groundY, hitIndex = 0, final = false }) {
        const angs = [-0.08, -0.84, -0.66, 0.52, -0.22];
        const idx = (hitIndex ?? 0) % 5;
        const ang = angs[idx];
        const holdDur = final ? 0.36 : (idx >= 3 ? 0.40 : 0.28);
        // Five razor-crisp golden slash beams crossing into a glowing X-star freeze over silky feathered white-gold bloom.
        live(holdDur, (h, t, dt, g) => {
          const fade = h.age < holdDur * 0.65 ? 1 : Math.max(0, 1 - (h.age - holdDur * 0.65) / (holdDur * 0.35));
          const thick = 6.2 * (0.45 + 0.55 * fade);
          this.cut(g, x, y - 4, ang, 195, thick, 0.98 * fade);
          if (h.age < 0.14) {
            const bf = 1 - h.age / 0.14;
            for (let i = 7; i >= 0; i--) {
              const frac = i / 7;
              g.add.circle(x, y - 4, 58 * (0.18 + frac * 0.82)).fill({ color: 0xfffce0, alpha: (0.04 + 0.14 * Math.pow(1 - frac, 1.5)) * bf });
            }
          }
        });
        if (final) {
          // Luminous feathered center bloom during X-star freeze, then crisp dust puff where caster reappears cleanly lower-right.
          live(0.46, (h, t, dt, g) => {
            const f = h.age < 0.24 ? 1 : Math.max(0, 1 - (h.age - 0.24) / 0.14);
            if (f > 0) {
              for (let i = 10; i >= 0; i--) {
                const frac = i / 10;
                g.add.circle(x, y - 4, 72 * (0.15 + frac * 0.85)).fill({ color: 0xffffff, alpha: (0.03 + 0.13 * Math.pow(1 - frac, 1.5)) * f });
              }
            }
            if (h.age > 0.20) {
              const df = Math.max(0, 1 - (h.age - 0.20) / 0.26);
              px.puff(g.under, x + 64, groundY + 28, 16, 0x9c8264, 0.78 * df);
              px.puff(g.under, x + 82, groundY + 32, 12, 0xb89c7c, 0.64 * df);
            }
          });
        }
      }
    },

    // ------------------------------------------------------------------ Fake Out (v2 api.px)
    fakeOut: {
      hand(g, x, y, side, open, alpha) {
        // Expressive dark-green-outlined translucent bright-green 5-finger open palm facing target.
        const fx = x + side * 6 * open;
        const fingers = [
          { a: -Math.PI * 0.5 - side * 0.52, len: 22, w: 4.2 },
          { a: -Math.PI * 0.5 - side * 0.18, len: 28, w: 4.5 },
          { a: -Math.PI * 0.5 + side * 0.16, len: 29, w: 4.5 },
          { a: -Math.PI * 0.5 + side * 0.48, len: 23, w: 4.2 },
          { a: side > 0 ? Math.PI * 0.88 : 0.12, len: 18, w: 4.4 }
        ];
        // Outer dark-emerald outline pass.
        g.top.ellipse(fx, y + 4, 15.5, 16.5).fill({ color: 0x1b6826, alpha: 0.92 * alpha });
        for (const f of fingers) {
          const c = Math.cos(f.a), sn = Math.sin(f.a), nx = -sn * (f.w + 1.8), ny = c * (f.w + 1.8);
          const bx = fx + c * 6, by = y + sn * 6, tx = fx + c * (f.len + 2), ty = y + sn * (f.len + 2);
          g.top.poly([bx + nx, by + ny, tx + nx * 0.7, ty + ny * 0.7, tx + c * 3, ty + sn * 3, tx - nx * 0.7, ty - ny * 0.7, bx - nx, by - ny]).fill({ color: 0x1b6826, alpha: 0.92 * alpha });
        }
        // Bright translucent lime-green palm & fingers fill.
        g.top.ellipse(fx, y + 4, 13.0, 14.0).fill({ color: 0x62de6e, alpha: 0.88 * alpha });
        for (const f of fingers) {
          const c = Math.cos(f.a), sn = Math.sin(f.a), nx = -sn * f.w, ny = c * f.w;
          const bx = fx + c * 5, by = y + sn * 5, tx = fx + c * f.len, ty = y + sn * f.len;
          g.top.poly([bx + nx, by + ny, tx + nx * 0.65, ty + ny * 0.65, tx + c * 2, ty + sn * 2, tx - nx * 0.65, ty - ny * 0.65, bx - nx, by - ny]).fill({ color: 0x6ce678, alpha: 0.90 * alpha });
          g.add.poly([bx + nx * 0.4, by + ny * 0.4, tx, ty, bx - nx * 0.4, by - ny * 0.4]).fill({ color: 0xd4ffd8, alpha: 0.48 * alpha });
        }
        g.add.ellipse(fx, y + 2, 7, 8).fill({ color: 0xd8ffdc, alpha: 0.45 * alpha });
      },
      release({ follow, foe, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const trail = [];
        // Warm brown dust band on g.under during sprint; two sculpted green palms appear hovering symmetrically on either side of live foe!
        live(0.95, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            const fy = (at.footY ?? (at.y + 22)) + 2;
            if (!h.last || Math.hypot(at.x - h.last.x, at.y - h.last.y) >= 12) {
              trail.push({ x: at.x, y: fy, born: h.age });
            }
            if (h.last && Math.abs(at.x - h.last.x) < 1.0) h.still = (h.still ?? 0) + dt; else h.still = 0;
            h.last = { x: at.x, y: at.y };
            if (h.still > 0.02) {
              const ft = foe?.();
              const tx = ft ? ft.x : (at.x + dir * 104), ty = ft ? (ft.y - 6) : (at.y - 4);
              const hk = Math.min(1, h.still / 0.07);
              const bob = Math.sin(h.age * 24) * 3.5;
              this.hand(g, tx - 50, ty + bob, -1, 1, hk);
              this.hand(g, tx + 50, ty - bob, 1, 1, hk);
            }
          } else if (h.endAt === undefined) h.endAt = h.age;
          for (const p of trail) {
            const a = h.age - p.born;
            if (a < 0.48) px.puff(g.under, p.x, p.y, 11 * (0.8 + 0.3 * (a / 0.48)), 0x9c8060, 0.72 * (1 - a / 0.48));
          }
        });
      },
      hit({ x, y }) {
        // Both green palms slam shut onto target -> feathered white-green clap flash -> crisp pale-yellow spiky impact star on left side.
        live(0.46, (h, t, dt, g) => {
          const a = h.age;
          if (a < 0.14) {
            const k = a / 0.14, f = 1 - k * 0.7;
            this.hand(g, x - 48 * (1 - k) - 10, y - 6, -1, 1 - k, f);
            this.hand(g, x + 48 * (1 - k) + 10, y - 6, 1, 1 - k, f);
            for (let i = 9; i >= 0; i--) {
              const frac = i / 9;
              g.add.circle(x, y - 4, 88 * (0.16 + frac * 0.84)).fill({ color: i > 6 ? 0xd4ffd8 : 0xffffff, alpha: (0.04 + 0.15 * Math.pow(1 - frac, 1.5)) * (1 - k * 0.5) });
            }
          }
          if (a > 0.05) {
            const sk = Math.min(1, (a - 0.05) / 0.38), sf = 1 - sk;
            px.burst(g.top, x - 26, y - 4, 34 * (0.75 + 0.35 * Math.min(1, sk * 2)), 9, 0xffe478, 0xffffff, 0.96 * sf, h.seed + 2);
            px.burst(g.add, x - 26, y - 4, 24, 7, 0xfff8c8, 0xffffff, 0.75 * sf, h.seed + 5);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Fury Attack (v2 api.px)
    furyAttack: {
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle);
        live(0.5, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          for (let k = 1; k <= 3; k++) px.puff(g.top, at.x - c * k * 18, at.y + 4, 16 - k * 2, 0x9c8cf0, 0.7 - k * 0.15);
        });
      },
      horn(g, x, y, s, alpha) {
        g.top.poly([x - 9 * s, y + 4, x - 26 * s, y - 40 * s, x + 7 * s, y + 4]).fill({ color: 0x5a3818, alpha });
        g.top.poly([x - 6 * s, y + 2, x - 23 * s, y - 35 * s, x + 4 * s, y + 2]).fill({ color: 0xe8c460, alpha });
        g.top.poly([x - 6 * s, y + 2, x - 23 * s, y - 35 * s, x - 10 * s, y + 2]).fill({ color: 0xfff0a8, alpha: alpha * 0.8 });
      },
      hit({ x, y, groundY, hitIndex = 0, final = false, caster = null }) {
        const i = hitIndex ?? 0;
        // A yellow horn shown over the head through the jabs; two bigger horns on the last one.
        live(final ? 0.3 : 0.14, (h, t, dt, g) => {
          const c = caster?.(); if (!c) return;
          if (final) { this.horn(g, c.x - 6, c.y - 40, 1.4, 1 - t * 0.6); this.horn(g, c.x + 10, c.y - 40, 1.4, 1 - t * 0.6); }
          else { this.horn(g, c.x - 4, c.y - 40, 1.2, 1); this.horn(g, c.x + 10, c.y - 40, 1.2, 1); }
          px.burst(g.top, x - 6, y, 34, 8, 0xb8dcff, 0xffffff, 0.98 * (1 - t), h.seed);
          px.disc(g.top, x, y, 18 * (1 - t), 0xffffff, 0.9 * (1 - t));
        });
        // A soft white glow under the target growing brighter with each jab.
        // A soft white glow on the ground under the target, a little brighter and wider with every jab.
        live(0.2, (h, t, dt, g) => {
          for (let k = -2; k <= 2; k++) px.puff(g.top, x + k * (12 + i * 3), groundY + 2, 12 + i * 2 - Math.abs(k) * 2, 0xf4f8ff, (0.45 + i * 0.1) * (1 - t));
        });
        if (final) {
          live(0.4, (h, t, dt, g) => star4(g.add, x, groundY + 2, 16, 0xbfe0ff, 1 - t));
          dust(x, groundY, 4, [156, 124, 88], 50);
          live(1.2, (h, t, dt, g) => { if (h.age > 0.5) px.puff(g.top, x + 60, groundY + 4, 20, 0x8a68c8, 0.7 * (1 - (h.age - 0.5) / 0.7)); });
        }
      }
    },

    // ------------------------------------------------------------------ Crush Claw (v2 api.px)
    crushClaw: {
      claw(g, x, y, ang, size, alpha) {
        // Sculpted dark-outlined 3-talon rose-white curved claw (palm + 3 curved saber blades).
        const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c;
        // Dark ink palm backing + rose-white palm.
        g.top.ellipse(x, y, 22 * size, 16 * size).fill({ color: 0x3a1422, alpha });
        g.top.ellipse(x, y, 18 * size, 13 * size).fill({ color: 0xe6628e, alpha });
        g.top.ellipse(x + c * 3 * size, y + s * 3 * size, 13 * size, 9 * size).fill({ color: 0xfff0f6, alpha });
        for (let k = -1; k <= 1; k++) {
          const baseOff = k * 14 * size;
          const bx = x + nx * baseOff + c * 6 * size, by = y + ny * baseOff + s * 6 * size;
          const len = (k === 0 ? 78 : 68) * size;
          const spread = k * 0.24, curve = k * 0.14;
          const ma = ang + spread * 0.65, ta = ang + spread + curve;
          const mx = bx + Math.cos(ma) * len * 0.56, my = by + Math.sin(ma) * len * 0.56;
          const tx = bx + Math.cos(ta) * len, ty = by + Math.sin(ta) * len;
          const pnx = -Math.sin(ma), pny = Math.cos(ma);
          const w0 = 11 * size, w1 = 6.5 * size;
          // Dark outline talon polygon.
          g.top.poly([
            bx + pnx * (w0 + 2.6), by + pny * (w0 + 2.6),
            mx + pnx * (w1 + 2.2), my + pny * (w1 + 2.2),
            tx + Math.cos(ta) * 3, ty + Math.sin(ta) * 3,
            mx - pnx * (w1 + 2.2), my - pny * (w1 + 2.2),
            bx - pnx * (w0 + 2.6), by - pny * (w0 + 2.6)
          ]).fill({ color: 0x3a1422, alpha });
          // Rose-pink outer talon edge.
          g.top.poly([
            bx + pnx * w0, by + pny * w0,
            mx + pnx * w1, my + pny * w1,
            tx, ty,
            mx - pnx * w1, my - pny * w1,
            bx - pnx * w0, by - pny * w0
          ]).fill({ color: 0xe85a88, alpha });
          // Brilliant white blade core.
          g.top.poly([
            bx + pnx * (w0 * 0.58), by + pny * (w0 * 0.58),
            mx + pnx * (w1 * 0.55), my + pny * (w1 * 0.55),
            tx - Math.cos(ta) * 6 * size, ty - Math.sin(ta) * 6 * size,
            mx - pnx * (w1 * 0.55), my - pny * (w1 * 0.55),
            bx - pnx * (w0 * 0.58), by - pny * (w0 * 0.58)
          ]).fill({ color: 0xffffff, alpha });
        }
      },
      cast({ follow, angle = 0, windup = 0.28 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.16, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          const sc = 0.66 + 0.52 * Math.min(1, t * 1.45);
          const tilt = -Math.PI * 0.5 - dir * (0.28 - 0.14 * t);
          this.claw(g, at.x - dir * 4, at.y - 38, tilt, sc, 0.98);
          if (t > 0.62) {
            const gf = Math.sin(((t - 0.62) / 0.38) * Math.PI);
            star4(g.add, at.x - dir * 16, at.y - 108, 16 * gf, 0xffffff, 0.98 * gf);
          }
          if (t < 0.45) px.puff(g.under, at.x - dir * 12, fy, 14 * (1 - t), 0xe8e4dc, 0.72 * (1 - t));
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Keep the raised giant claw visibly surging forward overhead during dash so there is zero gap before slam!
        live(0.32, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const tilt = -Math.PI * 0.5 + dir * (0.15 + 0.85 * Math.min(1, h.age / 0.20));
          this.claw(g, at.x + dir * 24, at.y - 30 + Math.min(1, h.age / 0.20) * 14, tilt, 1.18, 0.98);
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const gy = groundY + 4;
        // Brief silky white impact flash + claw pinning foe over crimson spiky fan -> rend burst + 3 tall gleaming tapered slash blades + g.under double ring.
        live(0.68, (h, t, dt, g) => {
          const a = h.age;
          if (a < 0.065) {
            const wf = 1 - a / 0.065;
            for (let i = 13; i >= 0; i--) {
              const frac = i / 13;
              g.add.circle(x, y, 220 * (0.14 + frac * 0.86)).fill({ color: 0xffffff, alpha: (0.018 + 0.085 * Math.pow(1 - frac, 1.6)) * wf });
            }
          }
          if (a < 0.28) {
            // Pinning phase: crimson radial spiky fan under giant flat-slammed claw.
            px.burst(g.top, x, y + 6, 68, 12, 0xc81c34, 0xff8a9c, 0.94, h.seed);
            this.claw(g, x - dir * 56, y - 4, dir > 0 ? 0.10 : Math.PI - 0.10, 1.24, 0.98);
            g.under.ellipse(x, gy, 54, 24).stroke({ color: 0x3a1422, width: 3.5, alpha: 0.65 });
          } else {
            const k = Math.min(1, (a - 0.28) / 0.40), f = 1 - k;
            // Rose-magenta burst + wide silver-white double shockwave ring on g.under.
            if (k < 0.55) px.burst(g.top, x, y - 4, 58 * (0.8 + 0.4 * k), 10, 0xe83868, 0xffd8e8, 0.95 * (1 - k / 0.55), h.seed + 3);
            const rr = 44 + 108 * Math.min(1, k * 1.15);
            g.under.ellipse(x, gy, rr, rr * 0.47).stroke({ color: 0x767278, width: 8 * f + 1.5, alpha: 0.65 * f });
            g.under.ellipse(x, gy, rr, rr * 0.47).stroke({ color: 0xf4f2f0, width: 4.5 * f + 1, alpha: 0.92 * f });
            g.under.ellipse(x, gy, rr * 0.72, rr * 0.34).stroke({ color: 0xe4dce0, width: 2.2, alpha: 0.65 * f });
            // Three tall slanted tapered crimson-white gleaming claw-slash ribbons (leaf-like blades, not flat rects).
            for (let b = -1; b <= 1; b++) {
              const bx = x + b * 22, by = y - 6 + b * 4;
              const slant = dir * 16, hLen = 54 + (b === 0 ? 10 : 0);
              const w = 8.5 * (0.65 + 0.35 * f);
              // Dark crimson outline blade.
              g.top.poly([bx - slant, by - hLen, bx + w, by - 4, bx + slant, by + hLen, bx - w, by + 4]).fill({ color: 0x48101c, alpha: 0.95 * f });
              // Vivid red body.
              g.top.poly([bx - slant * 0.9, by - hLen * 0.92, bx + w * 0.72, by - 3, bx + slant * 0.9, by + hLen * 0.92, bx - w * 0.72, by + 3]).fill({ color: 0xe62846, alpha: 0.96 * f });
              // White gleam spine.
              g.top.poly([bx - slant * 0.78, by - hLen * 0.78, bx + w * 0.30, by - 2, bx + slant * 0.78, by + hLen * 0.78, bx - w * 0.30, by + 2]).fill({ color: 0xffffff, alpha: 0.98 * f });
            }
          }
        });
        // Three parallel tapered rose-slate claw gouges carved into turf on g.under (1.9s, zero bleed).
        live(1.90, (h, t, dt, g) => {
          const f = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          for (let k = -1; k <= 1; k++) {
            const cy = gy - 2 + k * 9.5, len = 56 - Math.abs(k) * 5;
            g.under.poly([x - len, cy, x - len * 0.65, cy - 2.6, x + len * 0.65, cy - 2.6, x + len, cy, x + len * 0.65, cy + 2.6, x - len * 0.65, cy + 2.6]).fill({ color: 0x3b242c, alpha: 0.82 * f });
            g.under.poly([x - len * 0.8, cy, x + len * 0.8, cy]).stroke({ color: 0xc49aa8, width: 1.4, alpha: 0.65 * f });
          }
        });
        pebbles(x, gy, 12, 130, [144, 140, 138], 1.1, 4);
      }
    },

    // ------------------------------------------------------------------ Slash (v2 api.px)
    slash: {
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        const at0 = follow?.();
        if (at0) dust(at0.x, at0.footY ?? (at0.y + 22), 3, [156, 124, 88], 50);
        // A band of parallel sand-coloured streaks behind the dash, short white lines ahead of it.
        live(0.6, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) { h.last = at; h.start ??= at; } else if (h.endAt === undefined && h.last) h.endAt = h.age;
          if (!h.start || !h.last) return;
          const fade = h.endAt === undefined ? 1 : 1 - (h.age - h.endAt) / 0.3;
          if (fade <= 0) return;
          const L = h.last, len = Math.min(210, Math.hypot(L.x - h.start.x, L.y - h.start.y) + 60);
          const x0 = L.x - c * len;
          g.top.rect(Math.round(Math.min(x0, L.x)), Math.round(L.y - 26), Math.round(Math.abs(L.x - x0)), 48).fill({ color: 0xd8bc80, alpha: 0.6 * fade });
          for (let k = 0; k < 4; k++) g.top.rect(Math.round(Math.min(x0, L.x)), Math.round(L.y - 20 + k * 12), Math.round(Math.abs(L.x - x0)), 4).fill({ color: 0xf0dca8, alpha: 0.75 * fade });
          if (h.endAt === undefined) for (let k = 0; k < 3; k++) g.add.rect(Math.round(L.x + c * 30), Math.round(L.y - 12 + k * 10), 22, 2).fill({ color: 0xffffff, alpha: 0.95 });
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        // Pressed in: orange-white sparks keep flickering at the contact point.
        live(1.5, (h, t, dt, g) => {
          if (h.age < 0.12 || Math.floor(h.age / 0.07) % 2) return;
          px.burst(g.top, x - 16 + Math.sin(h.age * 13) * 6, y + Math.cos(h.age * 11) * 8, 18, 7, 0xffa830, 0xfff6dc, 0.95 * (1 - t * 0.5), Math.floor(h.age / 0.07));
        });
        live(0.5, (h, t, dt, g) => {
          if (h.age < 0.2) px.burst(g.top, x, y, 36, 9, 0xffa830, 0xffffff, 0.98, h.seed);
          else {
            const k = (h.age - 0.2) / 0.3;
            // Three cream claw arcs like ")))".
            for (let i = 0; i < 3; i++) px.slash(g.top, x - 26 + i * 16, y + 4, 34, -0.1, 1.3, 6, 0xe8d4a0, 0xfff6dc, 0.95 * (1 - k));
          }
        });
      }
    },

    // ------------------------------------------------------------------ Skull Bash (v2 api.px)
    skullBash: {
      shell(g, x, y, r, spin, alpha) {
        // A cream and orange-brown spiral disc: the body pulled into its spinning shell.
        px.disc(g.top, x, y, r + 3, 0x5a3416, alpha);
        px.disc(g.top, x, y, r, 0xe8b878, alpha);
        for (let k = 0; k < 4; k++) {
          const a = spin + k * Math.PI * 0.5;
          g.top.poly([x, y, x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95, x + Math.cos(a + 0.55) * r * 0.6, y + Math.sin(a + 0.55) * r * 0.6]).fill({ color: 0xb8662c, alpha });
        }
        px.disc(g.top, x - r * 0.3, y - r * 0.35, r * 0.22, 0xfff0d0, alpha * 0.9);
      },
      cast({ follow, windup = 0.7 }) {
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (h.age < 0.06) star4(g.add, at.x, at.y, 36, 0xffffff, 1);
          this.shell(g, at.x, at.y + 2, 26 + 12 * t, h.age * 22, 1);
        });
      },
      release({ follow }) {
        const dots = [];
        const at0 = follow?.();
        if (at0) { dust(at0.x, at0.footY ?? (at0.y + 22), 3, [150, 110, 72], 50); addDecal({ x: at0.x, y: (at0.footY ?? (at0.y + 22)) + 2, kind: 'crack', radius: 36, pal: 'earth', life: 5.5 }); }
        // The spinning shell flies the arc; small orange-brown dots trail behind it.
        live(1.0, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) { h.gone ??= h.age; } else { this.shell(g, at.x, at.y + 2, 38, h.age * 26, 1); if (h.age % 0.06 < dt) dots.push({ x: at.x, y: at.y + 2, born: h.age }); }
          for (const d of dots) { const a = h.age - d.born; if (a < 0.3) px.disc(g.top, d.x, d.y, 4, 0xb8662c, 0.9 * (1 - a / 0.3)); }
        });
      },
      hit({ x, y, groundY }) {
        live(0.3, (h, t, dt, g) => {
          if (h.age < 0.2) px.burst(g.top, x, y, 34, 9, 0xffffff, 0xffffff, 0.98, h.seed);
          px.ring(g.top, x, groundY + 4, 20 + 30 * t, 0xe8dcc4, 0xfff6e8, 0.85 * (1 - t), 3);
        });
        dust(x, groundY, 5, [156, 124, 88], 60);
        dizzy(x, y, 0.7);
        addDecal({ x, y: groundY + 4, kind: 'crack', radius: 44, pal: 'earth', life: 5.5 });
      }
    },

    // ------------------------------------------------------------------ Strength (v2 api.px)
    strength: {
      release({ follow }) {
        const at = follow?.(); if (at) dust(at.x, at.footY ?? (at.y + 22), 4, [156, 124, 88], 50);
      },
      hit({ x, y, groundY, hitIndex = 0, final = false, caster = null }) {
        if (!final) {
          // Grabbed and hoisted: a small crack under the feet, then a dust ring at the feet pulsing through the spin.
          const c0 = caster?.();
          if (c0) addDecal({ x: c0.x, y: c0.y + 32, kind: 'crack', radius: 22, pal: 'earth', life: 2.0 });
          live(0.9, (h, t, dt, g) => {
            const c = caster?.(); if (!c || h.age < 0.3) return;
            px.ring(g.top, c.x, c.y + 32, 46 + Math.sin(h.age * 30) * 10, 0x8a7a68, 0xd8ccb8, 0.85, 3);
          });
          return;
        }
        // Slammed into the ground: a jagged crown of earth, white mist, an orange star, a beige dust ring, radial cracks.
        live(0.5, (h, t, dt, g) => {
          if (h.age < 0.2) {
            for (let k = 0; k < 9; k++) {
              const a = (k / 9) * TAU, bx = x + Math.cos(a) * 30, by = groundY + 4 + Math.sin(a) * 12;
              g.top.poly([bx - 6, by, bx + Math.cos(a) * 8, by - 34 - (k % 3) * 8, bx + 6, by]).fill({ color: 0x8a5e34, alpha: 1 - h.age / 0.2 });
            }
            px.puff(g.top, x, groundY - 14, 24, 0xf0ece4, 0.85 * (1 - h.age / 0.2));
          }
          if (h.age < 0.1) px.burst(g.top, x, groundY - 10, 36, 8, 0xffa830, 0xfff0b0, 0.98, h.seed);
          px.ring(g.top, x, groundY + 4, 70 + 80 * Math.min(1, h.age / 0.3), 0xc8ac84, 0xf0e4cc, 0.85 * (1 - t), 4);
        });
        for (let i = 0; i < 18; i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 2.8;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 30, y: groundY - 6, vx: Math.cos(a) * (110 + rand() * 150), vy: Math.sin(a) * 60, vz: 170 + rand() * 110, gravity: 420,
            size: 9, size1: 6, rot: a, vrot: 10, stops: [[0, [150, 146, 140], 0.98], [0.7, [120, 116, 110], 0.95], [1, [90, 86, 80], 0]], add: false, life: 0.9 });
        }
        live(4.0, (h, t, dt, g) => {
          const f = t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15;
          px.crater(g.top, x, groundY + 4, 48, 0x2a1c12, 0x8a6440, 0.92 * f, 5.1);
          px.ring(g.top, x, groundY + 4, 58, 0x6e4e30, 0xa8845c, 0.9 * f, 7);
        });
        pebbles(x, groundY + 4, 12, 110, [120, 94, 66], 4.0, 4);
        addDecal({ x, y: groundY + 4, kind: 'crack', radius: 56, pal: 'earth', life: 4.0 });
      }
    },

    // ------------------------------------------------------------------ Cut (v2 api.px)
    cut: {
      blade(g, x, y, ang, len, alpha) {
        const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c;
        const tipX = x + c * len, tipY = y + s * len, midX = x + c * len * 0.62, midY = y + s * len * 0.62;
        g.top.poly([x + nx * 5.5, y + ny * 5.5, midX + nx * 6.5, midY + ny * 6.5, tipX, tipY, midX - nx * 4.5, midY - ny * 4.5, x - nx * 4.5, y - ny * 4.5]).fill({ color: 0x24567c, alpha });
        g.top.poly([x + nx * 3.8, y + ny * 3.8, midX + nx * 4.8, midY + ny * 4.8, tipX - c * 2, tipY - s * 2, midX - nx * 3.0, midY - ny * 3.0, x - nx * 3.0, y - ny * 3.0]).fill({ color: 0x76ccf4, alpha });
        g.top.poly([x + nx * 1.8, y + ny * 1.8, midX + nx * 2.2, midY + ny * 2.2, tipX - c * 4, tipY - s * 4, midX - nx * 1.2, midY - ny * 1.2, x - nx * 1.2, y - ny * 1.2]).fill({ color: 0xffffff, alpha });
        g.add.poly([x + nx * 2.4, y + ny * 2.4, tipX, tipY, x - nx * 2.4, y - ny * 2.4]).fill({ color: 0xc8f0ff, alpha: alpha * 0.45 });
      },
      cast({ follow, angle = 0, windup = 0.2 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          // Short icy-blue blade tucked behind (0-0.15s), crisp 1-frame forward-down flip right at end (t > 0.78).
          const flip = t > 0.78;
          const bAng = flip ? (dir > 0 ? 0.55 : Math.PI - 0.55) : (dir > 0 ? Math.PI + 0.35 : -0.35);
          const bx = at.x + (flip ? dir * 16 : -dir * 16), by = at.y + (flip ? 2 : -10);
          this.blade(g, bx, by, bAng, 44, 0.98);
        });
      },
      release({ follow, angle = 0 }) {
        const s0 = Math.sin(angle), c0 = Math.cos(angle), nx = -s0, ny = c0, dir = c0 >= 0 ? 1 : -1;
        const marks = [];
        // Uninterrupted tapered icy-blue-white dash cone fading back-to-front + faint dashed ground scratch on g.under + blade hold vanishing before turn-back.
        live(1.80, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            if (!h.last || Math.hypot(at.x - h.last.x, at.y - h.last.y) > 2) {
              h.last = { x: at.x, y: at.y }; h.start ??= { x: at.x, y: at.y };
              const fy = (at.footY ?? (at.y + 22)) + 3, lm = marks[marks.length - 1];
              if (!lm || Math.abs(at.x - lm.x) >= 18) marks.push({ x: at.x, y: fy });
            } else if (h.start && Math.hypot(at.x - h.start.x, at.y - h.start.y) > 120) {
              h.endAt = h.age;
            }
            this.blade(g, at.x + dir * 16, at.y + 4, dir > 0 ? 0.58 : Math.PI - 0.58, 44, 0.98);
          } else if (h.endAt === undefined && h.start) h.endAt = h.age;
          // Hold gleaming sheathe blade through the 0.38s iai stance, then cleanly vanish before turn-back.
          if (h.endAt !== undefined && h.last && h.age - h.endAt < 0.42) {
            const bf = 1 - Math.max(0, (h.age - h.endAt - 0.32) / 0.10);
            this.blade(g, h.last.x + dir * 14, h.last.y + 4, dir > 0 ? 0.62 : Math.PI - 0.62, 44, 0.96 * bf);
          }
          if (h.start && h.last) {
            const k = h.endAt === undefined ? 0 : (h.age - h.endAt) / 0.34;
            if (k < 1) {
              const S = h.start, L = h.last, mx = S.x + (L.x - S.x) * Math.max(0, k), my = S.y + (L.y - S.y) * Math.max(0, k);
              const f = 1 - k * 0.85;
              g.top.poly([mx, my + 2, L.x + nx * 12, L.y + 2 + ny * 12, L.x - nx * 12, L.y + 2 - ny * 12]).fill({ color: 0x3b86b8, alpha: 0.48 * f });
              g.top.poly([mx, my + 2, L.x + nx * 8.5, L.y + 2 + ny * 8.5, L.x - nx * 8.5, L.y + 2 - ny * 8.5]).fill({ color: 0x92d4f4, alpha: 0.85 * f });
              g.add.poly([mx, my + 2, L.x + nx * 4, L.y + 2 + ny * 4, L.x - nx * 4, L.y + 2 - ny * 4]).fill({ color: 0xffffff, alpha: 0.96 * f });
            }
          }
          const fade = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          for (const m of marks) g.under.rect(Math.round(m.x) - 6, Math.round(m.y), 12, 2.4).fill({ color: 0x2c241c, alpha: 0.56 * fade });
        });
      },
      crescent(layer, cx, cy, sc, thick, col, alpha) {
        // Crisp ~1-body diagonal '\' crescent moon centered directly across target torso.
        const pts = [];
        const x0 = cx - 28 * sc, y0 = cy - 28 * sc;
        const x1 = cx + 28 * sc, y1 = cy + 26 * sc;
        const steps = 10;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps, b = Math.sin(u * Math.PI);
          const bx = x0 + (x1 - x0) * u - b * (9 * sc + thick * 0.62);
          const by = y0 + (y1 - y0) * u + b * (8 * sc + thick * 0.62);
          pts.push(bx, by);
        }
        for (let i = steps; i >= 0; i--) {
          const u = i / steps, b = Math.sin(u * Math.PI);
          const bx = x0 + (x1 - x0) * u - b * Math.max(1.5, 9 * sc - thick * 0.52);
          const by = y0 + (y1 - y0) * u + b * Math.max(1.5, 8 * sc - thick * 0.52);
          pts.push(bx, by);
        }
        layer.poly(pts).fill({ color: col, alpha });
      },
      hit({ x, y, groundY }) {
        const gy = groundY + 4;
        // Fires right after caster stops on far side (afterPass + 0.05s strikeDelay): instant full-body white target flash + bold ~1-body diagonal '\' white-cyan crescent across torso + 3 white drop marks + closing silver-white ground oval ring.
        live(0.56, (h, t, dt, g) => {
          const a = h.age, f = a < 0.38 ? 1 : Math.max(0, 1 - (a - 0.38) / 0.18);
          const grow = Math.min(1, a / 0.06);
          // Crisp 1-frame full-body white flash on target at slash onset.
          if (a < 0.08) {
            const wf = 1 - a / 0.08;
            for (let i = 6; i >= 0; i--) g.add.ellipse(x, y - 10, 26 + i * 4, 34 + i * 4).fill({ color: 0xffffff, alpha: (0.12 + (1 - i / 6) * 0.18) * wf });
          }
          // Bold ~1-body diagonal '\' crescent moon centered directly across target torso.
          const sc = 0.80 + 0.24 * grow;
          this.crescent(g.top, x, y - 12, sc, 15, 0x266a9e, 0.94 * f);
          this.crescent(g.top, x, y - 12, sc, 11, 0x7cd0f8, 0.97 * f);
          this.crescent(g.top, x, y - 12, sc, 7, 0xffffff, 0.99 * f);
          this.crescent(g.add, x, y - 12, sc, 5, 0xe4f8ff, 0.65 * f);
          // Closing crisp silver-white double ground oval ring under target.
          if (a > 0.22) {
            const rk = Math.min(1, (a - 0.22) / 0.32), rf = 1 - rk * 0.72;
            const r = 34 + 34 * rk;
            g.under.ellipse(x, gy, r, r * 0.48).stroke({ color: 0x5c6672, width: 6.0 * rf + 1.4, alpha: 0.78 * rf });
            g.under.ellipse(x, gy, r, r * 0.48).stroke({ color: 0xf4f8fc, width: 3.4 * rf + 1.0, alpha: 0.96 * rf });
          }
          // 3 crisp white teardrop hit marks above target's head.
          if (a < 0.32) {
            const df = 1 - a / 0.32;
            for (let k = -1; k <= 1; k++) {
              const dx = x + k * 14, dy = y - 50 - Math.abs(k) * 5 - a * 24;
              g.top.ellipse(dx, dy, 3.8, 5.4).fill({ color: 0x3c4a58, alpha: 0.90 * df });
              g.top.ellipse(dx, dy, 2.5, 4.0).fill({ color: 0xffffff, alpha: 0.99 * df });
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Dizzy Punch (v2 api.px)
    dizzyPunch: {
      fistRing(g, x, y, alpha) {
        // Crisp hollow white oval energy ring with soft rose-pink rim leading the punch.
        g.top.ellipse(x, y, 8, 15).stroke({ color: 0xf4a4cc, width: 4.2, alpha: alpha * 0.55 });
        g.top.ellipse(x, y, 8, 15).stroke({ color: 0xffffff, width: 2.6, alpha });
        g.add.ellipse(x, y, 8, 15).stroke({ color: 0xffe4f4, width: 2.2, alpha: alpha * 0.65 });
      },
      cast({ follow, angle = 0, windup = 0.1 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.1, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          for (let i = 0; i < 4; i++) g.add.circle(at.x - dir * 8, at.y - 4, 34 - i * 6).fill({ color: 0xffa6d4, alpha: 0.08 * t });
          this.fistRing(g, at.x + dir * 28, at.y - 4, 0.96);
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(0.45, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const fx = at.x + dir * 32, fy = at.y - 4;
          // Feathered rose-pink speed aura + sleek trailing streaks behind the sliding caster.
          for (let i = 0; i < 5; i++) g.add.circle(at.x - dir * (10 + i * 9), at.y - 2, 28 - i * 4).fill({ color: 0xff9cd0, alpha: 0.11 - i * 0.015 });
          for (let k = -1; k <= 1; k++) {
            const sy = at.y - 10 + k * 11;
            g.top.poly([at.x - dir * 10, sy - 1.5, at.x - dir * (48 + Math.abs(k) * 14), sy, at.x - dir * 10, sy + 1.5]).fill({ color: 0xffd0ea, alpha: 0.72 });
          }
          this.fistRing(g, fx, fy, 0.98);
        });
      },
      hit({ x, y, groundY }) {
        const gy = groundY + 4;
        // Timed cleanly around the 2-frame W/B HS (~0.18s): huge silky 14-layer feathered white bloom (0-0.38s) -> 12 crisp white radial rays (0.24-0.54s) + rose-white g.under ring + dizzy swirls.
        live(0.76, (h, t, dt, g) => {
          const a = h.age;
          if (a < 0.38) {
            const bf = a < 0.22 ? 1.0 : Math.max(0, 1 - (a - 0.22) / 0.16);
            const maxR = 136 * (0.82 + 0.24 * Math.min(1, a / 0.24));
            for (let i = 13; i >= 0; i--) {
              const frac = i / 13;
              const r = maxR * (0.14 + frac * 0.86);
              const al = (0.025 + 0.145 * Math.pow(1 - frac, 1.5)) * bf;
              g.add.circle(x, y - 4, r).fill({ color: 0xffffff, alpha: al });
            }
          }
          if (a > 0.22 && a < 0.56) {
            const rk = (a - 0.22) / 0.34, rf = 1 - rk;
            const len = 108 + 64 * rk;
            for (let i = 0; i < 12; i++) {
              const ang = (i / 12) * TAU + 0.14;
              const cs = Math.cos(ang), sn = Math.sin(ang), nx = -sn, ny = cs;
              const r0 = 20 + 28 * rk, r1 = len * (i % 2 ? 1.0 : 0.78), w = 4.2 * rf;
              g.top.poly([x + cs * r0 + nx * w, y - 4 + sn * r0 + ny * w, x + cs * r1, y - 4 + sn * r1, x + cs * r0 - nx * w, y - 4 + sn * r0 - ny * w]).fill({ color: 0xffffff, alpha: 0.96 * rf });
              g.add.poly([x + cs * r0 + nx * w * 1.6, y - 4 + sn * r0 + ny * w * 1.6, x + cs * r1, y - 4 + sn * r1, x + cs * r0 - nx * w * 1.6, y - 4 + sn * r0 - ny * w * 1.6]).fill({ color: 0xffd6ec, alpha: 0.48 * rf });
            }
          }
          if (a > 0.18 && a < 0.64) {
            const gk = (a - 0.18) / 0.46, gf = 1 - gk;
            const gr = 30 + 82 * gk;
            g.under.ellipse(x, gy, gr, gr * 0.48).stroke({ color: 0xf4a8d2, width: 7.0 * gf + 1.5, alpha: 0.74 * gf });
            g.under.ellipse(x, gy, gr, gr * 0.48).stroke({ color: 0xffffff, width: 3.2 * gf + 1, alpha: 0.96 * gf });
            if (a < 0.52) px.puff(g.under, x, gy, 20 * (0.7 + 0.4 * gk), 0xa88c70, 0.62 * gf);
          }
          // Curly white dizzy swirl arcs orbiting above target head.
          if (a > 0.24) {
            const df = Math.max(0, 1 - (a - 0.24) / 0.50);
            for (let k = 0; k < 3; k++) {
              const ang = a * 9.5 + k * (TAU / 3);
              const sx = x + Math.cos(ang) * 22, sy = y - 48 + Math.sin(ang) * 8;
              g.top.circle(sx, sy, 4.8).stroke({ color: 0x483848, width: 3.4, alpha: 0.78 * df });
              g.top.circle(sx, sy, 4.8).stroke({ color: 0xffffff, width: 2.2, alpha: 0.98 * df });
            }
          }
        });
        dizzy(x, y, 0.74);
      }
    },

    // ------------------------------------------------------------------ Facade (v2 api.px)
    facade: {
      cast({ follow, windup = 0.28 }) {
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 3;
          const pulse = 1 + 0.06 * Math.sin(t * TAU * 2);
          g.under.ellipse(at.x, fy, 42 * pulse, 20 * pulse).stroke({ color: 0xb8c8dc, width: 4.5, alpha: 0.55 });
          g.under.ellipse(at.x, fy, 42 * pulse, 20 * pulse).stroke({ color: 0xffffff, width: 2.6, alpha: 0.95 });
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle), nx = -s, ny = c, dir = c >= 0 ? 1 : -1;
        const puffs = [];
        // Two sleek white curved speed lines flanking the sprinting body; warm brown dust puffs dropped on g.under.
        live(0.95, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            const cx = at.x + dir * 24, fy = (at.footY ?? (at.y + 22)) + 2;
            const lp = puffs[puffs.length - 1];
            if (!lp || Math.hypot(at.x - lp.x, fy - lp.y) >= 46) puffs.push({ x: at.x, y: fy, born: h.age });
            for (const side of [-1, 1]) {
              const ox = nx * side * 26, oy = ny * side * 20;
              const pts = [];
              for (let i = 0; i <= 8; i++) {
                const u = i / 8, bow = Math.sin(u * Math.PI) * 10 * side;
                pts.push(cx - c * (u * 118) + ox + nx * bow, at.y - 4 - s * (u * 118) + oy + ny * bow);
              }
              g.top.poly(pts).stroke({ color: 0xd0e0f4, width: 4.5, alpha: 0.52 });
              g.top.poly(pts).stroke({ color: 0xffffff, width: 2.5, alpha: 0.94 });
            }
          } else if (h.endAt === undefined) h.endAt = h.age;
          for (const p of puffs) {
            const a = h.age - p.born;
            if (a < 0.55) px.puff(g.under, p.x, p.y, 14 * (0.8 + 0.35 * (a / 0.55)), 0x9c8062, 0.80 * (1 - a / 0.55));
          }
        });
      },
      hit({ x, y, groundY }) {
        const gy = groundY + 4;
        // Silky 12-layer feathered circular white impact flash + crisp white g.under shockwave ring.
        live(0.46, (h, t, dt, g) => {
          const a = h.age;
          if (a < 0.34) {
            const bf = 1 - a / 0.34;
            const maxR = 112 * (0.78 + 0.30 * Math.min(1, a / 0.14));
            for (let i = 11; i >= 0; i--) {
              const frac = i / 11;
              g.add.circle(x, y - 4, maxR * (0.14 + frac * 0.86)).fill({ color: 0xffffff, alpha: (0.025 + 0.14 * Math.pow(1 - frac, 1.5)) * bf });
            }
          }
          if (a > 0.12 && a < 0.44) {
            const rk = (a - 0.12) / 0.32, rf = 1 - rk;
            const r = 34 + 68 * rk;
            g.under.ellipse(x, gy, r, r * 0.46).stroke({ color: 0xc0cfe2, width: 5.5 * rf + 1.2, alpha: 0.65 * rf });
            g.under.ellipse(x, gy, r, r * 0.46).stroke({ color: 0xffffff, width: 2.8 * rf + 0.8, alpha: 0.94 * rf });
          }
        });
      }
    },

    // ------------------------------------------------------------------ Feint (v2 api.px)
    feint: {
      release({ follow }) {
        live(0.65, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            if (!h.last || Math.hypot(at.x - h.last.x, at.y - h.last.y) > 2) {
              h.last = { x: at.x, y: at.y, footY: at.footY };
              h.acc = (h.acc ?? 0) + dt;
              if (h.acc > 0.05) { h.acc = 0; dust(at.x, (at.footY ?? (at.y + 22)) + 2, 1, [156, 128, 92], 32); }
            } else {
              h.endAt = h.age;
            }
          } else if (h.endAt === undefined && h.last) h.endAt = h.age;
          // Crisp vertical brown dust column kicking up when planting on the far side before pouncing back!
          if (h.endAt !== undefined && h.last && h.age - h.endAt < 0.36) {
            const k = (h.age - h.endAt) / 0.36, f = 1 - k;
            const L = h.last, fy = (L.footY ?? (L.y + 22)) + 2;
            for (let p = 0; p < 4; p++) {
              px.puff(g.under, L.x + (p % 2 ? 4 : -4), fy - 6 - p * 14 - k * 10, 14 - p * 2, 0x9c805e, 0.82 * f);
            }
          }
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Lavender-white pounce puff -> warm golden-white spiky starburst -> 3 sleek tapered brown-gold claw scratches + crisp white arc ring.
        live(0.46, (h, t, dt, g) => {
          const a = h.age;
          if (a < 0.14) {
            px.puff(g.top, x - dir * 24, y - 4, 18 * (1 + a * 2), 0xe6daf8, 0.86 * (1 - a / 0.14));
          }
          if (a < 0.22) {
            const sf = 1 - a / 0.22;
            px.burst(g.top, x, y - 6, 42 * (0.8 + 0.35 * (1 - sf)), 10, 0xffe272, 0xffffff, 0.98 * sf, h.seed);
            px.burst(g.add, x, y - 6, 28, 8, 0xfff8cc, 0xffffff, 0.78 * sf, h.seed + 2);
          }
          if (a > 0.16 && a < 0.44) {
            const sk = (a - 0.16) / 0.28, f = 1 - sk;
            // Three sleek tapered diagonal brown-gold claw scratch marks.
            for (let k = -1; k <= 1; k++) {
              const ox = x + k * 10, oy = y - 6 + k * 3;
              g.top.poly([ox - 16, oy - 20, ox - 3, oy - 4, ox + 15, oy + 18, ox + 3, oy + 4]).fill({ color: 0x4e321a, alpha: 0.92 * f });
              g.top.poly([ox - 14, oy - 18, ox - 2, oy - 3, ox + 13, oy + 16, ox + 2, oy + 3]).fill({ color: 0xb68854, alpha: 0.94 * f });
            }
            // Crisp white framing arc ring around target.
            g.under.ellipse(x, groundY + 4, 34 + 26 * sk, (34 + 26 * sk) * 0.48).stroke({ color: 0xffffff, width: 2.8 * f + 0.8, alpha: 0.90 * f });
          }
        });
      }
    },

    // ------------------------------------------------------------------ Rapid Spin (v2 api.px)
    rapidSpin: {
      shell(g, x, y, spin, alpha) {
        px.disc(g.top, x, y + 22, 26, 0xe8f4ff, 0.6 * alpha);
        px.disc(g.top, x, y, 24, 0x1c4a7a, alpha);
        px.disc(g.top, x, y, 21, 0x4a90d0, alpha);
        for (let k = 0; k < 3; k++) { const a = spin + k * 2.09; px.disc(g.top, x + Math.cos(a) * 11, y + Math.sin(a) * 7, 6, 0x2a6aa8, alpha); }
        // White bracket arcs round the shell, swapping sides as it turns.
        const side = Math.floor(spin * 2) % 2 ? 1 : -1;
        px.slash(g.top, x + side * 30, y, 30, side > 0 ? 0 : Math.PI, 0.9, 4, 0xe8f4ff, 0xffffff, 0.92 * alpha);
      },
      cast({ follow, windup = 0.25 }) {
        live(Math.max(0.12, windup), (h, t, dt, g) => { const at = follow?.(); if (at) this.shell(g, at.x, at.y + 6, h.age * 30, 1); });
      },
      release({ follow }) {
        const track = [];
        live(0.5, (h, t, dt, g) => { const at = follow?.(); if (at) this.shell(g, at.x, at.y + 6, h.age * 30, 1); else h.age = h.life; });
        // Brown dust puffs and a dark dotted track along the whole slide; the track lingers ~3 s.
        live(3.2, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            const fy = (at.footY ?? (at.y + 22)) + 2, lt = track[track.length - 1];
            if (!lt || Math.hypot(at.x - lt.x, fy - lt.y) >= 14) track.push({ x: at.x, y: fy, born: h.age });
          } else if (h.endAt === undefined) h.endAt = h.age;
          const fade = t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15;
          for (let i = 0; i < track.length; i++) {
            const p = track[i], a = h.age - p.born;
            if (i % 2 === 0) g.top.rect(Math.round(p.x) - 3, Math.round(p.y), 6, 2).fill({ color: 0x3a3632, alpha: 0.8 * fade });
            if (i % 3 === 0 && a < 0.5) px.puff(g.top, p.x, p.y - 6, 13, 0x9c7c58, 0.8 * (1 - a / 0.5));
          }
        });
      },
      hit({ x, y, angle = 0, hitIndex = 0, final = false }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(0.18, (h, t, dt, g) => { px.disc(g.top, x, y, 46, 0xffffff, 0.95 * (1 - t)); px.burst(g.top, x, y, 56, 9, 0xe8f4ff, 0xffffff, 0.95 * (1 - t), h.seed); });
        dust(x, y + 28, 3, [156, 124, 88], 50);
        if (final) {
          // Rolls back out to where it started along a long dust trail.
          live(0.8, (h, t, dt, g) => { const k = Math.min(1, h.age / 0.6); if (h.age % 0.05 < dt) dust(x - dir * (60 + 200 * k), y + 30, 1, [156, 124, 88], 20); });
          return;
        }
        // Bounced off: a tall loop up over and round, back down onto the target; the shell is drawn riding it, a dust and dash trace stays.
        const cx = x - dir * 70, cy = y - 50, R = 80;
        const pts = [];
        live(2.2, (h, t, dt, g) => {
          const k = Math.min(1, h.age / 0.95);
          while (pts.length < Math.floor(k * 30)) {
            const a = Math.PI * 0.15 * dir + (pts.length / 30) * TAU * dir;
            pts.push({ x: cx + Math.cos(a) * R * dir, y: cy + Math.sin(a) * R * 0.9 + 22, born: h.age });
          }
          const fade = t < 0.8 ? 1 : 1 - (t - 0.8) / 0.2;
          for (let i = 0; i < pts.length; i++) {
            const p = pts[i], a = h.age - p.born;
            if (i % 2 === 0) g.top.rect(Math.round(p.x) - 3, Math.round(p.y), 6, 2).fill({ color: 0x3a3632, alpha: 0.8 * fade });
            if (a < 0.6) px.puff(g.top, p.x, p.y - 6, 11, 0x9c7c58, 0.75 * (1 - a / 0.6));
          }

        });
      }
    },

    // ------------------------------------------------------------------ Retaliate (v2 api.px)
    retaliate: {
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        const at0 = follow?.(); if (at0) dust(at0.x, at0.footY ?? (at0.y + 22), 3, [168, 140, 104], 40);
        live(0.3, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          for (let k = 0; k < 5; k++) { const off = (k - 2) * 9; g.add.poly([at.x - c * 20 - s * off, at.y + c * off * 0.6, at.x - c * 90 - s * off, at.y - s * 70 + c * off * 0.6, at.x - c * 88 - s * (off + 2), at.y - s * 70 + c * (off + 2) * 0.6]).fill({ color: 0xffffff, alpha: 0.85 }); }
        });
      },
      hit({ x, y, hitIndex = 0, final = false }) {
        if (!final) {
          // Two or three sets of parallel white-violet claw marks, alternating direction as the body twists.
          live(0.26, (h, t, dt, g) => {
            const set = Math.floor(h.age / 0.09), d = set % 2 ? -1 : 1, f = 1 - (h.age % 0.09) / 0.09 * 0.4;
            for (let k = -1; k <= 1; k++) g.top.poly([x - 22 * d + k * 9, y - 24, x - 18 * d + k * 9, y - 26, x + 22 * d + k * 9, y + 20, x + 18 * d + k * 9, y + 22]).fill({ color: 0xf0e8ff, alpha: 0.95 * f });
          });
          return;
        }
        live(0.3, (h, t, dt, g) => {
          px.disc(g.top, x, y, 36 * (0.8 + 0.4 * t), 0xece0ff, 0.9 * (1 - t));
          px.burst(g.top, x, y, 52, 10, 0xd8c8ff, 0xffffff, 0.95 * (1 - t), h.seed);
        });
      }
    },

    // ------------------------------------------------------------------ Rock Climb (v2 api.px)
    rockClimb: {
      pillar(g, x, fy, hgt, alpha) {
        // Three or four upright grey-brown stones side by side, a flat top, dark seams.
        const cols = [[-24, 0.9], [-8, 1], [8, 0.96], [24, 0.86]];
        for (const [ox, hf] of cols) {
          const hh = hgt * hf;
          g.top.rect(Math.round(x + ox - 9), Math.round(fy - hh), 18, Math.round(hh)).fill({ color: 0x3a3028, alpha });
          g.top.rect(Math.round(x + ox - 7), Math.round(fy - hh + 2), 14, Math.round(hh - 2)).fill({ color: 0x8a7a66, alpha });
          g.top.rect(Math.round(x + ox - 7), Math.round(fy - hh + 2), 5, Math.round(hh - 2)).fill({ color: 0xb4a48c, alpha });
        }
      },
      cast({ follow, angle = 0, windup = 0.6 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1, x = at0.x, fy = (at0.footY ?? (at0.y + 22)) + 4;
        for (let k = 0; k < 5; k++) addDecal({ x: x - dir * (30 + k * 12), y: fy + (k - 2) * 6, kind: 'crack', radius: 16, pal: 'earth', life: 3.5 });
        // The pillar grows under the feet through the windup, stands, then crumbles into rubble.
        live(2.6, (h, t, dt, g) => {
          const grow = Math.min(1, h.age / Math.max(0.2, windup)), hgt = 22 + 62 * grow;
          const crumble = h.age < 1.4 ? 0 : Math.min(1, (h.age - 1.4) / 0.6);
          if (crumble < 1) this.pillar(g, x, fy, hgt * (1 - crumble * 0.8), 1);
          if (crumble > 0) for (let k = -2; k <= 2; k++) px.disc(g.top, x + k * 12, fy - 2, 6, 0x6a5e50, 0.9 * (1 - Math.max(0, (h.age - 2.2) / 0.4)));
          if (h.age < windup && h.age % 0.12 < dt) {
            spawnP({ shape: 'shard', x: x - dir * 30, y: fy - 4, vx: -dir * (60 + rand() * 60), vy: -20, vz: 80 + rand() * 60, gravity: 420, size: 4, size1: 3, rot: 0, vrot: 8,
              stops: [[0, [96, 168, 72], 0.95], [1, [60, 110, 50], 0]], add: false, life: 0.5 });
          }
        });
      },
      hit({ x, y, groundY }) {
        live(0.3, (h, t, dt, g) => px.burst(g.top, x, y, 34, 8, 0xd8c8a8, 0xffffff, 0.95 * (1 - t), h.seed));
        dust(x, groundY, 5, [150, 130, 104], 60);
        pebbles(x, groundY + 4, 5, 50, [110, 100, 88], 2.0, 4);
      }
    },

    // ------------------------------------------------------------------ Raging Bull (v2 api.px)
    ragingBull: {
      aura(g, x, y, age, grow = 1) {
        for (let k = 0; k < 20; k++) {
          const a = (k / 20) * TAU + age * 3, rx = x + Math.cos(a) * 22, ry = y + 4 + Math.sin(a) * 30;
          flameSpike(g.top, rx, ry + 8, (12 + Math.sin(age * 30 + k) * 4) * grow, 6, 0xff8a2a, 0.9, Math.cos(a) * 4);
          flameSpike(g.top, rx, ry + 6, 7 * grow, 3, 0xd8281a, 0.92, Math.cos(a) * 3);
        }
      },
      cast({ follow, angle = 0, windup = 0.7 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // A flickering orange-red flame outline round the body; three paw strikes kick up grey dust; a red flash to finish.
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = at.footY ?? (at.y + 22);
          this.aura(g, at.x, at.y, h.age, 0.5 + 0.7 * t);
          const step = Math.floor(t * 3.2);
          if (step !== h.step && step < 3) { h.step = step; dust(at.x + dir * 18, fy, 3, [200, 196, 188], 50); }
          if (t > 0.82) px.disc(g.add, at.x + dir * 10, fy - 4, 14, 0xff3a2a, 0.7);
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle);
        const prints = [];
        const at0 = follow?.();
        if (at0) addDecal({ x: at0.x, y: (at0.footY ?? (at0.y + 22)) + 2, kind: 'scorch', radius: 30, pal: 'fire', life: 5.0 });
        // A pink translucent band behind the charge, orange-red cloven prints every ~1.3 bodies that stay.
        live(5.0, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            const fy = (at.footY ?? (at.y + 22)) + 2, lp = prints[prints.length - 1];
            if (!lp || Math.hypot(at.x - lp.x, fy - lp.y) >= 40) prints.push({ x: at.x, y: fy + (prints.length % 2 ? 5 : -4) });
            this.aura(g, at.x, at.y, h.age, 1.1);
            if (h.age % 0.03 < dt) spawnP({ shape: 'px', x: at.x - c * 20, y: at.y + 10 + (rand() - 0.5) * 30, vx: -c * 40, vy: -20, size: 7, size1: 3, pal: 'fire', add: false, life: 0.5, drag: 0.9 });
          } else if (h.endAt === undefined) h.endAt = h.age;
          const fade = t < 0.9 ? 1 : 1 - (t - 0.9) / 0.1;
          for (const p of prints) {
            px.disc(g.top, p.x, p.y + 1, 9, 0x3a1a10, 0.6 * fade);
            g.top.poly([p.x - 6, p.y - 4, p.x - 2, p.y - 4, p.x - 3, p.y + 4, p.x - 7, p.y + 4]).fill({ color: 0xd8401a, alpha: 0.9 * fade });
            g.top.poly([p.x + 2, p.y - 4, p.x + 6, p.y - 4, p.x + 7, p.y + 4, p.x + 3, p.y + 4]).fill({ color: 0xd8401a, alpha: 0.9 * fade });
          }
        });
      },
      hit({ x, y, groundY, caster = null }) {
        live(0.4, (h, t, dt, g) => {
          px.burst(g.top, x, y, 44, 9, 0xff6a5a, 0xffffff, 0.98 * (1 - t), h.seed);
          px.disc(g.top, x, y, 20 * (1 - t), 0xffffff, 0.95 * (1 - t));
          px.ring(g.top, x, groundY + 4, 30 + 60 * t, 0x9a58d0, 0xe0c8ff, 0.9 * (1 - t), 5);
        });
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 2.6;
          spawnP({ shape: 'shard', x, y: groundY - 8, vx: Math.cos(a) * (90 + rand() * 120), vy: Math.sin(a) * 50, vz: 130 + rand() * 90, gravity: 440, size: 5, size1: 3, rot: a, vrot: 10,
            stops: i % 2 ? [[0, [180, 120, 240], 0.98], [1, [110, 70, 160], 0]] : [[0, [120, 210, 110], 0.98], [1, [70, 140, 70], 0]], add: false, life: 0.7 });
        }
        // The flame outline stays on the body after the toss.
        live(1.8, (h, t, dt, g) => { const c = caster?.(); if (c) this.aura(g, c.x, c.y, h.age, 1 - t * 0.5); });
      }
    },

    // ------------------------------------------------------------------ Boomburst (v2 api.px)
    boomburst: {
      jagRing(layer, x, y, rx, ry, band, rim, mid, core, alpha, seed) {
        const n = 26, pts = [];
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * TAU;
          const jag = 1 + Math.sin(seed + i * 2.15) * 0.085 + Math.cos(seed * 1.4 - i * 3.7) * 0.045;
          pts.push(x + Math.cos(ang) * rx * jag, y + Math.sin(ang) * ry * jag);
        }
        layer.poly(pts).stroke({ color: rim, width: band + 5, alpha: alpha * 0.85 });
        layer.poly(pts).stroke({ color: mid, width: band, alpha });
        layer.poly(pts).stroke({ color: core, width: Math.max(2.4, band * 0.28), alpha: Math.min(1, alpha * 1.08) });
      },
      cast({ follow, angle = 0, windup = 0.24 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          // Inhale speed-ticks around roaring head + building violet resonance.
          for (let k = 0; k < 4; k++) {
            const ang = (dir > 0 ? -0.75 : Math.PI + 0.75) + (k - 1.5) * 0.36;
            const r0 = 44 - 22 * t, r1 = r0 + 14;
            g.top.poly([at.x + Math.cos(ang) * r0, at.y - 16 + Math.sin(ang) * r0, at.x + Math.cos(ang) * r1, at.y - 16 + Math.sin(ang) * r1]).stroke({ color: 0xffffff, width: 2.5, alpha: 0.92 * (0.4 + 0.6 * t) });
          }
          g.under.ellipse(at.x, (at.footY ?? (at.y + 22)) + 3, 46 * (1 - 0.35 * t), 24 * (1 - 0.35 * t)).stroke({ color: 0xd8c8ff, width: 2.2, alpha: 0.65 * t });
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const cx = at0.x, cy = at0.y - 4, fy = (at0.footY ?? (at0.y + 22)) + 4;
        const smokePuffs = Array.from({ length: 12 }, (_, i) => {
          const ang = (i / 12) * TAU + (i % 2 ? 0.12 : -0.08);
          return { ang, dist: 68 + ((i * 13) % 24), rad: 15 + (i % 3) * 4 };
        });
        // Tight jagged white-violet cocoon (0-0.14s) -> 3 thick polygonal violet rings synced to 580 px/s carrier -> 12 earthy brown-gray smoke puffs.
        live(0.92, (h, t, dt, g) => {
          const a = h.age;
          if (a < 0.15) {
            const pulse = 1 + 0.18 * Math.sin((a / 0.15) * TAU * 2);
            this.jagRing(g.top, cx, cy, 44 * pulse, 38 * pulse, 10, 0x52348c, 0xc8a8ff, 0xffffff, 0.95, a * 34);
          }
          if (a >= 0.06 && a < 0.54) {
            const dtR = a - 0.06;
            const fade = a < 0.44 ? 1 : Math.max(0, 1 - (a - 0.44) / 0.10);
            // Outer ring expands at 580 px/s so wavefront crosses target right on BOLT hit + BLACK HS!
            const rOuter = Math.min(275, 58 + dtR * 580);
            const rMid = rOuter * 0.64;
            const rInner = rOuter * 0.37;
            g.under.ellipse(cx, fy, rOuter * 0.88, rOuter * 0.48).fill({ color: 0x5c524a, alpha: 0.24 * fade });
            this.jagRing(g.under, cx, fy - 4, rOuter, rOuter * 0.62, 16, 0x442a7c, 0xa88ef0, 0xffffff, 0.90 * fade, 1.3);
            this.jagRing(g.under, cx, fy - 4, rMid, rMid * 0.64, 14, 0x543892, 0xb8a0f4, 0xffffff, 0.92 * fade, 2.9);
            this.jagRing(g.top, cx, cy, rInner, rInner * 0.68, 11, 0x6244a4, 0xcab6f8, 0xffffff, 0.86 * fade, 4.4);
          }
          // When rings vanish (0.50-0.92s), erupt the iconic 12-puff earthy brown-gray smoke ring around caster.
          if (a >= 0.48) {
            const sk = (a - 0.48) / 0.44, sf = Math.max(0, 1 - sk);
            for (const p of smokePuffs) {
              const d = p.dist * (0.76 + 0.44 * sk);
              const sx = cx + Math.cos(p.ang) * d, sy = fy + Math.sin(p.ang) * d * 0.56 - sk * 12;
              px.puff(g.under, sx, sy, p.rad * (0.9 + 0.3 * sk), 0x5c5044, 0.84 * sf);
              px.puff(g.top, sx, sy - 4, p.rad * 0.62, 0x86786a, 0.62 * sf);
            }
          }
        });
        // Persistent jagged dark ground fissure under caster on g.under (1.9s, zero bleed).
        const rays = Array.from({ length: 8 }, (_, i) => ({ ang: (i / 8) * TAU + 0.2, len: 42 + ((i * 17) % 24) }));
        live(1.90, (h, t, dt, g) => {
          const f = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          g.under.ellipse(cx, fy, 36, 17).fill({ color: 0x26221e, alpha: 0.48 * f });
          for (const r of rays) {
            const ex = cx + Math.cos(r.ang) * r.len, ey = fy + Math.sin(r.ang) * r.len * 0.48;
            g.under.poly([cx + Math.cos(r.ang) * 10, fy + Math.sin(r.ang) * 5, ex, ey]).stroke({ color: 0x1a1714, width: 2.4, alpha: 0.82 * f });
          }
        });
        pebbles(cx, fy, 14, 150, [92, 86, 78], 1.2, 4);
      },
      projectile({ follow, life = 0.6 }) {
        live(life, (h) => { if (!follow?.()) h.age = h.life; });
      },
      hit({ x, y, groundY }) {
        live(0.30, (h, t, dt, g) => {
          const f = 1 - t;
          px.burst(g.top, x, y - 4, 48 * (0.75 + 0.45 * t), 10, 0x6c3ec4, 0xf2e4ff, 0.98 * f, h.seed);
          px.burst(g.add, x, y - 4, 34 * (0.8 + 0.4 * t), 8, 0xc8a4ff, 0xffffff, 0.78 * f, h.seed + 2);
          g.under.ellipse(x, groundY + 4, 24 + 42 * t, (24 + 42 * t) * 0.46).stroke({ color: 0x9c7ae8, width: 3.2 * f + 0.8, alpha: 0.8 * f });
        });
      }
    },

    // ------------------------------------------------------------------ Hyper Voice (v2 api.px)
    hyperVoice: {
      projectile({ follow, angle = 0, life = 0.5 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        // Four see-through pale green ")" waves leave the mouth ~0.13 s apart and grow as they go;
        // the lead carries the hit, the rest roll on through and past the target.
        live(life + 0.6, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) { h.start ??= at; h.last = at; } else if (h.endAt === undefined && h.last) h.endAt = h.age;
          if (!h.start || !h.last) return;
          const speed = h.endAt === undefined ? Math.hypot(h.last.x - h.start.x, h.last.y - h.start.y) / Math.max(0.01, h.age) : (h.speed ?? 900);
          h.speed = speed;
          for (let k = 0; k < 4; k++) {
            const d = (h.age - k * 0.13) * speed;
            if (d <= 0) continue;
            const grow = Math.min(1, d / 220), fade = d > 520 ? Math.max(0, 1 - (d - 520) / 140) : 1;
            if (fade <= 0) continue;
            const x = h.start.x + c * d, y = h.start.y + s * d;
            px.slash(g.top, x, y, 16 + 84 * grow, angle, 1.25, 6 + 18 * grow, 0xb8e8a0, 0xffffff, 0.7 * fade);
          }
        });
      },
      hit({ x, y }) {
        live(0.12, (h, t, dt, g) => { px.burst(g.top, x, y, 34, 8, 0xf0ffd0, 0xffffff, 0.95 * (1 - t), h.seed); px.disc(g.top, x, y, 18 * (1 - t), 0xffffff, 0.95); });
      }
    },

    // ------------------------------------------------------------------ Swift (v2 api.px)
    swift: {
      star5(g, x, y, r, rot, alpha) {
        const pts = [];
        for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + (i / 10) * TAU, rr = i % 2 ? r * 0.45 : r; pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        g.top.poly(pts.map((v, i) => v + (i % 2 ? 2 : 2))).fill({ color: 0x8a4a10, alpha });
        g.top.poly(pts).fill({ color: 0xffb020, alpha });
        g.top.poly(pts.map((v, i) => (i % 2 ? y : x) + (v - (i % 2 ? y : x)) * 0.55)).fill({ color: 0xfff6b0, alpha });
      },
      cast({ follow, windup = 0.1 }) {
        live(Math.max(0.12, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + h.age * 4; px.disc(g.top, at.x + Math.cos(a) * 34, at.y + Math.sin(a) * 30, 3, 0xffffff, 0.95); }
          star4(g.add, at.x + 24, at.y - 26, 5, 0xffffff, 1); star4(g.add, at.x - 20, at.y - 10, 4, 0xffffff, 1);
        });
      },
      projectile({ follow, angle = 0, life = 0.4 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          // Each star drags a tight chain of smaller stars behind it, so the five shots read as one unbroken stream.
          for (let k = 6; k >= 0; k--) {
            const back = k * 13, wob = Math.sin(h.age * 22 - k * 0.7) * 6;
            this.star5(g, at.x - c * back - s * wob, at.y - s * back + c * wob, 15 - k * 1.2, h.age * 14 + k, 1 - k * 0.08);
          }
        });
      },
      hit({ x, y, groundY }) {
        live(0.3, (h, t, dt, g) => {
          px.burst(g.top, x, y, 24, 6, 0xfff0a0, 0xffffff, 0.95 * (1 - t), h.seed);
          for (const [ox, r] of [[-18, 14], [0, 18], [18, 14]]) px.puff(g.top, x + ox, groundY - 6, r, 0xf8f8f8, 0.85 * (1 - t));
        });
      }
    },

    // ------------------------------------------------------------------ Tri Attack (v2 api.px)
    triAttack: {
      tri(g, x, y, r, rot, alpha) {
        const cols = [[0x7cd8ff, 0xe8faff], [0xffd030, 0xfffbe0], [0xff6a2a, 0xfff0d0]];
        const v = [0, 1, 2].map((i) => [x + Math.cos(rot + i * TAU / 3) * r, y + Math.sin(rot + i * TAU / 3) * r * 0.8]);
        for (let i = 0; i < 3; i++) {
          const [ax, ay] = v[i], [bx, by] = v[(i + 1) % 3], dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, nx = -dy / d * 5, ny = dx / d * 5;
          g.top.poly([ax + nx * 1.8, ay + ny * 1.8, bx + nx * 1.8, by + ny * 1.8, bx - nx * 1.8, by - ny * 1.8, ax - nx * 1.8, ay - ny * 1.8]).fill({ color: cols[i][0], alpha: 0.9 * alpha });
          g.top.poly([ax + nx * 0.5, ay + ny * 0.5, bx + nx * 0.5, by + ny * 0.5, bx - nx * 0.5, by - ny * 0.5, ax - nx * 0.5, ay - ny * 0.5]).fill({ color: cols[i][1], alpha: 0.9 * alpha });
        }
        for (let i = 0; i < 3; i++) { px.disc(g.top, v[i][0], v[i][1], 13, cols[i][0], alpha); px.disc(g.top, v[i][0], v[i][1], 7, cols[i][1], alpha); }
      },
      cast({ follow, angle = 0, windup = 0.45 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (t < 0.55) {
            flameSpike(g.top, at.x, at.y - 36, 12, 5, 0xff6a2a, 0.95, 0);
            for (let i = 0; i < 3; i++) { const a = h.age * 8 + i * TAU / 3; px.disc(g.top, at.x + Math.cos(a) * 30, at.y + Math.sin(a) * 22, 8, [0x7cd8ff, 0xffd030, 0xff6a2a][i], 0.95); }
          } else {
            const k = (t - 0.55) / 0.45;
            if (k < 0.4) px.burst(g.add, at.x + dir * 30, at.y, 22, 6, 0xffffff, 0xffffff, 0.9, h.seed);
            this.tri(g, at.x + dir * 30, at.y, 12 + 26 * k, h.age * 6, 1);
          }
        });
      },
      projectile({ follow, life = 0.5 }) {
        const dots = [];
        live(life + 0.5, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) { if (h.age % 0.04 < dt) dots.push({ x: at.x, y: at.y + 34, born: h.age }); this.tri(g, at.x, at.y, 62, h.age * 12, 1); }
          else if (h.endAt === undefined) h.endAt = h.age;
          for (const d of dots) { const a = h.age - d.born; if (a < 0.5) px.disc(g.top, d.x, d.y, 3, 0xf08a2a, 0.9 * (1 - a / 0.5)); }
        });
      },
      hit({ x, y, groundY }) {
        // Lightning, then fire, then ice in one burst; a scorch with hopping yellow sparks stays.
        live(0.62, (h, t, dt, g) => {
          const a = h.age;
          if (a < 0.2) {
            px.disc(g.top, x, y, 14, 0xffffff, 0.98);
            px.burst(g.top, x, y, 30, 8, 0xff8a2a, 0xffffff, 0.95, h.seed);
            for (let k = -1; k <= 1; k++) g.top.poly([x + k * 14, y, x + k * 14 + 8, y + 30, x + k * 14 - 2, y + 34, x + k * 18 + 4, y + 70, x + k * 14 - 6, y + 32, x + k * 14 + 2, y + 28]).fill({ color: 0xffe040, alpha: 0.95 });
          } else {
            const f = 1 - (a - 0.2) / 0.42;
            // A big three-element flower: icy blue petals under orange spikes, a white core, a ring on the ground.
            for (let k = 0; k < 8; k++) {
              const ang = k * TAU / 8 + 0.2, px0 = x + Math.cos(ang) * 46, py0 = y + Math.sin(ang) * 40;
              g.top.poly([x, y, px0 + Math.cos(ang + 1.6) * 12, py0 + Math.sin(ang + 1.6) * 12, x + Math.cos(ang) * 92, y + Math.sin(ang) * 80, px0 - Math.cos(ang + 1.6) * 12, py0 - Math.sin(ang + 1.6) * 12]).fill({ color: 0x8ee0ff, alpha: 0.9 * f });
            }
            px.burst(g.top, x, y, 80, 12, 0xff5a1a, 0xffe8b0, 0.95 * f, h.seed + 1);
            px.disc(g.top, x, y, 14, 0xffffff, 0.95 * f);
            px.ring(g.top, x, groundY + 4, 40 + 50 * (1 - f), 0xff9a3a, 0xfff0d0, 0.9 * f, 6);
            for (let k = 0; k < 6; k++) { const ang = k * 1.05 + 0.3; px.disc(g.top, x + Math.cos(ang) * 70 * (1.4 - f * 0.4), y + Math.sin(ang) * 40, 5, 0xc8f4ff, 0.95 * f); }
          }
        });
        live(2.4, (h, t, dt, g) => {
          const f = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
          px.crater(g.top, x + 20, groundY + 6, 40, 0x1c140e, 0x4a3a2a, 0.9 * f, 2.1);
          for (let k = 0; k < 4; k++) if (Math.floor(h.age * 12 + k * 3) % 3 === 0) star4(g.add, x + Math.sin(k * 2.1 + h.age) * 20, groundY - 4 - (k % 2) * 6, 4, 0xffe040, f);
        });
      }
    },

    // ------------------------------------------------------------------ Sonic Boom (v2 api.px)
    sonicBoom: {
      cast({ follow, angle = 0, windup = 0.35 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        // A cream fan of air streaming out behind, flickering twice.
        live(Math.max(0.16, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fl = 0.6 + 0.4 * Math.abs(Math.sin(t * Math.PI * 2));
          const bx = at.x - c * 20, by = at.y;
          g.top.poly([bx, by - 8, bx - c * 76, by - 22 - s * 76, bx - c * 76, by + 22 - s * 76, bx, by + 8]).fill({ color: 0xf8e0b8, alpha: 0.85 * fl });
          g.top.poly([bx, by - 3, bx - c * 60, by - 8 - s * 60, bx - c * 60, by + 8 - s * 60, bx, by + 3]).fill({ color: 0xffffff, alpha: 0.9 * fl });
        });
      },
      projectile({ follow, angle = 0, life = 0.4 }) {
        const c = Math.cos(angle), s2 = Math.sin(angle);
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          if (h.age < 0.06) star4(g.add, at.x - c * 10, at.y, 30, 0xffffff, 1);
          for (let k = 3; k >= 1; k--) px.slash(g.top, at.x - c * k * 22, at.y - s2 * k * 22, 40 + k * 2, angle, 1.2, 12, 0xbfe4ff, 0xffffff, 0.3 - k * 0.06);
          px.slash(g.top, at.x, at.y, 44 + 10 * t, angle, 1.2, 14, 0x9ed8ff, 0xffffff, 0.98);
        });
      },
      hit({ x, y, groundY }) {
        // A big white bloom over the target with a tall white blade standing through it, then a sand-yellow swirl ring at its feet.
        live(0.7, (h, t, dt, g) => {
          if (h.age < 0.18) { px.disc(g.top, x, y, 40, 0xffffff, 0.92 * (1 - h.age / 0.18 * 0.4)); px.puff(g.top, x, y - 10, 30, 0xf4f8ff, 0.8); }
          if (h.age < 0.32) {
            const f = 1 - h.age / 0.32 * 0.6;
            g.top.poly([x - 4, y - 84, x + 14, y - 30, x + 10, y + 30, x - 2, y + 40, x + 2, y - 20]).fill({ color: 0x6cb8f0, alpha: 0.95 * f });
            g.top.poly([x - 2, y - 76, x + 9, y - 28, x + 6, y + 24, x + 1, y - 18]).fill({ color: 0xffffff, alpha: 0.98 * f });
          }
          if (h.age > 0.2) { const k = Math.min(1, (h.age - 0.2) / 0.15); px.ring(g.top, x, groundY + 4, 50 + 22 * k, 0xc8a860, 0xf8ecc0, 0.9 * (1 - (h.age - 0.2) / 0.5), 6 + 6 * k); }
        });
        live(2.5, (h, t, dt, g) => px.crater(g.top, x, groundY + 4, 26, 0x4a3420, 0x8a6a48, 0.7 * (1 - t), 3.3));
      }
    },

    // ------------------------------------------------------------------ Razor Wind (v2 api.px)
    razorWind: {
      cast({ follow, windup = 0.45 }) {
        // Three stacked white wind rings spinning round the body like a little tornado coil.
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          for (let k = 0; k < 3; k++) {
            const yy = at.y + 22 - k * 22, wob = Math.sin(h.age * 18 + k * 2) * 6;
            px.ring(g.top, at.x + wob, yy, 50, 0x9cb0c4, 0xffffff, 0.92, 5);
          }
          px.ring(g.top, at.x, (at.footY ?? (at.y + 22)) + 4, 40, 0xe8eef4, 0xffffff, 0.8, 3);
        });
      },
      projectile({ follow, angle = 0, life = 0.5 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        const trail = [];
        live(life + 0.8, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            if (h.age % 0.05 < dt) trail.push({ x: at.x, y: at.y + 30, born: h.age });
            for (const ph of [0, Math.PI]) {
              const w = Math.sin(h.age * 22 + ph) * 18, ox = -s * w, oy = c * w * 0.8;
              px.slash(g.top, at.x + ox, at.y + oy, 70, angle, 1.25, 18, 0x4a5a78, 0xffffff, 0.98);
              px.slash(g.top, at.x + ox - c * 6, at.y + oy - s * 6, 62, angle, 1.15, 9, 0xbfe0ff, 0xffffff, 0.98);
            }
          } else if (h.endAt === undefined) h.endAt = h.age;
          for (const p of trail) { const a = h.age - p.born; if (a < 0.8) px.disc(g.top, p.x, p.y, 3, 0xf08a2a, 0.9 * (1 - a / 0.8)); }
        });
      },
      hit({ x, y, groundY }) {
        live(0.3, (h, t, dt, g) => {
          px.burst(g.top, x, y, 40, 9, 0xbfe0ff, 0xffffff, 0.95 * (1 - t), h.seed);
          for (let k = 0; k < 3; k++) px.ring(g.top, x + Math.sin(h.age * 20 + k) * 6, y + 20 - k * 22, 40 - k * 4, 0x9cb0c4, 0xffffff, 0.9 * (1 - t), 4);
        });
      }
    },

    // ------------------------------------------------------------------ Egg Bomb (v2 api.px)
    eggBomb: {
      egg(g, x, y, rot, alpha = 1) {
        const c = Math.cos(rot), s = Math.sin(rot), pts = [], outPts = [];
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * TAU, ex = Math.cos(a) * 11, ey = Math.sin(a) * 14 * (Math.sin(a) < 0 ? 1.08 : 0.88);
          pts.push(x + ex * c - ey * s, y + ex * s + ey * c);
          outPts.push(x + (ex * 1.18) * c - (ey * 1.16) * s, y + (ex * 1.18) * s + (ey * 1.16) * c);
        }
        g.top.poly(outPts).fill({ color: 0x4e3c28, alpha });
        g.top.poly(pts).fill({ color: 0xf8eed8, alpha });
        // Warm speckled shell spots + soft cream highlight.
        for (const [sx, sy, sr] of [[-4, -5, 2.5], [4.5, 2, 2.2], [-2, 6.5, 2.0]]) {
          px.disc(g.top, x + sx * c - sy * s, y + sx * s + sy * c, sr, 0xc49866, alpha);
        }
        px.disc(g.top, x - 3 * c + 4 * s, y - 3 * s - 4 * c, 2.6, 0xffffff, alpha * 0.72);
      },
      cast({ follow, angle = 0, windup = 0.24 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          this.egg(g, at.x - dir * (16 + 4 * t), at.y - 44, -dir * (0.25 + 0.15 * t), 1);
        });
      },
      projectile({ follow, life = 0.5 }) {
        const dots = [];
        // High early-peaking parabolic arc, tumbling speckled egg, dotted grey trail, tracking ground shadow on g.under.
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const u = Math.min(1, h.age / Math.max(0.1, life));
          const lift = 148 * Math.sin(Math.PI * Math.pow(u, 0.74));
          const ex = at.x, ey = at.y - lift;
          const sc = 1 - 0.36 * Math.sin(Math.PI * u);
          g.under.ellipse(ex, (at.footY ?? (at.y + 22)) + 2, 13 * sc, 5.5 * sc).fill({ color: 0x201e1a, alpha: 0.38 });
          if (!dots.length || Math.hypot(ex - dots[dots.length - 1].x, ey - dots[dots.length - 1].y) >= 24) {
            dots.push({ x: ex, y: ey, born: h.age });
          }
          for (const d of dots) {
            const da = h.age - d.born;
            if (da < 0.34) px.disc(g.top, d.x, d.y, 3.8, 0x868480, 0.82 * (1 - da / 0.34));
          }
          this.egg(g, ex, ey, h.age * 10, 1);
        });
      },
      hit({ x, y, groundY }) {
        const gy = groundY + 4;
        // Fiery orange-gold spiky blast + feathered warm glow + orange g.under shockwave + dark charcoal smoke puffs + embers + persistent eggshells on g.under.
        live(0.92, (h, t, dt, g) => {
          const a = h.age;
          if (a < 0.28) {
            const bf = 1 - a / 0.28;
            for (let i = 8; i >= 0; i--) {
              const frac = i / 8;
              g.add.circle(x, y - 4, 96 * (0.16 + frac * 0.84)).fill({ color: i > 5 ? 0xff9a38 : 0xfff4c0, alpha: (0.04 + 0.14 * Math.pow(1 - frac, 1.5)) * bf });
            }
            px.burst(g.top, x, y - 6, 70 * (0.78 + 0.35 * (1 - bf)), 12, 0xe84c14, 0xfff4b0, 0.98 * bf, h.seed);
            px.burst(g.add, x, y - 6, 46, 10, 0xffb838, 0xffffff, 0.85 * bf, h.seed + 3);
          }
          if (a < 0.36) {
            const rk = a / 0.36, rf = 1 - rk;
            const r = 32 + 78 * rk;
            g.under.ellipse(x, gy, r, r * 0.48).stroke({ color: 0xdc6a18, width: 6.5 * rf + 1.4, alpha: 0.78 * rf });
            g.under.ellipse(x, gy, r, r * 0.48).stroke({ color: 0xffe4a0, width: 2.8 * rf + 0.8, alpha: 0.95 * rf });
          }
          if (a > 0.14) {
            const k = Math.min(1, (a - 0.14) / 0.74), f = a < 0.62 ? 1 : Math.max(0, 1 - (a - 0.62) / 0.30);
            for (const [ox, oy, r, col] of [
              [-28, -8, 22, 0x625c56], [24, -12, 20, 0x56504a], [8, -2, 24, 0x262220], [-14, -30, 20, 0x726c64], [18, -32, 18, 0x645e56]
            ]) {
              px.puff(g.top, x + ox * (0.8 + 0.42 * k), y + oy - k * 28, r * (0.82 + 0.32 * k), col, 0.88 * f);
            }
          }
        });
        // Fiery orange-red ember fragments popping out.
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * TAU + (rand() - 0.5) * 0.4;
          spawnP({ shape: 'shard', x, y: y - 4, vx: Math.cos(ang) * (95 + rand() * 55), vy: Math.sin(ang) * 45, vz: 115 + rand() * 75, gravity: 440, size: 5.5, size1: 2.5, rot: ang, vrot: 10,
            stops: [[0, [255, 136, 40], 0.98], [1, [200, 48, 16], 0]], add: false, life: 0.46 });
        }
        // Persistent scorched eggshell patch on g.under (1.85s, zero bleed).
        const shells = [[-9, 2], [7, -2], [-2, 5], [11, 3], [-6, -3]];
        live(1.85, (h, t, dt, g) => {
          const f = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          g.under.ellipse(x, gy, 22, 10).fill({ color: 0x2c2218, alpha: 0.65 * f });
          for (const [ox, oy] of shells) {
            g.under.poly([x + ox - 4, gy + oy, x + ox, gy + oy - 3.5, x + ox + 4, gy + oy + 1, x + ox - 1, gy + oy + 3]).fill({ color: 0x3e3022, alpha: 0.9 * f });
            g.under.poly([x + ox - 3, gy + oy, x + ox, gy + oy - 2.5, x + ox + 3, gy + oy + 0.5, x + ox - 1, gy + oy + 2]).fill({ color: 0xeee2c4, alpha: 0.95 * f });
          }
        });
      }
    },

    // ------------------------------------------------------------------ Pay Day (v2 api.px)
    payDay: {
      coin(g, x, y, flip, alpha = 1) {
        const w = Math.max(1.5, 6 * Math.abs(Math.cos(flip)));
        g.top.ellipse(Math.round(x), Math.round(y), w + 1.5, 7.5).fill({ color: 0x6a4010, alpha });
        g.top.ellipse(Math.round(x), Math.round(y), w, 6).fill({ color: 0xf0b030, alpha });
        if (w > 3) g.top.rect(Math.round(x - 1), Math.round(y - 3), 2, 6).fill({ color: 0xfff0a0, alpha });
      },
      cast({ follow, windup = 0.15 }) {
        live(Math.max(0.2, windup + 0.05), (h, t, dt, g) => { const at = follow?.(); if (at) { star4(g.add, at.x + 4, at.y - 30, 22 * (0.5 + 0.5 * t), 0xffe040, 1); star4(g.add, at.x + 4, at.y - 30, 9, 0xffffff, 1); } });
      },
      projectile({ follow, angle = 0, life = 0.4 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        this._shot = ((this._shot ?? 0) % 5) + 1;
        if (this._shot === 1) {
          // The first shot throws the whole fountain: two dozen coins fanned ~40 degrees, raining over a wide patch, left on the ground.
          const at0 = follow?.();
          if (at0) {
            const coins = Array.from({ length: 24 }, (_, i) => {
              const fan = (rand() - 0.5) * 0.75, dist = 120 + rand() * 260, a = angle + fan;
              return { tx: at0.x + Math.cos(a) * dist, ty: at0.y + 22 + Math.sin(a) * dist * 0.5 + (rand() - 0.5) * 70, lift: 60 + rand() * 70, t0: rand() * 0.25, dur: 0.45 + rand() * 0.3, ph: rand() * 6 };
            });
            const sx = at0.x, sy = at0.y - 10;
            live(6.5, (h, t, dt, g) => {
              const f = t < 0.95 ? 1 : 1 - (t - 0.95) / 0.05;
              for (const cn of coins) {
                const u = Math.min(1, Math.max(0, (h.age - cn.t0) / cn.dur));
                if (h.age < cn.t0) continue;
                const x = sx + (cn.tx - sx) * u, y = sy + (cn.ty - sy) * u - Math.sin(Math.PI * u) * cn.lift;
                this.coin(g, x, y, u < 1 ? h.age * 18 + cn.ph : 0.4, f);
              }
            });
          }
        }
        const spread = [-26, 0, 22].map((o, i) => ({ o: o + (rand() - 0.5) * 10, lift: 30 + i * 10 + rand() * 20, ph: rand() * 6 }));
        let lastAt = null;
        // Each shot is a little spray of coins tossed in a low arc; the ones that miss land around the target and stay.
        live(6.5, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.endAt === undefined) {
            lastAt = at;
            const u = Math.min(1, h.age / Math.max(0.1, life));
            for (const sp of spread) this.coin(g, at.x - s * sp.o * u, at.y + c * sp.o * u * 0.6 - Math.sin(Math.PI * u) * sp.lift, h.age * 20 + sp.ph, 1);
          } else if (h.endAt === undefined && lastAt) h.endAt = h.age;
          if (h.endAt !== undefined && lastAt) {
            const f = t < 0.95 ? 1 : 1 - (t - 0.95) / 0.05;
            spread.forEach((sp, i) => { if (i !== 1) this.coin(g, lastAt.x - s * sp.o * 1.6 + c * (i - 1) * 18, lastAt.y + 26 + c * sp.o * 0.5, 0.4, f); });
          }
        });
      },
      hit({ x, y }) {
        live(0.08, (h, t, dt, g) => px.burst(g.top, x, y, 16, 6, 0xfff6c0, 0xffffff, 0.95, h.seed));
      }
    },


    // ------------------------------------------------------------------ Swords Dance (v2 api.px)
    swordsDance: {
      blade(g, x, y, ang, len, alpha) {
        const c = Math.cos(ang), s = Math.sin(ang), nx = -s * 5, ny = c * 5;
        g.top.poly([x, y, x + c * len * 0.3 + nx, y + s * len * 0.3 + ny, x + c * len, y + s * len, x + c * len * 0.3 - nx, y + s * len * 0.3 - ny]).fill({ color: 0x5aa8e0, alpha });
        g.top.poly([x + c * 3, y + s * 3, x + c * len * 0.3 + nx * 0.4, y + s * len * 0.3 + ny * 0.4, x + c * (len - 4), y + s * (len - 4), x + c * len * 0.3 - nx * 0.4, y + s * len * 0.3 - ny * 0.4]).fill({ color: 0xf0faff, alpha });
      },
      crown(g, x, y, alpha, spin = 0) {
        // The blades gathered into a spiky cluster above the head, points up and out.
        for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.32 + Math.sin(spin + i) * 0.04; this.blade(g, x + (i - 3) * 4, y + Math.abs(i - 3) * 3, a, 48 - Math.abs(i - 3) * 4, alpha); }
      },
      cast({ follow, windup = 0.6 }) {
        // Seven crystal blades spin flat round the feet, then lift off and close into a crown over the head.
        live(Math.max(0.3, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 2, rise = t < 0.55 ? 0 : (t - 0.55) / 0.45;
          if (rise < 1) for (let i = 0; i < 7; i++) {
            const a = (i / 7) * TAU + h.age * 9;
            const r = 30 * (1 - rise * 0.8), bx = at.x + Math.cos(a) * r, by = fy - rise * 90 + Math.sin(a) * 12 * (1 - rise);
            const out = Math.atan2(Math.sin(a) * 0.42, Math.cos(a)), up = -Math.PI / 2 + Math.cos(a) * 0.4;
            this.blade(g, bx, by, out * (1 - rise) + up * rise, 54 - rise * 10, 0.98);
          }
          if (rise > 0.7) this.crown(g, at.x, at.y - 52, (rise - 0.7) / 0.3);
        });
      },
      release({ follow }) {
        // A white / pale blue pillar comes down through the crown; a tall stack of big orange chevrons rises up the body; blue and orange rings open on the ground.
        live(1.0, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          if (h.age < 0.4) {
            const k = Math.min(1, h.age / 0.12), f = h.age < 0.3 ? 1 : 1 - (h.age - 0.3) / 0.1, top = at.y - 240 + 200 * (1 - k);
            g.top.rect(Math.round(at.x - 30), Math.round(top), 60, Math.round(fy - top)).fill({ color: 0xbfe4ff, alpha: 0.55 * f });
            g.top.rect(Math.round(at.x - 12), Math.round(top), 24, Math.round(fy - top)).fill({ color: 0xffffff, alpha: 0.8 * f });
          }
          if (h.age < 0.5) this.crown(g, at.x, at.y - 52 - h.age * 20, 1 - h.age / 0.5, h.age * 6);
          if (h.age < 0.75) {
            const f = h.age < 0.55 ? 1 : 1 - (h.age - 0.55) / 0.2;
            for (let col = -1; col <= 1; col++) for (let row = 0; row < 3; row++) chevron(g.top, at.x + col * 22, at.y + 24 - row * 22 - (h.age * 60) % 22, 10, true, 0xff9a2a, f);
          }
          if (h.age > 0.25) {
            const k = Math.min(1, (h.age - 0.25) / 0.45), f = 1 - k;
            bandRing(g.top, at.x, fy, 36 + 70 * k, 7, 0x6cb8f0, 0.85 * f);
            bandRing(g.top, at.x, fy, 26 + 50 * k, 6, 0xff9a3a, 0.85 * f);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Belly Drum (v2 api.px)
    bellyDrum: {
      facetedRing(layer, cx, cy, rx, ry, alpha, seed) {
        const n = 10, pts = [];
        for (let i = 0; i < n; i++) {
          const ang = (i / n) * TAU + 0.15;
          const jag = 1 + ((i % 2 === 0) ? 0.10 : -0.07) + Math.sin(seed + i * 2.1) * 0.04;
          pts.push(cx + Math.cos(ang) * rx * jag, cy + Math.sin(ang) * ry * jag);
        }
        layer.poly(pts).stroke({ color: 0xa83610, width: 9, alpha: alpha * 0.78 });
        layer.poly(pts).stroke({ color: 0xf27028, width: 5.5, alpha });
        layer.poly(pts).stroke({ color: 0xffe4c4, width: 2.0, alpha: alpha * 0.85 });
      },
      release({ follow }) {
        // 6 snappy drum beats (0.175s each) inside 1.05s: faceted burnt-orange ground ring on g.under, escalating belly flame streaks, crisp white "( )" drum shockwaves.
        live(1.22, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 3;
          const beatDur = 0.175;
          const beat = Math.floor(h.age / beatDur);
          const ph = (h.age % beatDur) / beatDur;
          const intensity = Math.min(1, (beat + 1) / 5);
          if (beat < 6) {
            const rx = 34 + 28 * ph + beat * 2.4;
            this.facetedRing(g.under, at.x, fy, rx, rx * 0.48, 0.92 * (1 - ph * 0.35), beat * 1.7);
            // Smooth curved white parenthesis "( )" drum shockwave arcs left & right of caster.
            for (const side of [-1, 1]) {
              const cxA = at.x + side * (16 + 34 * ph), ay = at.y - 2;
              const radX = 16 + 8 * ph, radY = 25 + 11 * ph, af = Math.max(0, 1 - ph);
              const arcPts = [];
              for (let s = 0; s <= 8; s++) {
                const ang = (side > 0 ? 0 : Math.PI) + (-1.05 + (s / 8) * 2.1);
                arcPts.push(cxA + Math.cos(ang) * radX, ay + Math.sin(ang) * radY);
              }
              g.top.poly(arcPts).stroke({ color: 0x6e6a66, width: 4.8, alpha: 0.54 * af });
              g.top.poly(arcPts).stroke({ color: 0xffffff, width: 2.8, alpha: 0.96 * af });
            }
            // Escalating vertical orange-red flame streaks rising vividly across the belly.
            const streakCount = 3 + Math.min(5, beat);
            for (let i = 0; i < streakCount; i++) {
              const frac = streakCount === 1 ? 0 : (i / (streakCount - 1) - 0.5);
              const sx = at.x + frac * 36, rise = ph * 24 + (i % 2) * 5;
              const sy = at.y + 8 - rise, sh = 18 + intensity * 16;
              g.top.poly([sx - 3.2, sy + sh * 0.5, sx, sy - sh * 0.5, sx + 3.2, sy + sh * 0.5]).fill({ color: 0xe63c14, alpha: 0.92 * intensity });
              g.add.poly([sx - 1.6, sy + sh * 0.35, sx, sy - sh * 0.42, sx + 1.6, sy + sh * 0.35]).fill({ color: 0xffd070, alpha: 0.72 * intensity });
            }
            // Crisp belly-slap white flash on beats 3-6.
            if (beat >= 2 && ph < 0.34) {
              const wf = 1 - ph / 0.34;
              for (let i = 0; i < 5; i++) g.add.circle(at.x, at.y + 2, (36 - i * 5) * (0.85 + 0.25 * wf)).fill({ color: 0xffe4c4, alpha: 0.14 * wf });
            }
          } else {
            // Climax ATK-MAX glow fadeout (1.05-1.22s).
            const k = Math.min(1, (h.age - 6 * beatDur) / 0.17), f = 1 - k;
            this.facetedRing(g.under, at.x, fy, 52 + 24 * k, (52 + 24 * k) * 0.48, 0.90 * f, 9.2);
            for (let i = 0; i < 6; i++) g.add.circle(at.x, at.y - 2, 48 - i * 6).fill({ color: 0xff8c38, alpha: 0.08 * f });
          }
        });
      }
    },

    // ------------------------------------------------------------------ Focus Energy (v2 api.px)
    focusEnergy: {
      reticle(g, x, y, sc, rot, spread, alpha) {
        // Large crisp blue-and-white crosshair + 4 inward chevron corner brackets targeting live foe!
        const L = 58 * sc;
        // Dark-blue outline + vivid cyan-blue crosshairs.
        g.top.rect(Math.round(x - L), Math.round(y - 3), Math.round(L * 2), 6).fill({ color: 0x164480, alpha: alpha * 0.85 });
        g.top.rect(Math.round(x - 3), Math.round(y - L), 6, Math.round(L * 2)).fill({ color: 0x164480, alpha: alpha * 0.85 });
        g.top.rect(Math.round(x - L + 1), Math.round(y - 1.8), Math.round(L * 2 - 2), 3.6).fill({ color: 0x5cb4ff, alpha });
        g.top.rect(Math.round(x - 1.8), Math.round(y - L + 1), 3.6, Math.round(L * 2 - 2)).fill({ color: 0x5cb4ff, alpha });
        for (let i = 0; i < 4; i++) {
          const a = rot + i * (Math.PI / 2) + Math.PI / 4;
          const d = (34 + spread) * sc;
          const cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d;
          const inA = a + Math.PI, w = 15 * sc;
          const nx = Math.cos(inA + Math.PI / 2), ny = Math.sin(inA + Math.PI / 2), fx = Math.cos(inA), fy = Math.sin(inA);
          const pts = [
            cx + nx * w, cy + ny * w,
            cx + fx * w * 0.95, cy + fy * w * 0.95,
            cx - nx * w, cy - ny * w,
            cx - nx * w + fx * 5.5, cy - ny * w + fy * 5.5,
            cx + fx * (w * 0.95 - 7.5), cy + fy * (w * 0.95 - 7.5),
            cx + nx * w + fx * 5.5, cy + ny * w + fy * 5.5
          ];
          g.top.poly(pts).stroke({ color: 0x164480, width: 3.4, alpha: alpha * 0.88 });
          g.top.poly(pts).fill({ color: 0x8ad0ff, alpha });
        }
      },
      aimLine(g, x0, y0, x1, y1, alpha) {
        const dx = x1 - x0, dy = y1 - y0, dist = Math.hypot(dx, dy);
        if (dist < 10) return;
        const ux = dx / dist, uy = dy / dist;
        for (let d = 24; d < dist - 20; d += 22) {
          const len = Math.min(13, dist - 20 - d);
          g.top.poly([x0 + ux * d, y0 + uy * d, x0 + ux * (d + len), y0 + uy * (d + len)]).stroke({ color: 0x2a76c8, width: 4.0, alpha: alpha * 0.72 });
          g.top.poly([x0 + ux * d, y0 + uy * d, x0 + ux * (d + len), y0 + uy * (d + len)]).stroke({ color: 0x9ed8ff, width: 2.0, alpha });
        }
      },
      cast({ follow, foe, angle = 0, windup = 0.42 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Blue sparks beside caster -> square dark focus zone around caster -> thin dashed blue aim line to foe + rotating blue reticle locking onto live foe!
        live(Math.max(0.24, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const ft = foe?.();
          const tx = ft ? ft.x : (at.x + dir * 230), ty = ft ? (ft.y - 4) : (at.y - 4);
          // Square darkened focus vignette centered on caster.
          g.under.rect(Math.round(at.x - 140), Math.round(at.y - 120), 280, 240).fill({ color: 0x14243c, alpha: 0.28 * Math.min(1, t * 2) });
          if (t < 0.45) {
            for (let k = 0; k < 3; k++) {
              const sf = 1 - t / 0.45;
              star4(g.add, at.x + dir * (20 + k * 8), at.y - 16 + k * 10, 9 * sf, 0x9ed8ff, 0.95 * sf);
            }
          }
          if (t > 0.22) {
            const lk = Math.min(1, (t - 0.22) / 0.65);
            // Compact pixel focus halo around caster + locking reticle directly on target (no screen-spanning laser wire!).
            groundRing(g.under ?? g.top, at.x, (at.footY ?? at.y + 22) + 2, 40 * (1.15 - 0.35 * lk), 0x62c4ff, 0.78 * lk, 4);
            const rx = tx - dir * 42 * (1 - lk), ry = ty;
            this.reticle(g, rx, ry, 0.92 + 0.08 * lk, (1 - lk) * 0.78, 12 * (1 - lk), 0.96 * lk);
          }
        });
      },
      release({ follow, foe, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Reticle holds locked on live foe, then expands & fades; caster flashes blue while 3 crisp white oval ground rings pulse on g.under!
        live(0.68, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const ft = foe?.();
          const tx = ft ? ft.x : (at.x + dir * 230), ty = ft ? (ft.y - 4) : (at.y - 4);
          const fy = (at.footY ?? (at.y + 22)) + 3;
          const fadeOut = Math.max(0, (h.age - 0.30) / 0.36);
          if (fadeOut < 1) {
            this.reticle(g, tx, ty, 1 + 0.28 * fadeOut, 0, 32 * fadeOut, 0.96 * (1 - fadeOut));
          }
          // 3 expanding crisp white oval rings at caster's feet on g.under.
          for (let r = 0; r < 3; r++) {
            const a = h.age - r * 0.16;
            if (a > 0 && a < 0.36) {
              const rk = a / 0.36, rf = 1 - rk;
              const rad = 34 + 62 * rk;
              g.under.ellipse(at.x, fy, rad, rad * 0.48).stroke({ color: 0x8cc8ff, width: 5.5 * rf + 1.2, alpha: 0.65 * rf });
              g.under.ellipse(at.x, fy, rad, rad * 0.48).stroke({ color: 0xffffff, width: 2.8 * rf + 0.8, alpha: 0.96 * rf });
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Recover (v2 api.px)
    recover: {
      release({ follow }) {
        // A continuous green spiral winding up round the body, building from one loop; a big green ring swells out at the peak.
        live(1.1, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)), loops = Math.min(4, 1 + h.age * 5), f = t < 0.9 ? 1 : 1 - (t - 0.9) / 0.1;
          const n = Math.floor(loops * 22);
          for (let i = 0; i < n; i++) {
            const u = i / 22, a = u * TAU + h.age * 7, y = fy - u * 20, x = at.x + Math.cos(a) * 34;
            const front = Math.sin(a) > 0;
            px.disc(g.top, x, y + Math.sin(a) * 9, front ? 5 : 4, front ? 0x7cf0b0 : 0x2a9a6a, 0.95 * f);
          }
          if (h.age > 0.5 && h.age < 1.0) { const k = (h.age - 0.5) / 0.5; bandRing(g.top, at.x, fy + 2, 30 + 80 * k, 8, 0x4ad890, 0.9 * (1 - k)); }
        });
      }
    },

    // ------------------------------------------------------------------ Morning Sun (v2 api.px)
    morningSun: {
      release({ follow }) {
        // Four or five parallel white beams slant down from high above onto the caster, shimmering in turn.
        live(1.05, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 4, f = t < 0.85 ? Math.min(1, h.age / 0.1) : 1 - (t - 0.85) / 0.15;
          for (let k = 0; k < 5; k++) {
            const off = (k - 2) * 16, top = fy - 420, slant = 140, a = 0.35 + 0.3 * Math.abs(Math.sin(h.age * 8 + k));
            g.top.poly([at.x + off - slant - 8, top, at.x + off - slant + 8, top, at.x + off + 8, fy, at.x + off - 8, fy]).fill({ color: 0xfffbe8, alpha: a * f });
          }
          px.ring(g.top, at.x, fy - 2, 40, 0xf0e0b0, 0xffffff, 0.7 * f, 4);
        });
      }
    },

    // ------------------------------------------------------------------ Slack Off (v2 api.px)
    slackOff: {
      release({ follow }) {
        // A soft white bloom, one wide pink ring swelling out in waves, and pink flower puffs rising over the resting body.
        const puffs = Array.from({ length: 9 }, (_, i) => ({ ox: ((i * 23) % 50) - 25, t0: i * 0.17, sz: 7 + (i % 3) * 2 }));
        live(2.0, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          if (h.age < 0.18) px.puff(g.top, at.x, at.y + 6, 40, 0xffffff, 0.8 * (1 - h.age / 0.18));
          if (h.age < 1.4) {
            const w = (h.age % 0.45) / 0.45;
            bandRing(g.top, at.x, fy, 50 + 60 * w, 12, 0xf08ac0, 0.55 * (1 - w * 0.6));
            bandRing(g.top, at.x, fy, 40, 14, 0xffc8e4, 0.45);
          }
          for (const pf of puffs) {
            for (let cyc = 0; cyc < 3; cyc++) {
              const a = h.age - pf.t0 - cyc * 0.6; if (a < 0 || a > 0.8 || h.age > 1.9) continue;
              const x = at.x + pf.ox + Math.sin(a * 6 + pf.ox) * 5, y = at.y - 10 - a * 70;
              for (let k = 0; k < 5; k++) { const pa = k * TAU / 5 + a * 3; px.disc(g.top, x + Math.cos(pa) * pf.sz * 0.6, y + Math.sin(pa) * pf.sz * 0.6, pf.sz * 0.5, 0xf890c8, 0.9 * (1 - a / 0.8)); }
              px.disc(g.top, x, y, pf.sz * 0.35, 0xfff0a0, 0.95 * (1 - a / 0.8));
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Shell Smash (v2 api.px)
    shellSmash: {
      cast({ follow, windup = 0.2 }) {
        live(Math.max(0.12, windup), (h, t, dt, g) => { const at = follow?.(); if (at) px.ring(g.top, at.x, (at.footY ?? (at.y + 22)) + 2, 50, 0xf08a2a, 0xffd8a0, 0.9, 4); });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const cx = at0.x, cy = at0.y, fy = (at0.footY ?? (at0.y + 22)) + 2;
        // The shell bursts: a white spiked flash, a dozen dark grey and orange-red shards flung out, white smoke, arrows up and down.
        live(1.3, (h, t, dt, g) => {
          const at = follow?.() ?? { x: cx, y: cy };
          if (h.age < 0.3) { px.burst(g.top, at.x, at.y, 48, 10, 0xe8e8e8, 0xffffff, 0.98, h.seed); px.disc(g.top, at.x, at.y, 22, 0xffffff, 0.95); }
          if (h.age > 0.2 && h.age < 0.8) for (const [ox, oy] of [[-24, 6], [22, 2], [0, -24]]) px.puff(g.top, at.x + ox, at.y + oy, 16, 0xf0f0f0, 0.75 * (1 - (h.age - 0.2) / 0.6));
          if (h.age > 0.3) for (let k = 0; k < 2; k++) statArrowDraw(g, at.x - 10 + k * 20, at.y - 52, true, 0xff9a2a, 1 - t * 0.5);
          if (h.age > 0.6) statArrowDraw(g, at.x + 30, at.y - 40, false, 0x4a8ae8, 1 - t * 0.5);
        });
        const pieces = [];
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU + rand() * 0.3, d = 140 + rand() * 220;
          pieces.push({ tx: cx + Math.cos(a) * d, ty: fy + Math.sin(a) * d * 0.4, lift: 50 + rand() * 60, red: i % 4 === 0, sz: 8 + rand() * 6 });
        }
        live(2.8, (h, t, dt, g) => {
          const u = Math.min(1, h.age / 0.45), f = h.age < 2.3 ? 1 : 1 - (h.age - 2.3) / 0.5;
          for (const pc of pieces) {
            const x = cx + (pc.tx - cx) * u, y = cy + (pc.ty - cy) * u - Math.sin(Math.PI * u) * pc.lift;
            g.top.rect(Math.round(x - pc.sz / 2), Math.round(y - pc.sz / 2), Math.round(pc.sz), Math.round(pc.sz)).fill({ color: pc.red ? 0xd8502a : 0x4a4a4e, alpha: f });
          }
        });
        addDecal({ x: cx, y: fy, kind: 'crack', radius: 50, pal: 'earth', life: 6.5 });
      }
    },

    // ------------------------------------------------------------------ Wish (v2 api.px)
    wish: {
      star(g, x, y, r, alpha) {
        const pts = [];
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, rr = i % 2 ? r * 0.45 : r; pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
        g.top.poly(pts.map((v, i) => v + 2)).fill({ color: 0xa06010, alpha });
        g.top.poly(pts).fill({ color: 0xffd040, alpha });
        g.top.poly(pts.map((v, i) => (i % 2 ? y : x) + (v - (i % 2 ? y : x)) * 0.55)).fill({ color: 0xfff6c0, alpha });
      },
      cast({ follow, windup = 0.45 }) {
        // Gold panels at both sides of the body inside a soft white glow.
        live(Math.max(0.3, windup + 0.1), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          px.puff(g.top, at.x, at.y, 34, 0xfff8e8, 0.55);
          for (const side of [-1, 1]) {
            g.top.rect(Math.round(at.x + side * 30 - 13), Math.round(at.y - 32), 26, 58).fill({ color: 0x8a6010, alpha: 0.95 });
            g.top.rect(Math.round(at.x + side * 30 - 10), Math.round(at.y - 29), 20, 52).fill({ color: 0xffd860, alpha: 0.95 });
          }
        });
      },
      release({ follow }) {
        // A big gold star rises straight above the head and hangs in a soft white glow, bobbing, shedding gold flecks;
        // then it drops down a wide gold pillar into a big gold starburst at the feet and the body flashes white.
        live(2.9, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const a = h.age, fy = (at.footY ?? (at.y + 22)) + 2;
          let sy;
          if (a < 0.3) sy = at.y - 20 - 120 * (a / 0.3);
          else if (a < 2.2) sy = at.y - 140 + Math.sin(a * 4) * 5;
          else sy = at.y - 140 + (fy - at.y + 140) * Math.min(1, (a - 2.2) / 0.18);
          if (a > 2.15 && a < 2.6) {
            const f = a < 2.4 ? 1 : 1 - (a - 2.4) / 0.2;
            g.top.rect(Math.round(at.x - 32), Math.round(at.y - 190), 64, Math.round(fy - at.y + 190)).fill({ color: 0xffd860, alpha: 0.55 * f });
            g.top.rect(Math.round(at.x - 12), Math.round(at.y - 190), 24, Math.round(fy - at.y + 190)).fill({ color: 0xfff6d0, alpha: 0.8 * f });
          }
          if (a < 2.38) {
            if (a > 0.2 && a < 2.2) px.puff(g.top, at.x, sy, 30, 0xfffbec, 0.5);
            this.star(g, at.x, sy, 32, 1);
            if (a > 0.3 && a < 2.2 && Math.floor(a * 10) % 2 === 0) { star4(g.add, at.x + 30, sy - 14, 6, 0xffffff, 1); px.disc(g.top, at.x - 20 + Math.sin(a * 9) * 10, sy + 30 + (a * 40) % 30, 2.5, 0xffd040, 0.9); }
          }
          if (a > 2.38 && a < 2.8) {
            const k = (a - 2.38) / 0.42;
            px.burst(g.top, at.x, fy - 10, 60 + 20 * k, 10, 0xffc020, 0xfff6c0, 0.95 * (1 - k), h.seed);
            if (k < 0.3) px.puff(g.top, at.x, at.y, 26, 0xffffff, 0.9);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Explosion (v2 api.px)
    explosion: {
      cloud(g, x, y, w, h, alpha, seed, outCol, rimCol, fillCol) {
        const pts = [], inner = [], core = [], n = 22;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          const j = 1 + Math.sin(seed + i * 2.5) * 0.14 + (i % 2 ? 0.09 : -0.04);
          const lx = Math.cos(a) * w * j, ly = Math.sin(a) * h * j * (Math.sin(a) < 0 ? 1.12 : 0.82);
          pts.push(x + lx, y + ly);
          inner.push(x + lx * 0.88, y + ly * 0.88);
          core.push(x + lx * 0.64, y + ly * 0.64);
        }
        g.top.poly(pts).fill({ color: outCol, alpha });
        g.top.poly(inner).fill({ color: rimCol, alpha });
        g.top.poly(core).fill({ color: fillCol, alpha });
      },
      cast({ follow, windup = 0.40 }) {
        // Arena dims deep slate-blue as caster bleaches pale blue-white and a hot orange-white energy orb engulfs its torso with sparks.
        live(Math.max(0.20, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          screenDim(g, at.x, at.y, 0.48 * t);
          if (t > 0.35) {
            const k = (t - 0.35) / 0.65;
            for (let i = 7; i >= 0; i--) {
              const frac = i / 7;
              g.add.circle(at.x, at.y - 2, (16 + 34 * k) * (0.2 + frac * 0.8)).fill({ color: i > 4 ? 0xff9a38 : 0xfff8dc, alpha: (0.06 + 0.16 * (1 - frac)) * k });
            }
            px.disc(g.top, at.x, at.y - 2, 10 + 18 * k, 0xffc048, 0.94 * k);
            px.disc(g.top, at.x, at.y - 2, 6 + 12 * k, 0xfffce8, 0.98 * k);
            for (let s = 0; s < 5; s++) {
              const ang = s * (TAU / 5) + h.age * 11;
              star4(g.add, at.x + Math.cos(ang) * (26 + 10 * k), at.y - 2 + Math.sin(ang) * (22 + 8 * k), 6 * k, 0xffd268, 0.96 * k);
            }
          }
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const cx = at0.x, cy = at0.y - 4, fy = (at0.footY ?? (at0.y + 22)) + 4;
        // 22 flying pale-blue blast shards radiating outward.
        const shards = Array.from({ length: 22 }, (_, i) => {
          const ang = (i / 22) * TAU + ((i * 7) % 5) * 0.08;
          return { ang, spd: 160 + ((i * 37) % 150), sz: 5 + (i % 3) * 2.2 };
        });
        // Full-screen whiteout flash (0-0.22s) -> swelling cartoon jagged blast cloud darkening cream-orange to charred brown + wavy blue-grey shockwave ring on g.under + pale-blue shards.
        live(1.35, (h, t, dt, g) => {
          const a = h.age;
          screenDim(g, cx, cy, 0.36 * (1 - t * 0.65));
          // Expanding wavy blue-grey shockwave ring on g.under.
          if (a < 0.72) {
            const k = a / 0.72, rf = 1 - k * 0.85;
            const rx = 56 + 210 * k, ry = rx * 0.48;
            const rPts = [];
            for (let i = 0; i < 24; i++) {
              const ang = (i / 24) * TAU, wob = 1 + Math.sin(ang * 6 + 1.1) * 0.06;
              rPts.push(cx + Math.cos(ang) * rx * wob, fy + Math.sin(ang) * ry * wob);
            }
            g.under.poly(rPts).stroke({ color: 0x4a5e78, width: 15 * rf + 2, alpha: 0.78 * rf });
            g.under.poly(rPts).stroke({ color: 0xa4bad4, width: 8 * rf + 1, alpha: 0.90 * rf });
          }
          // Swelling cartoon jagged blast cloud transitioning cream-yellow/orange -> burnt amber -> charred umber smoke!
          const grow = Math.min(1, a / 0.56);
          const w = 68 + 86 * grow, hh = 46 + 56 * grow, rise = grow * 18;
          if (a < 0.48) {
            this.cloud(g, cx, cy - rise, w, hh, 0.96, 1.7, 0xd85a10, 0xffa438, 0xfff8d4);
          } else if (a < 0.82) {
            this.cloud(g, cx, cy - rise, w, hh, 0.96, 1.7, 0x6c280c, 0xc85c18, 0xe8a048);
          } else {
            const df = Math.max(0, 1 - (a - 0.82) / 0.53);
            this.cloud(g, cx, cy - rise - 4, w * 0.95, hh * 0.92, 0.90 * df, 1.7, 0x341c12, 0x623620, 0x7c4a2e);
          }
          // 22 pale-blue-white flying fragments.
          if (a < 0.85) {
            const sf = 1 - a / 0.85;
            for (const sh of shards) {
              const dist = 28 + sh.spd * a;
              const sx = cx + Math.cos(sh.ang) * dist, sy = cy + Math.sin(sh.ang) * dist * 0.58 - Math.sin(Math.min(1, a / 0.6) * Math.PI) * 28;
              g.top.poly([sx - sh.sz, sy, sx, sy - sh.sz * 0.7, sx + sh.sz, sy, sx, sy + sh.sz * 0.7]).fill({ color: 0x4a76a4, alpha: 0.85 * sf });
              g.top.poly([sx - sh.sz * 0.65, sy, sx, sy - sh.sz * 0.45, sx + sh.sz * 0.65, sy, sx, sy + sh.sz * 0.45]).fill({ color: 0xd0ecff, alpha: 0.95 * sf });
            }
          }
          // Blinding full-screen whiteout flash at detonation.
          if (a < 0.24) {
            const wf = 1 - a / 0.24;
            screenFlash(g, cx, cy, 0.92 * wf);
          }
        });
        // Scorch crater on g.under (1.80s, zero bleed).
        live(1.80, (h, t, dt, g) => {
          const f = t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
          g.under.ellipse(cx, fy, 74, 34).fill({ color: 0x261c14, alpha: 0.56 * f });
          g.under.ellipse(cx, fy, 78, 36).stroke({ color: 0x1a120c, width: 2.6, alpha: 0.78 * f });
        });
      },
      hit({ x, y }) {
        live(0.32, (h, t, dt, g) => px.burst(g.top, x, y - 4, 48, 10, 0xff9a38, 0xfff8d8, 0.96 * (1 - t), h.seed));
      }
    },

    // ------------------------------------------------------------------ Self-Destruct (v2 api.px)
    selfDestruct: {
      cast({ follow, windup = 0.7 }) {
        // A pink flash, the whole scene darkening, white streaks sucked in, the body whitening from the core.
        live(Math.max(0.3, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          screenDim(g, at.x, at.y, 0.6 * t);
          if (h.age < 0.18) px.puff(g.top, at.x + 20, at.y, 22, 0xf8a8d0, 0.85 * (1 - h.age / 0.18));
          for (let k = 0; k < 4 + Math.floor(t * 6); k++) {
            const a = k * 2.4 + Math.floor(h.age * 10) * 0.7, d = 160 - ((h.age * 280 + k * 40) % 130);
            const x0 = at.x + Math.cos(a) * d, y0 = at.y + Math.sin(a) * d * 0.7;
            g.top.poly([x0, y0 - 1.5, x0 + Math.cos(a) * 30, y0 + Math.sin(a) * 22 - 1.5, x0 + Math.cos(a) * 30, y0 + Math.sin(a) * 22 + 1.5, x0, y0 + 1.5]).fill({ color: 0xffffff, alpha: 0.9 });
          }
          if (t > 0.4) px.disc(g.top, at.x, at.y + 2, 8 + 40 * (t - 0.4) / 0.6, 0xffffff, 0.92);
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const cx = at0.x, cy = at0.y, fy = (at0.footY ?? (at0.y + 22)) + 4;
        // A white sphere swells, then a huge yellow-white billowing cloud half the screen wide sits on a scorched cracked disc,
        // with thin shock rings racing out; it settles into a dark mushroom column of smoke.
        live(3.4, (h, t, dt, g) => {
          const a = h.age;
          if (a < 0.25) { const k = a / 0.25; screenFlash(g, cx, cy, 0.9 * (1 - k)); px.disc(g.top, cx, cy, 30 + 18 * k, 0xffffff, 0.95); }
          for (let r = 0; r < 3; r++) { const b = a - r * 0.18; if (b > 0 && b < 0.7) bandRing(g.top, cx, fy, 80 + 400 * (b / 0.7), 5, 0xffffff, 0.8 * (1 - b / 0.7)); }
          if (a > 0.1 && a < 2.2) {
            const k = Math.min(1, (a - 0.1) / 0.5), f = a < 1.7 ? 1 : 1 - (a - 1.7) / 0.5;
            for (let i = 0; i < 14; i++) {
              const ang = (i / 14) * TAU, rx = Math.cos(ang) * (150 * k), ry = Math.sin(ang) * (80 * k);
              px.puff(g.top, cx + rx, cy - 30 + ry, 34 + (i % 3) * 6, i % 2 ? 0xfff0a0 : 0xffd060, 0.92 * f);
            }
            px.puff(g.top, cx, cy - 40, 46, 0xfffbe0, 0.95 * f);
          }
          if (a > 1.7) {
            const k = Math.min(1, (a - 1.7) / 1.2), f = a < 2.9 ? 1 : 1 - (a - 2.9) / 0.5;
            for (let i = 0; i < 5; i++) px.puff(g.top, cx + Math.sin(i * 2) * 10, cy - 20 - i * 30 * (0.5 + k), 22 + i * 3, 0x3a3430, 0.85 * f);
            px.puff(g.top, cx - 34, cy - 20 - 150 * (0.5 + k), 30, 0x3a3430, 0.85 * f); px.puff(g.top, cx + 34, cy - 20 - 150 * (0.5 + k), 30, 0x3a3430, 0.85 * f);
          }
        });
        live(4.6, (h, t, dt, g) => {
          const f = t < 0.9 ? 1 : 1 - (t - 0.9) / 0.1;
          bandRing(g.top, cx, fy, 170, 150, 0x5a3418, 0.75 * f);
          px.crater(g.top, cx, fy, 120, 0x3a2414, 0xa86030, 0.9 * f, 8.3);
          for (let k = 0; k < 12; k++) { const a = k * TAU / 12 + 0.2, L = 90 + (k % 3) * 30; g.top.poly([cx, fy, cx + Math.cos(a) * L - 3, fy + Math.sin(a) * L * 0.42, cx + Math.cos(a) * L + 3, fy + Math.sin(a) * L * 0.42]).fill({ color: h.age < 1.5 ? 0xffd040 : 0x6a2a14, alpha: 0.9 * f }); }
        });
        pebbles(cx, fy, 16, 300, [120, 118, 114], 4.6, 6);
      },
      hit({ x, y }) {
        live(0.6, (h, t, dt, g) => { px.disc(g.top, x, y, 24 * (1 - t), 0xffffff, 0.9 * (1 - t)); flameSpike(g.top, x, y + 20, 26 * (1 - t), 9, 0xff7a1a, 0.9, 0); });
      }
    },

    // ------------------------------------------------------------------ Endeavor (v2 api.px)
    endeavor: {
      cast({ follow, windup = 0.26 }) {
        // Crouched tension + crisp orange glint flash + foot dirt clods kicked up right before sprint.
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (t > 0.55) {
            const sf = Math.sin(((t - 0.55) / 0.45) * Math.PI);
            for (let i = 4; i >= 0; i--) g.add.circle(at.x, at.y - 4, 34 - i * 5).fill({ color: 0xffa848, alpha: 0.12 * sf });
          }
          if (t > 0.72 && !h.kicked) {
            h.kicked = true;
            pebbles(at.x - 10, (at.footY ?? (at.y + 22)) + 2, 5, 65, [138, 100, 62], 0.8, 4.5);
          }
        });
      },
      release({ follow }) {
        // Clod-kicking sprint leaving dirt clods on g.under.
        live(0.55, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          h.acc = (h.acc ?? 0) + dt;
          if (h.acc > 0.06) {
            h.acc = 0;
            const fy = (at.footY ?? (at.y + 22)) + 2;
            pebbles(at.x - 8, fy, 3, 55, [140, 100, 62], 0.9, 4.5);
            px.puff(g.under, at.x - 12, fy, 10, 0x9c7c58, 0.65);
          }
        });
      },
      hit({ x, y, groundY, foe, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Rugged dark-outlined trapezoidal brown earth mound centered squarely on live foe (leaving flattened caster 100% readable on left!) + 14 chunky scattering dirt clods + tan dust puffs.
        const clods = Array.from({ length: 14 }, (_, i) => {
          const ang = (i / 14) * TAU + ((i * 7) % 5) * 0.11;
          return { ang, dist: 58 + ((i * 29) % 105), peak: 34 + ((i * 19) % 42), sz: 5.5 + (i % 3) * 1.8 };
        });
        live(1.75, (h, t, dt, g) => {
          const ft = foe?.();
          const mx = ft ? ft.x : (x + dir * 18);
          const fy = (ft?.footY ?? groundY) + 6;
          const f = h.age < 1.38 ? 1 : Math.max(0, 1 - (h.age - 1.38) / 0.37);
          const k = Math.min(1, h.age / 0.08);
          const w = 48 * k, hh = 38 * k;
          // Ground shadow + jagged wide base on g.under centered squarely on target.
          g.under.ellipse(mx, fy + 4, w * 1.22, hh * 0.56).fill({ color: 0x26180c, alpha: 0.78 * f });
          g.under.poly([
            mx - w * 1.08, fy + 4,
            mx - w * 0.80, fy - hh * 0.72,
            mx - w * 0.36, fy - hh * 1.04,
            mx + w * 0.34, fy - hh * 1.02,
            mx + w * 0.82, fy - hh * 0.68,
            mx + w * 1.08, fy + 4,
            mx + w * 0.64, fy + hh * 0.44,
            mx - w * 0.64, fy + hh * 0.44
          ]).fill({ color: 0x362010, alpha: 0.96 * f });
          // Rugged jagged trapezoidal earth mound on g.top centered squarely on target, burying foe's torso up to its head while leaving caster completely clear on the left!
          g.top.poly([
            mx - w * 0.96, fy + 5,
            mx - w * 0.78, fy - hh * 0.42,
            mx - w * 0.54, fy - hh * 0.96,
            mx - w * 0.14, fy - hh * 0.88,
            mx + w * 0.22, fy - hh * 1.00,
            mx + w * 0.60, fy - hh * 0.84,
            mx + w * 0.96, fy + 5,
            mx + w * 0.52, fy + hh * 0.44,
            mx - w * 0.52, fy + hh * 0.44
          ]).fill({ color: 0x321c0c, alpha: 0.98 * f });
          g.top.poly([
            mx - w * 0.86, fy + 3,
            mx - w * 0.70, fy - hh * 0.38,
            mx - w * 0.48, fy - hh * 0.84,
            mx - w * 0.12, fy - hh * 0.78,
            mx + w * 0.20, fy - hh * 0.88,
            mx + w * 0.52, fy - hh * 0.74,
            mx + w * 0.86, fy + 3,
            mx + w * 0.46, fy + hh * 0.36,
            mx - w * 0.46, fy + hh * 0.36
          ]).fill({ color: 0x9c7244, alpha: 0.98 * f });
          // Darker shaded lower strata + crisp dark cracks across the trapezoidal earth mound.
          g.top.poly([mx - w * 0.78, fy + 1, mx - w * 0.30, fy - hh * 0.24, mx + w * 0.34, fy - hh * 0.20, mx + w * 0.78, fy + 1, mx + w * 0.42, fy + hh * 0.32, mx - w * 0.42, fy + hh * 0.32]).fill({ color: 0x7c542e, alpha: 0.78 * f });
          g.top.poly([mx - w * 0.38, fy - hh * 0.72, mx - w * 0.16, fy - hh * 0.24, mx - w * 0.30, fy + hh * 0.24]).stroke({ color: 0x361e0c, width: 2.6, alpha: 0.92 * f });
          g.top.poly([mx + w * 0.26, fy - hh * 0.76, mx + w * 0.10, fy - hh * 0.18, mx + w * 0.36, fy + hh * 0.24]).stroke({ color: 0x361e0c, width: 2.4, alpha: 0.90 * f });
          g.top.poly([mx - w * 0.04, fy - hh * 0.68, mx + w * 0.06, fy - hh * 0.30]).stroke({ color: 0x3e2410, width: 2.2, alpha: 0.85 * f });
          // 14 chunky tumbling brown dirt clods scattering out ~2.5 bodies and resting on g.under.
          const clodT = Math.min(1, h.age / 0.36);
          for (const cl of clods) {
            const cx = mx + Math.cos(cl.ang) * cl.dist * clodT;
            const cy = fy + Math.sin(cl.ang) * cl.dist * 0.48 * clodT - Math.sin(clodT * Math.PI) * cl.peak;
            const layer = clodT < 0.95 ? g.top : g.under;
            layer.poly([cx - cl.sz, cy, cx - cl.sz * 0.4, cy - cl.sz * 0.8, cx + cl.sz * 0.7, cy - cl.sz * 0.5, cx + cl.sz, cy + cl.sz * 0.3, cx, cy + cl.sz * 0.7]).fill({ color: 0x3e2410, alpha: 0.94 * f });
            layer.poly([cx - cl.sz * 0.7, cy, cx - cl.sz * 0.25, cy - cl.sz * 0.55, cx + cl.sz * 0.5, cy - cl.sz * 0.3, cx + cl.sz * 0.65, cy + cl.sz * 0.2, cx, cy + cl.sz * 0.45]).fill({ color: 0x9c7244, alpha: 0.95 * f });
          }
          // Billowing tan dust puffs erupting outward on impact (0-0.46s).
          if (h.age < 0.46) {
            const dk = h.age / 0.46, df = 1 - dk;
            for (const [ox, oy, rad] of [[-46, -12, 20], [44, -14, 19], [-24, -30, 17], [26, -32, 18], [0, -38, 19], [52, 4, 15]]) {
              px.puff(g.top, mx + ox * (0.65 + 0.62 * dk), fy + oy - dk * 18, rad * (0.85 + 0.3 * dk), 0xb8946a, 0.86 * df);
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Spit Up (v2 api.px)
    spitUp: {
      iceBall(g, x, y, r, rot, alpha) {
        // A body-sized spiky blue ice ball: a pale core and crystal spikes round it.
        for (let i = 0; i < 9; i++) {
          const a = rot + i * TAU / 9, L = r * (1.25 + (i % 2) * 0.25);
          g.top.poly([x + Math.cos(a - 0.3) * r * 0.7, y + Math.sin(a - 0.3) * r * 0.7, x + Math.cos(a) * L, y + Math.sin(a) * L, x + Math.cos(a + 0.3) * r * 0.7, y + Math.sin(a + 0.3) * r * 0.7]).fill({ color: 0x4a9ae0, alpha });
        }
        px.disc(g.top, x, y, r, 0x7ac8f8, alpha);
        px.disc(g.top, x - r * 0.25, y - r * 0.25, r * 0.5, 0xe8f8ff, alpha);
      },
      cast({ follow, angle = 0, windup = 0.7 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Three separate swallows: each a cream flash on the body and the dough-like sack in front growing a size; a blue puddle underfoot.
        live(Math.max(0.3, windup + 0.12), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 2, step = Math.min(2, Math.floor(t * 3)), ph = (t * 3) % 1;
          bandRing(g.top, at.x, fy, 34, 14, 0x2a6ab8, 0.5);
          if (t > 0.82) { this.iceBall(g, at.x + dir * 30, at.y, 10 + 16 * (t - 0.82) / 0.18, h.age * 8, 1); return; }
          const pulse = ph < 0.3 ? Math.sin(ph / 0.3 * Math.PI) : 0;
          if (pulse > 0) px.puff(g.top, at.x, at.y, 28, 0xfff4c8, 0.75 * pulse);
          const r = 12 + step * 6 + pulse * 4;
          px.disc(g.top, at.x + dir * 26, at.y + 4, r + 3, 0x6a4a20, 0.98);
          px.disc(g.top, at.x + dir * 26, at.y + 4, r, 0xf0dca0, 0.98);
          px.disc(g.top, at.x + dir * 22, at.y, r * 0.4, 0xfff8e0, 0.95);
        });
      },
      release({ follow }) {
        const at = follow?.(); if (!at) return;
        const fy = (at.footY ?? (at.y + 22)) + 2;
        live(4.5, (h, t, dt, g) => px.disc(g.top, at.x, fy, 22, 0x3a4048, 0.6 * (1 - t)));
      },
      projectile({ follow, angle = 0, life = 0.4 }) {
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          g.top.ellipse(Math.round(at.x), Math.round(at.y + 34), 26, 8).fill({ color: 0x1c4a7a, alpha: 0.45 });
          // A comet: a cone of pale ice trailing behind the spiky ball.
          if (h.px !== undefined) { const dx = at.x - h.px, dy = at.y - h.py, d = Math.hypot(dx, dy); if (d > 0.5) { h.ux = dx / d; h.uy = dy / d; } }
          h.px = at.x; h.py = at.y;
          if (h.ux !== undefined) { const nx = -h.uy, ny = h.ux; g.top.poly([at.x + nx * 22, at.y + ny * 22, at.x - h.ux * 90, at.y - h.uy * 90, at.x - nx * 22, at.y - ny * 22]).fill({ color: 0x9ed8ff, alpha: 0.7 }); }
          this.iceBall(g, at.x, at.y, 30, h.age * 8, 1);
        });
      },
      hit({ x, y, groundY }) {
        // A big blue ice-crystal cluster bursts up over the target, taller than it, and holds ~0.4 s before shattering.
        const fy = groundY + 6;
        live(1.3, (h, t, dt, g) => {
          const k = Math.min(1, h.age / 0.12) * (1 + Math.min(0.35, h.age * 0.5)), f = h.age < 0.95 ? 1 : 1 - (h.age - 0.95) / 0.35;
          for (const [ox, w, hh, lean] of [[-34, 18, 70, -14], [-14, 22, 104, -5], [6, 24, 122, 4], [26, 20, 92, 12], [42, 16, 64, 20]]) {
            const H = hh * k, bx = x + ox;
            g.top.poly([bx - w / 2 - 2, fy + 2, bx + lean - 1, fy - H - 4, bx + w / 2 + 2, fy + 2]).fill({ color: 0x1c4a7a, alpha: f });
            g.top.poly([bx - w / 2, fy, bx + lean, fy - H, bx + w / 2, fy]).fill({ color: 0x7ac8f8, alpha: f });
            g.top.poly([bx - w / 2 + 2, fy, bx + lean, fy - H + 4, bx, fy]).fill({ color: 0xe8f8ff, alpha: f });
          }
          if (h.age < 0.2) px.burst(g.top, x, y, 60, 12, 0x6ab8f0, 0xffffff, 0.95, h.seed);
        });
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 2.6;
          spawnP({ shape: 'shard', x: x + (rand() - 0.5) * 40, y: fy - 30, vx: Math.cos(a) * (90 + rand() * 120), vy: Math.sin(a) * 50, vz: 120 + rand() * 80, gravity: 440, size: 7, size1: 4, rot: a, vrot: 10,
            stops: [[0, [200, 236, 255], 0.98], [1, [90, 160, 220], 0]], add: false, life: 0.7 });
        }
        live(4.5, (h, t, dt, g) => { const f = 1 - t; px.disc(g.top, x - 20, groundY + 6, 26, 0x3a4048, 0.55 * f); px.disc(g.top, x + 22, groundY + 8, 20, 0x3a4048, 0.55 * f); });
      }
    },

    // ------------------------------------------------------------------ Protect (v2 api.px)
    protect: {
      release({ follow }) {
        // A saturated light-blue bell-jar dome (flat foot, straight sides, round top) loosely over the body, a white rim and a white glint; it fades out ~0.3 s.
        live(1.5, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 6, f = h.age < 1.2 ? 1 : 1 - (h.age - 1.2) / 0.3;
          const w = 50, top = fy - 118, pts = [at.x - w, fy];
          for (let i = 0; i <= 14; i++) { const a = Math.PI + (i / 14) * Math.PI; pts.push(at.x + Math.cos(a) * w, top + w + Math.sin(a) * w); }
          pts.push(at.x + w, fy);
          g.top.poly(pts).fill({ color: 0x48b0ff, alpha: 0.42 * f });
          for (let i = 0; i < 14; i++) {
            const a0 = Math.PI + (i / 14) * Math.PI, a1 = Math.PI + ((i + 1) / 14) * Math.PI;
            g.top.poly([at.x + Math.cos(a0) * w, top + w + Math.sin(a0) * w, at.x + Math.cos(a1) * w, top + w + Math.sin(a1) * w, at.x + Math.cos(a1) * (w - 4), top + w + Math.sin(a1) * (w - 4), at.x + Math.cos(a0) * (w - 4), top + w + Math.sin(a0) * (w - 4)]).fill({ color: 0xffffff, alpha: 0.9 * f });
          }
          g.top.rect(Math.round(at.x - w), Math.round(top + w), 4, Math.round(fy - top - w)).fill({ color: 0xffffff, alpha: 0.9 * f });
          g.top.rect(Math.round(at.x + w - 4), Math.round(top + w), 4, Math.round(fy - top - w)).fill({ color: 0xffffff, alpha: 0.9 * f });
          px.slash(g.top, at.x - 18, top + 34, 26, Math.PI * 1.25, 0.9, 5, 0xffffff, 0xffffff, 0.95 * f);
        });
      }
    },

    // ------------------------------------------------------------------ Substitute (v2 api.px)
    substitute: {
      doll(g, x, y, dir, alpha, phase = 1) {
        // An olive green round doll about the user's size, with a white belly, little ears and its own small HP bar.
        const col = phase < 1 ? 0x4a5a28 : 0x9ab048;
        px.disc(g.top, x, y - 30, 32, 0x4a5a20, alpha);
        px.disc(g.top, x, y - 30, 28, col, alpha);
        if (phase >= 1) {
          px.disc(g.top, x + dir * 3, y - 22, 14, 0xffffff, alpha);
          px.disc(g.top, x - 15, y - 58, 9, col, alpha); px.disc(g.top, x + 15, y - 58, 9, col, alpha);
          px.disc(g.top, x - 8, y - 38, 3, 0x202020, alpha); px.disc(g.top, x + 8, y - 38, 3, 0x202020, alpha);
          g.top.rect(Math.round(x - 20), Math.round(y - 76), 40, 5).fill({ color: 0x202020, alpha });
          g.top.rect(Math.round(x - 19), Math.round(y - 75), 38, 3).fill({ color: 0x40c060, alpha });
        }
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const at0 = follow?.(); if (!at0) return;
        const bx = at0.x, by = (at0.footY ?? (at0.y + 22));
        // The doll forms overlapping the user's front, then the two shuffle and swap: the doll slides behind, left where the user stood.
        live(8.0, (h, t, dt, g) => {
          const a = h.age, f = t < 0.95 ? 1 : 1 - (t - 0.95) / 0.05;
          const k = a < 0.5 ? 0 : Math.min(1, (a - 0.5) / 0.6), ke = k * k * (3 - 2 * k);
          const x = bx + dir * (34 - 90 * ke), y = by + Math.sin(ke * Math.PI) * -10;
          g.top.ellipse(Math.round(x), Math.round(by + 2), 26, 8).fill({ color: 0x24201c, alpha: 0.35 * f });
          if (a < 0.05) { px.disc(g.top, x, y - 26, 26, 0x3a2e20, 0.6); return; }
          this.doll(g, x, y, dir, f, a < 0.15 ? 0 : 1);
        });
      }
    },

    // ------------------------------------------------------------------ Double Team (v2 api.px)
    doubleTeam: {
      cast({ follow, windup = 0.08 }) {
        live(Math.max(0.08, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 3;
          g.under.ellipse(at.x, fy, 20 + 26 * t, (20 + 26 * t) * 0.46).stroke({ color: 0xffffff, width: 3.0, alpha: 0.92 });
        });
      },
      release({ follow }) {
        // Crisp white ground orbit ring on g.under beneath all 7 whirling bodies + subtle speed whoosh arcs + crisp converge glint.
        live(0.98, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 3;
          const spread = t < 0.14 ? t / 0.14 : t > 0.84 ? Math.max(0, (1 - t) / 0.16) : 1;
          const rx = 28 + 70 * spread, ry = rx * 0.48;
          // Crisp double white ground ring under the clones' feet.
          g.under.ellipse(at.x, fy, rx, ry).stroke({ color: 0x9ec8f0, width: 4.5, alpha: 0.45 * Math.min(1, spread + 0.3) });
          g.under.ellipse(at.x, fy, rx, ry).stroke({ color: 0xffffff, width: 2.6, alpha: 0.94 * Math.min(1, spread + 0.25) });
          g.under.ellipse(at.x, fy, rx * 0.56, ry * 0.56).stroke({ color: 0xe6f4ff, width: 1.6, alpha: 0.52 * spread });
          // Subtle rotary motion arcs tracing the whirling orbit path.
          if (spread > 0.35) {
            for (let k = 0; k < 3; k++) {
              const ang = h.age * 7.2 + k * (TAU / 3);
              const ax = at.x + Math.cos(ang) * rx * 0.92, ay = fy + Math.sin(ang) * ry * 0.92;
              const bx = at.x + Math.cos(ang - 0.42) * rx * 0.92, by = fy + Math.sin(ang - 0.42) * ry * 0.92;
              g.under.poly([bx, by, ax, ay]).stroke({ color: 0xd8f0ff, width: 2.4, alpha: 0.65 * spread });
            }
          }
          // Snap-back converge flash + icy-blue evasion shimmer when clones merge back into 1.
          if (t > 0.84) {
            const ef = Math.sin(((t - 0.84) / 0.16) * Math.PI);
            star4(g.add, at.x, at.y - 12, 26 * ef, 0xd8f4ff, 0.95 * ef);
            g.under.ellipse(at.x, fy, 34 + 34 * (t - 0.84) / 0.16, (34 + 34 * (t - 0.84) / 0.16) * 0.46).stroke({ color: 0xb8e4ff, width: 2.8, alpha: 0.85 * ef });
          }
        });
      }
    },

    // ------------------------------------------------------------------ Sing (v2 api.px)
    sing: {
      note(g, x, y, col, alpha, beamed) {
        // A big note glyph (about a quarter of a body), single or two beamed, white outline.
        const head = (hx, hy) => { px.disc(g.top, hx, hy, 9, 0xffffff, alpha); px.disc(g.top, hx, hy, 7, col, alpha); };
        head(x, y);
        g.top.rect(Math.round(x + 5), Math.round(y - 26), 4, 26).fill({ color: col, alpha });
        if (beamed) { head(x + 18, y - 4); g.top.rect(Math.round(x + 23), Math.round(y - 30), 4, 26).fill({ color: col, alpha }); g.top.rect(Math.round(x + 5), Math.round(y - 30), 22, 5).fill({ color: col, alpha }); }
        else g.top.rect(Math.round(x + 5), Math.round(y - 26), 12, 4).fill({ color: col, alpha });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s2 = Math.sin(angle);
        const notes = Array.from({ length: 9 }, (_, i) => ({ t0: Math.floor(i / 3) * 0.3 + (i % 3) * 0.06, sx: (rand() - 0.5) * 30, sy: (rand() - 0.5) * 30, vx: 60 + rand() * 60, vy: -30 + rand() * 80, wob: rand() * 6, col: i % 2 ? 0xf890c8 : 0x8ac8f8, beamed: i % 3 === 1 }));
        // Pinkish rings pulse at the feet; notes bubble out beside the user in little clusters, drift loosely outward and fade halfway.
        live(1.8, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 2, ph = (h.age % 0.3) / 0.3;
          bandRing(g.top, at.x, fy, 34 + 30 * ph, 5, Math.floor(h.age / 0.3) > 1 ? 0xffc8e4 : 0xffffff, 0.85 * (1 - ph));
          for (const n of notes) {
            const a = h.age - n.t0; if (a < 0 || a > 1.4) continue;
            const x = at.x + c * (30 + n.vx * a) + n.sx + Math.sin(a * 5 + n.wob) * 10, y = at.y - 26 + n.sy + n.vy * a * 0.5 + s2 * n.vx * a + Math.cos(a * 4 + n.wob) * 8;
            px.puff(g.add, x, y, 12, 0xf8c8e8, 0.25 * (1 - a / 1.4));
            this.note(g, x, y, n.col, 0.95 * (a < 1.0 ? 1 : 1 - (a - 1.0) / 0.4), n.beamed);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Follow Me (v2 api.px)
    followMe: {
      glove(g, x, y, sc, pose, alpha) {
        // A big white cartoon glove (about a body tall): pose 0 = finger up, 1 = finger curled in (beckon).
        const R = (rx, ry, rw, rh, c) => g.top.rect(Math.round(x + rx * sc), Math.round(y + ry * sc), Math.round(rw * sc), Math.round(rh * sc)).fill({ color: c, alpha });
        R(-13, -6, 26, 24, 0x5a6478); R(-11, -4, 22, 20, 0xffffff); R(-11, 12, 22, 4, 0xd8dce8);
        R(-15, 14, 30, 8, 0x5a6478); R(-13, 15, 26, 6, 0xf0f2f8);
        if (pose < 0.5) { R(-4, -26, 9, 22, 0x5a6478); R(-2, -24, 5, 20, 0xffffff); }
        else { R(-4, -14, 9, 10, 0x5a6478); R(-2, -12, 5, 8, 0xffffff); R(-10, -16, 9, 5, 0x5a6478); R(-8, -15, 6, 3, 0xffffff); }
      },
      release({ follow, foe }) {
        live(1.75, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const a = h.age, fy = (at.footY ?? (at.y + 22)) + 2, f = a < 1.45 ? 1 : 1 - (a - 1.45) / 0.3;
          // The spotlight from above.
          g.top.poly([at.x - 36, at.y - 360, at.x + 36, at.y - 360, at.x + 58, fy, at.x - 58, fy]).fill({ color: 0xfffbe8, alpha: 0.3 * f });
          // A big glove over the head: finger wags 0-0.55 s, then curls in and out (beckon) with motion lines; shrinks away at the end.
          const sc = 2.1 * (a < 1.45 ? 1 : Math.max(0.1, 1 - (a - 1.45) / 0.25));
          const gx = at.x + (a < 0.55 ? Math.sin(a * 22) * 10 : 0), gy = at.y - 92;
          const pose = a < 0.55 ? 0 : (Math.floor((a - 0.55) / 0.16) % 2);
          this.glove(g, gx, gy, sc, pose, f);
          if (a > 0.55 && a < 1.45) { const ph = ((a - 0.55) / 0.32) % 1; px.slash(g.top, gx, gy - 6, 40 + 6 * ph, -Math.PI / 2 + (Math.floor((a - 0.55) / 0.16) % 2 ? 0.5 : -0.5), 0.7, 7, 0xd8e4ff, 0xffffff, 0.85 * (1 - ph * 0.5)); }
          // Small white and red sparkles flicking beside the user.
          for (let k = 0; k < 4; k++) { const ph = (a * 3 + k * 0.25) % 1; star4(g.add, at.x + (k % 2 ? 34 : -34) + Math.sin(k * 7) * 8, at.y - 20 - ph * 30, 5 * (1 - ph), k % 2 ? 0xff5a5a : 0xffffff, 0.95 * f); }
          // Yellow "<" arrows pointing from the foe back to the user, marching toward the user.
          const fo = foe?.();
          if (fo && a > 0.6 && a < 1.5) {
            const d = Math.sign(at.x - fo.x) || -1;
            for (let k = 0; k < 10; k++) {
              const u = ((k + 0.5) / 10 + ((a * 1.2) % (1 / 10))) % 1, x = fo.x + (at.x - fo.x) * u, y = fo.y + (at.y - fo.y) * u;
              g.top.poly([x - d * 14, y - 17, x + d * 9, y, x - d * 14, y + 17, x - d * 5, y]).fill({ color: 0x6a4400, alpha: f });
              g.top.poly([x - d * 11, y - 13, x + d * 6, y, x - d * 11, y + 13, x - d * 5, y]).fill({ color: 0xfff6a0, alpha: f });
              g.top.poly([x - d * 8, y - 9, x + d * 3, y, x - d * 8, y + 9, x - d * 5, y]).fill({ color: 0xffd020, alpha: f });
            }
          }
          // A short full-screen white brightening as the glove leaves.
          if (a > 1.5 && a < 1.7) screenFlash(g, at.x, at.y, 0.35 * Math.sin((a - 1.5) / 0.2 * Math.PI));
        });
      }
    },

    // ------------------------------------------------------------------ Lock-On (v2 api.px)
    lockOn: {
      release({ follow, foe }) {
        live(1.5, (h, t, dt, g) => {
          const at = follow?.(), fo = foe?.(); if (!at) return;
          const a = h.age;
          if (a > 0.05 && a < 0.35) bandRing(g.top, at.x, at.y + 10, 50, 8, 0x4a9af0, 0.7);
          if (!fo) return;
          // Thin red lasers, a little apart at the user, meeting on the foe, trembling.
          if (a > 0.3 && a < 0.85) for (let k = -1; k <= 1; k++) {
            const sy = at.y + k * 10 + Math.sin(a * 40 + k) * 2;
            g.top.poly([at.x, sy - 1.5, fo.x, fo.y - 1, fo.x, fo.y + 1, at.x, sy + 1.5]).fill({ color: 0xff3a3a, alpha: 0.9 });
            g.top.poly([at.x, sy - 0.6, fo.x, fo.y - 0.4, fo.x, fo.y + 0.4, at.x, sy + 0.6]).fill({ color: 0xffffff, alpha: 0.95 });
          }
          // Grey arrows closing in, then the red triangle sight that stays.
          if (a > 0.9 && a < 1.15) {
            const k = (a - 0.9) / 0.25, R = 100 - 50 * k;
            for (let i = 0; i < 4; i++) { const ang = i * Math.PI / 2 + Math.PI / 4, x = fo.x + Math.cos(ang) * R, y = fo.y + Math.sin(ang) * R, ix = -Math.cos(ang), iy = -Math.sin(ang);
              g.top.poly([x + ix * 10, y + iy * 10, x - iy * 7, y + ix * 7, x + iy * 7, y - ix * 7]).fill({ color: 0x9a9aa2, alpha: 0.95 }); }
          }
          if (a >= 1.15) {
            const f = a < 1.35 ? 1 : 1 - (a - 1.35) / 0.15, R = 52;
            if (a < 1.2) px.puff(g.top, fo.x, fo.y, 30, 0xffffff, 0.8);
            const v = [0, 1, 2].map((i) => [fo.x + Math.cos(-Math.PI / 2 + i * TAU / 3) * R, fo.y + Math.sin(-Math.PI / 2 + i * TAU / 3) * R]);
            for (let i = 0; i < 3; i++) { const [ax, ay] = v[i], [bx, by] = v[(i + 1) % 3]; const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, nx = -dy / d * 2.5, ny = dx / d * 2.5; g.top.poly([ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny, ax - nx, ay - ny]).fill({ color: 0xe8282a, alpha: f }); }
            g.top.rect(Math.round(fo.x - 20), Math.round(fo.y - 1), 40, 2).fill({ color: 0xe8282a, alpha: f });
            g.top.rect(Math.round(fo.x - 1), Math.round(fo.y - 20), 2, 40).fill({ color: 0xe8282a, alpha: f });
          }
        });
      }
    },

    // ------------------------------------------------------------------ Metronome (v2 api.px)
    metronome: {
      cast({ follow, windup = 0.6 }) {
        // The finger wag: a raised finger rocking left-right over the head; then a big yellow starburst on the hand.
        live(Math.max(0.3, windup + 0.25), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const a = h.age, hx = at.x + Math.sin(a * 16) * 12, hy = at.y - 52;
          if (a < windup) {
            g.top.rect(Math.round(hx - 7), Math.round(hy - 2), 14, 12).fill({ color: 0x5a3a20, alpha: 0.95 });
            g.top.rect(Math.round(hx - 5), Math.round(hy), 10, 8).fill({ color: 0xf8e0b0, alpha: 0.95 });
            g.top.rect(Math.round(hx - 2), Math.round(hy - 16), 5, 16).fill({ color: 0x5a3a20, alpha: 0.95 });
            g.top.rect(Math.round(hx - 1), Math.round(hy - 15), 3, 14).fill({ color: 0xf8e0b0, alpha: 0.95 });
          }
          const b = a - (windup - 0.12);
          if (b > 0 && b < 0.37) {
            const k = Math.min(1, b / 0.08), fade = b < 0.12 ? 1 : 1 - (b - 0.12) / 0.25;
            spiky(g.top, at.x, at.y - 40, 50 * k, 12, b < 0.12 ? 0xffd030 : 0xc8a070, 0.95 * fade, 0.3);
            spiky(g.top, at.x, at.y - 40, 28 * k, 12, b < 0.12 ? 0xfffbe0 : 0xe8d0a0, 0.95 * fade, 0.5);
          }
        });
      },
      projectile({ follow, angle = 0, life = 0.6 }) {
        // The picked move fires big: a large fireball with a flame tail.
        comet(follow, 0xff5a1a, 0xffe060, { life, long: 120, wide: 26 });
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          spiky(g.top, at.x, at.y, 30, 9, 0xff6a1a, 0.95, h.age * 9);
          px.disc(g.top, at.x, at.y, 18, 0xffb030, 0.95);
          px.disc(g.top, at.x - 3, at.y - 3, 9, 0xfff6c0, 0.95);
        });
      },
      hit({ x, y }) {
        live(0.45, (h, t, dt, g) => {
          if (h.age < 0.08) screenFlash(g, x, y, 0.5);
          spiky(g.top, x, y, 60 * Math.min(1, h.age / 0.08), 11, 0xff5a1a, 0.95 * (1 - t), 0.2);
          spiky(g.top, x, y, 34 * Math.min(1, h.age / 0.08), 11, 0xffe070, 0.95 * (1 - t), 0.6);
        });
      }
    },

    // ------------------------------------------------------------------ Pain Split (v2 api.px)
    painSplit: {
      tube(g, ax, ay, bx, by, alpha) {
        const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
        const band = (w, c, o = 0) => g.top.poly([ax + nx * (w + o), ay + ny * (w + o), bx + nx * (w + o), by + ny * (w + o), bx - nx * (w - o), by - ny * (w - o), ax - nx * (w - o), ay - ny * (w - o)]).fill({ color: c, alpha });
        band(11, 0x3a0e60); band(9, 0x9a3ae0); band(3, 0xe0a8ff, -4);
      },
      release({ follow, foe }) {
        live(2.0, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const a = h.age, fo = foe?.();
          // Purple spikes out of the user's head while the tubes are out.
          if (a < 1.05) { spiky(g.top, at.x, at.y - 40, 30, 7, 0x6a1ab0, 0.95, 1.4); spiky(g.top, at.x, at.y - 40, 18, 7, 0xc070ff, 0.95, 1.6); }
          if (!fo || a < 0.25) return;
          const reach = Math.min(1, (a - 0.25) / 0.15), mx = (at.x + fo.x) / 2;
          if (a < 1.05) {
            // Two thick shaded purple pipes twisting round each other from the user to the foe, green blocks flowing along.
            for (const side of [-1, 1]) {
              let px0 = at.x, py0 = at.y;
              for (let i = 1; i <= 12; i++) {
                const u = i / 12 * reach, x = at.x + (fo.x - at.x) * u, y = at.y + (fo.y - at.y) * u + Math.sin(u * Math.PI) * 26 * side * Math.cos((a - 0.4) * 5);
                this.tube(g, px0, py0, x, y, 0.95); px0 = x; py0 = y;
              }
              if (reach >= 1) for (let k = 0; k < 3; k++) {
                const u = ((a * (side > 0 ? 0.8 : -0.8) + k / 3) % 1 + 1) % 1;
                const x = at.x + (fo.x - at.x) * u, y = at.y + (fo.y - at.y) * u + Math.sin(u * Math.PI) * 26 * side * Math.cos((a - 0.4) * 5);
                g.top.rect(Math.round(x - 5), Math.round(y - 5), 10, 10).fill({ color: 0x5ae06a, alpha: 0.95 });
              }
            }
          } else if (a < 1.3) {
            // The split: each half snaps back as a fat curled tube lying on its creature.
            const k = (a - 1.05) / 0.25;
            for (const [cx, cy, d] of [[at.x, at.y, Math.sign(mx - at.x) || 1], [fo.x, fo.y, Math.sign(mx - fo.x) || -1]]) {
              const len = 60 * (1 - k) + 20;
              let px0 = cx, py0 = cy - 10;
              for (let i = 1; i <= 6; i++) { const ang = i / 6 * Math.PI * 1.4, x = cx + d * Math.sin(ang) * len * 0.5, y = cy - 10 - Math.cos(ang) * 18 + i * 3; this.tube(g, px0, py0, x, y, 0.95 * (1 - k * 0.3)); px0 = x; py0 = y; }
            }
          }
          // Aftermath: both creatures tinted purple with a purple pool under each, held ~0.6 s then faded.
          if (a > 1.05) {
            const f = a < 1.7 ? 1 : 1 - (a - 1.7) / 0.3;
            for (const b of [at, fo]) {
              const fy = (b.footY ?? (b.y + 22)) + 2;
              g.top.ellipse(Math.round(b.x), Math.round(fy), 40, 13).fill({ color: 0x5a1a90, alpha: 0.75 * f });
              g.top.ellipse(Math.round(b.x), Math.round(fy - 1), 30, 8).fill({ color: 0x9a4ae0, alpha: 0.75 * f });
              g.add.ellipse(Math.round(b.x), Math.round(b.y - 6), 26, 30).fill({ color: 0x9a40e0, alpha: 0.4 * f });
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Perish Song (v2 api.px)
    perishSong: {
      digit(g, x, y, n, alpha) {
        // A count card: 3, 2 or 1 in white on a dark purple plate.
        g.top.rect(Math.round(x - 11), Math.round(y - 13), 22, 26).fill({ color: 0x4a2a6a, alpha });
        const seg = { a: [-5, -9, 10, 3], b: [3, -9, 3, 9], c: [3, -1, 3, 9], d: [-5, 7, 10, 3], e: [-5, -1, 3, 9], g: [-5, -1, 10, 3], v: [-1, -9, 3, 19] };
        const on = n === 3 ? 'abcdg' : n === 2 ? 'abged' : 'v';
        for (const k of on) { const [rx, ry, rw, rh] = seg[k]; g.top.rect(Math.round(x + rx), Math.round(y + ry), rw, rh).fill({ color: 0xffffff, alpha }); }
      },
      noteGlyph(g, x, y, alpha) {
        px.disc(g.top, x, y, 5, 0xffffff, alpha); px.disc(g.top, x, y, 3.5, 0x2a6ad0, alpha);
        g.top.rect(Math.round(x + 2), Math.round(y - 14), 2, 14).fill({ color: 0xffffff, alpha }); g.top.rect(Math.round(x + 2), Math.round(y - 14), 7, 3).fill({ color: 0xffffff, alpha });
      },
      release({ follow, foe }) {
        const notes = Array.from({ length: 10 }, (_, i) => ({ t0: 0.1 + i * 0.09, u: 0.15 + (i % 5) * 0.17, vx: (rand() - 0.5) * 70, vy: -30 - rand() * 40, w: rand() * 6 }));
        live(6.5, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const a = h.age, fo = foe?.();
          const band = (x1, y1, x2, y2, f) => {
            const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
            g.top.poly([x1 + nx * 14, y1 + ny * 14, x2 + nx * 14, y2 + ny * 14, x2 - nx * 14, y2 - ny * 14, x1 - nx * 14, y1 - ny * 14]).fill({ color: 0x1a4ab0, alpha: 0.95 * f });
            for (const l of [-7, 0, 7]) g.top.poly([x1 + nx * (l + 1), y1 + ny * (l + 1), x2 + nx * (l + 1), y2 + ny * (l + 1), x2 + nx * (l - 1), y2 + ny * (l - 1), x1 + nx * (l - 1), y1 + ny * (l - 1)]).fill({ color: 0xbfe0ff, alpha: 0.95 * f });
          };
          // 0-0.8 s: a wide striped blue staff ribbon waves from the mouth out to the foe.
          if (fo && a < 0.9) {
            // Out to the foe (0-0.3 s), held, then from 0.55 s the far end whips back over the head and the tail pulls into the ring.
            const reach = a < 0.55 ? Math.min(1, a / 0.3) : Math.max(0.05, 1 - (a - 0.55) / 0.3), lift = a < 0.55 ? 0 : Math.min(1, (a - 0.55) / 0.3);
            let x0 = at.x + 10, y0 = at.y - 20;
            for (let i = 1; i <= 14; i++) {
              const u = i / 14 * reach, x = at.x + 10 + (fo.x - at.x - 10) * u, y = at.y - 20 + (fo.y - at.y) * u + Math.sin(u * 10 - a * 10) * 14 - Math.sin(u * Math.PI * 0.5) * 90 * lift;
              band(x0, y0, x, y, 1); x0 = x; y0 = y;
            }
          }
          // 0.8-1.45 s: the tail whips back and coils as a striped swirl ring round the head; 1.45-1.75 s it slides down and wraps the body.
          if (a > 0.75 && a < 1.85) {
            const k = a < 1.45 ? 0 : Math.min(1, (a - 1.45) / 0.3), cy = at.y - 66 + 52 * k, rx = 34 - 6 * k, f = a < 1.75 ? 1 : 1 - (a - 1.75) / 0.1;
            const sp = a * 8, part = Math.min(1, (a - 0.75) / 0.2), n = Math.max(2, Math.round(18 * part)); let x0, y0;
            for (let i = 0; i <= n; i++) { const ang = sp + i / 18 * TAU, x = at.x + Math.cos(ang) * rx, y = cy + Math.sin(ang) * rx * 0.36; if (i) band(x0, y0, x, y, f); x0 = x; y0 = y; }
          }
          // Notes keep floating round the user's head through the aftermath.
          if (a > 0.9) for (let k = 0; k < 4; k++) { const ang = a * 1.6 + k * TAU / 4, f = a < 6.2 ? 1 : 1 - (a - 6.2) / 0.3; this.noteGlyph(g, at.x + Math.cos(ang) * 42, at.y - 50 + Math.sin(ang) * 12 + Math.sin(a * 3 + k) * 4, 0.9 * f); }
          // Notes scatter off the ribbon and drift round the field for over a second.
          if (fo) for (const n of notes) {
            const b = a - n.t0; if (b < 0 || b > 1.4) continue;
            const x = at.x + (fo.x - at.x) * n.u + n.vx * b + Math.sin(b * 4 + n.w) * 8, y = at.y - 20 + (fo.y - at.y) * n.u + n.vy * b;
            this.noteGlyph(g, x, y, 0.95 * (b < 1.0 ? 1 : 1 - (b - 1.0) / 0.4));
          }
          // The count cards over both heads tick 3, 2, 1 and stay up.
          if (a > 0.8) {
            const n = a < 2.6 ? 3 : a < 4.6 ? 2 : 1, f = a < 6.2 ? 1 : 1 - (a - 6.2) / 0.3;
            this.digit(g, at.x, at.y - 66, n, f); if (fo) this.digit(g, fo.x, fo.y - 66, n, f);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Splash (v2 api.px)
    splash: {
      release({ follow }) {
        // Three flopping hops (scene cue); each apex and landing throws a ring of blue droplets round the body,
        // and a blue puddle under the user grows with every landing and stays to the end.
        const hold = 1.6, lands = [1, 2, 3, 4].map((i) => hold * i / 4);
        live(3.2, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 2, a = h.age, f = a < 2.9 ? 1 : 1 - (a - 2.9) / 0.3;
          // A modest puddle about a body wide with a darker edge, there from the first landing to the end.
          if (a >= lands[0]) { const k = Math.min(1, (a - lands[0]) / 0.12), pr = 34 * k; g.top.ellipse(Math.round(at.x), Math.round(fy), pr + 4, (pr + 4) * 0.36).fill({ color: 0x1a4a98, alpha: 0.85 * f }); g.top.ellipse(Math.round(at.x), Math.round(fy - 1), pr, pr * 0.3).fill({ color: 0x4aa0f0, alpha: 0.8 * f }); }
          for (const land of lands) {
            const b = a - land; if (b < 0 || b > 0.32) continue;
            // A splash ring and a dense spray of 12 big droplets out and up round the body.
            bandRing(g.top, at.x, fy, 30 + 50 * (b / 0.32), 6, 0x9ad8ff, 0.85 * (1 - b / 0.32));
            for (let k = 0; k < 12; k++) { const ang = -Math.PI * 1.05 + (k / 11) * Math.PI * 1.1, sp = 150 + (k % 3) * 50; px.disc(g.top, at.x + Math.cos(ang) * (16 + b * sp), fy - 14 + Math.sin(ang) * (16 + b * sp) * 0.9 + b * b * 520, 5, k % 2 ? 0x3a8ae8 : 0x9ad8ff, 0.95 * (1 - b / 0.32)); }
          }
          // Droplets flicking off the body at each rise.
          for (const rise of [0, ...lands.slice(0, 3)]) {
            const b = a - rise - 0.04; if (b < 0 || b > 0.24) continue;
            for (let k = 0; k < 8; k++) { const ang = k / 8 * TAU, d = 22 + b * 110; px.disc(g.top, at.x + Math.cos(ang) * d, at.y - 30 + Math.sin(ang) * d * 0.7 + b * b * 300, 4, 0x6ab8f8, 0.95 * (1 - b / 0.24)); }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Supersonic (v2 api.px)
    supersonic: {
      release({ follow, foe, angle = 0 }) {
        const c = Math.cos(angle), s2 = Math.sin(angle);
        live(1.55, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fo = foe?.(), dist = fo ? Math.hypot(fo.x - at.x, fo.y - at.y) : 300;
          // A train of teal ")" arcs: one every 0.1 s for 0.8 s, each growing as it pushes out; they fade from the back.
          for (let k = 0; k < 9; k++) {
            const a = h.age - k * 0.1; if (a < 0) continue;
            const d = 20 + a * (dist / 0.9), grow = Math.min(1, d / dist), fade = h.age < 1.0 ? 1 : 1 - (h.age - 1.0) / 0.55 - (8 - k) * 0.06;
            if (fade <= 0 || d > dist + 40) continue;
            px.slash(g.top, at.x + c * d, at.y + s2 * d, 18 + 90 * grow, angle, 1.0, 6 + 4 * grow, 0x1ab8b0, 0xa8fff4, 0.95 * fade);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Yawn (v2 api.px)
    yawn: {
      zee(g, x, y, sz, alpha) {
        g.top.rect(Math.round(x - sz), Math.round(y - sz), Math.round(sz * 2), Math.round(sz * 0.5)).fill({ color: 0x5a1a8a, alpha });
        g.top.poly([x + sz, y - sz * 0.5, x + sz * 0.5, y - sz * 0.5, x - sz, y + sz * 0.5, x - sz * 0.5, y + sz * 0.5]).fill({ color: 0x5a1a8a, alpha });
        g.top.rect(Math.round(x - sz), Math.round(y + sz * 0.5), Math.round(sz * 2), Math.round(sz * 0.5)).fill({ color: 0x5a1a8a, alpha });
      },
      cast({ follow, angle = 0, windup = 0.5 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.2, windup), (h, t, dt, g) => { const at = follow?.(); if (at && t > 0.4) px.puff(g.top, at.x + dir * 20, at.y - 14, 10 + 10 * t, 0xc8a8f0, 0.85); });
      },
      // A hidden carrier shot takes the hit to the foe; the waves are drawn once from the release.
      projectile() {},
      release({ follow, foe, angle = 0 }) {
        const c = Math.cos(angle), s2 = Math.sin(angle);
        live(4.2, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fo = foe?.(), dist = fo ? Math.hypot(fo.x - at.x, fo.y - at.y) : 300;
          // Four lavender crescent waves 0.14 s apart grow from body size to several bodies tall, carrying big Zs, and sweep over and past the foe.
          for (let k = 0; k < 4; k++) {
            const b = h.age - k * 0.14; if (b < 0 || b > 1.4) continue;
            const d = 24 + b * (dist / 0.75), grow = Math.min(1.6, d / dist), fade = d < dist + 90 ? 1 : Math.max(0, 1 - (d - dist - 90) / 110);
            if (fade <= 0) continue;
            const x = at.x + c * d, y = at.y - 16 + s2 * d;
            px.slash(g.top, x, y, 34 + 190 * grow, angle, 1.05, 12 + 18 * grow, 0x9a70e0, 0xe8d8ff, 0.85 * fade);
            this.zee(g, x - c * 20, y - 20 - 30 * grow, 6 + 10 * grow, fade);
          }
          // Aftermath: one small Z bobbing over the foe's head for a few seconds.
          if (fo && h.age > 1.0) { const f = h.age < 3.9 ? Math.min(1, (h.age - 1.0) / 0.15) : 1 - (h.age - 3.9) / 0.3; this.zee(g, fo.x + 12, fo.y - 58 + Math.sin(h.age * 4) * 5, 7, f); }
        });
      }
    },

    // ------------------------------------------------------------------ Bullet Seed (pb-033, Grass G1)
    // Ref grass_BulletSeed_2.jpg: 5 brown acorn seeds (5th bigger) with bright-green tapered beam cones + sharp green
    // muzzle starbursts -> escalating green spiky hit bursts + crescent yellow-brown seed husks scattering onto ground!
    bulletSeed: {
      cast() { this._n = 0; this._hit = 0; },
      projectile({ follow, angle = 0, life = 0.22 }) {
        const k = (this._n = (this._n ?? 0) + 1);
        const big = k >= 5;
        const r = big ? 14 : 9.5;
        const c = Math.cos(angle), s2 = Math.sin(angle);
        const nx = -s2, ny = c;
        live(life + 0.06, (h, t, dt, g) => {
          const at = follow?.();
          if (at) { h.start ??= { x: at.x - c * 4, y: at.y }; h.head = at; } else { h.age = h.life; return; }
          const st = h.start, hd = h.head;
          // 1) Crisp 9-spike bright-green + white-core muzzle starburst on launch!
          if (h.age < 0.07) {
            const mf = 1 - h.age / 0.07;
            g.part?.('seeds','split-pod',1-mf,st.x,st.y,{rotation:angle,scale:.9,alpha:mf});
          const mr = (big ? 36 : 26) * (0.85 + 0.25 * (1 - mf));
            spiky(g.top, st.x + c * 10, st.y, mr, 9, 0x52e838, 0.96 * mf, k * 0.7);
            spiky(g.top, st.x + c * 10, st.y, mr * 0.48, 9, 0xf2ffe2, 0.98 * mf, k * 0.7 + 0.35);
          }
          // 2) Bright-green tapered conical energy beam tail (widest at seed, tapering to fine point at muzzle)!
          if (g.add) {
            g.add.poly([hd.x + nx * r * 1.15, hd.y + ny * r * 1.15, hd.x - nx * r * 1.15, hd.y - ny * r * 1.15, st.x, st.y])
              .fill({ color: 0x70f848, alpha: 0.34 });
          }
          g.top.poly([hd.x + nx * r * 0.76, hd.y + ny * r * 0.76, hd.x - nx * r * 0.76, hd.y - ny * r * 0.76, st.x, st.y])
            .fill({ color: 0x6ef040, alpha: 0.88 });
          g.top.poly([hd.x + nx * r * 0.32, hd.y + ny * r * 0.32, hd.x - nx * r * 0.32, hd.y - ny * r * 0.32, st.x, st.y])
            .fill({ color: 0xe6ffd0, alpha: 0.94 });
          // 3) Plump rounded dark-outlined brown acorn seed (acorn cap + pointed tip + warm highlight)!
          if (g.part?.('seeds','seed',(h.age*5)%1,hd.x,hd.y,{rotation:angle,scale:r/10})) return;
          const bodyPts = [];
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * TAU;
            const lx = Math.cos(a) * r * (Math.cos(a) > 0 ? 1.35 : 0.95);
            const ly = Math.sin(a) * r * 0.82;
            bodyPts.push(hd.x + c * lx + nx * ly, hd.y + s2 * lx + ny * ly);
          }
          g.top.poly(bodyPts).fill({ color: 0x8d5422, alpha: 1 }).stroke({ color: 0x2e1706, width: 2.2, alpha: 0.98 });
          // Darker acorn cap at tail half + light golden highlight along upper rim!
          g.top.poly([
            hd.x - c * r * 0.95, hd.y - s2 * r * 0.95,
            hd.x - c * r * 0.20 + nx * r * 0.76, hd.y - s2 * r * 0.20 + ny * r * 0.76,
            hd.x - c * r * 0.35, hd.y - s2 * r * 0.35,
            hd.x - c * r * 0.20 - nx * r * 0.76, hd.y - s2 * r * 0.20 - ny * r * 0.76
          ]).fill({ color: 0x563010, alpha: 0.96 });
          g.top.poly([
            hd.x - c * r * 0.1 + nx * r * 0.48, hd.y - s2 * r * 0.1 + ny * r * 0.48,
            hd.x + c * r * 0.85 + nx * r * 0.22, hd.y + s2 * r * 0.85 + ny * r * 0.22,
            hd.x + c * r * 0.65 + nx * r * 0.04, hd.y + s2 * r * 0.65 + ny * r * 0.04,
            hd.x - c * r * 0.1 + nx * r * 0.24, hd.y - s2 * r * 0.1 + ny * r * 0.24
          ]).fill({ color: 0xf6de9c, alpha: 0.94 });
        });
      },
      hit({ x, y, groundY }) {
        const k = (this._hit = ((this._hit ?? 0) % 5) + 1);
        const last = k === 5;
        const R = last ? 64 : (36 + k * 4);
        live(last ? 0.22 : 0.13, (h, t, dt, g) => {
          const f = 1 - t * 0.65;
          if (g.add) spiky(g.add, x, y, R * 1.18, 10, 0x76ff4c, 0.35 * f, k * 0.9);
          spiky(g.top, x, y, R, 10, 0x4ee632, 0.96 * f, k * 0.9);
          spiky(g.top, x, y, R * 0.46, 10, 0xf2ffe4, 0.98 * f, k * 0.9 + 0.45);
        });
        // Crescent yellow-brown seed husks arc outward and land cleanly on g.under (marks layer)!
        const fy = groundY + 6;
        for (let i = 0; i < 2; i++) {
          const ox = -18 - rand() * 58, oy = (rand() - 0.5) * 34, rot = rand() * TAU;
          live(0.95, (h, t, dt, g) => {
            const baseL = g.under ?? g.top;
            const u = Math.min(1, h.age / 0.16);
            const hx = x + ox * u;
            const hy = fy + oy - Math.sin(u * Math.PI) * 28;
            const f = h.age < 0.72 ? 1 : Math.max(0, 1 - (h.age - 0.72) / 0.23);
            const cc = Math.cos(rot), sn = Math.sin(rot);
            baseL.poly([
              hx - cc * 8, hy - sn * 8,
              hx + sn * 4.5, hy - cc * 4.5,
              hx + cc * 8, hy + sn * 8,
              hx + sn * 1.4, hy - cc * 1.4
            ]).fill({ color: 0xd0a44c, alpha: 0.96 * f }).stroke({ color: 0x4c3412, width: 1.4, alpha: 0.9 * f });
          });
        }
        for (let i = 0; i < (last ? 12 : 6); i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'px', x, y, vx: Math.cos(a) * (80 + rand() * 110), vy: Math.sin(a) * (60 + rand() * 80),
            vz: 60, gravity: 240, size: last ? 5 : 4, size1: 1.5, stops: [[0, [235, 255, 215], 0.98], [0.5, [96, 232, 64], 0.92], [1, [36, 128, 32], 0]], life: 0.28 });
        }
        if (last) {
          live(0.32, (h, t, dt, g) => {
            const baseL = g.under ?? g.top;
            px.puff(baseL, x, fy - 2, 16 + 8 * t, 0x8e7c64, 0.55 * (1 - t));
          });
        }
      }
    },

    // ------------------------------------------------------------------ Drum Beating (pb-074, Grass G1)
    // Ref grass_DrumBeating_2.jpg & _3.jpg: caster drums pulsing expanding mint-green ground oval rings on g.under while
    // 3 braided brown woody roots with tiny green leaf sprouts & kicking dirt flecks race across ground -> tips rear UP
    // diagonally -> slam DOWN with BLACK B&W impact frame -> coil tightly around foe -> retract leaving 8 dirt clods!
    drumBeating: {
      drawRootStrand(g, pts, w, alpha, sproutPhase = 0) {
        if (pts.length < 2 || alpha <= 0.02) return;
        for (let i = 1; i < pts.length; i++) {
          const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
          const dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy) || 1;
          const nx = -dy / d, ny = dx / d;
          g.poly([ax + nx * w, ay + ny * w, bx + nx * w, by + ny * w, bx - nx * w, by - ny * w, ax - nx * w, ay - ny * w])
            .fill({ color: 0x301b0a, alpha });
          g.poly([ax + nx * (w - 1.8), ay + ny * (w - 1.8), bx + nx * (w - 1.8), by + ny * (w - 1.8), bx - nx * (w - 2.2), by - ny * (w - 2.2), ax - nx * (w - 2.2), ay - ny * (w - 2.2)])
            .fill({ color: 0x8e5c2c, alpha });
          g.poly([ax + nx * (w - 2.2), ay + ny * (w - 2.2), bx + nx * (w - 2.2), by + ny * (w - 2.2), bx, by, ax, ay])
            .fill({ color: 0xb67e46, alpha: 0.72 * alpha });
          if ((i + sproutPhase) % 3 === 0) {
            const side = i % 2 ? -1 : 1;
            g.poly([bx, by + side * (w - 1), bx + dx * 0.25 + nx * side * (w + 6), by + dy * 0.25 + ny * side * (w + 6), bx + dx * 0.55 + nx * side * (w + 1), by + dy * 0.55 + ny * side * (w + 1)])
              .fill({ color: 0x5ce03c, alpha }).stroke({ color: 0x1e5c16, width: 1.2, alpha });
          }
        }
      },
      cast({ follow, foe = null, angle = 0, windup = 0.24 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        this._st = { dir, start: { x: at0.x + dir * 20, y: (at0.footY ?? (at0.y + 22)) + 2 }, hit: false };
        // Pulsing pale mint-green drum wave rings on g.under + subtle light-green pulse on caster!
        live(windup + 0.52, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          const beat = Math.floor(h.age / 0.18), ph = (h.age % 0.18) / 0.18;
          if (beat < 4) {
            ink(g,'hit-spark',ph,at.x+dir*18,fy-5,0xc1f69c,.62,0,1-ph);
          const rx = 34 + beat * 20 + 20 * ph, ry = rx * 0.42;
            baseL.ellipse(at.x, fy, rx, ry).stroke({ color: 0x9ce888, width: 2.8, alpha: 0.90 * (1 - ph) });
            baseL.ellipse(at.x, fy, rx * 0.82, ry * 0.82).stroke({ color: 0xe6ffd8, width: 1.6, alpha: 0.55 * (1 - ph) });
            if (ph < 0.35 && g.add) {
              g.add.ellipse(at.x, at.y - 6, 26, 28).fill({ color: 0xc2ffaa, alpha: 0.26 * (1 - ph / 0.35) });
            }
          }
          // Emergent braided root stub bursting from caster's feet during late windup!
          if (h.age >= 0.08 && h.age < windup + 0.02) {
            const p = Math.min(1, (h.age - 0.08) / Math.max(0.08, windup - 0.08));
            const sx = at.x + dir * 18, sy = fy;
            this._st.start = { x: sx, y: sy };
            const stubL = 18 + 44 * p;
            const early = rootRun(g, 'runner-s', p * 0.12, 0, sx + dir * 10, sy + 2, { flip: dir });
            if (early && p > 0.5) rootRun(g, 'runner-s', (p - 0.5) * 0.2, 0, sx + dir * 38, sy + 3, { flip: -dir });
            for (let r = 0; !early && r < 3; r++) {
              const pts = [];
              for (let i = 0; i <= 5; i++) {
                const u = i / 5;
                pts.push([sx + dir * stubL * u, sy + Math.sin(u * 8 + r * 2.1) * 7]);
              }
              this.drawRootStrand(baseL, pts, 5.2, 0.98, r);
            }
          }
        });
      },
      projectile({ follow, foe = null, angle = 0, life = 0.52 }) {
        const c = Math.cos(angle), s2 = Math.sin(angle);
        const dir = c >= 0 ? 1 : -1;
        live(life + 0.12, (h, t, dt, g) => {
          if (this._st?.hit) { h.age = h.life; return; }
          const at = follow?.();
          if (!at) { h.age = h.life; return; }
          const st = this._st?.start ?? (this._st ? (this._st.start = { x: at.x - c * 16, y: at.y + 18 }) : { x: at.x - c * 16, y: at.y + 18 });
          const hd = { x: at.x, y: st.y };
          const tn = foe?.();
          const distToFoe = tn ? Math.abs(tn.x - hd.x) : 999;
          const L = Math.hypot(hd.x - st.x, hd.y - st.y);
          // Rear root tips dramatically UPWARD diagonally just before slamming down (ref 2753ms)!
          const rear = distToFoe < 98 ? Math.min(1, (98 - distToFoe) / 56) : 0;
          const drawL = rear > 0.25 ? g.top : (g.under ?? g.top);
          // The root runs under the soil and lifts it stretch by stretch; its head breaks out in front of the target.
          const dash = 38, speed = Math.max(120, L / Math.max(0.05, h.age));
          let drawn = false;
          for (let d = 14, i = 0; d <= L; d += dash, i++) {
            drawn = rootRun(g, 'runner', (L - d) / speed, 0, st.x + c * d, st.y + s2 * d + (i % 2) * 3, { flip: i % 2 ? -1 : 1, scale: 1.25 }) || drawn;
          }
          if (drawn && rear > 0) briar(g, 'briar-m', rear, 0, hd.x, hd.y + s2 * L + 3, { flip: dir });
          for (let r = 0; !drawn && r < 3; r++) {
            const pts = [];
            for (let i = 0; i <= 12; i++) {
              const u = i / 12, d = L * u;
              const lift = u > 0.65 ? rear * Math.pow((u - 0.65) / 0.35, 1.4) * 86 : 0;
              const rx = st.x + c * d + (u > 0.65 ? dir * rear * (u - 0.65) * 32 : 0);
              const ry = st.y + s2 * d + Math.sin(u * 15 + r * 2.1) * (8 - 3 * rear) - lift;
              pts.push([rx, ry]);
            }
            this.drawRootStrand(drawL, pts, 5.6, 0.98, r);
          }
          if (Math.floor(h.age / 0.045) !== h.b) {
            h.b = Math.floor(h.age / 0.045);
            pebbles(hd.x, hd.y, 3, 28, [104, 72, 42], 0.35, 3.2);
          }
        });
      },
      hit({ x, y, groundY }) {
        if (this._st) this._st.hit = true;
        const st = this._st?.start ?? { x: x - 230, y: groundY + 4 };
        const fy = groundY + 4;
        // Merged straight thick root coiling tightly around foe (0.00-0.28s) then retracting cleanly (0.28-0.44s)!
        live(0.46, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const back = h.age < 0.28 ? 0 : Math.min(1, (h.age - 0.28) / 0.18);
          const ex = x + (st.x - x) * back, ey = fy + (st.y - fy) * back;
          const L = Math.hypot(x - st.x, fy - st.y), clumped = briar(g, 'briar-m', 1, back, x - 16, fy - 3, { layer: 'under' });
          if (clumped) {
            briar(g, 'briar-m', 1, back, x + 19, fy - 2, { layer: 'under', flip: -1 });
            briar(g, 'briar-s', h.age / 0.1, back, x - 3, fy + 12, { layer: 'top' });
            // Behind the blow the run sinks back from its head to its root.
            if (back < 1) for (let d = 14, i = 0; d <= L - 20; d += 38, i++) {
              rootRun(g, 'runner', 1, clamp01((back * 1.3 - (1 - d / L)) * 3), st.x + (x - st.x) * d / L, st.y + (fy - st.y) * d / L + (i % 2) * 3, { flip: i % 2 ? -1 : 1, scale: 1.25 });
            }
            return;
          }
          this.drawRootStrand(baseL, [[st.x, st.y], [ex, ey]], 7.0, 1, 1);
          if (back < 0.15) {
            const ca = 1 - back / 0.15;
            // Tightly wrapped brown root coil around foe + green leaves!
            baseL.ellipse(x, fy, 32, 14).stroke({ color: 0x361e0c, width: 7.5, alpha: 0.96 * ca });
            baseL.ellipse(x, fy, 32, 14).stroke({ color: 0x8e5c2c, width: 4.5, alpha: 0.96 * ca });
            g.top.ellipse(x, y + 6, 26, 10).stroke({ color: 0x361e0c, width: 6.5, alpha: 0.96 * ca });
            g.top.ellipse(x, y + 6, 26, 10).stroke({ color: 0x9c6834, width: 3.6, alpha: 0.96 * ca });
            for (let i = 0; i < 4; i++) {
              const a = i * 1.55 + 0.4;
              const lx = x + Math.cos(a) * 24, ly = y + Math.sin(a) * 10;
              g.top.poly([lx, ly, lx + 7, ly - 5, lx + 11, ly + 1, lx + 4, ly + 4]).fill({ color: 0x5ae03a, alpha: 0.96 * ca }).stroke({ color: 0x1e5a14, width: 1.2, alpha: 0.95 * ca });
            }
          }
        });
        // Persistent straight line of 8 churned dark grey-brown earth clods on g.under (revealed as root retracts)!
        live(2.8, (h, t, dt, g) => {
          if (h.age < 0.26) return;
          const baseL = g.under ?? g.top;
          const f = h.age < 2.4 ? 1 : Math.max(0, 1 - (h.age - 2.4) / 0.4);
          for (let i = 0; i < 8; i++) {
            const u = (i + 0.5) / 8;
            const cx = st.x + (x - st.x) * u, cy = st.y + (fy - st.y) * u;
            if (rootRun(g, 'runner-s', 1, 1, cx, cy + (i % 2) * 3, { flip: i % 2 ? -1 : 1, alpha: f })) continue;
            baseL.ellipse(cx, cy, 10.5, 5.2).fill({ color: 0x2c241e, alpha: 0.90 * f });
            baseL.rect(Math.round(cx - 7), Math.round(cy - 6), 5, 4).fill({ color: 0x5a4a3c, alpha: 0.92 * f });
            baseL.rect(Math.round(cx + 2), Math.round(cy - 5), 5, 4).fill({ color: 0x6e5c4a, alpha: 0.92 * f });
          }
        });
        pebbles(x, fy, 10, 44, [96, 68, 44], 0.42, 3.6);
      }
    },

    // ------------------------------------------------------------------ Energy Ball (pb-083, Grass G1 R2)
    // Ref grass_EnergyBall_2.jpg: glossy crisp-outlined emerald orb with bold dark-green rotating meridian swirl + white
    // shine gathers in pale green-white glow -> smooth mid-air glide with white sparkles & shadow -> DIRECT bold spiky
    // emerald-white starburst flash + chunky jagged emerald splash droplets & radiating spark streaks (NO HS cut-in)!
    energyBall: {
      drawOrb(g, x, y, r, spin, alpha) {
        if (g.part?.('grove', 'bud-core', (spin / TAU) % 1, x, y,
          {scale: r / 16, alpha})) return;
        if (alpha <= 0.02) return;
        if (g.add) {
          g.add.circle(x, y, r * 1.55).fill({ color: 0x76f864, alpha: 0.22 * alpha });
        }
        // Crisp dark-forest outline + saturated emerald core + contrasting rotating swirl stripe + bright white specular!
        g.top.circle(x, y, r + 2.4).fill({ color: 0x0c3c10, alpha });
        g.top.circle(x, y, r - 0.4).fill({ color: 0x26b432, alpha });
        g.top.circle(x - r * 0.14, y - r * 0.14, r * 0.70).fill({ color: 0x5ef058, alpha: 0.85 * alpha });
        const a0 = spin;
        const pts = [];
        for (let i = 0; i <= 6; i++) {
          const u = (i / 6) * 2 - 1;
          const bend = Math.sin(a0) * r * 0.56 * (1 - u * u);
          pts.push(x + bend + u * r * 0.22, y + u * r * 0.88);
        }
        for (let i = 6; i >= 0; i--) {
          const u = (i / 6) * 2 - 1;
          const bend = Math.sin(a0) * r * 0.56 * (1 - u * u) + r * 0.30 * (1 - 0.35 * Math.abs(u));
          pts.push(x + bend + u * r * 0.22, y + u * r * 0.88);
        }
        g.top.poly(pts).fill({ color: 0x0f5614, alpha: 0.92 * alpha });
        g.top.ellipse(x - r * 0.34, y - r * 0.36, r * 0.28, r * 0.20).fill({ color: 0xffffff, alpha: 0.98 * alpha });
      },
      cast({ follow, angle = 0, windup = 0.30 }) {
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const charge = Math.max(0.18, windup);
        // A short shrinking muzzle afterimage bridges the last charge frame and the live shot.
        live(charge + 0.068, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const tail = Math.max(0, (h.age - charge) / 0.068);
          const bx = at.x + dx * (32 + 9 * tail), by = at.y - 6 + dy * (18 + 9 * tail);
          if (tail > 0) {
            this.drawOrb(g, bx, by, 22 * (1 - tail), charge * 7, 1 - tail);
            return;
          }
          t = Math.min(1, h.age / charge);
          const r = 9 + 14 * t;
          const pulse = 0.85 + 0.15 * Math.sin(h.age * 46);
          if (g.add) {
            g.add.ellipse(at.x, at.y - 4, 28, 30).fill({ color: 0xd8ffd0, alpha: 0.30 * pulse });
            g.add.circle(bx, by, r * 2.2 * pulse).fill({ color: 0x98ff8a, alpha: 0.24 });
          }
          for (let k = 0; k < 3; k++) {
            const a = h.age * 8 + k * 2.1;
            star4(g.top, bx + Math.cos(a) * (r + 10), by + Math.sin(a) * (r + 8), 3.6, 0xf2ffe8, 0.92);
          }
          this.drawOrb(g, bx, by, r, h.age * 7, 0.98);
        });
      },
      projectile({ follow, angle = 0, life = 0.65 }) {
        const c = Math.cos(angle), s2 = Math.sin(angle);
        const nx = -s2, ny = c;
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const baseL = g.under ?? g.top;
          baseL.ellipse(at.x, at.y + 30, 14, 5).fill({ color: 0x16241a, alpha: 0.44 });
          g.top.poly([at.x + nx * 7, at.y + ny * 7, at.x - nx * 7, at.y - ny * 7, at.x - c * 46, at.y - s2 * 46])
            .fill({ color: 0x8ef878, alpha: 0.64 });
          for (let k = 0; k < 4; k++) {
            star4(g.top, at.x - c * (14 + k * 12) + Math.sin(h.age * 24 + k * 2.1) * 7, at.y - s2 * (14 + k * 12) + Math.cos(h.age * 21 + k) * 6, 4.2, 0xf4fff0, 0.96);
          }
          this.drawOrb(g, at.x, at.y, 21, h.age * 10, 1);
        });
      },
      hit({ x, y }) {
        // Bold bright emerald-white spiky core starburst (0.00-0.18s) -> chunky jagged green splash shards & spark streaks (0.12-0.46s)!
        const droplets = Array.from({ length: 14 }, (_, i) => ({
          ang: (i / 14) * TAU + (i % 2 ? 0.14 : -0.09),
          spd: 95 + (i % 4) * 32,
          sz: 7 + (i % 3) * 3.5,
          bright: i % 3 === 0
        }));
        live(0.46, (h, t, dt, g) => {
          const f = 1 - t;
          // 1) Prominent white-yellow-green spiky core starburst right on contact (ref 3203ms-3304ms)!
          if (h.age < 0.22) {
            const bf = 1 - h.age / 0.22;
            const sc = 0.78 + 0.45 * Math.sin((1 - bf) * Math.PI * 0.6);
            if (g.add) g.add.circle(x, y, 52 * sc).fill({ color: 0xe6ffd8, alpha: 0.44 * bf });
            spiky(g.top, x, y, 58 * sc, 11, 0x3ee036, 0.98 * bf, 0.4 + h.age * 2);
            spiky(g.top, x, y, 36 * sc, 11, 0xb8ff88, 0.98 * bf, 0.7 + h.age * 2);
            spiky(g.top, x, y, 22 * sc, 11, 0xffffff, 0.98 * bf, 1.0);
          }
          // 2) Chunky outward-spraying jagged emerald energy droplets + crisp radial spark dashes (ref 3459ms-3705ms)!
          for (const d of droplets) {
            const dist = 14 + d.spd * t;
            const ca = Math.cos(d.ang), sa = Math.sin(d.ang);
            const nx = -sa, ny = ca;
            const px0 = x + ca * dist, py0 = y + sa * dist;
            const len = d.sz * (1.4 - 0.5 * t);
            const wid = d.sz * 0.48 * (1 - 0.35 * t);
            g.top.poly([
              px0 + ca * len, py0 + sa * len,
              px0 + nx * wid, py0 + ny * wid,
              px0 - ca * len * 0.65, py0 - sa * len * 0.65,
              px0 - nx * wid, py0 - ny * wid
            ]).fill({ color: d.bright ? 0xd8ffbe : 0x3ad834, alpha: 0.96 * f })
              .stroke({ color: 0x105414, width: 1.5, alpha: 0.90 * f });
          }
          for (let i = 0; i < 12; i++) {
            const ang = (i / 12) * TAU + 0.24;
            const r0 = 22 + 54 * t;
            const ca = Math.cos(ang), sa = Math.sin(ang);
            g.top.moveTo(x + ca * r0, y + sa * r0).lineTo(x + ca * (r0 + 18), y + sa * (r0 + 18))
              .stroke({ color: i % 2 ? 0xf2ffe4 : 0x5ef04a, width: 3.0, alpha: 0.94 * f });
          }
        });
        for (let i = 0; i < 16; i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'px', x, y, vx: Math.cos(a) * (105 + rand() * 145), vy: Math.sin(a) * (85 + rand() * 115),
            size: 6, size1: 2, stops: [[0, [246, 255, 236], 0.98], [0.45, [76, 236, 62], 0.95], [1, [20, 110, 24], 0]], life: 0.38 });
        }
      }
    },

    // ------------------------------------------------------------------ Frenzy Plant (pb-115, Grass G1)
    // Ref grass_FrenzyPlant_2.jpg & _3.jpg: caster crouches low with grey-violet shockwave oval on g.under + dark soil
    // pebble line racing to foe -> 4 gnarled thorny dark-outlined brown roots erupt from toothed dark ground craters
    // whipping inward -> final 5th beat: central giant trunk rockets skyward with WHITE HS, green burst & high launch!
    frenzyPlant: {
      drawTrunk(g, x, baseY, height, bend, whip, alpha, part) {
        if (height < 6 || alpha <= 0.02) return;
        const L = [], R = [], L2 = [], R2 = [], n = 9;
        for (let i = 0; i <= n; i++) {
          const u = i / n;
          const w = (18 * (1 - u * 0.82) + 3);
          const cx = x + bend * Math.sin(u * 2.3) * 32 * u + whip * u * u * 28;
          const cy = baseY - height * u;
          L.push(cx - w, cy); R.unshift(cx + w, cy);
          L2.push(cx - w * 0.78, cy); R2.unshift(cx + w * 0.35, cy);
        }
        g.poly([...L, ...R]).fill({ color: 0x261408, alpha });
        g.poly([...L2, ...R2]).fill({ color: 0x8e5628, alpha });
        // Bark highlight strip & gnarly thorns along both sides!
        for (let k = 1; k <= 4; k++) {
          const u = k * 0.19;
          const w = 18 * (1 - u * 0.82) + 3;
          const cx = x + bend * Math.sin(u * 2.3) * 32 * u + whip * u * u * 28;
          const cy = baseY - height * u;
          const side = k % 2 ? 1 : -1;
          if (part?.('foliage', 'thorn', 0, cx + side * w, cy,
            {rotation: side > 0 ? -0.45 : Math.PI + 0.45, scale: 0.95, alpha})) continue;
          g.poly([cx + side * (w - 2), cy + 3, cx + side * (w + 11), cy - 5, cx + side * (w - 2), cy - 6])
            .fill({ color: 0x4c2810, alpha }).stroke({ color: 0x221006, width: 1.2, alpha });
          g.ellipse(cx + bend * 4, cy, 4.5, 3).fill({ color: 0x46240c, alpha: 0.85 * alpha });
        }
        // Hooked sharp tip!
        const tx = x + bend * Math.sin(2.3) * 32 + whip * 28, ty = baseY - height;
        g.poly([tx - 4, ty + 4, tx + bend * 18, ty - 14, tx + bend * 25, ty + 2, tx + bend * 10, ty + 2])
          .fill({ color: 0x623614, alpha }).stroke({ color: 0x261408, width: 1.6, alpha });
      },
      cast({ follow, foe = null, windup = 0.22 }) {
        const at0 = follow?.(), fo0 = foe?.();
        this._busy = false; this._roots = []; this._final = null; this._clock = 0;
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.() ?? at0; if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          baseL.ellipse(at.x, fy, 36 + 18 * t, 15 + 7 * t).stroke({ color: 0x4e3e58, width: 4.5, alpha: 0.88 * (1 - t * 0.7) });
          if (fo0) {
            const ex = fo0.x, ey = (fo0.footY ?? (fo0.y + 22)) + 2;
            const cnt = Math.floor(t * 10);
            for (let i = 0; i < cnt; i++) {
              const u = (i + 0.5) / 10;
              if (rootRun(g, 'runner-s', (t * 10 - i) * 0.05, 0, at.x + (ex - at.x) * u, fy + (ey - fy) * u + (i % 2) * 4, { flip: i % 2 ? -1 : 1, scale: 0.8 })) continue;
              baseL.rect(Math.round(at.x + (ex - at.x) * u - 3), Math.round(fy + (ey - fy) * u - 2), 6, 4).fill({ color: 0x362e32, alpha: 0.88 });
            }
          }
        });
      },
      release({ follow, foe }) {
        if (this._busy) return;
        this._busy = true; this._roots = []; this._clock = 0; this._final = null;
        const at0 = follow?.(), fo0 = foe?.(); if (!at0 || !fo0) { this._busy = false; return; }
        const sx = at0.x, sy = (at0.footY ?? (at0.y + 22)) + 2, ex = fo0.x, ey = (fo0.footY ?? (fo0.y + 22)) + 2;
        live(2.6, (h, t, dt, g) => {
          this._clock = h.age;
          if (h.age > h.life - 0.05) this._busy = false;
          const baseL = g.under ?? g.top;
          const fade = h.age < 2.2 ? 1 : Math.max(0, 1 - (h.age - 2.2) / 0.4);
          // Ground pebble conduction line on g.under!
          for (let i = 0; i < 10; i++) {
            const u = (i + 0.5) / 10;
            if (rootRun(g, 'runner-s', 1, clamp01((h.age - 0.5) * 2 - (1 - u) * 0.6), sx + (ex - sx) * u, sy + (ey - sy) * u + (i % 2) * 4, { flip: i % 2 ? -1 : 1, scale: 0.8, alpha: fade })) continue;
            baseL.rect(Math.round(sx + (ex - sx) * u - 3), Math.round(sy + (ey - sy) * u - 2), 6, 4).fill({ color: 0x362e32, alpha: 0.82 * fade });
          }
          const fin = this._final;
          const retract = fin == null ? 0 : Math.max(0, Math.min(1, (h.age - fin - 0.36) / 0.24));
          // Each clump breaks out where it hits and snaps in the wind-down; the last blow throws the giant one up in the middle.
          let clumps = 0;
          for (const r of [...this._roots].sort((a, b) => a.y - b.y)) {
            const a = h.age - r.born, giant = r.mid && fin != null;
            if (a < 0) continue;
            const sway = a < 0.24 ? Math.sin((a / 0.24) * Math.PI) * 0.1 * r.bend : 0;
            const drawn = giant
              ? [-1, 1, 0].every(side => briar(g, 'briar-l', (h.age - fin) / 0.12, retract, r.x + side * 46, r.y + (side ? 1 : 6), { flip: side || r.bend, alpha: fade, scale: side ? 1.35 : 2 }))
              : briar(g, 'briar-l', a / 0.13, retract, r.x, r.y + 3, { flip: r.bend, rotation: sway, scale: r.h > 120 ? 1.5 : 1.35, alpha: fade });
            if (!drawn) break;
            clumps++;
            if (a < 0.22) px.puff(baseL, r.x, r.y - 4, 18 + 8 * (a / 0.22), 0x9a8a72, 0.7 * (1 - a / 0.22));
          }
          // Dark toothed ground craters cleanly on g.under!
          if (!clumps) for (const r of this._roots) {
            const cf = retract < 1 ? 1 : Math.max(0.32, 1 - (h.age - fin - 0.60) / 1.4) * fade;
            baseL.poly([r.x - 28, r.y, r.x - 16, r.y - 8, r.x - 6, r.y - 2, r.x + 4, r.y - 9, r.x + 16, r.y - 2, r.x + 28, r.y, r.x + 14, r.y + 9, r.x - 14, r.y + 9])
              .fill({ color: 0x1e1818, alpha: 0.92 * cf });
          }
          // Thorny brown woody trunks erupting & whipping inward; giant central trunk skyrockets on final beat!
          if (!clumps) for (const r of this._roots) {
            const a = h.age - r.born; if (a < 0) continue;
            const up = Math.min(1, a / 0.11);
            const shoot = r.mid && fin != null ? Math.min(1, Math.max(0, (h.age - fin) / 0.09)) : 0;
            const ht = (r.h + shoot * 112) * up * (1 - retract);
            const whip = Math.sin(a * 9 + r.bend) * 0.45 + (a < 0.22 ? Math.sin((a / 0.22) * Math.PI) * 1.15 : 0);
            if (ht > 6) this.drawTrunk(g.top, r.x, r.y, ht, r.bend, whip * r.bend, 1, g.part);
            if (a < 0.22) px.puff(baseL, r.x, r.y - 4, 18 + 8 * (a / 0.22), 0x82788e, 0.56 * (1 - a / 0.22));
          }
          // Final burst bright-green spiky starburst + dust cloud!
          if (fin != null && h.age - fin < 0.24) {
            const fp = (h.age - fin) / 0.24;
            const sy0 = ey - 62 - Math.min(1, fp * 2.2) * 58;
            spiky(g.top, ex, sy0, 46, 10, 0x52e838, 0.96 * (1 - fp), 1.1);
            spiky(g.top, ex, sy0, 22, 10, 0xf2ffe4, 0.98 * (1 - fp), 1.4);
            px.puff(baseL, ex, ey - 8, 28 + 14 * fp, 0x7e7488, 0.62 * (1 - fp));
          }
        });
      },
      projectile() {},
      hit({ x, groundY, final }) {
        const k = (this._roots ?? (this._roots = [])).length;
        const fy = groundY + 4;
        const offs = [[0, 0, 1], [-32, 6, -1], [30, -6, 1], [-12, 10, -1]];
        if (final) {
          if (this._final == null) this._final = this._clock ?? 0;
          pebbles(x, fy, 12, 56, [74, 56, 44], 0.45, 4);
          return;
        }
        if (k < 4) {
          this._roots.push({ x: x + offs[k][0], y: fy + offs[k][1], h: 108 + (k % 2) * 24, bend: offs[k][2], born: this._clock ?? 0, mid: k === 0 });
          pebbles(x + offs[k][0], fy + offs[k][1], 6, 36, [70, 58, 52], 0.35, 3);
        }
      }
    },

    // ------------------------------------------------------------------ Giga Drain (pb-120, Grass G1)
    // Ref grass_GigaDrain_2.jpg: caster stands steady; a wavy undulating ribbon of luminous white-cored mint-green orbs
    // streams FROM foe BACK TO caster across 4 soft yellow-green drain pulses with tiny chest absorption sparkles (NO fake '+')!
    gigaDrain: {
      release({ follow, foe }) {
        if (this._busy) return;
        this._busy = true;
        const motes = Array.from({ length: 26 }, (_, i) => ({
          t0: (i / 26) * 0.68,
          amp: (i % 2 ? 1 : -1) * (16 + (i % 4) * 7),
          freq: 5.5 + (i % 3) * 1.4,
          phase: rand() * TAU,
          r: 2.8 + (i % 3) * 1.5,
          sp: 0.34 + (i % 4) * 0.04
        }));
        live(1.12, (h, t, dt, g) => {
          if (h.age > h.life - 0.05) this._busy = false;
          const at = follow?.(), fo = foe?.(); if (!at || !fo) return;
          for (const m of motes) {
            const u = (h.age - m.t0) / m.sp;
            if (u < 0 || u > 1) continue;
            const env = Math.sin(u * Math.PI);
            const x = fo.x + (at.x - fo.x) * u;
            const y = (fo.y - 6) + ((at.y - 8) - (fo.y - 6)) * u + Math.sin(u * m.freq + m.phase) * m.amp * env;
            // Crisp mint-green halo on g.top (true mint-green even on warm orange floors, NO yellow additive wash)!
            const direction = Math.atan2(at.y - fo.y, at.x - fo.x);
            if (!g.part?.('grove', 'sap', 0, x, y, {rotation: direction, scale: m.r * 0.13, alpha: env})) {
              g.top.circle(x, y, m.r * 2.15).fill({ color: 0x58e85c, alpha: 0.34 * env });
              g.top.circle(x, y, m.r * 1.32).fill({ color: 0x9cf892, alpha: 0.78 * env });
              g.top.circle(x, y, m.r * 0.76).fill({ color: 0xf4fff2, alpha: 0.98 * env });
            }
            // Subtle white-green chest absorption spark on caster as orbs enter!
            if (u > 0.88 && u < 0.98) {
              star4(g.top, at.x + Math.sin(m.phase) * 8, at.y - 8 + Math.cos(m.phase) * 6, 5.5, 0xe8ffd8, 0.92);
            }
          }
          // Subtle pale-green wisps bubbling off foe while draining!
          if (h.age < 0.82) {
            for (let k = 0; k < 3; k++) {
              const a = h.age * 7 + k * 2.1;
              const bx = fo.x + Math.cos(a) * 22, by = fo.y - 6 + Math.sin(a) * 16;
              g.top.circle(bx, by, 3.0).fill({ color: 0xe6ffd8, alpha: 0.85 });
            }
          }
          if (Math.floor(h.age / 0.18) !== h.b && h.age < 0.85) {
            h.b = Math.floor(h.age / 0.18);
            pebbles(fo.x, (fo.footY ?? (fo.y + 22)) - 2, 2, 22, [34, 126, 44], 0.42, 2.4);
          }
        });
      },
      projectile() {},
      hit({ x, y }) {
        // Soft translucent yellow-green drain shimmer over foe (NO opaque solid circle!).
        live(0.14, (h, t, dt, g) => {
          const f = 1 - t;
          if (g.add) g.add.ellipse(x, y - 4, 28, 30).fill({ color: 0xd8ffa8, alpha: 0.38 * f });
          star4(g.top, x + (rand() - 0.5) * 20, y - 10 + (rand() - 0.5) * 16, 6, 0xf2ffe0, 0.90 * f);
        });
      }
    },

    // ------------------------------------------------------------------ Grassy Glide (pb-122, Grass G1 R2)
    // Ref grass_GrassyGlide_2.jpg: shaggy ragged organic grass turf grows cleanly on g.under ahead of skating caster ->
    // stops cleanly in front of target -> bold curved overhead emerald leaf-blade crescent slash sweeps down across target
    // (0.40s-0.55s) RIGHT into BLACK B&W impact frame (0.60s) -> bright emerald follow-through & scattering grass blades!
    grassyGlide: {
      drawOverheadArc(g, cx, cy, dir, prog, alpha) {
        if (alpha <= 0.02) return;
        // Bold curved overhead-to-downward emerald crescent blade sweeping from above caster's head across target (ref 2643ms-2810ms)!
        const rOut = 58, rIn = 34;
        const aStart = dir > 0 ? (-2.25 + prog * 0.45) : (Math.PI + 2.25 - prog * 0.45);
        const aSpan = (0.75 + prog * 1.45) * dir;
        const steps = 10;
        const outer = [], inner = [], mid = [];
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const a = aStart + aSpan * u;
          const taper = Math.sin(u * Math.PI);
          const ro = rOut + taper * 12;
          const ri = rIn + (1 - taper) * 14;
          outer.push(cx + Math.cos(a) * ro, cy + Math.sin(a) * ro * 0.88);
          inner.unshift(cx + Math.cos(a) * ri, cy + Math.sin(a) * ri * 0.88);
          mid.push(cx + Math.cos(a) * (ro - 5), cy + Math.sin(a) * (ro - 5) * 0.88);
        }
        g.top.poly([...outer, ...inner]).fill({ color: 0x26b834, alpha: 0.94 * alpha }).stroke({ color: 0x105c18, width: 2.2, alpha: 0.92 * alpha });
        // Crisp bright white-lime leading cutting edge along outer crescent!
        for (let i = 0; i < steps; i++) {
          g.top.moveTo(outer[i * 2], outer[i * 2 + 1]).lineTo(outer[(i + 1) * 2], outer[(i + 1) * 2 + 1])
            .stroke({ color: 0xf0ffe8, width: 3.4, alpha: 0.98 * alpha });
        }
        if (g.add) {
          g.add.poly([...outer, ...inner]).fill({ color: 0x8eff7c, alpha: 0.28 * alpha });
        }
      },
      release({ follow, foe, angle = 0 }) {
        const c = Math.cos(angle), s2 = Math.sin(angle);
        const dir = c >= 0 ? 1 : -1;
        this._hit = false;
        this._dir = dir;
        live(3.6, (h, t, dt, g) => {
          const at = follow?.(), fo = foe?.();
          const baseL = g.under ?? g.top;
          if (at) {
            h.sx ??= at.x - c * 24;
            h.sy ??= (at.footY ?? (at.y + 22)) + 2;
            const lim = fo ? Math.hypot(fo.x - h.sx, fo.y - h.sy) + 22 : 9999;
            h.len = Math.max(h.len ?? 44, Math.min(lim, Math.hypot(at.x - h.sx, at.y - h.sy) + 64));
          }
          if (h.sx === undefined) return;
          const f = h.age < 3.1 ? 1 : Math.max(0, 1 - (h.age - 3.1) / 0.5);
          const L = h.len, sx = h.sx, sy = h.sy, ex = sx + c * L, ey = sy + s2 * L;
          // Shaggy, ragged, organic multi-layered grass turf strictly on g.under (NO barcode vertical stripes!).
          const segs = Math.max(4, Math.floor(L / 18));
          const topEdge = [], botEdge = [];
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const px0 = sx + c * L * u, py0 = sy + s2 * L * u;
            const jagTop = -12 - ((i * 17) % 5) - Math.sin(i * 2.3) * 3;
            const jagBot = 10 + ((i * 13) % 5) + Math.cos(i * 1.9) * 2.5;
            topEdge.push(px0, py0 + jagTop);
            botEdge.unshift(px0, py0 + jagBot);
          }
          baseL.poly([...topEdge, ...botEdge]).fill({ color: 0x267e24, alpha: 0.92 * f });
          // Overlapping organic slanted grass blade clusters in 3 lush shades!
          const tufts = Math.max(6, Math.floor(L / 7));
          for (let i = 0; i < tufts; i++) {
            const u = (i + 0.35 + ((i * 37) % 7) * 0.08) / tufts;
            if (u > 1) continue;
            const gx = sx + c * L * u;
            const gy = sy + s2 * L * u + (((i * 29) % 11) - 5) * 1.9;
            if (g.part?.('grove', 'turf', (h.age * 1.5 + u) % 1, gx, gy,
              {layer: 'under', scale: 0.9, flip: dir, alpha: f})) continue;
            const hB = 10 + ((i * 19) % 11);
            const lean = dir * (5 + ((i * 11) % 8));
            const col = i % 3 === 0 ? 0x1b6a1e : (i % 3 === 1 ? 0x4ad03c : 0x82ec5c);
            baseL.poly([gx - 5, gy + 4, gx + lean, gy - hB, gx + 4, gy + 4]).fill({ color: col, alpha: 0.94 * f });
          }
          if (L > 50) {
            baseL.poly([ex - 6, ey + 4, ex + 6, ey + 5, ex + 3, ey + 19, ex - 4, ey + 14]).fill({ color: 0x36a430, alpha: 0.92 * f });
          }
          // Pre-impact bold curved overhead emerald crescent blade arc bridging the glide into the 0.60s BLACK HS (ref 2643ms-2810ms)!
          if (at && fo && !this._hit) {
            const dist = Math.hypot(fo.x - at.x, fo.y - at.y);
            if (dist < 105 && h.age >= 0.30) {
              h.arcStart ??= h.age;
              const prog = Math.min(1, (h.age - h.arcStart) / 0.16);
              const mx = (at.x + fo.x) * 0.5, my = at.y - 10;
              this.drawOverheadArc(g, mx, my, dir, prog, 0.96);
            }
          }
        });
      },
      hit({ x, y, angle = 0 }) {
        this._hit = true;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Bold emerald-white downward crescent follow-through + scattering lush green leaf blades!
        live(0.24, (h, t, dt, g) => {
          const f = 1 - t * 0.72;
          this.drawOverheadArc(g, x - dir * 16, y - 10, dir, 1.0, 0.96 * f);
          px.slash(g.top, x - dir * 10, y - 6, 56, angle, 1.4, 18, 0x3ce044, 0xffffff, 0.98 * f);
        });
        for (let i = 0; i < 16; i++) {
          const a = angle + (rand() - 0.5) * 2.2;
          spawnP({ shape: 'px', x, y: y - 6, vx: Math.cos(a) * (105 + rand() * 145), vy: Math.sin(a) * (95 + rand() * 115) - 45,
            vz: 75, gravity: 240, size: 6, size1: 2, stops: [[0, [220, 255, 190], 0.98], [0.5, [68, 224, 58], 0.95], [1, [20, 110, 26], 0]], life: 0.40 });
        }
      }
    },

    // ------------------------------------------------------------------ Ingrain (pb-150, Grass G1 R4)
    // Ref grass_Ingrain_2.jpg & _3.jpg: crouching plant windup with ground tremor -> true 360-degree crooked branching
    // dark-outlined woody brown roots (real vertical depth + perpendicular thickness!) burrow into dark ground-crack
    // fissures with visible tan-brown soil eruption puffs, organic ankle leaf-tendrils (NO flat green floor disc!),
    // and lively rising emerald-white vitality sparkles + breathing root tips through the hold!
    ingrain: {
      drawRoots(g, x, y, scale, outlineCol, coreCol, hiCol, alpha, age = 0, cracks = true) {
        if (scale <= 0.04 || alpha <= 0.02) return;
        // 8 true 360-degree radial directions with full vertical depth (up-behind & down-front included!).
        const spokes = [
          [-0.98, 0.06, 1.06, 1],  [0.98, -0.05, 1.05, -1],
          [-0.78, 0.62, 0.96, -1], [0.80, 0.58, 0.95, 1],
          [-0.68, -0.72, 0.88, 1], [0.66, -0.74, 0.86, -1],
          [-0.14, 0.96, 0.82, 1],  [0.18, -0.94, 0.78, -1]
        ];
        for (let i = 0; i < spokes.length; i++) {
          const [dx, dy, l, curl] = spokes[i];
          const wave = 1 + 0.07 * Math.sin(age * 9.5 + i * 1.45);
          const L = 76 * l * scale * wave;
          const vScale = 0.74;
          const exDir = dx, eyDir = dy * vScale;
          const dLen = Math.hypot(exDir, eyDir) || 1;
          const ux = exDir / dLen, uy = eyDir / dLen;
          const nx = -uy, ny = ux;
          // 5-segment crooked organic tree root with true perpendicular normal thickness!
          const pts = [];
          for (let s = 0; s <= 4; s++) {
            const u = s / 4;
            const zig = (s === 1 ? 0.8 : (s === 2 ? -0.9 : (s === 3 ? 0.65 : 0))) * 12 * curl * scale;
            const px0 = x + dx * L * u + nx * zig;
            const py0 = y + dy * L * vScale * u + ny * zig;
            const w = (7.2 * (1 - u * 0.72) + 1.8) * Math.min(1, scale + 0.25);
            pts.push([px0, py0, w]);
          }
          const polyOut = [], polyIn = [], polyHi = [];
          for (let s = 0; s < pts.length; s++) {
            const [px0, py0, w] = pts[s];
            polyOut.push(px0 + nx * w, py0 + ny * w);
            polyIn.push(px0 + nx * Math.max(0.9, w - 2.2), py0 + ny * Math.max(0.9, w - 2.2));
            polyHi.push(px0 + nx * Math.max(0.5, w - 2.6), py0 + ny * Math.max(0.5, w - 2.6));
          }
          for (let s = pts.length - 1; s >= 0; s--) {
            const [px0, py0, w] = pts[s];
            polyOut.push(px0 - nx * w, py0 - ny * w);
            polyIn.push(px0 - nx * Math.max(0.9, w - 2.2), py0 - ny * Math.max(0.9, w - 2.2));
            polyHi.push(px0 + nx * 0.2, py0 + ny * 0.2);
          }
          g.poly(polyOut).fill({ color: outlineCol, alpha });
          g.poly(polyIn).fill({ color: coreCol, alpha });
          if (hiCol) g.poly(polyHi).fill({ color: hiCol, alpha: 0.78 * alpha });
          // Crooked forked side twig off mid-segment!
          const [mx, my] = pts[2];
          const tx = mx + (ux * 0.55 + nx * 0.82 * curl) * 24 * scale;
          const ty = my + (uy * 0.55 + ny * 0.82 * curl) * 24 * scale;
          const tnx = -(ty - my), tny = (tx - mx);
          const tdl = Math.hypot(tnx, tny) || 1;
          const qx = (tnx / tdl) * 3.4, qy = (tny / tdl) * 3.4;
          g.poly([mx + qx, my + qy, tx + qx * 0.3, ty + qy * 0.3, tx - qx * 0.3, ty - qy * 0.3, mx - qx, my - qy]).fill({ color: outlineCol, alpha });
          g.poly([mx + qx * 0.55, my + qy * 0.55, tx + qx * 0.15, ty + qy * 0.15, tx - qx * 0.15, ty - qy * 0.15, mx - qx * 0.55, my - qy * 0.55]).fill({ color: coreCol, alpha });
          // Distinct dark ground-entry fissure & radiating soil cracks at root tips (ref 469ms-2272ms)!
          if (cracks && scale > 0.55) {
            const [ex, ey] = pts[4];
            g.ellipse(ex, ey, 6.5, 3.6).fill({ color: 0x160e0a, alpha: 0.78 * alpha });
            g.moveTo(ex, ey).lineTo(ex + ux * 15 + nx * 5, ey + uy * 15 + ny * 5)
              .stroke({ color: 0x1a120d, width: 2.2, alpha: 0.76 * alpha });
            g.moveTo(ex, ey).lineTo(ex + ux * 11 - nx * 7, ey + uy * 11 - ny * 7)
              .stroke({ color: 0x1a120d, width: 1.8, alpha: 0.68 * alpha });
          }
        }
      },
      cast({ follow, windup = 0.25 }) {
        // Windup crouch: ground-cracking tremor ring + budding 360-deg woody roots + kicking dirt specks!
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          baseL.ellipse(at.x, fy, 20 + 28 * t, 14 + 18 * t).stroke({ color: 0x58e846, width: 2.6, alpha: 0.78 * (0.4 + 0.6 * t) });
          if (!rootRing(g, at.x, fy, 0.6 * t, 0)) this.drawRoots(baseL, at.x, fy, 0.24 + 0.34 * t, 0x201006, 0x7e4c20, 0xb6783c, 0.96, h.age, false);
          if (Math.floor(h.age / 0.05) !== h.b) {
            h.b = Math.floor(h.age / 0.05);
            pebbles(at.x, fy, 5, 42, [108, 76, 46], 0.38, 3.6);
          }
        });
      },
      release({ follow }) {
        live(4.2, (h, t, dt, g) => {
          const at = follow?.();
          const baseL = g.under ?? g.top;
          if (at && h.x === undefined) {
            h.x = at.x;
            h.y = (at.footY ?? (at.y + 22)) + 2;
            pebbles(h.x, h.y, 16, 68, [106, 72, 42], 0.52, 4.0);
          }
          if (h.x === undefined) return;
          const grow = 0.58 + 0.42 * Math.min(1, h.age / 0.28);
          const f = h.age < 3.8 ? 1 : Math.max(0, 1 - (h.age - 3.8) / 0.4);
          const ringed = at && rootRing(g, at.x, (at.footY ?? (at.y + 22)) + 2, 0.6 + h.age * 2, h.age < 3.8 ? 0 : (h.age - 3.8) / 0.4);
          if (!ringed && h.age > 0.34) {
            this.drawRoots(baseL, h.x, h.y, 1.03, 0x746c60, 0x948c80, null, 0.42 * f, 0, false);
          }
          if (at) {
            const fy = (at.footY ?? (at.y + 22)) + 2;
            // 1) True 360-degree crooked branching brown roots + dark ground-entry cracks on g.under!
            if (!ringed) this.drawRoots(baseL, at.x, fy, grow, 0x201006, 0x824e22, 0xbe7e40, 0.98 * f, h.age, true);
            // 2) Prominent tan-brown soil eruption puffs & plant vitality flash on 0.00-0.36s (ref 868ms)!
            if (h.age < 0.36) {
              const df = 1 - h.age / 0.36;
              const sp = 18 + 38 * (1 - df);
              px.puff(g.top, at.x - sp, fy + 4, 20 + 9 * (1 - df), 0xa88a64, 0.78 * df);
              px.puff(g.top, at.x + sp, fy + 4, 20 + 9 * (1 - df), 0xa88a64, 0.78 * df);
              px.puff(g.top, at.x - sp * 0.45, fy - 18, 16 + 7 * (1 - df), 0x9a7e5a, 0.68 * df);
              px.puff(g.top, at.x + sp * 0.45, fy + 22, 16 + 7 * (1 - df), 0x9a7e5a, 0.68 * df);
              if (h.age < 0.16 && g.add) {
                const bf = 1 - h.age / 0.16;
                g.add.ellipse(at.x, fy, 46 * (0.8 + 0.4 * (1 - bf)), 32 * (0.8 + 0.4 * (1 - bf))).fill({ color: 0x8eff78, alpha: 0.36 * bf });
              }
            }
            // 3) Organic sprouting leaf sprigs right around caster's ankle collar (NO flat green floor disc!)
            const pulse = 0.90 + 0.16 * Math.sin(h.age * 10);
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * TAU + 0.35 + Math.sin(h.age * 7 + k) * 0.14;
              const lx = at.x + Math.cos(a) * 18 * grow, ly = fy + Math.sin(a) * 12 * grow;
              if (g.part?.('seeds', 'soil-sprout', grow, lx, ly,
                {layer: 'under', scale: 0.43 * grow, rotation: 0.24 * Math.cos(a), alpha: f})) continue;
              const tx = lx + Math.cos(a) * 15 * grow * pulse, ty = ly + Math.sin(a) * 10 * grow - 9 * grow * pulse;
              g.top.poly([lx - 4, ly + 2, tx, ty, lx + 4, ly + 2])
                .fill({ color: k % 2 ? 0x72f84c : 0x3ad232, alpha: 0.96 * f })
                .stroke({ color: 0x125414, width: 1.5, alpha: 0.94 * f });
            }
            // 4) Clearly readable rising bright emerald-white vitality sparkles & soft healing pulse throughout hold!
            for (let k = 0; k < 6; k++) {
              const ph = ((h.age * 1.45 + k * 0.167) % 1);
              const sx0 = at.x + Math.cos(k * 1.3 + h.age * 2.2) * 32;
              const sy0 = fy + 6 - ph * 58;
              const sr = (6.8 - ph * 3.0) * pulse;
              star4(g.top, sx0, sy0, sr, k % 2 ? 0xe8ffd8 : 0x5ef846, 0.96 * (1 - ph * 0.85) * f);
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Leaf Blade (pb-159, Grass G2)
    // Ref grass_LeafBlade_2.jpg: glowing slanted white-emerald energy leaf blade in hand (0.00-0.30s) + pale green aura
    // -> blazing straight pass-through dash leaving tapered translucent emerald wake ribbon -> WHITE B&W impact frame
    // -> luminous circular white-green slash ring expanding around target + 16 emerald leaf shards fluttering outward!
    leafBlade: {
      cast({ follow, angle = 0, windup = 0.30 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.20, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const hx = at.x + dir * 10, hy = at.y - 4;
          const len = 34 + 18 * t;
          // Crisp elongated glowing leaf blade slanting forward-down from hand!
          if (g.add) {
            g.add.poly([hx - dir * 4, hy - 6, hx + dir * (len + 6), hy + len * 0.52 + 6, hx + dir * (len + 10), hy + len * 0.52 - 2, hx, hy - 10])
              .fill({ color: 0x7eff72, alpha: 0.34 });
          }
          g.top.poly([hx - dir * 2, hy - 4, hx + dir * len, hy + len * 0.50, hx + dir * (len + 4), hy + len * 0.52 + 3, hx - dir * 4, hy + 4])
            .fill({ color: 0x4ee848, alpha: 0.94 });
          g.top.poly([hx, hy - 1.5, hx + dir * len, hy + len * 0.50, hx - dir * 2, hy + 2])
            .fill({ color: 0xf8fff6, alpha: 0.98 });
          if (h.age > windup - 0.12 && g.add) {
            const p = (h.age - (windup - 0.12)) / 0.12;
            g.add.ellipse(at.x, at.y - 6, 26 + 8 * p, 30 + 6 * p).fill({ color: 0x9cff8e, alpha: 0.32 * p });
          }
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(0.58, (h, t, dt, g) => {
          const at = follow?.();
          if (at) { h.sx ??= at.x; h.sy ??= at.y; if (h.age < 0.18) { h.ex = at.x; h.ey = at.y; } }
          if (h.sx === undefined || h.ex === undefined) return;
          const k = Math.max(0, (h.age - 0.10) / 0.42);
          if (k >= 1) return;
          const mx = h.sx + (h.ex - h.sx) * k, my = h.sy + (h.ey - h.sy) * k;
          const fa = 1 - k;
          // Tapered layered horizontal emerald dash wake ribbon fading left-to-right (NO flat solid block)!
          const baseL = g.under ?? g.top;
          baseL.poly([mx, my - 10, h.ex, h.ey - 22, h.ex, h.ey + 18, mx, my + 8]).fill({ color: 0x62e858, alpha: 0.28 * fa });
          if (g.add) {
            g.add.poly([mx, my - 4, h.ex, h.ey - 12, h.ex, h.ey + 8, mx, my + 4]).fill({ color: 0xc6ffbc, alpha: 0.24 * fa });
          }
          // Speed streak lines trailing behind the pass-through slash!
          for (let i = -1; i <= 1; i++) {
            g.top.moveTo(mx + dir * (i + 1) * 14, my + i * 11).lineTo(h.ex - dir * 8, h.ey + i * 11)
              .stroke({ color: i === 0 ? 0xf2ffe8 : 0x6ef05c, width: i === 0 ? 2.6 : 1.6, alpha: 0.65 * fa });
          }
        });
      },
      hit({ x, y }) {
        // Luminous white-emerald crescent slash burst -> crisp expanding white circular blade ring -> 16 emerald leaf shards!
        const shards = Array.from({ length: 16 }, (_, i) => ({
          ang: (i / 16) * TAU + (i % 2 ? 0.18 : -0.12),
          spd: 62 + (i % 4) * 24,
          spin: (i % 2 ? 1 : -1) * (4 + (i % 3) * 2)
        }));
        live(0.58, (h, t, dt, g) => {
          const a = h.age;
          // 1) Crisp luminous emerald-white burst & sweeping circular blade ring (NO opaque solid circle hiding foe!)
          if (a < 0.18) {
            const p = a / 0.18, bf = 1 - p;
            if (g.add) g.add.circle(x, y - 4, 38 + 18 * p).fill({ color: 0xb6ffac, alpha: 0.40 * bf });
            g.top.circle(x, y - 4, 24 + 26 * p).stroke({ color: 0x6ef85c, width: 8 * bf + 2, alpha: 0.92 * bf });
            g.top.circle(x, y - 4, 20 + 24 * p).stroke({ color: 0xffffff, width: 4.5 * bf + 1.5, alpha: 0.98 * bf });
            px.slash(g.top, x, y - 4, 48, -0.35, 1.8, 12, 0x58ec4c, 0xffffff, 0.96 * bf);
          } else if (a < 0.36) {
            // 2) Thin crisp glowing white circular sword-spin ring (ref 3114ms-3253ms)!
            const p = (a - 0.18) / 0.18, rf = 1 - p;
            g.top.circle(x, y - 4, 44 + 12 * p).stroke({ color: 0x6ef25c, width: 5.0 * rf, alpha: 0.72 * rf });
            g.top.circle(x, y - 4, 44 + 12 * p).stroke({ color: 0xffffff, width: 2.8 * rf, alpha: 0.98 * rf });
          }
          // 3) 16 vibrant crisp almond emerald leaf bits fluttering outward (ref 3311ms-3411ms)!
          if (a > 0.14) {
            const k = Math.min(1, (a - 0.14) / 0.44);
            const lf = 1 - k * 0.85;
            for (let i = 0; i < shards.length; i++) {
              const s = shards[i];
              const d = 18 + s.spd * k;
              const lx = x + Math.cos(s.ang) * d;
              const ly = y - 4 + Math.sin(s.ang) * d * 0.78 + k * k * 24;
              const rot = s.ang + s.spin * k;
              if (g.part?.('foliage', i % 3 ? 'willow' : 'ochre', (k + i / 7) % 1, lx, ly,
                {rotation: rot, scale: 0.54, alpha: lf})) continue;
              const c = Math.cos(rot) * 6.5, sn = Math.sin(rot) * 6.5;
              g.top.poly([lx - c, ly - sn, lx - sn * 0.45, ly + c * 0.45, lx + c, ly + sn, lx + sn * 0.45, ly - c * 0.45])
                .fill({ color: i % 2 ? 0x4ae038 : 0x9cf878, alpha: 0.96 * lf })
                .stroke({ color: 0x165e14, width: 1.1, alpha: 0.88 * lf });
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Leaf Storm (pb-160, Grass G2)
    // Ref grass_LeafStorm_2.jpg: twin concentric white oval ground rings on g.under + ascending inverted cone of dark-outlined
    // emerald leaves -> swirling pale-green leaf funnel glides across leaving brown ground dust on g.under -> grinds target
    // with climbing bright-green rings & final lift -> crisp emerald-white starburst burst + scattering emerald leaves!
    leafStorm: {
      drawLeaf(layers, x, y, ang, sz, col, alpha) {
        if (layers.part?.('foliage', 'willow', (1 + Math.sin(ang)) * 0.46, x, y,
          {rotation: ang, scale: sz / 11, alpha})) return;
        const g = layers.top;
        const c = Math.cos(ang) * sz, s2 = Math.sin(ang) * sz;
        g.poly([x - c, y - s2, x - s2 * 0.45, y + c * 0.45, x + c, y + s2, x + s2 * 0.45, y - c * 0.45])
          .fill({ color: col, alpha }).stroke({ color: 0x145814, width: 1.1, alpha: 0.86 * alpha });
      },
      drawFunnel(g, x, y, tall, spin, alpha) {
        if (alpha <= 0.02) return;
        const baseL = g.under ?? g.top;
        const topW = 48 * (tall / 120), botW = 16;
        // Translucent emerald wind funnel body + climbing bright-green horizontal wind rings!
        g.top.poly([x - botW, y, x - topW, y - tall, x + topW, y - tall, x + botW, y]).fill({ color: 0x7ef26c, alpha: 0.24 * alpha });
        if (g.add) g.add.poly([x - botW * 0.7, y, x - topW * 0.75, y - tall, x + topW * 0.75, y - tall, x + botW * 0.7, y]).fill({ color: 0xc2ffb0, alpha: 0.18 * alpha });
        for (let r = 0; r < 5; r++) {
          const u = ((r / 5) + spin * 0.75) % 1;
          const yy = y - tall * u;
          const w = botW + (topW - botW) * u;
          g.top.ellipse(x, yy, w, w * 0.26).stroke({ color: r % 2 ? 0xa8ff8c : 0x4ae038, width: 2.2, alpha: 0.72 * alpha });
          for (let k = 0; k < 6; k++) {
            const a = spin * 8 + (k / 6) * TAU + r * 1.1;
            this.drawLeaf(g, x + Math.cos(a) * w, yy + Math.sin(a) * w * 0.26, a + 0.6, 6.5, k % 2 ? 0x3ad834 : 0x8ef86a, alpha);
          }
        }
        // Swirling warm brown dust swirl at funnel foot strictly on g.under!
        px.puff(baseL, x, y - 2, 18, 0x8e7050, 0.62 * alpha);
      },
      cast({ follow, windup = 0.24 }) {
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          // Two crisp concentric white oval rings cleanly on g.under (ref 2909ms-3610ms)!
          baseL.ellipse(at.x, fy, 34 + 6 * t, 14 + 3 * t).stroke({ color: 0xffffff, width: 2.4, alpha: 0.90 });
          baseL.ellipse(at.x, fy, 56 + 10 * t, 24 + 4 * t).stroke({ color: 0xffffff, width: 2.0, alpha: 0.82 });
          const n = Math.round(14 + 16 * t);
          for (let k = 0; k < n; k++) {
            const u = ((k / n) + h.age * 1.5) % 1;
            const a = h.age * 9 + k * 2.3;
            const w = 18 + 44 * u;
            this.drawLeaf(g, at.x + Math.cos(a) * w, fy - 8 - u * 105 + Math.sin(a) * w * 0.24, a, 6.0, k % 2 ? 0x3ed834 : 0x9cf87a, 0.96);
          }
        });
      },
      release({ follow, foe }) {
        if (this._busy) return;
        this._busy = true; this._fin = null; this._clock = 0;
        const at0 = follow?.(), fo0 = foe?.(); if (!at0 || !fo0) { this._busy = false; return; }
        const sx = at0.x + 34, sy = (at0.footY ?? (at0.y + 22)) + 2;
        const travel = 0.28;
        live(1.25, (h, t, dt, g) => {
          this._clock = h.age;
          if (h.age > h.life - 0.05) this._busy = false;
          const baseL = g.under ?? g.top;
          const fo = foe?.() ?? fo0, ex = fo.x, ey = (fo.footY ?? (fo.y + 22)) + 2;
          const fin = this._fin;
          const u = Math.min(1, h.age / travel);
          const x = sx + (ex - sx) * u, y = sy + (ey - sy) * u;
          const tall = 104 + 46 * u;
          if (fin == null || h.age - fin < 0.02) {
            this.drawFunnel(g, x, y, tall, h.age * 2.8, 1);
          }
          // Trailing brown dust puffs along funnel ground path on g.under (ref 3711ms-4163ms)!
          for (let i = 0; i < 5; i++) {
            const v = (i + 0.4) / 5;
            const b = h.age - v * travel;
            if (b > 0 && b < 0.45) {
              px.puff(baseL, sx + (ex - sx) * v, sy + (ey - sy) * v - 2, 15, 0x8e7050, 0.56 * (1 - b / 0.45));
            }
          }
          if (fin != null) {
            const b = h.age - fin;
            if (b < 0.16) {
              const bf = 1 - b / 0.16;
              if (g.add) g.add.circle(ex, ey - 46, 48 * (0.7 + 0.4 * (1 - bf))).fill({ color: 0xc8ffbc, alpha: 0.40 * bf });
              spiky(g.top, ex, ey - 46, 52, 10, 0x4ae83c, 0.96 * bf, 0.4);
              spiky(g.top, ex, ey - 46, 26, 10, 0xf6fff2, 0.98 * bf, 0.7);
            }
            if (b < 0.42) {
              const p = b / 0.42;
              for (let k = 0; k < 20; k++) {
                const a = (k / 20) * TAU + 0.2, d = 22 + p * 98;
                this.drawLeaf(g, ex + Math.cos(a) * d, ey - 46 + Math.sin(a) * d * 0.78 + p * p * 46, a + p * 8, 6.8, k % 2 ? 0x3ad834 : 0x9cf878, 0.96 * (1 - p));
              }
              px.puff(baseL, ex, ey - 2, 22, 0x8e7050, 0.54 * (1 - p));
            }
          }
        });
      },
      projectile() {},
      hit({ final }) { if (final && this._fin == null) this._fin = this._clock ?? 0; }
    },

    // ------------------------------------------------------------------ Leech Seed (pb-162, Grass G2)
    // Ref grass_LeechSeed_2.jpg: green launch glint -> high-arc lobbed brown seed -> bright-green sprout starburst ->
    // organic leafy green cocoon with criss-crossing curved red thorny vines tightly wrapping foe -> bold arched
    // dark-outlined emerald sucking vine connecting foe back to caster with 3 pulsing crimson-pink nodes (NO fake '+')!
    leechSeed: {
      cast({ follow }) {
        live(0.12, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          spiky(g.top, at.x - 4, at.y - 24, 20 * (1 - t * 0.4), 8, 0x62f042, 0.96 * (1 - t * 0.5), 0.3);
          spiky(g.top, at.x - 4, at.y - 24, 9 * (1 - t * 0.4), 8, 0xf4ffe8, 0.98 * (1 - t * 0.5), 0.6);
        });
      },
      release({ follow, foe }) { this._follow = follow; this._foe = foe; },
      projectile({ follow }) {
        live(0.40, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const u = Math.min(1, h.age / 0.27);
          const lift = Math.sin(u * Math.PI) * 92;
          const y = at.y - lift;
          h.trail = (h.trail ?? []).concat([[at.x, y]]).slice(-7);
          drawTaperedPixelRibbon({ g, sharedInk, pts: h.trail, mainColor: 0x52dc5a, coreColor: 0xeaffc4, deepColor: 0x1b6624, headWidth: 10, alpha: 0.86, clock: h.age });
          // Plump dark-outlined brown oval seed with warm specular glint!
          if (g.part?.('seeds','seed',u,at.x,y,{rotation:u*2.1,scale:.88})) return;
          g.top.ellipse(at.x, y, 8.5, 6.2).fill({ color: 0x7c481c, alpha: 1 }).stroke({ color: 0x2a1406, width: 2.0, alpha: 0.98 });
          g.top.ellipse(at.x - 2.5, y - 2.0, 3.2, 1.8).fill({ color: 0xe6c082, alpha: 0.94 });
        });
      },
      hit({ x, y, follow, caster }) {
        const foe = follow ?? this._foe, me = caster ?? this._follow;
        live(3.8, (h, t, dt, g) => {
          const fo = foe?.() ?? { x, y }, at = me?.();
          // 1) Crisp bright-green spiky sprout burst on landing (0.00-0.16s, ref 3458ms)!
          if (h.age < 0.16) {
            const p = h.age / 0.16, bf = 1 - p;
            spiky(g.top, fo.x, fo.y - 4, 40 * (0.7 + 0.4 * p), 10, 0x52e838, 0.96 * bf, 0.2);
            spiky(g.top, fo.x, fo.y - 4, 18 * (0.7 + 0.4 * p), 10, 0xf6fff0, 0.98 * bf, 0.5);
          }
          // 2) Organic leafy emerald vine-cocoon + curved criss-crossing crimson thorny bands wrapping foe (ref 3557ms-4659ms)!
          const k = Math.min(1, h.age / 0.12);
          const f = h.age < 3.4 ? 1 : Math.max(0, 1 - (h.age - 3.4) / 0.4);
          const wrapped = groundRoots(g,fo,at,h.age,f);
          const bands = [[-22, -16, 22, 14, -8], [22, -14, -20, 16, 8], [-24, 2, 24, -4, -10], [-14, -22, 16, 20, 9]];
          for (let i = 0; !wrapped && i < bands.length; i++) {
            const [x1, y1, x2, y2, bow] = bands[i];
            const ax = fo.x + x1 * k, ay = fo.y - 4 + y1 * k;
            const bx = fo.x + x2 * k, by = fo.y - 4 + y2 * k;
            const mx = (ax + bx) * 0.5 + bow * 0.5, my = (ay + by) * 0.5 + bow;
            g.top.moveTo(ax, ay).lineTo(mx, my).lineTo(bx, by).stroke({ color: 0x144e14, width: 6.2, alpha: 0.94 * f });
            g.top.moveTo(ax, ay).lineTo(mx, my).lineTo(bx, by).stroke({ color: 0x3ec836, width: 3.4, alpha: 0.96 * f });
            // Leaf sprouts along cocoon!
            g.top.poly([mx, my, mx + (i % 2 ? 9 : -9), my - 6, mx + (i % 2 ? 12 : -12), my + 2, mx + (i % 2 ? 3 : -3), my + 4])
              .fill({ color: 0x4ee03e, alpha: 0.96 * f }).stroke({ color: 0x124c14, width: 1.2, alpha: 0.92 * f });
          }
          // Criss-crossing red thorn accents over the green vine wrap!
          if (!wrapped) for (const [x1, y1, x2, y2] of [[-18, -10, 18, 12], [18, -12, -16, 12]]) {
            g.top.moveTo(fo.x + x1 * k, fo.y - 4 + y1 * k).lineTo(fo.x + x2 * k, fo.y - 4 + y2 * k)
              .stroke({ color: 0xd82848, width: 2.2, alpha: 0.92 * f });
          }
          // 3) Bold upward-arching dark-outlined bright-green sucking vine from foe back to caster with 3 pulsing red-pink nodes (ref 3758ms-4659ms)!
          if (at && h.age > 0.14 && h.age < 1.15) {
            const vf = h.age < 0.95 ? 1 : Math.max(0, 1 - (h.age - 0.95) / 0.20);
            const pts = [];
            for (let i = 0; i <= 14; i++) {
              const u = i / 14;
              const px0 = fo.x + (at.x - fo.x) * u;
              const py0 = (fo.y - 8) + ((at.y - 8) - (fo.y - 8)) * u - Math.sin(u * Math.PI) * 38;
              pts.push([px0, py0]);
            }
            if (!sharedInk?.limb(g.top, pts, 0.7, { alpha: vf })) for (let i = 1; i < pts.length; i++) {
              const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
              g.top.moveTo(ax, ay).lineTo(bx, by).stroke({ color: 0x165214, width: 7.4, alpha: 0.96 * vf });
              g.top.moveTo(ax, ay).lineTo(bx, by).stroke({ color: 0x5ee644, width: 4.2, alpha: 0.98 * vf });
            }
            // 3 fixed crimson nodes pulsing with soft pink vitality glow along the arch (nutrient flow toward caster)!
            for (let idx = 0; idx < 3; idx++) {
              const [nx, ny] = pts[3 + idx * 4];
              const pulse = 0.55 + 0.45 * Math.sin(h.age * 16 - idx * 1.4);
              if (sharedInk?.orb(g.top, nx, ny, 8 + 5 * pulse, 0xff86c0, vf)) { sharedInk.star(g.top, nx, ny, 5 + 4 * pulse, 0xfff0f8, vf); continue; }
              if (g.add) g.add.circle(nx, ny, 10 + 6 * pulse).fill({ color: 0xff7ac4, alpha: 0.42 * pulse * vf });
              g.top.circle(nx, ny, 5.2).fill({ color: 0xe0284c, alpha: 0.98 * vf }).stroke({ color: 0xfff0f6, width: 1.5, alpha: 0.9 * vf });
            }
            // Soft pink nutrient arrival shimmer on caster's chest (NO fake '+' sign!)
            if (g.add) g.add.circle(at.x, at.y - 8, 16).fill({ color: 0xff8ad0, alpha: 0.34 * vf });
            star4(g.top, at.x, at.y - 8, 7, 0xffd8ee, 0.92 * vf);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Magical Leaf (pb-171, Grass G2 -- Phase 1 Flagship Polish)
    // 5-beat pixel choreography: grounded emerald sigil + 6 vivid rainbow-rimmed willow leaves blooming into an orbiting halo ->
    // directional petal muzzle flash (100% left/right symmetric, ZERO straight debug sight-line!) -> curved weaving homing leaves
    // dragging tapered rainbow-emerald pixel ribbons & starlight motes -> crossed leaf slashes + giant emerald-gold starburst!
    magicalLeaf: {
      drawRainbowLeaf(layers, x, y, ang, rim, sc = 1, alpha = 1) {
        const g = layers.top;
        const c = Math.cos(ang), s2 = Math.sin(ang);
        const P = (r, w) => [x - c * r * sc, y - s2 * r * sc, x - s2 * w * sc, y + c * w * sc, x + c * r * sc, y + s2 * r * sc, x + s2 * w * sc, y - c * w * sc];
        if (layers.add) layers.add.circle(x, y, 13 * sc).fill({ color: rim, alpha: 0.24 * alpha });
        g.poly(P(15.5, 7.8)).fill({ color: rim, alpha: 0.88 * alpha });
        if (layers.part?.('foliage', 'willow', 0, x, y, {rotation: ang, scale: sc * 0.90, alpha})) return;
        g.poly(P(12.5, 5.8)).fill({ color: 0x36d63c, alpha });
      },
      cast({ follow, windup = 0.28 }) {
        const rims = [0x58c8ff, 0xc27eff, 0xff7ad8, 0xffe664];
        live(Math.max(0.24, windup + 0.08), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const a = h.age;
          const fy = (at.footY ?? at.y + 24) + 2;
          // Beat 1A: Lush emerald pixel-art casting ring under caster feet
          groundRing(g.under ?? g.top, at.x, fy, 46 * (0.65 + 0.45 * Math.min(1, t * 2.2)), 0x4ae05e, 0.86 * Math.min(1, t * 3), 5);
          // Beat 1B: Rising pink-gold starlight & soft pastel caster aura
          if (t > 0.18) {
            const sa = Math.sin(Math.min(1, (t - 0.18) / 0.82) * Math.PI);
            star4(g.add ?? g.top, at.x, at.y - 46, 15 * (0.7 + 0.4 * sa), 0xff92de, 0.94 * sa);
            star4(g.add ?? g.top, at.x, at.y - 46, 8 * (0.7 + 0.4 * sa), 0xfff484, 0.98 * sa);
            if (g.add) g.add.ellipse(at.x, at.y - 6, 34, 30).fill({ color: 0xc8ffd4, alpha: 0.22 * sa });
          }
          // Beat 1C: 6 vivid rainbow-rimmed willow leaves blossoming into a tilted orbiting magic ring!
          const rf = Math.min(1, a / 0.12);
          for (let k = 0; k < 6; k++) {
            const ang = a * 5.8 + (k / 6) * TAU;
            const ox = Math.cos(ang) * 48 * rf, oy = Math.sin(ang) * 24 * rf;
            this.drawRainbowLeaf(g, at.x + ox, at.y - 8 + oy, ang + Math.PI * 0.5, rims[k % 4], 1.20, 0.98);
            if (k % 2 === 0) star4(g.add ?? g.top, at.x + ox + 9, at.y - 14 + oy, 4.8, 0xffffff, 0.94);
          }
        });
      },
      release({ follow, angle = 0 }) {
        if (this._busy) return;
        this._busy = true; this._n = 0;
        const c = Math.cos(angle), s = Math.sin(angle);
        // Beat 2: Directional emerald-rainbow petal muzzle flash & expanding release ring (ZERO thin green wire, symmetric L/R!).
        live(0.32, (h, t, dt, g) => {
          if (h.age > h.life - 0.04) this._busy = false;
          const at = follow?.(); if (!at) return;
          const mx = (at.waistX ?? at.x) + c * 22, my = (at.waistY ?? at.y) - 4 + s * 14;
          const fade = 1 - t;
          px.burst(g.add ?? g.top, mx, my, 24 + 22 * t, 8, 0x56ea6c, 0xf4ffd4, 0.92 * fade, h.seed);
          groundRing(g.under ?? g.top, at.x, (at.footY ?? at.y + 24) + 2, 34 + 34 * t, 0x5ae872, 0.72 * fade, 4);
          for (let k = 0; k < 4; k++) {
            const a = angle + (k - 1.5) * 0.42;
            const d = 14 + 36 * t;
            star4(g.add ?? g.top, mx + Math.cos(a) * d, my + Math.sin(a) * d, 5.5 * fade, k % 2 ? 0xffe664 : 0x82f0ff, 0.94 * fade);
          }
        });
      },
      projectile({ follow }) {
        const rims = [0x58c8ff, 0xc27eff, 0xff7ad8, 0xffe664];
        const idx = (this._n = (this._n ?? 0) + 1);
        const rim = rims[idx % 4];
        // Beat 3: Alternate curved upper & lower weaving homing arcs dragging lush tapered rainbow-emerald pixel ribbons!
        const arcSign = idx % 2 === 0 ? -1 : 1;
        const arcAmp = 28 + (idx % 3) * 12;
        live(0.44, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const curveY = Math.sin(Math.min(1, h.age / 0.20) * Math.PI) * arcAmp * arcSign;
          const lx = at.x, ly = at.y - 8 + curveY;
          h.pts = (h.pts ?? []).concat([[lx, ly]]).slice(-9);
          drawTaperedPixelRibbon({ g, sharedInk, pts: h.pts, mainColor: rim, coreColor: 0xeaffcc, deepColor: 0x0e5422, headWidth: 16, alpha: 0.94, sparkle: true, clock: h.age });
          const prev = h.pts.length >= 2 ? h.pts[h.pts.length - 2] : [lx - 1, ly];
          const heading = Math.atan2(ly - prev[1], lx - prev[0]);
          this.drawRainbowLeaf(g, lx, ly, heading, rim, 1.36, 1);
          if (h.pts.length >= 3) {
            const [sx, sy] = h.pts[Math.floor(h.pts.length * 0.5)];
            star4(g.add ?? g.top, sx, sy - 6 * arcSign, 5.2, 0xfff8b8, 0.92);
          }
          h.acc = (h.acc ?? 0) + dt;
          if (h.acc >= 0.04) {
            h.acc = 0;
            spawnP({ shape: 'px', x: lx, y: ly, vx: (rand() - 0.5) * 45, vy: -20 - rand() * 25, size: 4.5, size1: 1.5, pal: 'wood', add: true, life: 0.24, drag: 0.9 });
          }
        });
      },
      hit({ x, y, groundY = y, final }) {
        if (!final) {
          // Crossed X-shaped rainbow-rimmed pixel leaves + crisp emerald slash on hits 1-5!
          live(0.24, (h, t, dt, g) => {
            const f = 1 - t * 0.55;
            this.drawRainbowLeaf(g, x, y - 6, 0.78, 0x58c8ff, 1.42, f);
            this.drawRainbowLeaf(g, x, y - 6, -0.78, 0xff7ad8, 1.42, f);
            if (!g.part?.('foliage', 'incision', t, x, y - 6, { scale: 1.4, alpha: 0.94 * (1 - t) })) {
              px.slash(g.top, x, y - 6, 36, 0.75, 0.95, 7, 0x9cff8a, 0xffffff, 0.92 * (1 - t));
            }
          });
          return;
        }
        // Final hit: emerald-gold pixel starburst + expanding ground leaf shock ring + fluttering petal spray!
        live(0.48, (h, t, dt, g) => {
          if (h.age < 0.05) return;
          const p = (h.age - 0.05) / 0.43;
          const f = 1 - p * 0.85;
          const sc = 0.85 + 0.38 * Math.min(1, p * 3.4);
          groundRing(g.under ?? g.top, x, groundY + 4, 24 + 62 * p, 0x4ae05e, 0.84 * f, 5);
          if (g.add) g.add.circle(x, y - 6, 64 * sc).fill({ color: 0xb8ffac, alpha: 0.36 * f });
          spiky(g.top, x, y - 6, 72 * sc, 13, 0x24b828, 0.98 * f, 0.2);
          spiky(g.top, x, y - 6, 54 * sc, 13, 0x6ef852, 0.98 * f, 0.35);
          spiky(g.top, x, y - 6, 30 * sc, 13, 0xffffff, 0.98 * f, 0.5);
          for (let k = 0; k < 8; k++) {
            const a = (k / 8) * TAU + p * 0.8;
            star4(g.top, x + Math.cos(a) * (34 + 42 * p), y - 6 + Math.sin(a) * (28 + 34 * p), 5.5 * f, 0xe8ffd8, 0.94 * f);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Petal Blizzard (pb-199, Grass G2 R2)
    // Ref grass_PetalBlizzard_2.jpg: MASSIVE dense vibrant crimson-pink petal blizzard cylinder (105 bold dark-edged petals
    // + pink mist column + layered rings) -> glides kicking brown ground dust -> grinds target -> razor-sharp dark-outlined
    // giant 8-point pink-white starburst + lush petal fountain & twin bold pink g.under shockwave rings!
    petalBlizzard: {
      drawTornado(g, x, y, w, tall, spin, lean, alpha) {
        if (alpha <= 0.02 || petalColumn(g,x,y,w*.57,tall,lean,spin,alpha,5)) return;
        const baseL = g.under ?? g.top;
        // Soft translucent pink vortex mist core so column reads with unmistakable solid volume!
        g.top.poly([x - w * 0.46, y, x - w * 0.54 + lean * tall * 0.28, y - tall, x + w * 0.54 + lean * tall * 0.28, y - tall, x + w * 0.46, y])
          .fill({ color: 0xff6cb4, alpha: 0.22 * alpha });
        baseL.ellipse(x, y, w * 0.62, w * 0.26).stroke({ color: 0xff4ca0, width: 4.0, alpha: 0.96 * alpha });
        g.top.ellipse(x + lean * tall * 0.12, y - tall * 0.34, w * 0.52, w * 0.19).stroke({ color: 0xff7ac0, width: 2.6, alpha: 0.82 * alpha });
        g.top.ellipse(x + lean * tall * 0.22, y - tall * 0.72, w * 0.55, w * 0.20).stroke({ color: 0xffa6d8, width: 2.2, alpha: 0.78 * alpha });
        const cols = [0xff3a8e, 0xc81246, 0xff76b8, 0xe82464, 0xffd2ea];
        for (let k = 0; k < 105; k++) {
          const u = ((k * 0.0617) + spin * 0.38) % 1;
          const a = spin * 8.2 + k * 2.399;
          const yy = y - tall * u;
          const xx = x + Math.cos(a) * w * 0.52 * (0.55 + 0.45 * Math.sin(k * 1.7)) + lean * u * tall * 0.30;
          const c = Math.cos(a * 1.7 + k) * 9.8, s2 = Math.sin(a * 1.7 + k) * 5.6;
          g.top.poly([xx - c, yy + Math.sin(a) * w * 0.14 - s2, xx + s2, yy + Math.sin(a) * w * 0.14 + c * 0.48, xx + c, yy + Math.sin(a) * w * 0.14 + s2, xx - s2, yy + Math.sin(a) * w * 0.14 - c * 0.48])
            .fill({ color: cols[k % 5], alpha }).stroke({ color: 0x620822, width: 1.3, alpha: 0.88 * alpha });
        }
      },
      cast({ follow, windup = 0.22 }) {
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (g.add) g.add.ellipse(at.x, at.y - 6, 32, 36).fill({ color: 0xff7ac0, alpha: 0.26 * t });
          this.drawTornado(g, at.x, (at.footY ?? (at.y + 22)) + 2, 102, 134, h.age * 2.5, 0, 0.55 + 0.45 * t);
        });
      },
      release({ follow, foe, angle = 0 }) {
        if (this._busy) return;
        this._busy = true; this._fin = null; this._clock = 0;
        const at0 = follow?.(), fo0 = foe?.(); if (!at0 || !fo0) { this._busy = false; return; }
        const sx = at0.x, sy = (at0.footY ?? (at0.y + 22)) + 2, dir = Math.cos(angle) >= 0 ? 1 : -1;
        const travel = 0.19;
        live(1.30, (h, t, dt, g) => {
          this._clock = h.age;
          if (h.age > h.life - 0.05) this._busy = false;
          const baseL = g.under ?? g.top;
          const fo = foe?.() ?? fo0, ex = fo.x, ey = (fo.footY ?? (fo.y + 22)) + 2;
          const fin = this._fin;
          const u = Math.min(1, h.age / travel);
          const x = sx + (ex - sx) * u, y = sy + (ey - sy) * u;
          if (fin == null) {
            this.drawTornado(g, x, y, u < 1 ? 104 : 88, 134, h.age * 2.8, u < 1 ? dir * 0.75 : 0, 1);
          }
          // Persistent trailing warm brown dust puffs along travel ground path (ref 2309ms-2613ms)!
          for (let i = 0; i < 4; i++) {
            const v = (i + 0.35) / 4;
            const b = h.age - v * travel;
            if (b > 0 && b < 0.48) {
              px.puff(baseL, sx + (ex - sx) * v, sy + (ey - sy) * v - 2, 16, 0x927454, 0.64 * (1 - b / 0.48));
            }
          }
          if (fin != null) {
            const b = h.age - fin;
            // Brief bright pink-white contraction spark (0.00-0.05s) -> RAZOR-SHARP HUGE 8-POINT DARK-OUTLINED STARBURST (0.05-0.24s, ref 3557ms)!
            if (b < 0.05) {
              spiky(g.top, ex, ey - 38, 28, 8, 0xff54a4, 0.98, 0.2);
              spiky(g.top, ex, ey - 38, 14, 8, 0xffffff, 0.98, 0.5);
            } else if (b < 0.25) {
              const p = (b - 0.05) / 0.20, sf = 1 - p * 0.72;
              const R = 94 * (0.86 + 0.26 * p);
              // Razor-sharp 8-point starburst with bold dark crimson-black outline!
              const pts = [];
              for (let i = 0; i < 16; i++) {
                const a = (i / 16) * TAU + 0.22;
                const rad = i % 2 === 0 ? R : R * 0.24;
                pts.push(ex + Math.cos(a) * rad, ey - 38 + Math.sin(a) * rad);
              }
              g.top.poly(pts).fill({ color: 0xff4098, alpha: 0.98 * sf }).stroke({ color: 0x3e061e, width: 2.8, alpha: 0.95 * sf });
              const ptsIn = [];
              for (let i = 0; i < 16; i++) {
                const a = (i / 16) * TAU + 0.22;
                const rad = i % 2 === 0 ? R * 0.58 : R * 0.14;
                ptsIn.push(ex + Math.cos(a) * rad, ey - 38 + Math.sin(a) * rad);
              }
              g.top.poly(ptsIn).fill({ color: 0xffffff, alpha: 0.98 * sf });
            }
            // Lush fountain of 36 bold crimson/rose petals + twin bold concentric pink rings on g.under (ref 3708ms)!
            if (b > 0.05 && b < 0.55) {
              const k = (b - 0.05) / 0.50;
              for (let i = 0; i < 36; i++) {
                const a = -Math.PI / 2 + (i / 35 - 0.5) * 3.5, d = 18 + k * 142;
                const pxx = ex + Math.cos(a) * d, pyy = ey - 40 + Math.sin(a) * d + k * k * 88;
                if (g.part?.('petals','flip',(k*1.5+i*.23)%1,pxx,pyy,{rotation:a+k*3,scale:.72,alpha:1-k*.85})) continue;
          g.top.poly([pxx - 8.5, pyy, pxx, pyy - 4.4, pxx + 8.5, pyy, pxx, pyy + 4.4])
                  .fill({ color: i % 6 === 0 ? 0x46e03a : (i % 2 ? 0xff4294 : 0xd0164a), alpha: 0.98 * (1 - k * 0.85) })
                  .stroke({ color: 0x5c0820, width: 1.1, alpha: 0.85 * (1 - k * 0.85) });
              }
              baseL.ellipse(ex, ey, 36 + 76 * k, 15 + 32 * k).stroke({ color: 0xff52a4, width: 3.4, alpha: 0.94 * (1 - k) });
              baseL.ellipse(ex, ey, 20 + 54 * k, 9 + 22 * k).stroke({ color: 0xffa6d8, width: 2.6, alpha: 0.88 * (1 - k) });
            }
          }
        });
      },
      projectile() {},
      hit({ final }) { if (final && this._fin == null) this._fin = this._clock ?? 0; }
    },

    // ------------------------------------------------------------------ Petal Dance (pb-200, Grass G2)
    // Ref grass_PetalDance_2.jpg: dimmed arena + inverted cone of 7 alternating glowing pink & sky-blue halo rings + 28
    // swirling red & blue petals -> leans backward while dancing into foe -> grinds 4 hits -> white-pink finale flash & spray!
    petalDance: {
      drawStorm(g, x, y, rings, lean, spin, white, alpha) {
        if (alpha <= 0.02 || petalColumn(g,x,y+8,63,18*rings,lean,spin,alpha,Math.max(2,rings))) return;
        for (let r = 0; r < rings; r++) {
          const u = r / 6;
          const w = 28 + 42 * u, h = w * 0.30;
          const yy = y + 8 - u * 126, xx = x + lean * u * 44;
          const col = white ? 0xffffff : (r % 2 ? 0xff7cc8 : 0xb8e0ff);
          g.top.ellipse(xx, yy, w, h).stroke({ color: col, width: white ? 3.8 : 2.6, alpha: 0.94 * alpha });
          if (g.add) g.add.ellipse(xx, yy, w, h).stroke({ color: col, width: 5.5, alpha: 0.24 * alpha });
        }
        for (let k = 0; k < 28; k++) {
          const u = ((k * 0.13) + spin * 0.45) % 1;
          const a = spin * 6 + k * 2.35;
          const w = 28 + 44 * u;
          const px0 = x + lean * u * 44 + Math.cos(a) * w;
          const py0 = y + 8 - u * 126 + Math.sin(a) * w * 0.30;
          g.top.circle(px0, py0, 3.2).fill({ color: k % 2 ? 0xe8284e : 0x488eff, alpha: 0.96 * alpha });
        }
      },
      cast({ follow, windup = 0.22 }) {
        live(Math.max(0.16, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          this.drawStorm(g, at.x, at.y, 2 + Math.round(5 * t), 0, h.age * 2.5, false, 1);
        });
      },
      release({ follow }) {
        this._fin = null; this._clock = 0;
        live(1.30, (h, t, dt, g) => {
          this._clock = h.age;
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const vx = h.px === undefined ? 0 : (at.x - h.px) / Math.max(0.001, dt);
          h.px = at.x;
          h.lean = (h.lean ?? 0) + (Math.max(-1, Math.min(1, -vx / 520)) - (h.lean ?? 0)) * 0.28;
          if (h.age < 0.12) px.puff(baseL, at.x, (at.footY ?? (at.y + 22)) + 2, 16, 0x8e7254, 0.56 * (1 - h.age / 0.12));
          const fin = this._fin;
          if (fin == null) {
            this.drawStorm(g, at.x, at.y, 7, h.lean, h.age * 2.8, false, 1);
            return;
          }
          const b = h.age - fin;
          if (b < 0.14) {
            const sf = 1 - b / 0.14;
            this.drawStorm(g, at.x, at.y, 7, 0, h.age * 2.8, true, sf);
            if (g.add && flashPeak > 0) g.add.rect(at.x - 680, at.y - 440, 1360, 880).fill({ color: 0xffe4f4, alpha: 0.30 * sf * flashPeak });
          }
          if (b < 0.42) {
            const p = b / 0.42;
            blossomFall(g,at.x,at.y-22,p,1.5);
          for (let k = 0; k < 28; k++) {
              const a = (k / 28) * TAU + 0.1, d = 24 + p * 136;
              g.top.circle(at.x + Math.cos(a) * d, at.y - 26 + Math.sin(a) * d * 0.62 + p * p * 74, 3.6)
                .fill({ color: k % 2 ? 0xe8284e : 0x488eff, alpha: 0.96 * (1 - p) });
            }
            px.puff(baseL, at.x + 28, (at.footY ?? (at.y + 22)) + 2, 18, 0x8e7254, 0.52 * (1 - p));
          }
        });
      },
      hit({ final }) { if (final && this._fin == null) this._fin = this._clock ?? 0; }
    },

    ...createPbFoliageScripts(live, sharedInk),

    // ------------------------------------------------------------------ Seed Bomb (pb-242, Grass G3)
    // Ref grass_SeedBomb_2.jpg: 4 low-arc lobbed green seeds (4th larger & darker forest green) -> hits 1-3 pop crisp
    // yellow-green spiky starbursts + expanding bright-green oval rings on g.under + green flecks -> 4th explodes in a
    // lush yellow-green grassy puff + large tan dust cloud + persistent dark grey ground cracks on g.under!
    seedBomb: {
      cast({ follow, angle = 0, windup = 0.14 }) {
        this._n = 0;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.12, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          for (let k = 0; k < 3; k++) {
            g.top.moveTo(at.x - dir * (18 + k * 9 + t * 18), at.y - 12 + k * 10)
              .lineTo(at.x - dir * (38 + k * 9 + t * 18), at.y - 12 + k * 10)
              .stroke({ color: 0xffffff, width: 2.2, alpha: 0.78 * (1 - t * 0.5) });
          }
          if (Math.floor(h.age / 0.06) !== h.b) {
            h.b = Math.floor(h.age / 0.06);
            px.puff(baseL, at.x - dir * 16, (at.footY ?? (at.y + 22)) + 2, 11, 0x927454, 0.55);
          }
        });
      },
      projectile({ follow }) {
        const k = (this._n = (this._n ?? 0) + 1);
        const big = k >= 4;
        live(0.46, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const u = Math.min(1, h.age / 0.22);
          const y = at.y - 10 - Math.sin(u * Math.PI) * (big ? 36 : 28);
          const rx = big ? 14.5 : 10, ry = big ? 11 : 7.5;
          if (g.part?.('seeds','seed',u,at.x,y,{scale:rx/11,rotation:-.35+1.7*u})) return;
          g.top.ellipse(at.x, y, rx, ry).fill({ color: big ? 0x1d7a22 : 0x56e43a, alpha: 1 }).stroke({ color: 0x0c3c0e, width: 2.4, alpha: 0.98 });
          g.top.ellipse(at.x - rx * 0.28, y - ry * 0.28, rx * 0.36, ry * 0.28).fill({ color: 0xe6ffd0, alpha: 0.95 });
        });
      },
      hit({ x, y, groundY, final }) {
        const fy = (groundY ?? (y + 22)) + 4;
        if (!final) {
          live(0.26, (h, t, dt, g) => {
            const baseL = g.under ?? g.top;
            if (h.age < 0.16) {
              const bf = 1 - h.age / 0.16;
              spiky(g.top, x, y - 6, 46 * (0.85 + 0.25 * (1 - bf)), 10, 0x7ef038, 0.98 * bf, 0.2);
              spiky(g.top, x, y - 6, 22 * (0.85 + 0.25 * (1 - bf)), 10, 0xf8ffe8, 0.98 * bf, 0.5);
            }
            baseL.ellipse(x, fy, 30 + 30 * t, 12 + 12 * t).stroke({ color: 0x56ec3c, width: 3.2, alpha: 0.94 * (1 - t) });
          });
          pebbles(x, fy - 2, 8, 52, [74, 194, 52], 0.36, 3.4);
          return;
        }
        // 4th giant seed bomb: huge lush yellow-green grassy burst + big tan dust cloud + persistent dark grey ground cracks on g.under!
        live(0.52, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          g.part?.('seeds','split-pod',Math.min(1,t*3),x,fy-10,{scale:1.65,alpha:1-t});
          const k = Math.min(1, h.age / 0.14), f = 1 - t;
          baseL.ellipse(x, fy, 40 + 58 * k, 16 + 26 * k).stroke({ color: 0x62f442, width: 3.8, alpha: 0.96 * f });
          px.puff(baseL, x - 18, fy - 2, 30 + 16 * t, 0x8e7254, 0.78 * f);
          px.puff(baseL, x + 20, fy - 4, 26 + 14 * t, 0xa08260, 0.72 * f);
          if (h.age < 0.24) {
            const sf = 1 - h.age / 0.24;
            spiky(g.top, x, y - 8, 70 * (0.85 + 0.25 * (1 - sf)), 12, 0x8ef63a, 0.98 * sf, 0.3);
            spiky(g.top, x, y - 8, 34 * (0.85 + 0.25 * (1 - sf)), 12, 0xfaffea, 0.98 * sf, 0.6);
          }
          for (let i = 0; i < 20; i++) {
            const a = (i / 20) * TAU + 0.15, d = 16 + 60 * t + (i % 3) * 8;
            const lx = x + Math.cos(a) * d, ly = y - 8 + Math.sin(a) * d * 0.72 + t * t * 38;
            g.top.poly([lx - 7.5, ly, lx, ly - 4.2, lx + 7.5, ly, lx, ly + 4.2])
              .fill({ color: i % 2 ? 0x52dc34 : 0xbcf644, alpha: 0.96 * f }).stroke({ color: 0x165a14, width: 1.2, alpha: 0.88 * f });
          }
        });
        live(2.6, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const f = h.age < 2.2 ? 1 : Math.max(0, 1 - (h.age - 2.2) / 0.4);
          for (const [ox, oy, lx, ly] of [[-34, 2, -6, -4], [-26, 12, -2, 6], [-42, 14, -16, 20], [10, 4, 34, 12]]) {
            baseL.moveTo(x + ox, fy + oy).lineTo(x + lx, fy + ly).stroke({ color: 0x26221e, width: 3.0, alpha: 0.92 * f });
          }
        });
        pebbles(x, fy, 14, 72, [96, 74, 48], 0.44, 4.0);
      }
    },

    // ------------------------------------------------------------------ Sleep Powder (pb-261, Grass G3)
    // Ref grass_SleepPowder_2.jpg: delicate drifting horizontal ribbon of 36 tiny luminous cyan-white & pale-mint spore
    // motes floating softly from caster all the way across & around foe with dreamy cyan twinkle shimmer!
    sleepPowder: {
      release({ follow, foe, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const motes = Array.from({ length: 36 }, (_, i) => ({
          t0: (i / 36) * 0.34,
          spd: 0.44 + (i % 5) * 0.05,
          yOff: ((i * 23) % 35) - 17,
          wob: rand() * TAU,
          amp: 5.5 + (i % 3) * 3.5,
          r: 2.0 + (i % 3) * 1.15,
          cyan: i % 3 !== 0,
          star: i % 4 === 0
        }));
        live(0.95, (h, t, dt, g) => {
          const at = follow?.(), fo = foe?.();
          if (!at) return;
          const sx = at.x + dir * 16, sy = at.y - 16;
          const ex = fo ? (fo.x + dir * 24) : (sx + dir * 245);
          const ey = fo ? (fo.y - 12) : sy;
          const plated = powderPlume(g,sx,sy,fo?.x ?? ex,ey,h.age,true);
          if (h.age < 0.25 && g.add) {
            const ef = 1 - h.age / 0.25;
            g.add.ellipse(sx, sy, 20, 13).fill({ color: 0xbefcf4, alpha: 0.28 * ef });
          }
          // Soft dreamy cyan-mint mist washing over foe as the powder band arrives (0.42-0.90s)!
          if (fo && h.age >= 0.40 && h.age < 0.92) {
            const wf = Math.sin(((h.age - 0.40) / 0.52) * Math.PI);
            if (g.add) g.add.ellipse(fo.x, fo.y - 10, 30, 32).fill({ color: 0xaefcf4, alpha: 0.26 * wf });
          }
          if (plated) return;
          for (const m of motes) {
            const u = (h.age - m.t0) / m.spd;
            if (u < 0 || u > 1) continue;
            const env = u < 0.14 ? (u / 0.14) : (u > 0.72 ? Math.max(0, 1 - (u - 0.72) / 0.28) : 1);
            const px0 = sx + (ex - sx) * u;
            const py0 = sy + (ey - sy) * u + m.yOff * (0.35 + 0.9 * u) + Math.sin(u * 8 + m.wob) * m.amp;
            if (g.add) g.add.circle(px0, py0, m.r * 2.2).fill({ color: m.cyan ? 0x8ef8ec : 0xc6ffde, alpha: 0.34 * env });
            if (m.star) {
              star4(g.top, px0, py0, m.r * 2.1, m.cyan ? 0xd0fff8 : 0xeafff0, 0.94 * env);
            } else {
              g.top.circle(px0, py0, m.r * 1.15).fill({ color: m.cyan ? 0xbefcf6 : 0xe4ffec, alpha: 0.88 * env });
              g.top.circle(px0, py0, m.r * 0.55).fill({ color: 0xffffff, alpha: 0.98 * env });
            }
          }
        });
      },
      projectile() {},
      hit() {}
    },

    // ------------------------------------------------------------------ Solar Beam (pb-266, Grass G3)
    // Draw the charge at the actor's waist. The bright ray crosses the torso before
    // sweeping upward. Its eight trailing burns and the real contact stay on the floor.
    // Owner 2026-12-29 (「陽光巨炮本來就是他有一個弧度的掃射，然後也可以往對方身上塞兩種都可以」): every other cast is poured
    // straight into the foe instead, and keeps pouring while the foe slides back.
    solarBeam: {
      projectile() {},
      cast({ follow, windup = 0.34, angle = 0 }) {
        const side = Math.cos(angle) >= 0 ? 1 : -1;
        const chargeTime = Math.max(0.22, windup);
        live(chargeTime + 0.075, (h, t, dt, g) => {
          const at = follow?.();
          if (!at) return;
          const footY = (at.footY ?? at.y + 22) + 2;
          const muzzle = { x: (at.waistX ?? at.x) + side * 8, y: (at.waistY ?? at.y) - 6 };
          const charge = Math.min(1, h.age / chargeTime);
          const fade = Math.min(1, (1 - t) * 12);
          const ground = g.under ?? g.top;
          ground.ellipse(at.x, footY, 40 + 6*t, 17 + 3*t)
            .stroke({color:0xdde9ab,width:2,alpha:0.82 * fade});
          // A pair of seed leaves opens under the gathering sunlight.
          for (const sign of [-1, 1]) {
            g.part?.('grove', 'leaf-crown', charge, at.x + sign * (16 + 16 * charge), footY,
              {layer: 'under', flip: sign, scale: 0.62 + 0.46 * charge, alpha: fade * Math.min(1, charge * 5)});
          }
          sunlight(brush(g.top, muzzle, 0, 1.75), Math.min(1, charge / 0.65), h.age);
          for (let i = 0; i < 3; i++) {
            const phi = side * (i * TAU / 3 + charge * 3.2);
            const r = 48 - 32 * charge;
            g.part?.('grove', 'sap', 0, muzzle.x + Math.cos(phi) * r, muzzle.y + Math.sin(phi) * r,
              {rotation: phi + Math.PI, scale: 0.55 + charge * 0.35, alpha: Math.min(1, charge * 5) * fade});
          }
        });
      },
      release({ follow, foe, angle = 0 }) {
        const side = Math.cos(angle) >= 0 ? 1 : -1;
        const burns = [], first = follow?.();
        const pour = castTurn('pb-266', first?.casterId, first?.actionId) === 1;
        let line = null;
        live(2.8, (h, t, dt, g) => {
          const age = h.age;
          const at = age < 0.95 && follow?.();
          if (!h.ray) {
            if (!at) return;
            const target = foe?.();
            const x = (at.waistX ?? at.x) + side * 8, y = (at.waistY ?? at.y) - 6;
            const distance = target ? Math.hypot(target.x - x, target.y - y) : 235;
            const aim = target?.flight ? Math.atan2(target.y - y, target.x - x) : angle;
            h.ray = { x, y, aim, distance, arrival: Math.min(0.46, target?.flight ?? 0.15),
              lift: target?.flight ? (target.footY ?? target.y + 30) - target.y : (at.footY ?? y + 30) - y };
          }
          const o = h.ray, stop = age < 0.95 ? foe?.() : null;
          if (stop?.head) {
            // It boils a jet of water away: it reaches as far as the steam, and its own time waits.
            h.age -= dt; h.stopped = true;
            Object.assign(o, { aim: Math.atan2(stop.y - o.y, stop.x - o.x), distance: Math.hypot(stop.x - o.x, stop.y - o.y), arrival: age });
          } else if (h.stopped) {
            h.stopped = false; o.arrival = age;
            if (stop) Object.assign(o, { aim: Math.atan2(stop.y - o.y, stop.x - o.x), distance: Math.hypot(stop.x - o.x, stop.y - o.y) });
          }
          if (age < 0.95) {
            // The scene replaces the forecast with this action's immutable impact.
            // Lock it once, even when the hit displaced the target or ended its life.
            const contact = !o.locked && foe?.();
            if (contact?.groundY != null) {
              o.aim = Math.atan2(contact.y - o.y, contact.x - o.x);
              o.distance = Math.hypot(contact.x - o.x, contact.y - o.y);
              o.lift = contact.groundY - contact.y;
              o.arrival = age;
              o.locked = true;
            } else if (pour && o.locked && age < 0.62) {
              // A foe pushed back stays in the ray; one that gets away to the side does not take the ray along.
              const body = foe?.(true), dx = body ? body.x - o.x : 0, dy = body ? body.y - o.y : 0;
              if (body && Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - o.aim), Math.cos(Math.atan2(dy, dx) - o.aim))) < 0.35)
                o.distance += (Math.hypot(dx, dy) - o.distance) * Math.min(1, dt * 14);
            }
            const front = Math.min(1, age / Math.max(1 / 60, o.arrival));
            const sweep = Math.min(1, Math.max(0, (age - o.arrival - 0.055) / Math.max(0.08, 0.80 - o.arrival - 0.055)));
            const turn = pour ? 0 : side * (0.52 * (1 - front) ** 2 - 0.46 * sweep);
            // A caster that falls or is broken off takes its light with it.
            if (!at && o.gone == null) o.gone = age;
            const thin = Math.min(1, (0.95 - age) / 0.12, o.gone == null ? 1 : Math.max(0, 1 - (age - o.gone) / 0.1)) * (pour ? 1.18 + 0.08 * Math.sin(age * 44) : 1);
            const reach = o.distance * (0.25 + 0.75 * front) + (pour ? 0 : 40 * sweep);
            const ex = o.x + Math.cos(o.aim + turn) * reach, ey = o.y + Math.sin(o.aim + turn) * reach;
            // Let the source follow the animation without dragging the distal end with it.
            const x = at ? (at.waistX ?? at.x) + side * 8 : o.x;
            const y = at ? (at.waistY ?? at.y) - 6 : o.y;
            const ang = Math.atan2(ey - y, ex - x);
            solarRay(brush(g.top, { x, y }, ang), Math.hypot(ex - x, ey - y), age, 2.45 * thin);
            if (o.gone == null) line = { from: { x, y }, to: { x: ex, y: ey } };
            g.part?.('grove', 'sap', 0, ex, ey, { rotation: ang, scale: 1.35 * thin, alpha: thin });
            // Sample by swept distance so a slow frame cannot skip a mark.
            if (pour && front >= 1) {
              pixelImpact(brush(g.top, { x: ex, y: ey }, 0, 1.9), (age * 5) % 1, "sun");
              for (let i = 0; i < 3; i++) {
                const q = (age * 3.4 + i / 3) % 1, a = o.aim + Math.PI + (i - 1) * 0.8;
                g.part?.('grove', 'sap', 0, ex + Math.cos(a) * 46 * q, ey + Math.sin(a) * 34 * q - 22 * Math.sin(Math.PI * q),
                  { rotation: a, scale: 0.95 - 0.4 * q, alpha: thin * (1 - q * q) });
              }
            }
            while (!pour && burns.length < Math.floor(sweep * 8)) {
              const u = (burns.length + 1) / 8;
              const dir = o.aim - side * 0.46 * u;
              burns.push([o.x + Math.cos(dir) * (o.distance + 40 * u),
                o.y + Math.sin(dir) * (o.distance + 40 * u) + o.lift, age]);
            }
          }
          const ground = g.under ?? g.top;
          burns.forEach(([x, y, born], i) => {
            scorch(brush(ground, {x, y}, 0, 1.25), (age - born) / (2.8 - born), i + 1);
            const smoke = age - born;
            if (smoke < 0.22) px.puff(ground, x, y - smoke * 26, 9 + smoke * 18, 0xc8d2bc, 0.45 * (1 - smoke / 0.22));
          });
        });
        if (!api.reducedMotion) followStream(live, BEAM_DRESS['pb-266'], () => { const drawn = line; line = null; return drawn; }, 0.95);
      },
      hit({ x, y, groundY = y + 30 }) {
        live(0.28, (h, t, dt, g) => {
          pixelImpact(brush(g.top, { x, y }, 0, 2.4), t, "sun");
          for (const side of [-1, 1]) {
            g.part?.('grove', 'sap', 0, x + side * 38 * t, y - 48 * t * (1 - t),
              {flip: side, rotation: side * (t - 0.55), scale: 1.08 - 0.45 * t, alpha: 1 - t * t});
          }
        });
        live(2.55, (h, t, dt, g) => {
          scorch(brush(g.under ?? g.top, { x, y: groundY }, 0, 1.85), t, 9);
          if (h.age < 0.32) g.part?.('grove', 'leaf-crown', h.age / 0.32, x, groundY,
            {layer: 'under', scale: 1.55, alpha: 1 - (h.age / 0.32) ** 2});
        });
      }
    },

    // ------------------------------------------------------------------ Spiky Shield (pb-270, Grass G3)
    // Ref grass_SpikyShield_4.jpg: braced guard -> bold high-contrast woody-tan/ochre thorny bramble arch with thick
    // dark-outlined overlapping spikes framing a translucent mint-green domed barrier + crisp snap-open ground ring on
    // g.under -> bright emerald 4-point parry glint -> cohesive synchronized retraction & thorn/leaf scatter!
    spikyShield: {
      drawShield(g, cx, cy, dir, open, alpha, flashAmt, disp) {
        if (open <= 0.05 || alpha <= 0.02) return;
        const w = 28 * open, topH = 44 * open, botH = 30 * open;
        // 1) Translucent mint-green domed arch barrier panel behind the woody thorny rim!
        const dome = [
          cx - w * 0.92, cy + botH,
          cx - w * 0.92, cy - topH * 0.45,
          cx - w * 0.62, cy - topH * 0.90,
          cx, cy - topH * 0.98,
          cx + w * 0.62, cy - topH * 0.90,
          cx + w * 0.92, cy - topH * 0.45,
          cx + w * 0.92, cy + botH
        ];
        // The panel is a wall of green vines standing in front of the body, bowed the same way as the woody rim.
        const strand = (x0, y0, xm, ym, x1, y1) => Array.from({ length: 9 }, (_, i) => {
          const u = i / 8, v = 1 - u;
          return [cx + dir * w * (v * v * x0 + 2 * v * u * xm + u * u * x1), cy + (v * v * y0 + 2 * v * u * ym + u * u * y1)];
        });
        const woven = sharedInk?.limb(g.top, strand(0.72, botH, 1.05, -topH * 0.1, 0.4, -topH * 0.86), 0.85, { alpha });
        if (woven) {
          sharedInk.limb(g.top, strand(0.34, botH, 0.72, -topH * 0.1, 0.02, -topH * 0.92), 0.85, { alpha });
          sharedInk.limb(g.top, strand(-0.02, botH * 0.9, 0.36, -topH * 0.1, -0.32, -topH * 0.88), 0.7, { alpha });
        } else g.top.poly(dome)
          .fill({ color: 0x8ef5ba, alpha: (0.34 + 0.24 * flashAmt) * alpha })
          .stroke({ color: 0xe6fff0, width: 2.6, alpha: 0.88 * alpha });
        if (g.add && (!woven || flashAmt > 0.05)) g.add.poly(dome).fill({ color: 0xc8ffe4, alpha: (0.18 + 0.28 * flashAmt) * alpha });
        // 2) Bold curved woody-tan/ochre bramble vine arch crowning top & sweeping down the front face (high contrast over green turf)!
        const archPts = [];
        const segs = 12;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          // Sweeps from upper-back crown (-0.55*w, -topH) over top arch down front edge (+w, +botH)!
          let ax, ay, nx, ny;
          if (u < 0.35) {
            const k = u / 0.35;
            ax = cx + dir * (-w * 0.55 + k * (w * 1.48));
            ay = cy - topH + Math.sin(k * Math.PI) * (-5 * open) + k * (topH * 0.14);
            nx = dir * (0.25 + 0.35 * k); ny = -0.95 + 0.25 * k;
          } else {
            const k = (u - 0.35) / 0.65;
            ax = cx + dir * (w * 0.93 + Math.sin(k * Math.PI) * 9 * open + disp * 10);
            ay = cy - topH * 0.86 + k * (topH * 0.86 + botH);
            nx = dir * 1.0; ny = (k - 0.5) * 0.48;
          }
          const nl = Math.hypot(nx, ny) || 1;
          archPts.push([ax, ay, nx / nl, ny / nl]);
        }
        // Thick gnarled woody-tan bramble vine body with bold dark-brown pixel outline!
        if (!sharedInk?.limb(g.top, archPts, 0.9 * Math.max(0.5, open), { wood: true, alpha })) for (let i = 1; i < archPts.length; i++) {
          const [x1, y1] = archPts[i - 1], [x2, y2] = archPts[i];
          g.top.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0x2c1d0a, width: 12.5 * open, alpha: 0.98 * alpha });
          g.top.moveTo(x1, y1).lineTo(x2, y2).stroke({ color: 0xc29e52, width: 7.5 * open, alpha: 0.98 * alpha });
          g.top.moveTo(x1 - dir * 1.5, y1 - 1.5).lineTo(x2 - dir * 1.5, y2 - 1.5).stroke({ color: 0xe8d086, width: 3.0 * open, alpha: 0.92 * alpha });
        }
        // 13 chunky overlapping woody-tan & pale-cream spikes with crisp dark outlines radiating along the arch!
        for (let i = 0; i < archPts.length; i++) {
          const [px0, py0, nx, ny] = archPts[i];
          const tx = -ny, ty = nx;
          const len = (17 + (i % 2) * 5 + disp * 6) * open;
          const bw = (5.4 + (i % 2) * 1.0) * open;
          if (g.part?.('foliage', 'thorn', 0, px0, py0,
            {rotation: Math.atan2(ny, nx), scale: len / 13, alpha})) continue;
          const tipX = px0 + nx * len, tipY = py0 + ny * len;
          g.top.poly([px0 - tx * bw, py0 - ty * bw, tipX, tipY, px0 + tx * bw, py0 + ty * bw])
            .fill({ color: i % 2 ? 0xe0c87a : 0xb59042, alpha: 0.98 * alpha })
            .stroke({ color: 0x281a08, width: 2.0, alpha: 0.98 * alpha });
        }
      },
      cast({ follow, angle = 0, windup = 0.16 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.10, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const footY = (at.footY ?? (at.y + 22)) + 2;
          const open = 0.25 + 0.75 * Math.min(1, t * 1.25);
          // Smooth bottom-up bramble unfold + immediate snap-open emerald ground ring!
          baseL.ellipse(at.x, footY, 26 + 34 * t, 11 + 14 * t).stroke({ color: 0x8af6a0, width: 3.4, alpha: 0.92 * (1 - t * 0.4) });
          this.drawShield(g, at.x + dir * 24, at.y - 8 + (1 - open) * 20, dir, open, 0.96, 1 - t * 0.6, 0);
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(0.90, (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const cx = at.x + dir * 24, cy = at.y - 8, footY = (at.footY ?? (at.y + 22)) + 2;
          // Synchronized cohesive fadeout & gentle retraction (0.68-0.90s) so dome & thorns dissolve together cleanly!
          const fade = h.age < 0.66 ? 1 : Math.max(0, 1 - (h.age - 0.66) / 0.24);
          const disp = h.age < 0.66 ? 0 : (h.age - 0.66) / 0.24;
          const scale = h.age < 0.66 ? 1 : (1 - disp * 0.18);
          const snapFlash = h.age < 0.10 ? (1 - h.age / 0.10) : 0;
          if (h.age < 0.22) {
            const p = h.age / 0.22;
            baseL.ellipse(at.x, footY, 44 + 32 * p, 18 + 13 * p).stroke({ color: 0x9cf8b4, width: 3.0, alpha: 0.88 * (1 - p) });
          }
          this.drawShield(g, cx, cy, dir, scale, fade, snapFlash, disp);
          // Crisp bright emerald 4-point parry starburst + secondary ground pulse (0.30-0.64s, ref 8561ms-8766ms)!
          if (h.age >= 0.30 && h.age < 0.64) {
            const p = (h.age - 0.30) / 0.34;
            const pf = 1 - p;
            baseL.ellipse(at.x, footY, 34 + 50 * p, 14 + 20 * p).stroke({ color: 0x9cf8a8, width: 3.4, alpha: 0.90 * pf });
            if (p < 0.58) {
              const sf = 1 - p / 0.58;
              star4(g.top, cx + dir * 12, cy - 2, 32 * (0.8 + 0.35 * (1 - sf)), 0x4ae844, 0.98 * sf);
              star4(g.top, cx + dir * 12, cy - 2, 16 * (0.8 + 0.35 * (1 - sf)), 0xffffff, 0.98 * sf);
            }
          }
          // Subtle dissolving woody-thorn & green leaf flecks during synchronized retraction (0.66-0.90s)!
          if (disp > 0.05) {
            for (let k = 0; k < 6; k++) {
              const a = (k / 6 - 0.5) * 2.2;
              const fx = cx + dir * (20 + disp * 26) + Math.cos(a) * disp * 18;
              const fy = cy - 24 + k * 11 + Math.sin(a) * disp * 14;
              g.top.rect(Math.round(fx - 2), Math.round(fy - 2), 4.5, 4.5)
                .fill({ color: k % 2 ? 0xd8be72 : 0x7ef698, alpha: 0.90 * fade });
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Spore (pb-274, Grass G3)
    // Ref grass_Spore_2.jpg: pale yellow puff at caster's crown -> 2 arching dusty pale-yellow spore ribbons (upper arch
    // + lower slight dip forming an almond silhouette) converging on foe -> swirling yellow spore halo descending over
    // foe's head -> pale yellow ground spot on g.under + adhering pollen below the slowed target.
    spore: {
      cast({ follow, windup = 0.14 }) {
        live(Math.max(0.10, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          px.puff(g.top, at.x, at.y - 26, 16 + 11 * t, 0xe8ee9a, 0.68 * t);
        });
      },
      release({ follow, foe, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        this._foe = foe;
        const travel = 0.30;
        live(1.05, (h, t, dt, g) => {
          const at = follow?.(), fo = foe?.();
          if (!at || !fo) return;
          const baseL = g.under ?? g.top;
          const sx = at.x + dir * 10, sy = at.y - 22;
          const ex = fo.x, ey = fo.y - 10;
          const footY = (fo.footY ?? (fo.y + 22)) + 2;
          const plated = powderPlume(g,sx,sy,ex,ey,h.age,false);
          if (!plated && h.age < 0.48) {
            const headU = Math.min(1, h.age / travel);
            const tailU = Math.max(0, (h.age - 0.24) / 0.24);
            const steps = 16;
            for (const archH of [-50, 18]) {
              for (let i = 0; i < steps; i++) {
                const u = i / steps;
                if (u < tailU || u > headU) continue;
                const px0 = sx + (ex - sx) * u;
                const py0 = sy + (ey - sy) * u + Math.sin(u * Math.PI) * archH;
                const jitter = Math.sin(i * 3.7 + h.age * 16) * 4.5;
                g.top.circle(px0, py0 + jitter, 7.2).fill({ color: 0xe6ee98, alpha: 0.62 });
                g.top.circle(px0 + jitter * 0.6, py0 - jitter * 0.4, 3.8).fill({ color: 0xfaffd4, alpha: 0.90 });
              }
            }
          }
          if (h.age >= 0.28 && h.age < 0.80) {
            const p = (h.age - 0.28) / 0.52;
            const rf = 1 - p * 0.70;
            const ry = (ey - 36) + p * 42;
            g.top.ellipse(ex, ry, 28, 11).stroke({ color: 0xf0f69e, width: 5.5, alpha: 0.92 * rf });
            g.top.ellipse(ex, ry, 23, 8.5).stroke({ color: 0xffffe0, width: 2.6, alpha: 0.96 * rf });
            if (g.add) g.add.ellipse(ex, ey, 28, 30).fill({ color: 0xeef4a0, alpha: 0.34 * Math.sin(p * Math.PI) });
          }
          if (h.age >= 0.42) {
            const sf = Math.min(1, (h.age - 0.42) / 0.14);
            baseL.ellipse(ex, footY, 32, 13).fill({ color: 0xd8e288, alpha: 0.62 * sf });
            // The live bolt slows the target. Leave adhering pollen at its feet.
            const phase = Math.min(1, (h.age - 0.42) / 0.55);
            if (!g.part?.('spores', 'amber-specks', phase, ex, footY - 5,
              {scale: 0.84, alpha: sf * (1 - phase * 0.5)})) {
              for (let k = 0; k < 5; k++) {
                const a = k * 2.4;
                g.top.rect(ex + Math.cos(a) * 13, footY - 7 + Math.sin(a) * 5, 3, 3)
                  .fill({color: 0xf0da88, alpha: sf * (1 - phase * 0.5)});
              }
            }
          }
        });
      },
      projectile() {},
      hit({x, y}) {
        live(0.11, (h, t, dt, g) => {
          const fade = 1 - t;
          const radius = 6 + 11 * t;
          for (let i = 0; i < 3; i++) {
            const angle = i * TAU / 3 - Math.PI / 2;
            const cx = x + radius * Math.cos(angle), cy = y + radius * Math.sin(angle);
            g.top.rect(cx - 3, cy - 3, 6, 6).fill({color: 0x997237, alpha: fade});
            g.top.rect(cx - 2, cy - 2, 3, 3).fill({color: 0xffefaa, alpha: fade});
          }
        });
      }
    },

    // ------------------------------------------------------------------ Synthesis (pb-288, Grass G3)
    // Ref grass_Synthesis_2.jpg: organic curved reclining wooden tree branch (~3.6x body width, upturned tips,
    // 4 curved side boughs + lush multi-layered dark-outlined emerald leaf clusters framing caster & tips) sprouts
    // smoothly along g.under -> 6 glowing emerald nutrient orbs flow inward along the curved bough into caster ->
    // celebratory upward hop with rising brown specks & bright emerald healing sparkles!
    synthesis: {
      drawLeafCluster(g, x, y, ang, sc, alpha, count, part) {
        if (part?.('grove', 'leaf-crown', 0.12 * count, x, y,
          {layer: 'under', rotation: ang + Math.PI / 2, scale: sc * Math.sqrt(count / 5), alpha})) return;
        const half = (count - 1) / 2;
        for (let k = 0; k < count; k++) {
          const a = ang + (k - half) * 0.42;
          const len = (17 + (k % 2) * 5) * sc;
          const c = Math.cos(a) * len, s2 = Math.sin(a) * len;
          const nx = -s2 * 0.44, ny = c * 0.44;
          g.poly([x, y, x + c * 0.48 + nx, y + s2 * 0.48 + ny, x + c, y + s2, x + c * 0.48 - nx, y + s2 * 0.48 - ny])
            .fill({ color: k % 2 === 0 ? 0x62ee42 : 0x2ec028, alpha }).stroke({ color: 0x0e4612, width: 1.8, alpha });
        }
      },
      drawBough(g, pts, w0, w1, alpha) {
        if (sharedInk?.limb(g, pts, w0 > 10 ? 0.95 : 0.65, { wood: true, alpha })) return;
        for (let i = 1; i < pts.length; i++) {
          const u = i / (pts.length - 1);
          const w = w0 + (w1 - w0) * u;
          const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
          g.moveTo(ax, ay).lineTo(bx, by).stroke({ color: 0x2c1e0a, width: w + 4.8, alpha });
          g.moveTo(ax, ay).lineTo(bx, by).stroke({ color: 0x9c8242, width: w, alpha });
          g.moveTo(ax, ay - 1.6).lineTo(bx, by - 1.6).stroke({ color: 0xd0b872, width: w * 0.44, alpha: 0.88 * alpha });
        }
      },
      drawTree(g, cx, fy, grow, alpha, part) {
        if (grow <= 0.05 || alpha <= 0.02) return;
        const hw = 114 * grow;
        // Main curved cradling horizontal trunk with gently upturned tips (ref grass_Synthesis_2.jpg 656ms-1257ms)!
        const leftTrunk = [
          [cx, fy + 2], [cx - hw * 0.34, fy + 6], [cx - hw * 0.68, fy + 4], [cx - hw, fy - 12 * grow]
        ];
        const rightTrunk = [
          [cx, fy + 2], [cx + hw * 0.36, fy + 4], [cx + hw * 0.70, fy + 1], [cx + hw, fy - 16 * grow]
        ];
        const upLeft = [[cx - hw * 0.18, fy + 3], [cx - hw * 0.30, fy - 14 * grow], [cx - hw * 0.44, fy - 34 * grow]];
        const upRight = [[cx + hw * 0.16, fy + 2], [cx + hw * 0.28, fy - 16 * grow], [cx + hw * 0.42, fy - 38 * grow]];
        const lowLeft = [[cx - hw * 0.22, fy + 5], [cx - hw * 0.42, fy + 18 * grow], [cx - hw * 0.64, fy + 26 * grow]];
        const lowMid = [[cx + hw * 0.04, fy + 4], [cx + hw * 0.08, fy + 22 * grow], [cx - hw * 0.04, fy + 36 * grow]];
        this.drawBough(g, leftTrunk, 13.5, 6.2, alpha);
        this.drawBough(g, rightTrunk, 13.5, 6.2, alpha);
        this.drawBough(g, upLeft, 8.2, 4.4, alpha);
        this.drawBough(g, upRight, 8.2, 4.4, alpha);
        this.drawBough(g, lowLeft, 7.6, 4.0, alpha);
        this.drawBough(g, lowMid, 7.8, 4.2, alpha);
        // Lush leafy crown framing behind caster + vibrant leaf clusters at every branch tip!
        const sc = Math.min(1, grow * 1.15);
        this.drawLeafCluster(g, cx, fy - 24 * grow, -Math.PI * 0.5, sc * 1.25, alpha, 7, part);
        this.drawLeafCluster(g, cx - hw * 0.44, fy - 34 * grow, -2.05, sc * 1.08, alpha, 5, part);
        this.drawLeafCluster(g, cx + hw * 0.42, fy - 38 * grow, -1.05, sc * 1.08, alpha, 5, part);
        this.drawLeafCluster(g, cx - hw, fy - 12 * grow, -2.75, sc * 1.0, alpha, 5, part);
        this.drawLeafCluster(g, cx + hw, fy - 16 * grow, -0.35, sc * 1.0, alpha, 5, part);
        this.drawLeafCluster(g, cx - hw * 0.64, fy + 26 * grow, 2.5, sc * 0.95, alpha, 4, part);
        this.drawLeafCluster(g, cx - hw * 0.04, fy + 36 * grow, 1.7, sc * 1.0, alpha, 5, part);
      },
      cast({ follow, windup = 0.32 }) {
        live(Math.max(0.24, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          const grow = Math.min(1, h.age / 0.16);
          this.drawTree(baseL, at.x, fy, grow, 0.98, g.part);
          if (h.age >= 0.09) {
            const flow = (h.age - 0.09) / Math.max(0.14, windup - 0.09);
            for (let k = 0; k < 6; k++) {
              const side = k % 2 ? 1 : -1;
              const u = (flow * 1.7 + (k * 0.22)) % 1;
              const d = 1 - u;
              const mx = at.x + side * 108 * d;
              const my = fy + 4 * (1 - d * d) - 14 * d * d * d;
              if (g.add) g.add.circle(mx, my, 10.5).fill({ color: 0x62ff48, alpha: 0.40 });
              g.top.circle(mx, my, 6.5).fill({ color: 0x5ef848, alpha: 0.94 });
              g.top.circle(mx, my, 3.2).fill({ color: 0xf4ffe8, alpha: 0.98 });
            }
          }
        });
      },
      release({ follow }) {
        live(2.6, (h, t, dt, g) => {
          const at = follow?.();
          const baseL = g.under ?? g.top;
          if (at && h.x === undefined) { h.x = at.x; h.y = (at.footY ?? (at.y + 22)) + 2; }
          if (h.x === undefined) return;
          const f = h.age < 2.2 ? 1 : Math.max(0, 1 - (h.age - 2.2) / 0.4);
          this.drawTree(baseL, h.x, h.y, 1, 0.98 * f, g.part);
          // Warm emerald healing glow + celebratory rising green sparkles & tiny brown flecks during hop (0.00-0.75s)!
          if (at && h.age < 0.78) {
            const hf = 1 - h.age / 0.78;
            if (g.add) g.add.ellipse(at.x, at.y - 12, 34, 38).fill({ color: 0x80ff68, alpha: 0.26 * Math.sin((1 - hf) * Math.PI) });
            for (let k = 0; k < 10; k++) {
              const sx = at.x + Math.cos(k * 1.15 + h.age * 3.2) * (16 + (k % 3) * 10);
              const sy = at.y - 8 - h.age * 82 - (k % 3) * 14;
              if (k % 3 !== 2) star4(g.top, sx, sy, 7.5 * hf + 2, 0x7eff60, 0.98 * hf);
              else g.top.rect(Math.round(sx - 2), Math.round(sy - 2), 4.5, 4.5).fill({ color: 0x7e5a32, alpha: 0.90 * hf });
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Wood Hammer (pb-321, Grass G3)
    // Ref grass_WoodHammer_2.jpg: giant rounded cylindrical bark-grained wooden log hammer (with end growth rings &
    // vine-wrapped handle!) grows overhead while caster strides forward gripping the handle -> heavy diagonal rear
    // cock-back tilt (4516-4774ms) -> explosive clockwise downswing hitting vertical AT EXACT BLACK B&W impact frame ->
    // vertical planted log with visible horizontal handle back to caster + soft full-volume white-hot bloom + 16 wide
    // speed-lines + wide mint ground shockwave ring & persistent dark grey spiderweb ground cracks cleanly on g.under!
    woodHammer: {
      drawMallet(g, pivotX, pivotY, ang, scale, whiteGlow, alpha, addG = null, part, own = null) {
        if (scale <= 0.04 || alpha <= 0.02) return;
        const c = Math.cos(ang), s2 = Math.sin(ang);
        const nx = -s2, ny = c;
        const handleLen = 58 * scale;
        const headW = 46 * scale, headH = 22 * scale;
        const hx = pivotX + c * handleLen, hy = pivotY + s2 * handleLen;
        // Soft full-volume radial white-hot glow (NO boxy white rectangle!) during downswing & slam!
        if (whiteGlow > 0.05 && addG) {
          addG.circle(hx, hy, (headW + 18) * (0.85 + 0.25 * whiteGlow)).fill({ color: 0xffffff, alpha: 0.42 * whiteGlow * alpha });
          addG.circle(hx, hy, headW * 0.85).fill({ color: 0xfffce0, alpha: 0.55 * whiteGlow * alpha });
        }
        if (own && part?.(OWN_WEAPON_PACK, own, 0, pivotX, pivotY, {rotation: ang, scale: scale * OWN_WEAPON_TEXEL, alpha})) return;
        if (part?.('grove', 'log-maul', whiteGlow > 0.35 ? 1 : 0, pivotX, pivotY,
          {rotation: ang, scale: scale * 1.75, alpha})) return;
        // Straight wooden handle wrapped in green vine extending cleanly from caster's hands into the log!
        g.moveTo(pivotX, pivotY).lineTo(hx, hy).stroke({ color: 0x2e1a08, width: 11.5 * scale, alpha });
        g.moveTo(pivotX, pivotY).lineTo(hx, hy).stroke({ color: 0x945e2a, width: 7.2 * scale, alpha });
        const vx = pivotX + c * handleLen * 0.52, vy = pivotY + s2 * handleLen * 0.52;
        g.moveTo(vx - nx * 5.2 * scale, vy - ny * 5.2 * scale).lineTo(vx + nx * 5.2 * scale + c * 6 * scale, vy + ny * 5.2 * scale + s2 * 6 * scale)
          .stroke({ color: 0x46d838, width: 3.4 * scale, alpha });
        // Rounded cylindrical log mallet head (rounded far cap + body + pale cut-wood growth-ring near cap)!
        const capR = headH * 0.92;
        const farX = hx + nx * headW * 0.92, farY = hy + ny * headW * 0.92;
        const nearX = hx - nx * headW * 0.92, nearY = hy - ny * headW * 0.92;
        g.circle(farX, farY, capR).fill({ color: 0x7d4b1e, alpha }).stroke({ color: 0x2e1808, width: 3.0, alpha });
        const logPts = [
          hx - nx * headW * 0.92 - c * headH, hy - ny * headW * 0.92 - s2 * headH,
          hx + nx * headW * 0.92 - c * headH, hy + ny * headW * 0.92 - s2 * headH,
          hx + nx * headW * 0.92 + c * headH, hy + ny * headW * 0.92 + s2 * headH,
          hx - nx * headW * 0.92 + c * headH, hy - ny * headW * 0.92 + s2 * headH
        ];
        g.poly(logPts).fill({ color: 0x945c2a, alpha }).stroke({ color: 0x2e1808, width: 3.0, alpha });
        // Sunlit top strip & dark bark grain streaks!
        const hiPts = [
          hx - nx * headW * 0.88 + c * headH * 0.16, hy - ny * headW * 0.88 + s2 * headH * 0.16,
          hx + nx * headW * 0.88 + c * headH * 0.16, hy + ny * headW * 0.88 + s2 * headH * 0.16,
          hx + nx * headW * 0.88 + c * headH * 0.84, hy + ny * headW * 0.88 + s2 * headH * 0.84,
          hx - nx * headW * 0.88 + c * headH * 0.84, hy - ny * headW * 0.88 + s2 * headH * 0.84
        ];
        g.poly(hiPts).fill({ color: 0xc28648, alpha: 0.78 * alpha });
        for (const off of [-0.42, 0.0, 0.44]) {
          g.moveTo(hx - nx * headW * 0.72 + c * headH * off, hy - ny * headW * 0.72 + s2 * headH * off)
            .lineTo(hx + nx * headW * 0.76 + c * headH * off, hy + ny * headW * 0.76 + s2 * headH * off)
            .stroke({ color: 0x522e10, width: 1.6 * scale, alpha: 0.70 * alpha });
        }
        // Lighter cut-wood end cap with growth rings!
        g.circle(nearX, nearY, capR).fill({ color: 0xdeb476, alpha }).stroke({ color: 0x3a200a, width: 2.6, alpha });
        g.circle(nearX, nearY, capR * 0.56).stroke({ color: 0x8a5624, width: 1.7, alpha });
        g.circle(nearX, nearY, capR * 0.24).fill({ color: 0x9c662e, alpha: 0.75 * alpha });
        // Soft white-hot inner wash over the log face right at impact bloom (PB 5061-5316ms)!
        if (whiteGlow > 0.35) {
          g.circle(hx, hy, headW * 0.72).fill({ color: 0xffffff, alpha: Math.min(0.88, (whiteGlow - 0.35) * 1.4) * alpha });
        }
      },
      cast({ follow, angle = 0, windup = 0.24, speciesId = null }) {
        const own = ownHammerOf(speciesId);
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        this._dir = dir; this._hit = false;
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 22)) + 2;
          baseL.ellipse(at.x, fy, 32, 14).fill({ color: 0x8ef290, alpha: 0.46 * t });
          this.drawMallet(g.top, at.x, at.y - 14, -Math.PI * 0.5, 0.35 + 0.65 * t, 0, 0.98, g.add, g.part, own);
        });
      },
      release({ follow, foe, angle = 0, speciesId = null }) {
        const own = ownHammerOf(speciesId);
        this._hit = false;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        live(0.65, (h, t, dt, g) => {
          if (this._hit) { h.age = h.life; return; }
          const at = follow?.(), target = foe?.();
          if (!at) return;
          const gripX = (at.waistX ?? at.x) + dx * 10;
          const gripY = (at.waistY ?? at.y) - 12 + dy * 6;
          const endX = target?.x ?? gripX + dx * 58;
          const endY = target ? (target.footY ?? target.y + 22) - 12 : gripY + dy * 58;
          const distance = Math.hypot(endX - gripX, endY - gripY);
          // Project the weapon on the attack plane; only its overhead lift is screen-up.
          const approach = Math.min(1, Math.max(0, (145 - distance) / 82));
          const swing = approach * Math.min(1, h.age / 0.105);
          const reach = swing * swing;
          const headX = gripX - dx * 11 * (1 - reach) + (endX - gripX) * reach;
          const headY = gripY - (53 + dy * 9) * (1 - reach) + (endY - gripY) * reach;
          const weaponAngle = Math.atan2(headY - gripY, headX - gripX);
          const scale = Math.min(1.16, Math.max(0.42, Math.hypot(headX - gripX, headY - gripY) / 58));
          const glow = reach * 0.86;
          this.drawMallet(g.top, gripX, gripY, weaponAngle, scale, glow, 0.98, g.add, g.part, own);
        });
      },
      hit({ x, y, groundY, angle = 0, caster, speciesId = null }) {
        const own = ownHammerOf(speciesId);
        this._hit = true;
        const fy = (groundY ?? (y + 22)) + 4;
        const source = caster?.();
        const impactY = fy - 12;
        const sourceX = source ? (source.waistX ?? source.x) : x - Math.cos(angle) * 58;
        const sourceY = source ? (source.waistY ?? source.y) - 12 : impactY - Math.sin(angle) * 58;
        const weaponAngle = Math.atan2(impactY - sourceY, x - sourceX);
        // 1) Bold persistent deep-grey radial spiderweb ground cracks cleanly on g.under (ref 5416ms-5515ms)!
        live(3.2, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const f = h.age < 2.8 ? 1 : Math.max(0, 1 - (h.age - 2.8) / 0.4);
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * TAU + 0.18;
            const len = 48 + (i % 3) * 18;
            const mx = x + Math.cos(a) * len * 0.55, my = fy + Math.sin(a) * len * 0.28;
            const ex = x + Math.cos(a + 0.14) * len, ey = fy + Math.sin(a + 0.14) * len * 0.44;
            baseL.moveTo(x, fy).lineTo(mx, my).lineTo(ex, ey).stroke({ color: 0x221e1c, width: 3.2, alpha: 0.92 * f });
          }
        });
        // 2) Vertical planted log hammer with horizontal handle anchored back to caster + soft white-hot burst + 16 wide speed-lines + mint ground ring!
        live(0.48, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const shrink = h.age < 0.34 ? 1 : Math.max(0, 1 - (h.age - 0.34) / 0.14);
          if (shrink > 0.05) {
            const reach = 58 * shrink;
            const gripX = x - Math.cos(weaponAngle) * reach;
            const gripY = impactY - Math.sin(weaponAngle) * reach;
            const bloom = Math.max(0, 1 - h.age / 0.18);
            this.drawMallet(g.top, gripX, gripY, weaponAngle, shrink, bloom, 0.98, g.add, g.part, own);
          }
          if (h.age < 0.26) {
            const bf = 1 - h.age / 0.26;
            if (g.add) g.add.circle(x, fy - 24, 82 * (0.85 + 0.35 * (1 - bf))).fill({ color: 0xffffff, alpha: 0.62 * bf });
            g.top.circle(x, fy - 24, 34 * bf).fill({ color: 0xffffff, alpha: 0.84 * bf });
            for (let i = 0; i < 16; i++) {
              const a = (i / 16) * TAU + 0.1;
              const r0 = 32 + 48 * (1 - bf), r1 = r0 + 82 * bf + 24;
              g.top.moveTo(x + Math.cos(a) * r0, fy - 20 + Math.sin(a) * r0 * 0.72)
                .lineTo(x + Math.cos(a) * r1, fy - 20 + Math.sin(a) * r1 * 0.72)
                .stroke({ color: 0xffffff, width: 3.4, alpha: 0.98 * bf });
            }
          }
          if (h.age > 0.08) {
            const rp = Math.min(1, (h.age - 0.08) / 0.38);
            baseL.ellipse(x, fy, 48 + 106 * rp, 22 + 46 * rp).stroke({ color: 0xa2fca8, width: 3.8, alpha: 0.94 * (1 - rp * 0.85) });
          }
        });
        for (let i = 0; i < 16; i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'px', x, y: fy - 18, vx: Math.cos(a) * (110 + rand() * 150), vy: Math.sin(a) * (75 + rand() * 105) - 65,
            vz: 85, gravity: 260, size: 6.0, size1: 2, stops: [[0, [220, 255, 190], 0.98], [0.5, [70, 224, 58], 0.94], [1, [26, 114, 28], 0]], life: 0.44 });
        }
      }
    },

    // ------------------------------------------------------------------ Flame Charge
    flameCharge: {
      cast({ follow, angle = 0, windup = 0.35 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(Math.max(0.12, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          // A ring under the feet for the whole charge.
          if (!stamp(g,'coal-scar',t,at.x,at.footY+2,{layer:'under',scale:1.6,alpha:.85})) {
            groundRing(g.top, at.x, at.footY + 2, 24 + 5 * t, FIRE.main, 0.9);
            groundRing(g.top, at.x, at.footY + 2, 15 + 4 * t, FIRE.hot, 0.6, 2);
          }
          g.part?.("firebird","body-aura",t,at.x,at.y,{scale:0.73,alpha:0.82});
          // Flame lines whip backward around the body, more of them as it builds.
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.024) {
            h.acc -= 0.024;
            const off = (rand() - 0.5) * 46;
            spawnP({ shape: 'streak', x: at.x - s * off + c * 10, y: at.y + c * off * 0.6 + (rand() - 0.5) * 30, vx: -c * (240 + rand() * 120), vy: -s * (240 + rand() * 120),
              size: 7 + 4 * t, size1: 1, stretch: 2.6, rot: angle + Math.PI, pal: 'fire', add: true, life: 0.13 + rand() * 0.06 });
          }
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(0.7, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          // The comet head: a pointed flame wedge ahead of the body, a hot wedge inside it.
          stamp(g, "flame-wake", (h.age * 4) % 1, at.x - c * 25, at.y - s * 25, {rotation: angle, scaleX: 1.5, scaleY: 1.05});
          const nx = -s, ny = c;
          const tipX = at.x + c * 40, tipY = at.y + s * 40, backX = at.x - c * 22, backY = at.y - s * 22;
          g.top.poly([tipX, tipY, at.x + nx * 22, at.y + ny * 22, backX + nx * 13, backY + ny * 13, backX - nx * 13, backY - ny * 13, at.x - nx * 22, at.y - ny * 22])
            .fill({ color: FIRE.main, alpha: 0.86 });
          g.add.poly([at.x + c * 30, at.y + s * 30, at.x + nx * 12, at.y + ny * 12, at.x - c * 8, at.y - s * 8, at.x - nx * 12, at.y - ny * 12])
            .fill({ color: FIRE.hot, alpha: 0.75 });
          // Long fire lines behind it and a dashed scorch on the ground under it.
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.016) {
            h.acc -= 0.016;
            const off = (rand() - 0.5) * 34;
            spawnP({ shape: 'streak', x: at.x + nx * off - c * 16, y: at.y + ny * off - s * 16, vx: -c * 90, vy: -s * 90, size: 9, size1: 1, stretch: 3.2, rot: angle + Math.PI,
              pal: 'fire', add: true, life: 0.2 + rand() * 0.1 });
          }
          h.track = (h.track ?? 0) + dt;
          if (h.track >= 0.035) { h.track = 0; if ((h.dash = !h.dash)) scorchDash(at.x - c * 10, at.footY + 3); }
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        spawnP({ shape: 'glow', x, y, size: 20, size1: 46, pal: 'fire', add: true, life: 0.16, alphaMul: 0.95 });
        for (let i = 0; i < 9; i++) ember(x, y, Math.cos(angle + (rand() - 0.5) * 2.4) * (140 + rand() * 160), Math.sin(angle + (rand() - 0.5) * 2.4) * 110 - 60, 4.5, 0.3);
        // Fire stands on the struck body for a moment; two flat rings spread on the ground under it.
        live(0.55, (h, t, dt, g) => {
          const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
          groundRing(g.top, x, groundY + 4, 16 + 44 * t, FIRE.main, 0.85 * (1 - t), 3);
          groundRing(g.top, x, groundY + 4, 8 + 30 * t, FIRE.hot, 0.7 * (1 - t), 2);
          stamp(g, "flare-burst", t, x, y, {scale: 1.08, alpha: fade});
          const flick = Math.sin(h.age * 38 + h.seed);
          flameSpike(g.top, x - 9, groundY - 4, (30 + 5 * flick) * fade, 8, FIRE.main, 0.9 * fade, 2 * flick);
          flameSpike(g.top, x + 8, groundY - 2, (24 - 4 * flick) * fade, 7, FIRE.deep, 0.9 * fade, -2 * flick);
          flameSpike(g.add, x - 8, groundY - 4, (17 + 3 * flick) * fade, 4, FIRE.hot, 0.8 * fade, flick);
        });
        addDecal({ x, y: groundY + 6, kind: 'scorch', radius: 26, pal: 'fire' });
      }
    },

    // ------------------------------------------------------------------ Flame Wheel
    flameWheel: {
      cast({ follow, windup = 0.27 }) {
        // The back lights up while it drops low: a few embers rise off it.
        live(Math.max(0.12, windup), (h, t, dt) => {
          const at = follow?.(); if (!at) return;
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.05) { h.acc -= 0.05; ember(at.x + (rand() - 0.5) * 16, at.y - 4, (rand() - 0.5) * 30, -70 - rand() * 50, 4, 0.28); }
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(0.8, (h, t, dt, g) => {
          const center = follow?.();
          if (!center || center.wheelTravelling === false) { h.age = h.life; return; }
          const at = {...center, x:center.x+c*22, y:center.y+s*22};
          // The body is the fireball: a spinning wheel of flame petals round a white-yellow core.
          const spin = h.age * 26 * (c >= 0 ? 1 : -1);
          if (!stamp(g,'flare-wheel',(h.age*2)%1,at.x,at.y,{scale:1.75,rotation:spin*.25})) {
            for (let i = 0; i < 5; i++) {
              const a = spin + (i / 5) * TAU;
              const px0 = at.x + Math.cos(a) * 26, py0 = at.y + Math.sin(a) * 26;
              g.top.poly([at.x + Math.cos(a - 0.5) * 22, at.y + Math.sin(a - 0.5) * 22, px0 + Math.cos(a + 0.9) * 26, py0 + Math.sin(a + 0.9) * 26,
                at.x + Math.cos(a + 0.75) * 22, at.y + Math.sin(a + 0.75) * 22]).fill({ color: i % 2 ? FIRE.deep : FIRE.main, alpha: 0.95 });
            }
            g.top.circle(at.x, at.y, 29).fill({ color: FIRE.main, alpha: 0.98 });
            g.top.circle(at.x, at.y, 21).fill({ color: FIRE.hot, alpha: 0.98 });
            g.add.circle(at.x, at.y, 12).fill({ color: FIRE.white, alpha: 0.95 });
          }
          // Square embers scatter behind it; a dashed scorch runs along the ground.
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.02) {
            h.acc -= 0.02;
            ember(at.x - c * 14 + (rand() - 0.5) * 18, at.y - s * 14 + (rand() - 0.5) * 22, -c * (30 + rand() * 60), -s * 40 - 20 - rand() * 40, 4 + rand() * 2, 0.34);
          }
          h.track = (h.track ?? 0) + dt;
          if (h.track >= 0.03) { h.track = 0; if ((h.dash = !h.dash)) scorchDash(at.x - c * 8, at.footY + 3); }
        });
      },
      hit({ x, y, angle = 0 }) {
        // The spinning leading rim transfers to the actual hit point and quickly breaks apart.
        live(.145,(h,t,dt,g)=>{
          stamp(g,'flare-wheel',t,x,y,{rotation:angle+t*1.6,scale:1.7-.8*t,alpha:1-t*t});
        });
        spawnP({ shape: 'glow', x, y, size: 34, size1: 70, stops: [[0, [255, 255, 255], 1], [1, [255, 244, 210], 0]], add: true, life: 0.2, alphaMul: 1 });
        spawnP({ shape: 'glow', x, y, size: 16, size1: 40, pal: 'fire', add: true, life: 0.26, alphaMul: 0.8 });
        for (let i = 0; i < 10; i++) ember(x, y, Math.cos(angle + (rand() - 0.5) * 3) * (120 + rand() * 170), Math.sin(angle + (rand() - 0.5) * 3) * 120 - 70, 4.5, 0.34);
      }
    },

    // ------------------------------------------------------------------ Fire Fang
    fireFang: {
      cast({ follow, angle = 0, windup = 0.3 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        // Fire gathers at the mouth while it rears back.
        live(Math.max(0.12, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const mx = at.x + c * 16, my = at.y - 6 + s * 10;
          if (!stamp(g,'ember',t,mx,my,{scale:.38+.4*t})) {
            g.add.circle(mx, my, 5 + 7 * t).fill({ color: FIRE.main, alpha: 0.75 });
            g.add.circle(mx, my, 2 + 4 * t).fill({ color: FIRE.white, alpha: 0.9 });
          }
        });
      },
      release({ follow, foe, angle = 0 }) {
        live(.4,(h,t,dt,g)=>{
          const at=follow?.(),target=foe?.();
          if(at && target && Math.hypot(at.x-target.x,at.y-target.y)<104 && h.age<.18)
            jawParts(g,target.x,target.y,angle,20,1,.78,'ember',h.age);
        });
        const c = Math.cos(angle), s = Math.sin(angle);
        // A band of fire is left along the lunge: it stays where the body passed and burns down to dark red.
        live(0.6, (h, t, dt) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.012) {
            h.acc -= 0.012;
            spawnP({ shape: 'streak', x: at.x - c * 8 + (rand() - 0.5) * 6, y: at.y - s * 8 + (rand() - 0.5) * 20, vx: -c * 26, vy: -s * 26 - 8, size: 10, size1: 2, stretch: 2.4,
              rot: angle + Math.PI, pal: 'fire', add: true, life: 0.26 + rand() * 0.1 });
            if (rand() < 0.5) ember(at.x - c * 10, at.y + (rand() - 0.5) * 22, -c * 20, -30 - rand() * 30, 4, 0.36);
          }
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        spawnP({ shape: 'glow', x, y, size: 22, size1: 50, stops: [[0, [255, 255, 255], 1], [0.5, [255, 200, 110], 0.8], [1, [255, 138, 28], 0]], add: true, life: 0.16 });
        for (let i = 0; i < 6; i++) spawnP({ shape: 'px', x: x + (rand() - 0.5) * 30, y: groundY + 2, vx: (rand() - 0.5) * 90, vy: -20 - rand() * 30, vz: 60 + rand() * 60, gravity: 380,
          size: 4, size1: 3, pal: 'fire', add: true, life: 0.5, drag: 0.94 });
        // Jagged pillars of fire stand up on the bitten body and burn for half a second.
        live(0.6, (h, t, dt, g) => {
          if (h.age<.3 && jawParts(g,x,y,angle,4+13*Math.max(0,1-h.age/.055),1.16,Math.min(1,(.3-h.age)*11),'ember',h.age)) return;
          const grow = Math.min(1, t / 0.18), fade = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
          const flick = Math.sin(h.age * 34 + h.seed), k = grow * fade;
          flameSpike(g.top, x - 11, groundY - 2, (36 + 5 * flick) * k, 8, FIRE.deep, 0.92 * fade, 3 * flick);
          flameSpike(g.top, x + 2, groundY - 2, (46 - 4 * flick) * k, 9, FIRE.main, 0.94 * fade, -2 * flick);
          flameSpike(g.top, x + 13, groundY - 2, (30 + 4 * flick) * k, 7, FIRE.deep, 0.92 * fade, 2 * flick);
          flameSpike(g.add, x + 2, groundY - 2, (28 - 3 * flick) * k, 5, FIRE.hot, 0.85 * fade, -flick);
          flameSpike(g.add, x - 10, groundY - 2, (20 + 3 * flick) * k, 4, FIRE.hot, 0.8 * fade, flick);
        });
        addDecal({ x, y: groundY + 6, kind: 'scorch', radius: 22, pal: 'fire' });
      }
    },

    // ================================================================== WATER (Batch W1 R2, body-first v2 api.px)
    // ------------------------------------------------------------------ Aqua Cutter (pb-010)
    aquaCutter: {
      cast({ follow, windup = 0.08 }) {
        live(Math.max(0.08, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          // Crisp luminous pale-cyan startup mist aura around the crouching caster (no grey puff shadow!).
          px.disc(g.top, at.x, at.y + 4, 22 + 8 * t, 0x76dcff, 0.38 * (1 - t * 0.2));
          px.disc(g.top, at.x, at.y + 2, 14 + 4 * t, 0xe8faff, 0.48 * (1 - t * 0.2));
        });
      },
      release({ follow, angle = 0 }) {
        const c = Math.cos(angle), s = Math.sin(angle), nx = -s, ny = c;
        // Luminous pale-cyan wake ribbons trailing cleanly BEHIND the fast forward-pitched diving lunge (zero grey dust dots!).
        live(0.22, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const fade = 1 - t * 0.5;
          for (let i = -1; i <= 1; i++) {
            const len = (i === 0 ? 54 : 38) * fade;
            const ox = at.x - c * 10 + nx * (i * 10), oy = at.y + 4 + ny * (i * 10);
            g.top.poly([ox, oy, ox - c * len + nx * 6, oy - s * len + ny * 6, ox - c * len - nx * 6, oy - s * len - ny * 6])
              .fill({ color: i === 0 ? 0xdcf8ff : 0x58c8ff, alpha: (i === 0 ? 0.72 : 0.56) * fade });
          }
        });
      },
      hit({ x, y, groundY, angle = 0, hitIndex = 0, final = false, follow = null }) {
        const idx = hitIndex ?? (final ? 3 : 0);
        const big = final || idx >= 3;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const slashAngles = [-0.82, 0.76, -0.24, 0.08];
        const sa = dir > 0 ? slashAngles[idx % 4] : Math.PI - slashAngles[idx % 4];
        if (!big) {
          // Bold blazing white-core + vivid icy-cyan water-light cuts with bright impact flash & sparks!
          live(0.18, (h, t, dt, g) => {
            const at = follow?.();
            const hx = at ? at.x : x, hy = at ? at.y : (y - 4);
            const fade = 1 - t;
            const len = 76 * (0.9 + 0.26 * t);
            const hw = 14 * (1 - t * 0.42);
            const c0 = Math.cos(sa), s0 = Math.sin(sa), n0x = -s0, n0y = c0;
            px.burst(g.top, hx, hy, 48 * (0.85 + 0.3 * t), 10, 0x3ea8ff, 0xffffff, 0.94 * fade, h.seed);
            if (g.part?.("estuary", "water-cut", t, hx, hy, {rotation: sa, scaleX: len / 55, scaleY: hw / 12, alpha: fade})) return;
            g.top.poly([hx - c0 * len, hy - s0 * len, hx + n0x * (hw + 5), hy + n0y * (hw + 5), hx + c0 * len, hy + s0 * len, hx - n0x * (hw + 5), hy - n0y * (hw + 5)])
              .fill({ color: 0x2692ff, alpha: 0.85 * fade });
            g.top.poly([hx - c0 * len * 0.96, hy - s0 * len * 0.96, hx + n0x * hw, hy + n0y * hw, hx + c0 * len * 0.96, hy + s0 * len * 0.96, hx - n0x * hw, hy - n0y * hw])
              .fill({ color: 0x9ceeff, alpha: 0.96 * fade });
            g.top.poly([hx - c0 * len * 0.88, hy - s0 * len * 0.88, hx + n0x * hw * 0.58, hy + n0y * hw * 0.58, hx + c0 * len * 0.88, hy + s0 * len * 0.88, hx - n0x * hw * 0.58, hy - n0y * hw * 0.58])
              .fill({ color: 0xffffff, alpha: 1.0 * fade });
          });
          waterDrops(x, y, 12, 180, 0.28);
          return;
        }
        // Finisher: >2x BLINDING pure-white-to-ice-blue luminous hydro-burst bloom (ZERO grey smoke puffs, ZERO dark navy ring, ZERO floor bar!) -> crisp expanding water-ring + sparkling droplets!
        live(0.46, (h, t, dt, g) => {
          const hx = x, hy = y;
          if (h.age < 0.24) {
            const bk = h.age / 0.24;
            const bf = bk < 0.5 ? 1 : 1 - (bk - 0.5) / 0.5;
            const sc = 0.82 + 0.45 * bk;
            // Outer luminous ice-blue hydro bloom + 14-point radiant white-cyan starburst + blazing pure-white core!
            px.disc(g.top, hx, hy, 78 * sc, 0x3ea8ff, 0.52 * bf);
            px.burst(g.top, hx, hy, 112 * sc, 14, 0x68d4ff, 0xffffff, 0.98 * bf, h.seed);
            px.disc(g.top, hx, hy, 54 * sc, 0xb8f4ff, 0.86 * bf);
            px.disc(g.top, hx, hy, 38 * sc, 0xffffff, 0.98 * bf);
            // Sweeping radiant white-cyan finisher wave arc (no heavy dark-navy border!).
            if (!g.part?.("estuary", "water-cut", bk, hx, hy, {rotation: sa, scale: 1.8 * sc, alpha: bf}))
              px.slash(g.top, hx - dir * 8, hy, 102 * sc, sa, 1.75, 18, 0x4ec4ff, 0xffffff, 0.96 * bf);
          }
          if (h.age >= 0.14) {
            // Crisp clean circular water splash ring breaking into outward white droplets, then clearing cleanly!
            const rk = Math.min(1, (h.age - 0.14) / 0.32);
            const rf = 1 - rk;
            const rad = 32 + 72 * rk;
            bandRing(g.under ?? g.top, hx, groundY + 4, rad, Math.max(3, 9 * rf), 0x42b4ff, 0.88 * rf, 0.44);
            bandRing(g.under ?? g.top, hx, groundY + 3, rad - 3, Math.max(2, 5 * rf), 0xffffff, 0.95 * rf, 0.44);
            for (let i = 0; i < 6; i++) {
              const a = rk * 3.2 + i * (TAU / 6);
              px.disc(g.under ?? g.top, hx + Math.cos(a) * rad * 0.96, groundY + 3 + Math.sin(a) * rad * 0.42, 4.5 * rf + 1.5, 0xffffff, 0.92 * rf);
            }
          }
        });
        waterDrops(x + dir * 16, y - 6, 40, 260, 0.5);
      }
    },

    // ------------------------------------------------------------------ Aqua Jet (pb-011)
    aquaJet: {
      drawNoseCone(g, x, y, c, s, sc = 1, alpha = 1) {
        if (g.part?.("estuary", "bow-spray", sc % 1, x, y, {rotation: Math.atan2(s, c), scale: sc, alpha})) return;
        const nx = -s, ny = c;
        const tipX = x + c * 36 * sc, tipY = y + s * 36 * sc;
        const backX = x - c * 22 * sc, backY = y - s * 22 * sc;
        const w = 24 * sc;
        // Forward-pointing hydrodynamic curved water nose-shield wrapping tightly around the caster!
        g.top.poly([
          tipX + c * 4, tipY + s * 4,
          x + c * 10 * sc + nx * (w + 3), y + s * 10 * sc + ny * (w + 3),
          backX + nx * (w * 0.85 + 2), backY + ny * (w * 0.85 + 2),
          backX - nx * (w * 0.85 + 2), backY - ny * (w * 0.85 + 2),
          x + c * 10 * sc - nx * (w + 3), y + s * 10 * sc - ny * (w + 3)
        ]).fill({ color: 0x0b3a84, alpha: 0.92 * alpha });
        g.top.poly([
          tipX, tipY,
          x + c * 10 * sc + nx * w, y + s * 10 * sc + ny * w,
          backX + nx * w * 0.8, backY + ny * w * 0.8,
          backX - nx * w * 0.8, backY - ny * w * 0.8,
          x + c * 10 * sc - nx * w, y + s * 10 * sc - ny * w
        ]).fill({ color: 0x329eff, alpha: 0.84 * alpha });
        g.top.poly([
          tipX - c * 3, tipY - s * 3,
          x + c * 8 * sc + nx * w * 0.56, y + s * 8 * sc + ny * w * 0.56,
          backX + c * 6 * sc + nx * w * 0.32, backY + s * 6 * sc + ny * w * 0.32,
          backX + c * 6 * sc - nx * w * 0.32, backY + s * 6 * sc - ny * w * 0.32,
          x + c * 8 * sc - nx * w * 0.56, y + s * 8 * sc - ny * w * 0.56
        ]).fill({ color: 0xb8f2ff, alpha: 0.86 * alpha });
        g.top.poly([
          tipX - c * 4, tipY - s * 4,
          x + c * 10 * sc + nx * 6 * sc, y + s * 10 * sc + ny * 6 * sc,
          x - c * 8 * sc, y - s * 8 * sc,
          x + c * 10 * sc - nx * 6 * sc, y + s * 10 * sc - ny * 6 * sc
        ]).fill({ color: 0xffffff, alpha: 0.94 * alpha });
      },
      cast({ follow, angle = 0, windup = 0.2 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = at.footY ?? (at.y + 22);
          px.ring(g.under ?? g.top, at.x - c * 6, fy + 3, 20 + 24 * t, 0x2688ee, 0xffffff, 0.92, 4);
          this.drawNoseCone(g, at.x + c * 4, at.y + 4, c, s, 0.55 + 0.5 * t, 0.92);
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, sy = at0.y + 4, sfy = (at0.footY ?? (at0.y + 22)) + 3;
        const c = Math.cos(angle), s = Math.sin(angle);
        const nx = -s, ny = c;
        let ex = sx, ey = sy, arrivedAt = null;
        // Caster rides tightly INSIDE the pointed water nosecone with a twin-edged white-blue wake that retracts cleanly on hit!
        live(0.46, (h, t, dt, g) => {
          const at = follow?.();
          if (at && arrivedAt === null) {
            ex = at.x + c * 6; ey = at.y + 4;
          } else if (arrivedAt === null) {
            arrivedAt = h.age;
          }
          if (h.age < 0.34) {
            const rf = 1 - h.age / 0.34;
            px.ring(g.under ?? g.top, sx, sfy, 26 + 26 * (h.age / 0.34), 0x3ea8ff, 0xffffff, 0.9 * rf, 4);
          }
          const ret = arrivedAt !== null ? Math.min(1, (h.age - arrivedAt) / 0.16) : 0;
          if (ret < 1) {
            const tx = sx + (ex - sx) * ret, ty = sy + (ey - sy) * ret;
            const tf = 1 - ret;
            const headW = 22 * tf, tailW = 5 * tf;
            g.top.poly([tx + nx * (tailW + 2), ty + ny * (tailW + 2), ex + nx * (headW + 2), ey + ny * (headW + 2), ex - nx * (headW + 2), ey - ny * (headW + 2), tx - nx * (tailW + 2), ty - ny * (tailW + 2)])
              .fill({ color: 0x0b3a84, alpha: 0.9 * tf });
            g.top.poly([tx + nx * tailW, ty + ny * tailW, ex + nx * headW, ey + ny * headW, ex - nx * headW, ey - ny * headW, tx - nx * tailW, ty - ny * tailW])
              .fill({ color: 0x3ca4ff, alpha: 0.94 * tf });
            // Twin-edged crisp white foam wake rails!
            g.top.moveTo(tx + nx * tailW * 0.7, ty + ny * tailW * 0.7).lineTo(ex + nx * headW * 0.7, ey + ny * headW * 0.7).stroke({ color: 0xffffff, width: 3.5 * tf, alpha: 0.94 * tf });
            g.top.moveTo(tx - nx * tailW * 0.7, ty - ny * tailW * 0.7).lineTo(ex - nx * headW * 0.7, ey - ny * headW * 0.7).stroke({ color: 0xffffff, width: 3.5 * tf, alpha: 0.94 * tf });
            g.top.moveTo(tx, ty).lineTo(ex, ey).stroke({ color: 0xd4f6ff, width: 5 * tf, alpha: 0.92 * tf });
            if (arrivedAt === null) this.drawNoseCone(g, ex, ey, c, s, 1.05, 0.96);
          }
        });
      },
      hit({ x, y, groundY, follow = null }) {
        // Opaque white-cyan flash -> lush 3D circular ring of chunky bubbly water columns holding through 0.8s!
        const hx = follow?.()?.x ?? x;
        live(0.82, (h, t, dt, g) => {
          if (h.age < 0.2) {
            const bf = 1 - h.age / 0.2;
            px.burst(g.top, hx, y - 6, 58 * (0.85 + 0.3 * (h.age / 0.2)), 10, 0x2692ff, 0xffffff, 0.98 * bf, h.seed);
          }
          if (h.age >= 0.06) {
            const ck = Math.min(1, (h.age - 0.06) / 0.74);
            const grow = ck < 0.18 ? ck / 0.18 : ck < 0.72 ? 1 : 1 - (ck - 0.72) / 0.28;
            if (!g.part?.("estuary", "break-foam", ck, hx, groundY + 4 - 36 * grow, {layer: "under", scaleX: 3.25, scaleY: 3 * grow, alpha: Math.min(1, grow * 1.45)}))
              waterCrown({ top: g.under ?? g.top }, hx, groundY + 4, 128 * (0.84 + 0.2 * ck), 84 * grow, 9, Math.min(1, grow * 1.45));
          }
        });
        waterDrops(x, y, 22, 185, 0.52);
      }
    },

    // ------------------------------------------------------------------ Aqua Tail (pb-012) -- giant anchored segmented tail + 5-blade fish-fin sweep!
    aquaTail: {
      drawSegmentedTail(g, rx, ry, len, sweepAng, dir, alpha = 1) {
        if (!g || alpha <= 0.02 || len < 14) return;
        const segs = 12;
        const pts = [];
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const curve = sweepAng - dir * 0.56 * (1 - u) * Math.sin(u * Math.PI * 0.85);
          const dist = len * u;
          pts.push({ x: rx + Math.cos(curve) * dist, y: ry + Math.sin(curve) * dist * 0.84, r: (14 + 15 * Math.sin(u * Math.PI * 0.78)) * (1 - u * 0.18) });
        }
        for (let i = 0; i < segs; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          const nx = -dy / d, ny = dx / d;
          if (g.part?.("estuary", "tail-scale", 0, (a.x + b.x) / 2, (a.y + b.y) / 2,
            {rotation: Math.atan2(dy, dx), scaleX: (d + 7) / 22, scaleY: (a.r + b.r) / 23, alpha})) continue;
          const ra = a.r, rb = b.r;
          g.top.poly([a.x + nx * (ra + 3.5), a.y + ny * (ra + 3.5), b.x + nx * (rb + 3.5), b.y + ny * (rb + 3.5), b.x - nx * (rb + 3.5), b.y - ny * (rb + 3.5), a.x - nx * (ra + 3.5), a.y - ny * (ra + 3.5)])
            .fill({ color: 0x0b3a84, alpha });
          g.top.poly([a.x + nx * ra, a.y + ny * ra, b.x + nx * rb, b.y + ny * rb, b.x - nx * rb, b.y - ny * rb, a.x - nx * ra, a.y - ny * ra])
            .fill({ color: 0x2692ff, alpha });
          g.top.poly([a.x + nx * ra * 0.56, a.y + ny * ra * 0.56, b.x + nx * rb * 0.56, b.y + ny * rb * 0.56, b.x - nx * rb * 0.15, b.y - ny * rb * 0.15, a.x - nx * ra * 0.15, a.y - ny * ra * 0.15])
            .fill({ color: 0x82e4ff, alpha: alpha * 0.92 });
          g.top.moveTo(b.x + nx * rb, b.y + ny * rb).lineTo(b.x - nx * rb, b.y - ny * rb).stroke({ color: 0xeafaff, width: 3, alpha: 0.94 * alpha });
        }
        const tip = pts[segs], prev = pts[segs - 1];
        const tipAng = Math.atan2(tip.y - prev.y, tip.x - prev.x);
        for (let k = -2; k <= 2; k++) {
          const fa = tipAng + k * 0.34;
          const flen = (k === 0 ? 70 : Math.abs(k) === 1 ? 62 : 50);
          const fhw = k === 0 ? 11 : 8.5;
          const nx = -Math.sin(fa), ny = Math.cos(fa);
          const mx = tip.x + Math.cos(fa) * flen * 0.45, my = tip.y + Math.sin(fa) * flen * 0.45;
          const ex = tip.x + Math.cos(fa) * flen, ey = tip.y + Math.sin(fa) * flen;
          g.top.poly([tip.x, tip.y, mx + nx * (fhw + 2.5), my + ny * (fhw + 2.5), ex, ey, mx - nx * (fhw + 2.5), my - ny * (fhw + 2.5)])
            .fill({ color: 0x0e469a, alpha });
          g.top.poly([tip.x, tip.y, mx + nx * fhw, my + ny * fhw, ex, ey, mx - nx * fhw, my - ny * fhw])
            .fill({ color: 0x58c8ff, alpha });
          g.top.poly([tip.x, tip.y, mx + nx * fhw * 0.44, my + ny * fhw * 0.44, ex, ey, mx - nx * fhw * 0.44, my - ny * fhw * 0.44])
            .fill({ color: 0xffffff, alpha: 0.96 * alpha });
        }
      },
      cast({ follow, windup = 0.14 }) {
        live(Math.max(0.1, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          px.ring(g.under ?? g.top, at.x, (at.footY ?? (at.y + 22)) + 2, 16 + 14 * t, 0x3ea8ff, 0xffffff, 0.84, 3);
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        let lastPos = null;
        live(0.92, (h, t, dt, g) => {
          const at = follow?.();
          if (at) lastPos = { x: at.x, y: at.y + 4 };
          if (!lastPos) return;
          if (h.age < 0.14) return;
          const sw = h.age - 0.14;
          const dur = 0.74;
          if (sw > dur) return;
          const u = sw / dur;
          const grow = u < 0.2 ? u / 0.2 : u < 0.82 ? 1 : 1 - (u - 0.82) / 0.18;
          const baseAng = dir > 0 ? (1.15 - u * 3.15) : (Math.PI - 1.15 + u * 3.15);
          const rx = lastPos.x - Math.cos(baseAng) * 8;
          const ry = lastPos.y - Math.sin(baseAng) * 4;
          this.drawSegmentedTail(g, rx, ry, 174 * Math.min(1, grow * 1.15), baseAng, dir, Math.min(1, grow * 1.4));
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.02 && u > 0.18 && u < 0.86) {
            h.acc -= 0.02;
            const tipX = rx + Math.cos(baseAng) * 165, tipY = ry + Math.sin(baseAng) * 136;
            spawnP({ shape: 'px', x: tipX + (rand() - 0.5) * 44, y: tipY + (rand() - 0.5) * 44,
              vx: (rand() - 0.5) * 130, vy: -45 - rand() * 75, vz: 80, gravity: 240, size: 5, size1: 2,
              stops: [[0, [255, 255, 255], 0.98], [0.55, [156, 232, 255], 0.9], [1, [54, 152, 240], 0]], add: false, life: 0.55 });
          }
        });
      },
      hit({ x, y, groundY }) {
        // Pure white-cyan opaque burst (ZERO green additive grass bleed!) + jagged white splash cracks + wide droplet shower!
        live(0.42, (h, t, dt, g) => {
          const post = Math.max(0, h.age - 0.05);
          const k = Math.min(1, post / 0.36);
          const fade = 1 - k;
          px.burst(g.top, x, y - 6, 76 * (0.85 + 0.35 * k), 12, 0x3ea8ff, 0xffffff, 0.98 * fade, h.seed);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + 0.35;
            const mx = x + Math.cos(a + 0.14) * 38 * (0.6 + 0.5 * k), my = y - 6 + Math.sin(a + 0.14) * 32 * (0.6 + 0.5 * k);
            const ex = x + Math.cos(a) * 72 * (0.6 + 0.5 * k), ey = y - 6 + Math.sin(a) * 58 * (0.6 + 0.5 * k);
            g.top.moveTo(x, y - 6).lineTo(mx, my).lineTo(ex, ey).stroke({ color: 0xffffff, width: 3.5 * fade, alpha: 0.96 * fade });
          }
          px.ring(g.under ?? g.top, x, groundY + 4, 28 + 50 * k, 0x3ea8ff, 0xffffff, 0.88 * fade, 4);
        });
        waterDrops(x, y, 42, 240, 0.65);
      }
    },

    // ------------------------------------------------------------------ Crabhammer (pb-041)
    crabhammer: {
      drawWaterPincer(g, cx, cy, sc = 1, rot = 0, alpha = 1) {
        if (!g || alpha <= 0.02 || sc < 0.1) return;
        if (g.part?.("estuary", "pincer", 0, cx, cy, {scale: sc, rotation: rot, alpha})) return;
        const c = Math.cos(rot), s = Math.sin(rot);
        const tx = (lx, ly) => [cx + (lx * c - ly * s) * sc, cy + (lx * s + ly * c) * sc];
        const polyRot = (pairs) => pairs.flatMap(([lx, ly]) => tx(lx, ly));
        const [bx, by] = tx(0, 14);
        waterOrb(g, bx, by, 18 * sc, alpha);
        const leftJaw = [[-16, 8], [-24, -10], [-20, -32], [-4, -44], [-8, -22], [-4, -4]];
        const rightJaw = [[16, 8], [24, -10], [20, -32], [4, -44], [8, -22], [4, -4]];
        for (const jaw of [leftJaw, rightJaw]) {
          g.top.poly(polyRot(jaw.map(([x, y]) => [x * 1.12, y * 1.06]))).fill({ color: 0x0b3a84, alpha: 0.94 * alpha });
          g.top.poly(polyRot(jaw)).fill({ color: 0x36a2ff, alpha: 0.92 * alpha });
          g.top.poly(polyRot(jaw.map(([x, y]) => [x * 0.65, y * 0.88]))).fill({ color: 0xb6f0ff, alpha: 0.9 * alpha });
        }
        const [hx, hy] = tx(-10, -24);
        px.disc(g.top, hx, hy, 5 * sc, 0xffffff, 0.94 * alpha);
      },
      cast({ follow, windup = 0.3 }) {
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = at.footY ?? (at.y + 22);
          px.ring(g.under ?? g.top, at.x, fy + 2, 24 + 14 * t, 0x1658aa, 0xe8faff, 0.88, 4);
          this.drawWaterPincer(g, at.x, at.y - 36, 0.48 + 0.74 * t, 0, 0.96);
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Giant water pincer stays tightly locked to the leaping caster's raised arm, then chops sharply downward into the slam!
        live(0.48, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const u = Math.min(1, h.age / 0.34);
          const rot = dir * (-0.32 + u * 1.85);
          const ox = dir * (6 + u * 18), oy = -32 + u * 24;
          this.drawWaterPincer(g, at.x + ox, at.y + oy, 1.2, rot, 0.98);
          if (u > 0.62) {
            px.slash(g.top, at.x + dir * 20, at.y + 4, 56, dir > 0 ? 0.55 : Math.PI - 0.55, 1.25, 14, 0x1664c8, 0xffffff, 0.94);
          }
        });
      },
      hit({ x, y, groundY, angle = 0, follow = null }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tx = follow?.()?.x ?? x;
        // Post-black-bg impact: slammed pincer head + chunky 3D rounded water-pillar geyser + shaded crater directly under target!
        live(0.76, (h, t, dt, g) => {
          if (h.age < 0.22) {
            const bf = 1 - h.age / 0.22;
            px.burst(g.top, tx, y - 6, 66 * (0.85 + 0.3 * (h.age / 0.22)), 12, 0x2692ff, 0xffffff, 0.98 * bf, h.seed);
            this.drawWaterPincer(g, tx - dir * 10, groundY - 12, 1.15, dir * 1.55, bf);
          }
          const ck = Math.min(1, h.age / 0.66);
          const grow = ck < 0.18 ? ck / 0.18 : ck < 0.68 ? 1 : 1 - (ck - 0.68) / 0.32;
          waterCrown({ top: g.under ?? g.top }, tx, groundY + 4, 152 * (0.86 + 0.18 * ck), 124 * grow, 9, Math.min(1, grow * 1.45));
        });
        waterDrops(x + dir * 20, y, 26, 210, 0.54);
        // The pit stays where the claw landed, under the defender's feet at the blow; the knockback carries them out of it
        // (it used to trail them for 0.28 s and stop half way). Drawn on the floor layer, below bodies, 2026-12-13.
        const pitX = tx;
        live(5.0, (h, t, dt, g) => {
          if (h.age < 0.2) return;
          const fade = t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15, floor = g.under ?? g.top;
          // Recessed shadowed crater basin + crisp pixel cracks.
          floor.ellipse(pitX, groundY + 5, 52, 20).fill({ color: 0x3c3e44, alpha: 0.74 * fade });
          floor.ellipse(pitX, groundY + 6, 38, 14).fill({ color: 0x22242a, alpha: 0.8 * fade });
          px.crater(floor, pitX, groundY + 5, 58, 0x1a1c22, 0x7a7e86, 0.94 * fade, 2.3);
        });
        pebbles(pitX, groundY + 5, 14, 136, [88, 90, 96], 5.0, 6);
      }
    },

    // ------------------------------------------------------------------ Flip Turn (pb-103)
    flipTurn: {
      cast({ follow, windup = 0.26 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, fy = (at0.footY ?? (at0.y + 22)) + 3;
        live(Math.max(0.2, windup) + 0.16, (h, t, dt, g) => {
          const fade = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
          // Pool opens under crouching feet first; vertical dive-in spire shoots up RIGHT as caster plunges in (t >= 0.42)!
          const poolSc = Math.min(1, t / 0.42);
          waterPuddle(g, sx, fy, 24 * poolSc, 9 * poolSc, 0.88 * fade, 2.1);
          if (t >= 0.42) {
            if (!h.pebbled) { h.pebbled = true; pebbles(sx, fy, 6, 38, [118, 92, 62], 1.2, 4); }
            const pk = (t - 0.42) / 0.58;
            const jh = 62 * Math.sin(Math.min(1, pk * 1.25) * Math.PI);
            if (jh > 4) {
              g.top.poly([sx - 8, fy, sx, fy - jh, sx + 8, fy]).fill({ color: 0x0b3a84, alpha: 0.9 * fade });
              g.top.poly([sx - 6, fy, sx, fy - jh + 2, sx + 6, fy]).fill({ color: 0x3ea8ff, alpha: 0.94 * fade });
              g.top.poly([sx - 3, fy, sx, fy - jh + 5, sx + 3, fy]).fill({ color: 0xffffff, alpha: 0.98 * fade });
            }
          }
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const path = [];
        let launchPt = null, launchAge = null;
        live(1.75, (h, t, dt, g) => {
          const at = follow?.();
          if (at && h.age < 0.56) {
            const fy = (at.footY ?? (at.y + 22)) + 3;
            const prev = path[path.length - 1];
            if (!prev || Math.hypot(at.x - prev.x, fy - prev.y) >= 8) path.push({ x: at.x, y: fy });
            px.ring(g.under ?? g.top, at.x + dir * 10, fy, 20, 0x3ea8ff, 0xffffff, 0.86, 4);
          } else if (at && h.age >= 0.56 && h.age < 1.05) {
            if (!launchPt) { launchPt = { x: at.x, y: (at.footY ?? (at.y + 22)) + 3 }; launchAge = h.age; }
            const lk = h.age - launchAge;
            if (lk < 0.32) {
              const sf = 1 - lk / 0.32;
              if (!g.part?.("tidal", "crown", 1 - sf, launchPt.x, launchPt.y, {scaleX: 0.9, scaleY: 1.4 * sf, alpha: sf}))
                waterCrown(g, launchPt.x, launchPt.y, 78, 56 * sf, 6, sf);
            }
            const spinA = dir > 0 ? (-1.8 + (lk / 0.38) * 3.2) : (Math.PI + 1.8 - (lk / 0.38) * 3.2);
            px.slash(g.top, at.x, at.y - 6, 48, spinA, 1.35, 14, 0x0e469a, 0x58c4ff, 0.96);
            px.slash(g.top, at.x, at.y - 6, 42, spinA, 1.25, 7, 0x8ce4ff, 0xffffff, 0.98);
          }
          // Curved U-shaped water channel fades progressively from entry -> exit (no awkward detached middle split!).
          if (path.length >= 2) {
            const shrink = h.age < 1.18 ? 0 : Math.min(1, (h.age - 1.18) / 0.5);
            const alpha = 1 - shrink * 0.72;
            const startIdx = Math.max(1, Math.floor(shrink * (path.length - 1)) + 1);
            for (let i = startIdx; i < path.length; i++) {
              const a = path[i - 1], b = path[i];
              g.top.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color: 0x0b3a84, width: 26, alpha: 0.92 * alpha });
              g.top.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color: 0x36a4ff, width: 19, alpha: 0.95 * alpha });
              g.top.moveTo(a.x, a.y).lineTo(b.x, b.y).stroke({ color: 0x9e6c38, width: 6, alpha: 0.88 * alpha });
            }
            if (shrink < 0.25) {
              const p0 = path[0];
              const ef = 1 - shrink / 0.25;
              px.disc(g.top, p0.x, p0.y, 15 * ef, 0x0e469a, 0.9 * ef);
              px.disc(g.top, p0.x - 2, p0.y - 2, 10 * ef, 0x48b4ff, 0.92 * ef);
            }
          }
        });
      },
      hit({ x, y, groundY, angle = 0, follow = null }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tx = follow?.()?.x ?? x;
        live(0.56, (h, t, dt, g) => {
          const k = Math.min(1, h.age / 0.48);
          const grow = k < 0.22 ? k / 0.22 : 1 - (k - 0.22) / 0.78;
          if (h.age < 0.16) px.burst(g.top, tx, y - 6, 54, 10, 0x3ea8ff, 0xffffff, 1 - h.age / 0.16, h.seed);
          if (!g.part?.("tidal", "crown", t, tx, groundY + 4, {layer: "under", scaleX: 1.35, scaleY: 1.9 * grow, alpha: Math.min(1, grow * 1.45)}))
            waterCrown({ top: g.under ?? g.top }, tx, groundY + 4, 118, 76 * grow, 8, Math.min(1, grow * 1.45));
        });
        waterDrops(x + dir * 14, y, 20, 185, 0.45);
        // Textured multi-tone pixel mud skid scuff directly underneath the defender (no plain flat oval!).
        live(3.8, (h, t, dt, g) => {
          const fade = t < 0.78 ? 1 : 1 - (t - 0.78) / 0.22;
          (g.under ?? g.top).poly([tx - dir * 34, groundY + 3, tx + dir * 16, groundY + 4, tx + dir * 24, groundY + 9, tx - dir * 24, groundY + 11, tx - dir * 38, groundY + 7])
            .fill({ color: 0x4a321c, alpha: 0.78 * fade });
          (g.under ?? g.top).poly([tx - dir * 26, groundY + 4, tx + dir * 12, groundY + 5, tx + dir * 14, groundY + 8, tx - dir * 22, groundY + 9])
            .fill({ color: 0x7e5a38, alpha: 0.82 * fade });
          (g.under ?? g.top).poly([tx - dir * 16, groundY + 6, tx + dir * 8, groundY + 6, tx + dir * 4, groundY + 8, tx - dir * 14, groundY + 8])
            .fill({ color: 0xa47c54, alpha: 0.72 * fade });
        });
        pebbles(x + dir * 16, groundY + 6, 6, 56, [112, 84, 54], 3.2, 4.5);
      }
    },

    // ------------------------------------------------------------------ Liquidation (pb-165)
    liquidation: {
      cast({ follow, angle = 0, windup = 0.28 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.16, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = at.footY ?? (at.y + 22);
          px.ring(g.under ?? g.top, at.x, fy + 2, 32 + 12 * t, 0x1e7ce0, 0xb8f0ff, 0.88, 5);
          if (!g.part?.("tidal", "globule", t, at.x + dir * 22, at.y - 10, {scale: (10 + 10 * t) / 14}))
            waterOrb(g, at.x + dir * 22, at.y - 10, 10 + 10 * t, 0.96);
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.();
        if (!at0) return;
        const sx = at0.x, sfy = (at0.footY ?? (at0.y + 22)) + 3;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Organic takeoff puddle + smooth curved cel-shaded water stream into leading hand orb + icy dive streaks!
        live(0.46, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const hx = at.x + dir * 26, hy = at.y - 8;
          if (t < 0.72) {
            const pf = 1 - t / 0.72;
            waterPuddle(g, sx, sfy, 34, 13, 0.85 * pf, 3.2);
            px.ring(g.under ?? g.top, sx, sfy, 34, 0x3ea8ff, 0xe8faff, 0.8 * pf, 3);
            // Smooth 8-step quadratic Bezier cel-shaded water stream ribbon from puddle to forward hand orb!
            const cx = (sx + hx) * 0.5 - dir * 18, cy = Math.min(sfy, hy) - 24;
            const ptsL = [], ptsR = [], core = [];
            for (let i = 0; i <= 8; i++) {
              const u = i / 8, inv = 1 - u;
              const bx = inv * inv * sx + 2 * inv * u * cx + u * u * hx;
              const by = inv * inv * sfy + 2 * inv * u * cy + u * u * hy;
              const w = (7 - u * 3) * pf;
              ptsL.push(bx - w, by - w * 0.5);
              ptsR.unshift(bx + w, by + w * 0.5);
              core.push([bx, by]);
            }
            g.top.poly([...ptsL, ...ptsR]).fill({ color: 0x0b3a84, alpha: 0.9 * pf });
            for (let i = 1; i < core.length; i++) {
              g.top.moveTo(core[i - 1][0], core[i - 1][1]).lineTo(core[i][0], core[i][1]).stroke({ color: 0x42b4ff, width: 7 * pf, alpha: 0.94 * pf });
              g.top.moveTo(core[i - 1][0], core[i - 1][1]).lineTo(core[i][0], core[i][1]).stroke({ color: 0xe6faff, width: 2.5 * pf, alpha: 0.96 * pf });
            }
          }
          if (!g.part?.("tidal", "globule", (h.age * 2) % 1, hx, hy, {scale: 1.2}))
            waterOrb(g, hx, hy, 17, 0.98);
          if (t >= 0.45) {
            for (let i = -1; i <= 1; i++) {
              g.top.moveTo(at.x - dir * 8, at.y + i * 11).lineTo(at.x - dir * 56, at.y - 14 + i * 11)
                .stroke({ color: 0xd8f6ff, width: 3, alpha: 0.9 });
            }
          }
        });
      },
      hit({ x, y, groundY, angle = 0, follow = null }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const fy = groundY + 4;
        const tx = follow?.()?.x ?? x;
        // Post-white-bg impact: tall arching pressurized fountain geysers + wide expanding white-blue foam ring!
        live(0.76, (h, t, dt, g) => {
          if (h.age < 0.22) {
            const mf = 1 - h.age / 0.22;
            px.burst(g.top, tx, y - 8, 60, 10, 0x3ea8ff, 0xffffff, 0.98 * mf, h.seed);
          }
          if (h.age >= 0.08) {
            const ck = Math.min(1, (h.age - 0.08) / 0.62);
            const grow = ck < 0.22 ? ck / 0.22 : ck < 0.68 ? 1 : 1 - (ck - 0.68) / 0.32;
            // Tall arching fountain geysers curving outward from the target!
            if (!g.part?.("tidal", "crown", ck, tx, fy, {layer: "under", scaleX: 1.6, scaleY: 2.9 * grow, alpha: Math.min(1, grow * 1.45)}))
              waterCrown({ top: g.under ?? g.top }, tx, fy, 138 * (0.86 + 0.2 * ck), 116 * grow, 7, Math.min(1, grow * 1.45));
            px.ring(g.under ?? g.top, tx, fy, 34 + 124 * ck, 0x2692ff, 0xffffff, 0.92 * (1 - ck), 6 - 3 * ck);
            px.ring(g.under ?? g.top, tx, fy, 20 + 82 * ck, 0x9ce8ff, 0xffffff, 0.85 * (1 - ck), 3);
          }
        });
        waterDrops(x + dir * 22, y, 26, 205, 0.54);
        // Two-stage terrain aftermath where the blow landed: organic multi-tone pixel puddle (0.36..1.85s) fading into shaded
        // spiderweb ground cracks (1.35..4.8s). Pinned to the defender's feet at the blow (it used to trail the knockback for
        // 0.28 s and stop half way) and drawn on the floor layer, below bodies, 2026-12-13.
        const pitX = tx;
        live(4.8, (h, t, dt, g) => {
          const floor = g.under ?? g.top;
          if (h.age >= 1.25) {
            const cf = Math.min(1, (h.age - 1.25) / 0.35) * (t < 0.85 ? 1 : 1 - (t - 0.85) / 0.15);
            floor.ellipse(pitX, fy + 2, 48, 18).fill({ color: 0x32363e, alpha: 0.62 * cf });
            px.crater(floor, pitX, fy + 2, 56, 0x1c1e24, 0x767a82, 0.92 * cf, 4.1);
          }
          if (h.age >= 0.34 && h.age < 1.95) {
            const pk = (h.age - 0.34) / 1.61;
            const pa = pk < 0.14 ? pk / 0.14 : pk < 0.68 ? 1 : 1 - (pk - 0.68) / 0.32;
            const sc = 1 - pk * 0.14;
            waterPuddle({ top: floor }, pitX, fy + 2, 62 * sc, 23 * sc, pa, 5.4);
          }
        });
        pebbles(pitX, fy + 2, 7, 98, [92, 96, 102], 4.8, 4.5);
      }
    },

    // ------------------------------------------------------------------ Waterfall (pb-314)
    waterfall: {
      cast({ follow, windup = 0.34 }) {
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = at.footY ?? (at.y + 22);
          px.ring(g.under ?? g.top, at.x, fy + 3, 24 + 22 * t, 0x1664c8, 0xffffff, 0.94, 5);
          // Bold churning cyan-white waterfall aura ribbons & rising foam tufts wrapping around the crouching caster!
          for (let i = 0; i < 4; i++) {
            const a0 = t * 6.2 + i * (TAU / 4);
            const a1 = a0 + 1.15;
            const rx = 32 - t * 6, ry = 11;
            const h0 = 8 + i * 9 + t * 28;
            const x0 = at.x + Math.cos(a0) * rx, y0 = fy - h0 + Math.sin(a0) * ry;
            const xm = at.x + Math.cos((a0 + a1) * 0.5) * (rx + 4), ym = fy - h0 - 7 + Math.sin((a0 + a1) * 0.5) * ry;
            const x1 = at.x + Math.cos(a1) * rx, y1 = fy - h0 - 14 + Math.sin(a1) * ry;
            g.top.moveTo(x0, y0).lineTo(xm, ym).lineTo(x1, y1).stroke({ color: 0x0b3a84, width: 11, alpha: 0.86 });
            g.top.moveTo(x0, y0).lineTo(xm, ym).lineTo(x1, y1).stroke({ color: 0x42b4ff, width: 7.5, alpha: 0.94 });
            g.top.moveTo(x0, y0).lineTo(xm, ym).lineTo(x1, y1).stroke({ color: 0xffffff, width: 3.5, alpha: 0.96 });
          }
          px.puff(g.top, at.x - 20, fy - 10 - t * 18, 10 + 5 * t, 0xeefaff, 0.85 * Math.sin(t * Math.PI));
          px.puff(g.top, at.x + 20, fy - 14 - t * 22, 11 + 5 * t, 0xc8f4ff, 0.85 * Math.sin(t * Math.PI));
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.();
        if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const sx = at0.x, sfy = (at0.footY ?? (at0.y + 22)) + 3;
        let headX = sx, headY = at0.y, arrivedAt = null;
        // Continuous flowing, tapered frothy white-cyan waterfall torrent stream (NEVER a static beaded row of identical balls!).
        live(0.56, (h, t, dt, g) => {
          const at = follow?.();
          if (at && arrivedAt === null && h.age < 0.28) {
            headX = at.x; headY = at.y;
            // Bold frothy waterfall prow & rushing sheath hugging the FRONT of the charging caster!
            if (!g.part?.("estuary", "bow-spray", (h.age * 4) % 1, headX + dir * 10, headY + 2, {scale: 1.2, flip: dir})) {
              px.slash(g.top, headX + dir * 18, headY + 2, 46, dir > 0 ? 0 : Math.PI, 1.35, 16, 0x0e469a, 0xe8faff, 0.94);
              px.slash(g.top, headX + dir * 20, headY + 2, 36, dir > 0 ? 0 : Math.PI, 1.15, 8, 0x76dcff, 0xffffff, 0.96);
            }
          } else if (arrivedAt === null) {
            arrivedAt = h.age;
          }
          if (h.age < 0.3) {
            const rf = 1 - h.age / 0.3;
            px.ring(g.under ?? g.top, sx, sfy, 28 + 28 * (h.age / 0.3), 0x3ea8ff, 0xffffff, 0.9 * rf, 4);
          }
          const fade = arrivedAt === null ? 1 : Math.max(0, 1 - (h.age - arrivedAt) / 0.24);
          const span = Math.abs(headX - sx);
          if (fade > 0.02 && span > 14) {
            // Sweeping turbulent wake ribbon rising & dispersing forward from launch -> impact (never hiding the rebounding caster!).
            const tailFrac = arrivedAt === null ? 0 : Math.min(0.85, (h.age - arrivedAt) / 0.24);
            const x0 = sx + (headX - sx) * tailFrac;
            const x1 = headX - dir * 12;
            const segs = 10;
            const topPts = [], botPts = [], midPts = [];
            for (let i = 0; i <= segs; i++) {
              const u = i / segs;
              const px0 = x0 + (x1 - x0) * u;
              const waveH = (12 + 22 * Math.sin(u * Math.PI * 0.9) + 7 * Math.sin(u * 11 + h.age * 28)) * fade;
              const baseY = sfy + 2 - (1 - fade) * 6;
              topPts.push(px0, baseY - waveH);
              botPts.unshift(px0, baseY + 2);
              midPts.push(px0, baseY - waveH * 0.55);
            }
            g.top.poly([...topPts, ...botPts]).fill({ color: 0x0e469a, alpha: 0.78 * fade });
            const hiTop = [], hiBot = [];
            for (let i = 0; i <= segs; i++) {
              const u = i / segs;
              const px0 = x0 + (x1 - x0) * u;
              const waveH = (10 + 19 * Math.sin(u * Math.PI * 0.9) + 6 * Math.sin(u * 11 + h.age * 28)) * fade;
              const baseY = sfy - (1 - fade) * 6;
              hiTop.push(px0, baseY - waveH);
              hiBot.unshift(px0, baseY - waveH * 0.22);
            }
            g.top.poly([...hiTop, ...hiBot]).fill({ color: 0x54beff, alpha: 0.86 * fade });
            // Dynamic white frothy crest line + varied wispy spray curls along the top edge!
            for (let i = 1; i <= segs; i++) {
              g.top.moveTo(hiTop[(i - 1) * 2], hiTop[(i - 1) * 2 + 1]).lineTo(hiTop[i * 2], hiTop[i * 2 + 1])
                .stroke({ color: 0xffffff, width: 5 * fade, alpha: 0.94 * fade });
            }
          }
          if (arrivedAt !== null && !h.sprayed) {
            h.sprayed = true;
            for (let k = 0; k < 5; k++) waterDrops(sx + (headX - sx) * (0.2 + k * 0.18), sfy - 12, 4, 155, 0.52);
          }
        });
      },
      hit({ x, y, groundY, angle = 0, follow = null }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tx = follow?.()?.x ?? x;
        // Authentic Waterfall PB impact (NO generic spiky crown!): blazing frothy white-cyan cascading torrent explosion + double white foot rings + arena spray!
        live(0.62, (h, t, dt, g) => {
          const k = Math.min(1, h.age / 0.54);
          const fade = 1 - k;
          // Blinding frothy white-cyan torrent burst right on defender!
          if (h.age < 0.3) {
            const bf = 1 - h.age / 0.3;
            px.burst(g.top, tx, y - 10, 92 * (0.85 + 0.36 * (h.age / 0.3)), 12, 0x3ea8ff, 0xffffff, 0.98 * bf, h.seed);
          }
          // Cascading layered white-and-cyan foam billows erupting upward & outward from defender (keeping attacker cleanly visible to the left!).
          const spread = 18 + 64 * k;
          const rise = 46 * Math.sin(Math.min(1, k * 1.3) * Math.PI);
          for (let i = 0; i < 7; i++) {
            const f = (i / 6) * 2 - 1;
            const bx = tx + f * spread * 0.72 + dir * 10;
            const by = groundY - 12 - rise * (1 - Math.abs(f) * 0.45) - (i % 2) * 14 * fade;
            const r = (18 + (1 - Math.abs(f)) * 12) * (0.7 + 0.4 * Math.sin(k * Math.PI));
            if (g.part?.("estuary", "break-foam", (k + i / 7) % 1, bx, by, {scale: r / 14, alpha: fade})) continue;
            px.puff(g.top, bx, by + 3, r + 3, 0x1254aa, 0.85 * fade);
            px.puff(g.top, bx, by, r, 0x58c4ff, 0.9 * fade);
            px.puff(g.top, bx - 2, by - 4, r * 0.72, 0xffffff, 0.96 * fade);
          }
          // Expanding double crisp white-cyan ground shockwave rings!
          px.ring(g.under ?? g.top, tx, groundY + 4, 28 + 86 * k, 0x2692ff, 0xffffff, 0.94 * fade, 5 - 2 * k);
          px.ring(g.under ?? g.top, tx, groundY + 4, 16 + 52 * k, 0x9ce8ff, 0xffffff, 0.88 * fade, 3);
        });
        // Arena-wide sparkling pure white-cyan water mist shower!
        waterDrops(x + dir * 22, y - 8, 44, 250, 0.7);
        // Subtle fading wet landing puddle directly under defender.
        live(1.3, (h, t, dt, g) => {
          const fade = t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
          waterPuddle(g, tx, groundY + 5, 34, 11, 0.62 * fade, 6.7);
        });
      }
    },

    // ================================================================== WATER (Batch W2: waves & beams)
    // ------------------------------------------------------------------ Hydro Cannon (pb-138)
    hydroCannon: {
      cast({ follow, angle = 0, windup = 0.45 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(Math.max(0.24, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const mx = at.x + c * 28, my = at.y - 2 + s * 10;
          const fy = at.footY ?? (at.y + 22);
          screenDim(g, at.x, at.y, 0.22 * Math.min(1, t * 1.6));
          px.ring(g.under ?? g.top, at.x, fy + 3, 28 + 18 * Math.sin(t * Math.PI), 0x1664c8, 0xb8f4ff, 0.88, 4);
          // Swirling cyan-white water energy ribbons pulling INWARD into the bright mouth charge sphere!
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + t * 5.2;
            const rOut = 64 * (1 - t * 0.62);
            const rMid = rOut * 0.55;
            const x0 = mx + Math.cos(a) * rOut, y0 = my + Math.sin(a) * rOut * 0.72;
            const xm = mx + Math.cos(a + 0.55) * rMid, ym = my + Math.sin(a + 0.55) * rMid * 0.72;
            g.top.moveTo(x0, y0).lineTo(xm, ym).lineTo(mx, my).stroke({ color: 0x0b3a84, width: 8, alpha: 0.85 });
            g.top.moveTo(x0, y0).lineTo(xm, ym).lineTo(mx, my).stroke({ color: 0x4ec4ff, width: 5, alpha: 0.94 });
            g.top.moveTo(x0, y0).lineTo(xm, ym).lineTo(mx, my).stroke({ color: 0xffffff, width: 2.2, alpha: 0.96 });
          }
          waterOrb(g, mx, my, 12 + 12 * t, 0.98);
        });
      },
      release({ follow, foe = null, angle = 0 }) {
        if (this._active) return;
        this._active = true;
        const at0 = follow?.(); if (!at0) { this._active = false; return; }
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const initFoe = foe?.();
        let targetX = initFoe ? initFoe.x : (at0.x + Math.cos(angle) * 300);
        let targetY = initFoe ? initFoe.y : (at0.y + Math.sin(angle) * 300);
        // The cannon sweeps down during flight, reaching the torso on contact.
        live(1.38, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const curFoe = foe?.();
          if (curFoe && h.age < 0.75) { targetX = curFoe.x; targetY = curFoe.y; }
          const mx = at.x + dir * 24, my = at.y - 2;
          const extend = Math.min(1, h.age / (initFoe?.flight ?? 0.16));
          const sweepLift = 56 * (1 - extend);
          const ex = mx + (targetX - mx) * extend;
          const ey = my + (targetY - sweepLift - my) * extend;
          const taper = h.age < 1.1 ? 1 : Math.max(0, 1 - (h.age - 1.1) / 0.28);
          if (taper <= 0.02) return;
          const dx = ex - mx, dy = ey - my, len = Math.hypot(dx, dy) || 1;
          const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
          const pulse = 1 + 0.08 * Math.sin(h.age * 48);
          const hw0 = 15 * taper * pulse, hw1 = 27 * taper * pulse;
          if (!drawStream(g.part, mx, my, ex, ey, h.age, hw0, hw1, taper)) {
            // Deep-navy cel outline -> vivid azure body -> bright cyan inner band -> pure white core!
            g.top.poly([mx + nx * (hw0 + 4), my + ny * (hw0 + 4), ex + nx * (hw1 + 4), ey + ny * (hw1 + 4), ex - nx * (hw1 + 4), ey - ny * (hw1 + 4), mx - nx * (hw0 + 4), my - ny * (hw0 + 4)])
              .fill({ color: 0x0b3a84, alpha: 0.94 * taper });
            g.top.poly([mx + nx * hw0, my + ny * hw0, ex + nx * hw1, ey + ny * hw1, ex - nx * hw1, ey - ny * hw1, mx - nx * hw0, my - ny * hw0])
              .fill({ color: 0x2692ff, alpha: 0.96 * taper });
            g.top.poly([mx + nx * hw0 * 0.64, my + ny * hw0 * 0.64, ex + nx * hw1 * 0.66, ey + ny * hw1 * 0.66, ex - nx * hw1 * 0.66, ey - ny * hw1 * 0.66, mx - nx * hw0 * 0.64, my - ny * hw0 * 0.64])
              .fill({ color: 0x8ae6ff, alpha: 0.96 * taper });
            g.top.poly([mx + nx * hw0 * 0.3, my + ny * hw0 * 0.3, ex + nx * hw1 * 0.3, ey + ny * hw1 * 0.3, ex - nx * hw1 * 0.3, ey - ny * hw1 * 0.3, mx - nx * hw0 * 0.3, my - ny * hw0 * 0.3])
              .fill({ color: 0xffffff, alpha: 0.98 * taper });
            // Signature diagonal spiral white chevrons/ribs scrolling down the mega cannon shaft!
            const ribSpacing = 24;
            const scroll = (h.age * 420) % ribSpacing;
            for (let d = scroll; d < len - 10; d += ribSpacing) {
              const frac = d / len;
              const rw = (hw0 + (hw1 - hw0) * frac) * 0.92;
              const rx = mx + ux * d, ry = my + uy * d;
              g.top.moveTo(rx - ux * 6 + nx * rw, ry - uy * 6 + ny * rw)
                .lineTo(rx + ux * 6, ry + uy * 6)
                .lineTo(rx - ux * 6 - nx * rw, ry - uy * 6 - ny * rw)
                .stroke({ color: 0xffffff, width: 3.2 * taper, alpha: 0.92 * taper });
            }
          }
          // Glowing muzzle flare & fierce spiky water-splash impact head at beam tip!
          px.disc(g.top, mx, my, 16 * taper, 0xe8faff, 0.96 * taper);
          px.burst(g.top, ex, ey, (34 + 14 * pulse) * taper, 10, 0x3ea8ff, 0xffffff, 0.98 * taper, h.seed + h.age * 6);
          if (h.age >= 1.34) this._active = false;
        });
      },
      projectile() {},
      hit({ x, y, groundY, final = false }) {
        live(final ? 0.52 : 0.36, (h, t, dt, g) => {
          const fade = 1 - t;
          px.burst(g.top, x, y - 4, (final ? 72 : 54) * (0.85 + 0.3 * t), 12, 0x2692ff, 0xffffff, 0.96 * fade, h.seed);
          px.ring(g.under ?? g.top, x, groundY + 4, 24 + 58 * t, 0x1664c8, 0xe8faff, 0.88 * fade, 4);
        });
        waterDrops(x, y, final ? 28 : 14, 210, 0.55);
      }
    },

    // ------------------------------------------------------------------ Hydro Pump (pb-139)
    hydroPump: {
      cast({ follow, angle = 0, windup = 0.26 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const mx = at.x + c * 22, my = at.y - 4 + s * 8;
          px.ring(g.under ?? g.top, at.x, (at.footY ?? (at.y + 22)) + 3, 20 + 18 * t, 0x2688ee, 0xe8faff, 0.86, 4);
          waterOrb(g, mx, my, 9 + 11 * t, 0.96);
        });
      },
      release({ follow, foe = null, angle = 0 }) {
        if (this._active) return;
        this._active = true;
        const at0 = follow?.(); if (!at0) { this._active = false; return; }
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const initFoe = foe?.();
        let targetX = initFoe ? initFoe.x : (at0.x + Math.cos(angle) * 300);
        let targetY = initFoe ? initFoe.y : (at0.y + Math.sin(angle) * 300);
        const startFy = (at0.footY ?? (at0.y + 22)) + 3;
        // Tapered widening pressurized water cone (narrow glowing nozzle -> huge spiky impact burst) + tail detachment flying into foe!
        live(0.96, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const curFoe = foe?.();
          if (curFoe && h.age < 0.72) { targetX = curFoe.x; targetY = curFoe.y; }
          const mx = at.x + dir * 20, my = at.y - 4;
          const extend = Math.min(1, h.age / (initFoe?.flight ?? 0.12));
          const detach = h.age < 0.7 ? 0 : Math.min(1, (h.age - 0.7) / 0.24);
          const sx = mx + (targetX - mx) * detach, sy = my + (targetY - my) * detach;
          const ex = mx + (targetX - mx) * extend, ey = my + (targetY - my) * extend;
          const len = Math.hypot(ex - sx, ey - sy);
          if (len < 10) { if (h.age >= 0.92) this._active = false; return; }
          const pulse = 1 + .08 * Math.sin(h.age * 52);
          drawWaterJet(g.top, sx, sy, ex, ey, h.age, 6 * (1 - detach * .4),
            21 * pulse * (1 - detach * .25), false, extend < 1, g.part);
          if (detach < .05) waterOrb(g, sx, sy, 9 * pulse);
          if (!g.part?.("estuary", "impact-spray", (h.age * 5) % 1, ex, ey,
            {rotation: Math.atan2(ey - sy, ex - sx) + Math.PI / 2, scale: 1.12, alpha: 1 - detach}))
            px.burst(g.top, ex, ey, 24 * pulse * (1 - detach * .4), 7, 0x39c3de, 0xdcfffa, .9, h.seed + h.age * 8);
          if (h.age >= 0.92) this._active = false;
        });
        // Scattered wet splash droplets dotting the ground underneath the Hydro Pump jet!
        const drops = Array.from({ length: 12 }, (_, i) => ({
          u: (i + .5) / 12, offset: ((i * 19) % 15) - 7, r: 3 + i % 3, point: null
        }));
        live(1.64, (h, t, dt, g) => {
          const floor = g.under ?? g.top;
          for (const drop of drops) {
            const age = h.age - (.12 * drop.u + .07);
            if (age < 0) continue;
            if (!drop.point) {
              const targetFloor = foe?.()?.footY ?? (targetY + 22);
              drop.point = { x: at0.x + (targetX - at0.x) * drop.u,
                y: startFy + (targetFloor - startFy) * drop.u + drop.offset };
            }
            const fade = Math.min(1, Math.max(0, (1.4 - age) / .4));
            const { x, y } = drop.point;
            floor.ellipse(Math.round(x), Math.round(y), drop.r * 1.4, drop.r * .55).fill({ color: 0x356b83, alpha: .66 * fade });
          }
        });
      },
      projectile() {},
      hit({ x, y, groundY, final = false }) {
        live(0.36, (h, t, dt, g) => {
          const fade = 1 - t;
          px.burst(g.top, x, y - 4, (final ? 62 : 46) * (0.85 + 0.3 * t), 10, 0x2692ff, 0xffffff, 0.96 * fade, h.seed);
          px.ring(g.under ?? g.top, x, groundY + 4, 24 + 54 * t, 0x2688ee, 0xffffff, 0.88 * fade, 4);
        });
        waterDrops(x, y, final ? 24 : 12, 200, 0.48);
      }
    },

    // ------------------------------------------------------------------ Muddy Water (pb-187)
    muddyWater: {
      drawMudPuddle(g, x, fy, rx, ry, alpha = 1, seed = 1) {
        if (!g || alpha <= 0.02 || rx < 4) return;
        const baseL = g.under ?? g.top;
        if (g.part?.("estuary", "mud-bed", 0, x, fy, {layer: "under", scaleX: rx / 28, scaleY: ry / 9, flip: Math.cos(seed) < 0 ? -1 : 1, alpha})) return;
        const lobes = [
          [0, 0, 1.0, 1.0],
          [Math.cos(seed * 2.1) * rx * 0.42, Math.sin(seed * 2.1) * ry * 0.36, 0.64, 0.68],
          [Math.cos(seed * 4.3 + 1.8) * rx * 0.48, Math.sin(seed * 4.3 + 1.8) * ry * 0.32, 0.52, 0.56],
          [Math.cos(seed * 6.7 + 3.6) * rx * 0.34, Math.sin(seed * 6.7 + 3.6) * ry * 0.4, 0.44, 0.48]
        ];
        for (const [ox, oy, sx, sy] of lobes) baseL.ellipse(x + ox, fy + oy, rx * sx + 2, ry * sy + 1.5).fill({ color: 0x2c1b0c, alpha: 0.88 * alpha });
        for (const [ox, oy, sx, sy] of lobes) baseL.ellipse(x + ox, fy + oy, rx * sx, ry * sy).fill({ color: 0x624020, alpha: 0.92 * alpha });
        for (const [ox, oy, sx, sy] of lobes) baseL.ellipse(x + ox - rx * 0.08, fy + oy - ry * 0.12, rx * sx * 0.56, ry * sy * 0.46).fill({ color: 0x946a3a, alpha: 0.78 * alpha });
      },
      drawMudWave(g, x0, x1, fy, crestH, dir, alpha = 1, phase = 0, crashK = 0) {
        if (!g || alpha <= 0.02 || crestH < 8) return;
        const baseL = g.under ?? g.top;
        const backX = x0, frontX = x1;
        const span = Math.max(24, Math.abs(frontX - backX));
        if (g.part?.("estuary", "silt-wave", (phase * 2) % 1, backX, fy,
          {scaleX: span / 80, scaleY: crestH / 58, flip: dir, alpha})) return;
        const curlReach = dir * (22 + 16 * Math.min(1, span / 180) + 18 * crashK);
        // Dark cast shadow beneath the surging mud tsunami on g.under!
        baseL.poly([backX, fy + 4, frontX + curlReach, fy + 4, frontX + curlReach * 0.4, fy + 22, backX + dir * 16, fy + 16])
          .fill({ color: 0x1e1309, alpha: 0.52 * alpha });
        // Build 10-segment organic churning mud-wave ridge curving into a heavy overhanging curling crest!
        const segs = 10;
        const ridge = [];
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const px0 = backX + (frontX - backX) * u;
          const swell = Math.pow(u, 0.58) * Math.sin(Math.min(1, u * 1.06) * Math.PI * 0.72);
          const churn = Math.sin(u * Math.PI * 3.8 - phase * 11) * 0.1 * Math.sin(u * Math.PI);
          const hh = crestH * Math.max(0.14, swell + churn);
          ridge.push([px0, fy - hh]);
        }
        const crestTipX = frontX + curlReach;
        const crestTipY = fy - crestH * (0.64 - 0.34 * crashK);
        const noseDropX = frontX + curlReach * 0.84;
        const noseDropY = fy - crestH * (0.28 - 0.18 * crashK);
        const underScoopX = frontX + dir * 4;
        const underScoopY = fy - crestH * 0.16;
        // Full organic tsunami silhouette: dark umber ink outline -> rich wet mud body!
        const wavePts = [
          backX, fy + 4,
          ...ridge.flatMap(([rx, ry]) => [rx, ry]),
          crestTipX, crestTipY,
          noseDropX, noseDropY,
          underScoopX, underScoopY,
          frontX + dir * 8, fy + 4
        ];
        const outPts = wavePts.map((v, idx) => idx % 2 === 0 ? v : v - (v < fy ? 3 : -2));
        g.top.poly(outPts).fill({ color: 0x2c1a0b, alpha: 0.96 * alpha });
        g.top.poly(wavePts).fill({ color: 0x623f1e, alpha: 0.96 * alpha });
        // Deep dark shadowed mud undertow pocket right under the curling front overhang!
        g.top.poly([
          backX + (frontX - backX) * 0.48, fy + 2,
          frontX - dir * 8, fy - crestH * 0.44,
          noseDropX - dir * 4, noseDropY + 4,
          frontX + dir * 6, fy + 2
        ]).fill({ color: 0x3a2310, alpha: 0.92 * alpha });
        // Warm ochre-tan sunlit upper rolling shoulder + 4 curved organic mud-flow striations!
        const shoulderPts = [
          ...ridge.flatMap(([rx, ry]) => [rx, ry + 2]),
          crestTipX - dir * 2, crestTipY + 3,
          ...[...ridge].reverse().flatMap(([rx, ry]) => [rx, ry + (fy - ry) * 0.38])
        ];
        g.top.poly(shoulderPts).fill({ color: 0x9c7240, alpha: 0.92 * alpha });
        for (let b = 0; b < 4; b++) {
          const frac = 0.24 + b * 0.17;
          const col = b % 2 === 0 ? 0x482c14 : 0xc0965e;
          for (let i = 1; i < ridge.length; i++) {
            const p0 = ridge[i - 1], p1 = ridge[i];
            const yA = p0[1] + (fy - p0[1]) * frac + Math.sin(i * 1.4 - phase * 10 + b) * 3;
            const yB = p1[1] + (fy - p1[1]) * frac + Math.sin((i + 1) * 1.4 - phase * 10 + b) * 3;
            g.top.moveTo(p0[0], yA).lineTo(p1[0], yB).stroke({ color: col, width: 4.5, alpha: 0.78 * alpha });
          }
        }
        // Thick frothy cream-tan scalloped foam bubbles tumbling along the entire ridge & curling overhang!
        for (let i = 1; i < ridge.length; i++) {
          const [rx, ry] = ridge[i];
          const fr = (6 + 5 * (i / segs) + Math.sin(phase * 14 + i * 2.1) * 2.2) * (1 - crashK * 0.2);
          px.disc(g.top, rx, ry, fr + 2.2, 0x301d0e, 0.94 * alpha);
          px.disc(g.top, rx, ry, fr, 0xe8d2ac, 0.96 * alpha);
          px.disc(g.top, rx - dir * 1.5, ry - 1.5, fr * 0.52, 0xfff5e0, 0.94 * alpha);
        }
        // Extra thick frothy curling lip foam clusters tumbling off the overhanging wave nose!
        const lipPts = [
          [crestTipX - dir * 6, crestTipY - 2, 11],
          [crestTipX, crestTipY + 4, 10],
          [noseDropX + dir * 2, noseDropY - 3, 8.5],
          [noseDropX - dir * 6, noseDropY + 5, 7]
        ];
        for (const [lx, ly, lr] of lipPts) {
          const r2 = lr * (0.85 + 0.15 * Math.sin(phase * 16 + lx * 0.1));
          px.disc(g.top, lx, ly, r2 + 2.2, 0x301d0e, 0.94 * alpha);
          px.disc(g.top, lx, ly, r2, 0xebd7b4, 0.96 * alpha);
          px.disc(g.top, lx - dir * 1.5, ly - 1.5, r2 * 0.5, 0xfff6e4, 0.94 * alpha);
        }
        // Bubbling mud droplets splashing along the churning wave base!
        for (let i = 0; i < 6; i++) {
          const u = (i + 0.4) / 6;
          const bx = backX + (frontX - backX) * u;
          const br = 5 + (i % 3) * 2;
          px.disc(g.top, bx, fy + 1 + Math.sin(phase * 12 + i * 1.9) * 2.5, br + 1.8, 0x2c1b0c, 0.88 * alpha);
          px.disc(g.top, bx, fy + Math.sin(phase * 12 + i * 1.9) * 2.5, br, 0x7c542c, 0.92 * alpha);
        }
      },
      cast({ follow, angle = 0, windup = 0.4 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const at0 = follow?.();
        if (!at0) return;
        this._sx = at0.x + dir * 14;
        this._fy = (at0.footY ?? (at0.y + 22)) + 3;
        this._hitCrash = false;
        // Immediate ground-slam mud splatter eruption on cast start!
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 1.8;
          spawnP({ shape: 'px', x: this._sx + dir * 14, y: this._fy - 4, vx: Math.cos(a) * (90 + rand() * 110), vy: Math.sin(a) * (80 + rand() * 90),
            vz: 100, gravity: 380, size: 6, size1: 3, stops: [[0, [138, 96, 52], 0.96], [1, [68, 44, 20], 0]], add: false, life: 0.36 });
        }
        live(Math.max(0.24, windup), (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const sx = at.x + dir * 14, fy = (at.footY ?? (at.y + 22)) + 3;
          this._sx = sx; this._fy = fy;
          // Ground-slam bubbling dark mud pool + spiky stomp splash (t < 0.45)!
          this.drawMudPuddle(g, sx + dir * 16, fy + 2, 26 + 24 * t, 10 + 5 * t, 0.92, 1.4);
          if (t < 0.45) {
            const sk = t / 0.45, sf = 1 - sk;
            for (let i = 0; i < 6; i++) {
              const f = (i / 5) * 2 - 1;
              const bx = sx + dir * 16 + f * (18 + 20 * sk);
              const sh = (26 + (i % 2) * 14) * Math.sin(sk * Math.PI);
              g.top.poly([bx - 6, fy, bx + f * 8, fy - sh, bx + 6, fy]).fill({ color: 0x36200e, alpha: 0.92 * sf });
              g.top.poly([bx - 4, fy, bx + f * 7, fy - sh + 4, bx + 4, fy]).fill({ color: 0x8a5e30, alpha: 0.94 * sf });
            }
          }
          // Swelling organic churning mud wave rising right out of the stomp pool!
          if (t > 0.24) {
            const k = (t - 0.24) / 0.76;
            this.drawMudWave(g, sx, sx + dir * (34 + 62 * k), fy, 26 + 68 * k, dir, 0.98, h.age, 0);
          }
          if (t < 0.55 && Math.floor(h.age * 24) !== h.lastTick) {
            h.lastTick = Math.floor(h.age * 24);
            dust(sx + dir * 18, fy, 2, [148, 108, 66], 95);
          }
        });
      },
      projectile({ follow, angle = 0, life = 1.2 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const sx = this._sx ?? 0;
        live(life, (h, t, dt, g) => {
          if (this._hitCrash) { h.age = h.life; return; }
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const fy = (at.footY ?? (at.y + 12)) + 3;
          const x0 = sx || (at.x - dir * 140);
          this._endX = at.x;
          // Continuous churning organic mud tsunami stretching from caster to advancing head!
          this.drawMudWave(g, x0, at.x + dir * 18, fy, 94 + 8 * Math.sin(h.age * 24), dir, 0.98, h.age, 0);
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.032) {
            h.acc -= 0.032;
            spawnP({ shape: 'px', x: at.x + dir * 10, y: fy - 58 + (rand() - 0.5) * 34, vx: -dir * (35 + rand() * 75), vy: -45 - rand() * 55,
              vz: 90, gravity: 380, size: 5.5, size1: 3, stops: [[0, [224, 198, 156], 0.96], [0.4, [122, 84, 44], 0.95], [1, [64, 40, 18], 0]], add: false, life: 0.36 });
          }
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        this._hitCrash = true;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const sx = this._sx ?? (x - dir * 240);
        const fy = groundY + 4;
        // Organic varied-size irregular mud puddles scattered naturally across the collapsed wave lane!
        const spots = Array.from({ length: 10 }, (_, i) => ({
          u: (i + 0.3 + ((i * 37) % 10) * 0.03) / 10.3,
          row: ((i % 3) - 1) * 10 + Math.sin(i * 2.7) * 5,
          rx: 15 + ((i * 11) % 15),
          ry: 6 + ((i * 5) % 6),
          seed: 1.7 + i * 2.3
        }));
        // Seamless post-HS wave wash-over & collapse (0..0.38s): wave surges OVER target, erupts mud spikes across lane, then melts into puddles!
        live(0.56, (h, t, dt, g) => {
          const post = h.age;
          if (post < 0.1) px.burst(g.top, x, y, 30 + post * 160, 7, 0x8a5e30, 0xffedc8, 1 - post / 0.1, h.seed);
          if (post < 0.36) {
            const ck = post / 0.36;
            const crashH = ck < 0.25 ? 96 + 14 * (ck / 0.25) : 110 * (1 - ((ck - 0.25) / 0.75) * 0.88);
            const washX = x + dir * (28 + 38 * ck);
            const wa = ck < 0.72 ? 0.96 : 0.96 * (1 - (ck - 0.72) / 0.28);
            this.drawMudWave(g, sx, washX, fy, crashH, dir, wa, h.age + 1.2, ck);
          }
          // Spiky mud splashes erupting around target AND along the collapsing wave crest!
          const sk = Math.min(1, post / 0.46);
          const sf = sk < 0.6 ? 1 : 1 - (sk - 0.6) / 0.4;
          for (let i = 0; i < 9; i++) {
            const f = (i / 8) * 2 - 1;
            const bx = x + dir * 12 + f * 62;
            const sh = (62 + (i % 3) * 20) * Math.sin(Math.min(1, sk * 1.35) * Math.PI);
            if (sh > 6) {
              g.top.poly([bx - 11, fy, bx + f * 18, fy - sh, bx + 11, fy]).fill({ color: 0x301d0e, alpha: 0.94 * sf });
              g.top.poly([bx - 7.5, fy, bx + f * 16, fy - sh + 5, bx + 7.5, fy]).fill({ color: 0x8a5e30, alpha: 0.95 * sf });
              px.disc(g.top, bx + f * 16, fy - sh + 3, 5.5 * sf, 0xe8d2ac, 0.92 * sf);
            }
          }
          px.ring(g.under ?? g.top, x, fy, 30 + 76 * sk, 0x5c3c1e, 0xead6b4, 0.9 * sf, 5.5 - 2 * sk);
        });
        // Varied organic multi-lobe mud puddles emerging smoothly from beneath the collapsing wave!
        live(1.8, (h, t, dt, g) => {
          if (h.age < 0.16) return;
          const emerge = Math.min(1, (h.age - 0.16) / 0.2);
          const fade = t < 0.75 ? emerge : emerge * (1 - (t - 0.75) / 0.25);
          for (const sp of spots) {
            const px0 = sx + (x - sx) * sp.u;
            this.drawMudPuddle(g, px0, fy + sp.row, sp.rx, sp.ry, 0.9 * fade, sp.seed);
          }
        });
        for (let i = 0; i < 16; i++) {
          const a = -Math.PI * 0.5 + (rand() - 0.5) * 2.2;
          spawnP({ shape: 'px', x: x + (rand() - 0.5) * 44, y: fy - 18, vx: Math.cos(a) * (110 + rand() * 150), vy: Math.sin(a) * (95 + rand() * 110),
            vz: 120, gravity: 420, size: 6.5, size1: 3, stops: [[0, [220, 192, 148], 0.96], [0.4, [128, 88, 46], 0.95], [1, [62, 38, 18], 0]], add: false, life: 0.5 });
        }
        dust(x, fy, 12, [138, 102, 64], 130);
      }
    },

    // ------------------------------------------------------------------ Scald (pb-241)
    scald: {
      cast({ follow, angle = 0, windup = 0.22 }) {
        const c = Math.cos(angle), s = Math.sin(angle);
        live(Math.max(0.12, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const mx = at.x + c * 22, my = at.y - 4 + s * 6;
          waterOrb(g, mx, my, 7 + 6 * t, 0.95);
          // Rising hot white steam wisp above the boiling water orb!
          if (!g.part?.("estuary", "steam", t, mx, my - 10, {scale: 0.65 + t * 0.3}))
            px.puff(g.top, mx + Math.sin(t * 9) * 5, my - 10 - t * 14, 7 * t + 3, 0xf2fbff, 0.75 * (1 - t * 0.3));
        });
      },
      release({ follow, foe = null, angle = 0 }) {
        if (this._active) return;
        this._active = true;
        const at0 = follow?.(); if (!at0) { this._active = false; return; }
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const initFoe = foe?.();
        let targetX = initFoe ? initFoe.x : (at0.x + Math.cos(angle) * 290);
        let targetY = initFoe ? initFoe.y : (at0.y + Math.sin(angle) * 290);
        // Thin, snaking/wavy pale-cyan-and-white boiling water jet (distinctly sleeker than Hydro Pump!) disconnecting cleanly at 0.56s!
        live(0.74, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const curFoe = foe?.();
          if (curFoe && h.age < 0.55) { targetX = curFoe.x; targetY = curFoe.y; }
          const mx = at.x + dir * 20, my = at.y - 4;
          const extend = Math.min(1, h.age / (initFoe?.flight ?? 0.1));
          const retract = h.age < 0.52 ? 0 : Math.min(1, (h.age - 0.52) / 0.2);
          const sx = mx + (targetX - mx) * retract, sy = my + (targetY - my) * retract;
          const ex = mx + (targetX - mx) * extend, ey = my + (targetY - my) * extend;
          const dx = ex - sx, dy = ey - sy, len = Math.hypot(dx, dy);
          if (len < 10) { if (h.age >= 0.7) this._active = false; return; }
          const nx = -dy / len, ny = dx / len;
          const segs = 12;
          const topPts = [], botPts = [], corePts = [];
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const wob = Math.sin(u * 10 - h.age * 36) * 4.5 * Math.sin(u * Math.PI);
            const px0 = sx + dx * u + nx * wob, py0 = sy + dy * u + ny * wob;
            const hw = (11 + 4 * Math.sin(u * Math.PI * 0.8)) * (1 - retract * 0.35);
            topPts.push(px0 + nx * hw, py0 + ny * hw);
            botPts.unshift(px0 - nx * hw, py0 - ny * hw);
            corePts.push([px0, py0]);
          }
          g.top.poly([...topPts, ...botPts]).fill({ color: 0x165aa8, alpha: 0.92 });
          for (let i = 1; i < corePts.length; i++) {
            g.top.moveTo(corePts[i - 1][0], corePts[i - 1][1]).lineTo(corePts[i][0], corePts[i][1]).stroke({ color: 0x72dcff, width: 15 * (1 - retract * 0.3), alpha: 0.96 });
            g.top.moveTo(corePts[i - 1][0], corePts[i - 1][1]).lineTo(corePts[i][0], corePts[i][1]).stroke({ color: 0xffffff, width: 7 * (1 - retract * 0.3), alpha: 0.98 });
          }
          if (retract < 0.05) px.disc(g.top, sx, sy, 9, 0xe8faff, 0.95);
          // Boiling white steam wisps billowing upward from the target!
          if (extend >= 0.95 && h.age < 0.62) {
            for (let k = 0; k < 2; k++) {
              const ph = ((h.age * 3.5 + k * 0.5) % 1);
              if (!g.part?.("estuary", "steam", ph, ex + (k === 0 ? -10 : 12), ey - 8 - ph * 25, {alpha: 1 - ph}))
                px.puff(g.top, ex + (k === 0 ? -10 : 12), ey - 8 - ph * 34, 9 + 6 * ph, 0xf2fbff, 0.85 * (1 - ph));
            }
          }
          if (h.age >= 0.7) this._active = false;
        });
      },
      projectile() {},
      hit({ x, y, groundY, final = false, follow = null }) {
        const tx = follow?.()?.x ?? x;
        // Boiling white steam puffs rising around foe + neat small cyan puddle pooling at foe's feet!
        live(0.55, (h, t, dt, g) => {
          const fade = 1 - t;
          px.burst(g.top, tx, y - 4, 34 * (0.85 + 0.3 * t), 8, 0x62d2ff, 0xffffff, 0.92 * fade, h.seed);
          for (let i = 0; i < 3; i++) {
            const ox = (i - 1) * 16;
            if (!g.part?.("estuary", "steam", (t + i / 5) % 1, tx + ox, y - 10 - t * (34 + i * 8), {scale: 1.2, alpha: fade}))
              px.puff(g.top, tx + ox, y - 10 - t * (34 + i * 8), 10 + 7 * t, 0xf4fcff, 0.86 * fade);
          }
        });
        if (final) {
          live(2.2, (h, t, dt, g) => {
            const fade = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
            waterPuddle(g, tx, groundY + 4, 28, 10, 0.88 * fade, 4.3);
          });
          waterDrops(x, y, 12, 130, 0.4);
        }
      }
    },

    // ------------------------------------------------------------------ Snipe Shot (pb-265)
    snipeShot: {
      cast({ follow, foe = null, angle = 0, windup = 0.54 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.24, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const target = foe?.();
          const mx = at.x + dir * 24, my = at.y - 6;
          const tx = target ? target.x : (mx + Math.cos(angle) * 280);
          const ty = target ? target.y : (my + Math.sin(angle) * 280);
          // Converging aqua pixel energy beads pulsing from muzzle toward target crosshair (NO thin solid laser wire!).
          const dx = tx - mx, dy = ty - my;
          for (let i = 0; i < 6; i++) {
            const u = ((i / 6) + h.age * 2.2) % 1;
            const bx = mx + dx * u, by = my + dy * u;
            const beadR = 2.5 + 3.5 * u;
            px.disc(g.add ?? g.top, bx, by, beadR, u > 0.7 ? 0xffffff : 0x62dcff, (0.4 + 0.55 * t) * Math.sin(u * Math.PI));
          }
          // Rotating/closing 4-bracket cyan sniper crosshair reticle locking tightly onto target!
          const rad = 42 - 22 * Math.min(1, t * 1.15);
          const rot = t * 2.8;
          for (let i = 0; i < 4; i++) {
            const a = rot + i * (Math.PI * 0.5);
            const ca = Math.cos(a), sa = Math.sin(a), na = -sa, nb = ca;
            const bx = tx + ca * rad, by = ty + sa * rad;
            const tick = 10;
            g.top.moveTo(bx + na * tick, by + nb * tick).lineTo(bx, by).lineTo(bx - ca * 8, by - sa * 8)
              .stroke({ color: 0x0b3a84, width: 5, alpha: 0.9 });
            g.top.moveTo(bx + na * tick, by + nb * tick).lineTo(bx, by).lineTo(bx - ca * 8, by - sa * 8)
              .stroke({ color: 0x62dcff, width: 2.8, alpha: 0.98 });
          }
          px.disc(g.top, mx, my, 5 + 4 * t, 0xc8f6ff, 0.92);
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.(); if (!at0) return;
        const c = Math.cos(angle), s = Math.sin(angle);
        const dir = c >= 0 ? 1 : -1;
        const mx = at0.x + dir * 24, my = at0.y - 6;
        // Short, high-pressure aqua muzzle blast + expanding foam ring right at the muzzle (ZERO cross-screen horizontal line!).
        live(0.24, (h, t, dt, g) => {
          const fade = 1 - t;
          const jetLen = 28 + 30 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5);
          drawTaperedPixelRibbon({
            g, sharedInk,
            pts: [[mx - c * 4, my - s * 4], [mx + c * (jetLen * 0.52), my + s * (jetLen * 0.52)], [mx + c * jetLen, my + s * jetLen]],
            mainColor: 0x38b6ff, coreColor: 0xffffff, deepColor: 0x0b3a84,
            headWidth: 16 * fade, alpha: 0.94 * fade, sparkle: true, clock: h.age
          });
          px.burst(g.top, mx, my, 26 + 14 * t, 8, 0x3ea8ff, 0xffffff, 0.95 * fade, h.seed);
          px.ring(g.under ?? g.top, at0.x, (at0.footY ?? at0.y + 24) + 2, 18 + 30 * t, 0x3ea8ff, 0xe8fbff, 0.78 * fade, 4);
        });
        waterDrops(mx + c * 10, my, 9, 165, 0.28);
      },
      projectile({ follow, angle = 0, life = 0.45 }) {
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const a = at.angle ?? angle, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c;
          const py = at.y - 6;
          h.pts = (h.pts ?? []).concat([[at.x, py]]).slice(-8);
          drawTaperedPixelRibbon({ g, sharedInk, pts: h.pts, mainColor: 0x38b6ff, coreColor: 0xf0fcff, deepColor: 0x0b3a84, headWidth: 18, alpha: 0.94, sparkle: true, clock: h.age });
          g.top.poly([at.x + c * 34, py + s * 34, at.x - c * 20 + nx * 11, py - s * 20 + ny * 11, at.x - c * 12, py - s * 12, at.x - c * 20 - nx * 11, py - s * 20 - ny * 11])
            .fill({ color: 0x0b3a84, alpha: 0.96 });
          g.top.poly([at.x + c * 30, py + s * 30, at.x - c * 16 + nx * 7.5, py - s * 16 + ny * 7.5, at.x - c * 10, py - s * 10, at.x - c * 16 - nx * 7.5, py - s * 16 - ny * 7.5])
            .fill({ color: 0x42beff, alpha: 0.98 });
          g.top.poly([at.x + c * 26, py + s * 26, at.x - c * 10 + nx * 3.8, py - s * 10 + ny * 3.8, at.x - c * 10 - nx * 3.8, py - s * 10 - ny * 3.8])
            .fill({ color: 0xffffff, alpha: 0.98 });
          h.acc = (h.acc ?? 0) + dt;
          if (h.acc >= 0.045) {
            h.acc = 0;
            spawnP({ shape: 'px', x: at.x - c * 10, y: py - s * 10, vx: -c * 55 + (rand() - 0.5) * 40, vy: -22 - rand() * 25, size: 4.5, size1: 1.5, pal: 'water', add: true, life: 0.22, drag: 0.9 });
          }
        });
      },
      hit({ x, y, groundY, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        // Signature Snipe Shot conical spinning water-drill impact cone + crisp white flash + melted splash puddle!
        live(0.48, (h, t, dt, g) => {
          const fade = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
          if (h.age < 0.16) {
            const bf = 1 - h.age / 0.16;
            px.burst(g.top, x, y - 4, 62 * (0.85 + 0.3 * (h.age / 0.16)), 10, 0x3ea8ff, 0xffffff, 0.98 * bf, h.seed);
          }
          // Conical horizontal spiral water drill cone spinning right through the target!
          const len = 58 * (0.75 + 0.3 * Math.min(1, t * 2.5));
          const hw = 22 * (1 - t * 0.25);
          const bx = x - dir * 10, tipX = x + dir * len;
          if (!g.part?.("estuary", "water-drill", (h.age * 6) % 1, bx, y, {flip: dir, scaleX: (len + 10) / 64, scaleY: hw / 17, alpha: fade})) {
            g.top.poly([bx, y - hw - 2, tipX + dir * 3, y, bx, y + hw + 2]).fill({ color: 0x0b3a84, alpha: 0.92 * fade });
            g.top.poly([bx + dir * 2, y - hw, tipX, y, bx + dir * 2, y + hw]).fill({ color: 0x36a6ff, alpha: 0.94 * fade });
            g.top.poly([bx + dir * 4, y - hw * 0.55, tipX - dir * 4, y, bx + dir * 4, y + hw * 0.55]).fill({ color: 0xb4f2ff, alpha: 0.92 * fade });
            // Spinning spiral rib bands across the cone!
            for (let i = 0; i < 3; i++) {
              const u = ((i / 3) + h.age * 4.5) % 1;
              const rx = bx + (tipX - bx) * u;
              const rh = hw * (1 - u);
              g.top.moveTo(rx, y - rh).lineTo(rx + dir * 6, y + rh).stroke({ color: 0xffffff, width: 2.6, alpha: 0.9 * fade });
            }
          }
          px.ring(g.under ?? g.top, x, groundY + 4, 24 + 54 * t, 0x3ea8ff, 0xffffff, 0.9 * fade, 4);
        });
        live(0.95, (h, t, dt, g) => {
          if (h.age < 0.24) return;
          const k = (h.age - 0.24) / 0.71;
          const fade = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
          waterPuddle(g, x + dir * 12, groundY + 5, 32, 11, 0.8 * fade, 3.1);
        });
        waterDrops(x + dir * 14, y - 4, 22, 220, 0.45);
      }
    },

    // ------------------------------------------------------------------ Surf (pb-285)
    surf: {
      // Faithful broad vertical-backed royal-blue ocean tsunami wall (~174px tall, ref 1110-2013ms):
      // straight vertical speckled back wall -> sweeping forward-leaning diagonal front barrel ->
      // animated jagged boiling pixel seafoam crest + undulating front flow ribbons + trailing back-edge mist + irregular waterline foam!
      drawSurfWall(g, cx, fy, h, w, dir, alpha = 1, phase = 0, crashK = 0, riderY = null, angle = 0) {
        if (!g || alpha <= 0.02 || h < 14) return;
        const scaleX = w/103 * (1 - .27*Math.abs(Math.sin(angle)));
        // The shoulder beneath the rider is 47 atlas pixels above the waterline.
        const rideFoot = riderY === null ? null : Math.min(fy, riderY+22);
        const height = rideFoot === null ? h/89 : Math.min(h/89,Math.max(.23,(fy-rideFoot)/47));
        const originX = cx + dir*scaleX*27;
        const wall = {layer:'under',flip:dir,scaleX,scaleY:height,alpha};
        const cycle = (phase * 1.45) % 1;
        if (g.part?.('surf-breaker','wave-face',cycle,originX,fy,wall)) {
          g.part('surf-breaker','breaking-lip',cycle,originX,fy,{...wall,layer:'top'});
          if (riderY !== null && crashK < .65)
            g.part('surf-breaker','rail-foam',cycle,cx,rideFoot,{flip:dir,scale:1.1,alpha});
          return;
        }
        const backL = g.under ?? g.top;
        const backX = cx - dir * w * (0.64 - 0.32 * crashK);
        const topY = fy - h;
        const boil = Math.sin(phase * 18) * 3.5;
        // Asymmetric forward-leaning tsunami crest rising from vertical back wall and curling steeply forward!
        const archPts = [];
        const archCx = cx + dir * w * (0.16 + 0.24 * crashK);
        const archCy = topY + h * (0.31 + 0.14 * crashK) + boil * 0.5;
        const archRx = w * (0.58 + 0.12 * crashK);
        const archRy = h * (0.31 - 0.04 * crashK);
        const wallTopY = archCy - archRy * 0.36;
        archPts.push([backX, wallTopY]);
        for (let i = 1; i <= 10; i++) {
          const u = i / 10;
          const a = -Math.PI * 0.86 + u * Math.PI * 0.98;
          const rawX = archCx + dir * Math.cos(a) * archRx;
          const ax = dir > 0 ? Math.max(backX, rawX) : Math.min(backX, rawX);
          const ay = archCy + Math.sin(a) * archRy + Math.sin(phase * 22 + i * 1.9) * 2.5;
          archPts.push([ax, Math.min(fy - 14, ay)]);
        }
        // Broad flaring diagonal front slope sweeping forward-and-down (NOT vertical doorway!).
        const frontBotX = cx + dir * w * (0.64 + 0.28 * crashK);
        const lipEnd = archPts[archPts.length - 1];
        const frontPts = [];
        for (let i = 1; i <= 5; i++) {
          const u = i / 5;
          const fx = lipEnd[0] * (1 - u) + frontBotX * u - dir * Math.sin(u * Math.PI) * w * 0.06;
          const fy0 = lipEnd[1] * (1 - u) + (fy + 3) * u;
          frontPts.push([fx, fy0]);
        }
        const contour = [[backX, fy + 3], ...archPts, ...frontPts];
        const wallPoly = contour.flatMap(([x0, y0]) => [x0, y0]);
        const outPoly = contour.map(([x0, y0], idx) => [
          idx <= 1 ? x0 - dir * 3 : x0 + dir * 2,
          idx === 0 || idx === contour.length - 1 ? y0 + 2 : y0 - 2.5
        ]).flatMap(([x0, y0]) => [x0, y0]);
        // Soft ground shadow under tsunami base.
        backL.ellipse(cx + dir * w * 0.06, fy + 6, w * 0.74, 12).fill({ color: 0x062052, alpha: 0.4 * alpha });
        // Deep navy pixel outline -> rich speckled royal-blue tsunami body!
        backL.poly(outPoly).fill({ color: 0x062052, alpha: 0.96 * alpha });
        backL.poly(wallPoly).fill({ color: 0x1c84f8, alpha: 0.96 * alpha });
        // Vertical deep-blue rear shadow + sunlit vertical cobalt sheen down left wall (ref 1212-1812ms!).
        backL.poly([
          backX + dir * 2, fy + 2,
          backX + dir * 2, wallTopY + 4,
          backX + dir * w * 0.22, wallTopY + 2,
          backX + dir * w * 0.2, fy + 2
        ]).fill({ color: 0x115ecc, alpha: 0.86 * alpha });
        backL.poly([
          backX + dir * w * 0.22, fy + 2,
          backX + dir * w * 0.22, wallTopY + 4,
          backX + dir * w * 0.56, wallTopY + 6,
          backX + dir * w * 0.54, fy + 2
        ]).fill({ color: 0x36a2ff, alpha: 0.82 * alpha });
        // Tight ~20% dark-navy crescent barrel pocket tucked right under the upper curling lip!
        backL.poly([
          archPts[2][0], archPts[2][1] + h * 0.04,
          archPts[5][0], archPts[5][1] + h * 0.03,
          archPts[8][0] - dir * 6, archPts[8][1] + h * 0.08,
          archPts[9][0] - dir * 10, archPts[9][1] + h * 0.16,
          cx + dir * w * 0.16, topY + h * 0.34,
          cx - dir * w * 0.12, topY + h * 0.28
        ]).fill({ color: 0x08307a, alpha: 0.9 * alpha });
        // 3 animated curving cyan/white diagonal cascading water-sheet ribbons streaming down the flared front slope!
        const innerCurve = [];
        for (let i = 4; i <= 10; i++) innerCurve.push([archPts[i][0] - dir * 3, archPts[i][1] + 5]);
        for (let i = 0; i < frontPts.length; i++) innerCurve.push([frontPts[i][0] - dir * 4, frontPts[i][1]]);
        const shiftWave = Math.sin(phase * 24) * 3;
        const rib1 = [
          ...innerCurve.map(([x0, y0]) => [x0 + dir * 2, y0]),
          ...[...innerCurve].reverse().map(([x0, y0], idx) => [x0 - dir * (28 + Math.sin(phase * 20 + idx) * 4), Math.min(fy + 2, y0 + 12)])
        ].flatMap(([x0, y0]) => [x0, y0]);
        backL.poly(rib1).fill({ color: 0x5cd0ff, alpha: 0.94 * alpha });
        const rib2 = [
          ...innerCurve.map(([x0, y0]) => [x0 + dir * (1 + shiftWave * 0.4), y0 + 1]),
          ...[...innerCurve].reverse().map(([x0, y0], idx) => [x0 - dir * (12 + Math.cos(phase * 22 + idx) * 2.5), Math.min(fy + 2, y0 + 6)])
        ].flatMap(([x0, y0]) => [x0, y0]);
        backL.poly(rib2).fill({ color: 0xe8fcff, alpha: 0.96 * alpha });
        // Extra sweeping diagonal front streak inside the royal-blue face.
        for (let i = 2; i < innerCurve.length; i++) {
          const p0 = innerCurve[i - 1], p1 = innerCurve[i];
          backL.moveTo(p0[0] - dir * 20, p0[1] + 6).lineTo(p1[0] - dir * 20, p1[1] + 6)
            .stroke({ color: 0xbef4ff, width: 3.5, alpha: 0.85 * alpha });
        }
        // Sparkling pixel sea-spray flecks inside the wall + clear trailing cyan/white mist specks behind the vertical left edge!
        for (let i = 0; i < 16; i++) {
          const u = ((i * 37) % 100) / 100;
          const v = ((i * 61 + Math.floor(phase * 20) * 13) % 100) / 100;
          const sx = backX + dir * w * (0.05 + u * 0.65);
          const sy = topY + h * (0.22 + v * 0.72);
          backL.rect(Math.round(sx), Math.round(sy), i % 3 === 0 ? 4 : 3, 3).fill({ color: i % 2 === 0 ? 0xa6ecff : 0xffffff, alpha: 0.74 * alpha });
        }
        for (let m = 0; m < 10; m++) {
          const u = ((m * 0.13 + phase * 1.8) % 1);
          const mx = backX - dir * (6 + u * 48);
          const my = topY + h * (0.2 + ((m * 37) % 75) / 100) + Math.sin(phase * 14 + m) * 5;
          backL.rect(Math.round(mx), Math.round(my), m % 3 === 0 ? 4 : 3, 3).fill({ color: m % 2 === 0 ? 0xe6fbff : 0x76dcff, alpha: 0.85 * (1 - u) * alpha });
        }
        // Dramatic, irregular BOILING JAGGED PIXEL SEAFOAM CREST animating frame-to-frame (ZERO smooth uniform border!).
        const foamPath = [...archPts.slice(1), frontPts[0], frontPts[1], frontPts[2]];
        const fOuter = [], fInner = [];
        for (let i = 0; i < foamPath.length; i++) {
          const [px0, py0] = foamPath[i];
          const jagWave = Math.sin(phase * 26 + i * 2.9) * 5.5 + (i % 2 === 0 ? 6.5 : -2.5);
          const nx0 = i >= 6 ? dir * (5 + Math.max(0, jagWave * 0.8)) : -dir * (jagWave * 0.25);
          const ny0 = i >= 6 ? -2 - jagWave * 0.35 : -5 - Math.max(0, jagWave);
          fOuter.push([px0 + nx0, py0 + ny0]);
          fInner.unshift([px0 - dir * (3 + (i % 2) * 3), py0 + 3 + (i % 3) * 2.5]);
        }
        const foamPoly = [...fOuter, ...fInner].flatMap(([x0, y0]) => [x0, y0]);
        const foamOut = [...fOuter.map(([x0, y0]) => [x0, y0 - 1.5]), ...fInner.map(([x0, y0]) => [x0, y0 + 1.5])].flatMap(([x0, y0]) => [x0, y0]);
        backL.poly(foamOut).fill({ color: 0x062052, alpha: 0.92 * alpha });
        backL.poly(foamPoly).fill({ color: 0xf4feff, alpha: 0.98 * alpha });
        // Flying white pixel spray droplets flicking off the curling front crest!
        for (let d = 0; d < 5; d++) {
          const idx = Math.min(foamPath.length - 1, 5 + d);
          const [lx, ly] = foamPath[idx];
          const u = ((phase * 3.2 + d * 0.27) % 1);
          const dx0 = lx + dir * (6 + u * 20), dy0 = ly - 4 + d * 4 + u * 10;
          g.top.rect(Math.round(dx0), Math.round(dy0), 4, 3).fill({ color: 0xffffff, alpha: 0.92 * (1 - u * 0.6) * alpha });
        }
        // Rich frothy white surf-spray wake carving right under the perched rider's feet!
        if (riderY !== null && crashK < 0.65) {
          const sy = Math.min(fy, riderY + 18);
          g.top.poly([
            cx - dir * 32, sy + 6,
            cx - dir * 16, sy - 4 + Math.sin(phase * 22) * 2,
            cx + dir * 4, sy - 6 - Math.cos(phase * 22) * 2,
            cx + dir * 24, sy + 2,
            cx + dir * 16, sy + 8,
            cx - dir * 24, sy + 9
          ]).fill({ color: 0xf2fdff, alpha: 0.94 * alpha });
          g.top.moveTo(cx - dir * 20, sy + 4).lineTo(cx - dir * 48, sy + 12).stroke({ color: 0xd8f6ff, width: 3.5, alpha: 0.85 * alpha });
        }
        // Irregular jagged boiling sea-foam waterline polygon along the bottom (ZERO evenly spaced round dots!).
        const wlTop = [];
        for (let i = 0; i <= 10; i++) {
          const u = i / 10;
          const bx = backX - dir * 6 + (frontBotX + dir * 8 - (backX - dir * 6)) * u;
          const bh = 4 + ((i * 19 + Math.floor(phase * 20)) % 3) * 3.5 + Math.sin(phase * 20 + i * 2.5) * 3;
          wlTop.push(bx, fy + 4 - Math.max(2, bh));
        }
        g.top.poly([backX - dir * 8, fy + 5, ...wlTop, frontBotX + dir * 10, fy + 5]).fill({ color: 0x082a68, alpha: 0.72 * alpha });
        g.top.poly([backX - dir * 6, fy + 4, ...wlTop.map((v, idx) => idx % 2 === 1 ? v + 1.8 : v), frontBotX + dir * 8, fy + 4]).fill({ color: 0xecfcff, alpha: 0.94 * alpha });
      },
      // Frothy curved ocean wash & liquid splash arcs sweeping cleanly forward AFTER the tsunami passes through target!
      drawSurfWash(g, cx, fy, w, h, dir, alpha = 1, phase = 0, angle = 0) {
        if (!g || alpha <= 0.02 || h < 4) return;
        if (g.part?.('surf-breaker','wash',phase*2%1,cx,fy,
          {layer:'under',scaleX:w/104,scaleY:Math.max(.30,h/28),flip:dir,rotation:Math.sin(angle)*dir*.22,alpha})) return;
        const baseL = g.under ?? g.top;
        baseL.ellipse(cx + dir * w * 0.14, fy + 4, w * 0.66, Math.max(10, h * 0.24)).fill({ color: 0x0a3478, alpha: 0.56 * alpha });
        baseL.ellipse(cx + dir * w * 0.16, fy + 3, w * 0.56, Math.max(8, h * 0.18)).fill({ color: 0x2692ff, alpha: 0.74 * alpha });
        baseL.ellipse(cx + dir * w * 0.22, fy + 2, w * 0.36, Math.max(5, h * 0.11)).fill({ color: 0xbef4ff, alpha: 0.72 * alpha });
        for (let i = 0; i < 3; i++) {
          const span = dir * (w * (0.45 + i * 0.2));
          const peak = h * (0.64 + (i % 2) * 0.32);
          const ox = cx - dir * w * 0.18 + dir * i * 16;
          const upper = [], lower = [];
          for (let s = 0; s <= 6; s++) {
            const u = s / 6;
            const ax = ox + span * u;
            const ay = fy - 4 - Math.sin(u * Math.PI) * peak + u * u * 10;
            const hw = (10.5 - u * 6.5) * Math.min(1, h / 44);
            upper.push([ax, ay - hw]);
            lower.unshift([ax, ay + hw]);
          }
          g.top.poly([...upper.map(([ax, ay]) => [ax, ay - 2]), ...lower.map(([ax, ay]) => [ax, ay + 2])].flatMap(([ax, ay]) => [ax, ay]))
            .fill({ color: 0x072458, alpha: 0.84 * alpha });
          g.top.poly([...upper, ...lower].flatMap(([ax, ay]) => [ax, ay]))
            .fill({ color: 0x2692ff, alpha: 0.9 * alpha });
          g.top.poly([...upper.map(([ax, ay]) => [ax, ay + 1.2]), ...upper.slice().reverse().map(([ax, ay]) => [ax, ay + 5])].flatMap(([ax, ay]) => [ax, ay]))
            .fill({ color: 0xeefdff, alpha: 0.94 * alpha });
        }
      },
      cast({ follow, angle = 0, windup = 0.08 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        this._crashed = false;
        this._crashAt = null;
        live(Math.max(0.08, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 3;
          this.drawSurfWall(g, at.x, fy, 70 + 104 * t, 112 + 34 * t, dir, 0.96, h.age, 0, at.y, angle);
        });
      },
      release({ follow, angle = 0 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        let lastX = 0, lastY = 0, lastFy = 0;
        // Full-height tsunami surges RELENTLESSLY through contact for 0.16s before breaking cleanly into receding forward wash!
        live(0.92, (h, t, dt, g) => {
          const at = follow?.();
          if (this._crashed && this._crashAt === null) this._crashAt = h.age;
          if (at) { lastX = at.x; lastY = at.y; lastFy = (at.footY ?? (at.y + 22)) + 3; }
          const post = this._crashAt === null ? -1 : (h.age - this._crashAt);
          if (post < 0.16) {
            if (!at && post < 0) { h.age = h.life; return; }
            this.drawSurfWall(g, lastX - dir * 6, lastFy, 176, 146, dir, 0.98, h.age, 0, lastY, angle);
          } else {
            const brk = post - 0.16;
            if (brk < 0.24) {
              const ck = brk / 0.24;
              this.drawSurfWall(g, lastX + dir * (28 * ck), lastFy, 176 * (1 - ck * 0.58), 146 * (1 + ck * 0.24), dir, 0.96 * (1 - ck * 0.9), h.age, ck, lastY, angle);
            }
            if (brk < 0.36) {
              const wk = brk / 0.36;
              const env = wk < 0.25 ? wk / 0.25 : 1 - (wk - 0.25) / 0.75;
              this.drawSurfWash(g, lastX + dir * (24 + 54 * wk), lastFy, 136 + 44 * wk, 56 * env, dir, Math.min(1, env * 1.35), h.age, angle);
            } else {
              h.age = h.life;
            }
          }
          h.acc = (h.acc ?? 0) + dt;
          while (h.acc >= 0.025 && post < 0.16) {
            h.acc -= 0.025;
            spawnP({ shape: 'px', x: lastX - dir * 44, y: lastFy - 24 - rand() * 124, vx: -dir * (90 + rand() * 95), vy: -20 - rand() * 40,
              vz: 60, gravity: 260, size: 5, size1: 2, stops: [[0, [255, 255, 255], 0.96], [1, [72, 184, 255], 0]], add: false, life: 0.36 });
          }
        });
      },
      hit({ x, y, groundY, angle = 0, follow = null }) {
        this._crashed = true;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tx = follow?.()?.x ?? x;
        // Crisp impact burst + clean expanding ocean ripple (no cluttered overlapping arcs during hit-stop while full tsunami sweeps through!).
        live(0.44, (h, t, dt, g) => {
          const fade = 1 - t;
          if (h.age < 0.18) px.burst(g.top, tx, y - 6, 68 * (0.85 + 0.3 * (h.age / 0.18)), 10, 0x2692ff, 0xffffff, 0.98 * (1 - h.age / 0.18), h.seed);
          px.ring(g.under ?? g.top, tx, groundY + 4, 28 + 84 * t, 0x1672e8, 0xe8faff, 0.9 * fade, 4.5 - 2 * t);
        });
        live(0.58, (h, t, dt, g) => {
          const fade = t < 0.52 ? 1 : 1 - (t - 0.52) / 0.48;
          const baseL = g.under ?? g.top;
          baseL.ellipse(tx, groundY + 5, 62, 17).fill({ color: 0x0b3a84, alpha: 0.68 * fade });
          baseL.ellipse(tx, groundY + 4, 52, 12).fill({ color: 0x2692ff, alpha: 0.74 * fade });
          baseL.ellipse(tx - dir * 4, groundY + 2, 28, 6).fill({ color: 0xb6f2ff, alpha: 0.72 * fade });
        });
        waterDrops(x + dir * 24, y - 8, 38, 255, 0.46);
      }
    },

    // ------------------------------------------------------------------ Wave Crash (pb-315)
    waveCrash: {
      // Smooth 18-point rounded Hokusai concave curling-hook wave (ref 4007-4656ms):
      // horizontal rear tail -> smooth exponential concave rise -> rounded curling hook overarching forward ->
      // on crashK (0..1), squashes down to ~45% height and washes forward OVER the target before bursting!
      drawHokusaiCrest(g, cx, fy, sc, dir, alpha = 1, phase = 0, crashK = 0) {
        if (!g || alpha <= 0.02 || sc < 0.1) return;
        const backL = g.under ?? g.top;
        const h = 124 * sc * (1 - 0.56 * crashK);
        const w = 136 * sc * (1 + 0.42 * crashK);
        const wall = {layer: "under", scaleX: w / 103, scaleY: h / 89, flip: dir, alpha};
        if (g.part?.("surf-breaker", "wave-face", (phase * 2) % 1, cx, fy, wall)) {
          g.part("surf-breaker", "breaking-lip", (phase * 2) % 1, cx, fy, {...wall, layer: "top"});
          return;
        }
        const tailX = cx - dir * w * 0.78;
        // 10 smooth concave rise points + 8 smooth semicircular curling hook points (zero angular flat top!).
        const spine = [];
        for (let i = 0; i <= 8; i++) {
          const u = i / 8;
          const sx = tailX + dir * w * (0.88 * Math.pow(u, 0.85));
          const sy = fy + 2 - h * Math.pow(u, 1.85);
          spine.push([sx, sy]);
        }
        // Smooth circular arch curling over top and hooking downward in front of the caster!
        const archCx = tailX + dir * w * 0.98;
        const archCy = fy + 2 - h * (0.72 - 0.14 * crashK);
        const archRx = w * (0.3 + 0.08 * crashK);
        const archRy = h * (0.32 - 0.06 * crashK);
        for (let i = 1; i <= 7; i++) {
          const a = -Math.PI * 0.65 + (i / 7) * Math.PI * (0.98 - 0.15 * crashK);
          const ax = archCx + dir * Math.cos(a) * archRx;
          const ay = archCy + Math.sin(a) * archRy;
          spine.push([ax, Math.min(fy - 4, ay)]);
        }
        // Smooth concave inner pocket curving back under the hook and down to the caster's front foot!
        const inner = [];
        const tip = spine[spine.length - 1];
        inner.push([tip[0] - dir * w * 0.09, Math.min(fy - 4, tip[1] - h * 0.04)]);
        for (let i = 0; i <= 6; i++) {
          const u = i / 6;
          const a = Math.PI * 0.1 - u * Math.PI * 0.85;
          const ix = archCx + dir * (-w * 0.04 + Math.cos(a) * archRx * 0.48);
          const iy = archCy + h * 0.06 + Math.sin(a) * archRy * 0.56;
          if (u < 0.55) inner.push([ix, Math.min(fy - 4, iy)]);
        }
        inner.push([tailX + dir * w * 0.84, fy - h * 0.36]);
        inner.push([tailX + dir * w * 0.82, fy - h * 0.14]);
        inner.push([tailX + dir * w * 0.94, fy + 2]);
        const wavePoly = [...spine, ...inner].flatMap(([x0, y0]) => [x0, y0]);
        const outPoly = [
          ...spine.map(([x0, y0]) => [x0 - dir * 2, y0 - 2.5]),
          ...inner.map(([x0, y0]) => [x0 + dir * 2, y0 + 2])
        ].flatMap(([x0, y0]) => [x0, y0]);
        const drawL = crashK > 0.1 ? g.top : backL;
        // Crisp dark-navy ink outline -> vibrant sky-blue wave body -> deep ocean-blue inner curve shadow!
        drawL.poly(outPoly).fill({ color: 0x072458, alpha: 0.98 * alpha });
        drawL.poly(wavePoly).fill({ color: 0x2692ff, alpha: 0.98 * alpha });
        const shadowPts = [
          spine[3], spine[5], spine[7], spine[10], spine[12],
          ...inner.slice(1)
        ].flatMap(([x0, y0]) => [x0, y0]);
        drawL.poly(shadowPts).fill({ color: 0x125bc4, alpha: 0.82 * alpha });
        // Delicate curved cyan flow sheen hugging the smooth concave spine (NO straight flat bars!).
        for (let i = 3; i < spine.length - 2; i++) {
          const p0 = spine[i - 1], p1 = spine[i];
          const y0 = p0[1] + (fy - p0[1]) * 0.18;
          const y1 = p1[1] + (fy - p1[1]) * 0.18;
          drawL.moveTo(p0[0] + dir * 4, y0).lineTo(p1[0] + dir * 4, y1)
            .stroke({ color: 0x9ceeff, width: 3.6 * sc, alpha: 0.88 * alpha });
        }
        // Continuous jagged pixel-art white sea-foam crest hugging the rounded upper arch & hook!
        const fTop = [], fBot = [];
        for (let i = 4; i < spine.length; i++) {
          const [px0, py0] = spine[i];
          const u = (i - 4) / Math.max(1, spine.length - 5);
          const jag = ((i % 2 === 0 ? 1 : -0.35) + Math.sin(phase * 16 + i * 2.1) * 0.3) * 4.5 * sc;
          const thick = (3.5 + Math.sin(u * Math.PI) * 5.5) * sc;
          fTop.push([px0 - dir * 2 * sc, py0 - thick - jag]);
          fBot.unshift([px0 + dir * 3 * sc, py0 + thick * 0.55]);
        }
        const foamPoly = [...fTop, ...fBot].flatMap(([x0, y0]) => [x0, y0]);
        const foamOut = [...fTop.map(([x0, y0]) => [x0, y0 - 1.8]), ...fBot.map(([x0, y0]) => [x0, y0 + 1.5])].flatMap(([x0, y0]) => [x0, y0]);
        drawL.poly(foamOut).fill({ color: 0x072458, alpha: 0.9 * alpha });
        drawL.poly(foamPoly).fill({ color: 0xf2fdff, alpha: 0.98 * alpha });
        // Wispy white spray flicks trailing backward from the rounded crest peak!
        const pk = spine[9];
        for (let w0 = 0; w0 < 3; w0++) {
          const wy = pk[1] - 3 + w0 * 5 * sc;
          const wl = (14 + w0 * 6) * sc;
          drawL.moveTo(pk[0] - dir * 3, wy).lineTo(pk[0] - dir * (3 + wl), wy - (1 - w0) * 2.5 * sc)
            .stroke({ color: 0xffffff, width: 2.2 * sc, alpha: 0.88 * alpha });
        }
        // Subtle low foaming base spray around caster feet during windup/charge.
        if (crashK < 0.1) {
          g.top.poly([cx - dir * 24 * sc, fy + 3, cx - dir * 10 * sc, fy - 7 * sc, cx + dir * 8 * sc, fy - 9 * sc, cx + dir * 22 * sc, fy + 3])
            .fill({ color: 0xe6faff, alpha: 0.78 * alpha });
        }
      },
      cast({ follow, angle = 0, windup = 0.4 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        this._crashed = false;
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 3;
          this.drawHokusaiCrest(g, at.x, fy, 0.24 + 0.84 * t, dir, 0.98, h.age, 0);
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const sx = at0.x, sfy = (at0.footY ?? (at0.y + 22)) + 3;
        const patches = [];
        live(1.35, (h, t, dt, g) => {
          const at = follow?.();
          if (at && !this._crashed) {
            const fy = (at.footY ?? (at.y + 22)) + 3;
            this._lastCrest = { x: at.x, fy };
            this.drawHokusaiCrest(g, at.x, fy, 1.08, dir, 0.98, h.age, 0);
            if (patches.length === 0 || Math.abs(at.x - patches[patches.length - 1].x) > 16) {
              patches.push({ x: at.x - dir * 8, y: sfy + 2 + ((patches.length % 3) - 1) * 1.4, w: 12 + (patches.length % 3) * 5, h: 3.2 + (patches.length % 2) * 1.4 });
            }
            h.acc = (h.acc ?? 0) + dt;
            while (h.acc >= 0.036) {
              h.acc -= 0.036;
              spawnP({ shape: 'px', x: at.x - dir * 16, y: fy - 48 - rand() * 54, vx: -dir * (65 + rand() * 75), vy: -18 - rand() * 35,
                vz: 70, gravity: 300, size: 4.5, size1: 2, stops: [[0, [255, 255, 255], 0.96], [1, [54, 168, 255], 0]], add: false, life: 0.36 });
            }
          }
          // Textured, organic dark wet-mud skid patches (NOT a ruler-straight grey bar!).
          const sf = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
          const baseL = g.under ?? g.top;
          for (const pt of patches) {
            baseL.ellipse(pt.x, pt.y, pt.w, pt.h).fill({ color: 0x3a3e44, alpha: 0.66 * sf });
            baseL.ellipse(pt.x, pt.y - 0.5, pt.w * 0.6, pt.h * 0.5).fill({ color: 0x62707e, alpha: 0.48 * sf });
          }
        });
      },
      hit({ x, y, groundY, angle = 0, follow = null }) {
        this._crashed = true;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const startX = this._lastCrest?.x ?? (x - dir * 24);
        const tx = follow?.()?.x ?? x;
        // Phase A (0..0.16s): SOLID opaque wave crest collapses to ~half height & washes FORWARD OVER the target (ref 4557-4656ms) -- zero grey ghost!
        // Phase B (0.14..0.68s): Dense thick frothy blue-white water plumes arching & breaking over a clean earthy muddy puddle (ref 4757-5107ms)!
        live(0.68, (h, t, dt, g) => {
          if (h.age < 0.16) {
            const ck = h.age / 0.16;
            const wx = startX + (tx + dir * 26 - startX) * ck;
            this.drawHokusaiCrest(g, wx, groundY + 4, 1.08, dir, 0.98, h.age + 1.2, 0.25 + 0.75 * ck);
          }
          if (h.age >= 0.12) {
            const k = Math.min(1, (h.age - 0.12) / 0.54);
            const env = Math.sin(Math.min(1, k * 1.22) * Math.PI);
            const fade = k < 0.68 ? 1 : 1 - (k - 0.68) / 0.32;
            // Dense churning frothy splash heart (opaque cel-shaded water mass, NO neon glow or dashed rings!).
            if (env > 0.08) {
              const coreH = 44 * env;
              g.top.poly([tx - 44, groundY + 3, tx - 30, groundY - coreH * 0.75, tx - 14, groundY - coreH, tx + 2, groundY - coreH * 0.88, tx + 20, groundY - coreH * 0.96, tx + 34, groundY - coreH * 0.65, tx + 44, groundY + 3])
                .fill({ color: 0x072458, alpha: 0.94 * fade });
              g.top.poly([tx - 39, groundY + 2, tx - 26, groundY - coreH * 0.66, tx - 12, groundY - coreH + 4, tx + 2, groundY - coreH * 0.78, tx + 18, groundY - coreH * 0.84, tx + 30, groundY - coreH * 0.56, tx + 39, groundY + 2])
                .fill({ color: 0x2692ff, alpha: 0.96 * fade });
              g.top.poly([tx - 26, groundY + 1, tx - 14, groundY - coreH * 0.48, tx, groundY - coreH * 0.7, tx + 16, groundY - coreH * 0.52, tx + 26, groundY + 1])
                .fill({ color: 0xe6faff, alpha: 0.94 * fade });
            }
            // 7 thick, varied, frothy cel-shaded arching water plumes breaking outward & downward!
            const spans = [-94, -66, -34, 4, 38, 72, 102];
            const heights = [68, 92, 104, 96, 102, 88, 64];
            for (let i = 0; i < spans.length; i++) {
              const spanX = spans[i] * (0.52 + 0.58 * k);
              const peakH = heights[i] * env;
              if (peakH < 8) continue;
              const segs = 6;
              const upper = [], lower = [];
              for (let s = 0; s <= segs; s++) {
                const u = s / segs;
                const ax = tx + spanX * u;
                const ay = groundY - 8 - Math.sin(u * Math.PI) * peakH + u * u * 14;
                const hw = (14.5 - u * 8.5) * (0.68 + 0.32 * env);
                upper.push([ax, ay - hw]);
                lower.unshift([ax, ay + hw]);
              }
              const polyPts = [...upper, ...lower].flatMap(([ax, ay]) => [ax, ay]);
              const outPts = [...upper.map(([ax, ay]) => [ax, ay - 2.4]), ...lower.map(([ax, ay]) => [ax, ay + 2.4])].flatMap(([ax, ay]) => [ax, ay]);
              g.top.poly(outPts).fill({ color: 0x072458, alpha: 0.95 * fade });
              g.top.poly(polyPts).fill({ color: 0x2692ff, alpha: 0.98 * fade });
              const hiPts = [...upper.map(([ax, ay]) => [ax, ay + 1.5]), ...upper.slice().reverse().map(([ax, ay]) => [ax, ay + 6.5])].flatMap(([ax, ay]) => [ax, ay]);
              g.top.poly(hiPts).fill({ color: 0xdcf8ff, alpha: 0.94 * fade });
            }
          }
        });
        // Clean earthy dark-brown muddy splatter puddle remaining visibly on g.under (ref 4857-5107ms)!
        live(1.3, (h, t, dt, g) => {
          const fade = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
          const baseL = g.under ?? g.top;
          baseL.ellipse(tx, groundY + 5, 56, 18).fill({ color: 0x362414, alpha: 0.86 * fade });
          baseL.ellipse(tx - 8, groundY + 4, 42, 13).fill({ color: 0x5c4024, alpha: 0.88 * fade });
          baseL.ellipse(tx + 16, groundY + 6, 26, 9).fill({ color: 0x4c341c, alpha: 0.84 * fade });
        });
        waterDrops(x + dir * 22, y - 6, 36, 235, 0.5);
      }
    },

    // ------------------------------------------------------------------ Rain Dance (pb-221)
    rainDance: {
      cast({ follow, windup = 0.16 }) {
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 3;
          px.ring(g.under ?? g.top, at.x, fy, 16 + 22 * t, 0x1e84f0, 0xd8f6ff, 0.86, 3.5);
          waterOrb(g, at.x, at.y - 10 - 16 * t, 8 + 7 * t, 0.96);
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const sx = at0.x, sy = at0.y, sfy = (at0.footY ?? (at0.y + 22)) + 3;
        // Pre-seeded diagonal raindrop streaks across the whole arena!
        const drops = Array.from({ length: 44 }, (_, i) => ({
          ox: -128 + ((i * 53) % 286),
          phase: (i * 0.19) % 1,
          len: 20 + (i % 3) * 8,
          spd: 260 + (i % 4) * 40
        }));
        live(1.38, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          // Phase 1 (0..0.88s): Braided undulating cel-shaded vertical blue water ribbon pillar shooting straight up into the storm clouds (ref 860-1825ms)!
          if (h.age < 0.92) {
            const climb = Math.min(1, h.age / 0.22);
            const pFade = h.age < 0.68 ? 1 : 1 - (h.age - 0.68) / 0.24;
            const topH = 192 * climb;
            const segs = 14;
            const leftPts = [], rightPts = [], hiPts = [];
            for (let i = 0; i <= segs; i++) {
              const u = i / segs;
              const py = sfy - 8 - topH * u;
              const sway = Math.sin(u * Math.PI * 3.4 - h.age * 16) * (7 + 4 * u);
              const hw = (7 + 4.5 * Math.sin(u * Math.PI * 5 - h.age * 20) + 2.5 * u);
              leftPts.push([at.x + sway - hw, py]);
              rightPts.unshift([at.x + sway + hw, py]);
              hiPts.push([at.x + sway - hw * 0.22, py]);
            }
            const outPts = [...leftPts.map(([x0, y0]) => [x0 - 2.2, y0]), ...rightPts.map(([x0, y0]) => [x0 + 2.2, y0])].flatMap(([x0, y0]) => [x0, y0]);
            const bodyPts = [...leftPts, ...rightPts].flatMap(([x0, y0]) => [x0, y0]);
            g.top.poly(outPts).fill({ color: 0x0a3478, alpha: 0.94 * pFade });
            g.top.poly(bodyPts).fill({ color: 0x2a94ff, alpha: 0.96 * pFade });
            for (let i = 1; i < hiPts.length; i++) {
              g.top.moveTo(hiPts[i - 1][0], hiPts[i - 1][1]).lineTo(hiPts[i][0], hiPts[i][1])
                .stroke({ color: 0xd8f8ff, width: 4.5, alpha: 0.92 * pFade });
            }
            if (climb < 0.98) {
              waterOrb(g, at.x, sfy - 8 - topH, 13, 0.98);
            }
            px.ring(baseL, at.x, sfy + 2, 22 + 12 * Math.sin(h.age * 14), 0x1e84f0, 0xe8fbff, 0.82 * pFade, 3.5);
          }
          // Phase 2 (0.26..1.38s): Dark layered storm cloud bank rolling in overhead INSIDE the visible frame (ref 1357-2412ms)!
          if (h.age >= 0.26) {
            const ck = Math.min(1, (h.age - 0.26) / 0.28);
            const cf = h.age < 1.12 ? ck : ck * (1 - (h.age - 1.12) / 0.26);
            const cy = sy - 146;
            if (!g.part?.("estuary", "storm-cloud", h.age % 1, sx + 10, cy, {scaleX: 2.1 + 1.8 * ck, scaleY: 2.2, alpha: cf})) {
              const clouds = [
                [-96, 8, 52, 26], [-44, -4, 64, 32], [18, -8, 70, 34], [78, 2, 58, 28], [126, 10, 46, 22]
              ];
              for (const [ox, oy, rx, ry] of clouds) {
                const sc = 0.55 + 0.45 * ck;
                g.top.ellipse(sx + ox * sc, cy + oy + 8, rx * sc + 6, ry * sc + 4).fill({ color: 0x1c222e, alpha: 0.72 * cf });
              }
              for (const [ox, oy, rx, ry] of clouds) {
                const sc = 0.55 + 0.45 * ck;
                g.top.ellipse(sx + ox * sc, cy + oy, rx * sc, ry * sc).fill({ color: 0x2c3444, alpha: 0.94 * cf });
                g.top.ellipse(sx + ox * sc - 4, cy + oy - 5, rx * sc * 0.72, ry * sc * 0.62).fill({ color: 0x465268, alpha: 0.88 * cf });
              }
            }
            // Diagonal blue-grey rain streaks pouring down from the dark storm clouds + ground raindrop splash rings!
            if (h.age >= 0.42) {
              const rf = Math.min(1, (h.age - 0.42) / 0.2) * (h.age < 1.15 ? 1 : 1 - (h.age - 1.15) / 0.23);
              for (const d of drops) {
                const u = (d.phase + h.age * d.spd / 210) % 1;
                const rx = sx + d.ox - u * 44;
                const ry = cy + 14 + u * (sfy - cy - 14 - d.len);
                if (!g.part?.("estuary", "rain", 0, rx - 3, ry + d.len, {scaleX: 1.5, scaleY: d.len / 12, alpha: rf})) {
                  g.top.moveTo(rx, ry).lineTo(rx - 5, ry + d.len).stroke({ color: 0x76b8ec, width: 2.2, alpha: 0.78 * rf });
                  g.top.moveTo(rx - 1, ry + 2).lineTo(rx - 5, ry + d.len * 0.7).stroke({ color: 0xdcf4ff, width: 1.2, alpha: 0.82 * rf });
                }
                if (u > 0.88) {
                  const sk = (u - 0.88) / 0.12;
                  baseL.ellipse(rx - 5, sfy, 5 + 9 * sk, 2 + 3 * sk).stroke({ color: 0x9ce2ff, width: 1.6, alpha: 0.72 * (1 - sk) * rf });
                }
              }
            }
          }
        });
      },
      hit() {}
    },

    // ------------------------------------------------------------------ Water Gun (pb-309)
    waterGun: {
      cast({ follow, angle = 0, windup = 0.2 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.14, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          waterOrb(g, at.x + dir * 22, at.y - 4, 8 + 7 * t, 0.96);
        });
      },
      release({ follow, foe = null, angle = 0 }) {
        if (this._active) return;
        this._active = true;
        const at0 = follow?.(); if (!at0) { this._active = false; return; }
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const initFoe = foe?.();
        let targetX = initFoe ? initFoe.x : (at0.x + dir * 300);
        let targetY = initFoe ? initFoe.y : at0.y;
        let targetFy = initFoe ? ((initFoe.footY ?? (initFoe.y + 22)) + 3) : ((at0.footY ?? (at0.y + 22)) + 3);
        const startFy = (at0.footY ?? (at0.y + 22)) + 3;
        // Segmented bulging cylindrical water tube (ref 2872-3567ms): distinct pulsing water collars + pointed tip on launch +
        // spiky muzzle flare + ground cast shadow + clean tail detachment zipping into a big faceted blue puddle on g.under!
        live(0.84, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const curFoe = foe?.();
          if (curFoe && h.age < 0.62) { targetX = curFoe.x; targetY = curFoe.y; targetFy = (curFoe.footY ?? (curFoe.y + 22)) + 3; }
          const mx = at.x + dir * 22, my = at.y - 4;
          const extend = Math.min(1, h.age / (initFoe?.flight ?? 0.11));
          const detach = h.age < 0.6 ? 0 : Math.min(1, (h.age - 0.6) / 0.2);
          const sx = mx + (targetX - mx) * detach, sy = my + (targetY - my) * detach;
          const ex = mx + (targetX - mx) * extend, ey = my + (targetY - my) * extend;
          const len = Math.hypot(ex - sx, ey - sy);
          const baseL = g.under ?? g.top;
          if (len > 14) {
            // Project the moving head and detached tail down onto the arena floor.
            const floorY = q => startFy + (targetFy - startFy) * q + 3;
            baseL.moveTo(sx, floorY(detach)).lineTo(ex, floorY(extend)).stroke({ color: 0x162c35, width: 11, alpha: .3 * (1 - detach) });
            drawWaterJet(g.top, sx, sy, ex, ey, h.age, 9 * (1 - detach * .18),
              14 * (1 - detach * .18), true, extend < .96, g.part);
            // Big spiky cyan-white starburst muzzle flare at mouth while connected!
            if (detach < 0.05) {
              px.burst(g.top, sx, sy, 21 + 4 * Math.sin(h.age * 40), 7, 0x36a4ff, 0xffffff, 0.98, h.seed);
            }
            // Frothy multi-plume water splash crown engulfing the target throughout pressurized contact!
            if (extend >= 0.95 && detach < 0.9) {
              const sp = 0.88 + 0.16 * Math.sin(h.age * 38);
              waterCrown({ top: g.under ?? g.top }, ex + dir * 4, targetFy, 60 * sp, 39 * sp, 5, 0.92);
              if (!g.part?.("estuary", "impact-spray", (h.age * 5) % 1, ex, ey,
                {rotation: Math.atan2(ey - sy, ex - sx) + Math.PI / 2, scale: 1.12, alpha: 1 - detach}))
                px.burst(g.top, ex, ey, 23 * sp, 7, 0x36a4ff, 0xffffff, 0.96, h.seed + h.age * 6);
            }
          }
          if (h.age >= 0.8) this._active = false;
        });
      },
      projectile() {},
      hit({ x, y, groundY, hitIndex, final = false }) {
        // Keep the pool at first contact even as the jet follows a recoiling target.
        if (!hitIndex) live(1.26, (h, t, dt, g) => {
          const grow = Math.min(1, h.age / 0.2);
          const fade = Math.min(1, (1 - t) / 0.24);
          waterPuddle(g, x, groundY + 4, 39 + 21 * grow, 14 + 7 * grow, 0.94 * grow * fade, 3.7);
        });
        live(0.36, (h, t, dt, g) => {
          const fade = 1 - t;
          if (!g.part?.("estuary", "break-foam", t, x, y - 4, {scale: 1.3 + t, alpha: fade}))
            px.burst(g.top, x, y - 4, (final ? 58 : 46) * (0.85 + 0.3 * t), 10, 0x2692ff, 0xffffff, 0.96 * fade, h.seed);
        });
        waterDrops(x, y - 4, final ? 28 : 16, 215, 0.48);
      }
    },

    // ------------------------------------------------------------------ Water Pledge (pb-310)
    waterPledge: {
      // Jagged crystalline-blue water splash crown (ref 2072-2820ms).
      drawSpikeCrown(g, x, fy, w, h, alpha = 1, phase = 0) {
        if (!g || alpha <= 0.02 || h < 6) return;
        if (g.part?.("tidal", "crown", phase, x, fy, {scaleX: w / 88, scaleY: h / 40, alpha})) return;
        const spikes = [-0.88, -0.58, -0.26, 0.05, 0.36, 0.66, 0.92];
        const heights = [0.62, 0.88, 1.0, 0.82, 0.96, 0.78, 0.58];
        for (let i = 0; i < spikes.length; i++) {
          const f = spikes[i], bx = x + f * w * 0.5, sh = h * heights[i];
          const tx = bx + f * w * 0.16, ty = fy - sh;
          g.top.poly([bx - 12, fy + 2, tx, ty - 3, bx + 12, fy + 2]).fill({ color: 0x0a3478, alpha: 0.94 * alpha });
          g.top.poly([bx - 9, fy + 1, tx, ty + 2, bx + 9, fy + 1]).fill({ color: 0x2894ff, alpha: 0.96 * alpha });
          g.top.poly([bx - 4, fy, tx, ty + 5, bx + 3, fy]).fill({ color: 0xd4f8ff, alpha: 0.94 * alpha });
        }
      },
      cast({ follow, windup = 0.42 }) {
        const at0 = follow?.(); if (!at0) return;
        const sx = at0.x, sfy = (at0.footY ?? (at0.y + 22)) + 3;
        live(Math.max(0.45, windup + 0.24), (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          if (h.age < 0.16) {
            const k = h.age / 0.16;
            waterPuddle(g, sx, sfy + 1, 32 + 12 * k, 11 + 4 * k, 0.9, 2.2);
          } else if (h.age < 0.48) {
            const k = (h.age - 0.16) / 0.32;
            const env = Math.sin(Math.min(1, k * 1.15) * Math.PI);
            this.drawSpikeCrown(g, sx, sfy, 88 + 24 * k, 74 * env, Math.min(1, env * 1.4), k);
            baseL.ellipse(sx, sfy + 2, 46, 15).fill({ color: 0x1674ea, alpha: 0.72 * env });
          } else {
            const k = (h.age - 0.48) / Math.max(0.01, h.life - 0.48);
            const rf = 1 - k;
            px.ring(baseL, sx, sfy + 2, 34 + 18 * k, 0x1e84f0, 0xeefcff, 0.92 * rf, 5.5 - 2 * k);
          }
        });
      },
      projectile({ follow, angle = 0, life = 1.2 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const track = [];
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const fy = (at.footY ?? (at.y + 18)) + 3;
          if (track.length === 0 || Math.abs(at.x - track[track.length - 1].x) > 18) {
            track.push({ x: at.x - dir * 12, y: fy + 2 });
          }
          // Dashed dark wet track left behind the racing floor water-spike wave (ref 2919-3157ms)!
          const baseL = g.under ?? g.top;
          for (const tk of track) {
            baseL.ellipse(tk.x, tk.y, 8, 3.2).fill({ color: 0x303844, alpha: 0.58 });
          }
          // Ground-hugging jagged blue water-spike wave mound racing rapidly along the floor (ref 2724-3157ms)!
          baseL.ellipse(at.x, fy + 3, 30, 10).fill({ color: 0x0a3478, alpha: 0.8 });
          baseL.ellipse(at.x, fy + 2, 24, 7).fill({ color: 0x2a94ff, alpha: 0.88 });
          for (let i = -2; i <= 2; i++) {
            const bx = at.x + i * 11, sh = (32 + (2 - Math.abs(i)) * 12) * (0.9 + 0.1 * Math.sin(h.age * 36 + i));
            const tx = bx - dir * 8, ty = fy - sh;
            g.top.poly([bx - 8, fy + 2, tx, ty - 2, bx + 8, fy + 2]).fill({ color: 0x082a68, alpha: 0.95 });
            g.top.poly([bx - 5.5, fy + 1, tx, ty + 2, bx + 5.5, fy + 1]).fill({ color: 0x329eff, alpha: 0.96 });
            g.top.poly([bx - 2, fy, tx, ty + 5, bx + 2, fy]).fill({ color: 0xdcf8ff, alpha: 0.94 });
          }
        });
      },
      hit({ x, y, groundY }) {
        const fy = groundY + 4;
        // Post-white-HS (ref 3502-4565ms): TOWERING MULTI-PILLAR BLUE-WHITE WATER GEYSER ERUPTION (~225px tall) -> frothy foam ring -> wet mark!
        live(0.88, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          if (h.age < 0.62) {
            const k = h.age / 0.62;
            const grow = Math.min(1, k / 0.14);
            const shrink = k < 0.72 ? 1 : 1 - (k - 0.72) / 0.28;
            const mainH = 220 * grow * shrink;
            const mainW = (26 + 5 * Math.sin(h.age * 36)) * (0.65 + 0.35 * shrink);
            if (g.part?.("tidal", "fountain", (h.age * 4) % 1, x, fy,
              {layer: "under", scaleX: mainW / 13, scaleY: mainH / 98, alpha: shrink})) {
              for (const side of [-1, 1]) {
                g.part("tidal", "crown", k, x + side * 32, fy + 2,
                  {scaleX: 0.66, scaleY: 2.6 * grow * shrink, flip: side, alpha: shrink});
              }
              g.part("tidal", "foam-ring", k, x, fy + 2, {layer: "under", scale: (46 + 22 * k) / 30, alpha: shrink});
              return;
            }
            // Colossal central tapered pressurized geyser column!
            g.top.poly([x - mainW - 3, fy + 2, x - mainW * 0.76 - 3, fy - mainH, x + mainW * 0.76 + 3, fy - mainH, x + mainW + 3, fy + 2])
              .fill({ color: 0x082a68, alpha: 0.94 * shrink });
            g.top.poly([x - mainW, fy + 1, x - mainW * 0.74, fy - mainH + 3, x + mainW * 0.74, fy - mainH + 3, x + mainW, fy + 1])
              .fill({ color: 0x2692ff, alpha: 0.96 * shrink });
            g.top.poly([x - mainW * 0.56, fy, x - mainW * 0.42, fy - mainH + 5, x + mainW * 0.42, fy - mainH + 5, x + mainW * 0.56, fy])
              .fill({ color: 0x9ceeff, alpha: 0.94 * shrink });
            g.top.poly([x - mainW * 0.24, fy, x - mainW * 0.18, fy - mainH + 6, x + mainW * 0.18, fy - mainH + 6, x + mainW * 0.24, fy])
              .fill({ color: 0xffffff, alpha: 0.98 * shrink });
            // 4 flanking surging jagged side water pillars framing the colossal central column!
            const flanks = [[-44, 118], [-26, 152], [26, 148], [44, 114]];
            for (let i = 0; i < flanks.length; i++) {
              const [ox, fh0] = flanks[i];
              const fh = fh0 * grow * shrink * (0.9 + 0.1 * Math.sin(h.age * 30 + i * 2));
              g.top.poly([x + ox - 14, fy + 2, x + ox - 6, fy - fh, x + ox + 6, fy - fh, x + ox + 14, fy + 2]).fill({ color: 0x0a3478, alpha: 0.92 * shrink });
              g.top.poly([x + ox - 11, fy + 1, x + ox - 4, fy - fh + 4, x + ox + 4, fy - fh + 4, x + ox + 11, fy + 1]).fill({ color: 0x36a4ff, alpha: 0.95 * shrink });
              g.top.poly([x + ox - 4, fy, x + ox - 1.5, fy - fh + 6, x + ox + 1.5, fy - fh + 6, x + ox + 4, fy]).fill({ color: 0xe6fbff, alpha: 0.94 * shrink });
            }
            px.ring(baseL, x, fy + 2, 46 + 22 * k, 0x1674ea, 0xeefcff, 0.92 * shrink, 5);
          } else {
            // Signature circular frothy blue-white foam ring collapsing at base -> wet dark puddle (ref 4453-4565ms)!
            const ck = (h.age - 0.62) / 0.21;
            const cf = 1 - Math.min(1, ck);
            px.ring(baseL, x, fy + 2, 42 + 16 * ck, 0x1674ea, 0xf0fdff, 0.95 * cf, 7 - 3 * ck);
            baseL.ellipse(x, fy + 3, 38, 13).fill({ color: 0x263240, alpha: 0.56 * (0.4 + 0.6 * ck) });
          }
        });
        waterDrops(x, y - 40, 32, 235, 0.58);
      }
    },

    // ------------------------------------------------------------------ Water Pulse (pb-311)
    waterPulse: {
      cast({ follow, foe = null, angle = 0, windup = 0.24 }) {
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        live(Math.max(0.16, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          if (!g.part?.("tidal", "globule", t, at.x + dir * 20, at.y - 6, {scale: (8 + 8 * t) / 14}))
            waterOrb(g, at.x + dir * 20, at.y - 6, 8 + 8 * t, 0.98);
          if (t > 0.28) {
            const pulse = (t - 0.28) / 0.72;
            g.part?.("tidal", "pulse-hoop", pulse, at.x + dir * (20 + 7 * pulse), at.y - 6,
              {scale: 0.45 + 0.4 * pulse, alpha: Math.sin(Math.PI * pulse) * 0.85});
          }
          // Subtle blue targeting ring on floor under foe (ref 3559-3958ms).
          const tgt = foe?.();
          if (tgt) {
            const tfy = (tgt.footY ?? (tgt.y + 22)) + 3;
            (g.under ?? g.top).ellipse(tgt.x, tfy, 32, 12).stroke({ color: 0x2a94ff, width: 2.2, alpha: 0.55 * t });
          }
        });
      },
      projectile({ follow, foe = null, angle = 0, life = 1.2 }) {
        const at0 = follow?.(); if (!at0) return;
        const initFoe = foe?.();
        const sx = at0.x, sy = at0.y;
        const totalDist = Math.max(120, initFoe ? Math.hypot(initFoe.x - sx, initFoe.y - sy) : 320);
        const rings = [];
        // High parabolic lobbed glowing water sphere leaving hovering VERTICAL elliptical blue sonic pulse rings behind it (ref 3312-3958ms)!
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const u = at.waterArc?.flight ? h.age / (h.age + at.waterArc?.flight) : Math.min(1, Math.hypot(at.x - sx, at.y - sy) / totalDist);
          const arcY = -Math.sin(u * Math.PI) * Math.min(116, (at0.waterArc?.flight ?? 0.4) * 350);
          const close = at.waterArc ? Math.max(0, 1 - at.waterArc.flight / 0.12) : 0;
          const bx = at.x + ((at.waterArc?.x ?? at.x) - at.x) * close;
          const by = at.y - 6 + ((at.waterArc?.y ?? at.y) - at.y + 6) * close + arcY;
          if (rings.length < 4 && u >= 0.14 + rings.length * 0.23) {
            rings.push({ x: bx, y: by, born: h.age });
          }
          // Subtle floor shadow under the high-arcing sphere.
          const baseL = g.under ?? g.top;
          baseL.ellipse(bx, (at.footY ?? (at.y + 22)) + 3, 14, 5).fill({ color: 0x162436, alpha: 0.34 });
          // Draw hovering vertical elliptical sonic water rings (ref 3312-3958ms)!
          for (const rg of rings) {
            const age = h.age - rg.born;
            if (age > 0.34) continue;
            const rk = age / 0.34, rf = 1 - rk;
            const rx = 9 + 5 * rk, ry = 24 + 14 * rk;
            if (g.part?.("tidal", "pulse-hoop", rk, rg.x, rg.y, {scaleX: rx / 10, scaleY: ry / 24, alpha: rf})) continue;
            g.top.ellipse(rg.x, rg.y, rx, ry).stroke({ color: 0x0b3a84, width: 6.5, alpha: 0.86 * rf });
            g.top.ellipse(rg.x, rg.y, rx, ry).stroke({ color: 0x2694ff, width: 4.2, alpha: 0.96 * rf });
            g.top.ellipse(rg.x, rg.y, rx, ry).stroke({ color: 0xdcf8ff, width: 1.8, alpha: 0.96 * rf });
          }
          // Glowing cel-shaded water pulse orb!
          if (!g.part?.("tidal", "globule", (h.age * 2) % 1, bx, by, {scale: (14 + 2 * Math.sin(h.age * 36)) / 14}))
            waterOrb(g, bx, by, 14 + 2 * Math.sin(h.age * 36), 0.98);
        });
      },
      hit({ x, y, groundY }) {
        const fy = groundY + 4;
        // Bright white flash orb (ref 4111-4213ms) -> 2 HUGE EXPANDING CONCENTRIC FLAT BLUE WATER RIPPLE RINGS ON g.under (ref 4359-4610ms)!
        live(0.62, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          if (h.age < 0.18) {
            const bf = 1 - h.age / 0.18;
            px.disc(g.top, x, y - 6, 30 * (0.75 + 0.45 * (h.age / 0.18)), 0xffffff, 0.98 * bf);
            px.burst(g.top, x, y - 6, 48 * (0.8 + 0.35 * (h.age / 0.18)), 10, 0x3ea8ff, 0xffffff, 0.94 * bf, h.seed);
          }
          // Concentric widening flat perspective ripple rings on g.under!
          const r1 = 22 + 98 * t;
          const f1 = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
          if (g.part?.("tidal", "foam-ring", t, x, fy, {layer: "under", scale: r1 / 30, alpha: f1})) {
            if (h.age >= 0.1) {
              const second = (h.age - 0.1) / 0.52;
              g.part("tidal", "foam-ring", second, x, fy, {layer: "under", scale: (16 + 74 * second) / 30, alpha: Math.min(1, (1 - second) / 0.4)});
            }
            return;
          }
          baseL.ellipse(x, fy, r1, r1 * 0.42).stroke({ color: 0x0b3a84, width: 7.5 - 3 * t, alpha: 0.86 * f1 });
          baseL.ellipse(x, fy, r1, r1 * 0.42).stroke({ color: 0x2692ff, width: 5 - 2 * t, alpha: 0.95 * f1 });
          baseL.ellipse(x, fy, r1, r1 * 0.42).stroke({ color: 0xdcf8ff, width: 2.2 - t, alpha: 0.94 * f1 });
          if (h.age >= 0.1) {
            const t2 = (h.age - 0.1) / 0.52;
            const r2 = 16 + 74 * t2;
            const f2 = t2 < 0.6 ? 1 : 1 - (t2 - 0.6) / 0.4;
            baseL.ellipse(x, fy, r2, r2 * 0.42).stroke({ color: 0x1664c8, width: 5.5 - 2 * t2, alpha: 0.82 * f2 });
            baseL.ellipse(x, fy, r2, r2 * 0.42).stroke({ color: 0x9ceeff, width: 2.5 - t2, alpha: 0.92 * f2 });
          }
        });
        waterDrops(x, y - 6, 20, 180, 0.42);
      }
    },

    // ------------------------------------------------------------------ Water Shuriken (pb-312)
    waterShuriken: {
      drawShuriken(g, bx, by, rot, rOut = 22) {
        const turns = rot / TAU;
        if (g.part?.("tidal", "water-star", turns - Math.floor(turns), bx, by, {scale: rOut / 22})) return;
        const rIn = rOut * 0.3;
        const starPts = [];
        for (let i = 0; i < 8; i++) {
          const a = rot + (i * Math.PI) / 4;
          const r = i % 2 === 0 ? rOut : rIn;
          const skew = i % 2 === 0 ? 0.24 : 0;
          starPts.push(bx + Math.cos(a + skew) * r, by + Math.sin(a + skew) * r);
        }
        const outPts = starPts.map((v, idx) => idx % 2 === 0 ? bx + (v - bx) * 1.14 : by + (v - by) * 1.14);
        g.top.poly(outPts).fill({ color: 0x073b44, alpha: 0.98 });
        g.top.poly(starPts).fill({ color: 0x22e4be, alpha: 0.98 });
        px.disc(g.top, bx, by, rOut * 0.26, 0xeafff8, 0.98);
      },
      drawSkidLoop(g, cx, cy, rot, rad, alpha) {
        if (alpha <= 0.02) return;
        const a0 = rot, a1 = rot + 4.35;
        const ax0 = cx + Math.cos(a0) * rad, ay0 = cy + Math.sin(a0) * rad * 0.78;
        const pts = [];
        for (let i = 0; i <= 14; i++) {
          const a = a0 + (a1 - a0) * (i / 14);
          pts.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad * 0.78 });
        }
        g.top.moveTo(ax0, ay0);
        for (let i = 1; i < pts.length; i++) g.top.lineTo(pts[i].x, pts[i].y);
        g.top.stroke({ color: 0x1e2836, width: 10.5, alpha: 0.94 * alpha });
        g.top.moveTo(ax0, ay0);
        for (let i = 1; i < pts.length; i++) g.top.lineTo(pts[i].x, pts[i].y);
        g.top.stroke({ color: 0xe6eff6, width: 5.5, alpha: 0.96 * alpha });
        g.top.moveTo(ax0, ay0);
        for (let i = 1; i < pts.length; i++) g.top.lineTo(pts[i].x, pts[i].y);
        g.top.stroke({ color: 0x3ae8c8, width: 2.2, alpha: 0.82 * alpha });
      },
      cast({ follow, foe = null, angle = 0, windup = 0.30 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const sx = at0.x, sy = at0.y;
        const tgt = foe?.();
        const tx = tgt ? tgt.x : (sx + dir * 300), ty = tgt ? tgt.y : sy;
        const flank1 = { x: sx + dir * 118, y: sy + 66 };
        const flank2 = { x: sx + dir * 292, y: sy + 118 };
        this._st = { sx, sy, tx, ty, dir, flank1, flank2, shotIdx: 0 };
        this._rel2 = false;
        // Stage 1 ninja vanish (ref 1251-1401ms): brief crouch -> smoke puff #1 -> crisp diagonal streak to Flank #1 -> bold horseshoe skid loop!
        live(Math.max(0.44, windup + 0.14), (h, t, dt, g) => {
          if (h.age >= 0.045 && h.age < 0.21) {
            const k = (h.age - 0.045) / 0.165, sf = 1 - k * 0.82;
            px.puff(g.top, sx - dir * 5, sy - 10, 26 + 9 * k, 0xd8e2ec, 0.96 * sf);
            px.puff(g.top, sx + dir * 9, sy - 4, 22 + 7 * k, 0xf2f6fa, 0.94 * sf);
            px.puff(g.top, sx, sy - 18, 20 + 7 * k, 0xe4ecf2, 0.92 * sf);
          }
          if (h.age >= 0.17 && h.age < 0.29) {
            const dk = (h.age - 0.17) / 0.12;
            const df = dk < 0.55 ? 1 : 1 - (dk - 0.55) / 0.45;
            const reach = Math.min(1, dk * 2.6);
            const nx = sx + (flank1.x - sx) * reach, ny = sy - 6 + (flank1.y - 6 - (sy - 6)) * reach;
            g.top.moveTo(sx, sy - 6).lineTo(nx, ny).stroke({ color: 0x1d2634, width: 7.5 * df, alpha: 0.92 * df });
            g.top.moveTo(sx, sy - 6).lineTo(nx, ny).stroke({ color: 0xe2eef6, width: 3 * df, alpha: 0.92 * df });
          }
          if (h.age >= 0.19 && h.age < 0.39) {
            const sk = (h.age - 0.19) / 0.20;
            const sf = sk < 0.55 ? 1 : 1 - (sk - 0.55) / 0.45;
            this.drawSkidLoop(g, flank1.x, flank1.y - 10, -2.5 + sk * 1.4, 34 + 5 * sk, sf);
          }
        });
      },
      release({ follow }) {
        if (this._rel2) return;
        this._rel2 = true;
        const st = this._st;
        if (!st) return;
        // Stage 2 ninja vanish (ref 1551-1804ms): after shuriken #1 & #2 from Flank #1, clean smoke #2 -> short diagonal streak -> skid loop at Flank #2 directly below foe!
        live(0.46, (h, t, dt, g) => {
          if (h.age < 0.13) return;
          const post = h.age - 0.13;
          if (post < 0.15) {
            const k = post / 0.15, sf = 1 - k * 0.85;
            px.puff(g.top, st.flank1.x, st.flank1.y - 10, 26 + 9 * k, 0xd8e2ec, 0.96 * sf);
            px.puff(g.top, st.flank1.x + st.dir * 8, st.flank1.y - 4, 21 + 7 * k, 0xf2f6fa, 0.94 * sf);
            px.puff(g.top, st.flank1.x - st.dir * 6, st.flank1.y - 16, 19 + 6 * k, 0xe4ecf2, 0.92 * sf);
          }
          if (post >= 0.12 && post < 0.21) {
            const dk = (post - 0.12) / 0.09;
            const df = dk < 0.5 ? 1 : 1 - (dk - 0.5) / 0.5;
            const reach = Math.min(1, dk * 2.5);
            const nx = st.flank1.x + (st.flank2.x - st.flank1.x) * reach;
            const ny = st.flank1.y - 6 + (st.flank2.y - 6 - (st.flank1.y - 6)) * reach;
            g.top.moveTo(st.flank1.x, st.flank1.y - 6).lineTo(nx, ny).stroke({ color: 0x1d2634, width: 7.5 * df, alpha: 0.94 * df });
            g.top.moveTo(st.flank1.x, st.flank1.y - 6).lineTo(nx, ny).stroke({ color: 0xe2eef6, width: 3 * df, alpha: 0.94 * df });
          }
          if (post >= 0.14 && post < 0.28) {
            const sk = (post - 0.14) / 0.14;
            const sf = sk < 0.5 ? 1 : 1 - (sk - 0.5) / 0.5;
            this.drawSkidLoop(g, st.flank2.x, st.flank2.y - 10, -2.2 + sk * 1.4, 30 + 5 * sk, sf);
          }
        });
      },
      projectile({ follow, life = 0.7 }) {
        const st = this._st;
        const idx = st ? st.shotIdx++ : 0;
        // Shots 0 & 1 fire diagonally UPWARD-RIGHT from Flank #1; Shot 2 climbs STEEPLY STRAIGHT UPWARD FROM FLANK #2 DIRECTLY BELOW TARGET (ref 1501-1915ms)!
        const ox = st ? (idx < 2 ? st.flank1.x : st.flank2.x) : 0;
        const oy = st ? (idx < 2 ? st.flank1.y - 6 : st.flank2.y - 6) : 0;
        const tx = st ? st.tx : 0, ty = st ? st.ty - 6 : 0;
        const pts = [];
        const dur = idx === 2 ? 0.24 : 0.22;
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const u = at.waterArc?.flight ? h.age / (h.age + at.waterArc?.flight) : Math.min(1, h.age / dur);
          const curve = idx === 2 ? Math.sin(u * Math.PI) * 16 * (st ? st.dir : 1) : 0;
          const bx = st ? (ox + ((at.waterArc?.x ?? tx) - ox) * u + curve) : at.x;
          const by = st ? (oy + ((at.waterArc?.y ?? ty) - oy) * u) : (at.y - 6);
          pts.push({ x: bx, y: by, born: h.age });
          while (pts.length > 0 && h.age - pts[0].born > (idx === 2 ? 0.15 : 0.11)) pts.shift();
          if (pts.length >= 2) {
            const span = idx === 2 ? 0.15 : 0.11;
            for (let i = 1; i < pts.length; i++) {
              const a = Math.max(0, 1 - (h.age - pts[i].born) / span);
              g.top.moveTo(pts[i - 1].x, pts[i - 1].y).lineTo(pts[i].x, pts[i].y).stroke({ color: 0x084852, width: (idx === 2 ? 10 : 8.5) * a, alpha: 0.9 * a });
              g.top.moveTo(pts[i - 1].x, pts[i - 1].y).lineTo(pts[i].x, pts[i].y).stroke({ color: 0x2ae8c2, width: (idx === 2 ? 5.8 : 4.8) * a, alpha: 0.96 * a });
              g.top.moveTo(pts[i - 1].x, pts[i - 1].y).lineTo(pts[i].x, pts[i].y).stroke({ color: 0xeafff8, width: 2.4 * a, alpha: 0.98 * a });
            }
          }
          this.drawShuriken(g, bx, by, h.age * 34 + idx * 1.4, idx === 2 ? 26 : 22);
        });
      },
      hit({ x, y, final = false }) {
        live(final ? 0.36 : 0.26, (h, t, dt, g) => {
          const fade = 1 - t;
          px.burst(g.top, x, y - 6, (final ? 64 : 42) * (0.85 + 0.35 * t), final ? 10 : 8, 0x20dcb6, 0xeafff8, 0.98 * fade, h.seed);
          const len = (final ? 50 : 34) * (0.8 + 0.3 * t);
          g.top.moveTo(x - len, y - 6 - len * 0.6).lineTo(x + len, y - 6 + len * 0.6).stroke({ color: 0x1ee2bc, width: 5.5 * fade, alpha: 0.96 * fade });
          g.top.moveTo(x - len, y - 6 + len * 0.6).lineTo(x + len, y - 6 - len * 0.6).stroke({ color: 0xeafff8, width: 3 * fade, alpha: 0.98 * fade });
        });
        for (let i = 0; i < (final ? 22 : 12); i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'px', x, y: y - 6, vx: Math.cos(a) * (115 + rand() * 145), vy: Math.sin(a) * (95 + rand() * 110) - 35,
            vz: 95, gravity: 380, size: 5.5, size1: 2.5, stops: [[0, [234, 255, 248], 0.98], [0.5, [34, 222, 184], 0.94], [1, [12, 92, 104], 0]], add: false, life: 0.4 });
        }
      }
    },

    // ------------------------------------------------------------------ Water Spout (pb-313)
    waterSpout: {
      cast({ follow, windup = 0.36 }) {
        this._spoutActive = false;
        this._dropIdx = 0;
        live(Math.max(0.2, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          const fy = (at.footY ?? (at.y + 22)) + 3;
          px.ring(g.under ?? g.top, at.x, fy, 20 + 28 * t, 0x2692ff, 0xffffff, 0.88, 4);
          // Rising bubbling spout collar building behind caster's back on g.under right before vertical blast!
          const sh = 18 + 72 * t * t;
          if (g.part?.("tidal", "fountain", t, at.x, at.y - 6, {layer: "under", scaleX: 0.9, scaleY: sh / 98})) return;
          const backL = g.under ?? g.top;
          backL.poly([at.x - 14, at.y - 6, at.x - 9, at.y - 6 - sh, at.x + 9, at.y - 6 - sh, at.x + 14, at.y - 6]).fill({ color: 0x0a3478, alpha: 0.92 });
          backL.poly([at.x - 11, at.y - 6, at.x - 6.5, at.y - 6 - sh + 2, at.x + 6.5, at.y - 6 - sh + 2, at.x + 11, at.y - 6]).fill({ color: 0x36a4ff, alpha: 0.96 });
          backL.poly([at.x - 5, at.y - 6, at.x - 3, at.y - 6 - sh + 4, at.x + 3, at.y - 6 - sh + 4, at.x + 5, at.y - 6]).fill({ color: 0xffffff, alpha: 0.98 });
        });
      },
      release({ follow, foe = null, angle = 0 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        const baseTx = tgt ? tgt.x : (at0.x + dir * 300);
        const ty = tgt ? tgt.y : at0.y;
        const tfy = tgt ? ((tgt.footY ?? (tgt.y + 22)) + 3) : ((at0.footY ?? (at0.y + 22)) + 3);
        // Once per cast: TALL PULSING VERTICAL CYAN-WHITE GEYSER SPOUT blasting straight up & cutting off cleanly at 0.48s so barrage owns second half (ref 6806-7360ms)!
        if (!this._spoutActive) {
          this._spoutActive = true;
          live(0.48, (h, t, dt, g) => {
            const at = follow?.() ?? at0;
            const fy = (at.footY ?? (at.y + 22)) + 3;
            const dropK = t < 0.68 ? 0 : (t - 0.68) / 0.32;
            const fade = 1 - dropK * 0.6;
            const topY = at.y - 168 + dropK * 138;
            if (g.part?.("tidal", "fountain", (h.age * 4) % 1, at.x, at.y - 8,
              {scaleX: 1 - dropK * 0.45, scaleY: (at.y - 8 - topY) / 98, alpha: fade})) {
              g.part("tidal", "foam-ring", t, at.x, fy, {layer: "under", scale: (24 + 26 * ((h.age * 3) % 1)) / 30, alpha: fade});
              return;
            }
            const segs = 10;
            const leftPts = [], rightPts = [], corePts = [];
            for (let i = 0; i <= segs; i++) {
              const u = i / segs;
              const py = (at.y - 8) + (topY - (at.y - 8)) * u;
              const wob = Math.sin(u * Math.PI * 4 - h.age * 30) * 4;
              const hw = (14 - 2 * u + Math.sin(u * 12 - h.age * 38) * 3) * (1 - dropK * 0.45);
              leftPts.push([at.x + wob - hw, py]);
              rightPts.unshift([at.x + wob + hw, py]);
              corePts.push([at.x + wob, py]);
            }
            g.top.poly([...leftPts.map(([x0, y0]) => [x0 - 2.5, y0]), ...rightPts.map(([x0, y0]) => [x0 + 2.5, y0])].flatMap(([x0, y0]) => [x0, y0]))
              .fill({ color: 0x0a3478, alpha: 0.94 * fade });
            g.top.poly([...leftPts, ...rightPts].flatMap(([x0, y0]) => [x0, y0]))
              .fill({ color: 0x2ea0ff, alpha: 0.96 * fade });
            for (let i = 1; i < corePts.length; i++) {
              g.top.moveTo(corePts[i - 1][0], corePts[i - 1][1]).lineTo(corePts[i][0], corePts[i][1])
                .stroke({ color: 0xffffff, width: 7.5 * (1 - dropK * 0.4), alpha: 0.96 * fade });
            }
            px.disc(g.top, at.x, at.y - 10, 15 * fade, 0xdcf8ff, 0.94 * fade);
            px.ring(g.under ?? g.top, at.x, fy, 24 + 26 * ((h.age * 3) % 1), 0x3ea8ff, 0xffffff, 0.8 * fade, 3.5);
          });
        }
        // The middle drop lands on the torso. The two smaller beads close in beside it.
        const side = this._dropIdx++ % 2 ? 1 : -1;
        const flight = tgt?.flight ?? 0.12;
        const height = Math.min(146, 44 + 910 * flight);
        const globules = [{ ox: 0, r: 16 }, { ox: 24 * side, r: 12 }, { ox: -19 * side, r: 10 }];
        live(flight + 1 / 60, (h, t, dt, g) => {
          const u = Math.min(1, h.age / flight);
          for (const gl of globules) {
            const gx = baseTx + gl.ox * (1 - 0.44 * u);
            const gy = ty - (height - Math.abs(gl.ox)) * (1 - u * (0.55 + 0.45 * u));
            // Crisp vertical deluge streak behind each falling water orb!
            g.top.moveTo(gx, gy - 26 * (1 - u)).lineTo(gx, gy).stroke({ color: 0x8ce6ff, width: 3.5, alpha: 0.65 });
            (g.under ?? g.top).ellipse(gx, tfy, 9 + 14 * u, 3.5 + 4.5 * u).fill({ color: 0x162436, alpha: 0.38 * u });
            // Large glossy round water globule with subtle top droplet tail!
            if (!g.part?.("tidal", "globule", u, gx, gy, {scale: gl.r / 14})) waterOrb(g, gx, gy, gl.r, 0.98);
          }
        });
      },
      projectile() {},
      hit({ x, y, groundY, final = false }) {
        const fy = groundY + 4;
        // Enlarged bright white-blue splash burst + frothy spray plumes + lingering water puddle on final deluge hit (ref 7360-8526ms)!
        live(final ? 0.52 : 0.32, (h, t, dt, g) => {
          const fade = 1 - t;
          px.disc(g.top, x, y - 6, (final ? 42 : 32) * (0.75 + 0.45 * t), 0xffffff, 0.96 * fade);
          px.burst(g.top, x, y - 6, (final ? 72 : 52) * (0.82 + 0.36 * t), 10, 0x36a4ff, 0xffffff, 0.98 * fade, h.seed);
          if (final) {
            const env = Math.sin(Math.min(1, t * 1.35) * Math.PI);
            if (!g.part?.("tidal", "crown", t, x, fy, {layer: "under", scaleX: 1.22, scaleY: 1.65 * env, alpha: fade}))
              waterCrown({ top: g.under ?? g.top }, x, fy, 108, 66 * env, 7, Math.min(1, env * 1.4) * fade);
          }
          px.ring(g.under ?? g.top, x, fy, 20 + (final ? 74 : 52) * t, 0x2692ff, 0xffffff, 0.94 * fade, 5 - 2 * t);
        });
        waterDrops(x, y - 8, final ? 30 : 14, 210, 0.48);
      }
    },

    // ------------------------------------------------------------------ Whirlpool (pb-316)
    whirlpool: {
      cast({ follow, angle = 0, windup = 0.24 }) {
        this._volFired = false;
        this._vortexActive = false;
        live(Math.max(0.18, windup), (h, t, dt, g) => {
          const at = follow?.(); if (!at) return;
          // Thick C-shaped swirling blue-and-white water crescent wrapping around the caster (always moveTo start before Pixi arc!).
          const rot = h.age * 11;
          const rad = 28 + 6 * t;
          const cx0 = at.x + Math.cos(rot) * rad, cy0 = at.y - 6 + Math.sin(rot) * rad;
          const hx0 = at.x + Math.cos(rot + 0.15) * rad, hy0 = at.y - 6 + Math.sin(rot + 0.15) * rad;
          g.top.moveTo(cx0, cy0).arc(at.x, at.y - 6, rad, rot, rot + Math.PI * 1.45).stroke({ color: 0x0a3478, width: 12, alpha: 0.94 });
          g.top.moveTo(cx0, cy0).arc(at.x, at.y - 6, rad, rot, rot + Math.PI * 1.45).stroke({ color: 0x2ea0ff, width: 8, alpha: 0.96 });
          g.top.moveTo(hx0, hy0).arc(at.x, at.y - 6, rad, rot + 0.15, rot + Math.PI * 1.3).stroke({ color: 0xdcf8ff, width: 3.5, alpha: 0.96 });
        });
      },
      release({ follow, foe = null, angle = 0 }) {
        if (this._volFired) return;
        this._volFired = true;
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        const tx = tgt ? tgt.x : (at0.x + dir * 300);
        const ty = tgt ? tgt.y : at0.y;
        // 3 curving cel-shaded blue crescent water blades flying rapidly in tight echelon formation into foe (ref 2612-2710ms)!
        const flight = tgt?.flight ?? 0.22;
        live(flight + 0.1, (h, t, dt, g) => {
          for (let i = 0; i < 3; i++) {
            const u = Math.max(0, Math.min(1, (h.age - i * 0.045) / flight));
            if (u <= 0 || u >= 1) continue;
            const bx = at0.x + dir * 24 + (tx - (at0.x + dir * 24)) * u;
            const by = at0.y - 6 + (ty - at0.y) * u + Math.sin(u * Math.PI + i) * 10;
            const a0 = (dir > 0 ? -1.1 : Math.PI - 1.1) + h.age * 8 + i * 0.6;
            const ax0 = bx + Math.cos(a0) * 18, ay0 = by + Math.sin(a0) * 18;
            const hx0 = bx + Math.cos(a0 + 0.1) * 18, hy0 = by + Math.sin(a0 + 0.1) * 18;
            g.top.moveTo(ax0, ay0).arc(bx, by, 18, a0, a0 + 2.1).stroke({ color: 0x082a68, width: 10, alpha: 0.94 });
            g.top.moveTo(ax0, ay0).arc(bx, by, 18, a0, a0 + 2.1).stroke({ color: 0x2a94ff, width: 6.5, alpha: 0.96 });
            g.top.moveTo(hx0, hy0).arc(bx, by, 18, a0 + 0.1, a0 + 1.9).stroke({ color: 0xe6fbff, width: 2.8, alpha: 0.98 });
          }
        });
      },
      projectile() {},
      hit({ x, y, groundY, final = false, follow = null }) {
        const fy = groundY + 4;
        // On first hit: crisp white flash + TRUE FLAT PERSPECTIVE SPINNING BLUE WHIRLPOOL SPIRAL ON g.under (ref 2812-3810ms)!
        if (!this._vortexActive) {
          this._vortexActive = true;
          const vx = follow?.()?.x ?? x;
          live(1.18, (h, t, dt, g) => {
            const baseL = g.under ?? g.top;
            if (h.age < 0.14) {
              const bf = 1 - h.age / 0.14;
              px.disc(g.top, vx, y - 6, 36 * (0.8 + 0.35 * (h.age / 0.14)), 0xffffff, 0.96 * bf);
            }
            const grow = Math.min(1, h.age / 0.14);
            const fade = t < 0.78 ? grow : grow * (1 - (t - 0.78) / 0.22);
            const rx = 56 * (0.65 + 0.35 * grow), ry = 22 * (0.65 + 0.35 * grow);
            if (g.part?.("tidal", "undertow", (h.age * 1.5) % 1, vx, fy,
              {layer: "under", scaleX: rx / 54, scaleY: ry / 21, alpha: fade})) {
              if (h.age >= 1.12) this._vortexActive = false;
              return;
            }
            // Outer dark-navy ink rim -> rich swirling ocean azure disc -> deep dark vortex center eye!
            baseL.ellipse(vx, fy, rx + 4, ry + 2.5).fill({ color: 0x072458, alpha: 0.92 * fade });
            baseL.ellipse(vx, fy, rx, ry).fill({ color: 0x1674ea, alpha: 0.94 * fade });
            baseL.ellipse(vx, fy, rx * 0.66, ry * 0.64).fill({ color: 0x2692ff, alpha: 0.92 * fade });
            baseL.ellipse(vx, fy, rx * 0.28, ry * 0.28).fill({ color: 0x072458, alpha: 0.95 * fade });
            // 3 rotating logarithmic Archimedes spiral white-and-cyan foam arms churning around the foe's feet!
            const spin = -h.age * 9.5;
            for (let arm = 0; arm < 3; arm++) {
              const baseA = spin + (arm * TAU) / 3;
              let prevX = null, prevY = null;
              for (let s = 0; s <= 12; s++) {
                const u = s / 12;
                const a = baseA + u * Math.PI * 2.15;
                const px0 = vx + Math.cos(a) * rx * (0.2 + 0.76 * u);
                const py0 = fy + Math.sin(a) * ry * (0.2 + 0.76 * u);
                if (prevX !== null) {
                  baseL.moveTo(prevX, prevY).lineTo(px0, py0).stroke({ color: 0x082a68, width: 5.5 - 2 * u, alpha: 0.8 * fade });
                  baseL.moveTo(prevX, prevY).lineTo(px0, py0).stroke({ color: 0xe6fbff, width: 3.2 - 1.2 * u, alpha: 0.95 * fade });
                }
                prevX = px0; prevY = py0;
              }
            }
            // Churning foam droplets kicking up around the spinning whirlpool rim!
            for (let d = 0; d < 4; d++) {
              const a = spin * 1.4 + d * (TAU / 4);
              const dx0 = vx + Math.cos(a) * rx * 0.84, dy0 = fy + Math.sin(a) * ry * 0.84 - 4;
              g.top.rect(Math.round(dx0), Math.round(dy0), 4, 4).fill({ color: 0xf0fdff, alpha: 0.9 * fade });
            }
            if (h.age >= 1.12) this._vortexActive = false;
          });
        }
        // Per-tick water splash & final upward swirling water burst!
        live(final ? 0.36 : 0.2, (h, t, dt, g) => {
          const fade = 1 - t;
          if (final) {
            // Upward swirling water-column surge lifting out of the whirlpool eye (ref 3810ms)!
            const ch = 64 * Math.sin(Math.min(1, t * 1.3) * Math.PI);
            g.top.poly([x - 22, fy, x - 14, fy - ch, x + 14, fy - ch, x + 22, fy]).fill({ color: 0x2a94ff, alpha: 0.82 * fade });
            g.top.poly([x - 10, fy, x - 6, fy - ch, x + 6, fy - ch, x + 10, fy]).fill({ color: 0xe8fbff, alpha: 0.94 * fade });
          } else {
            px.burst(g.top, x, y - 4, 28 * (0.85 + 0.3 * t), 6, 0x3ea8ff, 0xffffff, 0.88 * fade, h.seed);
          }
        });
        waterDrops(x, y - 6, final ? 20 : 8, 165, 0.38);
      }
    },

    // ==================================================================
    // PSYCHIC BATCH P1 (pb-005, pb-008, pb-017, pb-034, pb-039, pb-086)
    // ==================================================================

    // ------------------------------------------------------------------ Agility (pb-005)
    // Ref psychic_Agility_3.jpg: instant glowing sky-blue silhouette zips diagonally up-right then rapid vertical zigzags
    // with shrinking amplitude, leaving wide translucent sky-blue speed ribbons + body echoes + orange-brown turn pebbles.
    agility: {
      cast({ follow, angle = 0 }) {
        const at = follow?.(); if (!at) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        this._st = { sx: at.x, sy: at.y, dir };
        live(0.14, (h, t, dt, g) => {
          px.disc(g.under ?? g.top, at.x, at.y - 8, 22 + 12 * t, 0x62d4ff, 0.42 * (1 - t));
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.();
        const st = this._st ?? { sx: at0?.x ?? 0, sy: at0?.y ?? 0, dir: Math.cos(angle) >= 0 ? 1 : -1 };
        const d = st.dir;
        const wps = [
          { t: 0.00, x: st.sx, y: st.sy },
          { t: 0.12, x: st.sx + d * 176, y: st.sy - 82 },
          { t: 0.25, x: st.sx + d * 158, y: st.sy + 76 },
          { t: 0.38, x: st.sx + d * 174, y: st.sy - 58 },
          { t: 0.51, x: st.sx + d * 156, y: st.sy + 52 },
          { t: 0.64, x: st.sx + d * 168, y: st.sy - 34 },
          { t: 0.76, x: st.sx + d * 154, y: st.sy + 24 },
          { t: 0.86, x: st.sx + d * 150, y: st.sy }
        ];
        const spawnedPebbles = new Set();
        live(1.04, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          for (let i = 1; i < wps.length; i++) {
            const p0 = wps[i - 1], p1 = wps[i];
            if (h.age < p0.t) continue;
            const segDur = Math.max(0.01, p1.t - p0.t);
            const prog = Math.min(1, (h.age - p0.t) / segDur);
            const pe = prog * prog * (3 - 2 * prog);
            const fadeAge = h.age - p1.t;
            if (fadeAge > 0.28) continue;
            const alpha = fadeAge <= 0 ? 0.86 : Math.max(0, 1 - fadeAge / 0.28) * 0.86;
            const ex = p0.x + (p1.x - p0.x) * pe, ey = p0.y + (p1.y - p0.y) * pe;
            const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
            const nx = -Math.sin(ang), ny = Math.cos(ang);
            const wOut = 15 * (0.65 + 0.35 * alpha), wIn = 7 * (0.65 + 0.35 * alpha);
            // Wide translucent sky-blue speed ribbon with bright cyan-white core.
            baseL.poly([
              p0.x - nx * wOut * 0.55, p0.y - 10 - ny * wOut * 0.55,
              ex - nx * wOut, ey - 10 - ny * wOut,
              ex + nx * wOut, ey - 10 + ny * wOut,
              p0.x + nx * wOut * 0.55, p0.y - 10 + ny * wOut * 0.55
            ]).fill({ color: 0x3eb8f6, alpha: 0.52 * alpha });
            baseL.poly([
              p0.x - nx * wIn * 0.45, p0.y - 10 - ny * wIn * 0.45,
              ex - nx * wIn, ey - 10 - ny * wIn,
              ex + nx * wIn, ey - 10 + ny * wIn,
              p0.x + nx * wIn * 0.45, p0.y - 10 + ny * wIn * 0.45
            ]).fill({ color: 0xd6f6ff, alpha: 0.72 * alpha });
            // Translucent sky-blue body-silhouette echo mid-segment.
            if (prog > 0.45) {
              const mx = p0.x + (p1.x - p0.x) * 0.62, my = p0.y + (p1.y - p0.y) * 0.62;
              px.disc(baseL, mx, my - 10, 14, 0x4cc4ff, 0.44 * alpha);
              px.disc(baseL, mx, my - 18, 9, 0x98e6ff, 0.42 * alpha);
            }
            // Orange-brown turn-around dust pebbles at each pivot vertex.
            if (prog >= 0.96 && !spawnedPebbles.has(i)) {
              spawnedPebbles.add(i);
              for (let k = 0; k < 3; k++) {
                const pa = ang + (k - 1) * 0.7 + (rand() - 0.5) * 0.35;
                spawnP({ shape: 'px', x: p1.x, y: p1.y, vx: Math.cos(pa) * (55 + rand() * 55), vy: Math.sin(pa) * (45 + rand() * 45) - 18,
                  vz: 60, gravity: 280, size: 5.5, size1: 3, stops: [[0, [218, 138, 62], 0.95], [0.6, [158, 92, 42], 0.82], [1, [96, 56, 26], 0]], add: false, life: 0.34 });
              }
            }
          }
          // Subtle blue aura settle right as agility finishes.
          if (h.age >= 0.80 && h.age < 1.02) {
            const sf = 1 - (h.age - 0.80) / 0.22;
            const last = wps[wps.length - 1];
            px.disc(baseL, last.x, last.y - 10, 22, 0x72dcff, 0.38 * sf);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Amnesia (pb-008)
    // Ref psychic_Amnesia_2.jpg: stands motionless -> 3 expanding soft white-lavender oval aura rings + soft mist halo
    // -> aura clears -> crisp dark-outlined white pixel '?' pops overhead -> brief bright completion flash.
    amnesia: {
      drawQuestionMark(g, qx, qy, sc, alpha) {
        if (alpha <= 0.02 || sc <= 0.05) return;
        const u = 5.4 * sc;
        const rects = [
          [-2, -7, 4, 1.4],   // top horizontal bar
          [-3, -5.8, 1.5, 1.8], // upper-left hook
          [1.2, -5.8, 1.6, 2.8], // upper-right curve
          [-0.6, -3.4, 2.2, 1.3], // mid bend
          [-0.8, -2.2, 1.6, 1.9], // lower stem
          [-0.8, 0.8, 1.7, 1.7]   // bottom dot
        ];
        // Bold dark ink outline pass first, then crisp pure-white pixel fill pass.
        for (const [rx, ry, rw, rh] of rects) {
          g.top.rect(qx + rx * u - 2.6, qy + ry * u - 2.6, rw * u + 5.2, rh * u + 5.2).fill({ color: 0x202632, alpha: 0.98 * alpha });
        }
        for (const [rx, ry, rw, rh] of rects) {
          g.top.rect(qx + rx * u, qy + ry * u, rw * u, rh * u).fill({ color: 0xfafcff, alpha: 0.99 * alpha });
        }
      },
      cast({ follow }) {
        const at = follow?.(); if (!at) return;
        live(0.14, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          px.disc(baseL, at.x, at.y - 16, 36 + 24 * t, 0xeee6ff, 0.42 * t);
          px.disc(baseL, at.x, at.y - 16, 24 + 14 * t, 0xffffff, 0.52 * t);
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const sparks = [
          { ang: -2.4, r: 44 }, { ang: -0.9, r: 50 }, { ang: 0.35, r: 48 },
          { ang: 1.7, r: 42 }, { ang: 2.8, r: 52 }, { ang: -1.65, r: 54 }
        ];
        live(0.96, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          const cx = at.x, cy = at.y - 18;
          // Phase 1 (0..0.44s): Large bright circular screen-aligned white-lavender spherical halo + circular rings + rim sparkles!
          if (h.age < 0.44) {
            const p = h.age / 0.44;
            const env = p < 0.14 ? p / 0.14 : p > 0.78 ? (1 - p) / 0.22 : 1;
            const pulse = 1 + 0.08 * Math.sin(p * Math.PI * 3);
            px.disc(baseL, cx, cy, 62 * pulse, 0xe8dcff, 0.46 * env);
            px.disc(baseL, cx, cy, 46 * pulse, 0xfaf8ff, 0.56 * env);
            px.disc(baseL, cx, cy, 30 * pulse, 0xffffff, 0.62 * env);
            for (let r = 0; r < 3; r++) {
              const rp = (h.age * 2.3 + r * 0.33) % 1;
              const rad = 24 + rp * 48;
              const ra = Math.sin(rp * Math.PI) * 0.94 * env;
              g.top.circle(cx, cy, rad).stroke({ color: 0xe2d0ff, width: 5, alpha: 0.55 * ra });
              g.top.circle(cx, cy, rad).stroke({ color: 0xffffff, width: 2.4, alpha: 0.98 * ra });
            }
            for (let i = 0; i < sparks.length; i++) {
              const sp = sparks[i];
              const a = sp.ang + h.age * 1.4;
              const sx = cx + Math.cos(a) * sp.r, sy = cy + Math.sin(a) * sp.r;
              const tw = 0.55 + 0.45 * Math.sin(h.age * 16 + i * 1.7);
              const sr = 5.5 * tw;
              g.top.poly([sx, sy - sr, sx + sr * 0.32, sy - sr * 0.32, sx + sr, sy, sx + sr * 0.32, sy + sr * 0.32,
                sx, sy + sr, sx - sr * 0.32, sy + sr * 0.32, sx - sr, sy, sx - sr * 0.32, sy - sr * 0.32])
                .fill({ color: 0xffffff, alpha: 0.96 * env });
            }
          }
          // Phase 2 (0.46..0.90s): Crisp dark-outlined white '?' with signature double-blink (ON 0.46..0.69 -> OFF 0.69..0.77 -> ON 0.77..0.89 -> clean snap-off)!
          if (h.age >= 0.46 && h.age < 0.89) {
            const onFirst = h.age < 0.69;
            const onSecond = h.age >= 0.77;
            if (onFirst || onSecond) {
              const localAge = onFirst ? (h.age - 0.46) : (h.age - 0.77);
              const sc = localAge < 0.05 ? 0.72 + 0.38 * (localAge / 0.05) : localAge < 0.09 ? 1.10 - 0.10 * ((localAge - 0.05) / 0.04) : 1.0;
              this.drawQuestionMark(g, at.x + 26, at.y - 76, sc, 1);
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Barrier (pb-017)
    // Ref psychic_Barrier_2.jpg: soft white outline halo around caster -> 3-2-3 staggered upright pointy-top magenta
    // honeycomb hex wall built row-by-row from bottom -> luminous white-pink flash -> shrinks & absorbs into caster.
    barrier: {
      drawHex(g, cx, cy, rx, ry, fillCol, rimCol, flashAmt, alpha) {
        if (alpha <= 0.02) return;
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
          pts.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
        }
        g.top.poly(pts).fill({ color: fillCol, alpha: 0.88 * alpha }).stroke({ color: rimCol, width: 2.6, alpha: 0.96 * alpha });
        // Crisp inner bevel + diagonal glass-sheen slashes.
        if (flashAmt < 0.7) {
          g.top.moveTo(cx - rx * 0.42, cy - ry * 0.25).lineTo(cx + rx * 0.22, cy - ry * 0.55)
            .stroke({ color: 0xffd8f8, width: 2.2, alpha: 0.78 * alpha });
          g.top.moveTo(cx - rx * 0.28, cy + ry * 0.45).lineTo(cx + rx * 0.42, cy - ry * 0.12)
            .stroke({ color: 0xffffff, width: 1.8, alpha: 0.68 * alpha });
        }
        if (flashAmt > 0.04) {
          g.top.poly(pts).fill({ color: 0xfff0fc, alpha: 0.86 * flashAmt * alpha });
        }
      },
      cast({ follow, angle = 0 }) {
        const at = follow?.(); if (!at) return;
        this._st = { dir: Math.cos(angle) >= 0 ? 1 : -1 };
        live(0.14, (h, t, dt, g) => {
          px.disc(g.under ?? g.top, at.x, at.y - 12, 26, 0xfff0fc, 0.42 * t);
        });
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = this._st?.dir ?? (Math.cos(angle) >= 0 ? 1 : -1);
        // Exact 3-2-3 staggered honeycomb hex layout matching psychic_Barrier_2.jpg.
        const hx = 14.5, hy = 16.5;
        const dx = hx * 1.74, dy = hy * 1.52;
        const tiles = [
          // Bottom row (3 hexes, row=0)
          { col: -1, row: 0, start: 0.00 }, { col: 0, row: 0, start: 0.03 }, { col: 1, row: 0, start: 0.06 },
          // Middle row (2 hexes staggered in valleys, row=1)
          { col: -0.5, row: 1, start: 0.13 }, { col: 0.5, row: 1, start: 0.17 },
          // Top row (3 hexes, row=2)
          { col: -1, row: 2, start: 0.25 }, { col: 0, row: 2, start: 0.29 }, { col: 1, row: 2, start: 0.33 }
        ];
        live(1.02, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          const fy = at.footY ?? (at.y + 22);
          // Soft white-pink aura around caster during build and flash.
          const auraA = h.age < 0.44 ? 0.46 : h.age < 0.72 ? 0.65 : h.age > 0.86 ? 0.52 * (1 - (h.age - 0.86) / 0.16) : 0.25;
          px.disc(baseL, at.x, at.y - 12, 30, 0xffe4fa, auraA);
          px.disc(baseL, at.x, at.y - 12, 22, 0xffffff, auraA * 0.75);
          // Wall center anchor in front of caster; shrinks & slides into caster during 0.84..1.02s.
          let sc = 1, slide = 0, wallA = 1;
          if (h.age >= 0.84) {
            const rp = (h.age - 0.84) / 0.18;
            sc = 1 - 0.55 * rp;
            slide = rp;
            wallA = Math.max(0, 1 - rp * 0.9);
          }
          const flash = (h.age >= 0.48 && h.age < 0.72) ? Math.sin(((h.age - 0.48) / 0.24) * Math.PI) : 0;
          const wx = at.x + dir * (56 * (1 - slide * 0.75));
          const wy = fy - 16 - 14 * (1 - sc);
          if (flash > 0.05) {
            px.disc(baseL, wx, wy - dy, 58, 0xffe0f8, 0.58 * flash);
            px.disc(baseL, wx, wy - dy, 38, 0xffffff, 0.52 * flash);
          }
          for (const tile of tiles) {
            if (h.age < tile.start) continue;
            const dropP = Math.min(1, (h.age - tile.start) / 0.11);
            const dropY = (1 - dropP) * (1 - dropP) * 28;
            const tx = wx + tile.col * dx * sc;
            const ty = wy - tile.row * dy * sc - dropY;
            this.drawHex(g, tx, ty, hx * sc, hy * sc, 0xd852bc, 0x5c1452, flash, wallA * Math.min(1, dropP * 2.2));
          }
        });
      }
    },

    // ------------------------------------------------------------------ Calm Mind (pb-034)
    // Ref psychic_CalmMind_2.jpg: dimmed arena -> 7 tilted intersecting magenta-pink atomic orbit ribbons + 2 ground rings
    // -> orbits converge into glowing white-pink egg cocoon -> wide DASHED white-pink oval ring + 7 pink diamonds arc!
    calmMind: {
      cast({ follow }) {
        const at = follow?.(); if (!at) return;
        live(0.14, (h, t, dt, g) => {
          const fy = (at.footY ?? (at.y + 22)) + 2;
          g.under?.ellipse(at.x, fy, 30 + 18 * t, 12 + 7 * t).stroke({ color: 0xff54cc, width: 2.5, alpha: 0.72 * t });
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const orbits = [
          { tilt: -0.42, rx: 46, ry: 17, spd: 6.2, ph: 0.0 },
          { tilt: 0.45, rx: 48, ry: 18, spd: -5.8, ph: 1.1 },
          { tilt: 0.08, rx: 52, ry: 15, spd: 6.8, ph: 2.3 },
          { tilt: -0.88, rx: 42, ry: 19, spd: -6.4, ph: 3.4 },
          { tilt: 0.92, rx: 44, ry: 18, spd: 5.5, ph: 4.5 },
          { tilt: -0.18, rx: 38, ry: 22, spd: -7.1, ph: 5.4 }
        ];
        live(1.02, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          const cx = at.x, cy = at.y - 12, fy = (at.footY ?? (at.y + 22)) + 2;
          // Phase 1 (0..0.54s): Swirling intersecting magenta-pink atomic light ribbons + 2 ground rings!
          if (h.age < 0.54) {
            const p = h.age / 0.54;
            const pinch = p > 0.74 ? 1 - ((p - 0.74) / 0.26) * 0.72 : 1;
            const env = p < 0.12 ? p / 0.12 : 1;
            // Ground concentric pink meditation rings.
            baseL.ellipse(cx, fy, 42 * pinch, 15 * pinch).stroke({ color: 0xe848b8, width: 2.4, alpha: 0.75 * env });
            baseL.ellipse(cx, fy, 58 * pinch, 21 * pinch).stroke({ color: 0xff8ce0, width: 1.8, alpha: 0.55 * env });
            px.disc(baseL, cx, cy, 40 * pinch, 0xff58c8, 0.24 * env);
            for (const o of orbits) {
              const cosT = Math.cos(o.tilt), sinT = Math.sin(o.tilt);
              const aStart = o.ph + h.age * o.spd;
              const rx = o.rx * pinch, ry = o.ry * pinch;
              const steps = 16;
              for (let pass = 0; pass < 2; pass++) {
                let first = true;
                for (let s = 0; s <= steps; s++) {
                  const a = aStart + (s / steps) * 4.2;
                  const lx = Math.cos(a) * rx, ly = Math.sin(a) * ry;
                  const px1 = cx + lx * cosT - ly * sinT, py1 = cy + lx * sinT + ly * cosT;
                  if (first) { g.top.moveTo(px1, py1); first = false; } else g.top.lineTo(px1, py1);
                }
                if (pass === 0) g.top.stroke({ color: 0xd62aa4, width: 5.2, alpha: 0.82 * env });
                else g.top.stroke({ color: 0xffb8f0, width: 2.2, alpha: 0.94 * env });
              }
              // Orbiting white sparkle dot along each ribbon.
              const sa = aStart + 4.2;
              const slx = Math.cos(sa) * rx, sly = Math.sin(sa) * ry;
              px.disc(g.top, cx + slx * cosT - sly * sinT, cy + slx * sinT + sly * cosT, 3.4, 0xffffff, 0.96 * env);
            }
          }
          // Phase 2 (0.50..0.76s): Bright white-pink egg-shaped aura cocoon around body!
          if (h.age >= 0.50 && h.age < 0.78) {
            const cp = (h.age - 0.50) / 0.28;
            const ca = cp < 0.25 ? cp / 0.25 : 1 - (cp - 0.25) / 0.75;
            px.disc(baseL, cx, cy, 46, 0xff9ae4, 0.54 * ca);
            g.top.ellipse(cx, cy, 24 + 5 * (1 - ca), 34 + 6 * (1 - ca))
              .fill({ color: 0xffe2f8, alpha: 0.78 * ca })
              .stroke({ color: 0xffffff, width: 4.5, alpha: 0.96 * ca });
            if (cp < 0.4) {
              g.top.ellipse(cx, cy, 18, 26).fill({ color: 0xffffff, alpha: 0.75 * (1 - cp / 0.4) });
            }
          }
          // Phase 3 (0.60..1.02s): Wide DASHED white-pink oval ring expanding out + 7 pink diamonds in overhead semicircle!
          if (h.age >= 0.60) {
            const ep = (h.age - 0.60) / 0.42;
            const ea = ep < 0.15 ? ep / 0.15 : Math.max(0, 1 - (ep - 0.15) / 0.85);
            const rx = 34 + ep * 215, ry = 16 + ep * 96;
            const dashes = 16;
            for (let i = 0; i < dashes; i++) {
              const a0 = (i / dashes) * TAU + 0.06;
              const a1 = a0 + (TAU / dashes) * 0.56;
              const p0x = cx + Math.cos(a0) * rx, p0y = fy - 12 + Math.sin(a0) * ry;
              const p1x = cx + Math.cos((a0 + a1) * 0.5) * rx, p1y = fy - 12 + Math.sin((a0 + a1) * 0.5) * ry;
              const p2x = cx + Math.cos(a1) * rx, p2y = fy - 12 + Math.sin(a1) * ry;
              g.top.moveTo(p0x, p0y).lineTo(p1x, p1y).lineTo(p2x, p2y).stroke({ color: 0xff62cc, width: 5.5, alpha: 0.68 * ea });
              g.top.moveTo(p0x, p0y).lineTo(p1x, p1y).lineTo(p2x, p2y).stroke({ color: 0xfff4fc, width: 2.6, alpha: 0.96 * ea });
            }
            // 7 small pink diamond sparkles rising in a clean semicircle arc over the head!
            if (ep < 0.78) {
              const dp = ep / 0.78;
              const da = dp < 0.2 ? dp / 0.2 : 1 - (dp - 0.2) / 0.8;
              for (let k = 0; k < 7; k++) {
                const ang = Math.PI + (k / 6) * Math.PI;
                const dr = 34 + dp * 24;
                const dx1 = cx + Math.cos(ang) * dr, dy1 = cy - 6 + Math.sin(ang) * (dr * 0.78) - dp * 12;
                const ds = 5.5;
                g.top.poly([dx1, dy1 - ds, dx1 + ds * 0.78, dy1, dx1, dy1 + ds, dx1 - ds * 0.78, dy1])
                  .fill({ color: 0xff5ec8, alpha: 0.95 * da }).stroke({ color: 0xffffff, width: 1.4, alpha: 0.92 * da });
              }
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Cosmic Power (pb-039)
    // Ref psychic_CosmicPower_2.jpg: dark starry night -> overhead rotating 4-arm purple spiral galaxy + white constellation
    // lines & star vertices -> white starbeam shoots into chest -> spiky purple starburst -> large glowing violet orb
    // with dark radial spokes + 2 dark-purple ground rings -> 2 orange '^' (left) & 2 cyan '^' (right) rising chevrons!
    cosmicPower: {
      drawChevron(g, x, y, fillCol, alpha) {
        if (alpha <= 0.02) return;
        const pts = [x - 10, y + 6, x, y - 5, x + 10, y + 6, x + 6, y + 9, x, y + 2, x - 6, y + 9];
        g.top.poly(pts).fill({ color: fillCol, alpha: 0.98 * alpha }).stroke({ color: 0x161420, width: 2.2, alpha: 0.96 * alpha });
      },
      drawFourStar(g, x, y, r, alpha) {
        if (alpha <= 0.02) return;
        const r2 = r * 0.28;
        g.top.poly([x, y - r, x + r2, y - r2, x + r, y, x + r2, y + r2, x, y + r, x - r2, y + r2, x - r, y, x - r2, y - r2])
          .fill({ color: 0xffffff, alpha: 0.98 * alpha });
      },
      cast({ follow }) {
        const at = follow?.(); if (!at) return;
        live(0.14, (h, t, dt, g) => {
          px.disc(g.top, at.x, at.y - 78, 8 + 10 * t, 0xffffff, 0.92 * t);
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const leftNodes = [[-42, -72], [-78, -56], [-104, -30]];
        const rightNodes = [[44, -70], [82, -52], [38, -36], [108, -42]];
        const bgStars = [[-130, -90], [-95, -20], [-65, -105], [75, -102], [128, -82], [115, -12], [-145, 25], [140, 20]];
        live(1.06, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          const cx = at.x, cy = at.y - 10, fy = (at.footY ?? (at.y + 22)) + 2;
          const gx = cx, gy = at.y - 78;
          const skyA = h.age < 0.12 ? h.age / 0.12 : h.age > 0.90 ? (1.06 - h.age) / 0.16 : 1;
          // Twinkling night stars in the dimmed background.
          for (let i = 0; i < bgStars.length; i++) {
            const tw = 0.5 + 0.5 * Math.sin(h.age * 10 + i * 2.1);
            this.drawFourStar(g, cx + bgStars[i][0], cy + bgStars[i][1], 4 + 2.5 * tw, 0.85 * skyA);
          }
          // Rotating 4-arm purple spiral galaxy overhead (0..0.98s).
          if (skyA > 0.02) {
            const gSc = Math.min(1, h.age / 0.12);
            baseL.ellipse(gx, gy, 74 * gSc, 24 * gSc).fill({ color: 0x3b1a7a, alpha: 0.36 * skyA });
            for (let arm = 0; arm < 4; arm++) {
              const baseA = (arm / 4) * TAU + h.age * 2.2;
              for (let pass = 0; pass < 2; pass++) {
                let first = true;
                for (let s = 0; s <= 12; s++) {
                  const u = s / 12;
                  const a = baseA + u * 3.1;
                  const rx = (8 + u * 66) * gSc, ry = (3 + u * 22) * gSc;
                  const px1 = gx + Math.cos(a) * rx, py1 = gy + Math.sin(a) * ry;
                  if (first) { g.top.moveTo(px1, py1); first = false; } else g.top.lineTo(px1, py1);
                }
                if (pass === 0) g.top.stroke({ color: 0x6a2cd8, width: 5.5, alpha: 0.86 * skyA });
                else g.top.stroke({ color: 0xdcb8ff, width: 2.2, alpha: 0.94 * skyA });
              }
            }
            px.disc(g.top, gx, gy, 11 * gSc, 0xd4a8ff, 0.85 * skyA);
            px.disc(g.top, gx, gy, 6.5 * gSc, 0xffffff, 0.98 * skyA);
          }
          // White constellation lines branching left & right (0.12..0.92s).
          if (h.age >= 0.12 && h.age < 0.96) {
            const cp = Math.min(1, (h.age - 0.12) / 0.26);
            const ca = h.age > 0.84 ? (0.96 - h.age) / 0.12 : 1;
            const drawChain = (nodes) => {
              let px0 = gx, py0 = gy;
              for (let i = 0; i < nodes.length; i++) {
                const segP = Math.max(0, Math.min(1, cp * nodes.length - i));
                if (segP <= 0) break;
                const nx = cx + nodes[i][0], ny = at.y + nodes[i][1];
                const ex = px0 + (nx - px0) * segP, ey = py0 + (ny - py0) * segP;
                // Twinkling pixel starlight beads instead of skinny straight wires
                for (let b = 1; b <= 3; b++) {
                  const bu = b / 4;
                  star4(g.add ?? g.top, px0 + (ex - px0) * bu, py0 + (ey - py0) * bu, 3.2, 0xd8c8ff, 0.78 * ca);
                }
                if (segP >= 0.95) this.drawFourStar(g, nx, ny, 7.2, 0.96 * ca);
                px0 = nx; py0 = ny;
              }
            };
            drawChain(leftNodes);
            drawChain(rightNodes);
          }
          // Starlight injection beam from left constellation into caster chest (0.38..0.54s).
          if (h.age >= 0.38 && h.age < 0.54) {
            const bp = (h.age - 0.38) / 0.16;
            const ba = Math.sin(bp * Math.PI);
            const bx0 = cx + leftNodes[1][0], by0 = at.y + leftNodes[1][1];
            g.top.moveTo(bx0, by0).lineTo(cx, cy).stroke({ color: 0x8d48ff, width: 8, alpha: 0.72 * ba });
            g.top.moveTo(bx0, by0).lineTo(cx, cy).stroke({ color: 0xffffff, width: 3.2, alpha: 0.98 * ba });
          }
          // Spiky purple starburst on caster's chest (0.44..0.68s).
          if (h.age >= 0.44 && h.age < 0.68) {
            const sp = (h.age - 0.44) / 0.24;
            const sr = 22 + 12 * Math.sin(sp * Math.PI);
            px.burst(g.top, cx, cy, sr, 10, 0x7428f0, 0xffffff, 0.96, h.seed);
          }
          // Large glowing violet cosmic orb with dark-purple radial spokes + 2 ground rings (0.62..1.05s).
          if (h.age >= 0.62) {
            const op = (h.age - 0.62) / 0.44;
            const oa = op < 0.12 ? op / 0.12 : op > 0.75 ? (1 - op) / 0.25 : 1;
            const rad = op < 0.32 ? 56 : 56 - 16 * ((op - 0.32) / 0.68);
            // 2 dark-purple concentric oval ground rings.
            const gr = 54 + op * 36;
            baseL.ellipse(cx, fy, gr, gr * 0.36).stroke({ color: 0x461c88, width: 4.5, alpha: 0.78 * oa });
            baseL.ellipse(cx, fy, gr * 0.72, gr * 0.26).stroke({ color: 0x9b66f6, width: 2.5, alpha: 0.72 * oa });
            // Translucent lavender sphere + bright lilac rim.
            g.top.circle(cx, cy, rad).fill({ color: 0x8a48f4, alpha: (op < 0.32 ? 0.52 : 0.30) * oa })
              .stroke({ color: 0x3b167a, width: 5, alpha: 0.88 * oa });
            g.top.circle(cx, cy, rad - 2).stroke({ color: 0xdcbcff, width: 2.5, alpha: 0.94 * oa });
            // Dark-violet inward starburst spikes during peak inflation.
            if (op < 0.44) {
              const skA = (1 - op / 0.44) * oa;
              px.burst(g.top, cx, cy, rad * 0.84, 12, 0x3c1478, 0xf8e8ff, 0.94 * skA, h.seed + 3);
            }
            // Rising stat chevrons: 2 orange '^' on left (DEF), 2 cyan '^' on right (SP.DEF).
            const rise = op * 38;
            this.drawChevron(g, cx - 22, cy - 6 - rise, 0xff9a2e, oa);
            this.drawChevron(g, cx - 10, cy - 22 - rise * 1.12, 0xffb248, oa);
            this.drawChevron(g, cx + 12, cy - 18 - rise * 1.08, 0x42dcff, oa);
            this.drawChevron(g, cx + 24, cy - 2 - rise * 0.94, 0x74ecff, oa);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Extrasensory (pb-086)
    // Ref psychic_Extrasensory_2.jpg: dimmed sky -> spinning cyan-pink diamond core above caster -> magenta chain-of-lozenges
    // psychic wave to foe + 7 colorful hollow hex/square shards converging on foe into glowing cyan-violet hex crystal
    // -> white B&W manga HS -> pink ring -> tan dust disc -> 3 concentric expanding geometric heptagon rings + psychic eye!
    extrasensory: {
      drawPolyOutline(g, cx, cy, sides, r, rot, col, w, alpha, fillAlpha = 0) {
        if (alpha <= 0.02 || r < 2) return;
        const pts = [];
        for (let i = 0; i < sides; i++) {
          const a = rot + (i / sides) * TAU;
          pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        if (fillAlpha > 0) g.top.poly(pts).fill({ color: col, alpha: fillAlpha * alpha });
        g.top.poly(pts).stroke({ color: col, width: w, alpha });
      },
      cast({ follow, foe = null, angle = 0, windup = 0.56 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        const tx = tgt ? tgt.x : (at0.x + dir * 300), ty = tgt ? tgt.y : at0.y;
        const shards = [
          { ang: -2.4, dist: 118, sides: 6, col: 0xf4a030 },
          { ang: -1.3, dist: 108, sides: 4, col: 0xf050b8 },
          { ang: -0.4, dist: 122, sides: 6, col: 0x34d8f8 },
          { ang: 0.7,  dist: 112, sides: 6, col: 0xf4a030 },
          { ang: 1.6,  dist: 105, sides: 4, col: 0xa65cf8 },
          { ang: 2.5,  dist: 116, sides: 6, col: 0xf050b8 },
          { ang: 3.1,  dist: 98,  sides: 3, col: 0x34d8f8 }
        ];
        live(windup + 0.08, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const tgtNow = foe?.();
          const ex = tgtNow ? tgtNow.x : tx, ey = tgtNow ? tgtNow.y : ty;
          const cx = at.x + dir * 18, cy = at.y - 36;
          const p = Math.min(1, h.age / windup);
          const coreCol = p > 0.78 ? 0xe864d8 : 0x38d8f8;
          // 1) Spinning cyan-white diamond psychic core with 4 pink corner triangles above-front of caster!
          const rot = h.age * 3.8;
          this.drawPolyOutline(g, cx, cy, 4, 17, rot, coreCol, 3.6, 0.96, 0.25);
          this.drawPolyOutline(g, cx, cy, 4, 10, rot, 0xffffff, 2.2, 0.95, 0.45);
          for (let k = 0; k < 4; k++) {
            const ka = rot + (k * Math.PI) / 2;
            const kx = cx + Math.cos(ka) * 23, ky = cy + Math.sin(ka) * 23;
            this.drawPolyOutline(g, kx, ky, 3, 5.5, ka, 0xff54b8, 2, 0.92, 0.75);
          }
          // 2) Magenta chain-of-lozenges psychic wave stream stretching from core to foe (0.14..1.0)!
          if (p >= 0.14) {
            const reach = Math.min(1, (p - 0.14) / 0.34);
            const sx = cx + dir * 10, sy = cy + 18;
            const dx = ex - sx, dy = (ey - 10) - sy;
            const len = Math.hypot(dx, dy) * reach;
            const segs = Math.max(2, Math.floor(len / 34));
            const wang = Math.atan2(dy, dx);
            const cA = Math.cos(wang), sA = Math.sin(wang);
            for (let s = 0; s < segs; s++) {
              const u0 = s / Math.max(1, segs), u1 = (s + 1) / Math.max(1, segs);
              const um = (u0 + u1) * 0.5;
              const x0 = sx + dx * reach * u0, y0 = sy + dy * reach * u0;
              const x1 = sx + dx * reach * u1, y1 = sy + dy * reach * u1;
              const xm = sx + dx * reach * um, ym = sy + dy * reach * um;
              const amp = 11 + 3 * Math.sin(h.age * 16 + s * 1.4);
              const nx = -sA * amp, ny = cA * amp;
              g.top.poly([x0, y0, xm + nx, ym + ny, x1, y1, xm - nx, ym - ny])
                .fill({ color: 0xc840b8, alpha: 0.20 })
                .stroke({ color: 0xe856cc, width: 2.6, alpha: 0.86 });
            }
          }
          // 3) 7 colorful double-outlined hollow hex/square shards converging onto foe -> locked cyan-violet hex crystal!
          if (p >= 0.16) {
            const conv = Math.min(1, (p - 0.16) / 0.62);
            const ce = conv * conv;
            for (const sh of shards) {
              const dist = sh.dist * (1 - ce);
              const a = sh.ang + conv * 0.65;
              const sx1 = ex + Math.cos(a) * dist, sy1 = (ey - 10) + Math.sin(a) * dist * 0.82;
              const sr = 14 + 6 * (1 - conv * 0.3);
              const sa = Math.min(1, conv * 2.4) * (conv > 0.92 ? 0.55 : 0.94);
              this.drawPolyOutline(g, sx1, sy1, sh.sides, sr, a * 1.4, sh.col, 3.2, sa, 0.16);
              this.drawPolyOutline(g, sx1, sy1, sh.sides, sr * 0.66, a * 1.4, 0xffffff, 1.8, sa * 0.85, 0);
            }
            // Locked cyan-rimmed violet hexagon crystal encasing foe right before impact!
            if (p >= 0.72) {
              const lk = (p - 0.72) / 0.28;
              this.drawPolyOutline(g, ex, ey - 10, 6, 30 - 4 * lk, h.age * 2, 0x38e0ff, 4.2, 0.96, 0.32);
              this.drawPolyOutline(g, ex, ey - 10, 6, 22 - 3 * lk, -h.age * 2, 0xc878ff, 3.2, 0.94, 0.42);
            }
          }
        });
      },
      projectile() {},
      hit({ x, y }) {
        live(0.46, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const cy = y - 10;
          // 1) Compact glowing pink ring (0..0.14s).
          if (h.age < 0.16) {
            const p = h.age / 0.16;
            px.disc(g.top, x, cy, 24 * (1 - p * 0.2), 0xffc8f4, 0.92 * (1 - p * 0.5));
            g.top.circle(x, cy, 26 + 8 * p).stroke({ color: 0xf45ec8, width: 4.5, alpha: 0.96 * (1 - p * 0.4) });
          }
          // 2) Tan/ochre shockwave dust disc on ground (0.06..0.24s).
          if (h.age >= 0.06 && h.age < 0.25) {
            const dp = (h.age - 0.06) / 0.19;
            const da = Math.sin(dp * Math.PI);
            px.disc(baseL, x, cy + 8, 52 + 28 * dp, 0xa89274, 0.62 * da);
          }
          // 3) 3 expanding concentric heptagon/hexagon geometric rings (gold, magenta, white) + central psychic eye!
          if (h.age >= 0.10) {
            const gp = (h.age - 0.10) / 0.36;
            const ga = Math.max(0, 1 - gp);
            this.drawPolyOutline(g, x, cy, 7, 34 + gp * 76, gp * 0.7, 0xe8b858, 3.6, 0.92 * ga, 0);
            this.drawPolyOutline(g, x, cy, 6, 28 + gp * 60, -gp * 0.9, 0xf264d2, 3.2, 0.94 * ga, 0.12);
            this.drawPolyOutline(g, x, cy, 6, 20 + gp * 42, gp * 0.5, 0xffffff, 2.4, 0.96 * ga, 0);
            // Mystical psychic eye flash in center (ref 2403-2503ms)!
            if (gp < 0.65) {
              const ea = Math.sin((gp / 0.65) * Math.PI);
              g.top.ellipse(x, cy, 18, 9).fill({ color: 0xffffff, alpha: 0.94 * ea }).stroke({ color: 0x9240d8, width: 2.4, alpha: 0.94 * ea });
              px.disc(g.top, x, cy, 5.5, 0x7c2ce0, 0.95 * ea);
            }
          }
        });
        for (let i = 0; i < 14; i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'px', x, y: y - 10, vx: Math.cos(a) * (110 + rand() * 130), vy: Math.sin(a) * (90 + rand() * 100),
            vz: 70, gravity: 240, size: 5.5, size1: 2.5, stops: [[0, [255, 240, 255], 0.98], [0.5, [240, 96, 212], 0.92], [1, [124, 52, 224], 0]], add: false, life: 0.4 });
        }
      }
    },

    // ==================================================================
    // PSYCHIC BATCH P2 (pb-114, pb-118, pb-129, pb-142, pb-164, pb-180)
    // ==================================================================

    // ------------------------------------------------------------------ Freezing Glare (pb-114)
    // Ref psychic_FreezingGlare_2.jpg & _3.jpg: dimmed sky -> bright white-blue eye glint + deep purple almond EYE SIGIL
    // beneath foe -> black HS -> sustained pulsing violet-white laser beam -> rising purple crystal cluster encasing foe
    // -> bright white flash -> translucent blue rectangular ice block + lingering purple starburst crack!
    freezingGlare: {
      drawEyeSigil(g, ex, ey, sc, alpha) {
        if (alpha <= 0.02 || sc <= 0.05) return;
        const rx = 56 * sc, ry = 22 * sc;
        const pts = [];
        for (let i = 0; i <= 12; i++) {
          const u = i / 12;
          const x = ex - rx + u * rx * 2;
          const y = ey - Math.sin(u * Math.PI) * ry;
          pts.push(x, y);
        }
        for (let i = 12; i >= 0; i--) {
          const u = i / 12;
          const x = ex - rx + u * rx * 2;
          const y = ey + Math.sin(u * Math.PI) * ry;
          pts.push(x, y);
        }
        g.poly(pts).fill({ color: 0x3b1668, alpha: 0.88 * alpha }).stroke({ color: 0x9b52f6, width: 3.2, alpha: 0.96 * alpha });
        // Inner pupil ring & tiny lash ticks.
        g.ellipse(ex, ey, rx * 0.42, ry * 0.56).stroke({ color: 0xc898ff, width: 2.2, alpha: 0.86 * alpha });
        for (let k = -2; k <= 2; k++) {
          const lx = ex + k * rx * 0.28, ly = ey - Math.sin((0.5 + k * 0.14) * Math.PI) * ry;
          g.moveTo(lx, ly).lineTo(lx + k * 3, ly - 7 * sc).stroke({ color: 0x2a0e4c, width: 2.4, alpha: 0.88 * alpha });
        }
      },
      cast({ follow, foe = null, angle = 0, windup = 0.34 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        const tx = tgt ? tgt.x : (at0.x + dir * 300), ty = tgt ? tgt.y : at0.y;
        this._st = { dir, tx, ty };
        this._beamStarted = false;
        live(windup + 0.06, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const tn = foe?.();
          const ex = tn ? tn.x : tx, ey = tn ? (tn.footY ?? (tn.y + 20)) : (ty + 20);
          const p = Math.min(1, h.age / windup);
          // 1) Growing white-blue 4-point eye glint star at caster's face!
          const gx = at.x + dir * 16, gy = at.y - 24;
          const gr = 10 + 18 * p;
          px.disc(g.top, gx, gy, gr * 0.72, 0x90d4ff, 0.56 * p);
          g.top.poly([gx, gy - gr, gx + gr * 0.24, gy - gr * 0.24, gx + gr, gy, gx + gr * 0.24, gy + gr * 0.24,
            gx, gy + gr, gx - gr * 0.24, gy + gr * 0.24, gx - gr, gy, gx - gr * 0.24, gy - gr * 0.24])
            .fill({ color: 0xf4fcff, alpha: 0.98 });
          // 2) Purple almond eye sigil materializing beneath foe!
          if (p >= 0.25) {
            const ep = Math.min(1, (p - 0.25) / 0.45);
            this.drawEyeSigil(g.under ?? g.top, ex, ey, 0.4 + 0.6 * ep, ep);
          }
        });
      },
      release({ follow, foe = null }) {
        if (this._beamStarted) return;
        this._beamStarted = true;
        const at0 = follow?.(); if (!at0) return;
        const st = this._st ?? { dir: 1, tx: at0.x + 300, ty: at0.y };
        const dir = st.dir;
        const spires = [
          { ox: -34, h: 42, w: 14 }, { ox: -18, h: 64, w: 16 }, { ox: 0, h: 74, w: 18 },
          { ox: 20, h: 60, w: 16 }, { ox: 36, h: 38, w: 13 }
        ];
        live(0.96, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const tn = foe?.();
          const ex = tn ? tn.x : st.tx, ey = tn ? tn.y : st.ty;
          const efy = tn ? (tn.footY ?? (tn.y + 20)) : (st.ty + 20);
          const baseL = g.under ?? g.top;
          const sx = at.x + dir * 16, sy = at.y - 24;
          const beamEnd = 0.54;
          // Phase 1 (0..0.54s): Sustained pulsing eye laser beam + purple eye sigil + rising purple crystal cluster!
          if (h.age < beamEnd) {
            const bp = h.age / beamEnd;
            this.drawEyeSigil(baseL, ex, efy, 1.0, 0.95);
            const pulse = 1 + 0.14 * Math.sin(h.age * 48);
            const wOut = 20 * pulse, wMid = 13 * pulse, wIn = 6.5 * pulse;
            g.top.moveTo(sx, sy).lineTo(ex, ey - 10).stroke({ color: 0x6a26d8, width: wOut, alpha: 0.78 });
            g.top.moveTo(sx, sy).lineTo(ex, ey - 10).stroke({ color: 0xb874ff, width: wMid, alpha: 0.94 });
            g.top.moveTo(sx, sy).lineTo(ex, ey - 10).stroke({ color: 0xffffff, width: wIn, alpha: 0.99 });
            px.disc(g.top, sx, sy, 12 * pulse, 0xe8f4ff, 0.92);
            px.disc(g.top, ex, ey - 10, 22 * pulse, 0xd8a8ff, 0.85);
            px.disc(g.top, ex, ey - 10, 12 * pulse, 0xffffff, 0.96);
            // Expanding pale-lavender ground rings during beam!
            if (h.age >= 0.14) {
              const rp = ((h.age - 0.14) * 2.6) % 1;
              baseL.ellipse(ex, efy, 34 + rp * 54, 13 + rp * 22).stroke({ color: 0xd8b4ff, width: 3, alpha: (1 - rp) * 0.85 });
            }
            // Jagged purple crystal spires rising around foe!
            if (h.age >= 0.12) {
              const grow = Math.min(1, (h.age - 0.12) / 0.28);
              for (const sp of spires) {
                const ch = sp.h * grow;
                const bx = ex + sp.ox, by = efy + 2;
                g.top.poly([bx - sp.w * 0.5, by, bx - sp.w * 0.32, by - ch * 0.72, bx, by - ch, bx + sp.w * 0.35, by - ch * 0.68, bx + sp.w * 0.5, by])
                  .fill({ color: 0x6c32c8, alpha: 0.82 }).stroke({ color: 0x260c4e, width: 2.2, alpha: 0.94 });
                g.top.poly([bx - sp.w * 0.18, by - 4, bx, by - ch * 0.9, bx + sp.w * 0.16, by - ch * 0.5, bx + sp.w * 0.08, by - 4])
                  .fill({ color: 0xd4a8ff, alpha: 0.68 });
              }
            }
          } else {
            // Phase 2 (0.54..0.96s): Purple radial starburst crack on floor + shatter flash -> translucent blue ice cube encasing foe!
            const post = (h.age - beamEnd) / (0.96 - beamEnd);
            const fade = post > 0.78 ? (1 - post) / 0.22 : 1;
            // Purple starburst crack scar on ground!
            baseL.ellipse(ex, efy, 62, 22).fill({ color: 0x4c2484, alpha: 0.78 * fade });
            for (let k = 0; k < 10; k++) {
              const a = (k / 10) * TAU + 0.18;
              const rx = 56 + (k % 2) * 16, ry = 20 + (k % 2) * 7;
              baseL.moveTo(ex, efy).lineTo(ex + Math.cos(a) * rx, efy + Math.sin(a) * ry)
                .stroke({ color: 0x1a0836, width: 2.4, alpha: 0.88 * fade });
            }
            if (post < 0.22) {
              const fp = post / 0.22;
              px.disc(g.top, ex, ey - 14, 48 * (1 - fp * 0.3), 0xffffff, 0.94 * (1 - fp));
              px.burst(g.top, ex, ey - 14, 54 * (0.7 + 0.4 * fp), 10, 0xa874ff, 0xffffff, 0.92 * (1 - fp), h.seed);
            } else {
              // Translucent faceted blue rectangular ice block encasing foe + corner ice chips!
              const iw = 52, ih = 64;
              const bx = ex - iw * 0.5, by = efy - ih + 4;
              g.top.poly([bx, by + 10, bx + 10, by, bx + iw - 10, by, bx + iw, by + 10, bx + iw, by + ih, bx, by + ih])
                .fill({ color: 0x74d8ff, alpha: 0.54 * fade }).stroke({ color: 0x165284, width: 2.6, alpha: 0.92 * fade });
              g.top.poly([bx + 8, by + 3, bx + iw - 8, by + 3, bx + iw - 4, by + 12, bx + 4, by + 12])
                .fill({ color: 0xe8fbff, alpha: 0.82 * fade });
              g.top.moveTo(bx + 8, by + 16).lineTo(bx + iw - 14, by + ih - 12).stroke({ color: 0xffffff, width: 3, alpha: 0.72 * fade });
              // Small ice shards around base.
              for (const [cx1, cy1, cr] of [[-26, 2, 7], [-14, 6, 5], [24, 3, 6]]) {
                g.top.poly([ex + cx1 - cr, efy + cy1, ex + cx1, efy + cy1 - cr * 1.1, ex + cx1 + cr, efy + cy1, ex + cx1, efy + cy1 + cr * 0.5])
                  .fill({ color: 0xc2f2ff, alpha: 0.9 * fade }).stroke({ color: 0x266898, width: 1.6, alpha: 0.85 * fade });
              }
            }
          }
        });
      },
      projectile() {},
      hit({ x, y }) {
        live(0.24, (h, t, dt, g) => {
          px.burst(g.top, x, y - 12, 34 * (0.8 + 0.3 * t), 8, 0xa864ff, 0xffffff, 0.92 * (1 - t), h.seed);
        });
      }
    },

    // ------------------------------------------------------------------ Future Sight (pb-118)
    // Ref psychic_FutureSight_3.jpg: caster head wisp -> swirling overhead white-pink concentric halo rings & tapered
    // violet inverted vortex funnel over foe -> winged white psychic lance plunges straight down -> black B&W HS
    // -> towering pure-white pillar of light with pink-violet rim + expanding white-pink ground rings!
    futureSight: {
      cast({ follow, foe = null, angle = 0, windup = 0.56 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        const tx = tgt ? tgt.x : (at0.x + dir * 300), ty = tgt ? tgt.y : at0.y;
        this._st = { tx, ty };
        live(windup + 0.08, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const tn = foe?.();
          const ex = tn ? tn.x : tx, ey = tn ? tn.y : ty;
          const p = Math.min(1, h.age / windup);
          // 1) Brief pale white-violet foresight flame rising off caster's head (0..0.32)!
          if (p < 0.34) {
            const wp = p / 0.34;
            const wa = Math.sin(wp * Math.PI);
            px.disc(g.top, at.x, at.y - 34 - wp * 32, 16 * (1 - wp * 0.35), 0xe0b4ff, 0.72 * wa);
            px.disc(g.top, at.x, at.y - 36 - wp * 34, 9 * (1 - wp * 0.3), 0xffffff, 0.96 * wa);
          }
          // 2) Overhead swirling white-pink halo rings + tapered inverted violet vortex funnel over foe (0.12..1.0)!
          if (p >= 0.12) {
            const fp = Math.min(1, (p - 0.12) / 0.25);
            const hy = ey - 102;
            const wob = Math.sin(h.age * 20) * 3;
            px.disc(g.top, ex, hy, 42 * fp, 0xe8b8ff, 0.36 * fp);
            for (let r = 0; r < 3; r++) {
              const rx = (22 + r * 14) * fp, ry = (7 + r * 4.5) * fp;
              g.top.ellipse(ex, hy, rx, ry).stroke({ color: r === 0 ? 0xffffff : 0xf4c4ff, width: 3.4 - r * 0.7, alpha: (0.96 - r * 0.16) * fp });
            }
            if (p < 0.80) {
              // Inverted swirling tornado funnel pointing down toward foe!
              const segs = 6;
              for (let s = 0; s < segs; s++) {
                const u = s / segs;
                const sy1 = hy + 10 + u * 64;
                const rad = (24 * (1 - u * 0.82)) * fp;
                const sx1 = ex + Math.sin(h.age * 16 + s * 1.4) * (5 * (1 - u * 0.4));
                g.top.ellipse(sx1, sy1, rad, Math.max(2.5, rad * 0.34))
                  .fill({ color: 0xd8a8ff, alpha: 0.38 * fp })
                  .stroke({ color: 0xfef4ff, width: 2.2, alpha: 0.88 * fp });
              }
            } else {
              // Winged white psychic lance plunging straight downward into foe (ref 5122ms)!
              const dp = (p - 0.80) / 0.20;
              const tipY = hy + 30 + dp * 78;
              const tailY = tipY - 58;
              // Winged cross-fins near upper lance.
              const wy = tailY + 18;
              g.top.poly([ex, wy - 8, ex - 28, wy - 20, ex - 18, wy + 4, ex, wy + 8, ex + 18, wy + 4, ex + 28, wy - 20])
                .fill({ color: 0xffffff, alpha: 0.96 }).stroke({ color: 0xb878f8, width: 2.4, alpha: 0.94 });
              // Sharp descending lance body.
              g.top.poly([ex - 10, tailY, ex + 10, tailY, ex + 5, tipY - 16, ex, tipY, ex - 5, tipY - 16])
                .fill({ color: 0xf8f0ff, alpha: 0.98 }).stroke({ color: 0x9c56e8, width: 2.8, alpha: 0.96 });
              g.top.poly([ex - 4, tailY + 4, ex + 4, tailY + 4, ex, tipY - 6]).fill({ color: 0xffffff, alpha: 0.99 });
            }
          }
        });
      },
      projectile() {},
      hit({ x, y, groundY }) {
        const fy = groundY ?? (y + 20);
        live(0.46, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const fade = Math.max(0, 1 - t);
          const hy = y - 102;
          // Towering pure-white pillar of light with pink-violet outer aura (ref 5361-5653ms)!
          const pw = 48 * (1 - t * 0.62);
          const topY = hy;
          const botY = fy + 4 - (t > 0.55 ? (t - 0.55) / 0.45 * 44 : 0);
          if (pw > 3 && botY > topY) {
            g.top.poly([x - pw * 0.72, topY, x + pw * 0.72, topY, x + pw * 0.85, botY, x - pw * 0.85, botY])
              .fill({ color: 0xe498ff, alpha: 0.48 * fade });
            g.top.poly([x - pw * 0.46, topY, x + pw * 0.46, topY, x + pw * 0.54, botY, x - pw * 0.54, botY])
              .fill({ color: 0xffffff, alpha: 0.96 * fade });
          }
          // Overhead halo lingering & fading cleanly.
          g.top.ellipse(x, hy, 44 * (1 + t * 0.25), 14 * (1 + t * 0.25)).stroke({ color: 0xf6ccff, width: 3, alpha: 0.85 * fade });
          g.top.ellipse(x, hy, 26, 8).stroke({ color: 0xffffff, width: 2.2, alpha: 0.92 * fade });
          // Expanding concentric white-pink ground shockwave rings!
          for (let r = 0; r < 2; r++) {
            const rr = 32 + t * (92 + r * 32);
            baseL.ellipse(x, fy, rr, rr * 0.42).stroke({ color: r === 0 ? 0xffffff : 0xe498ff, width: 3.6 - r, alpha: 0.92 * fade });
          }
        });
      }
    },

    // ------------------------------------------------------------------ Healing Wish (pb-129)
    // Ref psychic_HealingWish_2.jpg: horizontal pink ribbon flash + rosy sparkle gather -> angled pink double doors
    // visibly swing open around visible glowing caster (glow behind on g.under!), then visibly swing closed & dissolve
    // into pink-white sparkles & mist -> BIG vivid dark-outlined glossy magenta heart rises high with golden stars (NO bubble)!
    healingWish: {
      drawHeart(g, hx, hy, sc, alpha) {
        if (alpha <= 0.02 || sc <= 0.05) return;
        const r = 24 * sc;
        const pts = [];
        for (let i = 0; i <= 24; i++) {
          const u = (i / 24) * TAU;
          const x = 16 * Math.pow(Math.sin(u), 3);
          const y = -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u));
          pts.push(hx + (x / 16) * r, hy + (y / 16) * r);
        }
        g.top.poly(pts).fill({ color: 0xe8247c, alpha: 0.99 * alpha }).stroke({ color: 0x26081c, width: 3.4, alpha: 0.99 * alpha });
        // Rich glossy highlight lobe + crisp white specular dot!
        px.disc(g.top, hx - r * 0.34, hy - r * 0.24, r * 0.28, 0xff94cc, 0.94 * alpha);
        px.disc(g.top, hx - r * 0.42, hy - r * 0.34, r * 0.15, 0xffffff, 0.99 * alpha);
      },
      cast({ follow }) {
        const at = follow?.(); if (!at) return;
        live(0.18, (h, t, dt, g) => {
          const cx = at.x, cy = at.y - 14;
          const baseL = g.under ?? g.top;
          // Horizontal pink ribbon flash (ref 958ms) + rosy sparkle gather!
          const rw = 58 * Math.sin(t * Math.PI);
          if (rw > 4) {
            g.top.moveTo(cx - rw, cy).lineTo(cx + rw, cy).stroke({ color: 0xf4469c, width: 6 * (1 - t * 0.5), alpha: 0.92 });
            g.top.moveTo(cx - rw * 0.8, cy).lineTo(cx + rw * 0.8, cy).stroke({ color: 0xfff0fa, width: 2.6, alpha: 0.96 });
          }
          px.disc(baseL, cx, cy, 32 + 12 * t, 0xff9ed6, 0.42 * t);
          for (let i = 0; i < 6; i++) {
            const a = h.age * 11 + (i / 6) * TAU;
            const r = 40 * (1 - t * 0.45);
            px.disc(g.top, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.72, 3.8, 0xff8ed0, 0.95 * t);
          }
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const starOffsets = [[-34, -14], [36, -10], [-24, 20], [28, 18], [0, -30], [20, -26]];
        let dissolved = false;
        live(0.98, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          const cx = at.x, cy = at.y - 16, fy = (at.footY ?? (at.y + 20)) + 2;
          // Phase 1 (0..0.78s): Animated pink double doors: start narrow -> swing OPEN wide -> swing CLOSED -> dissolve in pink mist & sparkles!
          if (h.age < 0.82) {
            let openAmt;
            if (h.age < 0.18) openAmt = h.age / 0.18;
            else if (h.age < 0.54) openAmt = 1;
            else openAmt = Math.max(0, 1 - (h.age - 0.54) / 0.24);
            const da = h.age > 0.68 ? Math.max(0, (0.82 - h.age) / 0.14) : 1;
            const sep = 4 + openAmt * 26;
            const dw = 22 * (0.55 + 0.45 * openAmt), dh = 52;
            const skew = openAmt * 7;
            // Luminous white-pink doorway backdrop drawn on baseL (BEHIND caster so caster stays clearly visible!).
            baseL.rect(cx - sep - 4, cy - dh * 0.5, (sep + 4) * 2, dh).fill({ color: 0xffeef8, alpha: 0.72 * da * (0.4 + 0.6 * openAmt) });
            baseL.ellipse(cx, fy, 34 + 14 * openAmt, 12 + 5 * openAmt).fill({ color: 0xffb8e4, alpha: 0.45 * da });
            // Left & right angled perspective pink double doors (with crisp white inner panel frames).
            for (const side of [-1, 1]) {
              const xIn = cx + side * sep;
              const xOut = xIn + side * dw;
              const yTop = cy - dh * 0.5, yBot = cy + dh * 0.5;
              g.top.poly([xIn, yTop, xOut, yTop - skew, xOut, yBot + skew, xIn, yBot])
                .fill({ color: 0xee4c9c, alpha: 0.94 * da }).stroke({ color: 0x5c103a, width: 2.6, alpha: 0.96 * da });
              const mxIn = xIn + side * 4, mxOut = xOut - side * 4;
              g.top.poly([mxIn, yTop + 5, mxOut, yTop - skew + 5, mxOut, yBot + skew - 5, mxIn, yBot - 5])
                .stroke({ color: 0xfff0fa, width: 2.2, alpha: 0.94 * da });
            }
            if (h.age >= 0.62 && !dissolved) {
              dissolved = true;
              for (let k = 0; k < 18; k++) {
                const a = rand() * TAU;
                spawnP({ shape: 'px', x: cx + (rand() - 0.5) * 42, y: cy + (rand() - 0.5) * 34,
                  vx: Math.cos(a) * (45 + rand() * 65), vy: -22 - rand() * 65, vz: 55, gravity: 85,
                  size: 5.5, size1: 2, stops: [[0, [255, 255, 255], 0.98], [0.5, [255, 134, 206], 0.94], [1, [232, 54, 148], 0]], add: true, life: 0.38 });
              }
            }
          }
          // Lingering soft pink ground mist during sacrifice aftermath (ref 2018ms)!
          if (h.age >= 0.66) {
            const mp = (h.age - 0.66) / 0.32;
            const ma = Math.sin(mp * Math.PI);
            px.puff(baseL, cx - 10, fy - 4, 24 + 10 * mp, 0xffbce4, 0.52 * ma);
            px.puff(baseL, cx + 12, fy - 2, 20 + 8 * mp, 0xffe4f6, 0.48 * ma);
          }
          // Phase 2 (0.22..0.98s): BIG vivid dark-outlined glossy magenta heart rising HIGH (1.7x body height) + twinkling gold stars (NO circular bubble)!
          if (h.age >= 0.22) {
            const hp = (h.age - 0.22) / 0.76;
            const rise = Math.min(1, hp / 0.46);
            const re = 1 - Math.pow(1 - rise, 2);
            const hx = cx, hy = cy - 18 - re * 78;
            const hSc = 0.52 + 0.66 * Math.min(1, hp / 0.34);
            const ha = hp > 0.88 ? (1 - hp) / 0.12 : 1;
            this.drawHeart(g, hx, hy, hSc, ha);
            // 6 crisp golden 4-point star sparkles twinkling cleanly around the vivid heart!
            for (let i = 0; i < starOffsets.length; i++) {
              const tw = 0.48 + 0.52 * Math.sin(h.age * 16 + i * 1.9);
              const sx = hx + starOffsets[i][0] * (0.7 + 0.32 * rise), sy = hy + starOffsets[i][1] * (0.7 + 0.32 * rise);
              const sr = 8 * tw;
              g.top.poly([sx, sy - sr, sx + sr * 0.28, sy - sr * 0.28, sx + sr, sy, sx + sr * 0.28, sy + sr * 0.28,
                sx, sy + sr, sx - sr * 0.28, sy + sr * 0.28, sx - sr, sy, sx - sr * 0.28, sy - sr * 0.28])
                .fill({ color: 0xffe84a, alpha: 0.98 * ha }).stroke({ color: 0xb87612, width: 1.2, alpha: 0.85 * ha });
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Hypnosis (pb-142)
    // Ref psychic_Hypnosis_2.jpg: caster stands rooted -> staggered stream of 6-7 concentric horizontal magenta-purple
    // hypnotic oval ripples (aspect ~2.3:1) expanding from feet & leaning progressively toward foe with soft lavender mist!
    hypnosis: {
      cast({ follow, foe = null, angle = 0 }) {
        const at = follow?.(); if (!at) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        this._st = { dir, dist: tgt ? Math.hypot(tgt.x - at.x, tgt.y - at.y) : 300 };
      },
      release({ follow, foe = null, angle = 0 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = this._st?.dir ?? (Math.cos(angle) >= 0 ? 1 : -1);
        const tn0 = foe?.();
        const span = tn0 ? Math.min(340, Math.hypot(tn0.x - at0.x, tn0.y - at0.y) + 26) : (this._st?.dist ?? 300);
        const ringCount = 7;
        live(0.98, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          const fx = at.x, fy = (at.footY ?? (at.y + 20)) + 2;
          const masterFade = t > 0.80 ? Math.max(0, (1 - t) / 0.20) : Math.min(1, t / 0.08);
          // Soft translucent lavender mist pool sweeping forward toward foe.
          const mistReach = Math.min(1, t / 0.55);
          baseL.ellipse(fx + dir * (span * 0.34 * mistReach), fy + 10 * mistReach, 54 + span * 0.44 * mistReach, 26 + span * 0.18 * mistReach)
            .fill({ color: 0xd8a8ff, alpha: 0.24 * masterFade });
          // Staggered concentric hypnotic oval ripples leaning progressively toward foe!
          for (let i = 0; i < ringCount; i++) {
            const born = i * 0.105;
            if (h.age < born) continue;
            const rp = Math.min(1, (h.age - born) / 0.72);
            const ra = (rp < 0.12 ? rp / 0.12 : 1 - rp * 0.38) * masterFade;
            if (ra <= 0.03) continue;
            // Center drifts progressively down-right toward foe as the oval expands (signature PB tilted-stack look!).
            const cx = fx + dir * (span * 0.46 * rp);
            const cy = fy + 18 * rp;
            const rx = 24 + span * 0.56 * rp;
            const ry = rx * 0.43;
            baseL.ellipse(cx, cy, rx, ry).stroke({ color: 0xc032e8, width: 5.5, alpha: 0.56 * ra });
            baseL.ellipse(cx, cy, rx, ry).stroke({ color: 0xf8a6ff, width: 2.8, alpha: 0.96 * ra });
          }
        });
      }
    },

    // ------------------------------------------------------------------ Light Screen (pb-164)
    // Ref psychic_LightScreen_3.jpg: 4 translucent icy-blue/white hex prism plates fly inward -> bright white-cyan body
    // flash halo -> persistent ring of 8 pale-cyan/white honeycomb hex plates hugging caster's sides & lower perimeter!
    lightScreen: {
      drawIceHex(g, cx, cy, r, alpha, bright = 0) {
        if (alpha <= 0.02 || r < 2) return;
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
          pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.08);
        }
        g.poly(pts)
          .fill({ color: bright > 0.3 ? 0xf2fcff : 0xcaf4ff, alpha: (0.58 + 0.32 * bright) * alpha })
          .stroke({ color: 0xffffff, width: 2.2, alpha: 0.94 * alpha });
      },
      cast({ follow }) {
        const at = follow?.(); if (!at) return;
        const incoming = [[-64, -56], [68, -50], [-70, 20], [66, 26]];
        live(0.18, (h, t, dt, g) => {
          const atNow = follow?.() ?? at;
          const e = t * t;
          for (const [ox, oy] of incoming) {
            const hx = atNow.x + ox * (1 - e * 0.62), hy = atNow.y - 12 + oy * (1 - e * 0.62);
            this.drawIceHex(g.top, hx, hy, 12, Math.min(1, t * 2.5), 0.25);
          }
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        // 8 honeycomb hex plates wrapping caster's sides & lower arc (leaving center face readable, ref 1028-1516ms)!
        const ringTiles = [
          [-32, -26], [-38, -4], [-32, 18], [-12, 26], [12, 26], [32, 18], [38, -4], [32, -26]
        ];
        live(0.98, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          const cx = at.x, cy = at.y - 14;
          const fade = t > 0.84 ? Math.max(0, (1 - t) / 0.16) : 1;
          // Phase 1 (0..0.30s): Bright white-cyan fusion flash halo enveloping caster!
          if (h.age < 0.32) {
            const fp = h.age / 0.32;
            const fa = Math.sin(fp * Math.PI);
            px.disc(baseL, cx, cy, 48, 0xb8eeff, 0.62 * fa);
            px.disc(baseL, cx, cy, 34, 0xffffff, 0.82 * fa);
            g.top.circle(cx, cy, 24 + 26 * fp).stroke({ color: 0xffffff, width: 3.5, alpha: 0.86 * (1 - fp) });
          }
          // Phase 2 (0.12..0.98s): Body-hugging honeycomb ring of translucent icy-blue/white hex plates!
          if (h.age >= 0.12) {
            const settle = Math.min(1, (h.age - 0.12) / 0.14);
            const breathe = 0.5 + 0.5 * Math.sin(h.age * 9);
            const sc = 1.25 - 0.25 * settle;
            px.disc(baseL, cx, cy, 42, 0xc8f4ff, (0.24 + 0.10 * breathe) * fade);
            for (let i = 0; i < ringTiles.length; i++) {
              const [ox, oy] = ringTiles[i];
              const pulse = 0.5 + 0.5 * Math.sin(h.age * 8 + i * 0.9);
              const layer = oy < 8 ? baseL : g.top;
              this.drawIceHex(layer, cx + ox * sc, cy + oy * sc, 13.5, (0.78 + 0.20 * pulse) * fade, 0.2 + 0.35 * pulse);
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Mirror Coat (pb-180)
    // Ref psychic_MirrorCoat_2.jpg & _3.jpg: dimmed sky -> crouched behind immediate 14-cell multicolored stained-glass
    // honeycomb mirror wall -> soft iridescent bloom + large faceted magenta crystal lance -> black B&W HS
    // -> HUGE razor-sharp 12-point white-core magenta starburst explosion + lingering horizontal faceted crystal + pink sparkles!
    mirrorCoat: {
      drawGlassCell(g, cx, cy, r, col, flash, alpha) {
        if (alpha <= 0.02) return;
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
          pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.06);
        }
        g.top.poly(pts).fill({ color: col, alpha: 0.92 * alpha })
          .stroke({ color: 0x361c46, width: 2.2, alpha: 0.96 * alpha });
        if (flash > 0.05) {
          g.top.poly(pts).fill({ color: 0xfff0fc, alpha: 0.68 * flash * alpha });
        }
        px.disc(g.top, cx - r * 0.25, cy - r * 0.28, r * 0.28, 0xffffff, 0.88 * alpha);
      },
      drawSpikyStarburst(g, cx, cy, rOut, rIn, spikes, rot, alpha) {
        if (alpha <= 0.02 || rOut < 4) return;
        const buildPts = (ro, ri) => {
          const pts = [];
          for (let i = 0; i < spikes * 2; i++) {
            const a = rot + (i * Math.PI) / spikes;
            const jitter = i % 2 === 0 ? (0.86 + 0.24 * Math.sin(i * 2.7)) : 1;
            const r = (i % 2 === 0 ? ro : ri) * jitter;
            pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          }
          return pts;
        };
        g.top.poly(buildPts(rOut + 6, rIn + 4)).fill({ color: 0x2c0632, alpha: 0.96 * alpha });
        g.top.poly(buildPts(rOut, rIn)).fill({ color: 0xf446cc, alpha: 0.98 * alpha });
        g.top.poly(buildPts(rOut * 0.66, rIn * 0.72)).fill({ color: 0xffd2f8, alpha: 0.96 * alpha });
        g.top.poly(buildPts(rOut * 0.42, rIn * 0.5)).fill({ color: 0xffffff, alpha: 0.99 * alpha });
      },
      cast({ follow, foe = null, angle = 0, windup = 0.52 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        const tx = tgt ? tgt.x : (at0.x + dir * 300), ty = tgt ? tgt.y : at0.y;
        this._st = { dir, tx, ty };
        const palette = [0xf468c8, 0x74ccff, 0xc848bc, 0xa290ff, 0xf2eefc, 0xeb5ec0, 0x6ac0f8];
        const cells = [];
        let idx = 0;
        for (let col = 0; col < 3; col++) {
          const rows = col === 1 ? 5 : 4;
          for (let row = 0; row < rows; row++) {
            cells.push({
              ox: col * 14,
              oy: (row - (rows - 1) * 0.5) * 16.5,
              col: palette[idx++ % palette.length]
            });
          }
        }
        // Wall lingers slightly through impact (0.82s total) and fades cleanly!
        live(windup + 0.34, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const tn = foe?.();
          const ex = tn ? tn.x : tx, ey = tn ? tn.y : ty;
          const p = Math.min(1, h.age / windup);
          const wx = at.x + dir * 34, wy = at.y - 16;
          const wallFade = h.age > windup + 0.14 ? Math.max(0, 1 - (h.age - (windup + 0.14)) / 0.20) : 1;
          const flash = (p > 0.68 && h.age <= windup + 0.14) ? Math.sin(Math.min(1, (p - 0.68) / 0.32) * Math.PI * 0.8) : 0;
          // Soft iridescent additive bloom (NO opaque white disc!).
          if (flash > 0.05 && g.add) {
            g.add.circle(wx + dir * 12, wy, 72 * flash + 26).fill({ color: 0xffa6e8, alpha: 0.24 * flash * wallFade });
            g.add.circle(wx + dir * 12, wy, 44 * flash + 14).fill({ color: 0xffffff, alpha: 0.32 * flash * wallFade });
          }
          for (const c of cells) {
            this.drawGlassCell(g, wx + dir * c.ox, wy + c.oy, 9.2, c.col, flash, 0.96 * wallFade);
          }
          if (p < 0.78) {
            const spx = wx + dir * 22, spy = wy + Math.sin(h.age * 36) * 6;
            px.burst(g.top, spx, spy, 18 + 6 * Math.sin(h.age * 42), 6, 0x90e8ff, 0xffffff, 0.94, Math.floor(h.age * 24));
          }
          // Large faceted magenta crystal lance shooting from mirror wall into foe (0.76..1.0)!
          if (p >= 0.76 && h.age <= windup + 0.06) {
            const lp = Math.min(1, (p - 0.76) / 0.24);
            const lx0 = wx + dir * 24, ly0 = wy;
            const lx1 = lx0 + (ex - lx0) * lp, ly1 = ly0 + (ey - 12 - ly0) * lp;
            const ang = Math.atan2(ey - 12 - ly0, ex - lx0);
            const nx = -Math.sin(ang) * 18, ny = Math.cos(ang) * 18;
            const bx = lx1 - Math.cos(ang) * 84, by = ly1 - Math.sin(ang) * 84;
            g.top.poly([lx1, ly1, bx + nx, by + ny, bx - Math.cos(ang) * 24, by - Math.sin(ang) * 24, bx - nx, by - ny])
              .fill({ color: 0xec48ca, alpha: 0.98 }).stroke({ color: 0x3a083a, width: 2.8, alpha: 0.98 });
            g.top.poly([lx1, ly1, bx + nx * 0.45, by + ny * 0.45, bx - nx * 0.45, by - ny * 0.45])
              .fill({ color: 0xfff0fc, alpha: 0.98 });
          }
        });
      },
      projectile() {},
      hit({ x, y }) {
        const dir = this._st?.dir ?? 1;
        live(0.48, (h, t, dt, g) => {
          const cy = y - 14;
          // 1) HUGE razor-sharp 12-point white-core & neon-magenta starburst explosion holding across impact (ref 1655-1855ms)!
          if (t < 0.70) {
            const sp = t / 0.70;
            const sf = sp < 0.14 ? sp / 0.14 : sp > 0.74 ? (1 - sp) / 0.26 : 1;
            const rOut = 72 + 26 * sp, rIn = 18 + 6 * sp;
            this.drawSpikyStarburst(g, x, cy, rOut, rIn, 12, sp * 0.32, sf);
            g.top.circle(x, cy, 34 + 54 * sp).stroke({ color: 0xff8ce8, width: 3.5, alpha: 0.72 * sf });
          }
          // 2) Clean faceted horizontal-angled magenta crystal spear lingering briefly across target (ref 2005-2108ms)!
          if (t >= 0.56) {
            const ip = (t - 0.56) / 0.44;
            const ia = 1 - ip;
            const x0 = x - dir * 52, y0 = cy + 8;
            const x1 = x + dir * 24, y1 = cy - 6;
            const ang = Math.atan2(y1 - y0, x1 - x0);
            const nx = -Math.sin(ang) * 11, ny = Math.cos(ang) * 11;
            const xm = (x0 + x1) * 0.54, ym = (y0 + y1) * 0.54;
            g.top.poly([x0, y0, xm + nx, ym + ny, x1, y1, xm - nx, ym - ny])
              .fill({ color: 0xec50cc, alpha: 0.94 * ia }).stroke({ color: 0x3e0a3c, width: 2.4, alpha: 0.94 * ia });
            g.top.moveTo(x0 + dir * 10, y0 - 2).lineTo(x1 - dir * 6, y1 + 1).stroke({ color: 0xfff0fc, width: 3, alpha: 0.96 * ia });
          }
        });
        for (let i = 0; i < 16; i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'px', x, y: y - 14, vx: Math.cos(a) * (115 + rand() * 140), vy: Math.sin(a) * (95 + rand() * 115),
            vz: 65, gravity: 220, size: 5.5, size1: 2.2, stops: [[0, [255, 245, 255], 0.98], [0.5, [248, 86, 212], 0.94], [1, [146, 36, 178], 0]], add: true, life: 0.42 });
        }
      }
    },

    // ==================================================================
    // PSYCHIC BATCH P3 (pb-212, pb-213, pb-214, pb-215, pb-226, pb-228, pb-324)
    // ==================================================================

    // ------------------------------------------------------------------ Psychic (pb-212)
    // Ref psychic_Psychic_2.jpg: outstretched arm with white glint -> 3 white concentric lock-on rings under foe ->
    // real airZ telekinetic levitation inside spinning pink-white bubble + brown dust lift mark -> slam straight down
    // with bright white impact orb + vertical pink-white flash column + expanding white & pink ground rings & dust crater!
    psychic: {
      cast({ follow, foe = null, angle = 0, windup = 0.20 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        const tx = tgt ? tgt.x : (at0.x + dir * 300), ty = tgt ? tgt.y : at0.y;
        const aimedFootY=tgt?.footY??ty+20;
        this._st = { dir, tx, ty };
        live(windup + 0.06, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const ex=tx, efy=aimedFootY;
          const baseL = g.under ?? g.top;
          // White hand glint in front of outstretched arm!
          const gx = at.x + dir * 24, gy = at.y - 16;
          px.disc(g.top, gx, gy, 8 + 4 * Math.sin(t * Math.PI), 0xffffff, 0.96);
          px.disc(g.top, gx, gy, 14, 0xf4a8ff, 0.52);
          // The mark stays on the aimed patch of ground even if the target dodges.
          const sc = 0.75 + 0.25 * Math.min(1, t * 2.2);
          for (let r = 0; r < 3; r++) {
            const rad = (20 + r * 14) * sc;
            baseL.ellipse(ex, efy, rad,rad*.35).stroke({ color: r===1?0xd999ff:0xfff0e1, width: 2, alpha: 0.76 - r * 0.13 });
          }
        });
      },
      release({ follow, foe = null }) {
        const st = this._st ?? { dir: 1, tx: 600, ty: 360 };
        const tn0 = foe?.();
        const fx0 = tn0 ? tn0.x : st.tx;
        const fy0 = tn0 ? (tn0.footY ?? (tn0.y + 20)) : (st.ty + 20);
        live(0.92, (h, t, dt, g) => {
          const tn = foe?.();
          const baseL = g.under ?? g.top;
          const ex = tn ? tn.x : fx0;
          const ey = tn ? tn.y : (fy0 - 20);
          if(tn && tn.tkHeld && bindTarget(g,tn,h.age,true)){h.bound=true;return;}
          if(h.bound || !tn?.tkHeld)return;
          // Phase 1 (0..0.48s): Levitation phase! Real foe sprite rises in airZ wrapped in glowing pink-white psychic orb!
          if (h.age < 0.48) {
            const p = h.age / 0.48;
            // Fading white ground lift rings + brown lift dust mark directly under levitating foe!
            if (h.age < 0.16) {
              const rf = 1 - h.age / 0.16;
              baseL.circle(fx0, fy0 - 8, 30 + h.age * 70).stroke({ color: 0xffffff, width: 2.6, alpha: 0.86 * rf });
              baseL.circle(fx0, fy0 - 8, 20 + h.age * 50).stroke({ color: 0xf4b4ff, width: 2.2, alpha: 0.76 * rf });
            }
            baseL.ellipse(fx0, fy0 + 2, 18, 7).fill({ color: 0x7c6648, alpha: 0.56 * (1 - p * 0.3) });
            // Glowing pink-white psychic containment sphere with 3 swirling white orbital arcs around levitating foe!
            const r = 34 + 3 * Math.sin(h.age * 24);
            g.top.circle(ex, ey - 8, r).fill({ color: 0xf8c8ff, alpha: 0.36 }).stroke({ color: 0xffffff, width: 3.6, alpha: 0.95 });
            g.top.circle(ex, ey - 8, r + 4).stroke({ color: 0xea78f4, width: 2.4, alpha: 0.65 });
            for (let k = 0; k < 3; k++) {
              const a0 = h.age * 11 + k * 2.1;
              const ax0 = ex + Math.cos(a0) * (r * 0.84), ay0 = (ey - 8) + Math.sin(a0) * (r * 0.56);
              g.top.moveTo(ax0, ay0);
              for (let s = 1; s <= 6; s++) {
                const a = a0 + s * 0.32;
                g.top.lineTo(ex + Math.cos(a) * (r * 0.84), (ey - 8) + Math.sin(a) * (r * 0.56));
              }
              g.top.stroke({ color: 0xffffff, width: 2.4, alpha: 0.92 });
            }
            for (let m = 0; m < 4; m++) {
              const ma = h.age * 7 + m * 1.57;
              px.disc(g.top, ex + Math.cos(ma) * (r + 8), (ey - 8) + Math.sin(ma) * (r + 4), 3.2, 0xff8ce8, 0.92);
            }
          } else {
            // Phase 2 (0.48..0.92s): Slam into floor! Blazing white impact orb + vertical pink-white flash column -> expanding rings & brown crater!
            const sp = (h.age - 0.48) / 0.44;
            const sf = Math.max(0, 1 - sp);
            // Brown dust crater under slammed foe!
            baseL.ellipse(fx0, fy0 + 2, 28 + 14 * Math.min(1, sp * 2), 11 + 5 * Math.min(1, sp * 2)).fill({ color: 0x765e42, alpha: 0.68 * sf });
            // Blazing white slam orb & soft vertical violet-white light shaft (0.48..0.72s)!
            if (sp < 0.62) {
              const op = sp / 0.62;
              const oa = op < 0.2 ? 1 : 1 - (op - 0.2) / 0.8;
              const cw = 36 * (1 - op * 0.45);
              g.top.poly([fx0 - cw, fy0 - 115, fx0 + cw, fy0 - 115, fx0 + cw * 1.25, fy0 + 4, fx0 - cw * 1.25, fy0 + 4])
                .fill({ color: 0xf4a8ff, alpha: 0.44 * oa });
              px.disc(g.top, fx0, fy0 - 14, 38 * (1 - op * 0.2), 0xf8c4ff, 0.72 * oa);
              px.disc(g.top, fx0, fy0 - 14, 28 * (1 - op * 0.2), 0xffffff, 0.98 * oa);
            }
            // 2 expanding concentric white & pink shockwave ground rings!
            if (sp >= 0.16) {
              const rp = (sp - 0.16) / 0.84;
              const ra = Math.max(0, 1 - rp);
              baseL.ellipse(fx0, fy0, 28 + rp * 82, 12 + rp * 34).stroke({ color: 0xffffff, width: 3.8, alpha: 0.96 * ra });
              baseL.ellipse(fx0, fy0, 18 + rp * 64, 8 + rp * 26).stroke({ color: 0xf47ce8, width: 3.0, alpha: 0.92 * ra });
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Psychic Fangs (pb-213)
    // Ref psychic_PsychicFangs_2.jpg: elevated purple-pink hover aura + trailing pink echo rings while 3 vertically
    // stacked glowing pink hex orbs stay on foe until arrival -> billowing magenta lunge shroud + launch thrust ring
    // + open-jaw anticipation -> bright white-pink bite flash + translucent glowing purple-blue jaws tracking foe + pink sparks!
    psychicFangs: {
      drawJaw(g, cx, cy, openGap, scale, alpha) {
        if (alpha <= 0.02) return;
        const w = 44 * scale, h = 23 * scale;
        const gap = openGap * scale;
        // Upper translucent glowing purple-blue jaw dome + bright magenta energy rim + 5 sharp white fangs pointing DOWN!
        const uy = cy - gap;
        g.top.poly([cx - w, uy, cx - w * 0.78, uy - h * 0.92, cx - w * 0.25, uy - h * 1.15, cx + w * 0.32, uy - h * 1.12, cx + w * 0.82, uy - h * 0.85, cx + w, uy])
          .fill({ color: 0x6a48cc, alpha: 0.68 * alpha }).stroke({ color: 0xf470dc, width: 3.2, alpha: 0.96 * alpha });
        g.top.poly([cx - w * 0.84, uy, cx - w * 0.60, uy - h * 0.50, cx + w * 0.60, uy - h * 0.50, cx + w * 0.84, uy])
          .fill({ color: 0xf068cc, alpha: 0.62 * alpha });
        for (let i = 0; i < 5; i++) {
          const tx = cx - w * 0.72 + (i / 4) * (w * 1.44);
          const tw = w * 0.16, th = 14 * scale;
          g.top.poly([tx - tw, uy - 1, tx + tw, uy - 1, tx, uy + th])
            .fill({ color: 0xfafcff, alpha: 0.98 * alpha }).stroke({ color: 0x2a1454, width: 1.8, alpha: 0.94 * alpha });
        }
        // Lower translucent glowing purple-blue jaw dome + bright magenta energy rim + 5 sharp white fangs pointing UP!
        const ly = cy + gap;
        g.top.poly([cx - w, ly, cx - w * 0.78, ly + h * 0.88, cx - w * 0.25, ly + h * 1.08, cx + w * 0.32, ly + h * 1.05, cx + w * 0.82, ly + h * 0.82, cx + w, ly])
          .fill({ color: 0x583ab8, alpha: 0.68 * alpha }).stroke({ color: 0xf470dc, width: 3.2, alpha: 0.96 * alpha });
        g.top.poly([cx - w * 0.84, ly, cx - w * 0.60, ly + h * 0.46, cx + w * 0.60, ly + h * 0.46, cx + w * 0.84, ly])
          .fill({ color: 0xe258c0, alpha: 0.60 * alpha });
        for (let i = 0; i < 5; i++) {
          const tx = cx - w * 0.62 + (i / 4) * (w * 1.24);
          const tw = w * 0.15, th = 13 * scale;
          g.top.poly([tx - tw, ly + 1, tx + tw, ly + 1, tx, ly - th])
            .fill({ color: 0xfafcff, alpha: 0.98 * alpha }).stroke({ color: 0x2a1454, width: 1.8, alpha: 0.94 * alpha });
        }
      },
      cast({ follow, foe = null, angle = 0, windup = 0.34 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        const tx = tgt ? tgt.x : (at0.x + dir * 300), ty = tgt ? tgt.y : at0.y;
        this._st = { dir, sx: at0.x, sy: at0.y, tx, ty, foe, bitten: false };
        // Keep 3-hex bite marker alive all the way until bite contact!
        live(windup + 0.28, (h, t, dt, g) => {
          if (this._st?.bitten) { h.age = h.life; return; }
          const at = follow?.() ?? at0;
          const tn = foe?.();
          const ex = tn ? tn.x : tx, ey = tn ? tn.y : ty;
          const baseL = g.under ?? g.top;
          const p = Math.min(1, h.age / windup);
          // 1) Soft swirling pink-magenta aura shroud + hollow purple echo ring around hovering caster!
          if (h.age < windup + 0.02) {
            baseL.ellipse(at.x, at.y - 20, 32 + 10 * p, 24 + 8 * p).fill({ color: 0xe258c6, alpha: 0.28 });
            baseL.ellipse(at.x - dir * 16, at.y - 16, 22 + 8 * p, 16 + 6 * p).fill({ color: 0xc23ca8, alpha: 0.22 });
            g.top.ellipse(at.x - dir * (22 + 16 * p), at.y - 18, 18, 12).stroke({ color: 0xf068d0, width: 2.8, alpha: 0.86 });
            g.top.ellipse(at.x, at.y - 20, 30 + 6 * p, 24 + 4 * p).stroke({ color: 0xf88ae0, width: 2.4, alpha: 0.72 });
          }
          // 2) 3 vertically stacked glowing pink hexagonal orbs directly in front of foe!
          const mx = ex - dir * 36;
          for (let k = -1; k <= 1; k++) {
            const my = ey - 14 + k * 22;
            const pts = [];
            for (let i = 0; i < 6; i++) {
              const a = (i * Math.PI) / 3;
              pts.push(mx + Math.cos(a) * 11.5, my + Math.sin(a) * 11.5);
            }
            g.top.poly(pts).fill({ color: 0xf460cc, alpha: 0.90 }).stroke({ color: 0xffe4fa, width: 2.2, alpha: 0.96 });
          }
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = this._st?.dir ?? 1;
        const sx = at0.x, sy = at0.y;
        const mist = [];
        let lastMist = -1;
        // Elevated lunge wrapped in billowing pink mist + hollow pink launch ring; jaws ONLY manifest right at final approach!
        live(0.32, (h, t, dt, g) => {
          const at = follow?.();
          const baseL = g.under ?? g.top;
          const fa = 1 - t;
          // Subtle brown takeoff dust & expanding hollow magenta launch ring (NO white snowball trail!).
          baseL.ellipse(sx - dir * 8, sy + 8, 16 + 8 * t, 9 + 4 * t).fill({ color: 0x8e7454, alpha: 0.34 * fa });
          baseL.ellipse(sx, sy - 14, 16 + 34 * t, 22 + 16 * t).stroke({ color: 0xea58c8, width: 3.0, alpha: 0.82 * fa });
          if (at && !this._st?.bitten && h.age - lastMist >= 0.03) {
            lastMist = h.age;
            mist.push({ x: at.x - dir * 14, y: at.y - 16, born: h.age });
          }
          for (const m of mist) {
            const ma = Math.max(0, 1 - (h.age - m.born) / 0.24);
            if (ma > 0.04) {
              const rx = 24 + 12 * (1 - ma), ry = 16 + 8 * (1 - ma);
              baseL.ellipse(m.x, m.y, rx, ry).fill({ color: 0xe652c4, alpha: 0.24 * ma });
              baseL.ellipse(m.x, m.y, rx * 0.65, ry * 0.65).fill({ color: 0xf484dc, alpha: 0.18 * ma });
            }
          }
          if (at && !this._st?.bitten) {
            const tn = this._st?.foe?.();
            const dist = tn ? Math.abs(tn.x - at.x) : 999;
            // Manifest wide-open translucent glowing jaws framing target on final approach (ref 3809ms)!
            if (dist <= 115) {
              const jx = tn ? (tn.x - dir * 8) : (at.x + dir * 24);
              const jy = tn ? (tn.y - 14) : (at.y - 14);
              this.drawJaw(g, jx, jy, 24, 0.98, 0.90);
            }
          }
        });
      },
      hit({ x, y }) {
        if (this._st) this._st.bitten = true;
        const foeFn = this._st?.foe ?? null;
        live(0.38, (h, t, dt, g) => {
          const tn = foeFn?.();
          const tx = tn ? tn.x : x, ty = tn ? tn.y : y;
          const baseL = g.under ?? g.top;
          const cy = ty - 14;
          // Subtle soft translucent white-pink contact flash keeping jaws & both fighters 100% crisp and legible (ref 3904ms, NO opaque disc!).
          if (h.age < 0.09) {
            const fp = h.age / 0.09;
            const fa = 1 - fp;
            if (g.add && flashPeak > 0) {
              g.add.rect(tx - 640, cy - 420, 1280, 840).fill({ color: 0xffeef8, alpha: 0.26 * fa * flashPeak });
            }
            // 3 crisp white '>' barrier shatter chevrons!
            for (let k = -1; k <= 1; k++) {
              const cx1 = tx - 26 + fp * 14, cy1 = cy + k * 18;
              g.top.moveTo(cx1 - 8, cy1 - 6).lineTo(cx1 + 4, cy1).lineTo(cx1 - 8, cy1 + 6).stroke({ color: 0xffffff, width: 3.2, alpha: 0.96 * fa });
            }
          }
          // Translucent glowing purple-blue jaws clamping tightly on target with pink oval shockwave!
          const openGap = h.age < 0.05 ? (22 * (1 - h.age / 0.05)) : 3;
          const jawA = t > 0.72 ? (1 - t) / 0.28 : 1;
          baseL.ellipse(tx, cy + 16, 48 + 22 * t, 18 + 8 * t).stroke({ color: 0xf468d4, width: 3.4, alpha: 0.92 * jawA });
          this.drawJaw(g, tx, cy, openGap, 1.04, jawA);
        });
        for (let i = 0; i < 20; i++) {
          const a = rand() * TAU;
          spawnP({ shape: 'px', x, y: y - 14, vx: Math.cos(a) * (120 + rand() * 145), vy: Math.sin(a) * (95 + rand() * 115),
            vz: 70, gravity: 230, size: 5.5, size1: 2.2, stops: [[0, [255, 240, 255], 0.98], [0.5, [246, 86, 212], 0.95], [1, [108, 44, 186], 0]], add: true, life: 0.4 });
        }
      }
    },

    // ------------------------------------------------------------------ Psycho Cut (pb-214)
    // Ref psychic_PsychoCut_2.jpg: dimmed sky -> 8-wedge dark-blue radial fan under caster + 5 glowing willow-leaf
    // cyan-white crescent blades floating in an arc behind/above caster (4 medium + 1 huge top blade) -> blades 1-4
    // launch horizontally sticking as crossed blades on foe -> huge 5th blade rises & cleaves diagonally -> black HS!
    psychoCut: {
      drawBlade(g, bx, by, ang, len, wid, alpha) {
        if (alpha <= 0.02) return;
        if(ink(g,'back-cut',.30,bx,by,0xc5ebff,len/50,ang+.95,alpha))return;
          const c = Math.cos(ang), s = Math.sin(ang);
        const nx = -s, ny = c;
        const pts = [
          bx - c * len * 0.55, by - s * len * 0.55,
          bx + nx * wid, by + ny * wid,
          bx + c * len * 0.55, by + s * len * 0.55,
          bx - nx * wid * 0.35, by - ny * wid * 0.35
        ];
        g.top.poly(pts).fill({ color: 0x3894f6, alpha: 0.96 * alpha }).stroke({ color: 0x102c66, width: 2.2, alpha: 0.96 * alpha });
        g.top.moveTo(bx - c * len * 0.45 + nx * wid * 0.4, by - s * len * 0.45 + ny * wid * 0.4)
          .lineTo(bx + c * len * 0.48, by + s * len * 0.48)
          .stroke({ color: 0xf0fcff, width: Math.max(2.2, wid * 0.36), alpha: 0.98 * alpha });
      },
      cast({ follow, foe = null, angle = 0, windup = 0.32 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        const tx = tgt ? tgt.x : (at0.x + dir * 300), ty = tgt ? tgt.y : at0.y;
        // 5 blades arrayed in an arc behind/above caster (idx 0..3 medium, idx 4 HUGE top blade)!
        const slots = [
          { ox: -44, oy: 4, len: 34, wid: 7 },
          { ox: -40, oy: -20, len: 36, wid: 7.5 },
          { ox: -28, oy: -42, len: 38, wid: 8 },
          { ox: -8, oy: -58, len: 40, wid: 8.5 },
          { ox: 12, oy: -74, len: 62, wid: 12 }
        ];
        this._st = { dir, tx, ty, slots, shotIdx: 0, launched: 0, stuck: 0 };
        live(windup + 0.86, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          const fy = (at.footY ?? (at.y + 20)) + 2;
          const fanA = t > 0.80 ? (1 - t) / 0.20 : Math.min(1, h.age / 0.08);
          // 1) 8-wedge dark-blue radial ground fan pattern beneath caster (ref 2863-3610ms)!
          for (let w = 0; w < 8; w++) {
            const a0 = (w / 8) * TAU + 0.1;
            const a1 = a0 + 0.34;
            const rx = 68, ry = 28;
            baseL.poly([at.x, fy, at.x + Math.cos(a0) * rx, fy + Math.sin(a0) * ry, at.x + Math.cos(a1) * rx, fy + Math.sin(a1) * ry])
              .fill({ color: 0x22467c, alpha: 0.62 * fanA });
          }
          // 2) Remaining un-launched floating crescent blades hovering in an arc behind/above caster!
          for (let i = this._st.launched; i < slots.length; i++) {
            const appearAt = i * 0.055;
            if (h.age < appearAt) continue;
            const sl = slots[i];
            const wob = Math.sin(h.age * 10 + i * 1.3) * 3;
            const isBig = i === 4;
            // Big 5th blade rises high & turns vertical right before launching!
            const lift5 = (isBig && this._st.launched >= 4) ? 26 : 0;
            const ang = (isBig && this._st.launched >= 4) ? (-Math.PI * 0.5) : (dir > 0 ? 0.18 : Math.PI - 0.18);
            this.drawBlade(g, at.x + dir * sl.ox, at.y + sl.oy - lift5 + wob, ang, sl.len, sl.wid, 0.96 * Math.min(1, (h.age - appearAt) / 0.07));
          }
        });
      },
      projectile({ follow, life = 0.6 }) {
        const st = this._st;
        const idx = st ? st.shotIdx++ : 0;
        if (st) st.launched = Math.max(st.launched, idx + 1);
        const isBig = idx === 4;
        const len = isBig ? 68 : 40, wid = isBig ? 13 : 8;
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          const d = st?.dir ?? 1;
          // 5th giant blade dives steeply downward-diagonal into foe; blades 1-4 fly crisp horizontal!
          const ang = isBig ? (d > 0 ? 0.42 : Math.PI - 0.42) : (d > 0 ? 0 : Math.PI);
          const yOff = isBig ? (-64 * Math.max(0, 1 - h.age / 0.16)) : -10;
          g.top.moveTo(at.x - Math.cos(ang) * 44, at.y + yOff - Math.sin(ang) * 44)
            .lineTo(at.x, at.y + yOff).stroke({ color: 0x74ccff, width: isBig ? 12 : 6, alpha: 0.56 });
          this.drawBlade(g, at.x, at.y + yOff, ang, len, wid, 0.99);
        });
      },
      hit({ x, y, final = false }) {
        const st = this._st;
        const count = st ? ++st.stuck : 1;
        const dir = st?.dir ?? 1;
        live(final ? 0.38 : 0.14, (h, t, dt, g) => {
          const fade = Math.max(0, 1 - t);
          // Crisp cyan-white spark burst + crossed embedded cyan blades stuck on target (ref 3710-4410ms)!
          if (t < 0.35) {
            px.burst(g.top, x, y, (final ? 54 : 32) * (0.8 + 0.3 * t), final ? 10 : 6, 0x4cb8ff, 0xffffff, 0.96 * (1 - t / 0.35), h.seed);
          }
          const blades = final ? 2 : 1;
          const angles = final ? [-0.65, 0.72] : [count % 2 ? -0.65 : 0.72];
          for (let b = 0; b < blades; b++) {
            this.drawBlade(g, x, y, angles[b] * dir, final ? 61 : 44, final ? 10 : 7, 0.95 * fade);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Psyshock (pb-215)
    // Ref psychic_Psyshock_2.jpg: 5 elongated pink-magenta diamond crystal shards sprout in a peacock-tail fan behind caster
    // -> shards fire sequentially horizontally across to foe -> embed into a glowing spiky pink crystal cluster on foe
    // -> brief pause -> white B&W HS + 8-petal spiky pink-white crystal flower explosion!
    psyshock: {
      drawShard(g, sx, sy, ang, len, wid, alpha) {
        if (alpha <= 0.02) return;
        const c = Math.cos(ang), s = Math.sin(ang);
        const nx = -s, ny = c;
        const pts = [
          sx - c * len * 0.42, sy - s * len * 0.42,
          sx + nx * wid, sy + ny * wid,
          sx + c * len * 0.58, sy + s * len * 0.58,
          sx - nx * wid, sy - ny * wid
        ];
        g.top.poly(pts).fill({ color: 0xe848b8, alpha: 0.96 * alpha }).stroke({ color: 0x4e0c42, width: 2.2, alpha: 0.96 * alpha });
        g.top.poly([sx - c * len * 0.25, sy - s * len * 0.25, sx + nx * wid * 0.5, sy + ny * wid * 0.5, sx + c * len * 0.48, sy + s * len * 0.48])
          .fill({ color: 0xffd0f4, alpha: 0.94 * alpha });
      },
      cast({ follow, foe = null, angle = 0, windup = 0.30 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        const tgt = foe?.();
        const tx = tgt ? tgt.x : (at0.x + dir * 300), ty = tgt ? tgt.y : at0.y;
        // 5 pink diamond crystal shards fanned behind caster like a peacock tail (ref 1774-1857ms)!
        const fan = [
          { ang: -2.55, r: 38 }, { ang: -2.10, r: 44 }, { ang: -1.60, r: 46 }, { ang: -1.10, r: 44 }, { ang: -0.65, r: 38 }
        ];
        this._st = { dir, tx, ty, fan, shotIdx: 0, launched: 0, embedded: 0 };
        live(windup + 0.54, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          const fa = h.age > windup + 0.38 ? Math.max(0, 1 - (h.age - (windup + 0.38)) / 0.16) : 1;
          px.disc(baseL, at.x, at.y - 14, 34, 0xf296e8, 0.28 * fa);
          for (let i = this._st.launched; i < fan.length; i++) {
            const born = i * 0.045;
            if (h.age < born) continue;
            const sc = Math.min(1, (h.age - born) / 0.08);
            const f = fan[i];
            const a = dir > 0 ? f.ang : (Math.PI - f.ang);
            const sx = at.x + Math.cos(a) * f.r * sc, sy = at.y - 12 + Math.sin(a) * f.r * sc;
            this.drawShard(g, sx, sy, a, 34 * sc, 7 * sc, 0.96 * fa);
          }
        });
      },
      projectile({ follow, life = 0.6 }) {
        const st = this._st;
        const idx = st ? st.shotIdx++ : 0;
        if (st) st.launched = Math.min(5, Math.max(st.launched, idx + 2));
        const isDet = idx === 3;
        const pts = [];
        live(life, (h, t, dt, g) => {
          const at = follow?.(); if (!at) { h.age = h.life; return; }
          if (isDet) return; // Final shot detonates the embedded crystal cluster with white B&W HS!
          const d = st?.dir ?? 1;
          // High downward-sweeping arc from the overhead peacock halo into the target (ref 1959-2362ms)!
          const u = Math.min(1, h.age / 0.16);
          const arcY = -56 * (1 - u) - Math.sin(u * Math.PI) * 26;
          const bx = at.x, by = at.y + arcY;
          pts.push({ x: bx, y: by, born: h.age });
          while (pts.length > 0 && h.age - pts[0].born > 0.11) pts.shift();
          let ang = d > 0 ? 0.24 : Math.PI - 0.24;
          if (pts.length >= 2) {
            const p0 = pts[0], p1 = pts[pts.length - 1];
            ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);
            for (let i = 1; i < pts.length; i++) {
              const a = Math.max(0, 1 - (h.age - pts[i].born) / 0.11);
              g.top.moveTo(pts[i - 1].x, pts[i - 1].y).lineTo(pts[i].x, pts[i].y).stroke({ color: 0xe848b8, width: 11 * a, alpha: 0.72 * a });
              g.top.moveTo(pts[i - 1].x, pts[i - 1].y).lineTo(pts[i].x, pts[i].y).stroke({ color: 0xffd8f8, width: 4.5 * a, alpha: 0.94 * a });
            }
          }
          this.drawShard(g, bx, by, ang, 56, 10.5, 0.99);
        });
      },
      hit({ x, y, final = false }) {
        const st = this._st;
        if (!final) {
          const cnt = st ? ++st.embedded : 1;
          // Spiky pink crystal cluster sticking out of target and building until detonation (ref 2159-2703ms)!
          live(0.46, (h, t, dt, g) => {
            const fa = t > 0.82 ? (1 - t) / 0.18 : 1;
            px.disc(g.top, x, y - 12, 26, 0xf678dc, 0.36 * fa);
            for (let k = 0; k < Math.min(5, cnt + 1); k++) {
              const a = -2.4 + k * 0.95;
              this.drawShard(g, x + Math.cos(a) * 14, y - 12 + Math.sin(a) * 10, a, 28, 6.5, 0.95 * fa);
            }
          });
        } else {
          // Simultaneous detonation after white B&W HS: 8-petal spiky pink-white crystal flower explosion (ref 2909-3015ms)!
          live(0.42, (h, t, dt, g) => {
            const fade = Math.max(0, 1 - t);
            const spread = 16 + t * 52;
            px.disc(g.top, x, y - 12, 34 * (1 - t * 0.4), 0xffffff, 0.92 * fade);
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * TAU + 0.25;
              this.drawShard(g, x + Math.cos(a) * spread, y - 12 + Math.sin(a) * spread * 0.85, a, 38 * (1 - t * 0.2), 8.5, 0.98 * fade);
            }
          });
          for (let i = 0; i < 16; i++) {
            const a = rand() * TAU;
            spawnP({ shape: 'px', x, y: y - 12, vx: Math.cos(a) * (115 + rand() * 130), vy: Math.sin(a) * (95 + rand() * 110),
              vz: 65, gravity: 240, size: 5.5, size1: 2.2, stops: [[0, [255, 240, 255], 0.98], [0.5, [242, 78, 194], 0.94], [1, [120, 24, 110], 0]], add: false, life: 0.4 });
          }
        }
      }
    },

    // ------------------------------------------------------------------ Reflect (pb-226)
    // Ref psychic_Reflect_2.jpg: immediate upright CREAM-GOLD HOURGLASS / DOUBLE-D SHIELD WALL right in front of caster
    // (warm pale-gold glow behind it) -> fades to golden outline -> snaps into body-hugging ring of 8 translucent PURE-WHITE hexes!
    reflect: {
      drawWhiteHex(g, cx, cy, r, alpha) {
        if (alpha <= 0.02) return;
        const pts = [];
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI * 0.5 + (i * Math.PI) / 3;
          pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.08);
        }
        g.poly(pts).fill({ color: 0xf8f8ff, alpha: 0.68 * alpha }).stroke({ color: 0xffffff, width: 2.2, alpha: 0.96 * alpha });
      },
      cast({ follow, angle = 0 }) {
        const at = follow?.(); if (!at) return;
        this._st = { dir: Math.cos(angle) >= 0 ? 1 : -1 };
      },
      release({ follow, angle = 0 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = this._st?.dir ?? (Math.cos(angle) >= 0 ? 1 : -1);
        const ringTiles = [
          [-32, -26], [-38, -4], [-32, 18], [-12, 26], [12, 26], [32, 18], [38, -4], [32, -26]
        ];
        live(0.98, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const baseL = g.under ?? g.top;
          const cx = at.x, cy = at.y - 14;
          // Phase 1 (0..0.48s): Upright cream-gold hourglass / double-D shield wall directly in front of caster (ref 424-922ms)!
          if (h.age < 0.48) {
            const wp = h.age / 0.48;
            const wx = cx + dir * 26;
            const outlineOnly = wp > 0.78;
            const wa = outlineOnly ? Math.max(0, 1 - (wp - 0.78) / 0.22) : 1;
            // Warm pale-gold glow behind wall at 0.16..0.38s!
            if (wp > 0.22 && wp < 0.78) {
              const ga = Math.sin(((wp - 0.22) / 0.56) * Math.PI);
              px.disc(baseL, wx, cy, 46, 0xfff2c2, 0.52 * ga);
            }
            // Build double-D hourglass polygon (flat vertical edge facing caster, two rounded lobes facing foe pinched at waist!).
            const pts = [wx, cy - 42];
            // Upper lobe arc
            for (let i = 0; i <= 7; i++) {
              const a = -Math.PI * 0.5 + (i / 7) * Math.PI;
              pts.push(wx + dir * (4 + Math.cos(a) * 28), (cy - 22) + Math.sin(a) * 20);
            }
            // Pinched waist -> lower lobe arc
            for (let i = 0; i <= 7; i++) {
              const a = -Math.PI * 0.5 + (i / 7) * Math.PI;
              pts.push(wx + dir * (4 + Math.cos(a) * 26), (cy + 20) + Math.sin(a) * 20);
            }
            pts.push(wx, cy + 40);
            if (!outlineOnly) {
              g.top.poly(pts).fill({ color: 0xf6e6b4, alpha: 0.90 * wa }).stroke({ color: 0x947028, width: 3.0, alpha: 0.96 * wa });
              // Crisp inner bright-white vertical specular strip facing caster!
              g.top.moveTo(wx + dir * 2, cy - 38).lineTo(wx + dir * 2, cy + 38).stroke({ color: 0xffffff, width: 3.5, alpha: 0.96 * wa });
            } else {
              g.top.poly(pts).stroke({ color: 0xc29a44, width: 3.0, alpha: 0.94 * wa });
            }
          } else {
            // Phase 2 (0.48..0.98s): Body-hugging honeycomb ring of 8 translucent PURE-WHITE glowing hexagons (ref 1022-1459ms)!
            const rp = (h.age - 0.48) / 0.50;
            const fa = rp > 0.84 ? (1 - rp) / 0.16 : 1;
            const breathe = 0.5 + 0.5 * Math.sin(h.age * 9);
            px.disc(baseL, cx, cy, 40, 0xffffff, (0.28 + 0.12 * breathe) * fa);
            for (let i = 0; i < ringTiles.length; i++) {
              const [ox, oy] = ringTiles[i];
              const layer = oy < 8 ? baseL : g.top;
              this.drawWhiteHex(layer, cx + ox, cy + oy, 13.5, (0.82 + 0.16 * breathe) * fa);
            }
          }
        });
      }
    },

    // ------------------------------------------------------------------ Rest (pb-228)
    // Ref psychic_Rest_2.jpg: caster tips 90 degrees horizontally onto back sleeping -> crisp dark-outlined pixel white
    // 'Z' letters stack upward (1 -> 2 -> 3 -> 4) -> soft white healing cloud puff + rising white sparkles off body!
    rest: {
      drawPixelZ(g, zx, zy, sc, alpha) {
        if (alpha <= 0.02 || sc <= 0.1) return;
        const w = 13 * sc, h = 13 * sc;
        const segs = [
          [zx - w * 0.5, zy - h * 0.5, zx + w * 0.5, zy - h * 0.5],
          [zx + w * 0.45, zy - h * 0.45, zx - w * 0.45, zy + h * 0.45],
          [zx - w * 0.5, zy + h * 0.5, zx + w * 0.5, zy + h * 0.5]
        ];
        for (const [x0, y0, x1, y1] of segs) {
          g.top.moveTo(x0, y0).lineTo(x1, y1).stroke({ color: 0x181c26, width: 5.5 * sc, alpha: 0.96 * alpha });
        }
        for (const [x0, y0, x1, y1] of segs) {
          g.top.moveTo(x0, y0).lineTo(x1, y1).stroke({ color: 0xffffff, width: 2.6 * sc, alpha: 0.99 * alpha });
        }
      },
      cast({ follow }) {
        const at = follow?.(); if (!at) return;
        live(0.16, (h, t, dt, g) => {
          for (let i = 0; i < 4; i++) {
            const a = (i / 4) * TAU + 0.5;
            px.disc(g.top, at.x + Math.cos(a) * (18 + 10 * t), at.y - 6 + Math.sin(a) * 10, 3.2, 0xffffff, 0.92 * (1 - t));
          }
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        live(0.98, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const cx = at.x, cy = at.y - 6;
          // 4 stacked pixel white 'Z' letters rising progressively above sleeping caster (ref 467-1281ms)!
          for (let i = 0; i < 4; i++) {
            const born = i * 0.14;
            if (h.age < born) continue;
            const zp = Math.min(1, (h.age - born) / 0.72);
            const za = zp > 0.78 ? Math.max(0, (1 - zp) / 0.22) : Math.min(1, (h.age - born) / 0.08);
            const zy = cy - 28 - i * 16 - zp * 20;
            const zx = cx + 10 + Math.sin(h.age * 4 + i) * 3;
            this.drawPixelZ(g, zx, zy, 0.95 - i * 0.06, za);
          }
          // Subtle white sparkle motes on sleeping body.
          for (let m = 0; m < 3; m++) {
            const mp = (h.age * 2.2 + m * 0.33) % 1;
            const ma = Math.sin(mp * Math.PI);
            px.disc(g.top, cx - 14 + m * 14, cy - 4 - mp * 14, 3.0, 0xffffff, 0.88 * ma);
          }
          // Soft white healing cloud puff + rising white sparkles off sleeping body (0.56..0.88s, ref 1281-1462ms)!
          if (h.age >= 0.56 && h.age < 0.88) {
            const hp = (h.age - 0.56) / 0.32;
            const ha = Math.sin(hp * Math.PI);
            px.puff(g.top, cx, cy - 10 - hp * 16, 22 + 10 * hp, 0xffffff, 0.92 * ha);
            px.puff(g.top, cx - 12, cy - 6 - hp * 12, 15 + 6 * hp, 0xeef8ff, 0.82 * ha);
            px.puff(g.top, cx + 12, cy - 6 - hp * 12, 15 + 6 * hp, 0xeef8ff, 0.82 * ha);
          }
        });
      }
    },

    // ------------------------------------------------------------------ Zen Headbutt (pb-324)
    // Ref psychic_ZenHeadbutt_2.jpg: dimmed sky -> 3 overlapping thin magenta-pink psychic focus rings around caster's
    // head -> fast horizontal headfirst dash wrapped in white-core magenta aura lance leaving 5 spaced hollow magenta
    // oval rings & brown dust puffs across floor -> white B&W HS -> high mid-air bounce + 3 expanding concentric rings!
    zenHeadbutt: {
      cast({ follow, angle = 0, windup = 0.34 }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = Math.cos(angle) >= 0 ? 1 : -1;
        this._st = { dir, sx: at0.x, sy: at0.y };
        live(windup + 0.05, (h, t, dt, g) => {
          const at = follow?.() ?? at0;
          const p = Math.min(1, h.age / windup);
          const hx = at.x + dir * 16, hy = at.y - 16;
          // Soft pink head-glow + 3 overlapping thin magenta-pink psychic focus rings orbiting caster's forehead!
          px.disc(g.top, hx, hy, 18 + 8 * p, 0xff8ce8, 0.44 * p);
          const ringCount = p < 0.35 ? 1 : p < 0.65 ? 2 : 3;
          for (let r = 0; r < ringCount; r++) {
            const rad = 16 + r * 9 + Math.sin(h.age * 20 + r * 2) * 2.5;
            const ox = Math.cos(h.age * 10 + r * 2.1) * 4, oy = Math.sin(h.age * 10 + r * 2.1) * 3;
            g.top.ellipse(hx + ox, hy + oy, rad, rad * 0.72).stroke({ color: 0xe848c4, width: 3.0, alpha: 0.90 });
            g.top.ellipse(hx + ox, hy + oy, rad, rad * 0.72).stroke({ color: 0xffd0f8, width: 1.4, alpha: 0.94 });
          }
        });
      },
      release({ follow }) {
        const at0 = follow?.(); if (!at0) return;
        const dir = this._st?.dir ?? 1;
        const sx = at0.x, sy = at0.y;
        const trailRings = [];
        let lastDrop = -1;
        live(0.56, (h, t, dt, g) => {
          const at = follow?.();
          const baseL = g.under ?? g.top;
          // Drop spaced hollow magenta oval rings + brown dust puffs along dash path (ref 3956-4455ms)!
          if (at && h.age < 0.24 && h.age - lastDrop >= 0.042) {
            lastDrop = h.age;
            trailRings.push({ x: at.x, y: at.y + 4, born: h.age });
          }
          for (const tr of trailRings) {
            const age = h.age - tr.born;
            if (age > 0.42) continue;
            const fa = 1 - age / 0.42;
            px.puff(baseL, tr.x - dir * 10, tr.y + 2, 12 + 6 * (1 - fa), 0x9c8260, 0.56 * fa);
            baseL.ellipse(tr.x, tr.y, 26, 12).stroke({ color: 0xe648c2, width: 3.2, alpha: 0.86 * fa });
          }
          // Horizontal white-core magenta aura lance leading the headfirst dash!
          if (at && h.age < 0.24) {
            const hx = at.x + dir * 24, hy = at.y - 12;
            const tailX = at.x - dir * 68;
            g.top.poly([hx, hy, at.x - dir * 10, hy - 14, tailX, hy, at.x - dir * 10, hy + 14])
              .fill({ color: 0xf052cc, alpha: 0.78 });
            g.top.poly([hx, hy, at.x - dir * 6, hy - 6, tailX + dir * 16, hy, at.x - dir * 6, hy + 6])
              .fill({ color: 0xffffff, alpha: 0.96 });
          }
        });
      },
      hit({ x, y }) {
        live(0.42, (h, t, dt, g) => {
          const baseL = g.under ?? g.top;
          const cy = y - 12;
          const fade = Math.max(0, 1 - t);
          if (t < 0.35) {
            const fp = t / 0.35;
            px.disc(g.top, x, cy, 48 * (1 - fp * 0.25), 0xf8c0ff, 0.82 * (1 - fp));
            px.disc(g.top, x, cy, 32 * (1 - fp * 0.25), 0xffffff, 0.98 * (1 - fp));
          }
          // 3 expanding concentric white & magenta shockwave rings (ref 4455-4554ms)!
          for (let r = 0; r < 3; r++) {
            const rad = 22 + t * (62 + r * 22);
            g.top.circle(x, cy, rad).stroke({ color: r % 2 === 0 ? 0xffffff : 0xf058ce, width: 3.6 - r * 0.6, alpha: 0.94 * fade });
          }
          baseL.ellipse(x, y + 6, 36 + t * 48, 14 + t * 20).stroke({ color: 0xe64cc4, width: 2.8, alpha: 0.78 * fade });
        });
      }
    }
  });
}
