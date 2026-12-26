// 裂空黑洞 of the black-white mech dragon (AW39, move 413). The floor under the foe comes loose over magenta light; behind it two
// wings of black plates spread and fold to a round frame. In the frame a black hole begins to turn and the tiles of the floor
// fly into it. Then the frame claps shut on the foe from both sides, and the hole bursts out of it.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `wing-hole`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const WING_HOLE = Object.freeze({pack: 'wing-hole', strike: 86, lands: [85, 71, 0.37], latest: 112, ticks: 166, after: 64, leave: 132});

export function drawWingHole(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = WING_HOLE;
  if (!parts.ready(pack) || tick < 0 || since >= WING_HOLE.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - WING_HOLE.strike, -0.01), waits = since == null && tick >= WING_HOLE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 84) / size, 0.8, 1.35);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 104 * big; // the middle of the frame

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pit', 6, 2, to.x, to.y, {layer: 'under', alpha}); still('hole', 11, 4, to.x, mid, {layer: 'under', alpha});
    still('wings', 12, blown < 0 ? 5 : 6, to.x, mid, {layer: 'under', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The floor: 0-1 comes loose, 2 and 3 by turns, 4-5 goes out.
  if (tick >= 10 && blown < 34) still('pit', 6, tick < 24 ? Math.floor((tick - 10) / 7) : blown < 22 ? (blown >= 0 && blown < 8 ? 3 : 2 + Math.floor(tick / 6) % 2) : 4 + Math.floor((blown - 22) / 6), to.x, to.y + 4 * big, {layer: 'under'});
  const clap = blown >= 0 && blown < 6 ? 2 : waits ? 1 : blown > -4.5 && blown < 0 ? (blown < -2 ? 1 : 2) : 0, jolt = blown >= 0 && blown < 8 ? 3 : tick > 56 && blown < 0 ? 0.6 + 1.2 * clamp((tick - 56) / 26) : 0, shake = (tick % 4 < 2 ? jolt : -jolt) * big;
  // The hole: 0-2 opens, 3-8 turns, ever faster, 9-10 is squeezed together.
  if (tick >= 46 && blown < 3) still('hole', 11, tick < 55 ? Math.floor((tick - 46) / 3) : clap ? 8 + clap : 3 + Math.floor((tick - 55) ** 1.25 / 6) % 6, to.x + shake * 0.5, mid, {layer: 'under', scale: big * (tick < 55 ? 1 : 1.02)});
  // The wings: 0-2 spread, 3-4 fold, 5-6 stand, 7-8 clap, 9-11 are thrown open to pieces.
  if (tick >= 22 && blown < 25) {
    const i = tick < 37 ? Math.floor((tick - 22) / 5) : tick < 42 ? 2 : tick < 50 ? 3 + Math.floor((tick - 42) / 4) : clap ? 6 + clap : blown < 0 ? 5 + Math.floor(tick / 5) % 2 : 9 + Math.floor((blown - 6) / 6.4);
    const rise = 1 - smooth((tick - 22) / 9), beat = tick >= 37 && tick < 42 ? 1.05 : clap === 2 ? 1.08 : tick >= 49 && tick < 53 ? 1.06 : 1;
    still('wings', 12, i, to.x + shake, mid + 40 * rise * big, {layer: 'under', scale: big * beat * (blown >= 6 ? 1 + 0.012 * (blown - 6) : 1)});
  }
  if (blown >= 0 && blown < 6) still('burst', 7, Math.min(1, Math.floor(blown / 3)), to.x, heart - 14 * big, {layer: 'under', scale: big * 1.3});
  if (blown >= 6 && blown < 30) still('burst', 7, 2 + Math.floor((blown - 6) / 4.9), to.x, heart, {layer: 'top', scale: big * 1.12});

  for (let i = 0; i < 13; i++) { // tiles of the floor that are drawn into the hole, each on its own bow
    const start = 49 + i * 3.4, age = waits && tick - start >= 24 ? (tick - start) % 26 : tick - start; if (age < 0 || age >= 24 || blown >= 0) continue;
    const t = age / 24, k = t * t, side = i % 2 ? 1 : -1, x0 = side * (70 + 90 * some(i, 1)), y0 = 104 + 40 * (some(i, 2) - 0.4), turn = -side * 1.5 * k, c = Math.cos(turn), s = Math.sin(turn), r = 1 - k;
    const x = (x0 * c - y0 * s) * r, y = (x0 * s + y0 * c) * r - 46 * Math.sin(Math.PI * Math.min(1, t * 1.4)) * (1 - k);
    still('tile', 6, Math.floor(age / 3 + i) % 6, to.x + x * big, mid + y * big, {layer: 'under', flip: side, scale: big * (1.1 - 0.85 * k)});
  }
  for (let i = 0; i < 20; i++) { // light that winds into it
    const age = tick - 54 - i * 1.6; if (age < 0 || blown >= 0) continue;
    const t = age % 15 / 15, a = some(i, 3) * Math.PI * 2 + 2.2 * t, r = 150 * (1 - t) ** 1.2;
    still('spark', 4, Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * r * big, mid + Math.sin(a) * r * big, {layer: 'under'});
  }
  if (blown >= 0) for (let i = 0; i < 40; i++) { // and all that it had swallowed comes out again
    const age = blown - 5 - some(i, 1) * 5, life = 26 + 24 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, stone = i % 5 < 2, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 2, r = 46 + (60 + 80 * some(i, 4)) * out;
    still(stone ? 'tile' : 'spark', stone ? 6 : 4, stone ? Math.floor(age / 3 + i) % 6 : Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * r * 1.1 * big, heart + (Math.sin(a) * r * 0.75 + (stone ? 92 * t * t - 34 * Math.sin(Math.PI * t) : -10 * t)) * big, {layer: i % 3 ? 'top' : 'under', flip: i % 4 < 2 ? 1 : -1, scale: big * (stone ? 0.95 - 0.4 * t : 1.3), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...WING_HOLE, draw: drawWingHole});
