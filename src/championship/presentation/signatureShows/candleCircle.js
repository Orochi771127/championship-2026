// 燭火飛珠 of the candle spirit (GR11). A ring of wax is poured round the foe and seven big candles with red bows grow on it; one
// after the other they are lit. Their light leaves them as pearls of flame that fly to the middle and circle the foe; the
// spirit blows, and all of it twists into one pillar of fire.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `candle-circle`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CANDLE_CIRCLE = Object.freeze({pack: 'candle-circle', strike: 86, lands: [49, 34, 0.41], latest: 112, ticks: 164, after: 66, leave: 132});

// Where each stands on the ring (sideways, in depth), tall or short, how large; in the order they are lit.
const CANDLES = [[-0.62, 0.8, 'stub', 0.82], [-1.04, 0.12, 'candle', 0.86], [-0.76, -0.6, 'candle', 0.94], [0, -1, 'candle', 1.06], [0.76, -0.6, 'candle', 0.94], [1.04, 0.12, 'candle', 0.86], [0.62, 0.8, 'stub', 0.82]];

export function drawCandleCircle(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CANDLE_CIRCLE;
  if (!parts.ready(pack) || tick < 0 || since >= CANDLE_CIRCLE.after) return false;
  const {size, chest, heart, flip, ux, uy} = layout(show), blown = since ?? Math.min(tick - CANDLE_CIRCLE.strike, -0.01), big = size * clamp(Math.max(to.height / 100, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const spot = ([u, v]) => ({x: to.x + u * 106 * big, y: to.y + v * 42 * big});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('seal', 10, 4, to.x, to.y, {layer: 'under', alpha});
    if (blown >= 0) still('pillar', 12, 4, to.x, to.y, {layer: 'under', alpha});
    for (const row of CANDLES) { const at = spot(row); still(row[2], 14, blown < 0 ? 4 : 8, at.x, at.y, {layer: row[1] > 0.5 ? 'top' : 'under', scale: big * row[3], alpha}); }
    return true;
  }

  if (tick >= 10 && blown < 34) still('seal', 10, tick < 25 ? Math.floor((tick - 10) / 5) : blown < 10 ? 3 + Math.floor(tick / 6) % 3 : 6 + Math.floor((blown - 10) / 6), to.x, to.y, {layer: 'under'});

  const pillar = () => { // 0-2 up, 3-6 twists, 7-11 comes apart
    const age = blown + 2, i = age < 6 ? Math.floor(age / 2) : blown < 20 ? 3 + Math.floor(age / 3) % 4 : 7 + Math.floor((blown - 20) / 4.8);
    if (age >= 0 && i < 12) still('pillar', 12, i, to.x, to.y - 2 * big, {layer: 'under', scale: big * 1.04});
  };
  // Each candle grows, is lit in its turn, gives its light away, and breaks after the blow.
  for (const n of [3, 2, 4, 1, 5, 0, 6]) {
    if (n === 1) pillar(); // before the three at the back, behind the others
    const row = CANDLES[n], at = spot(row), born = 12 + n * 1.5, lit = 27 + n * 4.4, spent = 63 + n * 1.6, fall = 14 + some(n, 4) * 8;
    if (tick < born || blown >= fall + 16) continue;
    const i = tick < born + 9 ? Math.floor((tick - born) / 3) : tick < lit ? 3 : tick < spent ? 4 + Math.floor(tick / 5 + n) % 4 : blown < fall ? 8 + Math.floor(tick / 7 + n) % 2 : 10 + Math.floor((blown - fall) / 4);
    still(row[2], 14, i, at.x, at.y, {layer: row[1] > 0.5 ? 'top' : 'under', flip: n % 2 ? 1 : -1, scale: big * row[3]});
  }
  // The pearls: from the wick up and to the middle, then round the foe, ever closer.
  if (blown < 1) for (let n = 0; n < 7; n++) {
    const row = CANDLES[n], spent = 63 + n * 1.6, age = tick - spent; if (age < 0) continue;
    const at = spot(row), wick = at.y - (row[2] === 'stub' ? 62 : 118) * big * row[3], t = smooth(age / 12), a = n / 7 * Math.PI * 2 + tick * 0.17, r = (60 - 30 * clamp((blown + 7) / 7)) * big;
    still('pearl', 4, Math.floor(tick / 3 + n) % 4, mix(at.x, to.x + Math.cos(a) * r, t), mix(wick, heart + Math.sin(a) * r * 0.42 - 8 * big, t) - 30 * Math.sin(Math.PI * t) * big, {layer: t > 0.6 && Math.sin(a) > 0 || row[1] > 0.5 && t < 0.4 ? 'top' : 'under', scale: big * 0.92});
  }
  // Its breath: curls of air from the mouth to the foe.
  if (tick >= 66 && blown < 4) for (let n = 0; n < 6; n++) {
    const t = (tick - 66 - n * 2.2) / 12; if (t < 0 || t >= 1) continue;
    const off = (n % 2 ? 1 : -1) * 9 * size * Math.sin(Math.PI * t);
    still('puff', 4, Math.floor(t * 4), mix(from.x + ux * from.width * 0.4, to.x, t) - uy * off, mix(chest, heart, t) + ux * off, {layer: 'top', flip, scale: size * (0.6 + 0.6 * t)});
  }

  if (blown >= 0 && blown < 19) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3), to.x, to.y - 26 * big, {layer: blown < 4 ? 'under' : 'top', scale: big * 0.98});
  if (blown >= 2 && blown < 32) still('coil', 6, blown < 24 ? Math.floor(blown / 3) % 4 : 4 + Math.floor((blown - 24) / 4), to.x, to.y - 2 * big, {layer: 'top'});

  for (let i = 0; i < 40; i++) { // sparks over the wicks, then wax and sparks out of the pillar
    const early = i < 14, age = early ? tick - 30 - i * 3.6 : blown - some(i, 1) * 20, life = early ? 20 : 26 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = !early && i % 3 === 0 ? 'drop' : 'ember';
    const x = to.x + side * (early ? 34 + 76 * some(i, 3) : 22 + 128 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, y = to.y - (early ? 60 + 70 * some(i, 4) + 40 * t : clip === 'drop' ? 20 + 110 * some(i, 5) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.86 * t)) : 20 + 170 * some(i, 5) * t ** 0.7) * big;
    still(clip, 4, Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side});
  }
  return true;
}

/** Its own drawings carry the breath: nothing moves its body. */
export const show = Object.freeze({...CANDLE_CIRCLE, draw: drawCandleCircle});
