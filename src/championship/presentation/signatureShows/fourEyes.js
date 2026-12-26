// 淵棘魔爪 of the abyss-thorn dragon (MA43, move 234). Darkness runs together behind the foe and stands up as tall as a house, red
// thorns all along its edge. Four red eyes open in it one after the other and stare. Four claws of the dragon come out of the
// dark at the four corners, spread, and tear at the foe all at once: twelve cuts cross in it, and the dark is torn to rags.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `four-eyes`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const FOUR_EYES = Object.freeze({pack: 'four-eyes', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const EYES = [[-1, 57, 56, 0.84, 36], [1, 57, 56, 0.84, 42], [-1, 31, 101, 0.54, 48], [1, 31, 101, 0.54, 53]]; // side, across, above the pivot, how big, when it opens
const HANDS = [[-1, true], [1, true], [1, false], [-1, false]]; // from which side, from above

export function drawFourEyes(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FOUR_EYES;
  if (!parts.ready(pack) || tick < 0 || since >= FOUR_EYES.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - FOUR_EYES.strike, -0.01), waits = since == null && tick >= FOUR_EYES.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 118 * big; // the dark's pivot is 110 above its foot, a step behind the foe
  const eyes = (i, look) => { for (const [side, across, up, scale] of EYES) still('eye', 6, i, to.x + side * across * big, mid - up * big, {layer: 'under', flip: -side, scale: big * scale, ...look}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('dark', 11, 4, to.x, mid, {layer: 'under', alpha}); eyes(blown < 0 ? 3 : 4, {alpha});
    if (blown >= 0) { for (const [side, above] of HANDS) still(above ? 'cut-u' : 'cut-l', 4, 1, to.x, heart, {layer: 'top', flip: -side, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // 0-3 stands up, 4-6 stirs, 7-10 is torn.
  if (tick >= 12 && blown < 30) {
    const i = tick < 30 ? Math.floor((tick - 12) / 4.5) : blown < 8 ? 4 + Math.floor(tick / 6) % 3 : 7 + Math.floor((blown - 8) / 5.5), shake = blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 2.6 : -2.6) * big : 0;
    still('dark', 11, i, to.x + shake, mid, {layer: 'under', scale: big * (blown >= 0 && blown < 4 ? 1.05 : 1)});
  }
  // 0 shut, 1-3 opens, 4 glares, 5 narrows; they look a little to and fro.
  if (blown < 14) for (const [side, across, up, scale, opens] of EYES) {
    const age = tick - opens; if (age < 0) continue;
    const i = age < 3 ? 0 : age < 6 ? 1 : age < 9 ? 2 : blown >= 10 ? 0 : blown >= 6 ? 5 : blown > -16 && !(waits && tick % 14 < 7) ? 4 : age % 40 > 36 ? 1 : 3, gaze = 2 * Math.sin(tick / 9) * big;
    still('eye', 6, i, to.x + side * across * big + gaze, mid - up * big + 1.6 * Math.sin(tick / 11 + side) * big, {layer: 'under', flip: -side, scale: big * scale * (i === 4 ? 1.08 : 1)});
  }

  // The four claws: out of the dark, wide open, all at once to the middle; then they fall to pieces.
  for (const [n, [side, above]] of HANDS.entries()) {
    const age = tick - 58 - n * 2; if (age < 0 || blown >= 12) continue;
    const out = smooth(age / 9), pull = smooth((blown + 14) / 9), hit = waits ? 0 : clamp((blown + 4) / 5), i = blown >= 3 ? 3 + Math.floor((blown - 3) / 4.6) : hit > 0.35 ? 2 : age > 9 && blown > -16 ? 1 : 0;
    const r = mix(mix(178, 146, out) + 14 * pull, 70, hit * hit) + (age > 9 && hit === 0 ? 2.4 * Math.sin(tick / 4 + n * 1.6) : 0), tremble = pull > 0 && hit === 0 ? (tick % 4 < 2 ? 1.2 : -1.2) * big : 0;
    still(above ? 'hand-u' : 'hand-l', 5, i, to.x + side * r * 0.98 * big + tremble, heart + (above ? -r * 0.55 : r * 0.36 + 4) * big, {layer: hit > 0.2 && blown < 0 ? 'top' : 'under', flip: -side, scale: big * mix(0.5, 0.8, out)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});
  if (blown >= 0 && blown < 15) for (const [side, above] of HANDS) still(above ? 'cut-u' : 'cut-l', 4, blown < 2 ? 0 : blown < 7 ? 1 : 2 + Math.floor((blown - 7) / 4.1), to.x + side * 22 * big, heart + (above ? -14 : 12) * big, {layer: blown < 2 ? 'top' : 'under', flip: -side, scale: big * 1.04});

  for (let i = 0; i < 42; i++) { // rags that run together on the floor; rags that rise from its edge; then rags and thorns
    const kind = i < 12 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 6 - i * 1.6 : kind === 1 ? (tick < 40 + (i - 12) * 3 ? -1 : (tick - 40 - (i - 12) * 3) % 26) : blown - some(i, 1) * 10, life = [20, 26, 26 + 22 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = some(i, 7) < 0.5 ? 1 : -1, a = some(i, 3) * Math.PI * 2, spike = kind === 2 && i % 2 === 0, out = 1 - (1 - t) ** 1.8;
    const x = to.x + (kind === 0 ? Math.cos(a) * mix(190, 60, t) : kind === 1 ? side * (96 + 44 * some(i, 4)) : Math.cos(a) * (64 + 104 * some(i, 4) * out)) * big;
    const y = kind === 0 ? to.y - 8 * big + Math.sin(a) * mix(80, 22, t) * big : kind === 1 ? to.y - (30 + 130 * some(i, 5) + 40 * t) * big : heart + (Math.sin(a) * (56 + 76 * some(i, 5) * out) + (spike ? 88 * t * t - 24 * Math.sin(Math.PI * t) : -34 * t)) * big;
    still(spike ? 'thorn' : 'wisp', spike ? 4 : 5, spike ? Math.floor(age / 3 + i) % 4 : Math.min(4, Math.floor(t * 5)), x, y, {layer: spike && i % 3 ? 'top' : 'under', flip: side, scale: big * [1.1, 0.9, 1.2][kind], alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FOUR_EYES, draw: drawFourEyes});
