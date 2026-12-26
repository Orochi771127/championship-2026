// 冥砂葬咒 of the jackal. Quicksand turns under the foe and a pyramid piles up round it course by course until it stands in the
// dark gate; an eye opens over it and glares, signs of the curse circle; all of it sinks, and the sand shoots up.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `sand-pyramid`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const SAND_PYRAMID = Object.freeze({pack: 'sand-pyramid', strike: 86, lands: [85, 80, 0.13], latest: 112, ticks: 168, after: 66, echo: 24, leave: 132});

export function drawSandPyramid(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = SAND_PYRAMID;
  if (!parts.ready(pack) || tick < 0 || since >= SAND_PYRAMID.after && !again.length) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - SAND_PYRAMID.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const base = to.y - 6 * big;

  if (reducedMotion) for (const age of again) if (age < 26) still('geyser', 7, 3, to.x, to.y + 6 * big, {layer: 'top', scale: big * 0.66, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) if (age < 22) still('geyser', 7, 2 + Math.floor(age / 4.6), to.x, to.y + 6 * big, {layer: 'top', scale: big * 0.66}); // a smaller spout for a further hit
  if (since >= SAND_PYRAMID.after) return true;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('swirl', 10, 0, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) { still('pyramid', 18, 9, to.x, base, {layer: 'under', alpha}); still('front', 6, 2, to.x, to.y, {layer: 'top', alpha}); } else still('geyser', 7, 2, to.x, to.y, {layer: 'top', alpha});
    return true;
  }

  if (tick >= 12 && blown < 40) still('swirl', 10, blown < 20 ? Math.floor(tick / 3) % 6 : 6 + Math.floor((blown - 20) / 5), to.x, to.y, {layer: 'under', scale: big * (blown < 0 ? clamp((tick - 8) / 14, 0.3, 1) : 1)});
  // 0-5 course by course, 6 stands, 7-9 the eye opens, 10-11 glares, 12-17 sinks.
  if (tick >= 22 && blown < 10) {
    const i = tick < 46 ? Math.floor((tick - 22) / 4) : tick < 52 ? 6 : tick < 61 ? 7 + Math.floor((tick - 52) / 3) : tick < 78 ? 10 + Math.floor(tick / 4) % 2 : blown < 0 ? 12 + Math.min(1, Math.floor((tick - 78) / 4)) : 14 + Math.floor(blown / 2.5);
    const shake = blown < 0 && tick >= 70 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still('pyramid', 18, i, to.x + shake, base, {layer: 'under'});
  }
  if (tick >= 34 && blown < 9) still('front', 6, tick < 42 ? Math.floor((tick - 34) / 4) : blown < 0 ? 2 : 3 + Math.floor(blown / 3), to.x, to.y, {layer: 'top'});
  if (tick >= 62 && tick < 80 && blown < 0) still('gaze', 4, tick < 68 ? Math.floor((tick - 62) / 3) : 2 + Math.floor(tick / 2) % 2, to.x, base - 128 * big, {layer: 'top', alpha: 0.42});
  if (tick >= 56 && blown < 8) for (let i = 0; i < 8; i++) { // the signs circle it and close in
    const age = tick - 56 - i * 1.5; if (age < 0) continue;
    const turn = i / 8 * Math.PI * 2 + tick / 26, r = (128 - 44 * clamp((tick - 70) / 16)) * big, back = Math.sin(turn) < 0; still('sign', 4, i % 4, to.x + Math.cos(turn) * r, heart + Math.sin(turn) * r * 0.32 - 6 * big, {layer: back ? 'under' : 'top', scale: big * (back ? 0.85 : 1.05), alpha: Math.min(1, age / 5, blown < 0 ? 1 : 1 - blown / 8)});
  }
  if (blown >= 3 && blown < 34) still('geyser', 7, blown < 8 ? Math.floor((blown - 3) / 2.5) : 2 + Math.floor((blown - 8) / 5.3), to.x, to.y + 6 * big, {layer: 'top', scale: big * 1.06});

  for (let i = 0; i < 40; i++) { // sand runs in while it is built; bricks, puffs and grains when it bursts
    const early = i < 12, age = early ? tick - 20 - i * 2.6 : blown - 3 - some(i, 1) * 6, life = early ? 18 : 26 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1;
    if (early) { still(i % 3 ? 'grain' : 'puff', i % 3 ? 4 : 5, Math.floor(t * (i % 3 ? 4 : 5)), to.x + side * (176 - 110 * t) * big, to.y + (some(i, 3) - 0.6) * 40 * big - 46 * Math.sin(Math.PI * t) * big, {layer: i % 3 ? 'top' : 'under'}); continue; }
    const kind = i % 4 === 0 ? 'brick' : i % 4 === 1 ? 'puff' : 'grain', count = kind === 'puff' ? 5 : 4, way = side * (18 + 150 * some(i, 4) * (1 - (1 - t) ** 1.8)) * big, rise = (kind === 'puff' ? 20 : 90 + 110 * some(i, 5)) * big * Math.sin(Math.PI * Math.min(1, t * 1.05));
    still(kind, count, kind === 'brick' ? Math.floor(age / 3 + i) % 4 : Math.floor(t * count), to.x + way, to.y + (some(i, 6) - 0.4) * 40 * big - rise, {layer: i % 3 ? 'top' : 'under', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** The jackal's own drawings carry the call: nothing moves its body. */
export const show = Object.freeze({...SAND_PYRAMID, draw: drawSandPyramid});
