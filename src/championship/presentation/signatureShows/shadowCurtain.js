// 幽幕冥光 of the reaper with the violet scythe (AW28, move 389). A heavy violet theatre curtain falls behind the foe from a rod of
// bone. A light goes on, and only the shadow of a giant scythe is seen on the cloth: it is drawn back, and in one stroke
// curtain and shadow are cut. Pale light bursts through the slit, the lower half drops, and all of it goes to rags.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `shadow-curtain`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const SHADOW_CURTAIN = Object.freeze({pack: 'shadow-curtain', strike: 86, lands: [89, 50, 0.5], latest: 112, ticks: 164, after: 62, leave: 132});

export function drawShadowCurtain(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SHADOW_CURTAIN;
  if (!parts.ready(pack) || tick < 0 || since >= SHADOW_CURTAIN.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SHADOW_CURTAIN.strike, -0.01), waits = since == null && tick >= SHADOW_CURTAIN.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 86 * big; // the curtain's pivot is 90 above its hem

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('curtain', 18, blown < 0 ? 8 : 13, to.x, mid, {layer: 'under', flip: -flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', flip: -flip, alpha});
    return true;
  }

  // 0 the rod, 1-3 falls, 4-5 hangs, 6 the light, 7 the shadow, 8-9 drawn back, 10-11 the stroke, 12 cut, 13-14 gapes, 15-17 to rags.
  if (tick >= 10 && blown < 34) {
    const i = tick < 19 ? 0 : tick < 28 ? 1 + Math.floor((tick - 19) / 4.5) : tick < 32 ? 3 : tick < 42 ? 4 + Math.floor((tick - 32) / 5) : tick < 46 || tick >= 48 && tick < 50 ? 6 : tick < 50 ? 4 : blown < -26 ? 7 : blown < -18 ? 8 : waits || blown < -5 ? 9 : blown < -2.5 ? 10 : blown < 0 ? 11 : blown < 4 ? 12 : blown < 9 ? 13 : blown < 16 ? 14 : 15 + Math.floor((blown - 16) / 6);
    const drop = tick < 17 ? -70 * (1 - (tick - 10) / 7) ** 1.5 : tick < 21 || tick >= 28 && tick < 31 ? 3 : 0, shake = waits || i === 9 ? (tick % 4 < 2 ? 0.8 : -0.8) : blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 2 : -2) : 0;
    still('curtain', 18, i, to.x + shake * big, mid + drop * big, {layer: 'under', flip: -flip, alpha: clamp((tick - 9) / 4)});
  }
  if (blown >= 0 && blown < 29) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5), to.x, heart, {layer: blown < 9 ? 'under' : 'top', flip: -flip, scale: big * (blown < 4 ? 0.98 : 1.08)});

  for (let i = 0; i < 48; i++) { // shadow that the hem beats out of the floor and that creeps along it; then rags and drops of light
    const early = i < 18, age = early ? tick - (i < 8 ? 27 : 34 + (i - 8) * 5) : blown - some(i, 1) * 8 - (i % 4 ? 0 : 12), life = early ? 20 : 22 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 2;
    if (early) { still('wisp', 5, Math.floor(t * 5), to.x + side * (i < 8 ? 40 + 26 * (i >> 1) + 34 * out : 60 + 86 * some(i, 3)) * big, to.y + (4 - 14 * t + 12 * some(i, 4)) * big, {layer: 'under', flip: side, scale: big * (0.7 + 0.4 * some(i, 5))}); continue; }
    const rag = i % 3 !== 0, x = to.x + side * (30 + 120 * some(i, 3) * (0.4 + 0.6 * out)) * big, y = to.y - (rag ? 40 + 160 * some(i, 4) + 34 * Math.sin(Math.PI * t) - 130 * t * t : 30 + 130 * some(i, 4) + 40 * out) * big;
    still(rag ? 'scrap' : 'spark', 4, rag ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (rag ? 1.1 : 1.5), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SHADOW_CURTAIN, draw: drawShadowCurtain});
