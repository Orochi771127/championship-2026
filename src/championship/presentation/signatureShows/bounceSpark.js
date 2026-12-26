// 劈啪電團 of the thunder pup (B215, move 616). A crackling ball with the face and the ears of a pup jumps out of its collar. It
// bounces three times on its way to the foe, twice as big each time, with a ring of lightning on the floor under it. The last
// time it comes down behind the foe, bigger than a house, light breaks out of it, and it pops like popcorn.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. It bounces in any direction (pack
// `bounce-spark`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const BOUNCE_SPARK = Object.freeze({pack: 'bounce-spark', strike: 86, lands: [85, 80, 0.32], latest: 112, ticks: 168, after: 64, leave: 132});

// The flights: from which tick, how far on the way (0-1), how high, which ball and how big, its radius.
const HOPS = [[23, 0.04, 46, 'small', 0.76, 17], [39, 0.32, 66, 'small', 1.2, 26], [54, 0.58, 92, 'mid', 1.1, 50], [70, 0.82, 128, 'giant', 1, 92], [86, 1]];

export function drawBounceSpark(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BOUNCE_SPARK;
  if (!parts.ready(pack) || tick < 0 || since >= BOUNCE_SPARK.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - BOUNCE_SPARK.strike, -0.01), waits = since == null && tick >= BOUNCE_SPARK.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const clear = (x, y, r = 0) => Math.hypot((x - to.x) / (Math.max(to.width, 60 * big) + r * 2), (y - heart) / (Math.max(to.height, 60 * big) + r * 2)) > 0.6 ? 'top' : 'under'; // nothing before the foe
  const collar = {x: from.x + flip * from.width * 0.24, y: from.y - from.height * 0.3}, rest = {x: to.x, y: to.y - 96 * big}; // where it comes from; where the great ball sits

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('ring', 5, 2, to.x, to.y, {layer: 'under', alpha}); still('giant', 9, blown < 0 ? 1 : 4, rest.x, rest.y, {layer: 'under', flip, alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  const floor = k => ({x: mix(from.x, to.x, k), y: mix(from.y, to.y, k) + (k < 1 ? 10 * size * (1 - k) : 0)});
  // The rings where it touched the floor.
  for (let n = 1; n < 5; n++) {
    const at = floor(HOPS[n][1]), age = n < 4 ? tick - HOPS[n][0] : blown, wide = [0, 0.5, 0.72, 1.02, 1.36][n], life = n < 4 ? 14 : 20; if (age < 0 || age >= life || n < 4 && blown > 6) continue;
    still('ring', 5, Math.floor(age / life * 5), at.x, at.y, {layer: 'under', scale: (n < 4 ? size : big) * wide});
  }

  if (tick >= 9 && tick < 23) { // it charges in the collar
    const t = (tick - 9) / 14; still('small', 5, Math.floor(tick / 3) % 4, collar.x, collar.y, {layer: 'top', flip, scale: size * (0.3 + 0.46 * t)});
    for (let i = 0; i < 6; i++) { const q = ((tick + i * 2.4) % 9) / 9, a = i * 2.4 + 0.5; still('spark', 4, i % 4, collar.x + Math.cos(a) * 44 * (1 - q) * size, collar.y + Math.sin(a) * 38 * (1 - q) * size, {layer: 'top', scale: size * 0.7}); }
  }
  for (let n = 0; n < 4; n++) if (blown < 0) { // on its way; a hit that comes late finds it hopping behind the foe
    const [start, k0, high, clip, scale, radius] = HOPS[n], [end, k1] = HOPS[n + 1], last = n === 3; if (tick < start || tick >= end && !last) continue;
    const own = waits && last, t = own ? ((tick - 86) % 14) / 14 : (tick - start) / (end - start), a = n ? floor(k0) : collar, b = floor(k1), wide = last ? big : size, r = radius * wide;
    const x = own ? to.x : mix(a.x, b.x, t), low = own ? rest.y : mix(n ? a.y - r : a.y, last ? rest.y : b.y - r, t), y = low - (own ? 44 : high) * wide * 4 * t * (1 - t), flat = n > 0 && t < 0.13 || own && t < 0.15;
    const grow = n && t < 0.3 && !own ? mix(0.62, 1, t / 0.3) : 1, count = last ? 9 : 5, i = flat ? (last ? 2 : 4) : last ? Math.floor(tick / 4) % 2 : Math.floor(tick / 3) % 4;
    still(clip, count, i, x, y + (flat ? r * 0.2 : 0), {layer: last ? 'under' : n < 2 ? 'top' : clear(x, y, r), flip, scale: wide * scale * grow});
    for (let j = 1; j < 5; j++) { // sparks fall behind it
      const q = t - j * 0.09; if (q <= 0 || own) continue;
      const sx = mix(a.x, b.x, q) + (some(j, n) - 0.5) * r, sy = mix(n ? a.y - r : a.y, last ? rest.y : b.y - r, q) - high * wide * 4 * q * (1 - q) + (some(j, n + 5) - 0.3) * r + j * 3 * size; still('spark', 4, (j + n) % 4, sx, sy, {layer: last ? 'under' : clear(sx, sy), scale: size * (0.7 + 0.16 * n), flip: j % 2 ? 1 : -1});
    }
  }

  // Behind the foe: 2 squashed, 0 springs up, 3 cracked by its light, 4-5 popped, 6-8 its pieces fly.
  if (blown >= 0 && blown < 38) {
    const i = blown < 4 ? 2 : blown < 7 ? 0 : blown < 12 ? 3 : blown < 15 ? 5 : blown < 20 ? 4 : 6 + Math.floor((blown - 20) / 6), shake = blown >= 7 && blown < 12 ? (tick % 4 < 2 ? 2.4 : -2.4) * big : 0;
    still('giant', 9, i, rest.x + shake, rest.y + (i === 2 ? 20 : 0) * big, {layer: 'under', flip, scale: big * (blown < 4 ? 1.06 : i === 5 ? 1.1 : 1)});
  }
  if (blown >= 0 && blown < 10) still('burst', 7, blown < 3 ? 0 : 1 + Math.floor((blown - 3) / 1.8), to.x, heart, {layer: 'under', scale: big * 0.86});
  if (blown >= 12 && blown < 32) still('burst', 7, 1 + Math.floor((blown - 12) / 3.4), to.x, heart - 16 * big, {layer: blown < 17 ? 'under' : 'top', flip, scale: big * 1.2});

  for (let i = 0; i < 40; i++) { // grains thrown up at the blow that pop in the air, one here, one there; then sparks and popcorn
    const kind = i < 16 ? 0 : i < 28 ? 1 : 2, age = kind === 0 ? blown - i * 0.5 : kind === 1 ? blown - some(i, 1) * 5 : blown - 12 - some(i, 1) * 5, life = [40 + 8 * some(i, 2), 16 + 10 * some(i, 2), 30 + 12 * some(i, 2)][kind]; if (age < 0 || age >= life || blown < 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.7, pop = 8 + 16 * some(i, 6), done = age - pop, up = (70 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.06 + 0.92 * t));
    const x = to.x + side * (kind === 1 ? 50 + 100 * some(i, 3) * out : 46 + 118 * some(i, 3) * out) * big, y = (kind === 2 ? heart : to.y) + ((some(i, 4) - 0.5) * 34 - up + (kind === 2 ? 60 * t : 0) - (kind === 0 && done > 0 && done < 8 ? 9 * Math.sin(done / 8 * Math.PI) : 0)) * big;
    if (kind === 1) still('spark', 4, Math.floor(age / 3 + i) % 4, x, y, {layer: clear(x, y), flip: side, scale: big * 1.3});
    else still('corn', 6, kind === 0 && done < 0 ? 0 : kind === 0 && done < 3 ? 1 : t > 0.84 ? 5 : 2 + Math.floor(age / 6 + i) % 3, x, y, {layer: i % 4 ? clear(x, y) : 'under', flip: side, scale: big * (kind === 0 && done < 0 ? 1 : 1.15), alpha: t > 0.9 ? (1 - t) / 0.1 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...BOUNCE_SPARK, draw: drawBounceSpark});
