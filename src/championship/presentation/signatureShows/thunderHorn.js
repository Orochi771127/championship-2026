// 神角天雷 of the horned beetle (UL30). A wrestlers' ring rises under the foe; a storm cloud gathers over it; the beetle's horn
// breaks out of the clay behind the foe, as high as a tower, and calls the thunder down on itself, on the ring and on the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `thunder-horn`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const THUNDER_HORN = Object.freeze({pack: 'thunder-horn', strike: 86, lands: [91, 63, 0.44], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawThunderHorn(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = THUNDER_HORN;
  if (!parts.ready(pack) || tick < 0 || since >= THUNDER_HORN.after) return false;
  const {size, flip} = layout(show), blown = since ?? Math.min(tick - THUNDER_HORN.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = {x: to.x - flip * 4 * big, y: to.y - 12 * big}, tip = {x: foot.x - flip * 66 * big, y: foot.y - 188 * big}, sky = tip.y - 66 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('ring', 11, 4, to.x, to.y, {layer: 'under', alpha}); still('horn', 13, 4, foot.x, foot.y, {layer: 'under', flip, alpha}); if (blown >= 0) still('bolt', 6, 2, tip.x, tip.y, {layer: 'under', scale: big * 0.7, alpha});
    return true;
  }

  const shake = blown >= 0 && blown < 12 ? (tick % 4 < 2 ? 2 : -2) * (1 - blown / 12) * big : 0;
  // 0-3 comes up, 4 stands, 5-6 lit, 7-10 to pieces.
  if (tick >= 10 && blown < 38) still('ring', 11, tick < 24 ? Math.floor((tick - 10) / 3.5) : blown < 0 ? 4 : blown < 14 ? 5 + Math.floor(blown / 3) % 2 : blown < 20 ? 4 : 7 + Math.floor((blown - 20) / 4.5), to.x + shake, to.y + 2 * big, {layer: 'under'});
  // 0-3 breaks out, 4 stands, 5-7 thunder on it, 8-12 to pieces.
  if (tick >= 50 && blown < 36) still('horn', 13, tick < 62 ? Math.floor((tick - 50) / 3) : blown < 0 ? 4 : blown < 14 ? 5 + Math.floor(blown / 2) % 3 : blown < 18 ? 4 : 8 + Math.floor((blown - 18) / 3.7), foot.x + shake, foot.y, {layer: 'under', flip});
  // 0-2 gathers, 3-5 rumbles, 6 lets go, 7-9 thins out.
  if (tick >= 28 && blown < 28) still('cloud', 10, tick < 43 ? Math.floor((tick - 28) / 5) : blown < 0 ? 3 + Math.floor(tick / 5) % 3 : blown < 8 ? 6 : 7 + Math.floor((blown - 8) / 6.8), tip.x + (1 - smooth((tick - 28) / 24)) * -flip * 40 * big, sky, {layer: 'under', scale: big * 0.86});
  if (blown >= -1 && blown < 16) still('bolt', 6, blown < 3 ? Math.floor((blown + 1) / 2) : 2 + Math.floor((blown - 3) / 3.3), tip.x, tip.y + 4 * big, {layer: 'under', scale: big * 0.72});
  if (blown >= 1 && blown < 22) still('arc', 6, Math.floor((blown - 1) / 3.5), to.x, to.y + 6 * big, {layer: 'top', scale: big * 1.05});

  for (let i = 0; i < 40; i++) { // clay when the ring and the horn come up; sparks and clay with the thunder
    const early = i < 14, age = early ? tick - (i < 6 ? 12 : 51) - some(i, 1) * 4 : blown - (i % 2 ? 0 : 18) - some(i, 1) * 5, life = (early ? 20 : 24) + 14 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 4 < 2 ? 1 : -1, spark = !early && i % 2 > 0, way = side * (early && i < 6 ? 70 + 50 * t : 20 + (early ? 60 : 130) * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, floor = to.y + (early ? -6 : (some(i, 4) - 0.4) * 48) * big;
    still(spark ? 'spark' : 'clod', 4, spark ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, to.x + way, floor - (early ? 46 : 60 + 90 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, t * 1.04)) * big, {layer: early || i % 3 === 0 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the heave: nothing moves its body. */
export const show = Object.freeze({...THUNDER_HORN, draw: drawThunderHorn});
