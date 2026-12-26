// 星能壓縮彈 of the bean-star cub (GR40, move 614). Star dust comes together over it to a small planet with a ring. Two
// crescents of star power press it in three pushes, smaller and brighter, until only a tiny blinding star is left. That is
// thrown to the foe and springs back to its full size behind it: a giant planet, its ring round the foe. Then it breaks up.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The star flies in any direction (pack
// `pressed-planet`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const PRESSED_PLANET = Object.freeze({pack: 'pressed-planet', strike: 86, lands: [128], latest: 112, ticks: 168, after: 64, leave: 132});

const PUSHES = [44, 53, 62], SMALL = 70, THROW = 75; // each push; only the star is left; it is thrown

export function drawPressedPlanet(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = PRESSED_PLANET;
  if (!parts.ready(pack) || tick < 0 || since >= PRESSED_PLANET.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - PRESSED_PLANET.strike, -0.01), waits = since == null && tick >= PRESSED_PLANET.strike, big = size * clamp(Math.max(to.height / 100, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // Over the partner, or over its shoulder where the foe stands right behind it; and the middle of the giant.
  const behind = to.y < from.y && Math.abs(to.x - from.x) < 120 * size, home = {x: from.x - (behind ? flip * 104 * size : 0), y: from.y - from.height - (behind ? 10 : 70) * size}, high = heart - 14 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('planet', 8, 2, home.x, home.y, {layer: 'top', alpha}); else { still('giant', 10, 4, to.x, high, {layer: 'under', scale: big, alpha}); still('hoop', 10, 4, to.x, high, {layer: 'top', scale: big, alpha}); }
    return true;
  }

  // The small planet: 0-1 comes together, 2-4 turns, 5-7 glows more with every push.
  if (tick >= 18 && tick < SMALL + 2) {
    const done = PUSHES.reduce((sum, at) => sum + smooth((tick - at) / 5), 0), i = tick < 23 ? 0 : tick < 28 ? 1 : tick < PUSHES[0] + 2 ? 2 + Math.floor(tick / 5) % 3 : tick < PUSHES[1] + 2 ? 5 : tick < PUSHES[2] + 2 ? 6 : 7;
    const scale = 1.2 * size * (tick < 28 ? 0.8 + 0.2 * smooth((tick - 18) / 10) : 1 - 0.23 * done - 0.15 * smooth((tick - 66) / 5)), tight = tick > 40 ? (tick % 4 < 2 ? 1.3 : -1.3) * size : 0, y = home.y + 3 * Math.sin(tick / 6) * size;
    still('planet', 8, i, home.x + tight, y, {layer: 'top', scale});
    if (tick >= 34) { // the crescents draw back a little before each push
      const push = PUSHES.reduce((sum, at) => sum + (tick < at ? -5 * smooth((tick - at + 5) / 4) * (tick > at - 5 ? 1 : 0) : 0), 0), gap = (74 - 15 * done - push + 26 * (1 - smooth((tick - 34) / 6))) * size, k = tick < 38 ? 0 : tick < 67 ? 1 + Math.floor(tick / 3) % 2 : 3;
      for (const side of [-1, 1]) still('press', 4, k, home.x + side * gap, y, {layer: 'top', flip: -side, scale: size * (1.1 - 0.12 * done)});
    }
  }
  // The star: flashes up, hangs, flies; it waits at the foe if the hit is late.
  if (tick >= SMALL && blown < 0) {
    const t = clamp((tick - THROW) / (PRESSED_PLANET.strike - THROW)) ** 1.25, at = k => ({x: mix(home.x, to.x, k), y: mix(home.y, high, k) - 22 * size * Math.sin(Math.PI * k)}), flash = tick < THROW ? 1.9 - 0.9 * smooth((tick - SMALL) / 5) : 1;
    for (let i = 6; i > 0; i--) { const k = t - i * 0.075; if (k > 0 && t < 1) still('mote', 4, Math.min(3, i >> 1), at(k).x, at(k).y, {layer: 'top', scale: size * (2.3 - i * 0.22)}); }
    still('star', 4, Math.floor(tick / 2) % 4, at(t).x, at(t).y, {layer: since == null && tick >= PRESSED_PLANET.strike ? 'under' : 'top', flip, scale: size * flash * (waits ? 1.15 + 0.2 * Math.sin(tick * 0.9) : 0.95)});
  }
  // The giant: 0-1 springs open, 2 too big and white, 3-5 turns, 6 cracks, 7-9 goes to pieces.
  if (blown >= 0 && blown < 51) {
    const i = blown < 2 ? 0 : blown < 4 ? 1 : blown < 8 ? 2 : blown < 26 ? 3 + Math.floor((blown - 8) / 6) : blown < 33 ? 6 : 7 + Math.floor((blown - 33) / 6), shake = i === 6 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
    still('giant', 10, i, to.x + shake, high, {layer: 'under', scale: big}); still('hoop', 10, i, to.x + shake, high, {layer: i < 1 ? 'under' : 'top', scale: big});
  }
  if (blown >= 0 && blown < 19) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3), to.x, high, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});

  for (let i = 0; i < 52; i++) { // dust that comes together; light that is pressed out of it; the blow; then rocks and dust
    const kind = i < 14 ? 0 : i < 22 ? 1 : i < 32 ? 2 : 3, age = kind === 0 ? tick - 6 - i * 1.4 : kind === 1 ? (tick - PUSHES[0] - 3 - (i - 14) * 3.2) % (waits ? 22 : 1e9) : kind === 2 ? blown - 1 - some(i, 1) * 3 : blown - 30 - some(i, 1) * 7, life = [18, 14, 26, 18 + 8 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 2, mid = waits ? {x: to.x, y: high} : home, side = i % 2 ? 1 : -1;
    if (kind < 2) { const r = kind ? 30 + 66 * t : 120 * (1 - t); still('mote', 4, Math.min(3, Math.floor((kind ? t : 1 - t) * 4)), mid.x + Math.cos(a) * r * size, mid.y + Math.sin(a) * r * 0.8 * size, {layer: 'top', scale: size * 1.4}); continue; }
    const rock = i % 5 < 3, r = kind === 2 ? 60 + 90 * out : 30 + 60 * some(i, 4) + 70 * out;
    still(rock ? 'rock' : 'mote', rock ? 6 : 4, rock ? Math.floor(age / 3 + i) % 6 : Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * r * big, high + (Math.sin(a) * r * 0.85 + (rock ? 80 * t * t : -10 * t)) * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (rock ? 0.8 + 0.7 * some(i, 6) : 1.5), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...PRESSED_PLANET, draw: drawPressedPlanet});
