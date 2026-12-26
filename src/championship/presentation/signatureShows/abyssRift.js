// 深淵核焰砲 of the abyss-core dragon (MA29, move 284). The floor cracks and tears open to a chasm, only a stump of rock is left
// under the foe; violet light breathes in the depth and small flames climb over the rim. It turns white, and a pillar of violet
// fire with a cyan heart shoots up behind the foe. The fire dies, slabs of rock rain down, the chasm shuts.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `abyss-rift`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const ABYSS_RIFT = Object.freeze({pack: 'abyss-rift', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawAbyssRift(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ABYSS_RIFT;
  if (!parts.ready(pack) || tick < 0 || since >= ABYSS_RIFT.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - ABYSS_RIFT.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y - 24 * big, column = foot - 130 * big; // the fire comes out behind the stump

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('rift', 15, blown < 0 ? 6 : 9, to.x, to.y, {layer: 'under', alpha}); if (blown >= 0) still('pillar', 11, 4, to.x, column, {layer: 'under', alpha});
    return true;
  }

  // 0-4 tears open, 5-8 breathes, 9-10 white hot, 11-14 shuts.
  if (tick >= 10 && blown < 58) {
    const i = tick < 18 ? 0 : tick < 26 ? 1 : tick < 34 ? 2 : tick < 40 ? 3 : tick < 46 ? 4 : blown < -9 ? 5 + [0, 1, 2, 3][Math.floor((tick - 46) / 6) % 4] : blown < 34 ? 9 + Math.floor(tick / 4) % 2 : 11 + Math.floor((blown - 34) / 6);
    const jolt = (tick < 46 ? (tick - 10) % 8 < 4 : blown > -9 && blown < 12) ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0;
    still('rift', 15, i, to.x + jolt, to.y, {layer: 'under'});
  }
  // 0-2 shoots up, 3-6 stands, 7-10 dies.
  if (blown >= 0 && blown < 46) {
    const i = blown < 6 ? Math.floor(blown / 2) : blown < 28 ? 3 + Math.floor(blown / 3) % 4 : 7 + Math.floor((blown - 28) / 4.5);
    still('pillar', 11, i, to.x, column, {layer: 'under', scale: big * (blown < 6 ? 1.1 : 1)});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.05});

  for (let i = 0; i < 9; i++) { // flames that climb over the rim, more and more of them
    const beat = 25, own = (tick + i * 11) % beat, born = 40 + i * 4; if (tick < born || own >= 20 || blown > 30) continue;
    const u = (i / 8 - 0.5) * 2, near = i % 2; still('lick', 5, Math.floor(own / 4), to.x + u * 132 * big, to.y + (near ? 1 : -1) * (46 - 40 * Math.abs(u)) * big, {layer: near && Math.abs(u) > 0.4 ? 'top' : 'under', flip: u < 0 ? -1 : 1, scale: big * (blown > -9 ? 1.25 : 0.95)});
  }
  for (let i = 0; i < 46; i++) { // embers out of the depth; then slabs and embers from the blow
    const early = i < 16, rock = !early && i % 3 === 0, age = early ? (tick - 34 - i * 3) % (since == null && tick > 86 ? 26 : 1e9) : blown - some(i, 1) * 8, life = early ? 26 : 28 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, x = to.x + side * (early ? 40 + 100 * some(i, 3) + 6 * Math.sin(age / 4) : 30 + 140 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big;
    const y = to.y + (early ? 14 - 28 * some(i, 4) - 90 * t : (some(i, 4) - 0.5) * 60 - (rock ? 90 + 90 * some(i, 5) : 60 + 130 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t))) * big;
    still(rock ? 'slab' : 'ember', 4, rock ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (rock ? 0.7 + 0.5 * some(i, 6) : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the roar: nothing moves its body. */
export const show = Object.freeze({...ABYSS_RIFT, draw: drawAbyssRift});
