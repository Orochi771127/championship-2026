// 霜焰裂爪 of the frost-fur dragon (GR08, move 77). Ice flowers grow round the foe; a claw stroke as high as a house is torn
// into the air behind it and stands there as solid crystal; a second one of living fire, violet and orange, crosses it. Where
// they touch it hisses, until both go up in steam, splinters and flames.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `frostfire-cross`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const FROSTFIRE_CROSS = Object.freeze({pack: 'frostfire-cross', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawFrostfireCross(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FROSTFIRE_CROSS;
  if (!parts.ready(pack) || tick < 0 || since >= FROSTFIRE_CROSS.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - FROSTFIRE_CROSS.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const middle = Math.min(heart - 42 * big, to.y - 112 * big); // where the two strokes cross

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('ice', 12, 3, to.x, middle, {layer: 'under', flip, alpha}); still('fire', 12, 4, to.x, middle, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  if (tick >= 12 && blown < 14) still('rime', 6, tick < 27 ? Math.floor((tick - 12) / 5) : blown < 2 ? 3 : 4 + Math.floor((blown - 2) / 6), to.x, to.y + 4 * big, {layer: 'under', flip, scale: big * 1.15});
  // They tremble against each other, harder and harder; the blow drives them apart.
  const strain = blown < 0 ? clamp((tick - 62) / 22) : 0, shake = strain * (tick % 4 < 2 ? 2.4 : -2.4) * big, apart = blown < 0 ? 0 : 26 * (1 - Math.exp(-blown / 8)) * big, swell = blown > -5 && blown < 6 ? 1.08 : 1;
  // Ice: 0-2 torn open, 3-5 the glint, 6 lit, 7-11 breaks. Fire: 0-2 torn open, 3-6 burns, 7 lit, 8-11 goes out.
  if (tick >= 30 && blown < 27) still('ice', 12, tick < 36 ? Math.floor((tick - 30) / 2) : blown < -4 ? 3 + Math.floor((tick - 36) / 5) % 3 : blown < 6 ? 6 : 7 + Math.floor((blown - 6) / 4.2), to.x + shake - flip * apart, middle, {layer: 'under', flip, scale: big * swell});
  if (tick >= 52 && blown < 24) still('fire', 12, tick < 58 ? Math.floor((tick - 52) / 2) : blown < -4 ? 3 + Math.floor(tick / 4) % 4 : blown < 6 ? 7 : 8 + Math.floor((blown - 6) / 4.5), to.x - shake + flip * apart, middle, {layer: 'under', flip, scale: big * swell});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.06});
  if (blown >= 0 && blown < 20) still('slit', 5, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.4), to.x, heart, {layer: 'top', flip, scale: big * 0.85});

  for (let i = 0; i < 9; i++) { // it hisses where they touch
    const age = tick - 60 - i * 3; if (age < 0 || age >= 20 || blown > 0) continue;
    const t = age / 20; still('steam', 6, Math.min(5, Math.floor(t * 6)), to.x + (some(i, 1) - 0.5) * 50 * big, middle - (6 + 70 * t) * big, {layer: 'under', flip: i % 2 ? 1 : -1, scale: big * (0.5 + 0.3 * t)});
  }
  for (let i = 0; i < 12; i++) { // the cloud: out to all sides, open in the middle
    const age = blown - 2 - some(i, 2) * 4, life = 34 + 16 * some(i, 3); if (age < 0 || age >= life) continue;
    const t = age / life, a = i / 12 * Math.PI * 2, r = (80 + 60 * (1 - (1 - t) ** 2.2)) * big;
    still('steam', 6, Math.min(5, Math.floor(1 + t * 5)), to.x + Math.cos(a) * r, heart - 14 * big + Math.sin(a) * r * 0.72 - 40 * t * big, {layer: i % 3 ? 'under' : 'top', flip: i % 2 ? 1 : -1, scale: big * (0.8 + 0.5 * some(i, 4))});
  }
  for (let i = 0; i < 44; i++) { // rime and sparks off the strokes, then splinters on one side and flames on the other
    const early = i < 14, cold = i % 2 === 0, age = early ? tick - (cold ? 34 : 54) - i * 2.4 : blown - some(i, 5) * 8, life = early ? 20 : 26 + 20 * some(i, 6); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = cold ? -flip : flip, k = some(i, 7) - 0.5;
    const x = early ? to.x - side * k * 150 * big : to.x + (some(i, 8) < 0.72 ? side : -side) * (38 + 112 * some(i, 9) * (1 - (1 - t) ** 1.7)) * big, y = early ? middle + (k * 210 + (cold ? 46 : -46) * t) * big : to.y + ((some(i, 4) - 0.5) * 40 - (50 + 120 * some(i, 3)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t))) * big;
    still(cold ? 'splinter' : 'flame', cold ? 4 : 5, cold ? Math.floor(age / 4 + i) % 4 : Math.min(4, Math.floor(t * 5)), x, y, {layer: early || i % 3 === 0 ? 'under' : 'top', flip: i % 4 < 2 ? 1 : -1, scale: big * (early ? 0.7 : 0.8 + 0.4 * some(i, 1)), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the two strokes: nothing moves its body. */
export const show = Object.freeze({...FROSTFIRE_CROSS, draw: drawFrostfireCross});
