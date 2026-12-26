// 迅影獅焰 of the swift-shadow lynx king (MA60, move 270). Ink of blue fire wells up beside it, and a giant brush, its hair the
// tail of its master, dips into it. In a moment it has painted one great stroke round behind the foe and is gone. A beat of
// quiet; then the fire runs along the stroke, it blazes like the mane of a lion, two eyes open in it, and it bursts.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The brush flies in any direction (pack
// `fire-brush`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const FIRE_BRUSH = Object.freeze({pack: 'fire-brush', strike: 86, lands: [86, 81, 0.22], latest: 112, ticks: 166, after: 64, leave: 132});

const PAINT = 45, DONE = 61, START = -128, ROUND = 332; // when it paints; where the stroke begins and how far it goes (degrees)

export function drawFireBrush(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FIRE_BRUSH;
  if (!parts.ready(pack) || tick < 0 || since >= FIRE_BRUSH.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - FIRE_BRUSH.strike, -0.01), waits = since == null && tick >= FIRE_BRUSH.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = heart - 8 * big, well = {x: from.x - flip * 74 * size, y: from.y + 4 * size};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('stroke', 17, blown < 0 ? 6 : 11, to.x, mid, {layer: 'under', flip, alpha}); if (blown < 0) still('brush', 12, 9, well.x, well.y - 90 * size, {layer: 'under', flip, scale: size, alpha}); else still('burst', 6, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The ink: 0-1 wells up, 2-3 burns, 4-5 sinks.
  if (tick >= 10 && tick < 56) still('pool', 6, tick < 18 ? Math.floor((tick - 10) / 4) : tick < 44 ? 2 + Math.floor(tick / 4) % 2 : 4 + Math.floor((tick - 44) / 6), well.x, well.y, {layer: 'under', flip, scale: size});

  // The stroke behind the foe: 0-5 is painted, 6-7 wet, 8-10 the fire runs along it, 11-12 blazes, 13-16 flies apart.
  if (tick >= PAINT && blown < 30) {
    const i = tick < DONE ? Math.min(5, Math.floor((tick - PAINT) / (DONE - PAINT) * 6)) : blown < -11 ? 6 + Math.floor(tick / 5) % 2 : blown < -1.5 ? 8 + Math.min(2, Math.floor((blown + 11) / 3.2)) : blown < 10 ? 11 + Math.floor(tick / 3) % 2 : 13 + Math.min(3, Math.floor((blown - 10) / 5));
    const shake = blown > -11 && blown < 8 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0, swell = blown < 0 ? 0.05 * clamp((blown + 6) / 6) : 0.1 + 0.12 * clamp(blown / 24);
    still('stroke', 17, i, to.x + shake, mid, {layer: 'under', flip, scale: big * (1 + swell)});
  }

  // The brush: comes down on the ink, stirs, flies over, paints, and is gone upwards.
  if (tick >= 16 && tick < 76) {
    const at = u => { const a = (START + ROUND * u) * Math.PI / 180, r = 97 + 7 * Math.sin(u * 6.6 + 0.8) - 13 * u; return {a, x: to.x + Math.cos(a) * r * flip * big, y: mid + Math.sin(a) * r * 0.94 * big}; };
    const paints = clamp((tick - PAINT) / (DONE - PAINT)), first = at(0), last = at(1), tilt = [8, 9, 10, 9];
    let x, y, i = tilt[Math.floor(tick / 3) % 4], scale = size, clip = 'brush', count = 12, layer = 'under';
    if (tick < 36) { const down = clamp((tick - 16) / 7) ** 2; x = well.x + (tick >= 23 ? 13 * Math.sin((tick - 23) / 2) : 0) * size; y = well.y - 150 * (1 - down) * size + (tick >= 23 ? 5 * Math.cos((tick - 23) / 2) : 0) * size; }
    else if (tick < PAINT) { const t = smooth((tick - 36) / (PAINT - 36)); x = mix(well.x, first.x, t); y = mix(well.y, first.y, t) - 90 * Math.sin(Math.PI * t) * size; i = t > 0.6 ? 8 : 0; scale = mix(size, big, t); }
    else if (tick < DONE + 1) { const p = at(paints); x = p.x; y = p.y; i = ((Math.round(p.a * 6 / Math.PI) % 12) + 12) % 12; scale = big; }
    else { const t = (tick - DONE) / (76 - DONE); x = last.x - flip * 40 * t * big; y = last.y - (150 * t * t + 20 * t) * big; clip = 'brushed'; count = 3; i = Math.min(2, Math.floor(t * 3)); scale = big; }
    still(clip, count, i, x, y - 90 * scale, {layer, flip, scale});
  }
  if (blown >= 0 && blown < 27) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.3 : 1.04)});

  for (let i = 0; i < 48; i++) { // splashes out of the ink; drops off the flying brush; sparks of the running fire; then all of it
    const kind = i < 7 ? 0 : i < 17 ? 1 : i < 24 ? 2 : 3, age = kind === 0 ? tick - 23 - (i % 4) * 2.5 : kind === 1 ? tick - 38 - (i - 7) * 2.3 : kind === 2 ? tick - 66 - (i - 17) * 2.6 : blown - some(i, 1) * 10, life = [16, 15, 15, 26 + 22 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 3 && blown > 0 || waits && kind === 1) continue;
    const t = age / life, side = i % 2 ? 1 : -1, fire = kind === 2 || kind === 3 && i % 3 !== 0, count = fire ? 5 : 4, q = (i - 7) / 10, a = kind === 1 ? (START + ROUND * clamp((q * 23 - 7) / 16)) * Math.PI / 180 : (START + ROUND * (i - 17) / 7) * Math.PI / 180, r = (kind === 1 ? 118 + 34 * t : 112 + 26 * t) * big;
    const x = kind === 0 ? well.x + side * (14 + 44 * t) * size : kind === 3 ? to.x + side * (46 + 116 * some(i, 4) * (1 - (1 - t) ** 1.8)) * big : to.x + Math.cos(a) * r * flip;
    const y = kind === 0 ? well.y - (12 + 62 * Math.sin(Math.PI * t * 0.9)) * size : kind === 3 ? heart + ((some(i, 5) - 0.45) * 70 - (fire ? 60 : 90) * Math.sin(Math.PI * t * 0.7) + (fire ? 0 : 60 * t * t)) * big : mid + Math.sin(a) * r * 0.94 + 26 * t * t * (kind === 1 ? 1 : -1) * big;
    still(fire ? 'flame' : 'drop', count, fire ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 4 + i) % 4, x, y, {layer: kind === 3 && i % 4 ? 'top' : 'under', flip: side, scale: (kind ? big : size) * (kind === 3 ? 1.15 : 0.95), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FIRE_BRUSH, draw: drawFireBrush});
