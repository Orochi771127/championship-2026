// 蛙皇心潮 of the frog king (AW20, move 365). Water runs together over the orb of his staff to a heart as big as he is, with a crown
// like his own. It leans over and flops down, and is a wave whose crest is that heart; it rolls to the foe, goes round it, towers
// up behind it, and its two halves clap down left and right of it. Lily pads and small hearts stay on the water.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The wave is drawn from five sides and rolls
// in any direction (pack `heart-wave`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const HEART_WAVE = Object.freeze({pack: 'heart-wave', strike: 86, lands: [86, 79, 0.32], latest: 112, ticks: 168, after: 66, leave: 132});

const FLOP = 45, ROLL = 51, BEHIND = 71; // the heart leans over; the wave rolls; it is behind the foe
const PADS = [[-104, 8, 1], [92, 22, -1], [-46, 40, -1], [60, -30, 1], [-70, -26, -1], [24, 46, 1]];

export function drawHeartWave(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = HEART_WAVE;
  if (!parts.ready(pack) || tick < 0 || since >= HEART_WAVE.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - HEART_WAVE.strike, -0.01), waits = since == null && tick >= HEART_WAVE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const orb = {x: from.x + flip * 26 * size, y: from.y - from.height * 0.9}, high = {x: from.x + flip * 20 * size, y: from.y - from.height - 78 * size}, back = to.y - 20 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) { still('heart', 7, 2, high.x, high.y, {layer: 'under', scale: size, alpha}); still('clap', 8, 1, to.x, back, {layer: 'under', alpha}); }
    else { still('pool', 7, 3, to.x, to.y, {layer: 'under', alpha}); still('clap', 8, 3, to.x, back, {layer: 'under', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The heart: 0-2 swells, 3-4 wobbles, 5 leans over, 6 flops down before him.
  if (tick >= 14 && tick < ROLL + 1) {
    const i = tick < 20 ? 0 : tick < 26 ? 1 : tick < FLOP ? 2 + [0, 1, 0, 2][Math.floor((tick - 26) / 4) % 4] : tick < FLOP + 3 ? 5 : 6, swell = smooth((tick - 14) / 14), fall = clamp((tick - FLOP) / 6) ** 1.6;
    const y = mix(orb.y, high.y, swell) + 3 * Math.sin(tick / 5) * size; still('heart', 7, i, mix(orb.x, high.x, swell) + (to.x - from.x) * 0.1 * fall, mix(y, from.y - 24 * size, fall), {layer: 'under', flip, scale: size * mix(0.8, 1, swell)});
  }

  // The pool under the foe: 0-1 spreads, 2-3 ripples, 4-6 dries.
  if (blown >= 1 && blown < 62) still('pool', 7, blown < 9 ? Math.floor((blown - 1) / 4) : blown < 44 ? 2 + Math.floor(blown / 7) % 2 : 4 + Math.floor((blown - 44) / 6), to.x, to.y + 2 * big, {layer: 'under', scale: big * 1.08});
  // The wave: 0 gets up, 1-3 rolls. It leaves foam and drops behind it and ends behind the foe.
  const t = clamp((tick - ROLL) / (BEHIND - ROLL)), run = t * t * (1.6 - 0.6 * t), way = k => ({x: mix(from.x, to.x, 0.1 + 0.9 * k), y: mix(from.y, back, 0.1 + 0.9 * k)});
  if (tick >= ROLL - 2 && tick < BEHIND) {
    const p = way(run), i = tick < ROLL + 3 ? 0 : 1 + [0, 1, 2, 1][Math.floor(tick / 4) % 4];
    still(`wave-${heading}`, 4, i, p.x, p.y + 3 * Math.sin(tick / 3) * size, {layer: 'under', flip, scale: mix(size, big, run) * mix(0.7, 0.96, clamp((tick - ROLL + 2) / 8))});
  }
  if (blown >= 0 && blown < 4) still('burst', 7, Math.floor(blown / 2), to.x, heart, {layer: 'under', scale: big * 1.5}); // behind the wave, so that it is seen to clap
  // Behind the foe: 0-2 towers up, 3-4 claps down on both sides, 5-7 runs out.
  if (tick >= BEHIND && blown < 30) {
    const i = tick < BEHIND + 3 ? 0 : waits ? 1 + Math.floor(tick / 7) % 2 : blown < -5 ? 1 : blown < 0 ? 2 : blown < 7 ? 3 : blown < 13 ? 4 : 5 + Math.floor((blown - 13) / 5.7), up = blown < 0 ? smooth((tick - BEHIND) / 10) : 1, shake = blown >= 0 && blown < 7 || i === 2 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0;
    still('clap', 8, i, to.x + shake, back + (i > 4 ? 14 : 0) * big, {layer: 'under', scale: big * mix(0.94, 1.1, up) * (blown >= 0 && blown < 3 ? 1.06 : 1)});
  }
  if (blown >= 4 && blown < 28) still('burst', 7, 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: 'top', scale: big});
  for (const [n, [x, y, side]] of PADS.entries()) { // 0 comes up, 1-2 floats, 3-4 sinks
    const age = blown - 10 - n * 2.5, end = blown - 46 - n * 1.6; if (age < 0 || end >= 8) continue;
    still('pad', 5, end >= 0 ? 3 + Math.floor(end / 4) : age < 4 ? 0 : 1 + Math.floor(tick / 9 + n) % 2, to.x + x * big, to.y + (y * 0.92 + Math.sin(tick / 8 + n)) * big, {layer: y > 0 ? 'top' : 'under', flip: side, scale: big * (n % 2 ? 0.8 : 1)});
  }

  for (let i = 0; i < 54; i++) { // drops that run to the orb; spray of the wave; water and hearts of the blow; hearts that rise from the pool
    const kind = i < 14 ? 0 : i < 26 ? 1 : i < 44 ? 2 : 3, born = [6 + i * 2.2, ROLL + 2 + (i - 14) * 1.5, 0, 14 + (i - 44) * 2.6][kind], age = kind < 2 ? tick - born : blown - (kind === 2 ? some(i, 1) * 6 : born), life = [15, 16, 26 + 20 * some(i, 2), 24][kind]; if (age < 0 || age >= life || kind < 2 && blown > 2) continue;
    const k = age / life, side = i % 2 ? 1 : -1, a = i * 2.4, i4 = Math.min(3, Math.floor(k * 4)), out = 1 - (1 - k) ** 1.8;
    if (kind === 0) still('drop', 4, 3 - i4, mix(orb.x, high.x, smooth((tick - 14) / 14)) + Math.cos(a) * 112 * (1 - k) * size, mix(orb.y, high.y, smooth((tick - 14) / 14)) + Math.sin(a) * 84 * (1 - k) * size, {layer: 'under', flip: side, scale: size});
    else if (kind === 1) { const q = clamp((born - ROLL) / (BEHIND - ROLL)), p = way(q * q * (1.6 - 0.6 * q)); still(i % 3 ? 'drop' : 'heartlet', 4, i4, p.x + side * (24 + 60 * some(i, 3) + 20 * k) * size, p.y - (12 + 54 * Math.sin(Math.PI * k) * some(i, 4)) * size, {layer: 'under', flip: side, scale: size * 1.1}); }
    else if (kind === 2) still(i % 3 ? 'drop' : 'heartlet', 4, i4, to.x + Math.cos(a) * (46 + 116 * out * (0.4 + 0.6 * some(i, 5))) * big, to.y + ((some(i, 4) - 0.45) * 44 - (56 + 120 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * k))) * big, {layer: i % 3 === 1 ? 'top' : 'under', flip: side, scale: big * 1.2});
    else still('heartlet', 4, (i % 2) + (k > 0.7 ? 2 : 0), to.x + side * (46 + 80 * some(i, 7)) * big + 5 * Math.sin(age / 4 + i) * big, to.y - (4 + 78 * k) * big, {layer: 'under', flip: side, scale: big * (1 - 0.2 * k)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...HEART_WAVE, draw: drawHeartWave});
