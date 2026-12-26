// What every partner's special is staged with: small curves, a fixed kind of chance, and the sizes, places and angles that
// follow from the two bodies.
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

/** The battle decides when a special's damage comes, and that is not the same for all: `lands` = [at the earliest, or from
 * this tick on, plus so much per px between the two]. Without it: tick 85, when the opening is over. */
export const landsAt = (look, far = 0) => Math.round(Math.max(look.lands?.[0] ?? 85, (look.lands?.[1] ?? 0) + (look.lands?.[2] ?? 0) * far));
/** The battle's tick -> the tick of the show and of the caster's drawings, so that both strike when the damage comes. The way
 * there is slower (or faster); the last ticks before the blow and all after it keep their pace. `late`: landsAt - 85. */
export function showTick(tick, late, strike = 86) {
  const hold = strike - 8;
  return !late || tick < 0 ? tick : tick < hold + late ? Math.round(tick * hold / (hold + late)) : tick - late;
}
