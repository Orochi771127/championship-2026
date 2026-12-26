// 流星角衝 of the merry dragon (GR32, move 151). A star lights up in the sky; three little shooting stars come down round the foe,
// and a golden star opens on the floor under it. Then the biggest one: a giant golden horn with the dragon's own mane, a tail
// of blue and golden fire behind it, dives on the foe, stands in the floor, and leaves a pit in the shape of a star.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `horn-meteor`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const HORN_METEOR = Object.freeze({pack: 'horn-meteor', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const SLOPE = [0.47, 0.883], TIP = [78, 146]; // the way down, and where the horn's point is from its pivot
const STARS = [[-118, 14, 36], [112, -26, 47], [-30, 46, 58]]; // where the small ones strike (from the foe's floor) and when

export function drawHornMeteor(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = HORN_METEOR;
  if (!parts.ready(pack) || tick < 0 || since >= HORN_METEOR.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - HORN_METEOR.strike, -0.01), wait = struck == null ? Math.max(0, tick - HORN_METEOR.strike) : 0, big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const horn = (i, off, look) => still('meteor', 4, i, to.x - flip * (TIP[0] + SLOPE[0] * off) * big, heart - (TIP[1] + SLOPE[1] * off) * big, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) { still('mark', 4, 3, to.x, to.y, {layer: 'under', alpha}); horn(0, 60, {layer: 'under', alpha}); } else { still('crater', 10, 3, to.x, to.y, {layer: 'under', alpha}); still('stuck', 6, 1, to.x, to.y - 64 * big, {layer: 'under', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The star on the floor: it opens, turns bright and dim.
  if (tick >= 40 && blown < 0) still('mark', 4, tick < 58 ? Math.floor((tick - 40) / 6) : 3, to.x, to.y + 2 * big, {layer: 'under', scale: big * (1 + (tick < 58 ? 0 : 0.035 * Math.sin(tick / 2.4)))});
  // The pit: 0-1 torn, 2-3 glows, 4-5 cools, 6-9 breaks up.
  if (blown >= 0 && blown < 58) still('crater', 10, blown < 3 ? 0 : blown < 6 ? 1 : blown < 18 ? 2 + Math.floor((blown - 6) / 6) : blown < 34 ? 4 + Math.floor((blown - 18) / 8) : 6 + Math.floor((blown - 34) / 6), to.x, to.y + 4 * big, {layer: 'under'});

  // Lights in the sky, each the beginning of a star.
  const high = {x: to.x - flip * 128 * big, y: heart - 236 * big};
  for (const [n, born] of [[0, 12], [1, 24], [2, 36], [3, 60]]) {
    const age = tick - born; if (age < 0 || age >= 16 || blown > 0) continue;
    const last = n === 3, spot = last ? high : {x: to.x + flip * (STARS[n][0] - 104) * big, y: to.y + (STARS[n][1] - 196) * big};
    still('twinkle', 5, Math.floor(age / 3.2), spot.x, spot.y, {layer: 'under', flip: 1, scale: big * (last ? 1.6 : 0.9)});
  }
  STARS.forEach(([x, y, hit], n) => { // the small ones
    const age = tick - hit, px = to.x + flip * x * big, py = to.y + y * big, layer = y < 0 ? 'under' : 'top'; if (age < -11 || age >= 16) return;
    if (age < 0) { const off = 222 * (-age / 11); still('star', 4, Math.floor(tick / 2 + n) % 4, px - flip * SLOPE[0] * off * big, py - SLOPE[1] * off * big, {layer, scale: big * 0.94}); }
    else still('pop', 5, Math.floor(age / 3.2), px, py - 6 * big, {layer, flip: 1, scale: big * 0.94});
  });
  // The big one. If it must wait it trembles close above the foe.
  if (tick >= 64 && blown < 0) {
    const far = clamp(-blown / 22) ** 0.72, off = 460 * far + 92 * smooth(wait / 5);
    horn(Math.floor(tick / 2.5) % 4, off + (wait ? 4 * Math.sin(tick) : 0), {layer: off < 30 ? 'top' : 'under', alpha: clamp((tick - 63) / 4), scale: big});
  } else if (blown >= 0 && blown < 36) {
    const i = blown < 5 ? 0 : blown < 16 ? 1 : 2 + Math.floor((blown - 16) / 5), shake = blown < 10 ? (tick % 4 < 2 ? 3 : -3) * (1 - blown / 12) * big : 0;
    still('stuck', 6, i, to.x + shake, to.y - 64 * big, {layer: 'under'});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.min(1, Math.floor(blown)) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip: 1, scale: big * 1.12});

  for (let i = 0; i < 42; i++) { // sparks from the small ones, then pieces of horn and stars
    const early = i < 15, n = i % 3, age = early ? tick - STARS[n][2] - some(i, 1) * 3 : blown - (i % 3 ? 15 : 0) * (i % 2) - some(i, 1) * 5, life = early ? 18 : 26 + 16 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early || i % 3 === 0 ? 'spark' : 'shard', home = early ? {x: to.x + flip * STARS[n][0] * big, y: to.y + STARS[n][1] * big} : {x: to.x, y: to.y + (some(i, 4) - 0.5) * 40 * big};
    const x = home.x + side * (early ? 8 + 46 * some(i, 3) * t : 20 + 136 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, y = home.y - (early ? 20 + 44 * some(i, 5) : 50 + 130 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t)) * big;
    still(clip, 4, clip === 'spark' ? (t < 0.5 ? Math.floor(age / 4 + i) % 2 : t < 0.8 ? 2 : 3) : Math.floor(age / 3 + i) % 4, x, y, {layer: i % 3 === 1 ? 'under' : 'top', flip: side, scale: big * (early ? 0.8 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...HORN_METEOR, draw: drawHornMeteor});
