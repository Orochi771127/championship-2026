// 裂焰三爪 of the split-flame dragon (GR12). It rakes the floor: three gashes glow under the foe. Out of each comes a burning
// claw as tall as a house; they stand round the foe, turn white, and close on it. Then they break into embers.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `flame-talon`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const FLAME_TALON = Object.freeze({pack: 'flame-talon', strike: 86, latest: 112, ticks: 164, after: 62, leave: 132});

const TALONS = [[-1, -4, 34, 'top'], [1, -4, 42, 'top'], [-0.25, -30, 50, 'under']]; // side, floor, the tick it comes, before or behind

export function drawFlameTalon(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FLAME_TALON;
  if (!parts.ready(pack) || tick < 0 || since >= FLAME_TALON.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - FLAME_TALON.strike, -0.01), waits = since == null && tick >= FLAME_TALON.strike, big = size * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const wide = Math.max(76 * big, to.width * 0.5 + 34 * big);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('crack', 10, 4, to.x, to.y, {layer: 'under', alpha}); for (const side of [-1, 1]) still('talon', 12, 3, to.x + side * wide, to.y, {layer: 'under', flip: -side, alpha}); if (blown >= 0) still('gash', 6, 3, to.x, heart, {layer: 'top', flip, alpha});
    return true;
  }

  if (tick >= 12 && blown < 34) still('crack', 10, tick < 27 ? Math.floor((tick - 12) / 5) : blown < 10 ? 3 + Math.floor(tick / 5) % 3 : 6 + Math.floor((blown - 10) / 6), to.x, to.y + 2 * big, {layer: 'under', flip, scale: big * 1.15});
  const close = blown < -10 ? -0.1 * smooth((tick - 62) / 14) : blown < 0 ? -0.1 + 0.62 * clamp((blown + 10) / 10) ** 3 : 0.52; // they lean back, then in
  for (const [side, down, born, layer] of TALONS) {
    if (tick < born || blown >= 26) continue;
    const age = tick - born, i = age < 12 ? Math.floor(age / 4) : blown < -8 ? 3 + Math.floor(tick / 4) % 3 : blown < 6 ? 6 : 7 + Math.floor((blown - 6) / 4), shake = age < 12 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0;
    still('talon', 12, i, to.x + side * wide * (1 - close * 0.5) + shake, to.y + down * big, {layer: blown >= 0 && blown < 4 ? 'under' : layer, flip: side < 0 ? 1 : -1, scale: big * (side === -0.25 ? 1.12 : 0.98)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.04});
  if (blown >= -2 && blown < 26 && !waits) still('gash', 6, blown < 0 ? 0 : blown < 5 ? 1 : 2 + Math.floor((blown - 5) / 5.3), to.x, heart, {layer: blown < 0 ? 'top' : 'under', flip, scale: big * 1.05});

  for (let i = 0; i < 40; i++) { // flames along the gashes, then all of it as sparks
    const early = i < 16, age = early ? tick - 18 - i * 3.6 : blown - some(i, 1) * 10, life = early ? 22 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early || i % 4 === 0 ? 'flame' : 'ember', count = clip === 'flame' ? 5 : 4;
    const x = to.x + side * (early ? 14 + 62 * some(i, 3) : 14 + 140 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, y = to.y + (some(i, 4) - 0.5) * 36 * big - (early ? 30 * t : (50 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t))) * big;
    still(clip, count, Math.min(count - 1, Math.floor(t * count)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FLAME_TALON, draw: drawFlameTalon});
