// 沼尾斬 of the swamp-fang lizard (GR10, move 82). The floor turns to swamp with lily pads; a row of yellow fins glides through
// it round the foe and dives; a scaly tail as tall as a house breaks out behind the foe, sways, swings back and comes down
// over it with its blade: one stroke, and mud and water are thrown up.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `swamp-tail`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const SWAMP_TAIL = Object.freeze({pack: 'swamp-tail', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

export function drawSwampTail(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SWAMP_TAIL;
  if (!parts.ready(pack) || tick < 0 || since >= SWAMP_TAIL.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SWAMP_TAIL.strike, -0.01), big = size * clamp(Math.max(to.height / 106, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const root = to.y - 122 * big; // the tail's pivot is 110 above its root, which stands a little behind the foe

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('swamp', 11, 4, to.x, to.y, {layer: 'under', alpha}); still('tail', 15, blown < 0 ? 4 : 9, to.x, root, {layer: 'under', flip, alpha}); if (blown >= 0) still('splash', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The swamp: 0-3 spreads, 4-6 ripples, 7-10 sinks away.
  const pool = tick < 26 ? Math.floor((tick - 10) / 4) : blown < 26 ? 4 + Math.floor(tick / 7) % 3 : 7 + Math.floor((blown - 26) / 5);
  if (tick >= 10 && pool < 11) still('swamp', 11, pool, to.x, to.y + 3 * big, {layer: 'under'});
  for (let n = 0; n < 6; n++) { // the back that glides round the foe: 0-1 a fin comes up, 2-4 glides, then dives the same way
    const born = 20 + n * 3.6, age = tick - born, life = 36; if (age < 0 || age >= life) continue;
    const turn = 3.7 - age * 0.108, deep = Math.sin(turn), i = age < 6 ? Math.floor(age / 3) : age >= life - 6 ? 1 - Math.floor((age - life + 6) / 3) : 2 + Math.floor(tick / 4 + n) % 3;
    still('fin', 5, i, to.x + flip * Math.cos(turn) * Math.max(116 * big, to.width * 0.6 + 40 * big), to.y + (deep * 36 + 4) * big, {layer: deep > 0 ? 'top' : 'under', flip, scale: big * 1.12 * (n === 0 || n === 5 ? 0.62 : n === 1 || n === 4 ? 0.82 : 1) * (0.94 + 0.1 * deep)});
  }
  // The tail: 0-3 breaks out, 4-6 sways, 7 swings back, 8 comes over, 9-10 lies over the foe, 11-14 to pieces.
  if (tick >= 48 && blown < 30) {
    const i = tick < 60 ? Math.floor((tick - 48) / 3) : blown < -12 ? 4 + [0, 1, 0, 2][Math.floor(tick / 5) % 4] : blown < -3 ? 7 : blown < 0 ? 8 : blown < 3 ? 9 : blown < 13 ? 10 : 11 + Math.floor((blown - 13) / 4.3);
    const shake = tick < 60 || blown >= 0 && blown < 10 ? (tick % 4 < 2 ? 2 : -2) * big : i === 7 ? (tick % 4 < 2 ? 1 : -1) * big : 0;
    still('tail', 15, i, to.x + shake, root + (i === 7 ? 3 * big : 0), {layer: i === 8 || i === 9 ? 'top' : 'under', flip});
  }
  if (blown >= 0 && blown < 30) still('splash', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.02});
  if (blown >= 0 && blown < 24) still('cut', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.1), to.x + flip * 20 * big, heart, {layer: 'top', flip});

  for (let i = 0; i < 46; i++) { // drops where the fins and the tail break the water; then mud, water and scales
    const early = i < 16, tail = early && i > 7, age = early ? tick - (tail ? 49 + (i - 8) * 0.8 : 26 + i * 4) : blown - some(i, 1) * 9, life = early ? 22 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = !early && i % 4 === 0 ? 'scale' : 'mud', out = 1 - (1 - t) ** 1.7;
    const x = to.x + (tail ? flip * 78 + side * (8 + 44 * some(i, 3)) * out : early ? side * (70 + 50 * some(i, 3) + 10 * t) : side * (18 + 140 * some(i, 3) * out)) * big;
    const y = to.y + ((some(i, 4) - 0.5) * (tail ? 8 : 40) - (tail ? 12 : 0) - (tail ? 60 + 50 * some(i, 5) : early ? 24 : 56 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t))) * big;
    still(clip, 4, clip === 'scale' ? Math.floor(age / 3 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: tail || i % 3 === 0 ? 'under' : 'top', flip: side, alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SWAMP_TAIL, draw: drawSwampTail});
