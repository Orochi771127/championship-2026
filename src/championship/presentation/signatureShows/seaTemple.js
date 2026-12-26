// 海皇焰流砲 of the sea serpent. Round steps with a pool lie under the foe; four columns of water spring up, a gable with the
// serpent's crown closes over them, and the whole temple comes down as water.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `sea-temple`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const SEA_TEMPLE = Object.freeze({pack: 'sea-temple', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const PILLARS = [[-84, -20, 'under', 24], [84, -20, 'under', 29], [-112, 14, 'top', 34], [112, 14, 'top', 39]]; // x, y, layer, when

export function drawSeaTemple(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SEA_TEMPLE;
  if (!parts.ready(pack) || tick < 0 || since >= SEA_TEMPLE.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - SEA_TEMPLE.strike, -0.01), big = size * clamp(Math.max(to.height / 120, to.width / 110) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const top = to.y - 158 * big, falls = clamp((tick - 78) / 8); // the roof lets go just before the blow

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('steps', 10, 3, to.x, to.y, {layer: 'under', alpha});
    if (blown < 0) { for (const [x, y, layer] of PILLARS) still('pillar', 12, 4, to.x + x * big, to.y + y * big, {layer, alpha}); still('roof', 10, 3, to.x, top, {layer: 'top', alpha}); }
    else still('crash', 7, 3, to.x, to.y, {layer: 'top', alpha});
    return true;
  }

  if (tick >= 12 && blown < 34) still('steps', 10, tick < 24 ? Math.floor((tick - 12) / 4) : blown < 14 ? 3 + Math.floor(tick / 4) % 4 : 7 + Math.floor((blown - 14) / 6.7), to.x, to.y, {layer: 'under'});
  for (const [x, y, layer, start] of PILLARS) if (tick >= start && blown < 14) { // 0-3 springs up, 4-7 runs, 8-11 falls in
    const i = tick < start + 12 ? Math.floor((tick - start) / 3) : blown < 0 ? 4 + Math.floor(tick / 3) % 4 : 8 + Math.floor(blown / 3.5); still('pillar', 12, i, to.x + x * big, to.y + y * big, {layer, flip: Math.sign(x)});
  }
  if (tick >= 50 && blown < 0) still('roof', 10, tick < 59 ? Math.floor((tick - 50) / 3) : falls > 0 ? 7 + Math.min(2, Math.floor(falls * 3)) : 3 + Math.floor(tick / 4) % 4, to.x, top + falls * falls * (heart - top) * 0.9, {layer: 'top'});
  if (blown >= 0 && blown < 30) still('crash', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, to.y + 8 * big, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});

  for (let i = 0; i < 38; i++) { // drips from the eaves; then drops, foam, and gold of the crown
    const early = i < 10, age = early ? tick - 60 - i * 2 : blown - some(i, 1) * 6, life = early ? 14 : 28 + 20 * some(i, 2); if (age < 0 || age >= life || early && falls > 0) continue;
    const t = age / life;
    if (early) { still('drop', 4, 1, to.x + (some(i, 3) * 2 - 1) * 118 * big, top + (to.y - top) * t * t, {layer: i % 2 ? 'top' : 'under', flip: 1}); continue; }
    const side = i % 2 ? 1 : -1, way = side * (24 + 130 * some(i, 4) * (1 - (1 - t) ** 1.8)) * big, rise = (90 + 110 * some(i, 5)) * big * Math.sin(Math.PI * Math.min(1, t * 1.06)), kind = i % 6 === 0 ? 'scale' : i % 3 === 0 ? 'foam' : 'drop';
    still(kind, 4, kind === 'scale' ? Math.floor(age / 3 + i) % 4 : Math.floor(t * 4), to.x + way, to.y + (some(i, 6) - 0.4) * 34 * big - rise, {layer: i % 3 ? 'top' : 'under', flip: side});
  }
  return true;
}

/** The serpent's own drawings carry the call: nothing moves its body. */
export const show = Object.freeze({...SEA_TEMPLE, draw: drawSeaTemple});
