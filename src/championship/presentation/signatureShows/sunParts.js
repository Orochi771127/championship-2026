// What the shows of the solar lion's moves share: where things are between the two bodies, the sun on
// the floor under the foe, the burning line in the air with its feathers, and the sun that opens round the foe.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
/** Fixed "chance": the same sparks every time. */
export const some = (i, salt) => { const n = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return n - Math.floor(n); };

const HEADINGS = [[-68, 'U'], [-23, 'UR'], [23, 'R'], [68, 'DR'], [91, 'D']]; // up to this many degrees on the floor

/** Sizes, places and angles that follow from the two bodies. `from`/`to`: {x, y (the floor under it), width, height} in px. */
export function layout({from, to, side}) {
  const size = clamp(from.height / 120, 0.3, 2.4), chest = from.y - from.height * 0.5, heart = to.y - to.height * 0.46;
  const dx = to.x - from.x, dy = heart - chest, flip = Math.sign(dx) || side || 1, far = Math.hypot(dx, dy) || 1;
  const angle = Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI, floor = Math.atan2((to.y - from.y) / 0.6, Math.abs(dx)) * 180 / Math.PI;
  return {size, chest, heart, flip, far, ux: dx / far, uy: dy / far, angle: clamp(Math.round(angle / 15), -6, 6) * 15, heading: HEADINGS.find(([deg]) => floor <= deg)[1]};
}

/** The sun on the floor under the foe, lit ray by ray from tick 34, says where it will go. `blown`: ticks from the blow. */
export function drawMark(draw, {to, tick}, {size}, blown) {
  if (tick >= 34 && blown < 9) draw('mark', blown < 0 ? Math.min(0.74, (tick - 34) / 40 * 0.75) : 0.75 + blown / 9 * 0.25, to.x, to.y, {layer: 'under', scale: size * clamp(to.width / (92 * size), 0.8, 1.9)});
}

/** Sparks that are drawn in to a point while the blow is being gathered. */
export function drawGather(draw, tick, first, x, y, size) {
  for (let i = 0; i < 16; i++) {
    const age = tick - first - i * 2.6; if (age < 0 || age >= 16) continue;
    const t = age / 16, a = some(i, 1) * Math.PI * 2, r = (1 - t * t) * (96 + 60 * some(i, 2)) * size;
    draw('spark', 0.7 - t * 0.6, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, {layer: 'top'});
  }
}

/** The burning line behind what flies, and the feathers of fire it loses all along: `when(s)` is the tick it passes `s`. */
export function drawWake(draw, {to}, {size, far, ux, uy, angle, flip}, {at, when, blown, start, way, tail, end}) {
  const reach = 58 * size * Math.max(0.72, 1 / Math.hypot(ux, uy / 0.6));
  for (let s = start, i = 0; s < end && i < 24; s += reach, i++) {
    const age = blown - when(s) - 1.2; if (age < 0 || age >= 15 || s > way - tail) continue;
    const spot = at(s); draw(`trail-${angle}`, age / 15, spot.x, spot.y, {layer: s < far - to.width * 0.3 ? 'under' : 'top', flip});
  }
  for (let i = 0; i < 22; i++) {
    const s = (i + 0.3 + some(i, 3) * 0.6) / 22 * end, age = blown - when(s) - 1 - some(i, 4) * 4, life = 40 + some(i, 5) * 26; if (age < 0 || age >= life) continue;
    const t = age / life, spot = at(s), out = (some(i, 6) * 2 - 1) * 46 * (1 - (1 - t) ** 3), up = (24 + 34 * some(i, 7)) * Math.sin(Math.PI * Math.min(1, t * 1.6)) - 58 * t * t;
    draw(`feather-${i % 2 ? 'a' : 'b'}`, t, spot.x + (-uy * out + Math.sin(age / 7 + i) * 6 * t) * size, spot.y + (ux * out * 0.6 - up) * size, {layer: i % 3 ? 'top' : 'under'});
  }
}

/** The sun that opens round the foe; hollow after two ticks, so the foe is seen. */
export function drawBurst(draw, {to}, {size, heart}, blown) {
  if (blown >= 0 && blown < 27) draw('burst', blown < 2 ? 0.05 : (1 + (blown - 2) / 25 * 8) / 9, to.x, heart, {layer: 'top', scale: size * clamp(to.height / (120 * size), 0.75, 1.5)});
}
