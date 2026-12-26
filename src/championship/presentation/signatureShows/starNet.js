// 星雷電珠 of the star-thunder beetle (MA12, move 178). Golden stars leave its shell, fly up behind the foe and are joined by
// lines: a stag beetle of night sky, twice as high as the foe. Lightning runs once along the lines from its tail to its jaws;
// then it tips over and falls as a net of light, which draws tight and strikes.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `star-net`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const STAR_NET = Object.freeze({pack: 'star-net', strike: 86, lands: [107, 107, 0.2], latest: 112, ticks: 166, after: 64, leave: 132});

// Where its stars stand (the right half, then the middle ones), from the tail up.
const HALF = [[122, 160], [102, 112], [62, 92], [146, 82], [114, 46], [58, 42], [54, -8], [100, -26], [122, -72], [32, -44], [84, -122], [40, -98], [30, -156]];
const PLACES = [[0, 150], [0, 26], [0, -34], ...HALF.flatMap(([x, y]) => [[x, y], [-x, y]])];

export function drawStarNet(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = STAR_NET;
  if (!parts.ready(pack) || tick < 0 || since >= STAR_NET.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - STAR_NET.strike, -0.01), waits = since == null && tick >= STAR_NET.strike, big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const sky = to.y - 162 * big, wide = big * 0.92;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('beetle', 15, 4, to.x, sky, {layer: 'under', scale: wide, alpha});
    else { still('net-back', 8, 2, to.x, to.y - 4 * big, {layer: 'under', alpha}); still('net-front', 8, 2, to.x, to.y - 4 * big, {layer: 'top', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'under', alpha}); }
    return true;
  }

  // Its stars fly one after the other in a bow to their places and wait there.
  const shell = {x: from.x - flip * from.width * 0.1, y: from.y - from.height * 0.72};
  if (tick < 49) PLACES.forEach(([px, py], i) => {
    const age = tick - 10 - i * 0.62; if (age < 0) return;
    const t = smooth(age / 18), gx = to.x + px * wide, gy = sky + py * wide, bow = Math.sin(Math.PI * t) * (some(i, 1) - 0.3) * 70 * size;
    still('star', 4, t < 1 ? Math.floor(age / 3) % 4 : Math.floor(tick / 5 + i) % 2 * 2 + 1, mix(shell.x, gx, t) + bow, mix(shell.y, gy, t) - bow * 0.6, {layer: 'under', flip: px < 0 ? -1 : 1, scale: size * (t < 1 ? 1.15 : 0.8)});
    if (t > 0.1 && t < 0.92 && i % 2) { const k = smooth((age - 3) / 18), b = Math.sin(Math.PI * k) * (some(i, 1) - 0.3) * 70 * size; still('mote', 4, 1 + i % 3, mix(shell.x, gx, k) + b, mix(shell.y, gy, k) - b * 0.6, {layer: 'under', scale: size}); }
  });
  // 0-2 the lines, 3 the night fills it, 4-5 twinkles, 6-9 lightning runs up, 10-11 all lit, 12-14 tips over and falls.
  if (tick >= 38 && blown < -3 && !waits) {
    const i = tick < 47 ? Math.floor((tick - 38) / 3) : tick < 50 ? 3 : tick < 60 ? 4 + Math.floor(tick / 5) % 2 : tick < 73 ? 6 + Math.floor((tick - 60) / 3.25) : blown < -9 ? 10 + Math.floor(tick / 2) % 2 : 12 + Math.floor((blown + 9) / 2);
    const fall = clamp((blown + 9) / 6) ** 2;
    still('beetle', 15, i, to.x + (tick > 72 && blown < -9 ? (tick % 4 < 2 ? 1.2 : -1.2) * big : 0), sky - (blown > -15 ? 7 * smooth((blown + 15) / 6) * big : 0) + fall * 26 * big, {layer: 'under', scale: wide * (tick < 50 && tick >= 47 ? 1.05 : 1)});
  }
  // The net: 0 wide in the air, 1 comes down, 2 lies on it, 3-4 tight and live, 5-7 to pieces.
  if ((blown >= -4 || waits) && blown < 25) {
    const i = waits ? 0 : blown < -2 ? 0 : blown < 0 ? 1 : blown < 3 ? 2 : blown < 10 ? 3 + Math.floor(blown / 2) % 2 : 5 + Math.floor((blown - 10) / 5), pull = i > 2 && i < 5 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0;
    const y = to.y - 4 * big + (waits ? (-30 + 6 * Math.sin(tick / 3)) * big : 0);
    still('net-back', 8, i, to.x + pull, y, {layer: 'under', scale: big * 1.04}); still('net-front', 8, i, to.x + pull, y, {layer: 'top', scale: big * 1.04});
  }
  if (blown >= 1 && blown < 28) still('burst', 7, blown < 5 ? Math.floor((blown - 1) / 2) : 2 + Math.floor((blown - 5) / 4.6), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * 1.24});

  for (let i = 0; i < 40; i++) { // sparks round the lit beetle; then stars and lightning thrown out, the stars fall like snow
    const early = i < 12, age = early ? (tick - 60 - i * 2.1) % (waits ? 16 : 1e9) : blown - 2 - some(i, 1) * 10, life = early ? 14 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, a = some(i, 3) * Math.PI * 2, side = i % 2 ? 1 : -1, clip = early ? (i % 3 ? 'spark' : 'mote') : ['star', 'mote', 'spark'][i % 3];
    const x = early ? to.x + Math.cos(a) * (96 + 40 * t) * big : to.x + side * (30 + 128 * some(i, 4) * (1 - (1 - t) ** 1.9)) * big;
    const y = early ? sky + Math.sin(a) * (120 + 30 * t) * big : heart - ((some(i, 5) - 0.25) * 120 * (1 - (1 - t) ** 2) - 74 * t * t) * big;
    still(clip, 4, clip === 'mote' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 3 + i) % 4, x, y, {layer: early || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (clip === 'star' ? 1 - 0.5 * t : 1.2), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...STAR_NET, draw: drawStarNet});
