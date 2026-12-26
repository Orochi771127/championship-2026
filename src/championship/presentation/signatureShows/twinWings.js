// The winged judge's special (UL03, move 592). A seal of two wings opens under the foe; a wing as high as a tower grows on each
// side of it, spreads, draws back, and the two clap shut with the foe between them: a cross of light from their tips. Then the
// wings go to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `twin-wings`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const TWIN_WINGS = Object.freeze({pack: 'twin-wings', strike: 86, lands: [85, 84, 0.09], latest: 112, ticks: 164, after: 62, leave: 132});

export function drawTwinWings(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = TWIN_WINGS;
  if (!parts.ready(pack) || tick < 0 || since >= TWIN_WINGS.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - TWIN_WINGS.strike, -0.01), big = size * clamp(Math.max(to.height / 116, to.width / 96) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const half = Math.max(46 * big, to.width * 0.55), wing = (i, out, lift, look) => { for (const side of [-1, 1]) still('wing', 18, i, to.x + side * out, to.y - 6 * big + lift, {layer: 'under', flip: side, ...look}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('seal', 9, 3, to.x, to.y, {layer: 'under', alpha}); wing(blown < 0 ? 6 : 11, half, 0, {alpha}); if (blown >= 0) still('cross', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  if (tick >= 12 && blown < 34) still('seal', 9, tick < 28 ? Math.floor((tick - 12) / 4) : blown < 0 ? tick < 62 ? 3 : 4 : blown < 18 ? 4 : 6 + Math.floor((blown - 18) / 5.4), to.x, to.y, {layer: 'under'});
  // 0-2 grow folded, 3-5 spread, 6-7 stand, 8-9 draw back, 10-12 clap shut, 13-17 to pieces.
  if (tick >= 24 && blown < 30) {
    const i = tick < 36 ? Math.floor((tick - 24) / 4) : tick < 50 ? 3 + Math.floor((tick - 36) / 4.7) : tick < 66 ? 6 + Math.floor(tick / 5) % 2 : blown < -6 ? 8 + (tick < 71 ? 0 : 1) : blown < -2 ? 10 : blown < 5 ? 11 : blown < 10 ? 12 : 13 + Math.floor((blown - 10) / 4);
    const back = 30 * smooth((tick - 64) / 12), shut = smooth((blown + 7) / 6), out = half + (18 + back) * big * (1 - shut) - 8 * big * shut, beat = tick >= 50 && tick < 66 ? 3 * Math.sin(tick / 4) * big : 0;
    wing(i, out, beat + (blown > 10 ? ((blown - 10) / 20) ** 2 * 60 * big : 0));
  }
  if (blown >= -1 && blown < 24) still('cross', 7, blown < 3 ? Math.floor((blown + 1) / 2) : 2 + Math.floor((blown - 3) / 4.3), to.x, heart, {layer: blown < 3 ? 'under' : 'top', scale: big * 1.1});
  if (blown >= -3 && blown < 18) for (const side of [-1, 1]) still('gust', 6, Math.floor((blown + 3) / 3.6), to.x + side * (half + 14 * big), to.y - 10 * big, {layer: 'under', flip: side});

  for (let i = 0; i < 36; i++) { // sparks off the tips while they stand; pieces of skin and light afterwards
    const early = i < 12, side = i % 2 ? 1 : -1, age = early ? tick - 46 - i * 2.4 : blown - (i % 3 ? some(i, 1) * 5 : 9 + some(i, 1) * 8), life = early ? 18 : 28 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life;
    if (early) { still('spark', 4, Math.floor(t * 4), to.x + side * (half + (24 + 76 * some(i, 3)) * big), to.y - (60 + 120 * some(i, 4) - 50 * t) * big, {layer: 'under'}); continue; }
    const way = side * (20 + 120 * some(i, 5) * (1 - (1 - t) ** 2)) * big, up = (30 + 130 * some(i, 6)) * big, y = i % 3 ? heart - up * Math.sin(Math.PI * t) * 0.7 + 30 * t * big : to.y - up * (1 - t * t) - 10 * big;
    still(i % 3 ? 'spark' : 'scale', 4, i % 3 ? Math.floor(t * 4) : Math.floor(age / 4 + i) % 4, to.x + way, y, {layer: i % 4 ? 'top' : 'under', flip: side, alpha: t > 0.85 ? (1 - t) / 0.15 : 1});
  }
  return true;
}

/** Its own drawings carry the clap: nothing moves its body. */
export const show = Object.freeze({...TWIN_WINGS, draw: drawTwinWings});
