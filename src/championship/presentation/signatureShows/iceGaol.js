// 冰獄魔槍 of the frost-hell devil wing (MA01, move 294). Frost runs over the floor, and round the foe pillars of ice rise one
// after the other, tied by a thorny hoop: a gaol. On its master's back one frost wing opens, freezes white and folds up into
// a lance as long as a house; it runs through the gaol, and every pillar falls to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The lance flies in any direction (pack
// `ice-gaol`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const ICE_GAOL = Object.freeze({pack: 'ice-gaol', strike: 86, latest: 112, ticks: 164, after: 62, leave: 132});

// The pillars in the order they rise: [clip, how far to the side, how far down the floor, size].
const PILLARS = [['pillar', 0, -42, 1.08], ['pillar', -52, -34, 1], ['pillar', 52, -34, 1], ['pillar', -92, -14, 0.92], ['pillar', 92, -14, 0.92], ['bar', -96, 14, 0.94], ['bar', 96, 14, 0.94], ['bar', -60, 33, 0.86], ['bar', 60, 33, 0.86]];

export function drawIceGaol(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ICE_GAOL;
  if (!parts.ready(pack) || tick < 0 || since >= ICE_GAOL.after) return false;
  const {size, heart, chest, flip, ux, uy, angle} = layout(show), blown = since ?? Math.min(tick - ICE_GAOL.strike, -0.01), waits = since == null && tick >= ICE_GAOL.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const pillar = (n, i, alpha) => { const [clip, x, y, s] = PILLARS[n]; still(clip, 10, i, to.x + x * big, to.y + (y - 100 * s) * big, {layer: y < 0 ? 'under' : 'top', flip: x > 0 ? -1 : 1, scale: s * big, alpha}); };
  const hoop = (i, alpha) => { still('hoop-b', 5, i, to.x, to.y - 128 * big, {layer: 'under', alpha}); still('hoop-f', 5, i, to.x, to.y - 126 * big, {layer: blown < 3 ? 'top' : 'under', alpha}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('rime', 7, 3, to.x, to.y, {layer: 'under', alpha}); for (let n = 0; n < 9; n++) pillar(n, 3, alpha); hoop(2, alpha);
    if (blown >= 0) { draw(`lance-${angle}`, 0.5, to.x, heart, {layer: 'top', flip, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'under', alpha}); }
    return true;
  }

  const frost = tick < 28 ? Math.floor((tick - 8) / 5) : blown < 22 ? 3 : 4 + Math.floor((blown - 22) / 7);
  if (tick >= 8 && frost < 7) still('rime', 7, frost, to.x, to.y, {layer: 'under'});
  // 0-2 it rises, 3-4 stands and glints, 5 white from the blow, 6-9 falls to pieces, those by the lance first.
  for (let n = 0; n < 9; n++) {
    const age = tick - 14 - n * 3.4, over = blown - 3 - (n % 5) * 1.6; if (age < 0) continue;
    const i = over >= 0 ? 6 + Math.floor(over / 5.4) : blown >= 0 ? 5 : age < 9 ? Math.floor(age / 3) : (tick + n * 7) % 26 < 5 ? 4 : 3;
    if (i < 10) pillar(n, i);
  }
  if (tick >= 46 && blown < 13) hoop(tick < 54 ? Math.floor((tick - 46) / 4) : blown < 3 ? 2 : 3 + Math.floor((blown - 3) / 5));

  // The wing on its back: 0-3 opens, 4-5 is open, 6 frozen white, 7 folds up; what is left of it is the lance.
  if (tick >= 26 && tick < 69) {
    const i = tick < 42 ? Math.floor((tick - 26) / 4) : tick < 55 ? 4 : tick < 63 ? 6 : 7, tall = size * 1.02, shake = i === 6 ? (tick % 4 < 2 ? 1.5 : -1.5) * size : 0;
    still('wing', 8, i, from.x - flip * (from.width * 0.12 + 130 * tall) + shake, chest - (8 + 100) * tall, {layer: 'under', flip, scale: tall});
  }
  if (blown >= 0 && blown < 27) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.7), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});
  // The lance: it forms over the back, draws back, runs to the foe and on through it. While the hit has not come it trembles there.
  if (tick >= 63 && blown < 9) {
    const born = clamp((tick - 63) / 6), pull = 26 * Math.sin(Math.PI * clamp((tick - 67) / 9)) * size, run = clamp((tick - 75) / 11) ** 2, hold = waits ? 0.7 : 1;
    const start = {x: from.x - flip * 14 * size, y: chest - 56 * size}, goal = {x: to.x - ux * 62 * big, y: heart - uy * 62 * big}, on = blown >= 0 ? (18 + 62 * (1 - (1 - clamp(blown / 9)) ** 2)) * big : 0, shiver = waits ? (tick % 4 < 2 ? 1.6 : -1.6) * size : 0;
    const x = mix(start.x, goal.x, run * hold) + ux * (on - pull) - uy * shiver, y = mix(start.y, goal.y, run * hold) + uy * (on - pull) + ux * shiver;
    draw(`lance-${angle}`, 0.5, x, y, {layer: 'top', flip, scale: mix(size, big, run) * (0.4 + 0.66 * born)});
  }

  for (let i = 0; i < 46; i++) { // frost that gathers in the wing, chips along the lance's way, then the gaol as shards
    const kind = i < 10 ? 0 : i < 18 ? 1 : 2, age = kind === 0 ? tick - 52 - (i % 5) * 2.4 : kind === 1 ? tick - 76 - (i - 10) * 1.1 : blown - 1 - some(i, 1) * 8, life = [12, 14, 26 + 26 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 4) continue;
    const t = age / life, side = i % 2 ? 1 : -1, i4 = Math.floor(age / 3 + i) % 4, a = some(i, 3) * Math.PI * 2;
    if (kind === 0) still('shard', 4, i4, from.x - flip * 20 * size + Math.cos(a) * 96 * (1 - t) * size, chest - 56 * size + Math.sin(a) * 80 * (1 - t) * size, {layer: 'top', flip: side, scale: size * 0.8});
    else if (kind === 1) { const k = (i - 9) / 10, off = side * (8 + 26 * t) * size; still('shard', 4, i4, mix(from.x, to.x, k) - uy * off, mix(chest - 40 * size, heart, k) + ux * off + 30 * t * t * size, {layer: 'top', flip: side, scale: size * (1 - 0.5 * t)}); }
    else {
      const x = to.x + side * (30 + 130 * some(i, 4) * (1 - (1 - t) ** 1.8)) * big, y = to.y + ((some(i, 5) - 0.5) * 60 - (50 + 120 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * t))) * big;
      still('shard', 4, i4, x, y, {layer: i % 4 && Math.abs(x - to.x) > 46 * big ? 'top' : 'under', flip: side, scale: big * (1.5 - 0.7 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...ICE_GAOL, draw: drawIceGaol});
