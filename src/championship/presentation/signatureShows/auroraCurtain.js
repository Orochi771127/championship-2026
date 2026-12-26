// 極光衝刺 of the aurora shark (MA67, move 608). The floor begins to gleam, and a curtain of northern lights as high as a house
// comes down behind the foe. A shark's fin swims through it from one lower corner to the other upper one and leaves a cut; the
// curtain tears in two, a shark of light shoots out of the tear, bites the foe and swims past, and the lights drift away.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The shark goes on the way its caster looks
// (pack `aurora-curtain`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const AURORA_CURTAIN = Object.freeze({pack: 'aurora-curtain', strike: 86, lands: [85, 74, 0.25], latest: 112, ticks: 168, after: 66, leave: 132});

const GIANT = 1.3, CATCH = 112 * GIANT, SWIM = 45; // the shark's size and where its jaws are; the fin begins

export function drawAuroraCurtain(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = AURORA_CURTAIN;
  if (!parts.ready(pack) || tick < 0 || since >= AURORA_CURTAIN.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - AURORA_CURTAIN.strike, -0.01), waits = since == null && tick >= AURORA_CURTAIN.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const hang = to.y - 150 * big, cut = u => to.y - (122 + 0.4 * u + 8 * Math.sin(u / 27)) * big; // the curtain's pivot; the height of the cut

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('gleam', 6, 2, to.x, to.y, {layer: 'under', alpha}); still('curtain', 13, blown < 0 ? 4 : 12, to.x, hang, {layer: 'under', alpha});
    if (blown >= 0) { still('shark', 7, 2, to.x - flip * CATCH * big, heart, {layer: 'under', scale: big * GIANT, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The gleam on the floor: 0-1 spreads, 2-3 waves, 4-5 goes out.
  const floor = tick < 18 ? Math.floor((tick - 8) / 5) : blown < 24 ? 2 + Math.floor(tick / 8) % 2 : 4 + Math.floor((blown - 24) / 7);
  if (tick >= 8 && floor < 6) still('gleam', 6, floor, to.x, to.y, {layer: 'under'});

  // The curtain: 0-3 comes down, 4-6 waves, 7-12 is cut behind the fin; then its two halves drift apart and thin out.
  const swum = -196 + 392 * clamp((tick - SWIM) / 34);
  if (tick >= 14 && blown < 0) {
    const i = tick < 28 ? Math.floor((tick - 14) / 3.5) : swum < -150 ? 4 + Math.floor((tick - 28) / 6) % 3 : clamp(6 + Math.round((swum + 170) / 340 * 6), 7, 12), tense = tick > 78 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still('curtain', 13, i, to.x + tense, hang, {layer: 'under'});
  } else if (blown >= 0 && blown < 35) {
    const i = blown < 7 ? 0 : 1 + Math.floor((blown - 7) / 7), out = 1 - (1 - clamp(blown / 35)) ** 2.4;
    still('low', 5, i, to.x + flip * (4 + 44 * out) * big, hang + 20 * out * big, {layer: 'under'}); still('high', 5, i, to.x - flip * (4 + 48 * out) * big, hang - (8 + 34 * out) * big, {layer: 'under'});
  }
  if (tick >= SWIM && tick < SWIM + 34) still('fin', 3, Math.floor(tick / 3) % 3, to.x + flip * swum * big, cut(swum) + 2 * big, {layer: 'under', scale: big * (0.55 + 0.5 * Math.sin(Math.PI * clamp((tick - SWIM + 3) / 40)))});

  if (blown >= 0 && blown < 4) still('burst', 7, Math.floor(blown / 2), to.x, heart, {layer: 'under', scale: big * 1.2});
  // The shark of light: 0 shoots out of the tear, 1 its jaws wide round the foe, 2 bites, 3 swims past, 4-6 streaks of light.
  if (blown >= -7 && blown < 31) {
    const come = waits ? 1 : smooth((blown + 7) / 6), gone = Math.max(0, blown - 6), i = blown < 0 ? (come < 0.7 ? 0 : 1) : blown < 6 ? 2 : blown < 14 ? 3 : 4 + Math.floor((blown - 14) / 5.7);
    const quake = waits || blown >= 0 && blown < 6 ? (tick % 4 < 2 ? 2 : -2) * big : 0, x = to.x + flip * (-CATCH + 12.5 * gone - 0.12 * gone * gone) * big - flip * (1 - come) * 40 * big;
    still('shark', 7, i, x + quake, mix(cut(0), heart, come) - 14 * Math.sin(Math.min(1, gone / 25) * Math.PI) * big, {layer: 'under', scale: big * GIANT * mix(0.4, 1, come) * (blown >= 0 && blown < 3 ? 1.05 : 1)});
  }
  if (blown >= 4 && blown < 24) still('burst', 7, 2 + Math.floor((blown - 4) / 4), to.x, heart, {layer: 'top', scale: big * 1.2});

  for (let i = 0; i < 44; i++) { // motes that rise from the floor; light that sprays off the fin; then all of it as motes
    const kind = i < 12 ? 0 : i < 24 ? 1 : 2, age = kind === 0 ? tick - 12 < i * 3 ? -1 : (tick - 12 - i * 3) % 40 : kind === 1 ? tick - SWIM - 1 - (i - 12) * 2.8 : blown - some(i, 1) * 12, life = [38, 20, 26 + 20 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, fade = t > 0.86 ? (1 - t) / 0.14 : 1;
    if (kind === 0) still('mote', 4, Math.floor(age / 5 + i) % 4, to.x + (some(i, 3) * 2 - 1) * 160 * big, to.y + ((some(i, 4) - 0.5) * 60 - 120 * t) * big, {layer: i % 3 ? 'under' : 'top', alpha: fade});
    else if (kind === 1) { const u = -196 + 392 * (1 + (i - 12) * 2.8) / 34; still('mote', 4, Math.min(3, Math.floor(t * 4)), to.x + flip * (u - 30 * t + side * 12) * big, cut(u) + (-34 * Math.sin(Math.PI * t) + 50 * t * t) * big, {layer: 'under', scale: big * 1.3}); }
    else { const a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 1.8; still('mote', 4, Math.floor(age / 4 + i) % 4, to.x + (Math.cos(a) * (40 + 110 * out) + flip * 30 * t) * big, heart + (Math.sin(a) * (34 + 80 * out) - 20 * t) * big, {layer: i % 3 ? 'top' : 'under', scale: big * 1.3, alpha: fade}); }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...AURORA_CURTAIN, draw: drawAuroraCurtain});
