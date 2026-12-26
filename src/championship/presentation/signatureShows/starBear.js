// 星抱誘心 of the plush bear knight (AW43, move 425). Stars light up in the air behind the foe; golden lines join them, and it is a
// bear. Night-blue cloth fills it from below, with stitches and a patch: a plush bear as big as a house, the foe in its lap. It
// opens its arms wide and hugs the foe with a clap; then it comes apart at its seams and is nothing but small stars.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `star-bear`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const STAR_BEAR = Object.freeze({pack: 'star-bear', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

const SPOTS = [[-68, -276], [30, -262], [76, -206], [-40, -158], [94, -108], [-72, -58], [102, -16], [-52, -10], [-30, -262], [68, -276], [-76, -206], [40, -158], [-94, -108], [72, -58], [-102, -16], [52, -10]]; // where its stars light up

export function drawStarBear(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = STAR_BEAR;
  if (!parts.ready(pack) || tick < 0 || since >= STAR_BEAR.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - STAR_BEAR.strike, -0.01), waits = since == null && tick >= STAR_BEAR.strike, big = size * clamp(Math.max(to.height / 100, to.width / 84) / size, 0.85, 1.35);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const floor = to.y + 2 * big, whole = (clip, count, i, look = {}, grow = 1, dx = 0, dy = 0) => still(clip, count, i, to.x + dx * big, floor - 178 * big * grow + dy * big, {layer: 'under', ...look, scale: big * grow});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    whole('bear', 13, blown < 0 ? 6 : 8, {alpha}); whole('arms', 6, blown < 0 ? 0 : 3, {layer: blown < 0 ? 'under' : 'top', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'under', alpha});
    return true;
  }

  // A spark falls into each place, and its star lights up.
  if (tick < 34) for (let i = 0; i < SPOTS.length; i++) {
    const age = tick - 8 - i * 0.9; if (age < 0 || age >= 14) continue;
    const t = age / 14, [px, py] = SPOTS[i]; still(t < 0.6 ? 'spark' : 'star', 4, t < 0.6 ? Math.floor(3 - t * 5) : i % 4, to.x + (px * (1 + 0.5 * (1 - t))) * big, floor + (py - 60 * (1 - t) ** 2) * big, {layer: 'under', scale: big * (t < 0.6 ? 1.3 : 1.2)});
  }
  // The bear: 0-1 stars, 2-3 lines, 4-5 cloth, 6-7 sits, 8-9 hugs, 10-12 comes apart.
  const hug = blown > -4, open = !hug && blown > -20, jolt = blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 1.8 : -1.8) : waits ? (tick % 6 < 3 ? 1 : -1) : 0;
  if (tick >= 14 && blown < 31) {
    const i = tick < 26 ? Math.floor((tick - 14) / 6) : tick < 38 ? 2 + Math.floor((tick - 26) / 6) : tick < 47 ? 4 + Math.floor((tick - 38) / 4.5) : blown >= 13 ? 10 + Math.floor((blown - 13) / 6) : hug ? 8 + Math.floor(tick / 5) % 2 : open ? 7 : 6 + (Math.floor(tick / 7) % 2);
    const pop = tick >= 47 && tick < 57 ? 0.05 * Math.sin((tick - 47) / 10 * Math.PI) : open ? 0.04 * smooth((blown + 20) / 6) : blown >= 0 && blown < 6 ? 0.03 : 0;
    whole('bear', 13, i, {}, 1.02 + pop, jolt, 0);
    if (tick >= 47) {
      const j = blown >= 13 ? 4 + Math.min(1, Math.floor((blown - 13) / 7)) : hug ? 3 : blown > -7 ? 2 : open ? 1 : 0; // 0 at rest, 1 wide open, 2 closing, 3 round the foe, 4-5 to pieces
      if (blown < 27) whole('arms', 6, j, {layer: hug && blown < 4 && !waits || !hug && j === 2 ? 'top' : 'under'}, 1.02 + pop, jolt, j === 1 ? -4 + 3 * Math.sin(tick / 2.5) : j === 0 ? 2 * Math.sin(tick / 5) : waits ? 2 * Math.sin(tick / 2) : 0);
    }
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 7 ? 'under' : 'top', scale: big * (blown < 4 ? 1.3 : 1.12)});

  if (tick >= 48 && blown < 0) for (let i = 0; i < 12; i++) { // small stars that turn round it
    const a = i / 12 * Math.PI * 2 + tick / 26, near = Math.sin(a) > 0, k = smooth((tick - 48) / 12);
    still(i % 3 ? 'spark' : 'star', 4, i % 3 ? Math.floor(tick / 5 + i) % 4 : Math.floor(tick / 6 + i) % 4, to.x + Math.cos(a) * (60 + 96 * k) * big, floor - (92 - 26 * Math.sin(a) + 34 * Math.sin(i * 2.4)) * big, {layer: near && Math.abs(Math.cos(a)) > 0.6 ? 'top' : 'under', scale: big * (near ? 1.2 : 0.9)});
  }
  if (blown > -3) for (let i = 0; i < 8; i++) { // hearts out of the hug
    const age = blown + 3 - i * 2.2; if (age < 0 || age >= 34) continue;
    const t = age / 34, side = i % 2 ? 1 : -1;
    still('heart', 4, t < 0.12 ? 0 : t < 0.75 ? i % 2 : 2 + (i % 2), to.x + side * (34 + 12 * i * 0.6 + 26 * t + 6 * Math.sin(age / 4 + i)) * big, heart - (40 + 118 * t) * big, {layer: 'top', scale: big * 1.35, alpha: t > 0.8 ? (1 - t) / 0.2 : 1});
  }
  if (blown >= 0) for (let i = 0; i < 48; i++) { // stars from the clap, and those that the bear was made of
    if (i % 3 === 2) continue; // no more than 48 pictures at once
    const late = i >= 18, age = blown - (late ? 13 : 0) - some(i, 1) * (late ? 10 : 4), life = 24 + 18 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 2, [px, py] = SPOTS[i % 16];
    const x = to.x + (late ? px * (0.7 + 0.5 * out) + 14 * (some(i, 4) - 0.5) : Math.cos(a) * (40 + 116 * out)) * big, y = late ? floor + (py * (0.95 - 0.12 * out) + 74 * t * t) * big : heart + (Math.sin(a) * (34 + 86 * out) + 40 * t * t) * big;
    still(i % 4 ? 'star' : 'spark', 4, i % 4 ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 && Math.abs(x - to.x) > 40 * big ? 'top' : 'under', flip: side, scale: big * (1.3 - 0.8 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...STAR_BEAR, draw: drawStarBear});
