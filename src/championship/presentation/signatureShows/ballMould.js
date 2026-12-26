// 赤鋼鐵彈 of the red mech dragon (AW40, move 417). A mould of red steel, as big as a house, drops behind it, open and empty; its two
// halves clap together with a hiss of steam, and the seam between them begins to glow. They swing open like a book: a giant
// red-hot iron ball hangs before the hollows. A ram comes up behind the ball and fires it at the foe; sparks and scale fly.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The ram turns to the foe (pack `ball-mould`,
// scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const BALL_MOULD = Object.freeze({pack: 'ball-mould', strike: 86, lands: [85, 76, 0.29], latest: 112, ticks: 168, after: 64, leave: 132});

const FLIGHT = 8, SHUT = 37, OPEN = 60; // ticks of the ball in the air; when the mould is shut, and when it opens again

export function drawBallMould(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BALL_MOULD;
  if (!parts.ready(pack) || tick < 0 || since >= BALL_MOULD.after) return false;
  const {size, heart, flip, ux} = layout(show), blown = since ?? Math.min(tick - BALL_MOULD.strike, -0.01), waits = since == null && tick >= BALL_MOULD.strike, shot = blown + FLIGHT, big = size * 1.08, blow = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // It stands behind him; where the foe is straight away from the viewer, beside him.
  const up = to.y < from.y - Math.abs(to.x - from.x) * 0.8, x = from.x - flip * (up ? 128 : 78 * Math.abs(ux)) * size, y = from.y - (up ? 40 : 92 - 26 * Math.abs(ux)) * size;
  const hot = {x, y: y - 24 * big}, dx = to.x - hot.x, dy = heart - hot.y, far = Math.hypot(dx, dy) || 1, side = dx < 0 ? -1 : 1, vx = dx / far, vy = dy / far, angle = clamp(Math.round(Math.atan2(dy, Math.abs(dx)) * 12 / Math.PI), -6, 6) + 6;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('mould', 12, 6, x, y, {layer: 'under', alpha}); if (blown < 0) still('ball', 8, 0, hot.x, hot.y, {layer: 'under', alpha}); else still('burst', 7, 3, to.x, heart, {layer: 'top', scale: blow, alpha});
    return true;
  }

  // 0 open, 1 closing, 2 shut, 3-4 the seam glows, 5 opening, 6-7 hot, 8 cold, 9-11 to pieces.
  if (tick >= 13 && blown < 32) {
    const i = tick < 31 ? 0 : tick < SHUT ? 1 : tick < 43 ? 2 : tick < 50 ? 3 : tick < OPEN ? 3 + Math.floor(tick / 3) % 2 : tick < OPEN + 4 ? 5 : shot < 0 ? 6 + Math.floor(tick / 6) % 2 : blown < 0 ? 7 : blown < 14 ? 8 : 9 + Math.floor((blown - 14) / 6);
    const fall = -210 * (1 - clamp((tick - 13) / 8) ** 2), jolt = tick >= 21 && tick < 27 || tick >= SHUT && tick < SHUT + 6 ? 2.4 : tick >= 46 && tick < OPEN ? 1.2 : shot >= 0 && shot < 6 ? 3 : 0, kick = shot >= 0 ? -10 * Math.exp(-shot / 5) : 0;
    still('mould', 12, i, x + ((tick % 4 < 2 ? jolt : -jolt) + kick * vx) * big, y + (fall + kick * vy * 0.6) * big, {layer: 'under', scale: big * (tick >= SHUT && tick < SHUT + 3 ? 1.05 : 1), alpha: tick < 17 ? (tick - 12) / 5 : 1});
  }
  // The ram slides in behind the ball, leans back, and strikes.
  if (tick >= OPEN + 3 && blown < 13) {
    const out = shot >= 0, come = smooth((tick - OPEN - 3) / 8), back = 60 + 90 * (1 - come) + (out ? 0 : 16 * smooth((shot + 8) / 7)) + (blown > 2 ? (blown - 2) * 7 : 0);
    still('piston', 26, angle + (out ? 13 : 0), hot.x - vx * back * big, hot.y - vy * back * big, {layer: 'under', flip: side, scale: big, alpha: blown > 5 ? clamp((13 - blown) / 8) : come});
  }
  // The ball: hangs before the hollows, flies, and falls down behind the foe.
  if (tick >= OPEN + 2 && blown < 26) {
    const t = shot < 0 ? 0 : clamp(shot / FLIGHT), grow = clamp((tick - OPEN - 2) / 5), roll = Math.floor(tick / (shot < 0 ? 5 : 2)) % 4;
    if (blown < 0) {
      const at = k => ({x: mix(hot.x, to.x, k), y: mix(hot.y, heart, k)});
      if (t > 0) for (let i = 6; i > 0; i--) { const k = t - i * 0.09; if (k > 0) still('ember', 4, Math.min(3, i >> 1), at(k).x, at(k).y + (i % 2 ? 9 : -9) * size, {layer: waits ? 'under' : 'top', flip: side, scale: size * (5.4 - i * 0.6)}); }
      still('ball', 8, roll, at(t).x, at(t).y + (shot < 0 ? 2.5 * Math.sin(tick / 4) : 0) * big, {layer: shot < 0 || waits ? 'under' : 'top', flip: side, scale: big * mix(0.6, 1.12, grow)});
    } else {
      const i = blown < 10 ? 4 : 5 + Math.floor((blown - 10) / 5.4), hop = 58 * Math.abs(Math.sin(blown / 10 * Math.PI)) * (blown < 10 ? 1 : 0);
      still('ball', 8, i, to.x + vx * Math.min(blown, 12) * 5 * blow, heart - (hop - 10) * blow, {layer: 'under', flip: side, scale: big * 1.12});
    }
  }
  if (shot >= 0 && shot < 9 && !waits) still('burst', 7, 2 + Math.floor(shot / 2), hot.x, hot.y, {layer: 'under', scale: big * 0.62});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * 1.1});

  for (let i = 0; i < 14; i++) { // dust when it lands, steam when it shuts and when it opens
    const kind = i < 4 ? 0 : i < 10 ? 1 : 2, age = tick - [21, SHUT, OPEN][kind] - (i % 3) * 2, life = [16, 22, 18][kind]; if (age < 0 || age >= life) continue;
    const s = i % 2 ? 1 : -1, t = age / life, row = kind === 1 ? (i - 4 >> 1) * 42 - 74 : kind === 0 ? 44 : -70;
    still('steam', 5, Math.floor(t * 5), x + s * (kind === 1 ? 14 + 20 * t : kind === 0 ? 60 + 24 * (i >> 1) + 26 * t : 40 + 30 * t) * big, y + (row - 12 * t) * big, {layer: kind ? 'top' : 'under', flip: s, scale: big * (kind === 1 ? 1.25 : 1)});
  }
  for (let i = 0; i < 46; i++) { // sparks from the seam; scale that drops from the ball; then all that flies from the blow
    const kind = i < 10 ? 0 : i < 16 ? 1 : 2, age = kind === 0 ? tick - 44 - i * 2 : kind === 1 ? tick - OPEN - 5 - (i - 10) * 3 : blown - some(i, 1) * 5, life = kind < 2 ? 15 : 24 + 24 * some(i, 2); if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, s = i % 2 ? 1 : -1, bit = kind === 1 || kind === 2 && i % 3 === 0;
    let px = hot.x + s * (kind === 0 ? 8 + 60 * t : 14 + 26 * some(i, 3)) * big, py = kind === 0 ? hot.y + (some(i, 4) * 90 - 40 - 36 * Math.sin(Math.PI * t) + 20 * t * t) * big : hot.y + (30 + 60 * t * t) * big;
    if (kind === 2) { const a = some(i, 3) * Math.PI * 2, r = 30 + 128 * some(i, 4) * (1 - (1 - t) ** 2); px = to.x + (Math.cos(a) * r + vx * 40 * t) * blow; py = heart + (Math.sin(a) * r * 0.75 + 100 * t * t - 44 * Math.sin(Math.PI * t)) * blow; }
    still(bit ? 'scale' : 'ember', 4, bit ? Math.floor(age / 3 + i) % 4 : Math.min(3, Math.floor(t * 4)), px, py, {layer: i % 3 ? 'top' : 'under', flip: s, scale: size * (bit ? 1.15 : 1.3), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...BALL_MOULD, draw: drawBallMould});
