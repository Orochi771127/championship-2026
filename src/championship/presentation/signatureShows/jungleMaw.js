// 棘林劍爪 of the leaf lion (UL11). Grass shoots up round the foe, taller than it; two green eyes light up in there; out of the
// leaves rises a lion as big as a house, roars with the foe before its mouth, and bites: two long teeth, three cuts of a claw.
// Then it falls back into leaves.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `jungle-maw`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const JUNGLE_MAW = Object.freeze({pack: 'jungle-maw', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawJungleMaw(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = JUNGLE_MAW;
  if (!parts.ready(pack) || tick < 0 || since >= JUNGLE_MAW.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - JUNGLE_MAW.strike, -0.01), big = size * clamp(Math.max(to.height / 100, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('back', 11, 5, to.x, to.y - 14 * big, {layer: 'under', alpha}); still('head', 14, blown < 0 ? 5 : 7, to.x, to.y - 4 * big, {layer: 'under', alpha}); if (blown >= 0) still('claw', 6, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-3 grows, 4-6 sways, 7-10 torn away.
  const grass = tick < 28 ? Math.floor((tick - 12) / 4) : blown < 4 ? 4 + Math.floor(tick / 6) % 3 : 7 + Math.floor((blown - 4) / 5);
  if (tick >= 12 && grass < 11) still('back', 11, grass, to.x, to.y - 16 * big, {layer: 'under'});
  // 0-1 eyes, 2-4 comes, 5-6 roars, 7-8 bites, 9-13 falls apart.
  if (tick >= 32 && blown < 32) {
    const i = tick < 46 ? (tick < 36 ? 0 : 1) : tick < 58 ? 2 + Math.floor((tick - 46) / 4) : blown < -3 ? 5 + (tick < 62 ? 0 : 1) : blown < 1 ? 7 : blown < 12 ? 8 : 9 + Math.floor((blown - 12) / 4);
    const rise = tick >= 46 ? 34 * (1 - smooth((tick - 46) / 12)) : 0, roar = i === 6 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0, bow = blown >= -3 && blown < 12 ? 10 * clamp((blown + 3) / 4) : 0;
    still('head', 14, i, to.x + roar, to.y - (4 - rise - bow) * big, {layer: 'under', alpha: i ? 1 : 0.8});
  }
  // The two long teeth close on both sides of the foe.
  if (tick >= 60 && blown < 24) {
    // Their roots stay in its upper lip; with the bite they shoot down past the foe.
    const i = blown < -4 ? 0 : blown < -1 ? 1 : blown < 8 ? 2 : 4 + Math.floor((blown - 8) / 4), long = [56, 96, 124][Math.min(i, 2)], half = Math.max(25 * big, to.width * 0.34), sink = 10 * clamp((blown + 3) / 4);
    for (const side of [-1, 1]) still('fang', 8, i, to.x + side * half, to.y + (long - 101 + sink) * big, {layer: 'top', flip: side});
  }
  if (tick >= 14 && grass < 11) still('front', 11, grass, to.x, to.y + 12 * big, {layer: 'top'});
  if (blown >= 0 && blown < 24) still('claw', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * 1.05});

  for (let i = 0; i < 40; i++) { // leaves torn loose by the roar, then the whole head as leaves, with thorns
    const early = i < 12, age = early ? tick - 60 - i * 1.8 : blown - (i % 3 ? 9 + some(i, 1) * 12 : some(i, 1) * 4), life = early ? 20 : 30 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = i % 6 === 3 ? 'thorn' : 'leaf', count = clip === 'leaf' ? 6 : 4;
    const way = side * (early ? 40 + 120 * t : 14 + 130 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, y = early ? heart - (20 + 60 * some(i, 4)) * big + 40 * t * big : to.y - (20 + 150 * some(i, 4)) * (1 - t * t) * big - 18 * Math.sin(t * 9 + i) * big * (1 - t) + (some(i, 5) - 0.4) * 40 * big * t;
    still(clip, count, Math.floor(age / 3 + i) % count, to.x + way, y, {layer: i % 3 ? 'top' : 'under', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the pounce: nothing moves its body. */
export const show = Object.freeze({...JUNGLE_MAW, draw: drawJungleMaw});
