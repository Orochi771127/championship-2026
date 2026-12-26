// 曦紗光矢 of the golden angel (AW06, move 331). A giant ticket of parchment on a winged golden rod flutters down and hangs behind
// the foe. A seal of light is stamped on it with a thump; the seal is a target too, the foe its middle. A big arrow of light
// gathers before the caster, flies in and nails it, and the ticket tears into a rain of small tickets.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The arrow flies in any direction (pack
// `light-warrant`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const LIGHT_WARRANT = Object.freeze({pack: 'light-warrant', strike: 86, lands: [85, 80, 0.33], latest: 112, ticks: 170, after: 68, leave: 132});

const HANGS = 48, STAMP = 60, FLIGHT = 7;

export function drawLightWarrant(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = LIGHT_WARRANT;
  if (!parts.ready(pack) || tick < 0 || since >= LIGHT_WARRANT.after) return false;
  const {size, heart, flip, angle} = layout(show), blown = since ?? Math.min(tick - LIGHT_WARRANT.strike, -0.01), waits = since == null && tick >= LIGHT_WARRANT.strike, big = size * clamp(Math.max(to.height / 100, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 122 * big, mark = heart - 16 * big;
  // The arrow gathers over her head, beside her where the foe is straight up or down; its point is 84 before the pivot and ends behind the foe.
  const start = {x: from.x - flip * 84 * Math.abs(Math.sin(angle * Math.PI / 180)) ** 3 * size, y: from.y - (64 + 88 * Math.cos(angle * Math.PI / 180)) * size}, turn = clamp(Math.round(Math.atan2(mark - start.y, Math.abs(to.x - start.x)) * 12 / Math.PI), -6, 6), aim = turn + 6;
  const ux = flip * Math.cos(turn * Math.PI / 12), uy = Math.sin(turn * Math.PI / 12), end = {x: to.x - ux * 44 * big, y: mark - uy * 44 * big};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('ticket', 12, 4, to.x, mid, {layer: 'under', alpha}); still('seal', 9, blown < 0 ? 3 : 5, to.x, mark, {layer: 'under', alpha});
    const at = blown < 0 ? start : end; still('arrow', 13, aim, at.x, at.y, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The ticket. 0-3 flutters, 4-5 hangs, 6 takes the stamp, 7 white hot, 8-11 tears.
  if (tick >= 12 && blown < 34) {
    const t = clamp((tick - 12) / (HANGS - 12)), fall = 1 - t, sway = Math.sin(t * 9.4) * 46 * fall ** 0.7, shake = tick >= STAMP && tick < STAMP + 7 || blown >= 0 && blown < 7 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
    const i = blown >= 11 ? 8 + Math.min(3, Math.floor((blown - 11) / 5.7)) : blown >= 0 && blown < 3 ? 7 : tick >= STAMP && tick < STAMP + 6 ? 6 : t < 1 ? Math.floor((tick - 12) / 4.5) % 4 : 4 + Math.floor(tick / 7) % 2;
    still('ticket', 12, i, to.x + sway * flip * big + shake, mid - (216 * fall ** 1.2 - Math.abs(Math.sin(t * 9.4)) * 16 * fall) * big + (blown > 11 ? (blown - 11) * 0.5 * big : 0), {layer: 'under'});
  }
  // The seal. 0 comes down on it, 1 the thump, 2-4 glows, 5 white, 6-8 to pieces.
  if (tick >= STAMP - 7 && blown < 22) {
    const age = tick - STAMP, i = age < 0 ? 0 : age < 4 ? 1 : blown < 0 ? 2 + Math.floor(tick / 4) % 3 : blown < 5 ? 5 : blown < 8 ? 2 : 6 + Math.floor((blown - 8) / 4.7);
    still('seal', 9, i, to.x, mark, {layer: 'under', scale: big * (age < 0 ? 1 + 1.1 * (-age / 7) ** 1.4 : age < 4 ? 1.12 : blown >= 0 && blown < 5 ? 1.2 : 1)});
  }

  const shot = blown + FLIGHT, stuck = blown >= 0;
  if (blown >= 0 && blown < 4) still('burst', 7, Math.floor(blown / 2), to.x, mark, {layer: 'under', scale: big * 1.2});
  if (tick >= STAMP + 4 && blown < 24) { // it gathers, is drawn back, flies, sticks and quivers
    const born = smooth((tick - STAMP - 4) / 9), fly = stuck ? 1 : waits ? 0 : clamp(shot / FLIGHT), pull = stuck || fly > 0 ? 0 : 20 * smooth((tick - 71) / 7) + (waits || tick > 76 ? (tick % 4 < 2 ? 1.5 : -1.5) : 0), quiver = stuck && blown < 10 ? (tick % 4 < 2 ? 2 : -2) * (1 - blown / 10) : 0;
    const x = mix(start.x, end.x, fly) - ux * pull * size - uy * quiver * big, y = mix(start.y, end.y, fly) - uy * pull * size + ux * quiver * big;
    if (fly > 0 && !stuck) for (let n = 1; n < 6; n++) { const k = fly - n * 0.09; if (k > 0) still('spark', 4, Math.min(3, n >> 1), mix(start.x, end.x, k) - ux * 80 * big, mix(start.y, end.y, k) - uy * 80 * big, {layer: 'under', scale: size * 1.6}); }
    if (tick % 3 || blown < 15) still('arrow', 13, aim, x, y, {layer: 'under', flip, scale: mix(size, big, fly) * 1.15 * mix(0.3, 1, born)});
  }
  if (blown >= 4 && blown < 28) still('burst', 7, 2 + Math.floor((blown - 4) / 4.9), to.x, heart - 6 * big, {layer: 'top', scale: big});

  for (let i = 0; i < 58; i++) { // light over the place; light that runs into the arrow; dust of the thump; then the rain of tickets
    const kind = i < 8 ? 0 : i < 18 ? 1 : i < 28 ? 2 : 3, age = [tick - 8 - i * 2.2, tick - STAMP - 1 - (i - 8) * 1.1, tick - STAMP, blown - 3 - some(i, 1) * 16][kind], life = [20, 12, 15, 32 + 16 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 3 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2;
    if (kind === 0) still('spark', 4, 3 - Math.floor(Math.abs(t * 2 - 1) * 3.99), to.x + (some(i, 3) - 0.5) * 190 * big, to.y - (30 + 190 * some(i, 4) - 40 * t) * big, {layer: 'under', scale: big * 1.3});
    else if (kind === 1) still('spark', 4, 3 - Math.floor(t * 4), start.x + Math.cos(a) * 78 * (1 - t) * size, start.y + Math.sin(a) * 64 * (1 - t) * size, {layer: 'top', scale: size * 1.2});
    else if (kind === 2) still('spark', 4, Math.floor(t * 4), to.x + Math.cos(i * 0.63) * (72 + 62 * t) * big, mark + Math.sin(i * 0.63) * (72 + 62 * t) * big, {layer: 'under', scale: big * 1.4});
    else {
      const far = (18 + 124 * some(i, 4)) * (0.6 + 0.5 * (1 - (1 - t) ** 3)), clip = i % 5 === 0 ? 'feather' : 'slip', count = clip === 'slip' ? 6 : 4;
      still(clip, count, Math.floor(age / 4 + i) % count, to.x + (side * far + 14 * Math.sin(age / 6 + i)) * big, mark - (some(i, 5) * 160 - 10 + 40 * Math.sin(Math.PI * Math.min(1, 1.4 * t)) - 130 * t * t) * big, {layer: i % 3 || far < 62 ? 'under' : 'top', flip: side, scale: big * (1.2 + 0.4 * some(i, 6)), alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...LIGHT_WARRANT, draw: drawLightWarrant});
