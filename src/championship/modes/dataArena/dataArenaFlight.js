// When a winged fighter is shown in the air in 3v3 (WING_FLIGHT_20261223, Owner 2026-12-23: 「走一走然後飛起來也可以出招，
// 自由飛自由降落」「他們會根據情況選擇要飛起來出招或者是走在地上出招」, and 「會飛只是一種演出效果，不影響出招」).
//
// Display only. It reads a fighter and says how high to draw it; it never writes to the fight, uses no random number and
// changes no hit, speed, reach or ground rule. A match with it and a match without it are the same match, so replays and
// the other device of an online match need to know nothing about it.
import { wingedPartner } from '../../contracts/wingedPartners.js';

export const FLIGHT_PHASES = Object.freeze(['GROUND', 'TAKEOFF', 'FLY', 'LAND', 'FALL']);
export const FLIGHT_RULES = Object.freeze({
  crouch: 0.12,        // seconds of the take-off spent on the ground, gathering
  touch: 0.12,         // seconds of the landing spent on the ground, folding the wings
  fallSpeed: 320,      // px per second, knocked out of the air
  minEnergy: 0.6,      // it does not take off more tired than this
  minAir: 1.6, minGround: 1.4, // seconds it stays with a choice, so it never flickers
  knockLock: 2.2,      // seconds on its feet after being knocked down
  heavyStun: 0.3,      // a stagger this long shakes it; lighter hits do not
  heavyCost: 0.3,      // what one such blow takes from its strength; with none left it drops
  heavyDip: 0.5,       // and how low it hangs while it staggers
  lungeShare: 0.3,     // a rush dives: this share of the height is left at the bottom of it
  decide: 0.35,        // seconds between two thoughts
  hold: 0.12,          // how much better the other choice has to be before it changes its mind
  manualStart: 0.8, manualStop: 0.7 // by hand: keep walking to take off, stand still to land
});

const clamp01 = (value) => value < 0 ? 0 : value > 1 ? 1 : value;
/** 0 at `from`, 1 at `to`, straight between them (either way round). */
const ramp = (value, from, to) => clamp01((value - from) / (to - from));
const smooth = (value) => value * value * (3 - 2 * value);

export function createArenaFlight(speciesId) {
  const winged = wingedPartner(speciesId);
  return winged ? { speciesId, style: winged.style, phase: 'GROUND', t: 0, z: 0, from: 0, energy: 1, lockUntil: 0, wants: false,
    decideAt: 0, walked: 0, stood: 0, stun: 0 } : null;
}

/**
 * How much the body would rather be in the air than on its feet, 0 to 1 (0.5 = no preference).
 * Each reason is a number from 0 to 1, weighed against the reasons to stay down.
 *  gap       distance to the foe
 *  move      what its next move is: 'WING' (beaten out with the wings), 'FAR' (shot, beam, area), 'NEAR' (a rush or a
 *            blow), 'GROUND' (stamped, dug or driven into the floor), null (nothing ready)
 *  crowded   a fighter that keeps its distance has the foe on top of it
 *  energy    0 to 1
 */
export function flightDesire({ gap = 200, move = null, crowded = false, energy = 1 }) {
  const far = ramp(gap, 170, 380), near = ramp(gap, 150, 80);
  const cast = move === 'WING' ? 1 : move === 'FAR' ? 0.65 : move === 'NEAR' ? 0.3 : 0.45;
  const air = 0.4 * far + 0.35 * cast + 0.25 * (crowded ? 1 : 0.35);
  const ground = 0.45 * (move === 'GROUND' ? 1 : near * (move === 'NEAR' ? 1 : 0.5)) + 0.55 * (1 - smooth(clamp01(energy)));
  return clamp01(0.5 + (air - ground) * 0.75);
}

/** One thought for a fighter that plays by itself. Returns whether it wants to be in the air. */
export function decideFlight(flight, time, facts) {
  if (time < flight.decideAt) return flight.wants;
  flight.decideAt = time + FLIGHT_RULES.decide;
  flight.wants = flightDesire({ ...facts, energy: flight.energy }) > 0.5 + (flight.wants ? -FLIGHT_RULES.hold : FLIGHT_RULES.hold);
  return flight.wants;
}

/** By hand: walking on takes off, standing still lands, a move keeps things as they are. No button. */
export function steerFlight(flight, dt, { moving, casting }) {
  if (moving) { flight.walked += dt; flight.stood = 0; }
  else if (!casting) { flight.stood += dt; flight.walked = 0; }
  if (flight.walked >= FLIGHT_RULES.manualStart) flight.wants = true;
  else if (flight.stood >= FLIGHT_RULES.manualStop) flight.wants = false;
  return flight.wants;
}

const enter = (flight, phase) => { flight.phase = phase; flight.t = 0; flight.from = flight.z; };

/**
 * One step of `dt` seconds. `down`: something took it out of the air (a launch, a hold, sleep, a knock-out). `stun`:
 * seconds of stagger left. `planted`: its own move needs the ground, or it is being called back. `rush`: it is dashing at
 * a foe. `held`: it may not leave the ground (rooted). Returns 'TAKEOFF', 'LAND' or 'FALL' on the step one begins.
 */
export function stepArenaFlight(flight, dt, time, { wants = flight.wants, down = false, stun = 0, planted = false, held = false, rush = false } = {}) {
  const R = FLIGHT_RULES, S = flight.style, airborne = flight.phase !== 'GROUND';
  flight.t += dt;
  flight.energy = clamp01(flight.energy + (airborne ? -dt / S.air : dt / S.rest));
  let told = null;
  // Each fresh heavy blow costs strength; the one that takes the last of it knocks the body out of the air.
  const staggered = airborne && stun >= R.heavyStun;
  if (staggered && stun > flight.stun) { flight.energy = clamp01(flight.energy - R.heavyCost); if (flight.energy <= 0) down = true; }
  flight.stun = stun;
  if (down) {
    flight.lockUntil = Math.max(flight.lockUntil, time + R.knockLock);
    flight.wants = false;
    if (airborne && flight.phase !== 'FALL') {
      if (flight.z > 0) { enter(flight, 'FALL'); told = 'FALL'; }
      else enter(flight, 'GROUND');
    }
  }
  switch (flight.phase) {
    case 'GROUND':
      flight.z = 0;
      if (wants && !down && !planted && !held && !rush && time >= flight.lockUntil && flight.energy >= R.minEnergy && flight.t >= R.minGround) {
        enter(flight, 'TAKEOFF'); told = 'TAKEOFF';
      }
      break;
    case 'TAKEOFF': {
      const rise = clamp01((flight.t - R.crouch) / S.up);
      flight.z = S.height * smooth(rise);
      if (planted && rise <= 0) enter(flight, 'GROUND');
      else if (planted) { enter(flight, 'LAND'); told = 'LAND'; }
      else if (rise >= 1) enter(flight, 'FLY');
      break;
    }
    case 'FLY': {
      // A rush comes down on the foe and climbs back after it; a stagger lets it sag.
      const target = S.height * (rush ? R.lungeShare : staggered ? R.heavyDip : 1);
      flight.z += (target - flight.z) * Math.min(1, dt * (rush || staggered ? 14 : 7));
      if (planted || (!rush && (flight.energy <= 0 || (!wants && flight.t >= R.minAir)))) { enter(flight, 'LAND'); told = 'LAND'; }
      break;
    }
    case 'LAND': {
      const drop = clamp01(flight.t / S.down);
      flight.z = flight.from * (1 - smooth(drop));
      if (flight.t >= S.down + R.touch) enter(flight, 'GROUND');
      break;
    }
    case 'FALL':
      flight.z = Math.max(0, flight.z - R.fallSpeed * dt);
      if (flight.z <= 0) enter(flight, 'GROUND');
      break;
    default: break;
  }
  return told;
}

/**
 * The flight of one fighter on screen. `moveKind(id)`: what a move asks of the body (see flightDesire). `update` takes
 * the fight as it stands and returns {phase, t, z, told} or null for a body that never flies. `speciesId`: the body that is
 * drawn, which during a burst film is not yet the one that fights.
 */
export function createArenaFlightView({ moveKind }) {
  let flight = null, shown = null, last = null, slot = null, settle = 0;
  return Object.freeze({
    get state() { return flight; },
    reset() { flight = null; shown = last = slot = null; settle = 0; },
    update(body, foe, { time, speciesId = body.speciesId, byHand = false, seat = 0, ready = true, fighting = true, hold = false }) {
      if (shown !== speciesId || slot !== seat) {
        // A partner that comes in starts on its feet. A burst form that opens in the air keeps the height if it has wings.
        // The new body starts at the very height of the old one and eases to its own. Without wings it drops to its feet.
        const before = slot === seat ? flight : null, up = slot === seat ? before?.z ?? settle : 0;
        flight = createArenaFlight(speciesId);
        if (flight && up > 0) {
          const falling = before?.phase === 'LAND' || before?.phase === 'FALL';
          Object.assign(flight, { phase: falling ? before.phase : 'FLY', from: up, z: up, energy: before?.energy ?? 1, wants: before?.wants ?? true, lockUntil: before?.lockUntil ?? 0 });
        }
        settle = flight ? 0 : up;
        shown = speciesId; slot = seat;
      }
      if (!flight || !ready) {
        if (flight?.z > 0) { settle = flight.z; flight = createArenaFlight(speciesId); }
        const passed = last === null ? 0 : time - last; last = time;
        settle = passed < 0 || passed > 1.5 ? 0 : Math.max(0, settle - FLIGHT_RULES.fallSpeed * passed);
        return settle > 0 ? { phase: 'GROUND', t: 0, z: settle, told: null } : null;
      }
      settle = 0;
      // The fight's own clock: a film or a pause holds the wings' height too. A long gap means it was not on the field.
      let left = last === null ? 0 : time - last; last = time;
      if (left < 0 || left > 1.5) { flight = createArenaFlight(speciesId); left = 0; }
      const down = body.hp <= 0 || Boolean(body.air) || (body.airZ ?? 0) > 2 || (body.sleep ?? 0) > 0 || (body.root > 0 && body.frozenByIce === true)
        || (body.tkHeld ?? 0) > 0 || (body.vortexHeld ?? 0) > 0 || (body.coffinHeldUntil ?? 0) > time || (body.gripUntil ?? 0) > time || foe?.grabSlam?.target === body
        || ['FALLING', 'DOWNED', 'DEFEATED'].includes(body.state);
      const planted = !fighting || hold || Boolean(body.burrow || body.leapSlam || body.grabSlam || body.recall || body.homeRun || body.regen)
        || Boolean(body.cast) && moveKind(body.cast.moveId) === 'GROUND';
      const rush = Boolean(body.lunge || body.flurry || body.backstab), held = (body.root ?? 0) > 0;
      let told = null;
      do {
        const dt = Math.min(left, 1 / 30); left -= dt;
        if (!fighting) flight.wants = false;
        else if (byHand) steerFlight(flight, dt, { moving: Math.hypot(body.vx ?? 0, body.vy ?? 0) > 12, casting: Boolean(body.cast || body.beam || rush) || (body.playOut ?? 0) > 0 });
        else {
          const gap = foe ? Math.hypot(foe.x - body.x, foe.y - body.y) : 400;
          decideFlight(flight, time, { gap, move: moveKind(body.cast?.moveId ?? body.intent?.id), crowded: gap < 170 && body.kiter === true });
        }
        told = stepArenaFlight(flight, dt, time, { down, stun: body.hitstun ?? 0, planted, rush, held }) ?? told;
      } while (left > 1e-6);
      return { phase: flight.phase, t: flight.t, z: flight.z, told };
    }
  });
}
