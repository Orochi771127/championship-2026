// 聖砲雙彈 of the armoured rabbit (UL16). Two shots. The first one does not hurt: where it bursts, light draws a winged cross
// behind the foe. The second one goes into the middle of the cross, and all of it lets go at once.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `holy-cross`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const HOLY_CROSS = Object.freeze({pack: 'holy-cross', strike: 86, lands: [88, 80, 0.39], latest: 112, ticks: 168, after: 66, echo: 22, leave: 132});

export function drawHolyCross(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = HOLY_CROSS;
  if (!parts.ready(pack) || tick < 0 || since >= HOLY_CROSS.after && !again.length) return false;
  const {size, chest, heart, flip} = layout(show), blown = since ?? Math.min(tick - HOLY_CROSS.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const gun = {x: from.x + flip * from.width * 0.5, y: chest + from.height * 0.08}, middle = Math.min(heart - 22 * big, to.y - 112 * big);

  if (reducedMotion) for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.56, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) if (age < 20) still('burst', 7, 2 + Math.floor(age / 4), to.x, heart, {layer: 'top', scale: big * 0.56}); // the hits that follow
  if (since >= HOLY_CROSS.after) return true;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('cross', 14, blown < 0 ? 4 : 7, to.x, middle, {layer: 'under', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.9, alpha});
    return true;
  }

  for (const [at, hit] of [[18, 32], [72, 86]]) { // two shots, each with its flash
    if (tick >= at && tick < at + 10) still('muzzle', 4, Math.floor((tick - at) / 2.5), gun.x, gun.y, {layer: 'top', flip, scale: size * 0.9});
    if (tick >= at + 2 && (at < 50 ? tick < hit : blown < 0)) { const k = clamp((tick - at - 2) / (hit - at - 2)) ** 1.3; still('shell', 4, Math.floor(tick / 2) % 4, mix(gun.x, to.x - flip * to.width * 0.3, k), mix(gun.y, heart, k), {layer: 'top', flip}); }
  }
  if (tick >= 32 && tick < 46) still('burst', 7, 2 + Math.floor((tick - 32) / 2.9), to.x, heart, {layer: 'under', scale: big * 0.6});
  // 0-3 drawn in light, 4-6 whole, 7-8 lit, 9-13 to pieces.
  if (tick >= 34 && blown < 36) still('cross', 14, tick < 50 ? Math.floor((tick - 34) / 4) : blown < -6 ? 4 + Math.floor(tick / 8) % 3 : blown < 16 ? 7 + Math.floor(tick / 3) % 2 : 9 + Math.floor((blown - 16) / 4), to.x, middle, {layer: 'under', scale: big * 1.05});
  if (tick >= 52 && blown < 0) still('mark', 4, tick < 64 ? Math.floor((tick - 52) / 3) : 2 + Math.floor(tick / 4) % 2, to.x, heart, {layer: 'top', scale: big * 0.96, alpha: 0.95});
  if (blown >= 0 && blown < 34) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 6), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 0.94});

  for (let i = 0; i < 38; i++) { // sparks run along the cross; feathers after the blow
    const early = i < 12, age = early ? tick - 36 - i * 2.4 : blown - some(i, 1) * 7, life = early ? 16 : 26 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, plume = !early && i % 3 > 0, up = i % 4 < 2;
    const x = to.x + (early ? (up ? 0 : side * 76 * smooth(t)) : side * (14 + 140 * some(i, 3) * (1 - (1 - t) ** 1.7))) * big, y = early ? middle + (up ? side * 100 * smooth(t) : 0) * big : to.y + (some(i, 4) - 0.4) * 42 * big - ((50 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.24 + 0.78 * t)) + (plume ? 7 * Math.sin(age / 4 + i) : 0)) * big;
    still(plume ? 'feather' : 'spark', plume ? 6 : 4, plume ? Math.floor(age / 5 + i) % 6 : Math.min(3, Math.floor(t * 4)), x, y, {layer: early || i % 3 === 1 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry both shots: nothing moves its body. */
export const show = Object.freeze({...HOLY_CROSS, draw: drawHolyCross});
