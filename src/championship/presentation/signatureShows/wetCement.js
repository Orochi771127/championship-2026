// 鏽泥毒漿 of the rusty mud hopper (MA47, move 242). Four striped barriers drop round the foe one after the other; beside it a
// giant mixer drum in its master's colours comes up, turns, tips over and pours rusty cement into the square. It stands to
// the waist in it, the cement goes grey and hard; the drum swings down, one knock, and the block breaks to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `wet-cement`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const WET_CEMENT = Object.freeze({pack: 'wet-cement', strike: 86, lands: [85, 60, 0.5], latest: 112, ticks: 170, after: 66, leave: 132});

const BARS = [['f', 0, -1, 12], ['s', -1, 0, 17], ['s', 1, 0, 22], ['f', 0, 1, 27]]; // which one, where it stands, when it drops

export function drawWetCement(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = WET_CEMENT;
  if (!parts.ready(pack) || tick < 0 || since >= WET_CEMENT.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - WET_CEMENT.strike, -0.01), waits = since == null && tick >= WET_CEMENT.strike, big = size * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = {x: to.x + flip * 92 * big, y: to.y - 52 * big}, mouth = {x: foot.x - flip * 62 * big, y: foot.y - 94 * big}; // the drum stands on the far side, its mouth over the square

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('drum', 15, 2, foot.x, foot.y, {layer: 'under', flip: -flip, alpha}); still('block-b', 11, blown < 0 ? 5 : 6, to.x, to.y, {layer: 'under', alpha}); still('block-f', 11, blown < 0 ? 5 : 6, to.x, to.y, {layer: 'top', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The drum. 0-1 comes up, 2-4 turns, 5-7 pours, 8 tips back, 9 knocks, 10 stands empty, 11-14 goes to pieces.
  if (tick >= 24 && blown < 50) {
    const i = tick < 32 ? Math.floor((tick - 24) / 4) : tick < 44 ? 2 + Math.floor(tick / 3) % 3 : tick < 71 ? 5 + Math.floor(tick / 3) % 3 : waits || blown < -4 ? 8 : blown < 7 ? 9 : blown < 32 ? 10 : 11 + Math.floor((blown - 32) / 4.5);
    const shake = tick < 71 ? (tick % 4 < 2 ? 1.3 : -1.3) : i === 8 && tick > 76 ? (tick % 4 < 2 ? 1.6 : -1.6) : blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 3 : -3) * (1 - blown / 8) : 0, hop = blown >= 0 && blown < 9 ? 7 * Math.sin(blown / 9 * Math.PI) : 0;
    still('drum', 15, i, foot.x + (shake - flip * (i === 9 ? 24 : 0)) * big, foot.y + ((i === 9 ? 12 : 0) - hop) * big, {layer: 'under', flip: -flip});
  }

  // Barriers and cement: what stands behind the foe goes under it, what stands before it on top.
  const level = tick < 53 ? 0 : tick < 59 ? 1 : tick < 65 ? 2 : tick < 74 ? 3 : tick < 78 ? 4 : blown < 0 ? 5 : blown < 5 ? 6 : 7 + Math.floor((blown - 5) / 4.6), wide = 74 * big, jolt = blown >= 0 && blown < 6 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
  const bar = ([kind, sx, sz, born]) => {
    const age = tick - born; if (age < 0 || blown >= 34) return;
    const fall = age < 6 ? 150 * (1 - (age / 6) ** 2) : age < 12 ? 7 * Math.sin((age - 6) / 6 * Math.PI) : 0, i = blown >= 24 ? 3 + Math.floor((blown - 24) / 5) : blown >= 2 ? 2 : age < 6 || age < 10 && age > 7 ? 0 : 1, away = blown > 0 ? 34 * smooth(blown / 9) : 0;
    still(`bar-${kind}`, 5, i, to.x + sx * (wide + away * big), to.y + (sz * (wide * 0.6 + away * 0.6 * big)) - fall * big, {layer: sz > 0 ? 'top' : 'under', flip: sx > 0 ? -1 : 1, scale: big * 1.16});
  };
  bar(BARS[0]);
  if (tick >= 48 && level < 11) still('block-b', 11, level, to.x + jolt, to.y, {layer: 'under', scale: big * 1.1});
  if (tick >= 45 && tick < 73) { const i = tick < 49 ? 0 : tick < 69 ? 1 + Math.floor(tick / 2.5) % 3 : 4; still('pour', 5, i, mouth.x, mouth.y, {layer: 'under', flip: -flip, scale: big * 1.05}); }
  bar(BARS[1]); bar(BARS[2]);
  if (tick >= 48 && level < 11) still('block-f', 11, level, to.x + jolt, to.y, {layer: 'top', scale: big * 1.1});
  bar(BARS[3]);

  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.4 : 1.2)});

  for (let i = 0; i < 38; i++) { // drops while it pours, bubbles of light when it is set; then lumps and dust
    const kind = i < 14 ? 0 : i < 28 ? 1 : 2, age = kind === 0 ? tick - 49 - i * 1.6 : kind === 1 ? blown - some(i, 1) * 5 : blown - 34 - some(i, 1) * 6, life = [18, 26 + 20 * some(i, 2), 20][kind]; if (age < 0 || age >= life || kind === 0 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, high = Math.sin(Math.PI * Math.min(1, 0.1 + 0.92 * t));
    const x = kind === 0 ? mouth.x + side * (12 + 74 * some(i, 3) * t) * big : kind === 1 ? to.x + side * (66 + 100 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big : foot.x + side * 90 * some(i, 3) * t * big, y = kind === 0 ? to.y - (34 + (20 + 50 * some(i, 4)) * high - 10 * t) * big : (kind === 1 ? to.y : foot.y) + ((some(i, 4) - 0.4) * 44 - (40 + 110 * some(i, 5)) * high) * big;
    if (kind === 0) still('drop', 4, Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 4 ? 'under' : 'top', flip: side}); else still('lump', 4, Math.floor(age / 4 + i) % 4, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (1.15 - 0.7 * t)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...WET_CEMENT, draw: drawWetCement});
