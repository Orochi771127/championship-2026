// 薔薇棘舞 of the rose princess (GR03, move 146). Thorn vines wind up round the foe; out of the ring rise the petals of a rose
// bud as big as a house, close over the foe, which looks out through the gap, breathe, swell - and the bud springs open: a
// full rose with the foe as its heart, and then a storm of petals.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `rose-bud`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const ROSE_BUD = Object.freeze({pack: 'rose-bud', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawRoseBud(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ROSE_BUD;
  if (!parts.ready(pack) || tick < 0 || since >= ROSE_BUD.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - ROSE_BUD.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('back', 11, 4, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) still('bud', 10, 6, to.x, to.y, {layer: 'under', alpha}); else still('rose', 10, 3, to.x, heart, {layer: 'under', alpha});
    still('front', 11, 4, to.x, to.y, {layer: 'top', alpha});
    return true;
  }

  // The ring: 0-3 comes up, 4-6 sways, 7-10 torn away.
  const vines = tick < 30 ? Math.floor((tick - 12) / 4.5) : blown < 2 ? 4 + Math.floor(tick / 6) % 3 : 7 + Math.floor((blown - 2) / 4), beat = Math.sin(tick / 4) * 0.012 + (blown >= -7 && blown < 0 ? 0.05 * (blown + 7) / 7 : 0);
  if (tick >= 12 && vines < 11) still('back', 11, vines, to.x, to.y, {layer: 'under', scale: big * 1.08});
  // The bud: 0-3 comes up open, 4-6 closes, 7-8 breathes, 9 swells.
  if (tick >= 30 && blown < 2) still('bud', 10, tick < 48 ? Math.floor((tick - 30) / 4.5) : tick < 66 ? 4 + Math.floor((tick - 48) / 6) : blown < -6 ? 7 + Math.floor(tick / 6) % 2 : 9, to.x, to.y, {layer: 'under', scale: big * (1 + beat)});
  // The rose: 0-2 springs open, 3-4 stands, 5-9 loses its petals.
  if (blown >= 0 && blown < 46) still('rose', 10, blown < 6 ? Math.floor(blown / 2) : blown < 22 ? 3 + Math.floor((blown - 6) / 5) % 2 : 5 + Math.floor((blown - 22) / 4.9), to.x, heart, {layer: 'under', scale: big * (blown < 10 ? 1.12 - 0.012 * blown : 1)});
  if (tick >= 34 && blown < 16) still('cup', 10, tick < 48 ? Math.floor((tick - 34) / 5) : blown < -6 ? 3 + (tick < 58 ? 0 : 1) : blown < 1 ? 5 : 6 + Math.min(3, Math.floor((blown - 1) / 3.8)), to.x, to.y, {layer: 'top', scale: big * (1 + beat)});
  if (tick >= 14 && vines < 11) still('front', 11, vines, to.x, to.y + 4 * big, {layer: 'top', scale: big * 1.08});

  for (let i = 0; i < 50; i++) { // a few petals while it closes; all of them when it opens, in two waves
    const early = i < 10, wave = i % 3 ? 0 : 20, age = early ? tick - 40 - i * 4.4 : blown - wave - some(i, 1) * 9, life = early ? 26 : 26 + 16 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, turn = some(i, 3) * Math.PI * 2, far = 44 + (30 + 116 * some(i, 4)) * (1 - (1 - t) ** 2.6), clip = i % 6 === 5 ? 'leaf' : 'petal', count = clip === 'leaf' ? 4 : 6;
    const x = to.x + (early ? (i % 2 ? 1 : -1) * (70 + 46 * some(i, 5) - 30 * t) : Math.cos(turn) * far + 10 * Math.sin(age / 5 + i) * t) * big, y = early ? to.y - (20 + 130 * t) * big : heart + (Math.sin(turn) * far * 0.8 + 62 * t * t) * big;
    still(clip, count, Math.floor(age / 3 + i) % count, x, Math.min(y, to.y + 26 * big), {layer: i % 3 ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: big * (0.9 + 0.5 * some(i, 6)), alpha: t > 0.84 ? (1 - t) / 0.16 : 1});
  }
  return true;
}

/** She acts with her ordinary attack: nothing moves her body. */
export const show = Object.freeze({...ROSE_BUD, draw: drawRoseBud});
