// 曜翼露珠 of the light-wing dumpling (GR27, move 110). Rings of light run over the floor, and out of them behind the foe a
// lotus leaf grows up and unrolls high over it. Drops of light run together on the leaf into a bigger and bigger pearl of
// dew; the leaf bends under it, the pearl rolls over the edge, falls on the foe and splashes up round it into a crown.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `lotus-dew`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const LOTUS_DEW = Object.freeze({pack: 'lotus-dew', strike: 86, lands: [87, 78, 0.34], latest: 112, ticks: 170, after: 66, leave: 132});

const FALL = 7, BITS = [['drop', 4], ['glint', 4], ['drop', 4], ['petal', 4]]; // ticks from the edge of the leaf to the foe

export function drawLotusDew(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = LOTUS_DEW;
  if (!parts.ready(pack) || tick < 0 || since >= LOTUS_DEW.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - LOTUS_DEW.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.35);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 108 * big, crown = to.y - to.height * 0.86; // the pivot of the leaf; the top of the foe's head

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('leaf', 14, blown < 0 ? 6 : 4, to.x, mid, {layer: 'under', flip, alpha});
    if (blown < 0) still('pearl', 9, 4, to.x, mid - 98 * big, {layer: 'under', alpha}); else { still('back', 7, 2, to.x, to.y, {layer: 'under', alpha}); still('front', 7, 2, to.x, to.y, {layer: 'top', alpha}); }
    return true;
  }

  for (let i = 0; i < 4; i++) { // rings on the floor: two at the beginning, two under the splash
    const age = i < 2 ? tick - 9 - i * 9 : blown - 3 - (i - 2) * 9; if (age >= 0 && age < 20) still('ripple', 5, Math.floor(age / 4), to.x, to.y, {layer: 'under', scale: big * (i < 2 ? 0.9 : 1.35)});
  }
  // The leaf: 0-3 grows and unrolls, 4-5 open, 6-7 heavy, 8-9 bends, 10 springs back, 11-13 to pieces.
  const bends = blown + FALL + 6;
  if (tick >= 17 && blown < 40) {
    const i = tick < 33 ? Math.floor((tick - 17) / 4) : bends < 0 ? (tick < 60 ? 4 : 6) + Math.floor(tick / 7) % 2 : bends < 3 ? 8 : blown < 1 ? 9 : blown < 4 ? 8 : blown < 11 ? 10 : blown < 17 ? 4 : blown < 26 ? 5 : 11 + Math.floor((blown - 26) / 4.7);
    const grow = tick < 33 && (tick - 17) % 4 < 2 ? 0.97 : 1, shake = bends < 0 && tick > 66 && tick % 4 < 2 ? 1.2 * big : 0;
    still('leaf', 14, i, to.x + shake, mid + (1 - grow) * 100 * big, {layer: 'under', flip, scale: big * grow});
  }
  // The pearl: 0-4 grows, 5 full and trembling, 6 rolls to the edge, 7-8 falls.
  if (tick >= 40 && blown < 0) {
    const steps = [40, 46, 52, 58, 64, 69], n = steps.filter(at => tick >= at).length - 1, r = [9, 15, 22, 29, 35, 37][n], fall = blown + FALL;
    const sits = mid + (tick < 60 ? -84 : -75) * big, edge = mid + 22 * big;
    if (bends < 0) still('pearl', 9, n === 5 && tick % 8 < 4 ? 4 : n, to.x, sits - r * 0.62 * big, {layer: 'under', flip: 1, scale: big * (1 + 0.1 * clamp(1 - (tick - steps[n]) / 3))});
    else if (fall < 0) still('pearl', 9, 6, to.x, mix(sits - 23 * big, edge, clamp(bends / 6) ** 2), {layer: 'under', scale: big * 1.04});
    else if (tick < LOTUS_DEW.strike) still('pearl', 9, fall < 3 ? 7 : 8, to.x, mix(edge, crown - 14 * big, (fall / FALL) ** 1.6) - (crown > edge ? 0 : 26 * Math.sin(Math.PI * fall / FALL)) * big, {layer: 'top', scale: big * 1.04});
    else still('pearl', 9, 5 + Math.floor(tick / 4) % 2, to.x, crown - 30 * big, {layer: 'top', scale: big * 1.04}); // the blow is late: it rests on its head
  }
  if (blown >= 0 && blown < 28) still('splash', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, blown < 4 ? mix(crown, heart, 0.5) : heart, {layer: 'under', scale: big * (blown < 4 ? 1.4 : 1.3)});
  if (blown >= 1 && blown < 38) {
    const age = blown - 1, i = age < 3 ? 0 : age < 6 ? 1 : age < 15 ? 2 : 3 + Math.floor((age - 15) / 5.6);
    for (const half of ['back', 'front']) still(half, 7, Math.min(6, i), to.x, to.y + 2 * big, {layer: half === 'back' ? 'under' : 'top', scale: big * (1.12 + (age >= 6 && age < 10 ? 0.04 : 0))});
  }

  for (let i = 0; i < 24; i++) { // drops of light that fall on the leaf and run to its middle
    const age = tick - 34 - i * 1.35, life = 14; if (age < 0 || age >= life || bends > 0) continue;
    const t = age / life, a = i * 2.39996, sits = mid - 82 * big, r = (0.86 - 0.62 * clamp((t - 0.45) / 0.55) ** 1.4), land = {x: to.x + Math.cos(a) * 118 * r * big, y: sits + Math.sin(a) * 38 * r * big}, high = t < 0.45 ? 70 * (1 - t / 0.45) ** 1.3 : 0;
    still(i % 5 ? 'drop' : 'glint', 4, t < 0.45 ? 0 : 1, land.x, land.y - high * big, {layer: 'under', flip: i % 2 ? 1 : -1, scale: big * 1.1});
  }
  for (let i = 0; i < 30; i++) { // dew, stars and petals out of the splash
    const age = blown - 3 - some(i, 1) * 9, life = 30 + 22 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, u = (i * 0.618034 % 1) * 2 - 1, side = u < 0 ? -1 : 1, [clip, count] = BITS[i % 4], soft = clip === 'petal' ? 0.6 : 1;
    const x = to.x + side * (48 + 112 * Math.abs(u) * (1 - (1 - t) ** 1.8)) * big, y = mix(heart, to.y + (some(i, 4) - 0.4) * 44 * big, t * t * soft) - (50 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t * soft)) * big;
    still(clip, count, clip === 'petal' ? Math.floor(age / 5 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * 1.2, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...LOTUS_DEW, draw: drawLotusDew});
