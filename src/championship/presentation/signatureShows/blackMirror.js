// 夜詠黑焰 of the succubus queen (AW48, move 441). Thorns creep over the floor, and behind the foe a mirror rises, three times as
// high, in a frame with her horns and wings. The shadow of the foe stands in it, opens its eyes and catches black fire. The
// glass cracks and breaks - and the black fire burns round the real foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `black-mirror`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const BLACK_MIRROR = Object.freeze({pack: 'black-mirror', strike: 86, lands: [149, 146, 0.23], latest: 112, ticks: 168, after: 66, leave: 132});

const RISE = 14, LOW = 130; // it comes out of the floor; the middle of the glass over the floor

export function drawBlackMirror(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BLACK_MIRROR;
  if (!parts.ready(pack) || tick < 0 || since >= BLACK_MIRROR.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - BLACK_MIRROR.strike, -0.01), waits = since == null && tick >= BLACK_MIRROR.strike, big = size * clamp(Math.max(to.height / 104, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const back = to.y - 16 * big, glass = back - LOW * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('mirror', 18, blown < 0 ? 6 : 13, to.x, glass, {layer: 'under', flip, alpha}); still('brier', 6, 3, to.x, to.y + 14 * big, {layer: 'top', flip, alpha});
    if (blown >= 0) { for (const side of [-1, 1]) still('fire', 6, 2, to.x + side * 52 * big, to.y - 8 * big, {layer: 'under', flip: side, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The mirror: 0-2 comes up, 3-4 dark glass, 5 the shadow, 6-7 it looks, 8-10 it burns, 11-12 cracks, 13 is out, 14-17 to pieces.
  if (tick >= RISE && blown < 36) {
    const i = tick < RISE + 12 ? Math.floor((tick - RISE) / 4) : tick < 34 ? 3 + Math.floor(tick / 4) % 2 : tick < 42 ? 5 : tick < 58 ? 6 + Math.floor(tick / 7) % 2 : waits || blown < -12 ? 8 + Math.floor(tick / 4) % 3 : blown < -6 ? 11 : blown < 0 ? 12 : blown < 13 ? 13 : 14 + Math.floor((blown - 13) / 5.8);
    const shake = tick < RISE + 12 || tick >= 72 && blown < 6 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still('mirror', 18, i, to.x + shake, glass, {layer: 'under', flip, scale: big * (blown >= 0 && blown < 4 ? 1.06 : 1)});
  }
  if (tick >= 6 && blown < 30) still('brier', 6, tick < 24 ? Math.floor((tick - 6) / 6) : blown < 18 ? 3 : 4 + Math.floor((blown - 18) / 6), to.x, to.y + 14 * big, {layer: 'top', flip});

  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.6 : 1.14)});

  // The black fire round the real foe: high behind it, low before it, first where the glass was.
  for (let i = 0; i < 13; i++) {
    const front = i > 8, k = front ? (i - 9) / 3 * 2 - 1 : i / 8 * 2 - 1, age = blown - 2 - 6 * Math.abs(k) - (front ? 3 : 0), life = 44 - 8 * some(i, 1); if (blown < 0 || age < 0 || age >= life) continue;
    const j = age < 3 ? 0 : age < 6 ? 1 : age > life - 4 ? 5 : age > life - 9 ? 4 : 2 + Math.floor(age / 4 + i) % 2;
    still('fire', 6, j, to.x + k * (front ? 84 : 92) * big, to.y + (front ? 24 - 12 * k * k : -8 - 14 * (1 - k * k)) * big, {layer: front ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: big * (front ? 0.46 + 0.22 * Math.abs(k) : 1.15 + 0.75 * (1 - Math.abs(k)))});
  }

  for (let i = 0; i < 48; i++) { // sparks that rise from the thorns and out of the glass; then splinters
    const kind = i < 10 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 12 - i * 2.2 : kind === 1 ? (tick - 58 - (i - 10) * 2.6) % (waits ? 26 : 1e9) : blown - some(i, 1) * 5, life = kind < 2 ? 24 : 28 + 24 * some(i, 2); if (age < 0 || age >= life || kind < 2 && blown > 2) continue;
    const k = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - k) ** 1.9, chip = kind === 2 && i % 4 !== 0;
    const x = kind < 2 ? to.x + side * ((kind ? 20 : 40) + 60 * some(i, 3) + 8 * Math.sin(age / 4 + i)) * big : to.x + side * (46 + 26 * some(i, 6) + 112 * some(i, 3) * out) * big, y = kind < 2 ? (kind ? glass + 40 * big : to.y) - (kind ? 130 : 70) * k * big : to.y + ((some(i, 4) - 0.6) * 44 - (40 + 160 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * k))) * big;
    still(chip ? 'shard' : 'ember', 4, chip ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(k * 4)), x, y, {layer: kind < 2 || i % 3 === 0 ? 'under' : 'top', flip: side, scale: big * (chip ? 1.3 - 0.5 * k : 1.3), alpha: k > 0.86 ? (1 - k) / 0.14 : 1});
  }
  return true;
}

/** She acts with her ordinary attack: nothing moves her body. */
export const show = Object.freeze({...BLACK_MIRROR, draw: drawBlackMirror});
