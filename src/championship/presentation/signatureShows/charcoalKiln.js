// 灰燼焚霧 of the ash dragon (GR14). Ash falls and heaps up behind the foe into a kiln of charred blocks, as big as a house, the
// foe before its mouth. Its cracks glow red, then flames stand on it like the fins of its master; it turns white and bursts
// from inside: the blocks fly apart, and a cloud of ash rolls out with a hole where the foe stands.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `charcoal-kiln`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const CHARCOAL_KILN = Object.freeze({pack: 'charcoal-kiln', strike: 86, lands: [85, 75, 0.37], latest: 112, ticks: 166, after: 66, leave: 132});

export function drawCharcoalKiln(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CHARCOAL_KILN;
  if (!parts.ready(pack) || tick < 0 || since >= CHARCOAL_KILN.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - CHARCOAL_KILN.strike, -0.01), big = size * clamp(Math.max(to.height / 100, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const back = to.y - 14 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('kiln', 19, blown < 0 ? 6 : 11, to.x, back, {layer: 'under', alpha}); still('rim', 10, 4, to.x, to.y + 10 * big, {layer: 'top', alpha}); if (blown >= 0) still('cloud', 8, 4, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-1 a heap, 2-3 the kiln, 4 cold, 5-7 red, 8-10 orange, 11-12 white, 13-18 flies apart.
  if (tick >= 16 && blown < 25) {
    const i = tick < 40 ? Math.floor((tick - 16) / 6) : tick < 46 ? 4 : tick < 62 ? 5 + Math.floor(tick / 5) % 3 : blown < -9 ? 8 + Math.floor(tick / 4) % 3 : blown < 1 ? 11 + Math.floor(tick / 3) % 2 : 13 + Math.floor((blown - 1) / 4);
    const shake = tick >= 34 && tick < 41 ? 1.4 : tick >= 70 && blown < 1 ? 1 + 1.6 * clamp((tick - 70) / 14) : 0, swell = blown < 1 ? 0.07 * clamp((tick - 76) / 9) ** 2 : 0.07;
    still('kiln', 19, i, to.x + (tick % 4 < 2 ? shake : -shake) * big, back, {layer: 'under', flip, scale: big * (1.02 + swell)});
  }
  if (tick >= 22 && blown < 18) still('rim', 10, tick < 37 ? Math.floor((tick - 22) / 5) : tick < 48 ? 3 : blown < 2 ? (tick < 62 ? 4 : 5) : 6 + Math.floor((blown - 2) / 4), to.x, to.y + 11 * big, {layer: 'top', flip});
  if (blown >= 0 && blown < 20) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3.2), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.06)});
  if (blown >= 6 && blown < 48) still('cloud', 8, blown < 14 ? Math.floor((blown - 6) / 4) : 2 + Math.floor((blown - 14) / 5.7), to.x, heart - 5 * big - Math.max(0, blown - 14) * 0.4 * big, {layer: 'top', flip, scale: big * 1.08});

  for (let i = 0; i < 26; i++) { // ash that falls on the heap
    const age = tick - 8 - i * 1.3, life = 26; if (age < 0 || age >= life || blown > 0) continue;
    const t = age / life, u = some(i, 3) * 2 - 1, land = back - 100 * (1 - u * u) * clamp((tick - 20) / 24) * big;
    still('flake', 4, Math.floor(age / 4 + i) % 4, to.x + (u * 86 + 9 * Math.sin(age / 5 + i)) * big, land - 150 * (1 - t) * big, {layer: i % 4 ? 'under' : 'top', flip: i % 2 ? 1 : -1, scale: big * (0.9 + 0.5 * some(i, 4))});
  }
  for (let i = 0; i < 40; i++) { // sparks from the chimney and the cracks; then blocks, sparks and ash out of the blast
    const early = i < 14, age = early ? tick - 46 - i * 2.8 : blown - some(i, 1) * 5, life = early ? 22 : 30 + 26 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early ? 'ember' : ['lump', 'ember', 'flake'][i % 3];
    const x = to.x + side * (early ? 8 + 90 * some(i, 3) ** 2 : 20 + 134 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big;
    const y = early ? back - (150 - 90 * some(i, 3) ** 2 + 60 * t) * big : clip === 'flake' ? heart - (60 * some(i, 5) + 20 - 70 * t) * big : to.y + ((some(i, 4) - 0.4) * 44 - (70 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.18 + 0.84 * t))) * big;
    still(clip, 4, clip === 'ember' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, x, y, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (clip === 'lump' ? 1.25 - 0.7 * t : 1.15 - 0.4 * t)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CHARCOAL_KILN, draw: drawCharcoalKiln});
