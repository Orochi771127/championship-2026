// 狐焰吐息 of the scarlet-tail fox (MA59, move 268). Small fox fires rise round it in a spiral, and over its head they come
// together as a giant painted mask with black ears, red cords and golden bells. Its eyes light up, its mouth opens, and it
// breathes a stream of fire at the foe; behind the foe nine tails of flame stand up like its own.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The mask turns to the foe (pack `fox-mask`,
// scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const FOX_MASK = Object.freeze({pack: 'fox-mask', strike: 86, lands: [85, 73, 0.34], latest: 112, ticks: 168, after: 66, leave: 132});

const FLIGHT = 15, MOUTH = {R: [94, 44], DR: [62, 56], D: [0, 62], UR: [88, 14], U: [22, 0]}; // ticks from its mouth to the foe; where that is

export function drawFoxMask(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FOX_MASK;
  if (!parts.ready(pack) || tick < 0 || since >= FOX_MASK.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - FOX_MASK.strike, -0.01), waits = since == null && tick >= FOX_MASK.strike, shot = blown + FLIGHT, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // It floats over the head of its master; where the foe is straight away from the viewer, beside it.
  const up = to.y < from.y - Math.abs(to.x - from.x) * 0.8, x = from.x - flip * (up ? 118 : 26) * size, y = from.y - from.height - (up ? -24 : 74) * size;
  const slope = Math.atan2((heart - y) / 0.8, Math.abs(to.x - x)) * 180 / Math.PI, way = slope < -62 ? 'U' : slope < -8 ? 'UR' : slope < 44 ? 'R' : slope < 74 ? 'DR' : 'D', turn = to.x < x ? -1 : 1;
  const mouth = {x: x + turn * MOUTH[way][0] * size, y: y + MOUTH[way][1] * size};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown >= 0) { still('tails', 8, 3, to.x, to.y - 66 * big, {layer: 'under', scale: big, alpha}); still('burst', 6, 3, to.x, heart, {layer: 'top', scale: big, alpha}); }
    still(`mask-${way}`, 9, blown < 0 ? 4 : 5, x, y, {layer: 'under', flip: turn, alpha});
    return true;
  }

  // Behind the foe: 0-2 the tails stand up, 3-4 wave, 5-7 go out.
  if (blown >= 0 && blown < 46) still('tails', 8, blown < 8 ? Math.floor(blown / 2.7) : blown < 28 ? 3 + Math.floor(tick / 6) % 2 : 5 + Math.min(2, Math.floor((blown - 28) / 6)), to.x, to.y - 66 * big, {layer: 'under', flip: turn, scale: big * 1.08});

  // The mask: 0-1 comes together, 2 shut, 3 opens, 4 glows, 5-6 breathes, 7-8 to pieces.
  if (tick >= 30 && blown < 30) {
    const i = tick < 40 ? Math.floor((tick - 30) / 5) : tick < 52 ? 2 : tick < 57 ? 3 : shot < 0 ? 4 : blown < 18 ? 5 + Math.floor(tick / 3) % 2 : 7 + Math.min(1, Math.floor((blown - 18) / 6));
    const draws = shot < 0 && tick > 57 ? smooth((shot + 12) / 10) : 0, kick = shot >= 0 && blown < 18 ? 7 * Math.exp(-shot / 9) + (tick % 4 < 2 ? 1.4 : 0) : -8 * draws, d = Math.hypot(to.x - x, heart - y) || 1;
    still(`mask-${way}`, 9, i, x - (to.x - x) / d * kick * size, y - (heart - y) / d * kick * size + 4 * Math.sin(tick / 9) * size, {layer: 'under', flip: turn, scale: size * (tick >= 40 && tick < 43 ? 1.06 : 1)});
  }

  // The stream of fire: small and white at the mouth, broad and red at the foe, always behind its face.
  for (let i = 25; i >= 0; i--) {
    const age = shot - i * 1.1, k = age / FLIGHT; if (age < 0 || k >= 1 || waits && i > 14) continue;
    const wave = Math.sin(i * 1.9 + tick / 4) * 15 * k * size, dx = to.x - mouth.x, dy = heart - mouth.y, d = Math.hypot(dx, dy) || 1;
    const px = mix(mouth.x, to.x, k) - dy / d * wave, py = mix(mouth.y, heart, k) + dx / d * wave;
    still('fire', 6, Math.min(4, Math.floor(k * 3.4 + (Math.floor(tick / 2) + i) % 2)), px, py, {layer: k > 0.45 || up || Math.hypot(px - to.x, py - heart) < 84 * big ? 'under' : 'top', flip: i % 2 ? 1 : -1, scale: size * mix(0.62, 1.7, k)});
  }
  if (blown >= 0 && blown < 28) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 6.1), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip: turn, scale: big * (blown < 4 ? 1.35 : 1.04)});

  for (let i = 0; i < 9; i++) { // the fox fires that rise in a spiral and become the mask
    const age = tick - 9 - i * 1.6, life = 27; if (age < 0 || age >= life || blown > 0) continue;
    const t = age / life, a = i / 9 * Math.PI * 4 + t * 7, r = (78 - 26 * t) * size, px = mix(from.x, x, smooth(t)) + Math.cos(a) * r, py = mix(from.y, y, smooth(t)) + Math.sin(a) * r * 0.36;
    still('fire', 6, Math.floor(tick / 3 + i) % 3, px, py, {layer: Math.sin(a) < 0 ? 'under' : 'top', flip: i % 2 ? 1 : -1, scale: size * (0.5 + 0.35 * t)});
  }
  for (let i = 0; i < 42; i++) { // sparks drawn into the mouth; then sparks and small fires from the blow and from the mask
    const early = i < 12, own = !early && i > 33, age = early ? tick - 54 - i * 1.4 : blown - (own ? 16 : 0) - some(i, 1) * 10, life = early ? 13 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || early && shot > 2) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, fire = !early && i % 3 === 0, r = 104 * (1 - t) * size, out = 1 - (1 - t) ** 1.8;
    const px = early ? mouth.x + Math.cos(a) * r : own ? x + side * (20 + 80 * some(i, 4) * out) * size : to.x + side * (44 + 116 * some(i, 4) * out) * big;
    const py = early ? mouth.y + Math.sin(a) * r * 0.8 : own ? y + (some(i, 5) * 90 - 50 + 50 * t * t) * size : heart + ((some(i, 5) - 0.4) * 60 - (60 + 80 * some(i, 6)) * t) * big;
    still(fire ? 'fire' : 'ember', fire ? 6 : 4, fire ? 2 + Math.min(3, Math.floor(t * 4)) : Math.min(3, Math.floor(t * 4)), px, py, {layer: i % 3 && !own ? 'top' : 'under', flip: side, scale: fire ? big * 0.6 : size * 1.3, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FOX_MASK, draw: drawFoxMask});
