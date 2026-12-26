// 鬃雷球 of the thunder badger (GR04, move 66). Hair stands up out of the floor and rolls itself into a tuft; the tuft hops to
// the foe, a ball of black and yellow bristles that gets bigger with every hop, and sits down behind it. There it draws in all
// the sparks round about, each bristle on end, until it cracks: one flash, and tufts of hair float down.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. It rolls to R, DR and D; the other ways are
// the same drawings mirrored or run backwards (pack `static-fluff`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const STATIC_FLUFF = Object.freeze({pack: 'static-fluff', strike: 86, lands: [95, 82, 0.4], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawStaticFluff(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = STATIC_FLUFF;
  if (!parts.ready(pack) || tick < 0 || since >= STATIC_FLUFF.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - STATIC_FLUFF.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.85, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const dx = to.x - from.x, dy = to.y - from.y, apart = Math.hypot(dx, dy / 0.6) || 1, steep = Math.abs(dy) / 0.6 / apart, back = dy < -0.24 * apart * 0.6;
  const way = steep < 0.36 ? 'R' : steep < 0.86 ? 'DR' : 'D', turn = (Math.sign(dx) || 1) * (back && way === 'DR' ? -1 : 1);
  const nest = {x: from.x - flip * 82 * size, y: from.y - 8 * size}, seat = {x: to.x, y: Math.min(to.y - 10 * big, heart + 72 * big)}, middle = seat.y - 82 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('fluff', 10, blown < 0 ? 0 : 3, seat.x, middle, {layer: 'under', alpha}); if (blown >= 0) still('snap', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // Hair out of the floor: where it begins, and round the foe.
  if (tick >= 8 && tick < 34) still('stubble', 7, tick < 17 ? Math.floor((tick - 8) / 3) : tick < 28 ? 3 + Math.floor(tick / 3) % 2 : 5 + Math.floor((tick - 28) / 3), nest.x, nest.y, {layer: 'under', flip, scale: size * mix(1, 0.7, clamp((tick - 20) / 14))});
  if (tick >= 58 && blown < 8) still('stubble', 7, tick < 67 ? Math.floor((tick - 58) / 3) : blown < 2 ? 3 + Math.floor(tick / 3) % 2 : 5 + Math.floor((blown - 2) / 3), to.x, to.y + 6 * big, {layer: 'under', flip, scale: big * 1.3});
  // It hops: three times, over its back first, then it sits.
  if (tick >= 20 && tick < 68 && blown < 0) {
    const t = clamp((tick - 32) / 36), grown = smooth((tick - 20) / 46), scale = grown < 0.34 ? mix(0.5, 1.15, grown / 0.34) * size : mix(0.52, 1, (grown - 0.34) / 0.66) * mix(size, big, grown), house = grown >= 0.34;
    const leap = Math.min(2.999, t * 3), hop = tick < 32 ? 0 : Math.sin(Math.PI * (leap % 1)) * (74 - 6 * Math.floor(leap)) * size, k = smooth(t * 0.8 + 0.1) * 1.06 - 0.03, reach = (house ? 88 : 40) * scale;
    const count = house ? 6 : 4, spin = Math.floor(tick / 2.4), i = back ? count - 1 - spin % count : spin % count;
    still(`${house ? 'ball' : 'small'}-${way}`, count, i, mix(nest.x, seat.x, clamp(k)), mix(nest.y, seat.y, clamp(k)) - reach * 0.93 - hop, {layer: 'under', flip: turn, scale});
  }
  // 0-1 stands on end, 2-3 more so, 4 lit through, 5-9 to tufts.
  if (tick >= 68 || blown >= 0) {
    const i = blown < -9 ? Math.floor(tick / 3) % 2 : blown < 0 ? 2 + Math.floor(tick / 2) % 2 : blown < 5 ? 4 : 5 + Math.floor((blown - 5) / 5), shake = blown < 0 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    const breath = blown < -9 ? 1 + 0.12 * Math.sin((tick - 68) / 9 * Math.PI) * (tick < 77 ? 1 : 0) : 1;
    if (i < 10) still('fluff', 10, i, seat.x + shake, middle, {layer: 'under', flip, scale: big * breath * (blown >= 0 && blown < 5 ? 1.12 : 1)});
  }
  if (blown >= 0 && blown < 28) still('snap', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * 1.05});

  for (let i = 0; i < 22; i++) { // sparks and little bolts, drawn in from all round
    const age = tick - 48 - i * 1.7, life = 15; if (age < 0 || age >= life || blown >= 0) continue;
    const t = age / life, a = some(i, 1) * Math.PI * 2, r = mix(178, 74, t * t) * big, jump = i % 3 === 0;
    still(jump ? 'bolt' : 'spark', 4, jump ? Math.floor(age / 2) % 4 : Math.floor((1 - t) * 3.9), seat.x + Math.cos(a) * r, middle + Math.sin(a) * r * 0.9, {layer: i % 4 ? 'under' : 'top', flip: Math.cos(a) < 0 ? -1 : 1, scale: big * (jump ? 0.9 : 1.5)});
  }
  if (blown < 0 && tick >= STATIC_FLUFF.strike) for (let i = 0; i < 4; i++) still('bolt', 4, Math.floor(tick / 2 + i) % 4, seat.x + (i - 1.5) * 54 * big, middle + (i % 2 ? -74 : 60) * big, {layer: 'under', flip: i % 2 ? 1 : -1}); // it waits
  for (let i = 0; i < 40; i++) { // sparks fly off at once, the hair takes its time
    const hair = i % 2 === 0, age = blown - (hair ? 5 : 0) - some(i, 1) * 5, life = hair ? 38 + 14 * some(i, 2) : 18 + 12 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 4 < 2 ? 1 : -1, out = 1 - (1 - t) ** 2.4, a = some(i, 3) * Math.PI * 2, r = (hair ? 60 + 80 * some(i, 4) : 40 + 150 * some(i, 4)) * out * big + (hair ? 44 : 30) * big;
    const x = seat.x + Math.cos(a) * r + (hair ? 12 * Math.sin(age / 6 + i) : 0) * big, y = middle + Math.sin(a) * r * 0.85 + (hair ? 64 * t * t : 0) * big;
    still(hair ? 'tuft' : 'spark', 4, hair ? Math.floor(age / 7 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (hair ? 0.8 + 0.4 * some(i, 5) : 1.7), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the bristling: nothing moves its body. */
export const show = Object.freeze({...STATIC_FLUFF, draw: drawStaticFluff});
