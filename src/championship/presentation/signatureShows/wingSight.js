// 天鋒核焰砲 of the sky-blade core dragon (MA28, move 280). Two wings of steel blades, as high as a house, are put together behind the
// foe and close round it to a gun sight, in which a ring with four marks turns and closes in. The blades take light one after
// the other, and that light runs along their points to its master's chest; a thin beam finds the foe, then the thick one hits.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The beam goes in any direction (pack
// `wing-sight`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const WING_SIGHT = Object.freeze({pack: 'wing-sight', strike: 86, latest: 112, ticks: 170, after: 66, leave: 132});

const FLIGHT = 4; // ticks the thick beam needs to the foe

export function drawWingSight(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = WING_SIGHT;
  if (!parts.ready(pack) || tick < 0 || since >= WING_SIGHT.after) return false;
  const {size, chest, heart, flip, ux, uy, heading} = layout(show), blown = since ?? Math.min(tick - WING_SIGHT.strike, -0.01), waits = since == null && tick >= WING_SIGHT.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 68 * big, gun = {x: from.x + (ux || flip * 0.01) * 40 * size, y: chest + uy * 30 * size}, near = heading === 'D' || heading === 'DR' ? 'top' : 'under';
  const goal = near === 'top' ? {x: to.x - ux * to.width * 0.36, y: heart - uy * to.height * 0.38} : {x: to.x, y: heart}; // over the foe it ends at its edge

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const side of [1, -1]) still('wing', 12, blown < 0 ? 6 : 8, to.x, mid, {layer: 'under', flip: side, alpha});
    still('sight', 9, blown < 0 ? 4 : 5, to.x, heart, {layer: 'under', alpha}); still('core', 5, 2, gun.x, gun.y, {layer: 'top', scale: size, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The wings: 0-1 put together, 2 open, 3-5 close, 6 closed, 7-8 alight, 9-11 to pieces.
  if (tick >= 12 && blown < 32) {
    const i = tick < 22 ? Math.floor((tick - 12) / 5) : tick < 36 ? 2 : tick < 48 ? 3 + Math.floor((tick - 36) / 4) : blown < -26 ? 6 : blown < -12 && !waits ? [6, 8][Math.floor(tick / 4) % 2] : blown < 6 ? 7 + Math.floor(tick / 3) % 2 : blown < 14 ? 6 : 9 + Math.floor((blown - 14) / 6);
    const beat = i === 2 ? 3 * Math.sin((tick - 22) / 14 * Math.PI) : 0, snap = tick >= 48 && tick < 54 ? 1.06 - 0.01 * (tick - 48) : blown >= 0 && blown < 5 ? 1.12 : 1, shake = waits || blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0;
    for (const side of [1, -1]) still('wing', 12, i, to.x + (shake - side * (6 * (1 - smooth((tick - 34) / 14)) + beat)) * big, mid - beat * big, {layer: 'under', flip: side, scale: big * 1.08 * snap});
  }
  // The ring: 0-1 put together, 2-4 turns, 5-6 closes in, 7-8 to pieces.
  if (tick >= 44 && blown < 14) {
    const i = tick < 52 ? Math.floor((tick - 44) / 4) : waits || blown >= -12 ? (blown >= 4 ? 7 + Math.floor((blown - 4) / 5) : 5 + Math.floor(tick / 3) % 2) : 2 + Math.floor(tick / 3) % 3;
    still('sight', 9, i, to.x, heart, {layer: 'under', scale: big * (i < 5 ? 1.18 - 0.12 * smooth((tick - 52) / 20) : waits ? 1.1 + 0.05 * Math.sin(tick / 2) : 1.1)});
  }

  // The light that runs along the points of the wings and on to its master's chest.
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1, age = tick - 52 - (i >> 1) * 1.9 - (waits ? 26 : 0), life = 22, loop = waits ? ((age % life) + life) % life : age; if (loop < 0 || loop >= life || blown >= 0 || blown > -5 && !waits) continue;
    const t = loop / life, turn = (118 + 144 * Math.min(1, t / 0.55)) * Math.PI / 180, r = (92 + 66 * Math.sin(Math.PI * (0.2 + 0.7 * Math.min(1, t / 0.55)))) * big * 1.05, k = smooth((t - 0.5) / 0.5);
    const x = mix(to.x + side * Math.cos(turn) * r, gun.x, k), y = mix(mid + Math.sin(turn) * r, gun.y, k) - Math.sin(Math.PI * k) * 46 * size;
    still('spark', 4, t < 0.12 ? 2 : k > 0.7 ? 2 : Math.floor(tick / 3 + i) % 2, x, y, {layer: 'top', scale: size * 1.05});
  }

  // The beams, from his chest to the foe: first dashes, then discs of which every layer goes over the whole length.
  const long = (goal.x - gun.x) * ux + (goal.y - gun.y) * uy, at = k => ({x: mix(gun.x, goal.x, k), y: mix(gun.y, goal.y, k)}), shot = blown + FLIGHT;
  if (long > 8 * size && tick >= 72 && (shot < 0 || waits)) {
    const count = Math.round(clamp(long / (27 * size), 1, 14)), turn = ((Math.round(Math.atan2(goal.y - gun.y, goal.x - gun.x) * 12 / Math.PI) % 12) + 12) % 12, seen = (tick - 72) / 5;
    for (let i = 0; i < count; i++) if ((i + 0.5) / count < seen) { const p = at((i + 0.5) / count); still('dash', 12, turn, p.x, p.y, {layer: near, scale: Math.max(0.4 * size, long / count / 30) * (tick % 6 < 3 ? 1 : 0.92)}); }
  }
  if (long > 8 * size && !waits && shot >= 0 && blown < 20) {
    const head = Math.min(1, shot / FLIGHT), tail = smooth((blown - 11) / 9), part = Math.max(0, head - tail), count = Math.round(clamp(long * part / (13 * size), 1, 12)), fat = 1.08 * (blown < 3 ? 1.1 : 1 - 0.4 * tail);
    if (part > 0) for (const layer of [0, 1, 2, 3]) for (let i = 0; i <= count; i += layer < 3 ? 2 : 1) { // the wide discs need fewer than the thin core
      const k = tail + part * i / count, p = at(k), swell = fat * (0.93 + 0.07 * Math.sin(k * long / (30 * size) - tick * 1.1)) * (layer === 3 ? 0.94 + 0.12 * (tick % 2) : 1);
      still('beam', 4, layer, p.x, p.y, {layer: near, scale: size * swell});
    }
  }
  if (tick >= 56 && blown < 16) {
    const i = shot >= 0 && !waits ? 4 : tick < 64 ? Math.floor((tick - 56) / 4) : 2 + Math.floor(tick / 3) % 2;
    still('core', 5, i, gun.x, gun.y, {layer: heading === 'U' ? 'under' : 'top', flip, scale: size * (i === 4 ? (blown < 8 ? 0.96 : 0.96 - 0.08 * (blown - 8)) : 0.96 + 0.06 * (tick % 4 < 2))});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.04)});

  for (let i = 0; i < 24; i++) { // sparks and splinters of steel
    if (i % 3 === 2) continue; // no more than 48 pictures at once
    const age = blown - some(i, 1) * 12 - (i > 8 ? 11 : 0), life = 26 + 22 * some(i, 2); if (age < 0 || age >= life || blown < 3 && i > 5) continue;
    const t = age / life, side = i % 2 ? 1 : -1, steel = i % 3 === 0, spread = i * 0.382 % 1;
    const x = to.x + side * (26 + 46 * some(i, 7) + 100 * spread * (1 - (1 - t) ** 1.7)) * big, y = to.y + ((some(i, 4) - 0.45) * 50 - (76 + 116 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.22 + 0.8 * t))) * big;
    still(steel ? 'plate' : 'spark', 4, steel ? Math.floor(age / 3 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * 1.15});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...WING_SIGHT, draw: drawWingSight});
