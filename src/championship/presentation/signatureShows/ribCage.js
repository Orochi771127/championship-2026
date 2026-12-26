// 墓焰黑霧 of the bone dragon (AW14, move 350). Black fog creeps over the floor; four pairs of giant ribs come up out of it on both
// sides of the foe and close over it to a cage. The skull of a dragon lowers behind them, opens its jaws, fire gathers in its
// throat, and it breathes teal and black fire down through the ribs. Then the bones fall apart.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `rib-cage`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const RIB_CAGE = Object.freeze({pack: 'rib-cage', strike: 86, lands: [85, 75, 0.34], latest: 112, ticks: 168, after: 66, leave: 132});

const FOOT = 100; // how far the floor is below the pivot of the ribs
const PAIRS = [[-42, 0.9, 0], [-16, 0.97, 5], [14, 1.04, 10], [38, 1.1, 15]]; // place on the floor, size, how much later it comes up

export function drawRibCage(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = RIB_CAGE;
  if (!parts.ready(pack) || tick < 0 || since >= RIB_CAGE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - RIB_CAGE.strike, -0.01), waits = since == null && tick >= RIB_CAGE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const head = to.y - 206 * big, mouth = head + 72 * big, pair = ([z, k], i, look, shake = 0) => still('ribs', 14, i, to.x + shake, to.y + (z * 0.7 - FOOT * k * 0.94) * big, {layer: z < 0 ? 'under' : 'top', scale: big * k * 0.94, ...look});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('fog', 10, 4, to.x, to.y, {layer: 'under', alpha}); still('skull', 11, blown < 0 ? 1 : 4, to.x, head, {layer: 'under', scale: big * 0.86, alpha});
    for (const p of PAIRS) pair(p, blown < 0 ? 3 : 8, {alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The fog: 0-2 spreads, 3-5 drifts, 6-9 thins out.
  const mist = tick < 26 ? Math.floor((tick - 8) / 6) : blown < 18 ? 3 + Math.floor(tick / 8) % 3 : 6 + Math.floor((blown - 18) / 6.5);
  if (tick >= 8 && mist < 10) still('fog', 10, mist, to.x, to.y + 3 * big, {layer: 'under', flip, scale: big * 1.08});
  // The skull: 0 shut, 1 opens, 2-3 fire in its throat, 4-5 breathes, 6 burnt out, 7-10 to pieces.
  if (tick >= 46 && blown < 40) {
    const come = smooth((tick - 46) / 14), i = tick < 62 ? 0 : tick < 67 ? 1 : blown < -9 || waits ? 2 + (tick > 72 ? Math.floor(tick / 3) % 2 : 0) : blown < 14 ? 4 + Math.floor(tick / 3) % 2 : blown < 20 ? 6 : 7 + Math.floor((blown - 20) / 5);
    const back = tick > 66 && (blown < -9 || waits) ? -9 * smooth((tick - 66) / 10) : blown >= -9 && blown < 14 ? 6 : 0, shake = blown > -14 && blown < 10 || waits ? (tick % 4 < 2 ? 1.5 : -1.5) : 0;
    still('skull', 11, i, to.x + shake * big, head + (-64 * (1 - come) + back + (i === 0 ? 2.5 * Math.sin(tick / 6) : 0) + (blown > 20 ? (blown - 20) ** 2 * 0.1 : 0)) * big, {layer: 'under', scale: big * 0.86, alpha: clamp((tick - 45) / 7)});
  }
  // The ribs: 0-2 come up, 3-4 stand, 5-6 close, 7 shut, 8-9 lit, 10-13 to pieces.
  for (const p of PAIRS) {
    const age = tick - 18 - p[2], over = blown - 16 - p[2] * 0.4; if (age < 0 || over >= 20) continue;
    const go = tick - 52 - p[2] * 0.5, i = age < 12 ? Math.floor(age / 4) : go < 0 ? 3 + Math.floor(age / 9) % 2 : go < 7 ? 5 + Math.floor(go / 3.5) : blown < -5 || waits ? 7 : blown < 12 ? 8 + Math.floor(tick / 3) % 2 : over < 0 ? 7 : 10 + Math.floor(over / 5), jolt = age < 12 || go >= 7 && go < 11 || blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    pair(p, i, {flip: p[2] % 2 ? -1 : 1}, jolt);
    if (age < 14 || jolt) still('ember', 4, Math.floor(tick / 3) % 4, to.x + (some(p[2], 1) > 0.5 ? 98 : -98) * big + jolt * 4, to.y + (p[0] * 0.7 - 8 - age % 12 * 3) * big, {layer: p[0] < 0 ? 'under' : 'top'});
  }
  // The fire: 0-1 comes down, 2-3 full, 4-5 breaks off.
  if (blown >= -9 && !waits && blown < 22) still('breath', 6, blown < -6 ? 0 : blown < -3 ? 1 : blown < 0 ? 2 : blown < 13 ? 2 + Math.floor(tick / 3) % 2 : 4 + Math.floor((blown - 13) / 4.6), to.x, mouth, {layer: 'under', flip: tick % 6 < 3 ? 1 : -1, scale: big * 1.04});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart + 6 * big, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.06});

  for (let i = 0; i < 38; i++) { // cold flames on the fog, sparks drawn into the jaws; then bones, fire and sparks
    const kind = i < 10 ? 0 : i < 18 ? 1 : 2, age = kind === 0 ? tick - 20 - i * 5 : kind === 1 ? (tick - 65 - (i - 10) * 1.6) % (waits ? 14 : 1e9) : blown - (i % 3 === 0 ? 14 : 0) - some(i, 1) * 8, life = kind === 0 ? 22 : kind === 1 ? 12 : 26 + 20 * some(i, 2); if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = kind === 0 ? 'flame' : kind === 1 ? 'ember' : ['bone', 'flame', 'ember'][i % 3], count = clip === 'flame' ? 5 : 4, a = some(i, 3) * Math.PI * 2;
    const x = to.x + (kind === 1 ? Math.cos(a) * 96 * (1 - t) : side * (kind === 0 ? 56 + 104 * some(i, 3) : 22 + 128 * some(i, 3) * (1 - (1 - t) ** 1.8))) * big;
    const y = kind === 1 ? mouth + Math.sin(a) * 64 * (1 - t) * big : kind === 0 ? to.y + ((some(i, 4) - 0.5) * 66 - 12 * t) * big : to.y + ((some(i, 4) - 0.45) * 46 - (60 + 116 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t))) * big;
    still(clip, count, clip === 'bone' ? Math.floor(age / 4 + i) % 4 : Math.min(count - 1, Math.floor(t * count)), x, y, {layer: kind === 2 && i % 4 || kind === 0 && y > to.y ? 'top' : 'under', flip: side, scale: big * (clip === 'bone' ? 1.2 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...RIB_CAGE, draw: drawRibCage});
