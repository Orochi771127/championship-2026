// 月潮奔流 of the moon-veil rabbit (GR37, move 138). A full moon with a leaping rabbit in it rises behind the foe. Water runs in
// over the floor and is drawn up to it, higher and higher, into a breaker more than twice as tall as a partner; its crest of
// silver foam leans over, breaks over the foe, and the tide runs out in rings.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The breaker comes from her side (pack
// `moon-tide`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const MOON_TIDE = Object.freeze({pack: 'moon-tide', strike: 86, lands: [85, 78, 0.35], latest: 112, ticks: 170, after: 68, leave: 132});

export function drawMoonTide(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = MOON_TIDE;
  if (!parts.ready(pack) || tick < 0 || since >= MOON_TIDE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - MOON_TIDE.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 100 * big, moonX = to.x + flip * 62 * big; // the breaker's pivot is 90 above the floor

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('moon', 7, 0, moonX, to.y - 214 * big, {layer: 'under', alpha}); still('pool', 10, 3, to.x, to.y, {layer: 'under', alpha});
    if (blown < 0) still('wave', 14, 5, to.x, mid, {layer: 'under', flip, alpha}); else still('surf', 8, 4, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The moon: rises, shines when the breaker stands, and goes to pieces after it.
  if (tick >= 10 && blown < 34) {
    const up = smooth((tick - 10) / 32), i = blown >= 12 ? 2 + Math.floor((blown - 12) / 4.5) : tick >= 78 && blown < 5 && tick % 6 < 4 ? 1 : 0;
    still('moon', 7, i, moonX, to.y - mix(50, 214, up) * big, {layer: 'under', alpha: clamp((tick - 9) / 9), scale: big * mix(0.72, 1, up)});
  }
  // 0-2 comes in, 3-5 stands, 6-9 runs out in rings.
  const tide = tick < 28 ? Math.floor((tick - 13) / 5) : blown < 10 ? 3 + Math.floor(tick / 6) % 3 : 6 + Math.floor((blown - 10) / 7);
  if (tick >= 13 && tide < 10) still('pool', 10, tide, to.x, to.y + 3 * big, {layer: 'under', flip, scale: big * (tide > 5 ? 1.08 : 1)});
  // 0-4 is drawn up, 5-7 stands, 8-9 leans over, 10 breaks, 11-13 falls down.
  if (tick >= 30 && blown < 20) {
    const i = tick < 58 ? Math.floor((tick - 30) / 5.6) : blown < -8 ? 5 + Math.floor(tick / 4) % 3 : blown < -4 ? 8 : struck == null && tick > MOON_TIDE.strike ? 8 + Math.floor(tick / 4) % 2 : blown < 0 ? 9 : blown < 5 ? 10 : 11 + Math.floor((blown - 5) / 5);
    const pulled = blown < 0 ? 3 * Math.sin(tick * 0.4) * clamp((tick - 56) / 8) : 0, rush = blown > -8 ? 20 * smooth((blown + 8) / 10) : -14 * smooth((tick - 60) / 14) + 14 * smooth((tick - 74) / 4);
    still('wave', 14, i, to.x + flip * rush * big, mid - pulled * big, {layer: 'under', flip});
  }
  if (tick >= 34 && blown < 26) still('swell', 8, tick < 44 ? Math.floor((tick - 34) / 5) : blown < 8 ? 2 + Math.floor(tick / 5) % 3 : 5 + Math.floor((blown - 8) / 6), to.x, to.y + 13 * big, {layer: 'top', flip});
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.75 : 1.16)});
  if (blown >= 4 && blown < 50) still('surf', 8, blown < 12 ? Math.floor((blown - 4) / 4) : 2 + Math.floor((blown - 12) / 6.4), to.x, heart + Math.max(0, blown - 12) * 0.5 * big, {layer: 'top', flip, scale: big * 1.14});

  for (let i = 0; i < 48; i++) { // drops and lights drawn up to the moon; then foam, drops and lights
    const early = i < 18, age = early ? tick - 24 - i * 3.2 : blown - 1 - some(i, 1) * 8, life = early ? 26 : 28 + 26 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = (i + (i >> 2)) % 2 ? 1 : -1, clip = early ? (i % 3 ? 'drop' : 'glint') : ['foam', 'drop', 'foam', 'glint'][i % 4], count = clip === 'foam' ? 5 : 4, k = t * t;
    const x = early ? mix(to.x + side * (40 + 120 * some(i, 3)) * big, moonX + side * 40 * some(i, 4) * big, k) : to.x + side * (22 + 146 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big;
    const y = early ? mix(to.y - 6 * big, to.y - (150 + 60 * some(i, 5)) * big, k) : to.y + ((some(i, 4) - 0.5) * 44 - (50 + 126 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t))) * big;
    still(clip, count, clip === 'foam' ? Math.min(4, Math.floor(t * 5)) : clip === 'glint' ? Math.min(3, Math.floor(t * 4)) : early ? 1 : Math.floor(age / 4 + i) % 4, x, y, {layer: early || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (early ? 0.9 : 1.2 - 0.3 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...MOON_TIDE, draw: drawMoonTide});
