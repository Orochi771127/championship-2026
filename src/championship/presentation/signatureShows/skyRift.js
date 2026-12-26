// 天斬蒼穹 of the feathered dragon (UL15). One stroke of a claw and the air over the foe tears open: blue sky behind it, clouds
// and birds. A blade of wind as high as a house comes down out of it, cuts the floor behind the foe, and the sky shuts.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `sky-rift`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SKY_RIFT = Object.freeze({pack: 'sky-rift', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawSkyRift(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SKY_RIFT;
  if (!parts.ready(pack) || tick < 0 || since >= SKY_RIFT.after) return false;
  const {size, flip} = layout(show), blown = since ?? Math.min(tick - SKY_RIFT.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = Math.min(to.y - 178 * big, to.y - to.height - 58 * big);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('rift', 13, 7, to.x, high, {layer: 'under', flip, alpha}); if (blown >= 0) { still('blade', 7, 0, to.x, to.y + 4 * big, {layer: 'under', alpha}); still('cut', 6, 2, to.x, to.y + 8 * big, {layer: 'under', flip, alpha}); }
    return true;
  }

  // 0-1 the cut, 2-5 opens, 6-8 the clouds drift, 9-12 shuts.
  if (tick >= 18 && blown < 38) still('rift', 13, tick < 28 ? Math.floor((tick - 18) / 5) : tick < 46 ? 2 + Math.floor((tick - 28) / 4.5) : blown < 18 ? 6 + Math.floor(tick / 9) % 3 : 9 + Math.floor((blown - 18) / 5), to.x, high, {layer: 'under', flip});
  // The blade looks out of the rift, then falls through everything.
  if (tick >= 58 && blown < 30) {
    const down = clamp((blown + 7) / 7) ** 2, look = smooth((tick - 58) / 14), y = blown < -7 ? high + mix(-6, 34, look) * big : mix(high + 34 * big, to.y + 6 * big, down);
    const i = blown < 0 ? 0 : blown < 12 ? Math.floor(blown / 3) % 2 : 2 + Math.floor((blown - 12) / 3.7);
    still('blade', 7, i, to.x + (blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 2 : -2) * big : 0), y, {layer: 'under', scale: big * mix(0.42, 1.05, blown < -7 ? look * 0.5 : 0.5 + 0.5 * down), alpha: clamp((tick - 58) / 4)});
  }
  if (blown >= -1 && blown < 24) still('cut', 6, Math.floor((blown + 1) / 4.2), to.x, to.y + 8 * big, {layer: 'under', flip, scale: big * 1.1});
  if (blown >= 0 && blown < 28) still('gust', 7, Math.floor(blown / 4), to.x, to.y - 2 * big, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.05});

  for (let i = 0; i < 38; i++) { // feathers out of the sky, then feathers and small clouds everywhere
    const early = i < 12, age = early ? tick - 40 - i * 2.8 : blown - some(i, 1) * 7, life = early ? 34 : 28 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, puff = !early && i % 3 === 0;
    const x = to.x + side * (early ? 14 + 80 * some(i, 3) + 9 * Math.sin(age / 6 + i) : 18 + 140 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big;
    const y = early ? mix(high + 10 * big, to.y - 20 * big, t) : to.y + (some(i, 4) - 0.4) * 44 * big - (puff ? 14 + 40 * t : 130 * some(i, 5) * Math.sin(Math.PI * Math.min(1, 0.15 + 0.86 * t)) + 8 * Math.sin(age / 5 + i)) * big;
    still(puff ? 'puff' : 'feather', puff ? 5 : 6, puff ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 6 + i) % 6, x, y, {layer: i % 3 === 1 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the stroke: nothing moves its body. */
export const show = Object.freeze({...SKY_RIFT, draw: drawSkyRift});
