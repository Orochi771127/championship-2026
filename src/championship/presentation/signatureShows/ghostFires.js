// 蒼焰鬼火陣 of the gold knight in blue fire (AW30, move 475). Three small ghost fires fly from him and stand up in a triangle round the
// foe, as high as houses, each with his golden helmet for a face. From one to the next runs the stroke of a sword and stays
// as a glowing line, three times; then all three lines and all three fires burn up at once.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The small fires fly in any direction (pack
// `ghost-fires`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const GHOST_FIRES = Object.freeze({pack: 'ghost-fires', strike: 86, lands: [85, 67, 0.4], latest: 112, ticks: 166, after: 64, leave: 132});

// Where the fires stand (from the foe's feet), their size and when they come: left, right, behind. Then the strokes between them.
const FIRES = [{x: -108, y: 10, scale: 0.84, born: 28}, {x: 108, y: 10, scale: 0.84, born: 33}, {x: 0, y: -26, scale: 1.08, born: 38}];
const STROKES = [{clip: 'low', x: 0, y: -10, side: 1, at: 54}, {clip: 'side', x: 62, y: -116, side: 1, at: 61}, {clip: 'side', x: -62, y: -116, side: -1, at: 68}];

export function drawGhostFires(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = GHOST_FIRES;
  if (!parts.ready(pack) || tick < 0 || since >= GHOST_FIRES.after) return false;
  const {size, chest, heart, flip} = layout(show), blown = since ?? Math.min(tick - GHOST_FIRES.strike, -0.01), waits = since == null && tick >= GHOST_FIRES.strike, big = size * clamp(Math.max(to.height / 104, to.width / 88) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const {x, y, scale} of [FIRES[2], FIRES[0], FIRES[1]]) still('ghost', 12, blown < 0 ? 3 : 8, to.x + x * big, to.y + (y - 100 * scale) * big, {layer: 'under', scale: big * scale, alpha});
    for (const {clip, x, y, side} of STROKES) still(clip, 8, blown < 0 ? 2 : 5, to.x + x * big, to.y + y * big, {layer: 'under', flip: side, alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The small fires that fly out of him, each to its place, with sparks behind.
  for (const [n, {x, y, born}] of FIRES.entries()) for (let j = 0; j < 4; j++) {
    const go = 9 + n * 4, t = (tick - go - j * 2) / (born - go); if (t < 0 || t >= 1) continue;
    const k = smooth(t), px = mix(from.x, to.x + x * big, k) + (n - 1) * 34 * Math.sin(Math.PI * k) * size, py = mix(chest, to.y + (y - 20) * big, k) - (n === 2 ? 74 : 44) * Math.sin(Math.PI * k) * size;
    if (j) still('ember', 4, j, px, py, {layer: 'top', scale: size * 1.2}); else still('wisp', 4, Math.floor(tick / 3 + n) % 4, px, py, {layer: 'top', flip, scale: size * 0.95});
  }

  // The three fires: 0-2 shoots up, 3-6 burns, 7 its eyes flare, 8 white-hot, 9-11 goes out.
  for (const n of [2, 0, 1]) {
    const {x, y, scale, born} = FIRES[n], age = tick - born, out = blown - 18 - n * 2; if (age < 0 || out >= 18) continue;
    const own = STROKES[n].at, strikes = blown < 0 && !waits && tick >= own - 3 && tick < own + 5, i = age < 9 ? Math.floor(age / 3) : out >= 0 ? 9 + Math.floor(out / 6) : blown >= 0 && blown < 11 ? 8 : strikes || blown > -8 && blown < 0 ? 7 : 3 + Math.floor(tick / 5 + n) % 4;
    const lean = strikes ? [5, 0, -5][n] : 0, swell = blown >= 0 && blown < 5 ? 1.1 : strikes ? 1.05 : waits ? 1 + 0.015 * Math.sin(tick + n * 2) : 1;
    still('ghost', 12, i, to.x + (x + lean) * big, to.y + (y - 100 * scale * swell) * big, {layer: 'under', flip: n === 1 ? -1 : 1, scale: big * scale * swell});
  }
  // The strokes: 0 runs, 1 whole, 2-3 a glowing line, 4-6 burns high, 7 dies.
  for (const {clip, x, y, side, at} of STROKES) {
    const age = tick - at; if (age < 0 || blown >= 24) continue;
    const i = blown >= 0 ? (blown < 9 ? 4 + Math.floor(blown / 3) % 2 : blown < 17 ? 6 : 7) : age < 2 && !waits ? 0 : age < 6 && !waits ? 1 : 2 + Math.floor(tick / 4) % 2;
    still(clip, 8, i, to.x + x * big, to.y + y * big, {layer: clip === 'low' && (blown < 0 || blown > 5) ? 'top' : 'under', flip: side});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * (blown < 4 ? 1.4 : 1.12)});

  for (let i = 0; i < 46; i++) { // sparks that rise from the fires; then a storm of them, and the last ones from where they stood
    const early = i < 14, late = i > 35, age = early ? (tick - 36 - i * 2.6) % (waits ? 26 : 1e9) : blown - some(i, 1) * 7 - (late ? 20 : 0), life = early ? 26 : 22 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, base = FIRES[i % 3], spread = early || late ? base.x + (some(i, 3) - 0.5) * 64 : side * (26 + 126 * some(i, 3) * (1 - (1 - t) ** 1.8));
    const px = to.x + (spread + 6 * Math.sin(age / 5 + i)) * big, py = to.y + (early || late ? base.y - 20 - 130 * some(i, 4) - 60 * t : -20 - 90 * some(i, 4) - 96 * t) * big;
    still('ember', 4, Math.min(3, Math.floor(t * 4)), px, py, {layer: early || i % 3 === 0 ? 'under' : 'top', flip: side, scale: big * (early ? 1 : 1.35), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...GHOST_FIRES, draw: drawGhostFires});
