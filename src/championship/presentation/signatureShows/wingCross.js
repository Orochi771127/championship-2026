// The red eagle's special. Four golden corners close in on the foe; one wing cuts from above, the other from the side, and
// the two bars of light stay as a cross with a jewel in it; it is thrown open, an arm to every side, and feathers sink.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `wing-cross`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const WING_CROSS = Object.freeze({pack: 'wing-cross', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const FIRST = 14; // ticks between the cut from above and the one from the side

export function drawWingCross(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = WING_CROSS;
  if (!parts.ready(pack) || tick < 0 || since >= WING_CROSS.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - WING_CROSS.strike, -0.01), big = size * clamp(to.height / (120 * size), 0.85, 1.35), cut = blown + FIRST;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, layer: 'top', ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 20) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('mark', 6, 4, to.x, heart, {alpha}); else { still('cross', 8, 1, to.x, heart, {layer: 'under', alpha}); still('cross', 8, 3, to.x, heart, {alpha}); }
    return true;
  }

  if (tick >= 24 && cut < 0) still('mark', 6, tick < 48 ? Math.floor((tick - 24) / 6) : Math.floor(tick / 6) % 2 ? 4 : 5, to.x, heart);
  // Both bars are behind the foe as soon as they have cut it: it hangs before its own cross.
  if (cut >= 0 && blown < 2) still('fall', 5, cut < 4.5 ? Math.floor(cut / 1.5) : 3 + Math.floor(cut / 4) % 2, to.x, heart, {layer: cut < 5 ? 'top' : 'under', scale: big * 1.12});
  if (blown >= -2 && blown < 2) still('sweep', 5, Math.min(2, Math.floor((blown + 2) / 1.4)), to.x, heart, {flip: flip === 1 ? 1 : -1, scale: big * 1.12});
  if (blown >= 2 && blown < 14) still('cross', 8, Math.floor(blown / 3) % 2, to.x, heart, {layer: 'under', flip, scale: big * 1.12});
  if (blown >= 14 && blown < 40) still('cross', 8, 2 + Math.floor((blown - 14) / 4.4), to.x, heart, {scale: big * 1.12});

  for (let i = 0; i < 12; i++) { // sparks at both cuts and when it opens
    const start = i < 3 ? -FIRST + 3 : i < 7 ? 1 : 14, age = blown - start - some(i, 1) * 3, life = 12 + 6 * some(i, 2); if (age < 0 || age >= life) continue;
    const a = some(i, 3) * Math.PI * 2, r = (30 + 60 * some(i, 4)) * big; draw('glint', age / life, to.x + Math.cos(a) * r, heart + Math.sin(a) * r);
  }
  for (let i = 0; i < 24; i++) {
    const age = blown - (i < 8 ? 1 : 13) - some(i, 5) * 5, life = 34 + 18 * some(i, 6); if (age < 0 || age >= life) continue;
    const t = age / life, a = some(i, 7) * Math.PI * 2, r = (24 + 104 * some(i, 8)) * big * (1 - (1 - t) ** 3);
    still(i % 3 ? 'plume-r' : 'plume-w', 6, Math.floor(age / 6 + i) % 6, to.x + Math.cos(a) * r + Math.sin(age / 8 + i) * 7 * big, heart + Math.sin(a) * r * 0.75 + 62 * t * t * big, {layer: i % 3 ? 'top' : 'under', flip: i % 2 ? 1 : -1, alpha: t > 0.85 ? (1 - t) / 0.15 : 1});
  }
  return true;
}

/** Its own drawings carry both strokes: nothing moves its body. */
export const show = Object.freeze({...WING_CROSS, draw: drawWingCross});
