// 雪印寒掌 of the snow-print puppet (MA57, move 263). Small paw prints of snow run to the foe, and a big one is stamped under it.
// Out of the sky comes a giant knitted mitten, a snowflake on its back, a button and a bobble at its cuff: it sways over the
// print, swings back and slaps down behind the foe. Snow flies up; then the wool comes undone, stitch by stitch.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The prints walk in any direction (pack
// `wool-mitten`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const WOOL_MITTEN = Object.freeze({pack: 'wool-mitten', strike: 86, latest: 112, ticks: 168, after: 68, leave: 132});

const FALL = 34, SWAY = [0, 1, 2, 3, 4, 3, 2, 1]; // it comes out of the sky; how it hangs

export function drawWoolMitten(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = WOOL_MITTEN;
  if (!parts.ready(pack) || tick < 0 || since >= WOOL_MITTEN.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - WOOL_MITTEN.strike, -0.01), waits = since == null && tick >= WOOL_MITTEN.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const lie = to.y - 158 * big; // where its pivot is when it lies: the finger tips are 130 below

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('print', 7, 2, to.x, to.y + 2 * big, {layer: 'under', alpha}); still('mitten', 15, blown < 0 ? 2 : 9, to.x, lie - (blown < 0 ? 34 : 0) * big, {layer: 'under', flip, alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The prints: small ones on the way, left and right by turns, then the big one.
  const dx = to.x - from.x, dy = (to.y - from.y) / 0.6, floor = Math.hypot(dx, dy) || 1, steps = Math.round(clamp(floor / (46 * size), 2, 6));
  for (let n = 1; n <= steps; n++) {
    const last = n === steps, age = tick - 8 - n * 18 / steps, over = blown - (last ? 34 : 2 + n * 2); if (age < 0 || over >= 15) continue;
    const k = n / steps, off = last ? 0 : (n % 2 ? 1 : -1) * 17 * size, i = over >= 0 ? 4 + Math.floor(over / 5) : age < 3 ? 0 : age < 6 ? 1 : 2 + Math.floor(tick / 9 + n) % 2;
    still('print', 7, i, mix(from.x, to.x, k) - dy / floor * off, mix(from.y, to.y, k) + dx / floor * off * 0.6 + (last ? 2 * big : 0), {layer: 'under', scale: last ? big * 1.06 : size * 0.36});
  }

  // 0-4 sways, 5-6 swings back, 7 comes down, 8 slaps, 9 lies, 10-14 comes undone.
  if (tick >= FALL && blown < 46) {
    const back = smooth((blown + 16) / 9), down = waits ? 0.62 + 0.1 * Math.sin(tick / 3) : clamp((blown + 4) / 4) ** 2, sink = 1 - (1 - clamp((tick - FALL) / 18)) ** 3;
    const i = blown >= 0 ? (blown < 5 ? 8 : blown < 16 ? 9 : 10 + Math.min(4, Math.floor((blown - 16) / 6))) : blown >= -4 ? 7 : back > 0.7 ? 6 : back > 0.2 ? 5 : SWAY[Math.floor(tick / 4) % 8];
    const lift = blown >= 0 ? 0 : (62 + 250 * (1 - sink) + 34 * back) * (1 - down) + 4 * Math.sin(tick / 5) * (1 - back), shake = blown >= 0 && blown < 7 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
    still('mitten', 15, i, to.x + shake - flip * 20 * back * (1 - down) * big, lie - lift * big, {layer: 'under', flip, scale: big * (blown >= 0 && blown < 4 ? 1.1 : 1.02)});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart + (blown < 4 ? 26 : 8) * big, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.2 : 1.12)});

  for (let i = 0; i < 48; i++) { // powder where it steps and where it breaks through the sky; then snow, stars and threads
    const kind = i < 8 ? 0 : i < 18 ? 1 : 2, age = kind === 0 ? tick - 27 - some(i, 1) * 2 : kind === 1 ? tick - FALL - (i - 8) * 2.2 : blown - 1 - some(i, 1) * (i % 3 === 2 ? 26 : 8), life = [20, 24, 26 + 24 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.8, clip = kind === 0 ? 'puff' : kind === 1 ? (i % 2 ? 'star' : 'puff') : ['puff', 'star', 'curl'][i % 3], count = clip === 'puff' ? 5 : 4, a = i / 8 * Math.PI * 2;
    const x = kind === 0 ? to.x + Math.cos(a) * (70 + 44 * out) * big : kind === 1 ? to.x + side * (30 + 74 * some(i, 3)) * big : to.x + side * (46 + 112 * some(i, 4) * out) * big;
    const y = kind === 0 ? to.y + Math.sin(a) * (32 + 18 * out) * big - 8 * size : kind === 1 ? lie - (150 + 90 * some(i, 5) - 110 * t) * big : to.y + ((some(i, 5) - 0.6) * 44 - (56 + 110 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t))) * big;
    still(clip, count, clip === 'puff' ? Math.min(4, Math.floor(t * 5)) : clip === 'star' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, x, y, {layer: kind === 0 ? (Math.sin(a) < 0 ? 'under' : 'top') : kind === 2 && i % 4 ? 'top' : 'under', flip: side, scale: big * (clip === 'curl' ? 1.1 : 1.25 - 0.3 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...WOOL_MITTEN, draw: drawWoolMitten});
