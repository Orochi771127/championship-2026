// 地嘯重拳 of the lava pangolin (AW10, move 457). Two giant paws of rock reach over the edge of the floor beside it and shake it
// out like a carpet: a small fold runs over the slabs, then a high one that rides on lava, up to the foe. Beside the foe the
// slabs fold up to an arm with a fist, which leans back and comes down.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The slabs lie across the way to the foe, in any
// direction (pack `floor-carpet`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const FLOOR_CARPET = Object.freeze({pack: 'floor-carpet', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

export function drawFloorCarpet(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FLOOR_CARPET;
  if (!parts.ready(pack) || tick < 0 || since >= FLOOR_CARPET.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - FLOOR_CARPET.strike, -0.01), waits = since == null && tick >= FLOOR_CARPET.strike, big = size * clamp(Math.max(to.height / 108, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The way over the floor, and the rows of slabs on it.
  const dx = to.x - from.x, dy = (to.y - from.y) / 0.6, floor = Math.hypot(dx, dy), fx = floor > 1 ? dx / floor : flip, fy = floor > 1 ? dy / floor : 0, start = Math.min(30 * size, floor * 0.3), count = Math.round(clamp((floor - start) / (35 * size), 1, 11)), step = (floor - start) / count;
  const row = i => ({x: from.x + fx * (start + step * i), y: from.y + fy * (start + step * i) * 0.6}), base = {x: to.x + flip * Math.max(74 * big, to.width * 0.5 + 40 * big), y: to.y - 20 * big};
  const paws = [-1, 1].map(s => ({x: from.x - fx * 4 * size - fy * s * 92 * size, y: from.y - fy * 3 * size + fx * s * 60 * size + (Math.abs(fx) > 0.5 ? 10 * size : 0)})).sort((a, b) => a.y - b.y);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (let i = 0; i < count; i++) still(`row-${heading}`, 5, 0, row(i).x, row(i).y, {layer: 'under', flip, scale: size, alpha});
    still('fist', 12, blown < 0 ? 3 : 8, base.x, base.y, {layer: 'under', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The fold: how far (in rows) the small one and the high one are. 0 lies, 1 is lifted, 2 high, 3 falls, 4 breaks.
  const small = (tick - 32) / 14 * (count + 1) - 1, high = (tick - 49) / 19 * (count + 1.5) - 1.5, order = [...Array(count + 1).keys()].sort((a, b) => row(a).y - row(b).y);
  for (const i of order) {
    const born = tick - 27 - i * 13 / (count + 1), over = blown - 4 - i * 9 / (count + 1); if (born < 0 || over >= 12) continue;
    const a = small - i, b = high - i, near = i >= count - 1 && tick > 66 ? 0 : 1;
    const stage = over >= 5 ? 4 : b > -1.1 && b < -0.3 ? 1 : b >= -0.3 && b < 1.2 ? 2 : b >= 1.2 && b < 2.1 ? 3 : a > -0.5 && a < 0.5 ? 1 : 0;
    const spot = row(i), shake = blown >= 0 && blown < 7 ? (tick % 4 < 2 ? 1.6 : -1.6) * size : 0;
    still(`row-${heading}`, 5, stage * (stage === 4 ? 1 : near), spot.x, spot.y + shake - (blown > 0 && blown < 9 ? 5 * Math.sin(blown / 9 * Math.PI) * size : 0), {layer: 'under', flip, scale: size * (born < 4 ? 0.86 : 1.02)});
  }
  // The paws: 0-2 come up, 3 grip, 4-5 shake, 6-8 to pieces.
  if (tick >= 10 && tick < 86) for (const [k, spot] of paws.entries()) {
    const age = tick - 10 - k * 3; if (age < 0) continue;
    const i = age < 15 ? Math.floor(age / 5) : tick < 30 ? 3 : tick < 68 ? [3, 4, 5, 4][Math.floor((tick - 30) / 4.6) % 4] : 6 + Math.floor((tick - 68) / 6), shake = age < 15 || tick > 48 && tick < 56 ? (tick % 4 < 2 ? 1.6 : -1.6) * size : 0;
    still('claw', 9, i, spot.x + shake, spot.y, {layer: k ? 'top' : 'under', flip: k ? -1 : 1, scale: size * 0.86});
  }
  // The fist: 0-2 folds up, 3 stands, 4 glows, 5 leans back, 6-7 comes down, 8 lies, 9-11 to pieces.
  if (tick >= 60 && blown < 32) {
    const i = tick < 69 ? Math.floor((tick - 60) / 3) : tick < 73 ? 3 : waits ? 4 + Math.floor(tick / 5) % 2 : blown < -9 ? 4 : blown < -4.5 ? 5 : blown < -2.2 ? 6 : blown < 0 ? 7 : blown < 14 ? 8 : 9 + Math.floor((blown - 14) / 6);
    const shake = tick < 69 || waits || blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0;
    still('fist', 12, i, base.x + shake, base.y + shake * 0.5, {layer: 'under', flip, scale: big * (blown >= 0 && blown < 4 ? 1.12 : 1.05)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x + flip * (blown < 4 ? 16 : 6) * big, heart + 12 * big, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.05});

  for (let i = 0; i < 38; i++) { // chips and sparks from the crest of the fold; then slabs and lava out of the blow
    const early = i < 14, age = early ? tick - 50 - i * 1.25 : blown - some(i, 1) * 6, life = early ? 18 : 28 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = i % 3 ? 'chip' : 'ember', k = clamp((i * 1.25 + 1) / 19 * (count + 1.5) - 1.5, 0, count), spot = row(k), wide = (some(i, 3) - 0.5) * 130 * size;
    const x = early ? spot.x - fy * wide + side * 20 * t * size : to.x + flip * 14 * big + side * (36 + 124 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big;
    const y = early ? spot.y + fx * wide * 0.6 - (34 + 64 * Math.sin(Math.PI * t * 0.95)) * size : to.y + ((some(i, 4) - 0.4) * 46 - (60 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t))) * big;
    still(clip, 4, clip === 'chip' ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: (early ? size : big) * (clip === 'chip' ? 1.35 - 0.6 * t : 1.3)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FLOOR_CARPET, draw: drawFloorCarpet});
