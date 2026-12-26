// 霜紋蒼焰 of the frost-mark wolf (MA15, move 183). A snowflake as wide as a room opens on the floor, the mark of its shoulder
// for a heart. At its six points cold fire lights, one after the other; the fires run in along the arms and stand up behind
// the foe as a lotus of ice-blue flame, which opens, blazes white and goes out petal by petal.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `frost-lotus`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const FROST_LOTUS = Object.freeze({pack: 'frost-lotus', strike: 86, lands: [107, 94, 0.36], latest: 112, ticks: 166, after: 64, leave: 132});

export function drawFrostLotus(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FROST_LOTUS;
  if (!parts.ready(pack) || tick < 0 || since >= FROST_LOTUS.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - FROST_LOTUS.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const floor = to.y - 8 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('flake', 8, 3, to.x, floor, {layer: 'under', alpha}); still('lotus-back', 15, blown < 0 ? 6 : 9, to.x, floor, {layer: 'under', alpha}); still('lotus-front', 15, blown < 0 ? 6 : 9, to.x, floor, {layer: 'top', alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The snowflake: 0-2 opens, 3-4 glitters, 5-7 breaks.
  if (tick >= 11 && blown < 26) still('flake', 8, tick < 26 ? Math.floor((tick - 11) / 5) : blown < 8 ? 3 + (Math.floor(tick / 6) % 3 === 0 ? 1 : 0) : 5 + Math.floor((blown - 8) / 6), to.x, floor, {layer: 'under', scale: big * 1.06});
  // Six fires light at its points and run in; each leaves a few small flames behind on its arm.
  for (let n = 0; n < 6; n++) {
    const a = (n * 60 - 90 + 30) * Math.PI / 180 * flip, lit = tick - 25 - n * 2.6, run = clamp((tick - 46 - n * 0.8) / 14), r = 146 * (1 - run * run) * big * 1.06; if (lit < 0 || run >= 1) continue;
    const at = q => [to.x + Math.cos(a) * q, floor + Math.sin(a) * q * 0.6], look = Math.sin(a) > 0.1 ? 'top' : 'under';
    for (let j = 1; j < 4; j++) if (run > 0.08) { const [x, y] = at(Math.min(146 * big * 1.06, r + j * 19 * big)); still('fire', 4, Math.floor(tick / 3 + j + n) % 4, x, y, {layer: look, flip: j % 2 ? 1 : -1, scale: big * (0.72 - 0.16 * j)}); }
    const [x, y] = at(r); still('fire', 4, Math.floor(tick / 3 + n) % 4, x, y, {layer: look, flip: n % 2 ? 1 : -1, scale: big * (lit < 4 ? 0.5 + 0.18 * lit : 1.06)});
  }
  // The lotus: 0-2 a bud, 3-5 opens, 6-8 burns, 9-10 blazes, 11-14 goes out.
  if (tick >= 57 && blown < 30) {
    const i = tick < 66 ? Math.floor((tick - 57) / 3) : tick < 77 ? 3 + Math.floor((tick - 66) / 3.67) : blown < -2 || since == null && tick >= FROST_LOTUS.strike ? 6 + Math.floor(tick / 4) % 3 : blown < 9 ? 9 + Math.floor(tick / 3) % 2 : 11 + Math.floor((blown - 9) / 5.3);
    const grow = big * (tick < 66 ? 0.8 + 0.022 * (tick - 57) : 1) * (blown > -2 && blown < 6 && since != null ? 1.1 : 1) * 1.04, shake = blown >= 0 && blown < 7 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still('lotus-back', 15, i, to.x + shake, floor, {layer: 'under', scale: grow}); still('lotus-front', 15, i, to.x + shake, floor + 6 * big, {layer: 'top', scale: grow});
  }
  if (blown >= 0 && blown < 29) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.35 : 1.12)});

  for (let i = 0; i < 46; i++) { // embers that rise from the fires and the petals; then flames and ice thrown out
    const early = i < 18, age = early ? (tick - 34 - i * 2.9) % (tick >= FROST_LOTUS.strike ? 24 : 1e9) : blown - some(i, 1) * 9, life = early ? 24 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early || i % 3 ? 'ember' : 'shard', a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 1.9, wide = early ? (tick < 60 ? 130 : 96) : 0;
    const x = to.x + (early ? Math.cos(a) * wide + 7 * Math.sin(age / 4 + i) : side * (34 + 122 * some(i, 4) * out)) * big;
    const y = early ? floor + (Math.sin(a) * wide * 0.4 - (tick < 60 ? 14 : 60 * some(i, 5)) - 92 * smooth(t)) * big : clip === 'shard' ? heart + ((some(i, 5) - 0.8) * 120 * out + 96 * t * t) * big : heart + ((some(i, 5) - 0.4) * 90 - 84 * t) * big;
    still(clip, 4, clip === 'ember' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, x, y, {layer: early || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (early ? 1.1 : 1.3)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FROST_LOTUS, draw: drawFrostLotus});
