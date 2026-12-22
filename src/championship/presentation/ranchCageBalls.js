// The balls of the sports cages (Owner 2026-12-22, CAGE_PROPS_20261222): the basketball goes up into the hand, through
// the hoop and rolls home; the football lands in the net; the machine pitches and the batter sends it over the field.
//
// Drawing only, driven by ranchCageProps.js: no ticker, no timer, no random number, and no say in what a partner does.
// A flight is a list of legs in the space of the cage's props group. `cue` is the wind-up, `hit` the blow itself.
import * as THREE from '../../../node_modules/three/build/three.module.js';

/** Where the shooter's hand is, seen from the ball's resting place: native pixels sideways, metres up. */
const HAND = Object.freeze({ side: -15, up: .82 });
/** Where a batted ball comes down, from the plate: metres to the right and away from the player, one after the other. */
const FIELD = Object.freeze([[1.6, 5.6], [3.4, 3.9], [.2, 4.6]]);
const leg = (to, seconds, hop = 0, more = {}) => ({ to, seconds, hop, ease: more.ease ?? 'even', mark: more.mark ?? null, size: more.size ?? 1 });
const EASE = Object.freeze({ even: k => k, fall: k => k * k, roll: k => 1 - (1 - k) * (1 - k) });

/**
 * The legs of one flight. `home` is the ball's resting place, `net` the pivot of what it goes into, `plate` the batter's
 * plate; `side` and `far` are unit vectors to the right and away from the player. All in the props group's own space.
 */
export function ranchBallFlight(kind, moment, { home, net = null, plate = null, side, far, direction = 1, radius = .15, count = 0 }) {
  const off = (from, right, up, away = 0) => new THREE.Vector3(from.x + side.x * right + far.x * away, up, from.z + side.z * right + far.z * away);
  const between = (a, b, k, up) => new THREE.Vector3(a.x + (b.x - a.x) * k, up, a.z + (b.z - a.z) * k);
  if (kind === 'SHOOT') {
    const hand = off(home, HAND.side / 16, HAND.up);
    if (moment === 'cue') return [leg(hand, .26, .12)];
    const under = off(net, 0, radius);
    return [leg(off(net, 0, net.y + .1), .82, 1.05), leg(under, .4, 0, { ease: 'fall', mark: 'net' }), leg(between(under, home, .4, radius), .5, .62), leg(between(under, home, .74, radius), .38, .26), leg(home, .62, 0, { ease: 'roll' })];
  }
  if (kind === 'KICK') {
    if (moment === 'cue') return null;
    const deep = off(net, direction * .36, .34);
    return [leg(deep, .4, .28, { mark: 'net' }), leg(off(net, direction * .16, radius), .3, .04, { ease: 'fall' }), leg(home, 1.15, 0, { ease: 'roll' })];
  }
  if (!plate) return null;
  const contact = off(plate, 0, .62);
  if (moment === 'cue') return [leg(contact, .31, .06)];
  const [right, away] = FIELD[count % FIELD.length], down = off(plate, right, radius, away);
  return [leg(down, 1, 2.3), leg(off(plate, right * 1.12, radius, away * 1.12), .32, .3, { size: 1 }), leg(off(plate, right * 1.16, radius, away * 1.16), .16, 0, { size: .001 })];
}

export function createRanchBall(node) {
  node.geometry?.computeBoundingSphere?.();
  return { node, id: node.userData.propId, home: node.position.clone(), base: node.quaternion.clone(), from: node.position.clone(), size: 1, legs: [], clock: 0, radius: node.geometry?.boundingSphere?.radius ?? .15, moved: false };
}
export function sendRanchBall(ball, legs) {
  if (!legs?.length) return;
  ball.legs = legs; ball.clock = 0; ball.from.copy(ball.node.position); ball.size = ball.node.scale.x; ball.moved = true;
}

const step = new THREE.Vector3(), axis = new THREE.Vector3(), roll = new THREE.Quaternion(), before = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
/** One frame of one ball. Answers with what it touched just now ('net'), or null. */
export function stepRanchBall(ball, seconds) {
  if (!ball.legs.length) return null;
  const { node } = ball; let touched = null, left = seconds;
  before.copy(node.position);
  while (ball.legs.length && left > 0) {
    const now = ball.legs[0], share = Math.min(1, (ball.clock += left) / now.seconds), k = EASE[now.ease](share);
    node.position.lerpVectors(ball.from, now.to, k); node.position.y += now.hop * 4 * share * (1 - share);
    node.scale.setScalar(ball.size + (now.size - ball.size) * share);
    if (share < 1) break;
    left = ball.clock - now.seconds; touched = now.mark ?? touched; ball.from.copy(now.to); ball.size = now.size; ball.clock = 0; ball.legs.shift();
    // Gone in the grass: the next one waits in the machine.
    if (!ball.legs.length && now.size < .01) { node.position.copy(ball.home); node.scale.setScalar(1); node.quaternion.copy(ball.base); ball.size = 1; return touched; }
  }
  // It turns as far as it travels, about the axis across its way.
  step.subVectors(node.position, before); step.y = 0;
  const far = step.length();
  if (far > 1e-5) node.quaternion.premultiply(roll.setFromAxisAngle(axis.crossVectors(UP, step.divideScalar(far)), Math.min(1.2, far / Math.max(.05, ball.radius))));
  return touched;
}
export function restRanchBall(ball) {
  if (!ball.moved) return;
  ball.legs = []; ball.clock = 0; ball.size = 1; ball.moved = false;
  ball.node.position.copy(ball.home); ball.node.quaternion.copy(ball.base); ball.node.scale.setScalar(1);
}
