// World map: an elite's or a boss's body poses before it strikes (batch 1, 2026-12-01).
//
// The Owner wants elite and boss attacks to read like an action game's boss (「要有前搖…有魄力像動作遊戲的王」):
// the body itself tells what is coming, not only the red mark on the ground. Batch 2 names the
// tell on each WINDUP (RAISE, CROUCH, SWELL, TWIST, BREATH, STOMP, HOLD, SPIN, ROAR); this turns
// it into a change of the body's drawn quad: stretch and squash, a lean, a shudder, a hop, a flip.
//
// Timing comes from the battle's events only: WINDUP (warn = seconds to the first beat, total = to
// the last, angle, weight), IMPACT per beat (release the pose; back to the hold between beats;
// rest after the last). A body at 0 HP drops its pose. Amounts scale with weight (3 = boss = full;
// an elite's 2 reads lighter). Drawing only: the battle never reads any of this.

const RELEASE = 0.12;              // seconds a beat's snap lasts
const LEAP_RISE = 40, LEAP_TIME = 0.32;
const LEAPS = new Set(['LEAP', 'POUNCE']);
export const WINDUP_REST = Object.freeze({ sx: 1, sy: 1, shear: 0, dx: 0, lift: 0, flip: false });

const clamp01 = value => Math.min(1, Math.max(0, value));
// Rises to the full pose by 85 % of the wind-up and holds there (the "held breath" before the blow).
const build = p => { const q = clamp01(p / 0.85); return 1 - (1 - q) * (1 - q); };

export function createWindupPoses() {
  const poses = new Map();
  return Object.freeze({
    /** Feed every battle event; time = the battle's clock. */
    event(event, time) {
      if (event.type === 'WINDUP') {
        poses.set(event.sourceId, { tell: event.tell, attackId: event.attackId, start: time, firstAt: time + Math.max(0.05, event.warn ?? 0.8),
          endAt: time + Math.max(event.warn ?? 0.8, event.total ?? 0.8), dir: Math.cos(event.angle ?? 0) >= 0 ? 1 : -1,
          k: Math.min(1, Math.max(0.4, (event.weight ?? 3) / 3)), releaseAt: -Infinity, beat: -1, done: false });
      } else if (event.type === 'IMPACT') {
        const pose = poses.get(event.sourceId);
        if (!pose) return;
        pose.releaseAt = time; pose.beat = event.beat ?? 0;
        if (event.last) pose.done = true;
      } else if (event.type === 'DOWN' || event.type === 'SPENT') {
        const pose = poses.get(event.sourceId ?? event.targetId);
        if (pose && (event.type === 'DOWN' || pose.done)) poses.delete(event.sourceId ?? event.targetId);
      }
    },
    /** The pose of a body now, or the rest pose. */
    poseOf(unit, time) {
      const pose = poses.get(unit.id);
      if (!pose) return WINDUP_REST;
      if (unit.hp <= 0 || (pose.done && time > pose.releaseAt + RELEASE)) { poses.delete(unit.id); return WINDUP_REST; }
      return windupPose(pose, time);
    },
    clear() { poses.clear(); },
    get size() { return poses.size; }
  });
}

/** The pose for one wind-up record at a time (pure: the tests read it). */
export function windupPose(pose, time) {
  const { tell, k, dir } = pose;
  const p = clamp01((time - pose.start) / Math.max(0.05, pose.firstAt - pose.start));
  const e = build(p);
  const snap = time - pose.releaseAt < RELEASE ? 1 - (time - pose.releaseAt) / RELEASE : 0;   // 1 -> 0 over a beat's release
  const striking = pose.beat >= 0;                                                          // between the beats of a combo
  const out = { sx: 1, sy: 1, shear: 0, dx: 0, lift: 0, flip: false };
  switch (tell) {
    case 'RAISE':
      out.sy = 1 + 0.18 * k * e; out.sx = 1 - 0.08 * k * e;
      if (snap) { out.sy = 1 - 0.2 * k * snap; out.sx = 1 + 0.14 * k * snap; }
      break;
    case 'CROUCH': {
      out.sy = 1 - 0.18 * k * e; out.sx = 1 + 0.1 * k * e; out.shear = -dir * 0.14 * k * e;
      out.dx = Math.sin(time * (18 + 60 * p)) * 2.2 * k * p;            // a shudder that quickens
      if (snap) { out.sy = 1 + 0.12 * k * snap; out.sx = 1 - 0.08 * k * snap; out.shear = dir * 0.2 * k * snap; out.dx = 0; }
      const left = pose.firstAt - time;
      if (LEAPS.has(pose.attackId) && left > 0 && left < LEAP_TIME) { const t = 1 - left / LEAP_TIME; out.lift = Math.sin(t * Math.PI) * LEAP_RISE * k; out.sy = 1.06; out.sx = 0.96; out.dx = 0; }
      break;
    }
    case 'SWELL': {
      const grow = 1 + 0.15 * k * e + 0.035 * k * p * Math.sin(time * (8 + 34 * p));
      out.sx = out.sy = grow;
      if (snap) out.sx = out.sy = 1 - 0.07 * k * snap;
      break;
    }
    case 'TWIST':
      out.shear = -dir * 0.26 * k * e; out.sx = 1 - 0.04 * k * e;
      if (snap) { out.shear = dir * 0.32 * k * snap; out.sx = 1 + 0.06 * k * snap; }
      break;
    case 'HOLD':
      // Frozen at full lean and trembling: meant to feel too long.
      out.shear = -dir * 0.3 * k * e + Math.sin(time * 42) * 0.02 * k * p; out.sy = 1 - 0.05 * k * e;
      if (snap) { out.shear = dir * 0.36 * k * snap; out.sy = 1; }
      break;
    case 'BREATH':
      // Head back on a slow inhale that narrows the body, then pushed forward while the beats last.
      out.sy = 1 + 0.07 * k * e; out.sx = 1 - 0.1 * k * e; out.shear = -dir * 0.12 * k * e;
      if (striking && !pose.done) { out.shear = dir * 0.16 * k; out.sx = 1 + 0.05 * k; out.sy = 1 - 0.04 * k; }
      break;
    case 'STOMP': {
      const hop = p > 0.18 && p < 0.34 ? Math.sin((p - 0.18) / 0.16 * Math.PI) : 0;
      out.lift = hop * 16 * k;
      if (p >= 0.34 && p < 0.44) { out.sy = 1 - 0.22 * k; out.sx = 1 + 0.14 * k; }
      else if (p >= 0.44) { out.sy = 1 - 0.06 * k; out.sx = 1 + 0.05 * k; }
      if (snap) { out.sy = 1 - 0.2 * k * snap; out.sx = 1 + 0.14 * k * snap; out.lift = 0; }
      break;
    }
    case 'SPIN':
      out.flip = Math.sin(time * Math.PI * (3 + 14 * p * p)) < 0;
      out.sy = 1 - 0.04 * k * e;
      break;
    case 'ROAR':
      out.sy = 1 + 0.1 * k * e; out.sx = 1 + 0.12 * k * e; out.dx = Math.sin(time * 52) * 1.8 * k * e;
      if (snap) { out.sy = 1 + 0.14 * k * snap; out.sx = 1 + 0.14 * k * snap; out.dx = 0; }
      break;
    default:
      break;
  }
  return out;
}

/** Apply a pose to a body quad (points relative to the feet, y up is negative). */
export function poseQuad(quad, pose) {
  if (pose === WINDUP_REST) return quad;
  return quad.map(([x, y]) => [(pose.flip ? -x : x) * pose.sx + pose.shear * -y * pose.sy + pose.dx, y * pose.sy - pose.lift]);
}

/**
 * A closed outline as dashes (12 px on, 8 off) that crawl along it by `offset` px: a mark still
 * moving (batch 2's tracking marks). Returns [x0, y0, x1, y1, ...], one run per dash piece.
 * Every step moves on at least half a pixel: rounding once left a step of zero and froze the game.
 */
export function markDashes(points, offset = 0, on = 12, off = 8) {
  const period = on + off, ring = [...points, points[0]], runs = [];
  let walked = -(offset % period);
  for (let i = 0; i + 1 < ring.length; i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[i + 1], length = Math.hypot(bx - ax, by - ay);
    if (!(length > 0)) continue;
    let at = 0;
    while (at < length) {
      const phase = ((walked + at) % period + period) % period;
      const step = Math.max(0.5, Math.min(phase < on ? on - phase : period - phase, length - at));
      if (phase < on) {
        const end = Math.min(length, at + step);
        runs.push(ax + (bx - ax) * at / length, ay + (by - ay) * at / length, ax + (bx - ax) * end / length, ay + (by - ay) * end / length);
      }
      at += step;
    }
    walked += length;
  }
  return runs;
}
