// 闇鋏斷罪 of the dark dragon (AW07, move 334). The floor round the foe goes dark. Left and right of it a giant black pincer with a
// golden edge and red teeth grows out of the shadow. Step by step they come closer, stop, tremble, and snap shut round the
// foe, their points crossed over it.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `shadow-shears`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SHADOW_SHEARS = Object.freeze({pack: 'shadow-shears', strike: 86, lands: [91], latest: 112, ticks: 164, after: 62, leave: 132});

const CLOSER = 48, STEP = 7, WIDE = 122, SHUT = 60; // the first of four steps; ticks of one; how far their feet are from the foe

export function drawShadowShears(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SHADOW_SHEARS;
  if (!parts.ready(pack) || tick < 0 || since >= SHADOW_SHEARS.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SHADOW_SHEARS.strike, -0.01), waits = since == null && tick >= SHADOW_SHEARS.strike, big = size * clamp(Math.max(to.height / 108, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const body = to.y - 92 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('shade', 10, 4, to.x, to.y - 4 * big, {layer: 'under', alpha});
    for (const side of [-1, 1]) still(side < 0 ? 'left' : 'right', 15, blown < 0 ? 5 : 11, to.x + side * (blown < 0 ? 96 : SHUT) * big, body, {layer: 'under', alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The shadow: 0-3 spreads, 4-6 lives, 7-9 shrinks.
  if (tick >= 10 && blown < 46) still('shade', 10, tick < 26 ? Math.floor((tick - 10) / 4) : blown < 31 ? 4 + Math.floor(tick / 6) % 3 : 7 + Math.floor((blown - 31) / 5), to.x, to.y - 4 * big, {layer: 'under'});

  // 0-2 grows, 3 wide, 4-7 one step closer each, 8 trembles, 9 snaps, 10 hot, 11 shut, 12-14 to pieces. One step after the other: first the far one.
  if (tick >= 24 && blown < 31) for (const side of [flip, -flip]) {
    const late = side === flip ? 0 : 3, t = tick - late, steps = clamp((t - CLOSER) / STEP, 0, 4), n = Math.min(3, Math.floor(steps)), snap = blown < 0 ? (waits ? 0 : clamp((blown + 3) / 3)) : 1;
    const go = t < CLOSER ? 0 : (n + smooth((steps - n) * 2)) / 4, away = mix(mix(WIDE, 84, go) + (blown > -9 && blown < 0 && snap === 0 ? 5 : 0), SHUT, snap) + (blown > 0 ? 5 * Math.exp(-blown / 4) * Math.sin(blown * 1.6) : 0);
    const i = t < 40 ? Math.max(0, Math.floor((t - 24) / 5.4)) : t < CLOSER ? 3 : blown >= 16 ? 12 + Math.floor((blown - 16) / 5) : blown >= 4 ? 11 : blown >= 0 ? 10 : snap > 0 ? 9 : waits || tick >= 77 ? 7 + Math.floor(tick / 3) % 2 : Math.min(7, 4 + n);
    const shake = t < 40 || waits || tick >= 77 && blown < 0 || blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 1.5 : -1.5) * big : 0;
    if (t >= 24) still(side < 0 ? 'left' : 'right', 15, i, to.x + side * away * big + shake, body + Math.max(0, blown - 16) * 0.6 * big, {layer: 'under'});
  }
  if (blown >= 0 && blown < 2) still('gash', 2, Math.floor(blown), to.x, heart, {layer: 'top'});
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.2 : 0.98)});

  for (let i = 0; i < 46; i++) { // flames of shadow round the feet of the pincers; then splinters and shadow out of the bite
    const early = i < 16, age = early ? tick - 16 - i * 4.2 : blown - some(i, 1) * 5 - (i % 5 ? 0 : 16), life = early ? 20 : 22 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1;
    if (early) { still('wisp', 5, Math.floor(t * 5), to.x + side * (tick < 24 ? 30 + 120 * some(i, 3) : 76 + 74 * some(i, 3)) * big, to.y - (2 + 26 * (some(i, 4) - 0.6) + 16 * t) * big, {layer: 'under', flip: side, scale: big * (0.8 + 0.5 * some(i, 5))}); continue; }
    const wisp = i % 5 === 1, x = to.x + side * (34 + 122 * some(i, 3)) * (0.6 + 0.5 * (1 - (1 - t) ** 2)) * big, y = to.y - (wisp ? 10 + 90 * some(i, 4) + 30 * t : 16 + 176 * some(i, 4) + 30 * Math.sin(Math.PI * t) - 120 * t * t) * big;
    still(wisp ? 'wisp' : 'shard', wisp ? 5 : 4, wisp ? Math.floor(t * 5) : Math.floor(age / 4 + i) % 4, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (wisp ? 0.9 : 1.15 - 0.4 * t)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SHADOW_SHEARS, draw: drawShadowShears});
