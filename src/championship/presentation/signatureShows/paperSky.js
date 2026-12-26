// 斷空剪 of the sky-splitting pincer lord (MA23, move 199). A dashed line runs through the air behind the foe, as on a paper
// pattern. Its own pincers come as giant scissors and cut along it, snip by snip. With the last one the piece of air bends over
// and hangs down like a sheet of paper, and behind it stand night and stars. Then the hole tears to scraps.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The cut runs away from the caster (pack
// `paper-sky`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const PAPER_SKY = Object.freeze({pack: 'paper-sky', strike: 86, lands: [107], latest: 112, ticks: 170, after: 70, leave: 132});

const COME = 34, SNIP = 50, STEP = 9, CA = Math.cos(15 * Math.PI / 180), SA = -Math.sin(15 * Math.PI / 180); // four snips up to the blow; the slant of the cut

export function drawPaperSky(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = PAPER_SKY;
  if (!parts.ready(pack) || tick < 0 || since >= PAPER_SKY.after) return false;
  const {size, heart, chest, flip} = layout(show), blown = since ?? Math.min(tick - PAPER_SKY.strike, -0.01), waits = since == null && tick >= PAPER_SKY.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3) * 0.94;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = to.y - 172 * big, line = (u, v = 0) => ({x: to.x + flip * u * CA * big, y: high + (u * SA + v) * big}); // a place on the cut

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown >= 0) still('sky', 15, 8, to.x, high, {layer: 'under', alpha}); else { const at = line(-90); still('dash', 6, 4, to.x, high, {layer: 'under', alpha}); still('scissors', 8, 0, at.x, at.y, {layer: 'under', alpha}); }
    return true;
  }

  // 0-3 the slit, 4-7 the sheet bends over, 8-9 hangs, 10-14 tears.
  const cuts = clamp(Math.floor((tick - SNIP - 5) / STEP), -1, 2), hole = blown < 0 ? cuts : blown < 3 ? 3 : blown < 14 ? 4 + Math.floor((blown - 3) / 2.8) : blown < 38 ? 8 + Math.floor(blown / 6) % 2 : 10 + Math.floor((blown - 38) / 4.6);
  if (tick >= 10 && blown < 0) still('dash', 6, tick < 30 ? Math.floor((tick - 10) / 5) : 4 + Math.floor(tick / 5) % 2, to.x, high, {layer: 'under'});
  if (hole >= 0 && hole < 15) still('sky', 15, hole, to.x + (blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0), high + (hole === 7 && blown < 14 ? 2 * big : 0), {layer: 'under'});

  // The scissors: come from the caster, four snips along the line, then they run out over its end and break.
  if (tick >= COME && blown < 24) {
    const n = Math.floor((tick - SNIP) / STEP), part = (tick - SNIP) / STEP - n, last = blown > -STEP, u = tick < SNIP ? -190 : blown >= 0 ? 118 + 34 * (1 - Math.exp(-blown / 5)) : -190 + 77 * (waits ? 3.3 : n + smooth(part * 1.4));
    const j = tick < SNIP ? (tick < SNIP - 6 ? 2 : 1) : waits ? Math.floor(tick / 6) % 2 : blown < 0 ? (part < (last ? 0.62 : 0.34) ? 0 : part < (last ? 0.86 : 0.56) ? 1 : 2) : blown < 5 ? 3 : blown < 9 ? 2 : 4 + Math.floor((blown - 9) / 3.8);
    const t = smooth((tick - COME) / (SNIP - COME)), goal = line(u), x = mix(from.x, goal.x, t), y = mix(chest, goal.y, t) - 50 * size * Math.sin(Math.PI * t), shake = waits || last && blown < -3 || blown >= 0 && blown < 5 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0;
    still('scissors', 8, j, x + shake, y, {layer: t < 0.7 ? 'top' : 'under', scale: big * mix(0.4, 1, t) * (blown >= 0 && blown < 4 ? 1.08 : 1)});
  }
  // The cut goes down through the foe.
  if (blown >= 0 && blown < 20) {
    const drop = smooth(blown / 4), y = mix(high, heart, drop), j = blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.1);
    still('slash', 6, j, to.x, y, {layer: blown < 3 ? 'under' : 'top', scale: big * (blown < 4 ? 1.06 : 0.94)});
  }

  for (let i = 0; i < 46; i++) { // scraps from every snip; stars that fall out of the hole; then the hole as scraps
    const kind = i < 12 ? 0 : i < 28 ? 1 : 2, snip = i % 4, age = kind === 0 ? tick - SNIP - 6 - snip * STEP - (i >> 2) * 1.5 : kind === 1 ? blown - 1 - (i - 12) * 1.7 : blown - 36 - some(i, 1) * 9, life = [22, 26, 18 + 6 * some(i, 2)][kind]; if (age < 0 || age >= life || kind === 0 && snip === 3 && blown < 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = kind === 1 && i % 4 ? 'star' : 'scrap', out = 1 - (1 - t) ** 1.7;
    const at = kind === 0 ? line(-120 + snip * 78 + side * (6 + 30 * t), 8 + 66 * t * t - 26 * Math.sin(Math.PI * t)) : kind === 1 ? line(side * (20 + 120 * some(i, 3)) * (0.7 + 0.5 * out), 40 + 50 * some(i, 4) + 86 * t * t - 24 * Math.sin(Math.PI * t)) : line(side * (20 + 130 * some(i, 3)) * (0.8 + 0.4 * out), 20 + 130 * some(i, 4) + 50 * t * t);
    still(clip, clip === 'star' ? 4 : 6, clip === 'star' ? Math.min(3, Math.floor(t * 3) + (Math.floor(tick / 4 + i) % 2)) : Math.floor(age / 3.4 + i) % 6, at.x, at.y, {layer: kind === 1 && i % 3 ? 'top' : 'under', flip: side, scale: big * (kind === 0 ? 0.8 : 1.15), alpha: t > 0.84 ? (1 - t) / 0.16 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...PAPER_SKY, draw: drawPaperSky});
