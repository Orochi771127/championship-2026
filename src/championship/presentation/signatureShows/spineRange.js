// 夜獄焚焰砲 of the night-gaol tyrant (MA39, move 227). The red spikes of its back stab out of the floor one behind the other,
// each higher than the last, like a range of mountains that grows towards the foe. The last, tall as a house, stands behind
// the foe; a seam in it tears open, glows night-violet, and pours violet and red fire on the foe. Then the range falls down.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The range runs in any direction (pack
// `spine-range`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const SPINE_RANGE = Object.freeze({pack: 'spine-range', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawSpineRange(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SPINE_RANGE;
  if (!parts.ready(pack) || tick < 0 || since >= SPINE_RANGE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SPINE_RANGE.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y - 16 * big, mid = foot - 110 * big; // the peak's pivot is 110 above the floor

  // The way of the range: every spike a step on, a little left and right by turns.
  const dx = to.x - from.x, dy = to.y - from.y, floor = Math.hypot(dx, dy / 0.6) || 1, count = Math.round(clamp(floor / (34 * size), 2, 9));
  const spot = i => { const k = (i + 0.7) / (count + 0.7), off = (i % 2 ? 1 : -1) * 13 * size; return {k, x: from.x + dx * k - dy / 0.6 / floor * off, y: from.y + dy * k + dx / floor * off * 0.6, scale: mix(0.42, 0.86, k) * size}; };
  const row = Array.from({length: count}, (_, i) => ({i, ...spot(i)})).sort((a, b) => a.y - b.y);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('peak', 15, blown < 0 ? 5 : 8, to.x, mid, {layer: 'under', flip, alpha});
    for (const s of row) still(s.i % 2 ? 'twin' : 'spike', 8, 3, s.x, s.y, {layer: 'under', flip, scale: s.scale, alpha});
    if (blown >= 0) { still('pour', 7, 3, to.x, mid - 6 * big, {layer: 'under', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // 0-2 comes up, 3 stands, 4-7 the seam opens and glows, 8-9 spits, 10 is empty, 11-14 to pieces.
  if (tick >= 46 && blown < 36) {
    const age = tick - 46, i = age < 9 ? Math.floor(age / 3) : blown < -24 ? 3 : blown < -17 ? 4 : blown < -11 ? 5 : blown < 0 ? 6 + Math.floor(tick / 3) % 2 : blown < 14 ? 8 + Math.floor(tick / 3) % 2 : blown < 19 ? 10 : 11 + Math.floor((blown - 19) / 4.3);
    const shake = age < 9 || blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 2.6 : -2.6) * big : blown > -17 && blown < 0 ? (tick % 4 < 2 ? 1 : -1) * big : 0;
    still('peak', 15, i, to.x + shake, mid, {layer: 'under', flip, scale: big * (blown >= 0 && blown < 4 ? 1.05 : 1)});
  }
  // 0-2 stabs out, 3 stands, 4 glows as the light runs to the peak, 5-7 to pieces, the first one first.
  for (const s of row) {
    const age = tick - 12 - s.i * 32 / count, over = blown - 6 - s.k * 14; if (age < 0 || over >= 15) continue;
    const run = tick > 58 && blown < 0 && Math.floor((tick - 58) / 2.4) % (count + 3) === s.i, i = age < 7 ? Math.floor(age / 2.4) : over >= 0 ? 5 + Math.floor(over / 5) : run ? 4 : 3;
    still(s.i % 2 ? 'twin' : 'spike', 8, i, s.x, s.y, {layer: 'under', flip, scale: s.scale});
  }
  if (blown >= 0 && blown < 21) still('pour', 7, blown < 3 ? Math.floor(blown / 1.5) : blown < 14 ? 2 + Math.floor(blown / 3) % 3 : 5 + Math.floor((blown - 14) / 3.5), to.x, mid - 6 * big, {layer: 'under', flip, scale: big * 1.1});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.14});

  for (let i = 0; i < 44; i++) { // chips where a spike comes up; night fire round the seam; then both thrown about
    const kind = i < 10 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 13 - i * 3.2 : kind === 1 ? (tick < 60 + i - 10 ? -1 : (tick - 60 - (i - 10)) % 20) : blown - some(i, 1) * 9, life = [18, 20, 26 + 20 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, fire = kind === 1 || kind === 2 && some(i, 7) < 0.55, base = kind === 0 ? spot(Math.min(count - 1, Math.floor(i / 10 * count))) : to, out = 1 - (1 - t) ** 1.8;
    const x = base.x + side * (kind === 0 ? 10 + 30 * t : kind === 1 ? 26 + 60 * some(i, 3) : 16 + 36 * some(i, 6) + 120 * some(i, 3) * out) * big, y = kind === 1 ? mid + (40 - 90 * some(i, 4) - 60 * t) * big : base.y + ((some(i, 4) - 0.5) * (kind ? 40 : 8) - [44, 0, 50 + 110 * some(i, 5)][kind] * Math.sin(Math.PI * Math.min(1, 0.08 + 0.92 * t))) * big;
    still(fire ? 'flame' : 'chip', fire ? 5 : 4, fire ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 3 + i) % 4, x, y, {layer: kind === 1 || i % 3 === 0 ? 'under' : 'top', flip: side, scale: big * [0.8, 0.9, 1.3][kind], alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SPINE_RANGE, draw: drawSpineRange});
