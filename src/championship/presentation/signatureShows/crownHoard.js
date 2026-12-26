// 星冠紫焰 (the star king's special). His crown, as wide as a house, comes upside down like a bowl full of coins; it is
// tipped over the foe and the coins heap up round it; violet fire takes the crown and the heap, and the hoard goes up.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `crown-hoard`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const CROWN_HOARD = Object.freeze({pack: 'crown-hoard', strike: 86, lands: [137], latest: 112, ticks: 170, after: 68, echo: 40, leave: 132});

export function drawCrownHoard(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = CROWN_HOARD;
  if (!parts.ready(pack) || tick < 0 || (since >= CROWN_HOARD.after && !again.length)) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - CROWN_HOARD.strike, -0.01), big = size * clamp(Math.max(to.height / 120, to.width / 100) / size, 0.8, 1.2);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = to.y - to.height * 1.05 - 84 * big, lip = {x: to.x, y: high + 46 * big}; // the coins run out over the foe

  // He strikes up to ten times: each time a fountain of coins shoots up out of the floor.
  for (const age of again) {
    if (reducedMotion) { if (age < 26) still('blast', 7, 4, to.x, heart, {layer: 'top', scale: big * 0.7, alpha: 1 - age / 26}); continue; }
    if (age < 20) still('blast', 7, 2 + Math.floor(age / 4), to.x, heart, {layer: 'top', scale: big * 0.7});
    for (let i = 0; i < 6; i++) {
      const t = (age - some(i, 7) * 6) / 32; if (t < 0 || t >= 1) continue;
      const way = (some(i, 8) * 2 - 1) * 110 * big * t, kind = i % 5 === 0 ? 'star' : 'coin', count = kind === 'star' ? 4 : 6;
      still(kind, count, Math.floor(age / 3 + i) % count, to.x + way, to.y + (some(i, 9) - 0.4) * 34 * big - (90 + 90 * some(i, 6)) * Math.sin(Math.PI * t) * big, {layer: i % 3 ? 'top' : 'under', alpha: t > 0.85 ? (1 - t) / 0.15 : 1});
    }
  }
  if (since >= CROWN_HOARD.after) return true;
  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('heap', 8, 4, to.x, to.y, {layer: 'under', alpha}); still('heap-front', 8, 3, to.x, to.y, {layer: 'top', alpha});
    if (blown < 0) still('crown', 11, 1, to.x, high, {layer: 'top', flip, alpha}); else still('blast', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-1 the bowl, 2-5 tips over, 6-7 shaken, 8-10 burns.
  if (tick >= 16 && tick < 86 && blown < 0) {
    const i = tick < 20 ? 0 : tick < 34 ? 1 : tick < 46 ? 2 + Math.floor((tick - 34) / 3) : tick < 72 ? 6 + Math.floor(tick / 3) % 2 : 8 + Math.floor((tick - 72) / 5);
    const bob = tick < 34 ? 5 * Math.sin((tick - 20) / 4) * big : 0; if (i < 11) still('crown', 11, i, to.x - flip * (tick < 40 ? 0 : 30 * big), high + bob, {layer: 'top', flip});
  }
  const poured = clamp((tick - 50) / 24), step = Math.min(5, Math.floor(poured * 6)), burning = tick >= 73;
  if (tick >= 42 && tick < 72 && blown < 0) { // the column is 150 px long and as many as needed stand under one another
    const need = to.y - lip.y, one = 150 * big, front = clamp((tick - 42) / 8) * need;
    for (let y = 0; y < front - one * 0.3; y += one) still('pour', 4, Math.floor(tick / 2) % 4, lip.x, lip.y + y, {layer: 'under', scale: Math.min(big, (front - y) / 150)});
  }
  if (tick >= 50 && blown < 2) {
    const i = burning ? 6 + Math.floor(tick / 3) % 2 : step;
    still('heap', 8, i, to.x, to.y, {layer: 'under'}); still('heap-front', 8, Math.min(i, 3), to.x, to.y + 3 * big, {layer: 'top'});
  }
  if (burning && blown < 3) for (let i = 0; i < 9; i++) { // the fire runs over the heap from both ends
    const u = (i - 4) / 4, age = tick - 73 - (1 - Math.abs(u)) * 6; if (age < 0) continue;
    const back = i % 2 === 0; still('fire', 6, age < 4 ? Math.floor(age / 2) : 2 + Math.floor(age / 3 + i) % 2, to.x + u * 104 * big, to.y + ((back ? -52 : 8) * (1 - u * u) - 4) * big, {layer: back ? 'under' : 'top', flip: i % 3 ? 1 : -1, scale: big * (back ? 0.95 : 0.7)});
  }
  if (blown >= 0 && blown < 27) still('blast', 7, blown < 3 ? 0 : 1 + Math.floor((blown - 3) / 4.1), to.x, heart, {layer: 'top', scale: big * 1.1});

  for (let i = 0; i < 40; i++) { // and it rains coins once more
    if (i % 3 === 2) continue; // no more than 48 pictures at once
    const age = blown - some(i, 1) * 4, life = 34 + 24 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, way = (some(i, 3) * 2 - 1) * (40 + 130 * some(i, 4)) * big * (1 - (1 - t) ** 2), rise = (70 + 130 * some(i, 5)) * big, floor = to.y + (some(i, 6) - 0.4) * 46 * big;
    const y = t < 0.72 ? heart + (floor - heart) * (t / 0.72) ** 2 - rise * Math.sin(Math.PI * t / 0.72) : floor - 9 * big * Math.sin(Math.PI * (t - 0.72) / 0.28), kind = i % 5 === 0 ? 'star' : 'coin', count = kind === 'star' ? 4 : 6;
    still(kind, count, Math.floor(age / 3 + i) % count, to.x + way, y, {layer: i % 3 ? 'top' : 'under', alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
  }
  return true;
}

/** His own drawings carry the wave of the hand: nothing moves his body. */
export const show = Object.freeze({...CROWN_HOARD, draw: drawCrownHoard});
