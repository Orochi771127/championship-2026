// Close-fight body motion (Owner 2026-12-29: 「像格鬥動作有位移有旋轉有出拳」, 「以對手為中心然後環繞，而不是自己轉圈圈」,
// 「雖然是2D遊戲，可是可不可以用3D的思維」).
//
// The pictures are flat, the places are not: the ground has a width and a depth and a body has a height over it. A combo with
// the body cue `brawl` runs round its foe on that ground, always looking at it, and strikes from where it has got to. In front
// of the foe it is nearer (larger, drawn over it), behind the foe it is farther (smaller, hidden by it); a leap leaves the
// shadow on the ground. Its drawing turns with it: back, side, front and side again. The body never turns on its own spot. Presentation only: the arena keeps both bodies, the damage and
// the beats where they are, and the body is back on its place when the combo ends.
const TAU = Math.PI * 2;
const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
const FLOOR = 0.72; // the ground is seen from above: a step up the picture is shorter than one across it
const DEPTH = 0.13; // how much larger the nearest point of the ring is drawn than its middle

/** A place on the ring round a foe: `angle` in the picture's plane (0 right, a quarter turn = towards the viewer). */
export function ringPlace(bx, by, angle, gap) {
  const near = Math.sin(angle);
  return { x: bx + Math.cos(angle) * gap, y: by + near * gap * FLOOR, scale: 1 + DEPTH * near };
}

/** How the angle from foe to body moves on from one frame to the next without a jump at half a turn. */
export function followAngle(before, bx, by) {
  const now = Math.atan2(-by, -bx);
  if (before == null || Math.hypot(bx, by) < 14) return before ?? now;
  return before + Math.atan2(Math.sin(now - before), Math.cos(now - before));
}

/** Which way a body on the ring looks: at its foe, from where it has got to (`x`, `y` from its own feet, the foe at `bx`, `by`).
 *  With this the drawing turns through its front, side and back as it runs round (Owner 2026-12-29), not only left and right. */
export const brawlLook = (bx, by, x = 0, y = 0) => Math.atan2((by - y) / FLOOR, bx - x);

/**
 * The body at one moment of a combo.
 * index = blow being thrown (1 = the first after the opening one), count = blows in the combo, ph = 0..1 through its beat,
 * beat = seconds, bx/by = foe from the caster's feet, facing = +1 / -1 as the drawing faces now, base = the angle from the foe
 * to the caster's own feet (followAngle), way = +1 / -1 round the foe, lap = how much of the ring the combo runs (half: the
 * last blow comes from behind, brawlHome runs the rest).
 * near = how far it still keeps to the ring: below 1 the foe has got away and the body stays with its own feet.
 * Returns the offset on the ground (x, y), the height above it, the size, the tilt, and the horizontal factor of the drawing.
 */
export function brawlPose({ index, count, ph, beat, bx, by, facing, base = Math.atan2(-by, -bx), way = 1, lap = 1 }) {
  const steps = Math.max(1, count - 1), last = index >= steps, gap = clamp(Math.hypot(bx, by), 46, 70);
  // One lap in all; each blow has its share of it: run on, plant the feet, strike.
  const run = last ? 0.62 : 0.6, go = clamp(ph / run), k = go * go * (3 - 2 * go);
  const angle = base + way * TAU * lap * (clamp(index - 1, 0, steps) + k) / steps;
  const hit = Math.sin(Math.PI * clamp((ph - run * 0.92) / (1 - run * 0.92)) * 0.5);
  const place = ringPlace(bx, by, angle, gap - (last ? 26 : 18) * hit);
  // Onto the ring from its own feet at the start, back to them at the end, and never after a foe that got away.
  const on = index > 1 ? 1 : clamp(ph / 0.25), near = clamp((230 - Math.hypot(bx, by)) / 80) * on;
  const lift = last ? Math.min(58, beat * 150) * Math.sin(Math.PI * clamp((ph - 0.3) / 0.65)) : 0;
  const x = place.x * near, y = place.y * near, side = bx - x < 0 ? -1 : 1;
  return { x, y, angle, near, lift: Math.max(0, lift), scale: 1 + (place.scale - 1) * near, moving: go > 0.05 && go < 1,
    // Seen from the side it leans into the blow; seen from the front or the back there is no side to lean to.
    tilt: clamp(-1.6 * Math.cos(angle), -1, 1) * (0.16 * Math.sin(Math.PI * go) + (last ? 0.42 : 0.26) * hit), scaleX: side * facing < 0 ? -1 : 1 };
}

/** Where the body is `t` seconds after a combo that ended at `end`, and how large it is drawn there: a whole lap, or a foe that
 *  got away, steps back to its feet; a half lap stands a moment behind the foe and then runs the other half. Null = back on its own feet. */
export function brawlHome(end, t) {
  if (!end.half || (end.near ?? 1) < 1) {
    const left = t < 0.14 ? (1 - t / 0.14) ** 2 : 0;
    return left ? { x: end.x * left, y: end.y * left, scale: 1 + ((end.scale ?? 1) - 1) * left } : null;
  }
  const wait = 0.1, run = 0.24, k = clamp((t - wait) / run);
  if (k >= 1) return null;
  const way = end.angle >= end.base ? 1 : -1, s = k * k * (3 - 2 * k), gap = Math.hypot(end.bx, end.by);
  const from = Math.hypot(end.x - end.bx, (end.y - end.by) / FLOOR);
  const at = ringPlace(end.bx, end.by, end.angle + (end.base + way * TAU - end.angle) * s, from + (gap - from) * s);
  // The ring lies flatter than its own feet may stand: the last steps meet them.
  return { x: at.x, y: at.y - s * end.by * (1 - FLOOR), scale: at.scale + (1 - at.scale) * s };
}
