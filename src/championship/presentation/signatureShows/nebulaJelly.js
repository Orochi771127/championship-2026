// 星雲淨化 of the star-sea mother (MA66, move 606). A pool of night sky opens on the floor; out of star dust a jellyfish as big as
// a house gathers over the foe, its bell a window into a nebula full of gold stars, and sinks down until its arms hang round the
// foe. Stars fall from its hem. Then the bell draws together, shuts in a flash of clean light, and goes to star dust.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `nebula-jelly`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const NEBULA_JELLY = Object.freeze({pack: 'nebula-jelly', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawNebulaJelly(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = NEBULA_JELLY;
  if (!parts.ready(pack) || tick < 0 || since >= NEBULA_JELLY.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - NEBULA_JELLY.strike, -0.01), waits = since == null && tick >= NEBULA_JELLY.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pool', 9, 4, to.x, to.y, {layer: 'under', alpha}); still('bell', 16, blown < 0 ? 3 : 11, to.x, to.y - (blown < 0 ? 120 : 96) * big, {layer: 'under', alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The pool: 0-2 opens, 3-5 turns, 6-8 closes.
  const water = tick < 22 ? Math.floor((tick - 7) / 5) : blown < 22 ? 3 + Math.floor(tick / 7) % 3 : 6 + Math.floor((blown - 22) / 6);
  if (tick >= 7 && water < 9) still('pool', 9, water, to.x, to.y, {layer: 'under'});

  // The jellyfish: 0-2 gathers, 3-6 swims, 7-8 shines, 9-10 draws together, 11 shut, 12-15 star dust.
  const swim = Math.floor((tick - 36) / 5) % 4, high = blown < -8 || waits ? 120 + 66 * (1 - smooth((tick - 24) / 30)) + [0, 5, 2, -5][((swim % 4) + 4) % 4] * smooth((tick - 34) / 8) : mix(120, 96, smooth((blown + 8) / 8));
  if (tick >= 24 && blown < 34) {
    const i = tick < 36 ? Math.floor((tick - 24) / 4) : tick < 64 ? 3 + swim : waits || blown < -7 ? 7 + Math.floor(tick / 4) % 2 : blown < -3 ? 9 : blown < 0 ? 10 : blown < 13 ? 11 : 12 + Math.floor((blown - 13) / 5.3);
    const shake = blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
    still('bell', 16, i, to.x + shake, to.y - (high + (blown > 13 ? (blown - 13) * 0.9 : 0)) * big, {layer: 'under', scale: big * (blown >= 0 && blown < 4 ? 1.08 : 1)});
  }

  for (let i = 0; i < 24; i++) { // stars fall from the hem round the foe, and shine where they land
    const age = tick - 46 - i * 2.8, fall = 13; if (age < 0 || age >= fall + 12 || blown > 2) continue;
    const u = (i * 0.618 + 0.1) % 1 * 2 - 1, x = to.x + (u * 118 + Math.sign(u) * 14) * big, floor = to.y + (some(i, 2) * 52 - 24) * big, layer = floor > to.y ? 'top' : 'under', t = age / fall;
    if (t < 1) still('star', 4, Math.floor(age / 2 + i) % 4, x, mix(to.y - (high - 6) * big, floor - 6 * big, t * t * 0.5 + t * 0.5), {layer, scale: big * (0.62 + 0.3 * some(i, 3))});
    else still('glint', 4, Math.floor((age - fall) / 3), x, floor, {layer, scale: big * 0.85});
  }

  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});

  for (let i = 0; i < 46; i++) { // dust that gathers into the bell; then all of it drifts up and out as star dust
    const early = i < 14, age = early ? tick - 10 - i * 1.6 : blown - (i % 2 ? 12 + 12 * some(i, 1) : 8 * some(i, 1)), life = early ? 20 : 26 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, a = some(i, 3) * Math.PI * 2, r = early ? 170 * (1 - t) + 20 : (i % 2 ? 40 : 60) + 110 * some(i, 4) * (1 - (1 - t) ** 1.8);
    const x = to.x + Math.cos(a) * r * big, y = (early ? to.y - 190 * big : i % 2 ? to.y - 160 * big : heart) + (Math.sin(a) * r * 0.7 - (early ? 0 : 34 * t)) * big;
    still('dust', 5, early ? 1 + Math.floor(age / 4 + i) % 3 : Math.min(4, Math.floor(t * 4.4 + some(i, 5))), x, y, {layer: i % 3 ? 'top' : 'under', alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...NEBULA_JELLY, draw: drawNebulaJelly});
