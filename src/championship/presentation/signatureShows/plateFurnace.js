// 烈鎧焰砲 of the armoured flame lizard (GR01, move 61). The fire of its tail runs along the ground like a fuse to a furnace
// that is built of its own dark back plates and stands on claws. The plates before its mouth unfold one after the other, it
// glows up to white, and spits a red-hot plate at the foe, which bursts into four.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The furnace turns to the foe (pack
// `plate-furnace`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const PLATE_FURNACE = Object.freeze({pack: 'plate-furnace', strike: 86, lands: [86, 83, 0.1], latest: 112, ticks: 170, after: 68, leave: 132});

const FLIGHT = 8, MOUTH = {UR: [30, -47], R: [38, 7], DR: [25, 24], D: [0, 34]}; // ticks from its mouth to the foe; where that is

export function drawPlateFurnace(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = PLATE_FURNACE;
  if (!parts.ready(pack) || tick < 0 || since >= PLATE_FURNACE.after) return false;
  const {size, heart, flip, ux} = layout(show), blown = since ?? Math.min(tick - PLATE_FURNACE.strike, -0.01), shot = blown + FLIGHT, big = size, blow = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // It stands behind him; where the foe is straight away from the viewer, beside him.
  const up = to.y < from.y - Math.abs(to.x - from.x) * 0.8, x = from.x - flip * (up ? 112 : 62 * Math.abs(ux)) * size, y = from.y - (up ? -8 : 82 - 30 * Math.abs(ux)) * size, body = y - 74 * big;
  const slope = Math.atan2((to.y - y) / 0.6, Math.abs(to.x - x)) * 180 / Math.PI, way = slope < -14 ? 'UR' : slope < 32 ? 'R' : slope < 74 ? 'DR' : 'D';
  const mouth = {x: x + flip * MOUTH[way][0] * big, y: body + MOUTH[way][1] * big}, turn = to.x < x ? -1 : 1;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(`furnace-${way}`, 12, blown < 0 ? 5 : 8, x, body, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: blow, alpha});
    return true;
  }

  // The fuse: from its tail round to the furnace, and it burns on behind the spark.
  const tail = {x: from.x - flip * from.width * 0.42, y: from.y + 6 * size}, goal = {x: x + flip * 6 * big, y: y + 10 * size};
  const fuse = k => ({x: mix(tail.x, goal.x, k) - flip * 74 * size * Math.sin(Math.PI * k), y: mix(tail.y, goal.y, k) + 26 * size * Math.sin(Math.PI * k)});
  for (let i = 0; i < 11; i++) {
    const age = tick - 13 - i * 2.4; if (age < 0 || age >= 24) continue;
    const spot = fuse(i / 10), head = age < 2.4; still('flame', 5, head ? 2 : Math.min(4, 1 + Math.floor(age / 6)), spot.x, spot.y, {layer: 'top', flip: i % 2 ? 1 : -1, scale: size * (head ? 1.35 : 0.8)});
  }
  // 0-1 comes up, 2-4 unfolds, 5-6 glows, 7 white, 8 has shot, 9-11 to pieces.
  if (tick >= 18 && blown < 32) {
    const i = tick < 26 ? 0 : tick < 41 ? 1 : tick < 56 ? 2 + Math.floor((tick - 41) / 5) : shot < -5 ? 5 + Math.floor(tick / 5) % 2 : shot < 0 ? 7 : blown < 14 ? 8 : 9 + Math.floor((blown - 14) / 6);
    const kick = shot < 0 ? -6 * smooth((shot + 12) / 10) * (shot > -12 ? 1 : 0) : -16 * Math.exp(-shot / 6), shake = tick < 26 || tick > 60 && shot < 0 ? (tick % 4 < 2 ? 1.5 : -1.5) * big : 0;
    still(`furnace-${way}`, 12, i, x + (turn * kick * Math.abs(ux)) * big + shake, body + (tick < 26 ? 10 * (1 - (tick - 18) / 8) : 0) * big, {layer: 'under', flip});
  }
  if (shot >= 0 && shot < 9) still('burst', 7, 2 + Math.floor(shot / 2), mouth.x, mouth.y, {layer: 'under', scale: big * 0.5});
  if (shot >= 0 && blown < 0) { // the shell, with fire behind it
    const t = shot / FLIGHT, at = k => ({x: mix(mouth.x, to.x, k), y: mix(mouth.y, heart, k) - 20 * size * Math.sin(Math.PI * k)});
    for (let i = 5; i > 0; i--) { const k = t - i * 0.11; if (k > 0) still('ember', 4, Math.min(3, i >> 1), at(k).x, at(k).y, {layer: since == null && tick >= PLATE_FURNACE.strike ? 'under' : 'top', scale: size * (4.4 - i * 0.6)}); }
    still('shell', 4, Math.floor(tick / 2) % 4, at(t).x, at(t).y, {layer: since == null && tick >= PLATE_FURNACE.strike ? 'under' : 'top', flip, scale: size});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * 1.06});
  for (let i = 0; i < 4; i++) { // the four hot plates
    const age = blown - 2; if (age < 0 || age >= 34) continue;
    const t = age / 34, out = 1 - (1 - t) ** 2.2, side = i % 2 ? 1 : -1, high = i < 2;
    still('shard', 6, t < 0.45 ? Math.floor(age / 3 + i) % 3 : t < 0.75 ? 3 + Math.floor(age / 4 + i) % 2 : 5, to.x + side * (42 + 92 * out) * blow, heart + (high ? -(34 + 70 * out) + 96 * t * t : 26 + 40 * out) * blow, {layer: high ? 'under' : 'top', flip: side, scale: blow * 1.25, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }

  for (let i = 0; i < 38; i++) { // sparks drawn into the mouth, then all of it as sparks
    const early = i < 12, own = !early && i > 28, age = early ? tick - 54 - i * 2 : blown - (own ? 13 : 0) - some(i, 1) * 8, life = early ? 14 : 26 + 18 * some(i, 2); if (age < 0 || age >= life || early && shot > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, r = 96 * (1 - t) * big, fire = !early && i % 3 === 0, count = fire ? 5 : 4;
    const px = early ? mouth.x + Math.cos(a) * r : (own ? x : to.x) + side * (12 + 128 * some(i, 3) * (1 - (1 - t) ** 1.7)) * blow, py = early ? mouth.y + Math.sin(a) * r * 0.8 : (own ? y : to.y) + ((some(i, 4) - 0.5) * 36 - (46 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t))) * blow;
    still(fire ? 'flame' : 'ember', count, Math.min(count - 1, Math.floor(t * count)), px, py, {layer: i % 3 ? 'top' : 'under', flip: side, scale: size * (early ? 1.3 : 1)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...PLATE_FURNACE, draw: drawPlateFurnace});
