// 霓虹裂光 of the neon raptor (AW12, move 343). A big dark sign drops behind the foe on two chains and swings; its glass tubes light
// up piece by piece, pink and cyan, to the head of a dragon like the caster's. It flickers twice, burns white, and all its light
// leaps on the foe at once and stands round it as jagged cracks of neon; the dead sign breaks to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The dragon looks the way the caster looks
// (pack `neon-sign`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const NEON_SIGN = Object.freeze({pack: 'neon-sign', strike: 86, lands: [85, 77, 0.33], latest: 112, ticks: 164, after: 62, leave: 132});

export function drawNeonSign(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = NEON_SIGN;
  if (!parts.ready(pack) || tick < 0 || since >= NEON_SIGN.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - NEON_SIGN.strike, -0.01), waits = since == null && tick >= NEON_SIGN.strike, big = size * clamp(Math.max(to.height / 100, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const hang = to.y - 146 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pool', 6, 1, to.x, to.y, {layer: 'under', flip: -flip, alpha}); still('sign', 16, blown < 0 ? 6 : 11, to.x, hang, {layer: 'under', flip: -flip, alpha}); if (blown >= 0) still('cracks', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // How bright it is: 0 dark, 1-5 piece by piece, 6-7 all, 8 half out, 9 too bright, 10 white, 11 dead, 12-15 to pieces.
  const full = 6 + Math.floor(tick / 4) % 2, flick = t => t % 5 < 2 ? 8 : full;
  const lit = tick < 30 ? 0 : tick < 60 ? 1 + Math.floor((tick - 30) / 6) : waits ? (tick % 13 < 3 ? 8 : 9) : blown < -21 ? full : blown < -17 ? 8 : blown < -14 ? full : blown < -11 ? 8 : blown < -3 ? 9 : blown < 3 ? 10 : blown < 13 ? (blown < 6 ? flick(tick) === 8 ? 8 : 11 : 11) : 12 + Math.floor((blown - 13) / 5);
  if (tick >= 28 && blown < 10) still('pool', 6, lit < 3 ? 0 : lit < 5 || lit === 8 ? 1 : blown < 3 ? 2 + Math.floor(tick / 5) % 2 : 4 + Math.floor((blown - 3) / 3.6), to.x, to.y + 3 * big, {layer: 'under', flip: -flip});
  if (tick >= 11 && blown < 32) {
    const age = tick - 11, fall = age < 8 ? -(1 - (age / 8) ** 2) * 230 : -15 * Math.abs(Math.sin((age - 8) / 7 * Math.PI)) * Math.exp(-(age - 8) / 7), swing = age < 8 ? 0 : 9 * Math.sin((age - 8) / 8) * Math.exp(-(age - 8) / 24);
    const hum = lit === 9 || lit === 10 ? (tick % 4 < 2 ? 1.4 : -1.4) : 0, drop = blown > 13 ? (blown - 13) ** 2 * 0.09 : 0;
    still('sign', 16, lit, to.x + (swing + hum) * big, hang + (fall + drop) * big, {layer: 'under', flip: -flip, scale: big * (lit === 10 ? 1.05 : 1), alpha: clamp((age + 1) / 4)});
  }
  if (blown >= -3 && blown < 5) still('jump', 3, clamp(Math.floor((blown + 3) / 2.7), 0, 2), to.x, heart - 22 * big, {layer: 'under', flip: tick % 4 < 2 ? 1 : -1, scale: big * 1.1});
  if (blown >= 0 && blown < 32) still('cracks', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.7), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip: blown > 6 && blown < 16 && tick % 5 === 0 ? -flip : flip, scale: big * 1.2});

  for (let i = 0; i < 42; i++) { // sparks from the chains and from each tube as it catches; then glass and light
    const kind = i < 6 ? 0 : i < 18 ? 1 : 2, age = kind === 0 ? tick - 19 - some(i, 1) * 3 : kind === 1 ? (tick - 30 - (i - 6) * 2.9) % (waits ? 26 : 1e9) : blown - (i % 3 ? 0 : 12) - some(i, 1) * 6, life = kind === 2 ? 26 + 22 * some(i, 2) : 16; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, own = kind === 2 && i % 3 === 0, clip = kind === 2 && i % 3 ? 'tube' : 'spark';
    const x = to.x + (kind === 0 ? side * (96 + 24 * t) : kind === 1 ? -flip * (((i - 6) / 12 - 0.5) * -200) + (some(i, 3) - 0.5) * 40 : side * (own ? 130 * some(i, 3) : 22 + 136 * some(i, 3) * (1 - (1 - t) ** 1.8))) * big;
    const y = kind === 0 ? hang + (-88 + 40 * t * t * side) * big : kind === 1 ? hang + ((some(i, 4) - 0.5) * 120 + 34 * t * t) * big : own ? hang + ((some(i, 4) - 0.5) * 120 + 130 * t * t) * big : to.y + ((some(i, 4) - 0.5) * 44 - (56 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t))) * big;
    still(clip, 4, clip === 'tube' ? Math.floor(age / 4 + i) % 4 : (t < 0.6 ? i % 2 : 2 + i % 2), x, y, {layer: kind === 2 && i % 4 ? 'top' : 'under', flip: side, scale: big * (clip === 'tube' ? 1.1 : 1.3 - 0.4 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...NEON_SIGN, draw: drawNeonSign});
