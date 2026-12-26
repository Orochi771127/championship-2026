// 蒼鋒鐵彈 of the blue-white mech dragon (AW41, move 420). A striped target lights up on the floor under the foe, and a girder with
// wing blades slides in high above it. On it runs a crane claw with a giant ball of blue iron; it swings the ball twice and
// lets go. The ball lands close behind the foe, the slabs of the floor stand up round it, and it breaks.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `claw-machine`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const CLAW_MACHINE = Object.freeze({pack: 'claw-machine', strike: 86, lands: [85, 72, 0.38], latest: 112, ticks: 170, after: 68, leave: 132});

const DROP = 6; // ticks that the ball falls

export function drawClawMachine(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CLAW_MACHINE;
  if (!parts.ready(pack) || tick < 0 || since >= CLAW_MACHINE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - CLAW_MACHINE.strike, -0.01), waits = since == null && tick >= CLAW_MACHINE.strike, big = size * 1.1 * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3), fall = blown + DROP;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = to.y - 292 * big, floor = to.y - 10 * big, land = {x: to.x + flip * 16 * big, y: floor - 50 * big}; // the rail; the crater; where the ball comes to lie

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('rail', 5, 0, to.x, high, {layer: 'under', alpha}); still('claw', 13, blown < 0 ? 4 : 10, to.x, high, {layer: 'under', alpha});
    if (blown < 0) still('mark', 4, 1, to.x, to.y, {layer: 'under', alpha}); else { still('crater', 5, 2, to.x, floor, {layer: 'under', alpha}); still('ball', 5, 1, land.x, land.y, {layer: 'under', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The target on the floor, then the crater.
  if (tick >= 9 && fall < 4) still('mark', 4, tick < 13 ? 0 : fall >= 0 ? 2 : 1 + Math.floor(tick / (tick < 62 ? 8 : 4)) % 2, to.x, to.y, {layer: 'under'});
  if (blown >= 0 && blown < 50 || waits) still('crater', 5, blown < 2 ? 0 : blown < 5 ? 1 : blown < 34 ? 2 : 3 + Math.floor((blown - 34) / 8), to.x, floor, {layer: 'under', scale: big * (blown >= 0 && blown < 5 ? 1.2 : 1.1)});

  // The rail comes from the caster's side, stops hard, and carries the claw in. 9 leanings, 9 lets go, 10 open, 11-12 to pieces.
  const come = smooth((tick - 15) / 13), rail = to.x - flip * 330 * (1 - come) * big, run = smooth((tick - 24) / 22), swing = tick < 42 ? -0.75 * Math.sin(Math.PI * clamp((tick - 24) / 18)) : fall < 0 ? Math.sin((tick - 42) / 19 * Math.PI) * (tick < 61 ? 0.85 : 1) : 0;
  if (tick >= 15 && blown < 30) {
    const j = blown < 12 ? Math.floor(tick / 6) % 2 : 2 + Math.floor((blown - 12) / 6), jolt = tick >= 28 && tick < 33 || fall >= 0 && fall < 5 || blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
    still('rail', 5, j, rail, high + jolt, {layer: 'under', flip, alpha: clamp((tick - 14) / 6)});
    if (tick >= 24 && blown < 26) {
      const i = fall < 0 ? clamp(Math.round(4 + 4 * swing * flip), 0, 8) : fall < 2 ? 9 : blown < 14 ? 10 : 11 + Math.floor((blown - 14) / 6);
      still('claw', 13, i, rail + (-flip * 128 * (1 - run)) * big, high + jolt - (fall >= 2 && fall < 7 ? 5 * big : 0), {layer: 'under', alpha: clamp((tick - 23) / 5)});
    }
  }
  if (fall >= 0 && blown < 46) { // the ball
    const t = blown < 0 ? clamp(fall / DROP) ** 2 : 1, hop = blown >= 1 && blown < 15 ? 24 * Math.sin((blown - 1) / 14 * Math.PI) : 0, shake = waits ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still('ball', 5, blown < 15 ? 0 : blown < 26 ? 1 : 2 + Math.floor((blown - 26) / 6.7), to.x + (land.x - to.x) * t + shake, high + 136 * big + (land.y - high - 136 * big) * t - hop * big, {layer: 'under', scale: big * (blown >= 0 ? 1.16 : 1 + 0.16 * t)});
  }
  if (blown >= 0 && blown < 4) still('burst', 7, Math.floor(blown / 2), to.x, heart, {layer: 'under', scale: big * 1.42});
  if (blown >= 4 && blown < 30) still('burst', 7, 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 7 ? 'under' : 'top', scale: big * 1.14});

  if (fall > 1 && blown < 0 && !waits) for (let i = 0; i < 6; i++) still('spark', 4, i % 4, land.x + (i - 2.5) * 17 * big, high + (170 * (fall / DROP) + 30 * some(i, 3)) * big, {layer: 'under', scale: big * 1.2}); // the wind of its fall
  for (let i = 0; i < 12; i++) { // dust that rolls away from it on all sides
    const age = blown - Math.floor(i / 4) * 2, life = 28; if (age < 0 || age >= life) continue;
    const t = age / life, s = i % 2 ? 1 : -1, row = i >> 1;
    still('dust', 5, Math.floor(t * 5), to.x + s * (58 + 9 * row + 74 * (1 - (1 - t) ** 2)) * big, to.y + ((row - 2.5) * 11 - 16 * t) * big, {layer: row > 2 ? 'top' : 'under', flip: s, scale: big * 1.35});
  }
  for (let i = 0; i < 44; i++) { // sparks from the wheels on the rail; stones and splinters of the blow; the rest of the ball
    const kind = i < 10 ? 0 : i < 34 ? 1 : 2, age = kind === 0 ? tick - 25 - i * 2 : kind === 1 ? blown - some(i, 1) * 4 : blown - 24 - some(i, 1) * 8, life = kind ? 26 + 20 * some(i, 2) : 14; if (age < 0 || age >= life) continue;
    const t = age / life, s = i % 2 ? 1 : -1, chip = kind && i % 3, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 2;
    const x = kind === 0 ? rail - flip * (128 * (1 - run) + s * 18 + 22 * t) * big : to.x + (kind === 1 ? s * (44 + 128 * some(i, 4) * out) : Math.cos(a) * (30 + 70 * out)) * big;
    const y = kind === 0 ? high + (6 + 46 * t * t - 8 * t) * big : kind === 1 ? to.y + ((some(i, 5) - 0.5) * 34 - (60 + 120 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t))) * big : land.y + (Math.sin(a) * (20 + 50 * out) + 70 * t * t) * big;
    still(chip ? 'chip' : 'spark', 4, chip ? Math.floor(age / 3 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 4 ? 'top' : 'under', flip: s, scale: big * (chip ? 1.15 - 0.4 * t : 1.1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CLAW_MACHINE, draw: drawClawMachine});
