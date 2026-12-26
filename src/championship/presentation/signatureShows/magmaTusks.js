// 岩牙熔石 of the crag-tusk ogre (MA10, move 172). The floor breaks open under the foe and glows; out of it comes a demon's lower
// jaw, the foe standing in it, with two tusks of rock as tall as a house. Lava fills their cracks until they are white; they
// hook inwards and lava shoots up between them. Then the rock goes dark and breaks to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `magma-tusks`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const MAGMA_TUSKS = Object.freeze({pack: 'magma-tusks', strike: 86, lands: [85, 76, 0.25], latest: 112, ticks: 166, after: 64, leave: 132});

export function drawMagmaTusks(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = MAGMA_TUSKS;
  if (!parts.ready(pack) || tick < 0 || since >= MAGMA_TUSKS.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - MAGMA_TUSKS.strike, -0.01), waits = since == null && tick >= MAGMA_TUSKS.strike, big = size * clamp(Math.max(to.height / 104, to.width / 104) / size, 0.8, 1.35);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const base = to.y - 12 * big; // the middle of the jaw on the floor

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pit', 8, 3, to.x, base, {layer: 'under', alpha}); if (blown >= 0) still('spout', 9, 3, to.x, base, {layer: 'under', alpha});
    still('jaw-b', 13, blown < 0 ? 3 : 7, to.x, base, {layer: 'under', alpha}); still('jaw-f', 13, blown < 0 ? 3 : 7, to.x, base, {layer: 'top', alpha});
    return true;
  }

  // The pit: 0-1 cracks, 2-4 lava, 5 cools, 6-7 goes.
  if (tick >= 10 && blown < 44) still('pit', 8, tick < 22 ? Math.floor((tick - 10) / 6) : blown < 14 ? (blown > -16 ? 3 + Math.floor(tick / 3) % 2 : 2 + Math.floor(tick / 7) % 2) : blown < 32 ? 5 : 6 + Math.floor((blown - 32) / 6), to.x, base, {layer: 'under'});
  // Lava between the tusks: it simmers up before the blow, then shoots.
  if (tick >= 66 && blown < 0) still('spout', 9, Math.floor(tick / 3) % 2 ? 7 : 6, to.x, base + 2 * big, {layer: 'under', scale: big * (0.34 + 0.16 * clamp((tick - 66) / 18) + (waits ? 0.08 : 0))});
  if (blown >= 0 && blown < 30) still('spout', 9, blown < 2 ? 0 : blown < 4 ? 1 : blown < 18 ? 2 + Math.floor(tick / 3) % 4 : 6 + Math.floor((blown - 18) / 4), to.x, base + 2 * big, {layer: 'under', scale: big * 1.14});
  // The jaw: 0-2 comes up, 3-4 stands, 5 white hot, 6 hooks in, 7-8 cools, 9-12 to pieces.
  if (tick >= 26 && blown < 42) {
    const i = tick < 41 ? Math.floor((tick - 26) / 5) : blown < -22 ? 3 : blown < -11 ? 3 + Math.floor(tick / 4) % 2 : waits ? 4 + Math.floor(tick / 3) % 2 : blown < -1.5 ? 5 : blown < 8 ? 6 : blown < 14 ? 7 : blown < 22 ? 8 : 9 + Math.floor((blown - 22) / 5);
    const shake = tick < 41 || blown > -11 && blown < 9 ? (tick % 4 < 2 ? 1.6 : -1.6) * big * (blown >= 0 ? 1.4 : 1) : 0;
    still('jaw-b', 13, i, to.x + shake, base, {layer: 'under'}); still('jaw-f', 13, i, to.x + shake, base, {layer: 'top'});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.3 : 1.06)});

  for (let i = 0; i < 46; i++) { // sparks and stones out of the pit; then drops of lava, stones and sparks
    const early = i < 16, age = early ? tick - 14 - i * 4 : blown - some(i, 1) * 9, life = early ? 22 : 28 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early ? (i % 3 ? 'ember' : 'lump') : ['drop', 'lump', 'ember'][i % 3], x = side * (early ? 20 + 80 * some(i, 3) + 14 * t : 40 + 126 * some(i, 3) * (1 - (1 - t) ** 1.7));
    const y = (some(i, 4) - 0.5) * 40 - (early ? 40 + 50 * some(i, 5) : 70 + 130 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t));
    still(clip, 4, clip === 'lump' ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), to.x + x * big, to.y + y * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (early ? 0.9 : clip === 'lump' ? 1.2 - 0.5 * t : 1.2), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...MAGMA_TUSKS, draw: drawMagmaTusks});
