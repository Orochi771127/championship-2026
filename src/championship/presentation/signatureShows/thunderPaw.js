// 蓄電突進 of the swift-thunder cat-wolf (GR41, move 619). Big glowing paw prints appear one after the other in a zigzag from it to
// the foe, and a crooked line of lightning runs from print to print. Where it ends, behind the foe, a giant paw breaks out of
// the floor, its pads full of current and its claws of gold; it leans back and slams down over the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The prints walk in any direction (pack
// `thunder-paw`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const THUNDER_PAW = Object.freeze({pack: 'thunder-paw', strike: 86, lands: [74], latest: 112, ticks: 164, after: 62, leave: 132});

const RISE = 46; // the paw comes out of the floor

export function drawThunderPaw(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = THUNDER_PAW;
  if (!parts.ready(pack) || tick < 0 || since >= THUNDER_PAW.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - THUNDER_PAW.strike, -0.01), waits = since == null && tick >= THUNDER_PAW.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const elbow = to.y - 70 * big; // the paw's pivot, on the floor behind the foe

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (let i = 1; i < 4; i++) still(`print-${heading}`, 5, 2, mix(from.x, to.x, i / 4), mix(from.y, to.y, i / 4), {layer: 'under', flip, scale: size, alpha});
    still('paw', 12, blown < 0 ? 3 : 8, to.x, elbow, {layer: 'under', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The prints, left and right of the way by turns, and the lightning that joins them.
  const dx = to.x - from.x, dy = to.y - from.y, floor = Math.hypot(dx, dy / 0.6) || 1, count = Math.round(clamp(floor / (60 * size), 2, 7)), step = 32 / count;
  const spot = i => { const k = i / count, off = i === 0 || i === count ? 0 : (i % 2 ? 1 : -1) * 34 * size; return {x: from.x + dx * k - dy / 0.6 / floor * off, y: from.y + dy * k + dx / floor * off * 0.6}; };
  for (let i = count; i > 0; i--) {
    const age = tick - 8 - i * step; if (age < 0) continue;
    const over = blown >= 0 ? blown - i * 0.8 : -1, j = over >= 11 ? 5 : over >= 5 ? 4 : over >= 0 ? 3 : age < 3 ? 0 : 1 + Math.floor(tick / 5 + i) % 2, here = spot(i), last = spot(i - 1);
    const long = Math.hypot(here.x - last.x, here.y - last.y), pieces = Math.max(1, Math.round(long / (62 * size))), turn = ((Math.round(Math.atan2(here.y - last.y, here.x - last.x) * 12 / Math.PI) % 12) + 12) % 12;
    if (long > 12 * size && blown < 3 && tick % 11 !== 9) for (let n = 0; n < pieces && age > n; n++) { // it flickers
      const k = (n + 0.5) / pieces, gold = Math.floor(tick / 4 + i + n) % 4 === 0; still('bolt', 24, turn + (gold ? 12 : 0), mix(last.x, here.x, k), mix(last.y, here.y, k) - 3 * size, {layer: 'under', scale: long / pieces / 68});
    }
    if (j < 5) still(`print-${heading}`, 5, j, here.x, here.y, {layer: 'under', flip, scale: size * (age < 3 ? 1.15 : 0.92)});
  }

  if (blown >= 0 && blown < 27) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.7), to.x, heart + 10 * big, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});
  // 0-2 breaks out, 3-4 stands and is charged, 5 leans back, 6-7 comes down, 8 lies flat, 9-11 goes to pieces.
  if (tick >= RISE && blown < 31) {
    const i = tick < RISE + 9 ? Math.floor((tick - RISE) / 3) : blown < -12 ? 3 + Math.floor((tick - RISE - 9) / (tick < 64 ? 4 : 2)) % 2 : waits || blown < -5 ? 5 : blown < -2.5 ? 6 : blown < 0 ? 7 : blown < 14 ? 8 : 9 + Math.floor((blown - 14) / 5.7);
    const shake = tick < RISE + 9 || i === 5 || blown >= 0 && blown < 7 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0;
    still('paw', 12, i, to.x + shake, elbow, {layer: blown > -5 && blown < 0 && !waits ? 'top' : 'under', scale: big * (blown >= 0 && blown < 4 ? 1.12 : 1.04)});
  }

  for (let i = 0; i < 40; i++) { // sparks from the prints; current that runs into the paw; then all of it as sparks
    const kind = i < 8 ? 0 : i < 18 ? 1 : 2, age = kind === 0 ? tick - 11 - (i + 1) * 4 : kind === 1 ? (tick - RISE - 8 - (i - 8) * 1.8) % (waits ? 18 : 1e9) : blown - some(i, 1) * 9, life = [12, 14, 20 + 20 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, a = some(i, 3) * Math.PI * 2, side = i % 2 ? 1 : -1, i4 = Math.floor(age / 3 + i) % 4;
    if (kind === 0) { const at = spot(1 + i % count); still('spark', 4, i4, at.x + side * (10 + 26 * t) * size, at.y - (6 + 40 * Math.sin(Math.PI * t * 0.8)) * size, {layer: 'top', flip: side, scale: size}); }
    else if (kind === 1) still('spark', 4, i4, to.x + Math.cos(a) * 130 * (1 - t) * big, elbow - 100 * big + Math.sin(a) * 96 * (1 - t) * big, {layer: 'under', flip: side, scale: big * 1.2});
    else still('spark', 4, i4, to.x + side * (40 + 120 * some(i, 4) * (1 - (1 - t) ** 1.8)) * big, to.y + ((some(i, 5) - 0.6) * 50 - (40 + 80 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t))) * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * 1.25, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...THUNDER_PAW, draw: drawThunderPaw});
