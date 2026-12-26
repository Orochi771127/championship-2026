// 闇鎧墨核 of the dark dragon (UL26). A drop of ink spreads under the foe; a black sun in golden armour comes up out of it and
// hangs over the foe, opens its plates over a red heart and drinks the light around; then it draws itself together, falls, and
// the ink shoots up.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `ink-core`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const INK_CORE = Object.freeze({pack: 'ink-core', strike: 86, lands: [91, 83, 0.29], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawInkCore(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = INK_CORE;
  if (!parts.ready(pack) || tick < 0 || since >= INK_CORE.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - INK_CORE.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = Math.min(to.y - 150 * big, to.y - to.height - 34 * big);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pool', 11, 4, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) still('core', 16, 7, to.x, high, {layer: 'under', alpha}); else still('splash', 7, 3, to.x, to.y + 8 * big, {layer: 'top', alpha});
    return true;
  }

  if (tick >= 6 && tick < 14) still('drop', 4, 1, to.x, mix(to.y - 200 * big, to.y - 6 * big, ((tick - 6) / 8) ** 2), {layer: 'top', scale: big * 1.8});
  if (tick >= 14 && blown < 40) still('pool', 11, tick < 28 ? Math.floor((tick - 14) / 3.5) : blown < 18 ? 4 + Math.floor(tick / 6) % 3 : 7 + Math.floor((blown - 18) / 5.5), to.x, to.y, {layer: 'under'});
  // 0-3 comes out of the ink, 4 whole, 5-7 opens, 8-9 beats, 10-11 draws itself together, 12-15 bursts.
  if (tick >= 26 && blown < 16) {
    const i = tick < 38 ? Math.floor((tick - 26) / 3) : tick < 48 ? 4 : tick < 57 ? 5 + Math.floor((tick - 48) / 3) : blown < -10 ? 8 + Math.floor(tick / 4) % 2 : blown < -5 ? 10 : blown < 0 ? 11 : 12 + Math.floor(blown / 4);
    const up = smooth((tick - 28) / 20), down = clamp((blown + 5) / 5) ** 2, y = blown < -5 ? mix(to.y - 34 * big, high, up) + (tick >= 48 ? 3 * Math.sin(tick / 6) * big : 0) : mix(high, heart, down);
    still('core', 16, i, to.x, y, {layer: 'under', scale: big * (i > 11 ? 1.1 : 1)});
    if (tick >= 48 && blown < -8) { const t = ((tick - 48) % 14) / 14; still('ring', 6, Math.floor(t * 6), to.x, y, {layer: 'under', alpha: 0.9}); }
  }
  if (tick >= 50 && blown < -6) for (let i = 0; i < 16; i++) { // light on its way into it
    const age = (tick + i * 5.3) % 17, born = tick - age; if (born < 49) continue;
    const t = age / 17, a = i * 2.4 + Math.floor((tick + i * 5.3) / 17), r = mix(150, 58, t * t) * big;
    parts.draw(pack, 'pull', (Math.floor(t * 4) + 0.5) / 4, to.x + Math.cos(a) * r, high + Math.sin(a) * r * 0.9, {scale: big, flip: Math.cos(a) > 0 ? -1 : 1, layer: 'under'});
  }
  if (blown >= 0 && blown < 5) still('splash', 7, Math.floor(blown / 2.5), to.x, to.y - 6 * big, {layer: 'under', scale: big * 1.15});
  if (blown >= 0 && blown < 32) still('splash', 7, blown < 5 ? 2 : 2 + Math.floor((blown - 5) / 5.5), to.x, to.y + 10 * big, {layer: 'top', scale: big * 1.1});

  for (let i = 0; i < 36; i++) { // ink and pieces of the armour
    const age = blown - some(i, 1) * 5, life = 26 + 20 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, plate = i % 3 === 0, way = side * (16 + 140 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, floor = to.y + (some(i, 4) - 0.4) * 46 * big;
    const lift = t < 0.8 ? (50 + 130 * some(i, 5)) * Math.sin(Math.PI * (0.22 + 0.78 * t / 0.8)) : plate ? 14 * Math.sin(Math.PI * (t - 0.8) / 0.2) : 0;
    still(plate ? 'plate' : 'drop', 4, plate ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), to.x + way, floor - lift * big, {layer: i % 4 ? 'top' : 'under', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the call: nothing moves its body. */
export const show = Object.freeze({...INK_CORE, draw: drawInkCore});
