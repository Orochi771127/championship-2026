// HUNT_ROPE_FEEDBACK_20261211 (Owner 「修 1–3 項」 after the new-player audit): a rope stroke the native
// recognizer refuses used to fail in silence. This names the likely reason so the hunt can say it.
//
// Presentation only. It reads the path the finger drew (native pixels) and the tick each point was
// drawn on; it never decides a catch, and the original rule in nativeRopeStroke.js is unchanged
// (HUNT_ROPE_ORIGINAL_20261111, 「照原作」). The thresholds below restate that rule for the explanation:
// a sampled slot lives 20 ticks (about a third of a second), and the leftmost and topmost samples must
// be more than 25 native pixels apart, which a circle meets once it is about 36 pixels across.

export const ROPE_STROKE_WINDOW_TICKS = 20;
export const ROPE_STROKE_MIN_SPAN = 36;
// A path shorter than this is a tap or a twitch, not an attempt, and earns no notice.
const MIN_ATTEMPT_LENGTH = 24;
// 0.8 of a turn round the drawn shape's centre counts as an attempt at a loop.
const LOOP_TURN = Math.PI * 2 * 0.8;

export const ROPE_STROKE_MISS_REASONS = Object.freeze(['ROPE_STROKE_OPEN', 'ROPE_STROKE_SMALL', 'ROPE_STROKE_SLOW', 'ROPE_STROKE_SHAPE']);

/**
 * Why a refused stroke failed: ROPE_STROKE_OPEN (never went round), ROPE_STROKE_SMALL (too small a loop),
 * ROPE_STROKE_SLOW (the loop took longer than the sampler remembers), ROPE_STROKE_SHAPE (a fast, big loop
 * that is too lopsided), or null when the stroke was too short to be an attempt.
 * @param {{x:number,y:number}[]} trail native pixels, oldest first
 * @param {number[]|null} ticks the tick each trail point was drawn on (same length), or null if unknown
 */
export function ropeStrokeMissReason(trail, ticks = null) {
  if (!Array.isArray(trail) || trail.length < 4 || !trail.every((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y))) return null;
  let length = 0;
  for (let i = 1; i < trail.length; i++) length += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
  if (length < MIN_ATTEMPT_LENGTH) return null;
  const box = (points) => {
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
    return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  };
  const whole = box(trail), cx = (whole.left + whole.right) / 2, cy = (whole.top + whole.bottom) / 2;
  // Walk back from the finger until the path has turned most of a circle round the shape's centre.
  let sweep = 0, start = trail.length - 1;
  for (let i = trail.length - 1; i > 0; i--) {
    let d = Math.atan2(trail[i].y - cy, trail[i].x - cx) - Math.atan2(trail[i - 1].y - cy, trail[i - 1].x - cx);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    sweep += d; start = i - 1;
    if (Math.abs(sweep) >= LOOP_TURN) break;
  }
  if (Math.abs(sweep) < LOOP_TURN) return 'ROPE_STROKE_OPEN';
  const loop = box(trail.slice(start));
  if (Math.max(loop.right - loop.left, loop.bottom - loop.top) < ROPE_STROKE_MIN_SPAN) return 'ROPE_STROKE_SMALL';
  const timed = Array.isArray(ticks) && ticks.length === trail.length && Number.isFinite(ticks[start]) && Number.isFinite(ticks.at(-1));
  if (timed && ticks.at(-1) - ticks[start] > ROPE_STROKE_WINDOW_TICKS) return 'ROPE_STROKE_SLOW';
  return 'ROPE_STROKE_SHAPE';
}
