// 日冕聖陽彈 of the black dragon (UL06). The floor glows in the shape of a sun; a claw as big as a house comes down out of fire,
// closes on a spark and lets a sun grow between its fingers; then it presses the sun down on the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `sun-grip`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SUN_GRIP = Object.freeze({pack: 'sun-grip', strike: 86, lands: [91, 84, 0.29], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawSunGrip(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SUN_GRIP;
  if (!parts.ready(pack) || tick < 0 || since >= SUN_GRIP.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SUN_GRIP.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const held = 0.86 * big, high = Math.min(to.y - 148 * big, to.y - to.height - 26 * big);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('scorch', 9, blown < 0 ? 2 : 3, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) still('grip', 17, 7, to.x, high, {layer: 'under', scale: held, flip, alpha}); else still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  if (tick >= 12 && blown < 38) still('scorch', 9, tick < 30 ? Math.min(1, Math.floor((tick - 12) / 6)) : blown < 0 ? 2 : blown < 10 ? 3 + Math.floor(blown / 3) % 2 : 5 + Math.floor((blown - 10) / 7), to.x, to.y, {layer: 'under'});
  // 0-2 opens, 3-4 closes on the spark, 5-7 the sun grows, 8-9 burns, 10-11 pressed, 12-16 to pieces.
  if (tick >= 20 && blown < 22) {
    const i = tick < 34 ? Math.floor((tick - 20) / 5) : tick < 44 ? 3 + Math.floor((tick - 34) / 5) : tick < 60 ? 5 + Math.floor((tick - 44) / 5.4) : blown < -6 ? 8 + Math.floor(tick / 4) % 2 : blown < 0 ? 10 : blown < 5 ? 11 : 12 + Math.floor((blown - 5) / 3.5);
    const come = smooth((tick - 20) / 14), back = 16 * smooth((tick - 70) / 9), down = clamp((blown + 6) / 6) ** 2, burns = i > 6 && blown < -6 ? (tick % 4 < 2 ? 1.2 : -1.2) * big : 0;
    const y = blown < -6 ? high - (1 - come) * 70 * big - back * big : mix(high - 16 * big, heart, down);
    if (tick >= 56 && blown < 0) still('corona', 4, Math.floor(tick / 4) % 4, to.x + burns, y, {layer: 'under', scale: held * 1.02});
    still('grip', 17, Math.min(16, i), to.x + burns, y, {layer: 'under', scale: held, flip, alpha: clamp((tick - 20) / 6)});
  }
  if (tick >= 32 && tick < 38) still('flare', 6, Math.floor(tick - 32), to.x, high, {layer: 'under'}); // the spark it closes on
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.08});

  for (let i = 0; i < 40; i++) { // embers drawn up to the claw; fire and scales afterwards
    const early = i < 16, age = early ? tick - 34 - i * 2.6 : blown - some(i, 1) * 8, life = early ? 22 : 26 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > -6) continue;
    const t = age / life, side = i % 2 ? 1 : -1, plate = !early && i % 3 === 0;
    const x = to.x + side * (early ? (40 + 90 * some(i, 3)) * (1 - t * t) + 6 : 14 + 134 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big;
    const y = early ? mix(to.y - 6 * big, high + 20 * big, t ** 1.4) : to.y + (some(i, 4) - 0.4) * 46 * big - (plate ? 130 * Math.sin(Math.PI * (0.2 + 0.8 * t)) : 20 + 90 * some(i, 5) * t) * big;
    still(plate ? 'scale' : 'flare', plate ? 4 : 6, plate ? Math.floor(age / 4 + i) % 4 : Math.min(5, Math.floor(t * 6)), x, y, {layer: early || i % 4 === 0 ? 'under' : 'top', scale: big * (early ? 0.6 : 1), flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the grip: nothing moves its body. */
export const show = Object.freeze({...SUN_GRIP, draw: drawSunGrip});
