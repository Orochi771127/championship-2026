// 霜牙貫刺 of the white mammoth (AW37, move 407). Two bowed tusks of ice grow along the floor, left and right of the way, up to
// the foe: a pair of rails. A giant mammoth head of snow slides down on them, faster and faster, ploughs up snow, and tosses
// its brow: left and right of the foe the ends of the tusks swing up out of the floor and close over it.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The rails are laid piece by piece, so that
// they lead anywhere (pack `tusk-rails`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const TUSK_RAILS = Object.freeze({pack: 'tusk-rails', strike: 86, latest: 112, ticks: 164, after: 62, leave: 132});

const PIECES = 8, THICK = i => 1.12 - 0.5 * i / (PIECES - 1), TOTAL = Array.from({length: PIECES}, (_, i) => THICK(i)).reduce((a, b) => a + b); // of one rail; it grows thinner
const SNOW = 0.86; // the size of the head

export function drawTuskRails(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = TUSK_RAILS;
  if (!parts.ready(pack) || tick < 0 || since >= TUSK_RAILS.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - TUSK_RAILS.strike, -0.01), waits = since == null && tick >= TUSK_RAILS.strike, big = size * clamp(Math.max(to.height / 112, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  // The way on the floor, and the two rails beside it: close together at first, bowed out, one on each side of the foe.
  const dx = to.x - from.x, dy = to.y - from.y, floor = Math.hypot(dx, dy / 0.6), ux = floor ? dx / floor : flip, uy = floor ? dy / 0.6 / floor : 0, half = Math.max(58 * big, to.width * 0.5), start = Math.min(46 * size, floor * 0.3);
  const spot = (k, side) => { const run = mix(start, floor + 26 * big, k), off = side * (mix(30 * size, half, k) + 34 * size * Math.sin(Math.PI * Math.min(1, k * 1.05))); return {x: from.x + ux * run - uy * off, y: from.y + (uy * run + ux * off) * 0.6}; };
  const rails = (count, alpha, melt = 0) => {
    const rows = [], long = Math.max(1, floor - start) / TOTAL; // px of the way for a piece of thickness 1
    for (const side of [-1, 1]) for (let i = 0, k = 0; i < PIECES; i++) {
      const next = k + THICK(i) / TOTAL, a = spot(k, side), b = spot(next, side), age = count - i; k = next; if (age <= 0 || melt > i * 0.9 + 5) continue;
      const turn = ((Math.round(Math.atan2((b.y - a.y) / 0.92, b.x - a.x) * 12 / Math.PI) % 12) + 12) % 12, scale = THICK(i) * Math.max(size, long * 1.25 / 46) * (age < 1 ? 0.7 : 1) * (melt > i * 0.9 ? 1 - (melt - i * 0.9) / 7 : 1);
      rows.push([turn, (a.x + b.x) / 2, (a.y + b.y) / 2, scale]);
    }
    for (const clip of ['rim', 'seg']) for (const [turn, x, y, scale] of rows) still(clip, 12, turn, x, y, {layer: 'under', scale, alpha});
  };
  // The head stops before the foe. Where the way leads away from the viewer it stops below its feet.
  const stop = 62 * size + to.width * 0.3 * Math.abs(ux) + 48 * size * Math.max(0, -uy), last = Math.max(floor - stop, 0), away = Math.min(-6 * size, last);
  const ride = run => ({x: floor ? from.x + ux * run : to.x, y: floor ? from.y + uy * run * 0.6 : to.y});
  const horn = (i, alpha, lift = 0) => { for (const side of [1, -1]) still('tusk', 8, i, to.x - side * 84 * big, to.y - (124 + lift) * big, {layer: 'under', flip: side, scale: big * 0.95, alpha}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    horn(blown < 0 ? 0 : 3, alpha);
    const at = ride(last); still(`head-${heading}`, 5, blown < 0 ? 0 : 2, at.x, at.y - 66 * size * SNOW, {layer: 'under', flip, scale: size * SNOW, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  if (tick >= 14 && blown < 32) rails((tick - 14) / 4.3, 1, blown - 14);
  if (tick >= 14 && tick < 52) for (const side of [-1, 1]) { const at = spot(clamp((tick - 14) / 36), side); still('puff', 5, Math.floor(tick / 2) % 3, at.x, at.y, {layer: 'under', flip: side, scale: size * 0.9}); } // snow at the growing ends

  // The head: 0-1 slides, 2 tosses, 3-4 falls to snow.
  const t = clamp((tick - 50) / 34), run = mix(away, last, 0.2 * t + 0.8 * t ** 2), at = ride(run), rise = smooth((tick - 40) / 12);
  if (tick >= 40 && blown < 40) {
    const i = blown >= 28 ? 3 + Math.floor((blown - 28) / 6) : blown >= -3 && !waits || blown >= 0 ? 2 : Math.floor(tick / (t > 0.5 ? 2 : 4)) % 2, kick = blown >= -3 && !waits ? 13 * Math.exp(-Math.max(0, blown) / 6) : 0, shake = waits && blown < 0 ? (tick % 4 < 2 ? 2 : -2) * size : 0;
    still(`head-${heading}`, 5, i, at.x + (ux * kick + shake) * size, at.y + (uy * kick * 0.6) * size - 66 * size * SNOW * mix(0.6, 1, rise), {layer: 'under', flip, scale: size * SNOW * mix(0.5, 1, rise)});
  }
  // The ends of the tusks: 0 lie, 1 swing, 2 over the foe, 3-4 stand, 5-7 to pieces.
  if (tick >= 79 && blown < 46) horn(waits ? Math.floor(tick / 6) % 2 : blown < -4 ? 0 : blown < -1.5 ? 1 : blown < 4 ? 2 : blown < 28 ? (Math.floor(blown) % 12 < 3 ? 4 : 3) : 5 + Math.floor((blown - 28) / 6), 1, blown < -4 ? -9 * clamp((82 - tick) / 3) : 0);
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * 1.02});

  for (let i = 0; i < 40; i++) { // snow that the head throws aside; ice and snow of the blow; the heaps at the end
    if (i % 5 === 4) continue; // no more than 48 pictures at once
    const kind = i < 14 ? 0 : i < 30 ? 1 : 2, age = kind === 0 ? tick - 52 - i * 2.3 : blown - (kind === 2 ? 27 : 0) - some(i, 1) * 6, life = [15, 26 + 10 * some(i, 2), 22][kind]; if (age < 0 || age >= life || kind === 0 && blown > 4) continue;
    const s = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - s) ** 1.7, clip = i % 3 && kind ? 'shard' : 'puff';
    let x = to.x + side * (34 + 124 * some(i, 3) * out) * big, y = to.y + ((some(i, 4) - 0.5) * 48 - (46 + 100 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * s))) * big;
    if (kind === 0) { const born = clamp((52 + i * 2.3 - 50) / 34), here = ride(mix(away, last, 0.2 * born + 0.8 * born ** 2)), off = side * (58 + 52 * out) * size; x = here.x - uy * off; y = here.y + ux * off * 0.6 - (8 + 34 * Math.sin(Math.PI * s)) * size; }
    if (kind === 2 && i % 2) { x = at.x + (some(i, 3) - 0.5) * 150 * size; y = at.y - (10 + 60 * some(i, 5) * (1 - s)) * size; }
    still(clip, clip === 'puff' ? 5 : 4, clip === 'puff' ? Math.min(4, Math.floor(s * 5)) : (i + Math.floor(age / 4)) % 4, x, y, {layer: kind === 1 && i % 3 ? 'top' : 'under', flip: side, scale: (kind ? big : size * 0.72) * (clip === 'puff' ? 0.95 : 1.1), alpha: s > 0.86 ? (1 - s) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...TUSK_RAILS, draw: drawTuskRails});
