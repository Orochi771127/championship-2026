// Partners use the furniture of the cage they live in (Owner 2026-12-22, CAGE_PROPS_20261222): they hit bags,
// practice dummies and the dojo's drum, run on treadmills, pedal bikes, rest on cushions and drink at a dispenser. In the
// machine halls they run in the power wheel, throw the switch, charge on the pad, watch the hologram and the tanks, push
// the factory's button and turn valves.
//
// Product ranch only (ground.navigation). A use is one more thing an idle partner may do: it starts where the
// partner would have picked its next activity (a tap also calls one out of an ordinary walk), walks on the ranch navigation and ends in idle. It draws no random
// number, changes no stat, training, mood or save, and any other command (carry, stroke, tap, food, sleep) simply
// replaces it: `ranchCagePropUseOf` answers null as soon as the partner is doing something else.
import { BATTLE_CHARACTER_PROFILES, BATTLE_SPECIES_ENTITIES } from '../../data/championship/battleCharacterProfiles.js';
import { battleSequenceTicks } from '../presentation/characterAnimationTimeline.js';

const Q12 = 4096, NEAR_Q12 = 6 * Q12, STRIKE_SHARE = .36, SETTLE_FRAMES = 12, LUNGE = 8;

// Stations are native pixels inside the cage's own map, on walkable floor; `face` 1 looks right, 0 looks left. `mount`
// [x, y, lift] is where the partner is DRAWN while it uses the thing (up on a belt, in a saddle): the partner itself
// stays on its station, so no walk data and no meeting of two partners changes.
const spot = (x, y, face, mount = null) => Object.freeze({ x, y, face, mount: mount && Object.freeze(mount) });
const prop = (id, kind, ...stations) => Object.freeze({ id, kind, stations: Object.freeze(stations) });
const treadmill = (n, x) => prop(`treadmill-${n}`, 'RUN', spot(x, 51, 1, [-2, -10, 2]));
const bike = (n, x, y) => prop(`bike-${n}`, 'BIKE', spot(x, y + 8.5, 1, [-3, -8, 5]));

/** Furniture by the map a cage shows (its field definition). The waiting room's cushions keep clear of the logo on the floor. */
export const RANCH_CAGE_PROPS = Object.freeze({
  // The dojo.
  3: Object.freeze([prop('drum', 'DRUM', spot(262, 66, 1)),
    prop('dummy', 'DUMMY', spot(76, 30, 1, [4, 0, 0]), spot(116, 30, 0, [-4, 0, 0])),
    prop('rival', 'RIVAL', spot(172, 30, 1, [4, 0, 0]), spot(212, 30, 0, [-4, 0, 0]))]),
  // The gym.
  4: Object.freeze([prop('bag', 'BAG', spot(156, 50, 1, [0, -5, 0]), spot(189, 50, 0, [0, -5, 0])), treadmill(1, 95), bike(0, 120, 92.5),
    prop('dispenser', 'DRINK', spot(222, 50, 1)), prop('bag-2', 'BAG', spot(198, 86, 1)), bike(3, 148, 116.5), treadmill(2, 124),
    bike(1, 168, 92.5), treadmill(0, 66), bike(2, 100, 116.5)]),
  // The laboratory.
  5: Object.freeze([prop('hologram', 'LOOK', spot(100, 126, 1), spot(142, 126, 0)), prop('tank-3', 'LOOK', spot(236, 42, 0)), prop('tank-4', 'LOOK', spot(38, 132, 0)), prop('tank-1', 'LOOK', spot(156, 44, 1))]),
  // The factory.
  14: Object.freeze([prop('button', 'BUTTON', spot(186, 178, 0), spot(162, 168, 1)), prop('boiler-valve', 'VALVE', spot(196, 116, 1))]),
  // The power plant.
  21: Object.freeze([prop('run-wheel', 'WHEEL', spot(142, 58, 1, [0, -16, 1.5])), prop('charge-pad', 'CHARGE', spot(96, 141, 1, [0, 0, 1.4])), prop('switch', 'SWITCH', spot(73, 130, 0))]),
  // The gas room.
  22: Object.freeze([prop('vat-1', 'LOOK', spot(68, 66, 1)), prop('valve-3', 'VALVE', spot(66, 150, 0))]),
  // The small gym.
  30: Object.freeze([prop('bag', 'BAG', spot(36, 42, 1), spot(69, 42, 0))]),
  // The waiting room.
  35: Object.freeze([prop('cushion-0', 'REST', spot(44, 50, 1)), prop('dispenser', 'DRINK', spot(84, 30, 0)), prop('cushion-3', 'REST', spot(216, 148, 0)),
    prop('cushion-1', 'REST', spot(156, 48, 0)), prop('cushion-2', 'REST', spot(76, 150, 1))])
});
/** Frames a partner lives its ordinary life between two uses (40 to 60 seconds); the first comes sooner. */
export const RANCH_CAGE_PROP_GAP = Object.freeze({ first: 480, stagger: 420, base: 2400, spread: 150 });
const WAITING_ROOM = 35;
/** Frames a partner that is just busy with something small remembers the player's tap. */
export const RANCH_CAGE_PROP_CALL_FRAMES = 480;
/** `strike`: blows on the attack drawing. `beat`: keeps going, one count every so many frames. `effort`: not for a tired or sick partner. */
export const RANCH_CAGE_PROP_ROUTINE = Object.freeze({
  BAG: Object.freeze({ sequence: 7, repeats: 3, pause: 10, maxFrames: 420, strike: true, effort: true, sound: 'bag-hit' }),
  DUMMY: Object.freeze({ sequence: 7, repeats: 3, pause: 14, maxFrames: 440, strike: true, effort: true, sound: 'dummy-hit' }),
  RIVAL: Object.freeze({ sequence: 7, repeats: 3, pause: 12, maxFrames: 430, strike: true, effort: true, sound: 'straw-hit' }),
  DRUM: Object.freeze({ sequence: 7, repeats: 4, pause: 4, maxFrames: 480, strike: true, effort: true, sound: 'drum-hit' }),
  RUN: Object.freeze({ sequence: 2, beat: 28, maxFrames: 420, effort: true, sound: 'belt-step' }),
  BIKE: Object.freeze({ sequence: 2, beat: 44, maxFrames: 420, effort: true, sound: 'bike-turn' }),
  DRINK: Object.freeze({ sequence: 14, repeats: 2, pause: 12, maxFrames: 260, sound: 'drink' }),
  REST: Object.freeze({ sequence: 13, repeats: 1, pause: 0, maxFrames: 330 }),
  WHEEL: Object.freeze({ sequence: 3, beat: 24, maxFrames: 480, effort: true, sound: 'wheel-step' }),
  SWITCH: Object.freeze({ sequence: 7, repeats: 1, pause: 14, maxFrames: 260, strike: true, effort: true, sound: 'switch' }),
  BUTTON: Object.freeze({ sequence: 7, repeats: 1, pause: 14, maxFrames: 260, strike: true, effort: true, sound: 'press' }),
  VALVE: Object.freeze({ sequence: 7, repeats: 2, pause: 18, maxFrames: 360, strike: true, effort: true, sound: 'valve' }),
  // Looks first, then likes what it sees.
  LOOK: Object.freeze({ sequence: 28, repeats: 2, first: 70, pause: 60, maxFrames: 460, sound: 'look' }),
  CHARGE: Object.freeze({ sequence: 30, repeats: 3, first: 30, pause: 20, maxFrames: 460, sound: 'charge' })
});
const STEP_OFF_FRAMES = 24;

// A training that is due comes first. The waiting room never trains: a training due there waits for another cage and
// must not keep the partner off the cushions.
const trainingFirst = actor => Boolean(actor.trainingPending) && actor.cageDefinitionIndex !== WAITING_ROOM;
const px = p => [p[0] / Q12, p[1] / Q12];
const cageOf = (actor, ground) => ground.placement?.(actor.cageInstanceId ?? actor.cageDefinitionIndex) ?? null;

/** The use a partner is really in the middle of, or null. */
export function ranchCagePropUseOf(actor) {
  const use = actor?.propUse;
  if (!use || actor.detached) return null;
  if (use.phase === 'WALK') return actor.state === 2 && actor.mode === 0 && actor.foodSlot === null ? use : null;
  return actor.state === 9 && actor.activity === use.activity ? use : null;
}

function claimed(actor, actors, cage, prop) {
  for (const other of actors ?? []) {
    if (other === actor) continue;
    const use = ranchCagePropUseOf(other);
    if (use && use.cage === cage && use.prop === prop.id) return true;
  }
  return false;
}

/** Send a partner to one piece of furniture, by its nearest free side. False when it cannot get there. */
export function startRanchCagePropUse(actor, prop, { ground, actors, request }) {
  const nav = ground?.navigation, placement = nav?.route ? cageOf(actor, ground) : null;
  const origin = placement ? ground.origin(placement.instanceId ?? placement.definitionIndex) : null;
  if (!origin || !actor.positionQ12 || claimed(actor, actors, placement.ownerIndex, prop)) return false;
  const from = px(actor.positionQ12);
  // A partner out for a stroll does not walk home for a rest.
  if (nav.ownerAt?.(from)?.ownerIndex !== placement.ownerIndex) return false;
  const stations = prop.stations.map(s => ({ ...s, at: [origin[0] + s.x, origin[1] + s.y] }))
    .sort((a, b) => Math.hypot(a.at[0] - from[0], a.at[1] - from[1]) - Math.hypot(b.at[0] - from[0], b.at[1] - from[1]));
  for (const station of stations) {
    if (ground.readTerrain(Math.floor(station.at[0] / 8), Math.floor(station.at[1] / 8)) === 1) continue;
    if (nav.reachable && !nav.reachable(from, station.at)) continue;
    if ((actors ?? []).some(o => o !== actor && !o.detached && o.positionQ12
      && Math.hypot(o.positionQ12[0] / Q12 - station.at[0], o.positionQ12[1] / Q12 - station.at[1]) < 9)) continue;
    const goal = [Math.round(station.at[0] * Q12), Math.round(station.at[1] * Q12), 0];
    const way = (nav.route(from, station.at) ?? []).slice(0, -1).map(([x, y]) => [Math.round(x * Q12), Math.round(y * Q12), 0]);
    actor.propUse = { cage: placement.ownerIndex, prop: prop.id, kind: prop.kind, face: station.face, mount: station.mount, phase: 'WALK', route: [...way, goal], goal, hits: 0, activity: null };
    actor.state = 2; actor.mode = 0; actor.destinationState = 1; actor.destinationQ12 = [...actor.propUse.route[0]];
    request(actor, actor.slow ? 12 : 2);
    return true;
  }
  return false;
}

/**
 * The nearest free partner of a cage goes to one of its props (the player tapped it). When all are in the middle of a
 * yawn or a stretch, the nearest of them goes as soon as it is done. The partner's slot, or null.
 */
export function callPartnerToCageProp(instanceId, propId, { ground, actors, request }) {
  const placement = ground?.placement?.(instanceId), origin = placement ? ground.origin(instanceId) : null;
  const prop = RANCH_CAGE_PROPS[placement?.fieldDefinitionIndex ?? placement?.definitionIndex]?.find(p => p.id === propId);
  if (!origin || !prop) return null;
  const far = a => Math.hypot(a.positionQ12[0] / Q12 - origin[0] - prop.stations[0].x, a.positionQ12[1] / Q12 - origin[1] - prop.stations[0].y);
  const all = [...actors], here = all.filter(a => a.speciesIndex >= 8 && !a.detached && !a.autoCareRide && a.positionQ12 && (a.cageInstanceId ?? a.cageDefinitionIndex) === (placement.instanceId ?? placement.definitionIndex)
    && !a.explorationVisit && !trainingFirst(a) && !(RANCH_CAGE_PROP_ROUTINE[prop.kind].effort && a.slow)).sort((a, b) => far(a) - far(b) || a.poolSlot - b.poolSlot);
  for (const actor of here) if ((actor.state === 1 || (actor.state === 2 && actor.mode === 0 && actor.foodSlot === null && !ranchCagePropUseOf(actor))) && !(actor.greetingHold > 0)
    && startRanchCagePropUse(actor, prop, { ground, actors: all, request })) { actor.propCall = null; return actor.poolSlot; }
  if (claimed(null, all, placement.ownerIndex, prop)) return null;
  const next = here.find(a => a.state === 9 && a.propCall?.prop === propId) ?? here.find(a => a.state === 9 && !ranchCagePropUseOf(a));
  if (!next) return null;
  next.propCall = { cage: placement.ownerIndex, prop: propId, frames: RANCH_CAGE_PROP_CALL_FRAMES };
  return next.poolSlot;
}

/** Every frame, whatever the partner does: a remembered tap lapses in time, or at once when something bigger than a yawn (sleep, training, a hand) comes between. */
export function passRanchCagePropCall(actor) {
  if (actor.propCall && ((actor.state !== 9 && actor.state !== 1) || --actor.propCall.frames <= 0)) actor.propCall = null;
}

/** One frame of ordinary life. */
export function passRanchCagePropGap(actor) {
  actor.propGap = Math.max(0, (actor.propGap ?? RANCH_CAGE_PROP_GAP.first + actor.poolSlot % 5 * RANCH_CAGE_PROP_GAP.stagger) - 1);
}

/** Called for an idle partner, before the native idle choice. True when it set off for the furniture. */
export function beginRanchCagePropUse(actor, context) {
  if (actor.propUse) actor.propUse = null;
  const { ground } = context;
  // Eggs (species 0 to 7) stay where they are. One that rides a cleaning robot goes where the robot goes.
  if (actor.speciesIndex < 8 || actor.autoCareRide || trainingFirst(actor) || !ground?.navigation?.route
    || (!actor.propCall && (actor.propGap > 0 || actor.idleElapsed + 1 < actor.idleCounter))) return false;
  const placement = cageOf(actor, ground), props = RANCH_CAGE_PROPS[placement?.fieldDefinitionIndex ?? placement?.definitionIndex];
  if (actor.propCall) {
    const { cage, prop: called } = actor.propCall, prop = props?.find(p => p.id === called);
    actor.propCall = null;
    return Boolean(prop) && placement.ownerIndex === cage && !(RANCH_CAGE_PROP_ROUTINE[prop.kind].effort && actor.slow) && startRanchCagePropUse(actor, prop, context);
  }
  if (!props) return false;
  const turn = actor.propOrdinal = (actor.propOrdinal ?? 0) + 1, first = turn + actor.poolSlot;
  actor.propGap = RANCH_CAGE_PROP_GAP.base + (turn * 3 + actor.poolSlot * 5) % 9 * RANCH_CAGE_PROP_GAP.spread;
  for (let i = 0; i < props.length; i++) {
    const prop = props[(first + i) % props.length];
    // A sick or worn-out partner rests or drinks; it does not train.
    if (RANCH_CAGE_PROP_ROUTINE[prop.kind].effort && actor.slow) continue;
    if (startRanchCagePropUse(actor, prop, context)) return true;
  }
  return false;
}

/** The walk reached a waypoint. True while the use goes on; false hands the partner back to idle. */
export function arriveAtRanchCageProp(actor) {
  const use = ranchCagePropUseOf(actor);
  if (!use || use.phase !== 'WALK') return false;
  use.route.shift();
  if (use.route.length) { actor.destinationQ12 = [...use.route[0]]; return true; }
  if (Math.hypot(actor.positionQ12[0] - use.goal[0], actor.positionQ12[1] - use.goal[1]) > NEAR_Q12) { actor.propUse = null; return false; }
  Object.assign(use, { phase: 'USE', elapsed: 0, repeat: 0, wait: 0, ticks: 0, struck: false, playing: false, mounted: false, from: [...actor.positionQ12] });
  use.activity = actor.activity = { propUse: use.prop };
  actor.state = 9; actor.feedback = null; actor.activityReaction = -1;
  return true;
}

/** One frame at the furniture. True when the partner is done. */
export function stepRanchCagePropUse(actor, request) {
  const use = ranchCagePropUseOf(actor), routine = RANCH_CAGE_PROP_ROUTINE[use.kind];
  if (++use.elapsed >= routine.maxFrames) return true;
  // A walk counts as arrived up to five pixels short: the last steps end on the spot itself, then the partner turns.
  if (use.elapsed <= SETTLE_FRAMES) {
    const share = use.elapsed / SETTLE_FRAMES;
    actor.positionQ12 = [0, 1].map(i => Math.round(use.from[i] + (use.goal[i] - use.from[i]) * share)).concat(0);
    if (use.elapsed < SETTLE_FRAMES) return false;
    actor.flipBits = use.face; use.mounted = true; use.wait = routine.first ?? (routine.strike ? routine.pause : 1);
    request(actor, use.kind === 'REST' || routine.beat ? routine.sequence : 0);
  }
  if (use.kind === 'REST') return false;
  if (routine.beat) {
    // Keeps going until it steps off, a moment before the end.
    if (use.elapsed === routine.maxFrames - STEP_OFF_FRAMES) { use.mounted = false; request(actor, 0); }
    else if (use.mounted && (use.elapsed - SETTLE_FRAMES) % routine.beat === 0 && use.elapsed > SETTLE_FRAMES) use.hits++;
    return false;
  }
  if (!use.playing) {
    if (--use.wait > 0) return false;
    if (use.repeat >= routine.repeats) return true;
    request(actor, routine.sequence, true); use.playing = true; use.struck = false; use.ticks = 0;
    return false;
  }
  use.ticks++;
  // The blow lands a little after the wind-up, on the attack drawing.
  const snapshot = actor.animator.getSnapshot(), length = use.length ??= sequenceTicks(actor);
  if (!use.struck && (use.ticks >= length * STRIKE_SHARE || !snapshot.active)) { use.struck = true; use.hits++; }
  if (snapshot.active && use.ticks < length) return false;
  use.playing = false; use.repeat++; use.wait = use.repeat >= routine.repeats ? routine.pause * 2 : routine.pause;
  request(actor, 0);
  return false;
}
const sequenceTicks = actor => battleSequenceTicks(BATTLE_CHARACTER_PROFILES[BATTLE_SPECIES_ENTITIES[actor.speciesIndex]]
  ?.sequences.find(sequence => sequence.id === actor.sequenceId))?.ticks ?? 52;

/** How far a partner leans into its blow (native pixels towards the thing it hits): a small step back, in, and home. Drawing only. */
function leanOf(use) {
  if (!RANCH_CAGE_PROP_ROUTINE[use.kind].strike || use.phase !== 'USE' || !use.playing) return 0;
  const t = use.ticks / (use.length || 52), hit = STRIKE_SHARE;
  const reach = t < hit * .7 ? -.25 * Math.sin(t / (hit * .7) * Math.PI / 2) : t < hit ? -.25 + 1.25 * (t - hit * .7) / (hit * .3)
    : t < hit + .2 ? 1 : Math.max(0, 1 - (t - hit - .2) / .3);
  return Math.round(reach * LUNGE * 8) / 8 * (use.face ? 1 : -1);
}

const GROUND = Object.freeze([0, 0, 0]);
/** What the ranch draws: which prop, which side, how many blows (or beats) so far, and where the partner is drawn. */
export function projectRanchCagePropUse(actor) {
  const use = ranchCagePropUseOf(actor);
  return use ? Object.freeze({ cage: use.cage, prop: use.prop, kind: use.kind, phase: use.phase, face: use.face, hits: use.hits, lean: leanOf(use),
    on: use.phase === 'USE' && use.mounted === true, mount: use.phase === 'USE' && use.mounted && use.mount || GROUND }) : null;
}
