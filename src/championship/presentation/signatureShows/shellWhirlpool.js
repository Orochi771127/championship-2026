// 潮甲迴旋 of the tide-shell turtle (GR09, move 80). The swirl of its shell appears in gold under the foe, fills with water and
// becomes a whirlpool; a shell as big as a house comes to spin above it, rings of water climb up to it. It drops on the foe,
// the water shoots up in a spout with the shell on top, and both go to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `shell-whirlpool`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SHELL_WHIRLPOOL = Object.freeze({pack: 'shell-whirlpool', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

export function drawShellWhirlpool(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SHELL_WHIRLPOOL;
  if (!parts.ready(pack) || tick < 0 || since >= SHELL_WHIRLPOOL.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - SHELL_WHIRLPOOL.strike, -0.01), big = size * clamp(Math.max(to.height / 106, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = Math.min(to.y - 172 * big, to.y - to.height - 62 * big), hit = to.y - to.height - 14 * big, top = to.y - 214 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pool', 13, 5, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) still('shell', 12, 2, to.x, high, {layer: 'under', alpha}); else still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    still('far', 6, 0, to.x, to.y - 30 * big, {layer: 'under', alpha}); still('near', 6, 0, to.x, to.y - 30 * big, {layer: 'top', alpha});
    return true;
  }

  // The floor: 0-2 the emblem, 3-4 fills, 5-8 turns, 9-12 runs off.
  const pool = tick < 26 ? Math.floor((tick - 10) / 5.4) : tick < 34 ? 3 + Math.floor((tick - 26) / 4) : blown < 24 ? 5 + Math.floor(tick / 3) % 4 : 9 + Math.floor((blown - 24) / 5);
  if (tick >= 10 && pool < 13) still('pool', 13, pool, to.x, to.y + 4 * big, {layer: 'under', scale: big * 1.04});
  // The spout: 0-2 shoots up, 3-5 stands, 6-9 falls.
  if (blown >= 0 && blown < 44) still('spout', 10, blown < 6 ? Math.floor(blown / 2) : blown < 28 ? 3 + Math.floor(blown / 2.5) % 3 : 6 + Math.floor((blown - 28) / 4), to.x, to.y - 84 * big, {layer: 'under'});
  // Rings of water climb from the floor to the shell and grow narrow on their way; the last ones run up the spout.
  for (let n = 0; n < 8; n++) {
    const born = 40 + n * 9, age = tick - born, life = 27; if (age < 0 || age >= life || born > 86 && blown < 0 || blown > 20) continue;
    const t = age / life, i = t < 0.78 ? Math.floor(tick / 2.5 + n) % 4 : t < 0.9 ? 4 : 5, y = to.y - mix(4, 150, t ** 1.2) * big, scale = big * mix(1.12, 0.66, smooth(t));
    still('far', 6, i, to.x, y, {layer: 'under', scale}); still('near', 6, i, to.x, y, {layer: 'top', scale});
  }
  // The shell: 0-1 comes, 2-5 spins, 6 lit, 7-11 to pieces.
  if (tick >= 34 && blown < 46) {
    const i = tick < 42 ? Math.floor((tick - 34) / 4) : blown >= -3 && blown < 3 ? 6 : blown < 25 ? 2 + Math.floor(tick / 2) % 4 : 7 + Math.floor((blown - 25) / 4.2), fall = clamp((blown + 6) / 6) ** 2;
    const y = blown < 0 ? mix(high - 18 * smooth((blown + 18) / 11) * big + Math.sin(tick / 6) * 3 * big * (1 - fall), hit, fall) : mix(hit, top, smooth((blown - 2) / 9)) + Math.sin(tick / 3) * 2 * big;
    if (i < 12) still('shell', 12, i, to.x, y, {layer: blown > -7 && blown < 0 && tick < SHELL_WHIRLPOOL.strike ? 'top' : 'under'});
  }
  if (blown >= 0 && blown < 19) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 0.8});

  for (let i = 0; i < 44; i++) { // spray thrown off the whirlpool; then water, and the plates of the shell from above
    const early = i < 14, plate = !early && i % 3 === 0, age = early ? tick - 34 - i * 3.4 : blown - (plate ? 24 + some(i, 1) * 6 : some(i, 1) * 12), life = early ? 20 : 22 + 13 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, turn = some(i, 3) * Math.PI * 2 + (early ? 1.6 * t : 0), out = 1 - (1 - t) ** 1.8, far = (early ? 92 + 50 * t : 40 + (60 + 80 * some(i, 4)) * out) * big;
    const x = to.x + Math.cos(turn) * far, y = early ? to.y + (Math.sin(turn) * 44 - 40 * Math.sin(Math.PI * t)) * big : plate ? top + (Math.sin(turn) * 40 * out - 26 * Math.sin(Math.PI * t) + 190 * t * t) * big : heart + (Math.sin(turn) * far / big * 0.7 - 40 * Math.sin(Math.PI * t) + 90 * t * t) * big;
    still(plate ? 'scute' : 'drop', 4, plate ? Math.floor(age / 3 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: early ? (Math.sin(turn) > 0 ? 'top' : 'under') : i % 2 ? 'top' : 'under', flip: i % 2 ? 1 : -1, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SHELL_WHIRLPOOL, draw: drawShellWhirlpool});
