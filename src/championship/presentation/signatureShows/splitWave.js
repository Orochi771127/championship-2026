// 裂潮斬浪 of the sea shrimp (AW02). A wall of water rises behind the foe; a pincer as high as the wave comes up out of the
// floor and snaps it in two; the halves lean away, and then both come back and fall together on the one between them.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `split-wave`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const SPLIT_WAVE = Object.freeze({pack: 'split-wave', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawSplitWave(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SPLIT_WAVE;
  if (!parts.ready(pack) || tick < 0 || since >= SPLIT_WAVE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SPLIT_WAVE.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y - 8 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('wave', 9, 4, to.x, foot, {layer: 'under', alpha}); else { for (const s of [-1, 1]) still('half', 8, 0, to.x + s * 20 * big, foot, {layer: 'under', flip: s, alpha}); still('cut', 5, 2, to.x, heart, {layer: 'under', alpha}); }
    return true;
  }

  // 0-3 rises, 4-6 stands and runs, 7-8 the cut; then its halves: 0-1 away, 2-3 back, 4-7 foam.
  if (tick >= 14 && tick < 64) still('wave', 9, tick < 34 ? Math.floor((tick - 14) / 5) : tick < 58 ? 4 + Math.floor(tick / 6) % 3 : 7 + Math.floor((tick - 58) / 3), to.x, foot, {layer: 'under'});
  else if (tick >= 64 && blown < 26) {
    const away = smooth((tick - 64) / 9) * (1 - clamp((blown + 9) / 9) ** 2), i = blown < -8 ? (tick < 70 ? 0 : 1) : blown < -3 ? 2 : blown < 3 ? 3 : 4 + Math.floor((blown - 3) / 6);
    for (const s of [-1, 1]) still('half', 8, Math.min(i, 7), to.x + s * (4 + 58 * away) * big, foot, {layer: 'under', flip: s});
  }
  // The pincer: 0 open, 1 closing, 2-3 shut, 4-7 to drops.
  if (tick >= 38 && tick < 86) {
    const up = smooth((tick - 38) / 14), i = tick < 55 ? 0 : tick < 58 ? 1 : tick < 74 ? 2 + (tick > 62 ? 1 : 0) : 4 + Math.floor((tick - 74) / 3);
    if (up > 0.02 && i < 8) still('claw', 8, i, to.x, foot + 4 * big, {layer: 'under', scale: big * (0.3 + 0.72 * up), alpha: clamp((tick - 38) / 4)});
  }
  if (tick >= 58 && tick < 74) still('cut', 5, Math.floor((tick - 58) / 3.2), to.x, foot - 112 * big, {layer: 'under', scale: big * 0.9});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.06});

  for (let i = 0; i < 40; i++) { // spray off the crest and off the cut; drops and foam after the fall
    const early = i < 14, age = early ? tick - 22 - i * 3 - (i > 7 ? 14 : 0) : blown - some(i, 1) * 7, life = early ? 22 : 26 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, white = !early && i % 4 === 0;
    const x = to.x + side * (early ? (i > 7 ? 6 + 70 * t : 24 + 80 * some(i, 3) + 14 * t) : 14 + 146 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big;
    const y = early ? foot - (i > 7 ? 110 : 158) * big - (26 * Math.sin(Math.PI * t) - 40 * t * t) * big : to.y + (some(i, 4) - 0.4) * 44 * big - (white ? 6 + 10 * t : (60 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.18 + 0.84 * t))) * big;
    still(white ? 'foam' : 'drop', white ? 5 : 4, white ? Math.min(4, Math.floor(t * 5)) : Math.min(3, Math.floor(t * 4)), x, y, {layer: early || i % 3 === 1 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the snap: nothing moves its body. */
export const show = Object.freeze({...SPLIT_WAVE, draw: drawSplitWave});
