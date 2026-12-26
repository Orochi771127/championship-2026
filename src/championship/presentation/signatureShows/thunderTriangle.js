// 影紋雷陣 of the shadow-pattern conjurer (MA06, move 163). Three rune stones, each with the crescent of its staff on top, rise
// round the foe; lines of light run from one to the next and the triangle between them fills with shadow. Lightning strikes
// each stone and stands on it like a pillar; the three pillars close in on the foe and become one.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `thunder-triangle`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const THUNDER_TRIANGLE = Object.freeze({pack: 'thunder-triangle', strike: 86, lands: [95], latest: 112, ticks: 166, after: 64, leave: 132});

const STONES = [['b', 0, -54, 12, 'under'], ['r', 108, 32, 18, 'top'], ['l', -108, 32, 24, 'top']]; // place on the floor and the tick it comes

export function drawThunderTriangle(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = THUNDER_TRIANGLE;
  if (!parts.ready(pack) || tick < 0 || since >= THUNDER_TRIANGLE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - THUNDER_TRIANGLE.strike, -0.01), waits = since == null && tick >= THUNDER_TRIANGLE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('seal', 10, 4, to.x, to.y, {layer: 'under', alpha}); if (blown >= 0) still('pillar', 9, 3, to.x, to.y - 206 * big, {layer: 'under', alpha});
    for (const [way, x, y, , layer] of STONES) still(`stone-${way}`, 11, blown < 0 ? 4 : 5, to.x + x * big, to.y + y * big, {layer, alpha});
    return true;
  }

  // The triangle: 0-3 is drawn, 4-6 glows, 7-9 goes.
  if (tick >= 38 && blown < 27) still('seal', 10, tick < 54 ? Math.floor((tick - 38) / 4) : blown < 8 ? 4 + Math.floor(tick / 4) % 3 : 7 + Math.floor((blown - 8) / 6.4), to.x, to.y, {layer: 'under'});

  // The pillars: each strikes its stone, stands, and walks to the foe; then one great pillar behind it.
  const close = waits ? 0.5 + 0.06 * Math.sin(tick / 3) : blown < -14 ? 0 : clamp((blown + 14) / 14) ** 2.2;
  const pillars = STONES.map(([, x, y, , layer], n) => {
    const age = tick - 60 - n * 3; if (age < 0 || blown >= 1) return null;
    const i = age < 2 ? 0 : age < 5 ? 1 : 2 + Math.floor(tick / 3 + n) % 4, high = (n ? 60 : 46) * (1 - clamp(close * 4)); // from the top of its stone down to the floor
    return () => still('pillar', 9, i, to.x + x * (1 - close * 0.84) * big, to.y + (y * (1 - close * 0.7) - high - 190 * 0.9) * big, {layer: close > 0.3 ? 'under' : layer, scale: big * 0.9});
  });
  pillars[0]?.();
  // The stones: 0-2 rise, 3 dark, 4-5 burn, 6 white, 7-10 fly to pieces.
  for (const [way, x, y, born, layer] of STONES) {
    const age = tick - born; if (age < 0 || blown >= 30) continue;
    const i = age < 12 ? Math.floor(age / 4) : tick < 38 ? 3 : blown < -26 ? 4 + Math.floor(tick / 6) % 2 : blown < 0 ? 5 + Math.floor(tick / 3) % 2 : blown < 6 ? 6 : 7 + Math.floor((blown - 6) / 6), shake = age < 12 || blown > -26 && blown < 6 ? (tick % 4 < 2 ? 1.3 : -1.3) * big : 0;
    still(`stone-${way}`, 11, i, to.x + x * big + shake, to.y + y * big, {layer});
  }
  pillars[1]?.(); pillars[2]?.();
  if (blown >= 1 && blown < 30) still('pillar', 9, blown < 14 ? 2 + Math.floor(tick / 2.5) % 4 : blown < 18 ? 6 : blown < 24 ? 7 : 8, to.x, to.y - 206 * big, {layer: 'under', scale: big * (blown < 14 ? 1.12 : 1.04), flip});
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.1});

  for (let i = 0; i < 40; i++) { // chips of the floor, sparks along the lines, then all of it as chips and sparks
    const kind = i < 9 ? 0 : i < 20 ? 1 : 2, spot = STONES[i % 3], age = kind === 0 ? tick - spot[3] - some(i, 1) * 8 : kind === 1 ? (tick - 56 - (i - 9) * 2.4) % (waits ? 20 : 1e9) : blown - some(i, 1) * 8, life = [18, 14, 24 + 26 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = kind === 1 || kind === 2 && i % 2 ? 'spark' : 'chip', i4 = Math.floor(age / 3 + i) % 4, next = STONES[(i + 1) % 3], k = some(i, 4);
    const x = kind === 0 ? spot[1] + side * (16 + 40 * some(i, 3) * t) : kind === 1 ? spot[1] + (next[1] - spot[1]) * k : side * (30 + 136 * some(i, 3) * (1 - (1 - t) ** 1.8));
    const y = kind === 0 ? spot[2] - 44 * k * Math.sin(Math.PI * (0.1 + 0.9 * t)) : kind === 1 ? spot[2] + (next[2] - spot[2]) * k - 34 * t : (some(i, 5) - 0.5) * 60 - (50 + 100 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t));
    still(clip, 4, i4, to.x + x * big, to.y + y * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (kind === 2 ? 1.2 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...THUNDER_TRIANGLE, draw: drawThunderTriangle});
