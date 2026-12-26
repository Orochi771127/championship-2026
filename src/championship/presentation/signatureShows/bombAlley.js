// 巨核炸彈 of the bean robot (AW26, move 382). A bowling lane of light rolls itself out from it to the foe, board by board, with a
// lamp on each side, and pins of light stand up behind the foe. A giant round bomb with a burning fuse drops on the lane, rolls
// along it faster and faster, and makes a strike: the pins fly, the bomb bursts in an orange ring.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The lane runs in any direction. Each later hit
// in `again` is a smaller blast that throws one more pin (pack `bomb-alley`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const BOMB_ALLEY = Object.freeze({pack: 'bomb-alley', strike: 86, lands: [85, 68, 0.4], latest: 112, ticks: 168, after: 66, echo: 24, leave: 132});

const PINS = [[-32, -52], [32, -52], [-88, -48], [88, -48], [-62, -22], [62, -22]], DROP = 42, ROLL = 52; // the pins round the foe; the bomb falls, and rolls

export function drawBombAlley(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = BOMB_ALLEY;
  if (!parts.ready(pack) || tick < 0 || since >= BOMB_ALLEY.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - BOMB_ALLEY.strike, -0.01), waits = since == null && tick >= BOMB_ALLEY.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  // The lane, measured on the floor: from behind the caster to a little beyond the foe.
  const dx = to.x - from.x, dy = (to.y - from.y) / 0.6, floor = Math.hypot(dx, dy), ux = floor > 1 ? dx / floor : flip, uy = floor > 1 ? dy / floor : 0;
  const long = Math.max(floor + 46 * size, 190 * size), spot = (k, off = 0) => ({x: to.x - ux * k - uy * off, y: to.y + (ux * off - uy * k) * 0.6}); // k: how far before the foe
  const deg = Math.atan2(uy, Math.abs(ux)) * 180 / Math.PI, tile = clamp(Math.round((deg + 90) / 15), 0, 12), count = Math.round(clamp((long + 50 * big) / (37 * size), 5, 13)), gap = (long + 50 * big) / (count - 1);
  const way = Math.abs(deg) < 22.5 ? 'R' : Math.abs(deg) < 67.5 ? 'DR' : 'D', away = deg < -22.5, face = away ? -flip : flip; // rolling away is rolling towards, backwards
  const lane = (j, i, drop, look) => {
    const at = spot(long - gap * j); still('board', 13, tile, at.x, at.y + drop, {layer: 'under', flip, scale: size, ...look});
    if (i >= 0 && j % 3 === 1) for (const off of [-58, 58]) { const p = spot(long - gap * j, off * size); still('lamp', 3, i, p.x, p.y + drop, {layer: 'under', scale: size, ...look}); }
  };

  if (reducedMotion) {
    for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'under', scale: big * 0.62, alpha: 1 - age / 26});
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (let j = 0; j < count; j++) lane(j, -1, 0, {alpha});
    for (const [x, y] of PINS) still('pin', 4, 2, to.x + x * big, to.y + y * big, {layer: 'under', alpha});
    if (blown < 0) { const at = spot(long * 0.6); still(`bomb-${way}`, 9, 0, at.x, at.y - 60 * size, {layer: 'under', flip: face, scale: size, alpha}); } else still('burst', 7, 3, to.x, heart, {layer: 'under', alpha});
    return true;
  }

  // Each further hit: a smaller blast beside the first, and a pin that flies.
  const later = () => { for (const age of again) if (age < BOMB_ALLEY.echo) {
    const n = Math.round(blown - age), side = n % 8 < 4 ? -1 : 1, x = to.x + side * (82 + n % 3 * 7) * big, y = heart + (n % 5 - 3) * 11 * big, t = age / BOMB_ALLEY.echo;
    still('burst', 7, age < 3 ? Math.floor(age / 1.5) : 2 + Math.min(4, Math.floor((age - 3) / 4.3)), x, y, {layer: 'under', scale: big * 0.64, flip: side});
    still('tumble', 8, Math.floor(age / 2.5) % 8, x + side * 120 * t * big, y - (150 * Math.sin(Math.PI * t * 0.8) + 10) * big, {layer: 'under', flip: side, scale: big * 0.9, alpha: t > 0.8 ? (1 - t) / 0.2 : 1});
  } };
  if (since >= BOMB_ALLEY.after) { later(); return true; }

  // The lane: its boards drop into place one after the other; its lamps light up in a row, again and again; it goes board by board.
  const reach = tick >= ROLL ? clamp((tick - ROLL) / (BOMB_ALLEY.strike - ROLL)) ** 1.55 : 0, near = 92 * big, roll = mix(long - 24 * size, near, reach); // where the bomb is
  for (let j = 0; j < count; j++) {
    const age = tick - 11 - j * 25 / count, gone = blown - 16 - j * 16 / count; if (age < 0 || gone >= 9) continue;
    const here = long - gap * j, passed = tick >= ROLL && here > roll - gap, run = Math.floor(tick / 3) % count === j || Math.floor(tick / 3 + count / 2) % count === j;
    lane(j, blown >= 0 && blown < 12 ? (tick % 6 < 3 ? 2 : 1) : age < 6 ? 0 : passed || run && age > 12 ? 2 : 1, gone > 0 ? 3 * gone * size : age < 5 ? -26 * (1 - age / 5) ** 2 * size : 0, {alpha: gone > 0 ? 1 - gone / 9 : clamp((age + 1) / 3)});
  }

  // The pins: grow out of light, tremble when the bomb comes, and fly.
  PINS.forEach(([px, py], j) => {
    const age = tick - 38 - j * 2.4, x = to.x + px * big, y = to.y + py * big; if (age < 0) return;
    if (blown < 1) { const shake = reach > 0.6 || waits ? (Math.floor(tick / 2 + j) % 2 ? 1.6 : -1.6) * big : 0; still('pin', 4, age < 3 ? 0 : age < 7 ? 1 : age < 10 || blown > -2 && !waits ? 3 : 2, x + shake, y, {layer: 'under', scale: big * (age < 13 && age >= 7 ? 1.06 : 1)}); return; }
    const t = (blown - 1) / (30 + 6 * some(j, 1)); if (t >= 1) return;
    const side = Math.sign(px); still('tumble', 8, Math.floor(blown / 3 + j * 3) % 8, x + side * (30 + 90 * some(j, 2)) * t * 1.3 * big, y - (44 + (150 + 60 * some(j, 3)) * Math.sin(Math.PI * t * 0.82) - 20 * t) * big, {layer: 'under', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  });

  // The bomb: falls on the lane, bounces, waits a moment, and rolls.
  if (tick >= DROP - 8 && blown < 1) {
    const fall = clamp((tick - DROP + 8) / 8), hop = fall < 1 ? 250 * (1 - fall ** 1.7) : tick < DROP + 9 ? 26 * Math.sin(Math.PI * (tick - DROP) / 9) : Math.abs(Math.sin(roll / 26 / size)) * 3;
    const at = spot(roll), scale = mix(size, big, reach) * 1.02, turns = Math.floor((long - roll) / (34 * size)) + (waits ? Math.floor(tick / 3) : 0), i = (((away ? -turns : turns) % 9) + 9) % 9;
    still(`bomb-${way}`, 9, i, at.x + (waits ? (tick % 4 < 2 ? 2 : -2) * big : 0), at.y - (60 + hop) * scale, {layer: 'under', flip: face, scale, alpha: clamp(fall * 4)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 10 ? 'under' : 'top', scale: big * 1.12});
  later();

  for (let i = 0; i < 36; i++) { // sparks off the fuse and dust where it lands; then its wall, sparks and smoke
    if (i % 3 === 2) continue; // no more than 48 pictures at once
    const early = i < 14, age = early ? tick - ROLL - i * 2.5 : blown - 1 - some(i, 1) * 6, life = early ? 13 : 24 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, alpha = t > 0.86 ? (1 - t) / 0.14 : 1;
    if (early) { const past = mix(long - 24 * size, near, clamp((i * 2.5) / (BOMB_ALLEY.strike - ROLL)) ** 1.55), at = spot(past + 40 * size, side * 26 * some(i, 3) * size); still('spark', 4, Math.floor(t * 4), at.x + side * 14 * t * size, at.y - (20 + 70 * some(i, 4) + 26 * t) * size, {layer: 'under', scale: size}); continue; }
    const a = some(i, 3) * Math.PI * 2, r = 50 + 108 * some(i, 4) * (1 - (1 - t) ** 2), kind = i % 3, clip = ['shell', 'spark', 'puff'][kind];
    still(clip, 4, kind ? Math.min(3, Math.floor(t * 4)) : i % 4, to.x + Math.cos(a) * r * big, heart + (Math.sin(a) * r * 0.72 - (kind === 2 ? 34 * t : 44 * Math.sin(Math.PI * t * 0.8) - 56 * t * t)) * big, {layer: i % 4 || kind === 2 ? 'under' : 'top', flip: Math.floor(age / 7) % 2 ? side : -side, alpha, scale: big * (kind === 2 ? 1.3 : 1.15)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...BOMB_ALLEY, draw: drawBombAlley});
