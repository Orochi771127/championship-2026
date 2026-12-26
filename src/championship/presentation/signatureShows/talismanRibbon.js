// 光綾符刃 of the light-ribbon fox (GR38, move 130). Two long paper ribbons with glowing signs shoot from its hand to the foe and
// wind round it from the left and from the right. Their ends stand up on both sides as blades as tall as a house, the signs on
// them light up one by one, and the blades cut across the foe. Then all of it burns away from the tips.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The ribbons fly in any direction (pack
// `talisman-ribbon`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const TALISMAN_RIBBON = Object.freeze({pack: 'talisman-ribbon', strike: 86, lands: [85, 70, 0.44], latest: 112, ticks: 166, after: 64, leave: 132});

const FOOT = 100, STAND = 47; // the blade's pivot is this high above its foot; the tick the blades come

export function drawTalismanRibbon(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = TALISMAN_RIBBON;
  if (!parts.ready(pack) || tick < 0 || since >= TALISMAN_RIBBON.after) return false;
  const {size, chest, heart, flip, far, ux, uy} = layout(show), blown = since ?? Math.min(tick - TALISMAN_RIBBON.strike, -0.01), waits = since == null && tick >= TALISMAN_RIBBON.strike;
  const big = size * clamp(Math.max(to.height / 100, to.width / 96) / size, 0.8, 1.3), wide = Math.max(82 * big, to.width * 0.5 + 42 * big);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const blade = (side, i, x, y, look) => still('blade', 16, i, x, y - FOOT * (look?.scale ?? big), {layer: 'under', flip: -side, ...look});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const side of [-1, 1]) blade(side, blown < 0 ? 8 : 11, to.x + side * wide, to.y, {alpha}); still('back', 10, 4, to.x, to.y, {layer: 'under', alpha}); still('front', 10, 4, to.x, to.y, {layer: 'top', alpha});
    return true;
  }

  // The ribbons fly: a wave runs through both, one to each side of the way; their heads arrive, then their ends follow.
  if (tick >= 12 && tick < 56 && blown < 0) {
    const start = {x: from.x + flip * 26 * size * Math.abs(ux), y: chest}, way = Math.max(far - 26 * size, 1), count = Math.min(20, Math.max(5, Math.ceil(way / (19 * size)))), piece = way / count / (19 * size);
    const head = smooth((tick - 12) / 22), tail = smooth((tick - 34) / 20);
    for (const side of [-1, 1]) {
      const spot = k => { const bow = side * (26 * Math.sin(Math.PI * k) + 5 * Math.sin(k * 9 - tick * 0.35) * Math.sin(Math.PI * k)) * size; return {x: mix(start.x, to.x, k) - uy * bow, y: mix(start.y, heart, k) + ux * bow}; };
      const lean = k => { const a = spot(k - 0.02), b = spot(k + 0.02); return Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; };
      for (let i = 0; i < count; i++) {
        const k = (i + 0.5) / count; if (k > head - 0.4 / count || k < tail) continue;
        const at = spot(k), turn = ((Math.round(lean(k) / 15) % 12) + 12) % 12;
        still('band', 12, turn, at.x, at.y, {layer: side < 0 || (1 - k) * far < 52 * big ? 'under' : 'top', scale: size * clamp(piece, 0.8, 1.6)});
      }
      if (head < 1) { const at = spot(head), a = lean(head), left = Math.abs(a) > 90, up = left ? (a > 0 ? 180 - a : -180 - a) : a; still('tip', 13, clamp(Math.round(up / 15) + 6, 0, 12), at.x, at.y, {layer: side < 0 || (1 - head) * far < 52 * big ? 'under' : 'top', flip: left ? -1 : 1, scale: size * clamp(piece, 0.8, 1.6)}); }
    }
  }

  // 0-3 winds up, 4-6 slides round, 7-9 torn.
  if (tick >= 32 && blown < 15) {
    const i = tick < 48 ? Math.floor((tick - 32) / 4) : blown < 0 ? 4 + Math.floor(tick / 4) % 3 : 7 + Math.floor(blown / 5), pull = blown > -12 && blown < 0 ? 0.94 : 1;
    still('back', 10, i, to.x, to.y, {layer: 'under', scale: big * pull}); still('front', 10, i, to.x, to.y + 2 * big, {layer: blown >= 0 ? 'under' : 'top', scale: big * pull});
  }
  // 0-2 unrolls, 3-8 the signs light up, 9 drawn back, 10 swings, 11 lies across, 12-15 burns away.
  if (tick >= STAND && blown < 40) {
    const i = tick < STAND + 9 ? Math.floor((tick - STAND) / 3) : blown < -9 ? 3 + Math.min(5, Math.floor((tick - STAND - 9) / 3.4)) : waits || blown < -3 ? 9 : blown < 0 ? 10 : blown < 14 ? 11 : 12 + Math.floor((blown - 14) / 6.5);
    const shake = i === 9 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0, back = i === 9 ? 10 * big : 0;
    for (const side of [-1, 1]) blade(side, i, to.x + side * (wide + back) + shake, to.y + (side < 0 ? -8 : 2) * big, {scale: big * (blown >= 0 && blown < 5 ? 1.2 : 1.12)});
  }
  if (blown >= 0 && blown < 28) still('cut', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 6), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big});

  for (let i = 0; i < 46; i++) { // light at its hand and along the blades; then burning paper
    const early = i < 20, loop = waits ? 26 : 1e9, age = early ? (i < 7 ? tick - 6 - i * 1.6 : (tick - STAND - 6 - (i - 7) * 2.4) % loop) : blown - 1 - some(i, 1) * 12, life = early ? 16 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = !early && i % 3 ? 'scrap' : 'spark', count = clip === 'scrap' ? 5 : 4, i4 = Math.min(count - 1, Math.floor(t * count));
    if (i < 7) { const a = some(i, 3) * Math.PI * 2, r = 44 * (1 - t) * size; still(clip, count, 3 - i4, from.x + flip * 26 * size * Math.abs(ux) + Math.cos(a) * r, chest + Math.sin(a) * r, {layer: 'top', scale: size * 1.3}); }
    else if (early) still(clip, count, i4, to.x + side * (wide + (18 + 26 * (some(i, 3) - 0.5)) * big), to.y - (40 + 160 * some(i, 4) + 34 * t) * big, {layer: 'under', scale: big * 1.5});
    else still(clip, count, i4, to.x + side * (40 + 116 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big, heart + ((some(i, 4) - 0.6) * 90 - 60 * Math.sin(Math.PI * t) * some(i, 5) + 46 * t * t) * big, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (clip === 'scrap' ? 1.05 : 1.4), alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...TALISMAN_RIBBON, draw: drawTalismanRibbon});
