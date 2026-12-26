// 碎晶投石 of the crystal gravel soldier (GR15). The floor cracks beside it and it pulls out a rock full of amber and cyan
// crystals, bigger than itself; it holds it high over its head and throws it in an arc. On the foe the rock goes to
// splinters and opens into a crystal flower as big as a house.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `crystal-bloom`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CRYSTAL_BLOOM = Object.freeze({pack: 'crystal-bloom', strike: 86, lands: [85, 77, 0.38], latest: 112, ticks: 170, after: 72, leave: 132});

const THROWN = 70, CUTS = [-26, 6, 34]; // where the floor is under the middle of the rock while it comes out

export function drawCrystalBloom(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CRYSTAL_BLOOM;
  if (!parts.ready(pack) || tick < 0 || since >= CRYSTAL_BLOOM.after) return false;
  const {size, heart, flip, uy} = layout(show), blown = since ?? Math.min(tick - CRYSTAL_BLOOM.strike, -0.01), near = size * clamp(Math.max(to.height / 100, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const pit = {x: from.x + (uy > 0.4 ? -flip : flip) * (from.width * 0.4 + 34 * size), y: from.y + 4 * size}, held = {x: from.x, y: from.y - from.height - 40 * size}, crown = to.y - to.height * 0.86 - 16 * size, root = to.y - 8 * near;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('boulder', 11, 3, held.x, held.y, {layer: 'under', flip, alpha}); else { still('bloom', 13, 5, to.x, root, {layer: 'under', scale: near, alpha}); still('sepal', 13, 5, to.x, root + 14 * near, {layer: 'top', scale: near, alpha}); }
    return true;
  }

  if (tick >= 10 && blown < 14) still('hole', 6, tick < 18 ? Math.floor((tick - 10) / 4) : blown < 0 ? 2 : 3 + Math.floor(blown / 4.7), pit.x, pit.y, {layer: 'under', flip});
  if (tick >= 18 && blown < 1) {
    if (tick < 36) { // jerked out of the floor in three pulls
      const i = Math.floor((tick - 18) / 6), pull = (tick - 18) % 6;
      still('boulder', 11, i, pit.x + (pull < 3 ? (tick % 2 ? 1.6 : -1.6) : 0) * size, pit.y - CUTS[i] * size - (pull < 2 ? 0 : 3 * size), {layer: 'top', flip});
    } else {
      const up = smooth((tick - 36) / 14), t = clamp((tick - THROWN) / (CRYSTAL_BLOOM.strike - THROWN)), heavy = tick >= 50 && tick < 64 ? Math.sin((tick - 50) / 2.2) * 1.6 * size : 0, wind = smooth((tick - 62) / 6) * (1 - smooth((tick - THROWN) / 4));
      const x0 = mix(pit.x, held.x, up) - flip * 9 * wind * size, y0 = mix(pit.y - 38 * size, held.y, up) - 16 * Math.sin(Math.PI * up) * size + heavy + 7 * wind * size;
      const x = mix(x0, to.x, t), y = mix(y0, crown, t) - (46 * size + 0.08 * Math.abs(to.x - from.x)) * Math.sin(Math.PI * t) - (t >= 1 ? 7 * size * Math.abs(Math.sin((tick - 86) / 5)) : 0);
      if (t > 0 && t < 1) for (let n = 1; n < 6; n++) { // gravel and splinters in its wake
        const q = t - n * 0.075; if (q <= 0) continue;
        still(n % 2 ? 'stone' : 'shard', n % 2 ? 4 : 8, n % 2 ? tick % 4 : (tick + n * 3) % 8, mix(x0, to.x, q), mix(y0, crown, q) - (46 * size + 0.08 * Math.abs(to.x - from.x)) * Math.sin(Math.PI * q) + (some(n, 5) - 0.5) * 50 * size, {layer: 'under', flip, scale: size * (1.3 - n * 0.12)});
      }
      still('boulder', 11, 3 + (tick < THROWN ? 0 : Math.floor((tick - THROWN) / 2.4) % 8), x, y, {layer: tick >= CRYSTAL_BLOOM.strike ? 'under' : uy < -0.5 && t <= 0 ? 'under' : 'top', flip, scale: size * (1 + 0.06 * up)});
    }
  }

  if (blown >= 0 && blown < 30) still('dust', 6, Math.floor(blown / 5), to.x, to.y + 4 * near, {layer: 'under', scale: near * 1.05});
  // 0-3 opens, 4-7 light runs over it, 8-12 breaks.
  if (blown >= 1 && blown < 58) {
    const i = blown < 11 ? Math.floor((blown - 1) / 2.5) : blown < 34 ? (blown < 14 || blown >= 30 ? 7 : 4 + Math.floor((blown - 14) / 4)) : 8 + Math.floor((blown - 34) / 4.8);
    still('bloom', 13, i, to.x, root, {layer: 'under', flip, scale: near * 1.08}); still('sepal', 13, i, to.x, root + 15 * near, {layer: 'top', flip, scale: near * 1.08});
  }
  if (blown >= 0 && blown < 17) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: near * (blown < 4 ? 1.2 : 1)});

  for (let i = 0; i < 46; i++) { // earth from the pit; splinters and gravel from the blow; splinters as the flower breaks
    const kind = i < 12 ? 0 : i < 32 ? 1 : 2, age = kind === 0 ? tick - 18 - Math.floor(i / 4) * 6 : kind === 1 ? blown - some(i, 1) * 3 : blown - 34 - some(i, 1) * 10, life = kind === 0 ? 20 : kind === 1 ? 30 + 14 * some(i, 2) : 24; if (age < 0 || age >= life || !kind && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = kind === 0 && i % 3 || kind === 1 && i % 3 === 0 ? 'stone' : 'shard', s = kind ? near : size, base = kind === 0 ? pit : to;
    const x = base.x + side * (kind === 0 ? 22 + 50 * some(i, 3) : 16 + 130 * some(i, 3)) * (kind === 2 ? 0.7 + 0.3 * t : 1 - (1 - t) ** 1.7) * s;
    const y = kind === 2 ? root - (30 + 110 * some(i, 5) * (1 - 0.6 * some(i, 3))) * (1 - t * t) * s : base.y + ((some(i, 4) - 0.4) * 40 - (kind ? 60 + 100 * some(i, 5) : 40 + 46 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t))) * s;
    still(clip, clip === 'stone' ? 4 : 8, clip === 'stone' ? Math.floor(age / 3 + i) % 4 : (i % 4 < 2 ? 0 : 4) + Math.floor(age / 3 + i) % 4, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: s * (1.1 - 0.5 * t)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CRYSTAL_BLOOM, draw: drawCrystalBloom});
