// 九尾神火 of the divine-flame nine-tailed fox (MA18, move 191). Nine paper lanterns with a fox's face light up one after the
// other round the foe and circle it. All at once they go out; from the dark behind the foe a fan of nine tails of fire opens,
// draws together and is wound into one burning pillar, higher than a house.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `nine-lanterns`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const NINE_LANTERNS = Object.freeze({pack: 'nine-lanterns', strike: 86, lands: [85, 72, 0.41], latest: 112, ticks: 168, after: 66, leave: 132});

const DARK = 56, FAN = 60; // the lanterns go out, the tails come

export function drawNineLanterns(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = NINE_LANTERNS;
  if (!parts.ready(pack) || tick < 0 || since >= NINE_LANTERNS.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - NINE_LANTERNS.strike, -0.01), waits = since == null && tick >= NINE_LANTERNS.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const root = to.y - 112 * big; // the tails' pivot is 100 above their root, which is a step behind the foe
  const ring = (i, turn, wide = 1) => { const a = i / 9 * Math.PI * 2 + turn; return {x: to.x + Math.cos(a) * 134 * wide * big, y: to.y - (54 - Math.sin(a) * 60 * wide) * big, layer: Math.sin(a) > 0.1 ? 'top' : 'under'}; };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('tails', 18, blown < 0 ? 4 : 10, to.x, root, {layer: 'under', alpha});
    for (let i = 0; i < 9; i++) { const at = ring(i, -0.52); still('lantern', 11, blown < 0 ? 3 : 0, at.x, at.y, {layer: at.layer, scale: big * 0.8, alpha}); }
    return true;
  }

  // The tails: 0-3 the fan opens, 4-6 it sways, 7-8 it draws together, 9-12 the pillar, 13-17 it thins out.
  if (tick >= FAN && blown < 40) {
    const i = blown < 0 ? (tick < FAN + 9 ? Math.floor((tick - FAN) / 3) : waits || blown < -5 ? 4 + Math.floor(tick / 4) % 3 : blown < -2 ? 7 : 8) : blown < 20 ? 9 + Math.floor(blown / 2.5) % 4 : 13 + Math.floor((blown - 20) / 4);
    const shake = waits || blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0, bang = blown >= 0 && blown < 3 ? 1.12 : blown >= 0 && blown < 7 ? 1.05 : 1;
    still('tails', 18, i, to.x + shake, to.y - 12 * big - 100 * big * bang, {layer: 'under', scale: big * bang});
  }
  // The fire on the floor: 0-1 catches, 2-4 burns, 5-8 dies.
  const floor = blown < 24 ? (tick < FAN + 6 ? Math.floor((tick - FAN + 4) / 5) : 2 + Math.floor(tick / 4) % 3) : 5 + Math.floor((blown - 24) / 5);
  if (tick >= FAN - 4 && floor < 9) still('hearth', 9, floor, to.x, to.y - 6 * big, {layer: 'under', scale: big * 1.08});

  // Nine lanterns: each lights up in its turn, they circle faster and faster, go out together and sink.
  const turn = -Math.PI / 2 + 0.016 * tick + 1.5 * smooth((tick - 32) / 28) ** 1.4;
  for (let i = 0; i < 9; i++) {
    const age = tick - 9 - i * 3, gone = tick - DARK; if (age < 0 || gone >= 14) continue;
    const at = ring(i, turn, 1.12 - 0.2 * smooth((tick - 36) / 26)), j = gone >= 0 ? 7 + Math.min(3, Math.floor(gone / 3)) : age < 4 ? 0 : age < 7 ? 1 : age < 10 ? 2 : 3 + Math.floor(tick / 5 + i) % 4;
    const bob = 4 * Math.sin(tick * 0.13 + i * 1.7) * big, sink = gone > 6 ? (gone - 6) ** 1.6 * 0.9 * big : 0;
    still('lantern', 11, j, at.x, at.y + bob + sink - (age < 5 ? (5 - age) * 3 : 0) * big, {layer: at.layer, scale: big * (age < 3 ? 0.62 + age * 0.08 : 0.86), alpha: gone > 10 ? (14 - gone) / 4 : 1});
  }

  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 0.88});

  for (let i = 0; i < 44; i++) { // fire that leaves the lanterns for the root of the tails; then what the pillar throws out
    const early = i < 18, age = early ? tick - DARK - (i % 9) * 0.6 - (i > 8 ? 4 : 0) : blown - some(i, 1) * 24, life = early ? 15 : 24 + 16 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, fire = i % 3 !== 1, count = fire ? 5 : 4, j = early ? 1 + Math.floor(tick / 3 + i) % 2 : Math.min(count - 1, Math.floor(t * count));
    if (early) {
      const a = ring(i % 9, turn, 0.92), k = t * t; still(fire ? 'flame' : 'ember', count, j, a.x + (to.x - a.x) * k, a.y + (to.y - 14 * big - a.y) * k - 20 * Math.sin(Math.PI * t) * big, {layer: a.layer, flip: side, scale: big * (1.1 - 0.4 * t)});
    } else {
      const out = 1 - (1 - t) ** 1.7, x = to.x + side * (30 + 126 * some(i, 3) * out) * big, y = to.y + ((some(i, 4) - 0.6) * 40 - (30 + 150 * some(i, 5)) * out) * big;
      still(fire ? 'flame' : 'ember', count, j, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (fire ? 1 : 1.2), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...NINE_LANTERNS, draw: drawNineLanterns});
