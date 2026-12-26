// 幻紋落雷 of the rune beast (GR19). A seal as big as a house, its knob the beast's own rolled tail, falls out of the sky and prints
// a spiral on the floor under the foe; light runs along the line ring by ring; violet and cyan thunder falls on it, blows it apart
// and stands up along its lines.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `rune-seal`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const RUNE_SEAL = Object.freeze({pack: 'rune-seal', strike: 86, lands: [85, 82, 0.2], latest: 112, ticks: 168, after: 64, leave: 132});

const PRINT = 42; // the seal meets the floor
const BOLTS = [[0, 0, -10, 1.16, 'under'], [-1, 3, 8, 0.96, 'under'], [1, 6, 10, 1, 'under'], [-0.5, 10, -14, 0.9, 'under']]; // side, after the blow, floor, size

export function drawRuneSeal(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = RUNE_SEAL;
  if (!parts.ready(pack) || tick < 0 || since >= RUNE_SEAL.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - RUNE_SEAL.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('rune', 16, 7, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) still('stamp', 9, 0, to.x, to.y - 6 * big, {layer: 'under', alpha}); else still('bolt', 6, 2, to.x, to.y - 8 * big, {layer: 'under', alpha});
    return true;
  }

  const shake = blown >= 0 && blown < 12 ? (tick % 4 < 2 ? 2 : -2) * (1 - blown / 12) * big : tick >= PRINT && tick < PRINT + 8 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
  if (tick >= 10 && tick < PRINT) still('aim', 3, tick < 16 ? 0 : tick < 22 ? 1 : 1 + Math.floor(tick / 4) % 2, to.x, to.y, {layer: 'under', scale: big * (1.16 - 0.16 * clamp((tick - 10) / 24))});
  // The spiral: 0 printed, 1-6 the light runs outwards, 7-8 lit, 9-10 white with thunder, 11-15 goes to pieces.
  if (tick >= PRINT && blown < 42) still('rune', 16, tick < 56 ? 0 : tick < 80 ? 1 + Math.floor((tick - 56) / 4) : blown < 0 ? 7 + Math.floor(tick / 3) % 2 : blown < 12 ? 9 + Math.floor(blown / 2) % 2 : blown < 24 ? 7 + Math.floor(blown / 3) % 2 : 11 + Math.floor((blown - 24) / 3.6), to.x + shake, to.y + 2 * big, {layer: 'under'});
  // The seal: falls, is pressed flat, stands with its marks lit and draws the thunder down; that blows it to pieces.
  if (tick >= 20 && blown < 16) {
    const fall = clamp((tick - 20) / (PRINT - 20)), hum = tick > 66 && blown < 0 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0, y = to.y + 14 * big - (1 - fall ** 2.6) * 300 * big - clamp(blown / 16) ** 0.7 * 70 * big;
    still('stamp', 9, tick < PRINT ? 0 : tick < PRINT + 4 ? 3 : blown < 0 ? 1 + Math.floor(tick / (tick < 66 ? 5 : 3)) % 2 : 4 + Math.floor(blown / 3.2), to.x + shake + hum, y, {layer: 'under'});
  }
  for (const [side, late, floor, scale, layer] of BOLTS) {
    const age = blown - late + 1; if (age < 0 || age >= 17) continue;
    still('bolt', 6, age < 4 ? Math.floor(age / 2) : 2 + Math.floor((age - 4) / 3.3), to.x + side * Math.max(74 * big, to.width * 0.66), to.y + floor * big, {layer, scale: big * scale, flip: side < 0 ? -1 : 1});
  }
  if (blown >= 0 && blown < 30) {
    const i = blown < 6 ? Math.floor(blown / 3) : blown < 18 ? 2 + Math.floor(blown / 3) % 2 : 4 + Math.floor((blown - 18) / 6);
    still('stand-back', 6, i, to.x + shake, to.y, {layer: 'under'}); still('stand-front', 6, i, to.x + shake, to.y, {layer: 'top'});
  }
  if (blown >= 0 && blown < 17) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 0.98});

  for (let i = 0; i < 46; i++) { // marks thrown up by the seal, sparks along the light, then both with the thunder
    const kind = i < 12 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - PRINT - some(i, 1) * 3 : kind === 1 ? tick - 58 - (i - 12) * 3.2 : blown - some(i, 1) * 14, life = [22, 12, 24 + 22 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, mark = kind === 0 || kind === 2 && i % 3 === 0, alpha = t > 0.86 ? (1 - t) / 0.14 : 1;
    const out = kind === 1 ? 24 + 11 * (i - 12) : kind === 0 ? 74 + 60 * t : 24 + 120 * some(i, 4) * (1 - (1 - t) ** 1.7), rise = kind === 1 ? 26 * t : (kind ? 70 + 110 * some(i, 5) : 34 + 40 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t));
    still(mark ? 'glyph' : 'spark', 4, mark ? Math.floor(age / 3 + i) % 4 : Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * out * big, to.y + (Math.sin(a) * out * 0.44 - rise) * big, {layer: Math.sin(a) < 0 ? 'under' : 'top', flip: side, alpha});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...RUNE_SEAL, draw: drawRuneSeal});
