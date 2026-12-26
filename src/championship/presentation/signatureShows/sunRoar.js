// 日焰烈吼 of the sun-flame lion (MA62). Its mane lights up behind it as a sun as big as a house, with a golden lion's mask in
// it. The mask roars three times, and each roar is a ring of sun fire with locks like a mane, that flies to the foe and stands
// round it, one in another. The three draw together and burst outwards.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The rings are drawn for each 15 degrees
// (pack `sun-roar`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SUN_ROAR = Object.freeze({pack: 'sun-roar', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const LEAVE = [-39, -29, -19], FLIGHT = 11, WIDE = [1.26, 1, 0.76]; // when each ring leaves, how long it flies, how wide it stands

export function drawSunRoar(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SUN_ROAR;
  if (!parts.ready(pack) || tick < 0 || since >= SUN_ROAR.after) return false;
  const {size, heart, flip, ux} = layout(show), blown = since ?? Math.min(tick - SUN_ROAR.strike, -0.01), waits = since == null && tick >= SUN_ROAR.strike, blow = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The sun stands over its back; where the foe is straight away from the viewer, beside it.
  const aside = to.y < from.y ? 1 - Math.abs(ux) : 0, sun = {x: from.x - flip * (36 + 84 * aside) * size, y: from.y - (166 - 44 * aside) * size}, mouth = {x: sun.x, y: sun.y + 46 * size};
  const angle = clamp(Math.round(Math.atan2(heart - mouth.y, Math.abs(to.x - mouth.x)) * 12 / Math.PI), -6, 6) * 15, way = to.x < mouth.x ? -1 : 1;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('sun', 13, 6, sun.x, sun.y, {layer: 'under', alpha}); for (let n = 2; n >= 0; n--) still('crown', 6, 0, to.x, heart, {layer: 'under', flip: n % 2 ? -1 : 1, scale: blow * WIDE[n], alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: blow, alpha});
    return true;
  }

  // 0-2 lights up, 3-5 burns, 6-7 roars, 8-12 blown away.
  if (tick >= 12 && blown < 34) {
    const roar = LEAVE.some(at => blown >= at - 3 && blown < at + 5) && !waits, near = LEAVE.reduce((a, at) => blown >= at ? at : a, -99);
    const i = tick < 27 ? Math.floor((tick - 12) / 5) : blown >= 11 ? 8 + Math.floor((blown - 11) / 4.7) : roar ? (blown < near + 5 && blown >= near ? 7 : 6) : 3 + Math.floor(tick / 5) % 3;
    const kick = roar && blown >= near && blown < near + 5 ? 1.07 - 0.014 * (blown - near) : 1;
    still('sun', 13, i, sun.x + (roar ? (tick % 4 < 2 ? 1.6 : -1.6) * size : 0), sun.y, {layer: 'under', flip, scale: size * kick * (tick < 27 ? 0.96 : 1)});
  }
  // The rings: out of its mouth, wider and wider, and then round the foe, by turns to the right and to the left.
  const tight = waits ? 1 + 0.03 * Math.sin(tick / 3) : 1 + 0.05 * Math.sin(Math.PI * clamp((blown + 12) / 6)) - 0.17 * clamp((blown + 6) / 6) ** 2;
  for (let n = 2; n >= 0; n--) { // the wide ones over the narrow ones: so the band of each is seen
    const age = blown - LEAVE[n]; if (age < 0 || blown >= 15) continue;
    if (age < FLIGHT) {
      const t = age / FLIGHT, k = t * (0.5 + 0.5 * t);
      still(`ring-${angle}`, 2, Math.floor(tick / 3) % 2, mix(mouth.x, to.x, k), mix(mouth.y, heart, k), {layer: 'top', flip: way, scale: mix(size * 0.5, blow * WIDE[n], smooth(t * 1.1))});
    } else still('crown', 6, blown < 0 ? Math.floor(tick / 3) % 3 : 3 + Math.floor(blown / 5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip: n % 2 ? -1 : 1, scale: blow * WIDE[n] * (blown < 0 ? tight * (age < FLIGHT + 4 ? 1.12 - 0.03 * (age - FLIGHT) : 1) : 0.92 + 0.014 * blown)});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: blow * (blown < 4 ? 1.62 : 1.3)});

  for (let i = 0; i < 48; i++) { // flames drawn into the sun; flames off the rings; then all of it falls as fire
    const kind = i < 10 ? 0 : i < 22 ? 1 : i < 40 ? 2 : 3, ring = i % 3, age = [tick - 8 - i * 2, blown - LEAVE[ring] - 2 - (i % 4) * 2.4, blown - some(i, 1) * 6, blown - 13 - some(i, 1) * 8][kind], life = [18, 15, 26 + 26 * some(i, 2), 28][kind]; if (age < 0 || age >= life || kind === 1 && waits) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, hop = Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t)), out = 1 - (1 - t) ** 1.8, bright = i % 3 === 0;
    const k = (2 + (i % 4) * 2.4) / FLIGHT, x = kind === 0 ? sun.x + Math.cos(a) * 150 * (1 - t) * size : kind === 1 ? mix(mouth.x, to.x, k) + side * (20 + 40 * t) * size : kind === 2 ? to.x + side * (30 + 130 * some(i, 4) * out) * blow : sun.x + side * (30 + 100 * some(i, 4) * out) * size;
    const y = kind === 0 ? sun.y + Math.sin(a) * 130 * (1 - t) * size : kind === 1 ? mix(mouth.y, heart, k) + ((some(i, 5) - 0.5) * 100 - 34 * t) * size : kind === 2 ? to.y + ((some(i, 6) - 0.6) * 46 - (60 + 110 * some(i, 5)) * hop) * blow : sun.y + ((some(i, 5) - 0.5) * 90 + 110 * t * t - 40 * hop) * size;
    still(bright ? 'ember' : 'lock', bright ? 4 : 5, Math.min(bright ? 3 : 4, Math.floor(t * (bright ? 4 : 5))), x, y, {layer: kind === 0 || i % 4 === 0 ? 'under' : 'top', flip: side, scale: size * (kind === 0 ? 1.1 - 0.4 * t : 1.15 - 0.3 * t), alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SUN_ROAR, draw: drawSunRoar});
