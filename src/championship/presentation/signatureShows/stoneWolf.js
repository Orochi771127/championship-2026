// 狼王飛牙 of the wild-fang wolf king (MA20, move 298). The floor under the foe tears open and glows; behind it a wolf's head of
// rock as big as a house comes up, a red mane of slabs, lava in its cracks. It growls, opens its jaws with the foe before them,
// and bites shut: two rows of stone fangs with the two long ones cross before the foe. Then it crumbles.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The head looks towards the caster (pack
// `stone-wolf`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const STONE_WOLF = Object.freeze({pack: 'stone-wolf', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

const RISE = 28; // the head comes out of the floor

export function drawStoneWolf(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = STONE_WOLF;
  if (!parts.ready(pack) || tick < 0 || since >= STONE_WOLF.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - STONE_WOLF.strike, -0.01), waits = since == null && tick >= STONE_WOLF.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const x0 = to.x + flip * 42 * big, y0 = to.y - 146 * big; // where the head's pivot is

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('crack', 8, 3, to.x, to.y, {layer: 'under', alpha}); still('head', 13, blown < 0 ? 4 : 8, x0, y0, {layer: 'under', flip, alpha}); if (blown >= 0) still('fangs', 7, 2, x0, y0, {layer: 'top', flip, alpha});
    return true;
  }

  // The floor: 0-2 tears open, 3-4 glows, 5-7 cools.
  const floor = tick < 20 ? Math.floor((tick - 8) / 4) : blown < 26 ? 3 + Math.floor(tick / 5) % 2 : 5 + Math.floor((blown - 26) / 6);
  if (tick >= 8 && floor < 8) still('crack', 8, floor, to.x, to.y, {layer: 'under', flip});
  // 0-2 comes up, 3 growls, 4-5 jaws wide, 6 closes, 7-8 shut, 9-12 crumbles.
  if (tick >= RISE && blown < 34) {
    const i = tick < RISE + 12 ? Math.floor((tick - RISE) / 4) : tick < 58 ? 3 : waits || blown < -3 ? 4 + Math.floor(tick / 5) % 2 : blown < 0 ? 6 : blown < 4 ? 7 : blown < 15 ? 8 : 9 + Math.floor((blown - 15) / 4.8);
    const quake = i < 3 || i === 4 || i === 5 ? (tick % 4 < 2 ? 1.5 : -1.5) : blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 3 : -3) : 0, rear = i === 4 || i === 5 ? 9 * smooth((blown + 26) / 20) : i === 6 ? 2 : 0;
    const at = [x0 + (quake + flip * rear) * big, y0 - (i < 3 ? 0 : rear * 0.7) * big];
    still('head', 13, i, ...at, {layer: 'under', flip});
    if (i > 5 && blown < 28) still('fangs', 7, Math.min(6, i - 6), ...at, {layer: 'top', flip}); // its near teeth cross before the foe
  }
  if (blown >= 0 && blown < 18) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 2.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.05 : 1.18)});

  for (let i = 0; i < 44; i++) { // stones that jump out of the floor; lava sparks from the jaws; then all of it as stones
    const kind = i < 12 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 12 - i * 2.6 : kind === 1 ? tick < 58 + (i - 12) * 2.6 ? -1 : (tick - 58 - (i - 12) * 2.6) % 26 : blown - (i % 3 ? 10 + some(i, 1) * 12 : some(i, 1) * 4), life = [24, 20, 28 + 16 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, own = kind === 2 && i % 3 > 0, clip = kind === 1 || i % 5 === 4 ? 'ember' : 'rock', count = clip === 'rock' ? 6 : 4, out = 1 - (1 - t) ** 1.7;
    const x = kind === 1 ? to.x + flip * (70 - 130 * t * some(i, 3)) * big : (own ? to.x + flip * 70 * big : to.x) + side * (kind ? (own ? 10 : 50) + 110 * some(i, 3) * out : 40 + 110 * some(i, 3) + 20 * t) * big;
    const y = kind === 1 ? to.y - (76 + (some(i, 4) - 0.4) * 70 * t + 20 * t) * big : to.y + ((some(i, 4) - 0.4) * 44 - (own ? 150 * some(i, 5) * (1 - t * t) : 0) - (kind ? 50 + 70 * some(i, 6) : 26 + 34 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.05 + t))) * big;
    still(clip, count, clip === 'rock' ? Math.floor(age / 4 + i) % 6 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (kind ? 1.15 : 0.8), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...STONE_WOLF, draw: drawStoneWolf});
