// 煌角貫天 of the green-gold horned beetle (AW01, move 319). Golden leaves run in a line over the floor to the foe. Behind it the
// floor breaks open, and a giant golden horn with green shell plates on its back comes out point first, trembles, heaves
// itself up, and shoots round over the foe like a moon that rises. Leaves rain down, and the horn sinks as gold dust.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The leaves run in any direction (pack
// `crescent-horn`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CRESCENT_HORN = Object.freeze({pack: 'crescent-horn', strike: 86, lands: [107], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawCrescentHorn(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CRESCENT_HORN;
  if (!parts.ready(pack) || tick < 0 || since >= CRESCENT_HORN.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - CRESCENT_HORN.strike, -0.01), waits = since == null && tick >= CRESCENT_HORN.strike, big = size * clamp(Math.max(to.height / 104, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // Its root is on the far side of the foe, its point comes back over it.
  const back = to.y - 12 * big, root = to.x + flip * 100 * big, body = back - 90 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('horn', 16, blown < 0 ? 4 : 9, to.x, body, {layer: 'under', flip: -flip, alpha}); still('mound', 7, 2, root, back, {layer: 'under', flip: -flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  for (let i = 0; i < 18; i++) { // the leaves run in one line, hop after hop, and into the crack
    const age = tick - 8 - i * 1.7, life = 27; if (age < 0 || age >= life) continue;
    const t = age / life, k = smooth(t) * 0.7 + t * 0.3, hop = Math.abs(Math.sin(age / 4.4 + i)) * 15 * size;
    still('leaf', 6, Math.floor(age / 2.4 + i) % 6, mix(from.x, root, k), mix(from.y, back, k) - hop - 3 * size + (some(i, 1) - 0.5) * 12 * size, {layer: 'under', flip: i % 2 ? 1 : -1, scale: size * (0.95 + 0.4 * some(i, 2))});
  }

  // 0-1 the point, 2-3 trembles, 4-5 a hook, 6-7 shoots up, 8 white hot, 9-10 stands, 11-15 sinks as dust.
  if (tick >= 42 && blown < 50) {
    const i = tick < 50 ? Math.floor((tick - 42) / 4) : tick < 64 ? 2 + Math.floor(tick / 4) % 2 : waits || blown < -4 ? 4 + Math.floor(tick / 4) % 2 : blown < -1.5 ? 6 : blown < 1 ? 7 : blown < 5 ? 8 : blown < 24 ? 9 + Math.floor(blown / 5) % 2 : 11 + Math.floor((blown - 24) / 5.3);
    const shake = tick < 50 || tick >= 62 && tick < 68 || (waits || tick > 74) && blown < 0 || blown >= 0 && blown < 7 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still('horn', 16, i, to.x + shake, body + Math.max(0, blown - 24) * 0.7 * big, {layer: 'under', flip: -flip, scale: big * (blown >= 1 && blown < 5 ? 1.05 : 1)});
  }
  if (tick >= 37 && blown < 44) still('mound', 7, tick < 42 ? 0 : tick < 48 ? 1 : blown < 30 ? 2 + Math.floor(tick / 6) % 2 * (blown < 0 ? 1 : 0) : 4 + Math.floor((blown - 30) / 4.7), root, back, {layer: 'under', flip: -flip, scale: big * (blown > -4 ? 1.15 : 1)});
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.3 : 1)});

  for (let i = 0; i < 54; i++) { // leaves blown out of the crack; leaves that rain after the blow; the dust of the horn
    const kind = i < 14 ? 0 : i < 36 ? 1 : 2, age = kind === 0 ? tick - 41 - (i % 7) * 1.2 - (i > 6 ? 22 : 0) : kind === 1 ? blown - some(i, 1) * 12 : blown - 22 - some(i, 1) * 22, life = [22, 40 + 14 * some(i, 2), 20][kind]; if (age < 0 || age >= life || !kind && blown > 0 || since > 0 && kind && blown - age + life > CRESCENT_HORN.after + 6) continue;
    const t = age / life, side = i % 2 ? 1 : -1;
    if (kind === 2) { const a = (0.8 + 1.1 * some(i, 3)) * Math.PI, x = -flip * Math.cos(a) * 124, y = Math.sin(a) * 124 - 76; still('dust', 4, Math.min(3, Math.floor(t * 4)), to.x + (x + side * 9 * t) * big, back + Math.min(0, y + 40 * t) * big, {layer: 'under', scale: big * 1.3}); continue; }
    const x = kind ? to.x + (side * (44 + 116 * some(i, 3)) * (0.3 + 0.7 * (1 - (1 - t) ** 3)) + 9 * Math.sin(age / 6 + i)) * big : root + side * (14 + 62 * some(i, 3)) * t * big;
    const y = kind ? heart - (150 * Math.sin(Math.PI * Math.min(1, 0.1 + 0.62 * t)) * (0.5 + 0.8 * some(i, 4)) - 90 * t * t) * big : back - (8 + (40 + 50 * some(i, 4)) * Math.sin(Math.PI * t)) * big;
    still('leaf', 6, Math.floor(age / 3 + i) % 6, x, y, {layer: i % 3 ? 'under' : 'top', flip: side, scale: big * (0.8 + 0.5 * some(i, 5)), alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CRESCENT_HORN, draw: drawCrescentHorn});
