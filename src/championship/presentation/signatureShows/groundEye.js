// 邪眼暗霧 of the thorn-fang lizard (GR07, move 74). Violet mist spreads over the floor; in it an acid-green eye as big as a
// house opens behind the foe, thorns for lashes. It stares, its slit draws narrow, and the two lids snap shut on the foe like
// a trap, the lashes crossing before it. Then all of it goes to pieces and mist.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `ground-eye`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const GROUND_EYE = Object.freeze({pack: 'ground-eye', strike: 86, lands: [90, 72, 0.42], latest: 112, ticks: 166, after: 64, leave: 132});

export function drawGroundEye(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = GROUND_EYE;
  if (!parts.ready(pack) || tick < 0 || since >= GROUND_EYE.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - GROUND_EYE.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 90 * big; // the eye's pivot is 90 above the floor

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('mist', 11, 4, to.x, to.y, {layer: 'under', alpha}); still('eye', 15, blown < 0 ? 4 : 11, to.x, mid, {layer: 'under', alpha});
    for (const lid of ['upper', 'lower']) still(lid, 13, blown < 0 ? 4 : 7, to.x, mid, {layer: blown < 0 ? 'under' : 'top', alpha});
    return true;
  }

  // The mist: 0-3 spreads, 4-6 drifts, 7-10 thins out.
  const fog = tick < 28 ? Math.floor((tick - 10) / 4.5) : blown < 14 ? 4 + Math.floor(tick / 8) % 3 : 7 + Math.floor((blown - 14) / 6);
  if (tick >= 10 && fog < 11) still('mist', 11, fog, to.x, to.y + 2 * big, {layer: 'under'});
  // 0-3 opens, 4-6 stares, 7-8 narrows, 9-10 the lids fall, 11 shut, 12-14 to pieces; the rims go with it.
  if (tick >= 28 && blown < 25) {
    const stage = tick < 44 ? Math.floor((tick - 28) / 4) : blown < -18 ? 4 : blown < -13 ? 5 : blown < -5 ? 6 : blown < -2 ? 7 : blown < 0 ? 8 : blown < 7 ? 9 : 10 + Math.floor((blown - 7) / 4.5);
    const eye = stage < 4 ? stage : stage === 4 ? 4 + Math.floor(tick / 6) % 3 : Math.min(14, stage + 2), rim = stage < 4 ? stage : stage < 7 ? 4 : stage < 9 ? stage - 2 : stage === 9 ? (blown < 4 ? 8 : 7) : Math.min(12, stage - 1);
    const snap = blown >= -2 && blown < 8 ? (tick % 4 < 2 ? 2 : -2) * big : stage === 6 ? (tick % 4 < 2 ? 0.8 : -0.8) * big : 0, bang = blown >= 0 && blown < 5 ? 1.05 : 1;
    if (stage < 13) still('eye', 15, eye, to.x + snap, mid, {layer: 'under', scale: big * bang});
    for (const lid of ['upper', 'lower']) still(lid, 13, rim, to.x + snap, mid, {layer: stage < 7 || lid === 'upper' ? 'under' : 'top', scale: big * bang});
  }
  if (blown >= 0 && blown < 30) still('bite', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 6 ? 'under' : 'top', scale: big * 1.1});

  for (let i = 0; i < 40; i++) { // shreds of mist that crawl before and behind it; then thorns and mist thrown out
    const early = i < 16, age = early ? tick - 14 - i * 4.2 : blown - 1 - some(i, 1) * 9, life = early ? 34 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early || i % 2 ? 'wisp' : 'thorn', count = clip === 'wisp' ? 5 : 4, turn = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 1.9;
    const x = to.x + (early ? side * (150 - 70 * t) * (0.6 + 0.5 * some(i, 4)) : Math.cos(turn) * (44 + (50 + 90 * some(i, 4)) * out)) * big;
    const y = early ? to.y + ((some(i, 5) - 0.35) * 46 - 16 * t) * big : heart + (Math.sin(turn) * (40 + 80 * out) + (clip === 'thorn' ? 96 * t * t - 20 * Math.sin(Math.PI * t) : -24 * t)) * big;
    still(clip, count, clip === 'wisp' ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 3 + i) % 4, x, y, {layer: i % 3 && (early || Math.hypot(x - to.x, y - heart) > 64 * big) ? 'top' : 'under', flip: early ? -side : side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...GROUND_EYE, draw: drawGroundEye});
