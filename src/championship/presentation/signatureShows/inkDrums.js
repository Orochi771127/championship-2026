// 觸腕連打 of the deep-tide squid (MA25, move 204). A pool of ink spreads under the foe; six tentacles as high as a house rise
// out of it in a ring, their suckers shining, and sway to one beat; the two in front lean back and strike the floor before the
// foe together, then the four behind it drum by turns, one stroke for each further hit, and sink into the ink.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `ink-drums`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const INK_DRUMS = Object.freeze({pack: 'ink-drums', strike: 86, lands: [76], latest: 112, ticks: 170, after: 68, echo: 22, leave: 132});

// The drummers: which drawing, how far to the side, how far before the foe, and when each strikes after the first blow.
const DRUMMERS = [['back', 50, -56, 32], ['back', -50, -56, 41], ['side', -98, -30, 11], ['side', 98, -30, 20], ['side', -118, 25, 0], ['side', 118, 28, 0]];

export function drawInkDrums(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = INK_DRUMS;
  if (!parts.ready(pack) || tick < 0 || since >= INK_DRUMS.after && !again.length) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - INK_DRUMS.strike, -0.01), waits = since == null && tick >= INK_DRUMS.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) for (const age of again) if (age < 26) still('pop', 5, 2, to.x, heart, {layer: 'top', scale: big * 1.2, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (reducedMotion) {
    if (since >= INK_DRUMS.after) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pool', 9, 3, to.x, to.y, {layer: 'under', alpha});
    for (const [kind, x, y] of DRUMMERS) still(`arm-${kind}`, 12, 3, to.x + x * big, to.y + y * big, {layer: y > 0 ? 'top' : 'under', flip: x < 0 ? 1 : -1, alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  for (const age of again) { // a smaller blow for each further stroke, on the side it comes from
    const k = Math.round(blown - age), side = [-1, 1, 1, -1][[15, 26, 36].filter(v => k > v).length], x = to.x + side * (14 + 18 * some(k, 1)) * big, y = heart + (some(k, 2) * 44 - 14) * big;
    if (age < 20) still('ripple', 5, Math.floor(age / 4), to.x, to.y + 4 * big, {layer: 'under', scale: big * 0.95});
    if (age < 15) still('pop', 5, Math.floor(age / 3), x, y, {layer: age < 3 ? 'under' : 'top', flip: side, scale: big * (age < 3 ? 1.9 : 1.3)});
    if (age < 22) for (let i = 0; i < 6; i++) { const t = age / 22, a = i * 1.05 + k, r = (36 + 62 * (1 - (1 - t) ** 2)) * big; still(i % 2 ? 'blot' : 'gleam', 4, Math.min(3, Math.floor(t * 4)), x + Math.cos(a) * r, y + (Math.sin(a) * r * 0.7 - 22 * Math.sin(Math.PI * t) * big + 40 * t * t * big), {layer: i % 3 ? 'top' : 'under', flip: side}); }
  }
  if (since >= INK_DRUMS.after) return true;

  // The ink: 0-2 spreads, 3-5 ripples, 6-8 draws together.
  const pond = tick < 24 ? Math.floor((tick - 9) / 5) : blown < 50 ? 3 + Math.floor(tick / 8) % 3 : 6 + Math.floor((blown - 50) / 5.4);
  if (tick >= 9 && pond < 9) still('pool', 9, pond, to.x, to.y, {layer: 'under', scale: big * 1.08});
  for (const born of [40, 58, 76, 94]) { const age = tick - born; if (age >= 0 && age < 18 && blown < 0) still('ripple', 5, Math.floor(age / 3.6), to.x, to.y, {layer: 'under', scale: big * 1.05}); }
  if (blown >= 0 && blown < 24) still('ripple', 5, Math.floor(blown / 4.8), to.x, to.y + 3 * big, {layer: 'under', scale: big * 1.3});

  // Each: 0-2 comes out, 3-4 sways, 5 leans back, 6 swings, 7 strikes, 8 lies, 9-11 sinks.
  for (const [n, [kind, x, y, when]] of DRUMMERS.entries()) {
    const age = tick - 26 - [8, 12, 0, 4, 14, 18][n], hit = blown - when; if (age < 0 || hit >= 20) continue;
    const i = age < 12 ? Math.floor(age / 4) : waits && !when ? 5 : hit < -10 ? 3 + Math.floor((tick + n * 2) / 9) % 2 : hit < -3 ? 5 : hit < 0 ? 6 : hit < 3 ? 7 : hit < 8 ? 8 : 9 + Math.floor((hit - 8) / 4);
    const shake = i === 5 || hit >= 0 && hit < 6 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0, wide = Math.max(1, (to.width * 0.5 + 50 * big) / (116 * big));
    still(`arm-${kind}`, 12, i, to.x + x * wide * big + shake, to.y + y * big, {layer: y > 0 ? 'top' : 'under', flip: x < 0 ? 1 : -1, scale: big * (i === 7 ? 1.06 : 1)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.02)});

  for (let i = 0; i < 40; i++) { // lights of the deep that rise from the ink; then ink and lights thrown out
    if (i % 3 === 2) continue; // no more than 48 pictures at once
    const early = i < 14, age = early ? tick - 24 - i * 4 : blown - some(i, 1) * 9, life = early ? 26 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, blot = !early && i % 3 > 0, spread = i * 0.382 % 1;
    const x = to.x + side * (early ? 30 + 110 * spread + 5 * Math.sin(age / 4) : 26 + 46 * some(i, 7) + 96 * spread * (1 - (1 - t) ** 1.7)) * big;
    const y = to.y + ((some(i, 4) - 0.45) * 50 - (early ? 96 * t : (70 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.82 * t)))) * big;
    still(blot ? 'blot' : 'gleam', 4, early ? (t < 0.2 ? 2 : t > 0.8 ? 3 : Math.floor(age / 4) % 2) : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (blot ? 1.2 : 1)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...INK_DRUMS, draw: drawInkDrums});
