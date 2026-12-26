// 日輪獅神拳 (the solar lion's special). A sun ring opens behind him and swings round to stand before him like a gate; he
// punches through it, and out of the ring comes a giant gauntlet with a mane of fire. It goes through the foe and on, a sun
// opens where it struck, feathers of fire sink along the whole way, and the ring falls to pieces.
//
// One show for every mode, like bambooGrove.js: who, whom and which tick (1/60 s), nothing of a battle. The fist takes its
// angle from the two bodies, so any direction works (pack `sun-fist`, scripts/vfx/specials).
import {clamp, layout, mix, smooth} from './stage.js';
import {drawBurst, drawGather, drawMark, drawWake} from './sunParts.js';

export const SUN_FIST = Object.freeze({pack: 'sun-fist', strike: 86, latest: 112, ticks: 182, after: 80, leave: 132});

const RING = 1.45, FIST = 1.35; // the ring is far taller than he is, the fist nearly as tall as he is
const FLIGHT = 6, BEYOND = 15; // ticks from the ring to the foe; and on, until it has burnt out
const SWING = [18, 32]; // the ring comes round to the front
const VIEW = {R: 'side', UR: 'slant', DR: 'slant', U: 'front', D: 'front'};

export function drawSunFist(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SUN_FIST;
  if (!parts.ready(pack) || tick < 0 || since >= SUN_FIST.after) return false;
  const place = layout(show), {size, chest, heart, flip, far, ux, uy, angle, heading} = place, blown = since ?? Math.min(tick - SUN_FIST.strike, -0.01);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // He leaps for the blow; the ring goes with him.
  const leap = reducedMotion ? 0 : smooth((tick - 56) / 12) * (1 - smooth((tick - 80) / 8)) * 0.17 * from.height;
  // It stands an arm's length before him, but never past the middle of the way.
  const gap = Math.min(66 * size, far * 0.5) * (reducedMotion ? 1 : smooth((tick - SWING[0]) / (SWING[1] - SWING[0])));
  const at = s => ({x: from.x + ux * s, y: chest + uy * s - leap * clamp(1 - s / far)}), ring = at(gap), big = {layer: 'under', scale: size * RING};

  drawMark(draw, show, place, blown);

  if (reducedMotion) {
    if (blown < 14) still(`gate-${VIEW[heading]}`, 12, 3, ring.x, ring.y, {...big, alpha: Math.min(clamp(tick / 10), blown < 0 ? 1 : 1 - blown / 14)});
    if (tick >= 60 && blown < 0) still(`fist-${angle}`, 3, 0, ring.x, ring.y, {layer: 'top', flip, scale: size});
    if (blown >= 0 && blown < 24) still('burst', 9, 4, to.x, heart, {layer: 'top', scale: size * 0.95, alpha: 1 - blown / 24});
    return true;
  }

  // 0-2 the ring swings round, 3-6 it turns, 7-11 it falls to pieces.
  if (tick < SWING[0]) still('ring', 10, tick < 11 ? Math.floor(tick / 11 * 6) : 6 + Math.floor(tick / 2) % 4, ring.x, ring.y, big);
  else {
    const i = tick < SWING[1] ? Math.floor((tick - SWING[0]) / (SWING[1] - SWING[0]) * 3) : blown < 4 ? 3 + Math.floor(tick / (tick < 62 ? 3 : 1.5)) % 4 : 7 + Math.floor((blown - 4) / 5);
    if (i < 12) still(`gate-${VIEW[heading]}`, 12, i, ring.x, ring.y, {...big, flip});
  }

  // The light gathers in the ring until he strikes through it.
  if (blown < -FLIGHT) {
    drawGather(draw, tick, 32, ring.x, ring.y, size);
    if (tick >= 38) still('core', 6, tick < 70 ? Math.floor((tick - 38) / 8) : 4 + Math.floor(tick / 3) % 2, ring.x, ring.y, {layer: 'under', scale: size * 1.25});
  }

  const beyond = 190 * size, step = far / FLIGHT * 0.5;
  const way = blown < 0 ? mix(gap, far, clamp((blown + FLIGHT) / FLIGHT)) : far + Math.min(beyond, blown * step);
  if (blown >= -FLIGHT && blown < BEYOND && way < far + beyond) {
    const spot = at(way), out = (blown + FLIGHT) / 3;
    if (out < 1) still(`grow-${angle}`, 3, Math.floor(out * 3), spot.x, spot.y, {layer: 'top', flip, scale: size * FIST});
    else still(`fist-${angle}`, 3, Math.floor(tick / 2) % 3, spot.x, spot.y, {layer: 'top', flip, scale: size * FIST});
  }
  if (blown > -FLIGHT) drawWake(draw, show, place, {at, blown, way, start: gap + 10 * size, tail: 60 * size, end: far + beyond,
    when: s => s <= far ? mix(-FLIGHT, 0, clamp((s - gap) / (far - gap))) : (s - far) / step});
  drawBurst(draw, show, place, blown);
  return true;
}

/** The lion's own drawings carry his crouch and his leap: nothing moves his body. */
export const show = Object.freeze({...SUN_FIST, draw: drawSunFist});
