// 潮墨膨衝 of the puffer fish (UL25). A little puffer floats up over the foe, takes three deep breaths and is as big as a cart;
// it hops twice, comes down with all its weight in a crown of ink, and then the air goes out of it and it is gone, wobbling.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `puffer-balloon`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const PUFFER_BALLOON = Object.freeze({pack: 'puffer-balloon', strike: 86, latest: 112, ticks: 170, after: 68, leave: 132});

export function drawPufferBalloon(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = PUFFER_BALLOON;
  if (!parts.ready(pack) || tick < 0 || since >= PUFFER_BALLOON.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - PUFFER_BALLOON.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const floor = to.y - 6 * big, high = to.y - to.height - 26 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('ball', 12, 4, to.x, blown < 0 ? high : floor, {layer: 'under', flip, alpha}); if (blown >= 0) { still('blot', 3, 1, to.x, to.y, {layer: 'under', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // 0 little, 1-3 swells, 4-6 full, 7-8 flat on the floor, 9-11 empty.
  if (tick >= 12 && blown < 56) {
    let i = 4 + Math.floor(tick / 6) % 3, x = to.x, y = high, look = {layer: 'under', flip};
    if (tick < 48) { i = Math.max(0, Math.min(3, Math.floor((tick - 16) / 9))); y = high + mix(46, 0, smooth((tick - 12) / 30)) * big + 4 * Math.sin(tick / 4) * big; look.alpha = clamp((tick - 12) / 5); }
    else if (blown < 0) { // two hops behind the foe, then up high and down
      const hop = tick < 54 ? [1, 0, (tick - 48) / 6] : tick < 68 ? [0, 0.7, (tick - 54) / 14] : [0, 1.5, (tick - 68) / 18], t = clamp(hop[2]);
      const lift = hop[0] ? 1 - t * t : 4 * hop[1] * t * (1 - t); y = floor + (high - floor) * lift; x = to.x + (hop[0] ? 0 : hop[1] < 1 ? flip * 30 * Math.sin(Math.PI * t) * big : 0);
      if (lift < 0.12) i = 7;
    } else if (blown < 14) { i = blown < 7 ? 7 : 8; y = floor; }
    else { const t = (blown - 14) / 42; i = 9 + Math.min(2, Math.floor(t * 3)); x = to.x + flip * (170 * t * t + 34 * Math.sin(t * 13) * (1 - t)) * big; y = floor - (150 * t + 26 * Math.cos(t * 15) * (1 - t * 0.6) - 26) * big; look = {layer: 'top', flip: Math.sin(t * 13) > 0 ? -flip : flip, alpha: clamp((1 - t) / 0.2)}; }
    still('ball', 12, i, x, y, look);
  }
  if (blown >= 0 && blown < 62) still('blot', 3, Math.min(2, Math.floor(blown / 4)), to.x, to.y + 4 * big, {layer: 'under', alpha: clamp((62 - blown) / 16), scale: big * 1.2});
  if (blown >= 0 && blown < 26) still('splash', 6, Math.floor(blown / 4.4), to.x, to.y + 6 * big, {layer: 'under', scale: big * 1.16});
  if (blown >= 1 && blown < 30) still('burst', 7, blown < 4 ? 1 : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.02});

  for (let i = 0; i < 38; i++) { // breath and bubbles on the way in; ink everywhere after the blow
    const early = i < 14, age = early ? tick - 16 - i * 3.6 : blown - some(i, 1) * 6, life = early ? 26 : 26 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, drop = !early && i % 4 > 0;
    const x = to.x + side * (early ? 26 + 84 * some(i, 3) + 6 * Math.sin(age / 5 + i) : 16 + 144 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, y = to.y - (early ? 10 + 120 * t : drop ? (50 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.18 + 0.84 * t)) : 20 + 100 * t) * big + (some(i, 4) - 0.4) * 42 * big;
    still(drop ? 'drop' : 'bubble', 4, Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 === 1 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the push: nothing moves its body. */
export const show = Object.freeze({...PUFFER_BALLOON, draw: drawPufferBalloon});
