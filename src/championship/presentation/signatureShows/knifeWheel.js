// 蝕夜飛刀 of the jester (UL21). A painted wheel folds open behind the foe and spins until it blurs; knives fly from the
// jester and stand round the foe one after the other; a card as big as a man turns over above it: the joker, and an eclipse.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `knife-wheel`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const KNIFE_WHEEL = Object.freeze({pack: 'knife-wheel', strike: 86, lands: [115], latest: 112, ticks: 168, after: 66, leave: 132});

// Where the knives stand on the board (its radius = 1), round the foe and never on it.
const STANDS = Object.freeze([[-0.8, -0.1], [0.78, -0.3], [-0.52, -0.72], [0.5, -0.8], [-0.02, -0.98], [0.76, 0.34], [-0.74, 0.42]]);

export function drawKnifeWheel(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = KNIFE_WHEEL;
  if (!parts.ready(pack) || tick < 0 || since >= KNIFE_WHEEL.after) return false;
  const {size, heart, chest} = layout(show), blown = since ?? Math.min(tick - KNIFE_WHEEL.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y + 2 * big, hub = foot - 100 * big, hand = {x: from.x, y: chest};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('wheel', 17, 3, to.x, foot, {layer: 'under', alpha}); still('card', 10, blown < 0 ? 0 : 4, to.x, to.y - 190 * big, {layer: 'top', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-2 folds open, 3-8 turns, 9-11 too fast to see, 12-16 to pieces.
  if (tick >= 14 && blown < 26) {
    const slow = tick < 44 ? Math.floor((tick - 26) ** 2 / 30) : Math.floor((86 - tick) / 3.4);
    const i = tick < 26 ? Math.floor((tick - 14) / 4) : tick < 44 || tick >= 70 && blown < 0 ? 3 + ((slow % 6) + 6) % 6 : blown < 0 ? 9 + Math.floor(tick / 2) % 3 : blown < 9 ? 3 : 12 + Math.floor((blown - 9) / 3.4);
    still('wheel', 17, i, to.x + (blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0), foot, {layer: 'under'});
  }
  STANDS.forEach(([u, v], k) => {
    const throwAt = 42 + k * 4.4, end = {x: to.x + u * 78 * big, y: hub + v * 78 * big}, age = tick - throwAt; if (age < 0 || blown >= 9) return;
    const t = clamp(age / 7), dx = end.x - hand.x, dy = end.y - hand.y, turn = ((Math.round(Math.atan2(dy, dx) / Math.PI * 12) % 24) + 24) % 24, quiver = age > 7 && age < 13 ? Math.sin(age * 2.6) * 1.5 * big : 0;
    still('knife', 24, turn, mix(hand.x, end.x, t), mix(hand.y, end.y, t) + quiver, {layer: 'under', scale: big * 1.1});
    if (age >= 7 && age < 13) still('spark', 4, Math.floor((age - 7) / 1.5), end.x, end.y, {layer: 'under', scale: big * 1.5});
  });

  // The last card: its back, turns over, the joker, burns up.
  if (tick >= 58 && blown < 30) {
    const i = tick < 70 ? 0 : tick < 79 ? 1 + Math.floor((tick - 70) / 3) : blown < 12 ? 4 : 6 + Math.floor((blown - 12) / 4.5), come = smooth((tick - 58) / 10), hit = blown > -4 && blown < 6 ? 12 * Math.sin(Math.PI * clamp((blown + 4) / 10)) : 0;
    still('card', 10, i, to.x, to.y - (176 + 24 * (1 - come) - hit) * big, {layer: 'top', scale: big * (0.7 + 0.3 * come), alpha: come});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.06});

  for (let i = 0; i < 38; i++) { // confetti when the wheel opens; the whole pack of cards when it is over
    const early = i < 10, age = early ? tick - 18 - i * 1.4 : blown - 1 - some(i, 1) * 9, life = early ? 26 : 34 + 16 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, way = side * (early ? 30 + 90 * t : 20 + 140 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big;
    const y = early ? foot - (190 - 120 * t) * big + 12 * Math.sin(t * 8 + i) * big : heart - (70 + 90 * some(i, 4)) * Math.sin(Math.PI * Math.min(1, t * 0.86)) * big + 70 * t * t * big, bits = !early && i % 4 !== 3;
    still(bits ? 'bit' : 'spark', bits ? 6 : 4, Math.floor(age / 3 + i) % (bits ? 6 : 4), to.x + way, y, {layer: i % 3 ? 'top' : 'under', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the throws: nothing moves its body. */
export const show = Object.freeze({...KNIFE_WHEEL, draw: drawKnifeWheel});
