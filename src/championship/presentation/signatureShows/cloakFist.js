// 焰番一閃 of the fire boxer (UL20). A red cloth flies round the foe and wraps it up; the cloth catches fire and turns into a
// pillar; out of the fire comes one fist, as big as the foe, and one clean cut of light through everything.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `cloak-fist`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CLOAK_FIST = Object.freeze({pack: 'cloak-fist', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawCloakFist(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CLOAK_FIST;
  if (!parts.ready(pack) || tick < 0 || since >= CLOAK_FIST.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - CLOAK_FIST.strike, -0.01), big = size * clamp(Math.max(to.height / 118, to.width / 104) / size, 0.8, 1.35);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const near = to.x - flip * to.width * 0.36; // the side the fist comes from

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) { still('back', 15, 3, to.x, to.y, {layer: 'under', alpha}); still('front', 15, 3, to.x, to.y, {layer: 'top', alpha}); } else { still('fist', 8, 2, near, heart, {layer: 'top', flip, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'under', alpha}); }
    return true;
  }

  // 0-3 cloth, 4-6 catches fire, 7-10 the pillar, 11-14 blown apart.
  const turn = tick < 40 ? Math.floor((tick - 14) / 6.5) : tick < 46 ? 3 : tick < 58 ? 4 + Math.floor((tick - 46) / 4) : blown < 3 ? 7 + Math.floor(tick / 3) % 4 : 11 + Math.floor((blown - 3) / 4);
  if (tick >= 14 && turn < 15) {
    still('back', 15, turn, to.x, to.y, {layer: 'under', flip});
    if (blown < -3 || turn > 10) still('front', 15, turn, to.x, to.y, {layer: 'top', flip}); // it opens for the fist
  }
  // 0-1 comes, 2-3 whole, 4-7 to pieces.
  if (tick >= 70 && blown < 22) {
    const go = blown < -5 ? 0 : clamp((blown + 5) / 5) ** 2, back = 20 * smooth((tick - 74) / 7), i = tick < 76 ? Math.floor((tick - 70) / 3) : blown < 8 ? 2 + Math.floor(tick / 3) % 2 : 4 + Math.floor((blown - 8) / 3.5);
    still('fist', 8, i, mix(near - flip * (78 + back) * big, near, go), heart, {layer: 'top', flip});
  }
  if (blown >= -1 && blown < 24) still('flash', 6, Math.floor((blown + 1) / 4.2), to.x, heart, {layer: blown < 5 ? 'under' : 'top', flip, scale: big * 1.1});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.04});

  for (let i = 0; i < 38; i++) { // sparks off the pillar; fire and rags after the blow
    const early = i < 14, age = early ? tick - 48 - i * 2.4 : blown - some(i, 1) * 7, life = early ? 22 : 26 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, rag = !early && i % 3 === 0;
    const x = to.x + side * (early ? 66 + 30 * some(i, 3) - 20 * t : 16 + 138 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big + (early ? 0 : flip * 26 * t * big);
    const y = to.y - (early ? 20 + 130 * t : rag ? 120 * some(i, 5) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.82 * t)) - 10 : 16 + 110 * some(i, 5) * t) * big + (some(i, 4) - 0.4) * 40 * big;
    still(rag ? 'rag' : 'flame', rag ? 4 : 6, rag ? Math.floor(age / 4 + i) % 4 : Math.min(5, Math.floor(t * 6)), x, y, {layer: i % 3 === 1 ? 'under' : 'top', scale: big * (early ? 0.6 : 1), flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the punch: nothing moves its body. */
export const show = Object.freeze({...CLOAK_FIST, draw: drawCloakFist});
