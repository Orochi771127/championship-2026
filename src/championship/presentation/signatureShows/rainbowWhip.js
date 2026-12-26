// 虹嵐羽刃 of the macaw (AW23, move 373). A rainbow of seven long feathers is drawn out of its wing and stands as an arch over the
// field. It rears up, and the whole arch cracks down on the foe like a whip; it bursts into its feathers, and seven of them,
// one for each colour, come down as swords and stand in the floor round the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The arch is laid of rows of feathers along a
// curve, so it reaches any foe in any direction (pack `rainbow-whip`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const RAINBOW_WHIP = Object.freeze({pack: 'rainbow-whip', strike: 86, lands: [86, 75, 0.31], latest: 112, ticks: 166, after: 64, leave: 132});

const SWORDS = [188, 138, 232, 270, 308, 42, -8].map(a => a * Math.PI / 180); // red to violet, from left to right round the foe
const curve = (p, k) => { const n = 1 - k; return [0, 1].map(v => n * n * n * p[0][v] + 3 * n * n * k * p[1][v] + 3 * n * k * k * p[2][v] + k * k * k * p[3][v]); };
/** Which of the 18 drawings points this way. */
const turned = (x, y) => { const deg = Math.atan2(y, x) * 180 / Math.PI; return clamp(Math.round(((deg < -130 ? deg + 360 : deg) + 105) / 15), 0, 17); };

export function drawRainbowWhip(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = RAINBOW_WHIP;
  if (!parts.ready(pack) || tick < 0 || since >= RAINBOW_WHIP.after) return false;
  const {size, chest, heart, flip, ux} = layout(show), blown = since ?? Math.min(tick - RAINBOW_WHIP.strike, -0.01), waits = since == null && tick >= RAINBOW_WHIP.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  // Three poses of the whip, seen from the caster, x towards the foe: the arch, reared up, and struck. Where the foe is straight
  // above or below, the arch goes out to one side.
  const far = Math.abs(to.x - from.x), down = heart - chest, side = 118 * size * (1 - Math.abs(ux)) ** 0.7, top = Math.min(0, down);
  const root = [-6 * size, -8 * size], arch = [root, [side * 0.7 - 26 * size, top - 168 * size], [far + side + 4 * size, top - 184 * size], [far + side * 0.5 + 34 * size, down - 112 * big]];
  const rear = [root, [side * 0.5 - 60 * size, top - 150 * size], [far * 0.4 + side - 10 * size, top - 262 * size], [far * 0.72 + side + 30 * size, top - 186 * size]];
  const blow = [root, [side - 10 * size, top - 120 * size], [far + side * 1.1 - 44 * size, down - 180 * big], [far + side * 0.24 - 40 * big * Math.abs(ux), down - 74 * big]];
  const lift = smooth((tick - 56) / 20), crack = waits ? 0 : clamp((blown + 9) / 9), wave = Math.sin(tick / 7);
  const at = k => {
    const a = curve(arch, k), r = curve(rear, k), b = curve(blow, k), hit = clamp((crack - k * 0.34) / 0.66) ** 1.7, sway = (waits ? 5 : 3.4) * wave * Math.sin(k * 5) * size * (1 - hit);
    return {x: from.x + flip * mix(mix(a[0], r[0], lift), b[0], hit), y: chest + mix(mix(a[1], r[1], lift), b[1], hit) + sway};
  };
  /** Lays the whip up to `end` (0 to 1), from its tip to its root, so that each row covers the roots of the next. */
  const lay = (end, first, look) => {
    let long = 0; for (let n = 1; n <= 12; n++) { const a = at((n - 1) / 12), b = at(n / 12); long += Math.hypot(b.x - a.x, b.y - a.y); }
    const count = Math.round(clamp(long / (25 * size), 8, 24)), way = k => { const a = at(Math.max(0, k - 0.03)), b = at(k + 0.02); return turned((b.x - a.x) * flip, b.y - a.y); };
    if (first) { const p = at(end); still('tail', 18, way(end), p.x, p.y, {layer: 'under', flip, scale: size * mix(0.62, 1.04, clamp(end * 1.6)), ...look}); }
    for (let n = count - 1; n >= 0; n--) { const k = n / count; if (k > end - 0.02) continue; const p = at(k); still('row', 18, way(k), p.x, p.y, {layer: 'under', flip, scale: size * (0.72 + 0.32 * Math.min(1, k * 2.4)), ...look}); }
  };
  const sword = (j, high, clip, look) => { const s = SWORDS[j], low = Math.sin(s) * 40; still(clip, 7, j, to.x + Math.cos(s) * 108 * big, to.y + (low - 4 - high) * big, {layer: low > 0 ? 'top' : 'under', scale: big * 1.1, ...look}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown >= 0) { still('burst', 6, 3, to.x, heart, {layer: 'under', alpha}); for (const j of [3, 2, 4, 0, 6, 1, 5]) sword(j, 0, 'blade', {alpha}); return true; }
    for (let n = 11; n >= 0; n--) { // the arch, standing still
      const a = curve(arch, n / 11), b = curve(arch, n / 11 + 0.02), i = turned(b[0] - a[0], b[1] - a[1]);
      still(n === 11 ? 'tail' : 'row', 18, i, from.x + flip * a[0], chest + a[1], {layer: 'under', flip, scale: size, alpha});
    }
    return true;
  }

  // The swords behind the foe; the whip; the blow; the swords before it.
  const swords = near => { for (const j of near ? [1, 5] : [3, 2, 4, 0, 6]) {
    const age = blown - 9 - Math.abs(j - 3) * 1.8, fall = clamp(age / 7), over = blown - 42 - some(j, 2) * 6; if (age < 0 || over >= 7) continue;
    const high = 190 * (1 - fall ** 1.6), shake = age >= 7 && age < 13 ? (tick % 4 < 2 ? 1.6 : -1.6) : 0; sword(j, high + shake, over >= 0 ? 'broken' : 'blade', {alpha: over >= 0 ? 1 - over / 7 : clamp(fall * 4)});
  } };
  swords(false);
  if (blown >= 0 && blown < 4) still('burst', 6, Math.floor(blown / 2), to.x, heart, {layer: 'under', scale: big * 1.08});
  if (tick >= 13 && blown < 20) lay(blown < 7 ? smooth((tick - 13) / 31) * 0.94 + 0.06 : 1 - (blown - 7) / 13, blown < 7);
  if (blown >= 4 && blown < 18) still('burst', 6, 2 + Math.floor((blown - 4) / 3.5), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * 1.08});
  swords(true);

  for (let i = 0; i < 48; i++) { // glints on the arch while it stands; then its feathers fly from the blow and fall along its way
    const kind = i < 10 ? 0 : i < 32 ? 1 : 2, age = kind === 0 ? tick - 22 - i * 5.2 : kind === 1 ? blown - some(i, 1) * 4 : blown - 6 - (i - 32) * 0.9, life = [15, 17 + 16 * some(i, 2), 24 + 12 * some(i, 2)][kind]; if (age < 0 || age >= life || !kind && blown > -8 && !waits) continue;
    const t = age / life, turn = i % 2 ? 1 : -1, alpha = t > 0.86 ? (1 - t) / 0.14 : 1;
    if (!kind) { const k = some(i, 3) * smooth((tick - 13) / 31) * 0.9, p = at(k); still('glint', 4, [2, 1, 0, 1, 3][Math.floor(t * 5)], p.x + (some(i, 4) - 0.5) * 40 * size, p.y + (some(i, 5) - 0.5) * 40 * size, {layer: 'under', scale: size}); continue; }
    if (kind === 1) { const a = some(i, 3) * Math.PI * 2, r = 46 + 108 * some(i, 4) * (1 - (1 - t) ** 2); still(i % 5 ? 'plume' : 'glint', i % 5 ? 7 : 4, i % 5 ? i % 7 : Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * r * big, heart + (Math.sin(a) * r * 0.72 - 40 * Math.sin(Math.PI * t * 0.8) + 46 * t * t) * big, {layer: i % 4 ? 'under' : 'top', flip: Math.floor(age / 6) % 2 ? turn : -turn, alpha}); continue; }
    const p = at(1 - (i - 32) / 16); still('plume', 7, i % 7, p.x + (Math.sin(age / 5 + i) * 13 + turn * 16 * some(i, 4)) * size, p.y + (56 * t * t + 14 * t) * size, {layer: 'under', flip: Math.floor(age / 7) % 2 ? turn : -turn, scale: size, alpha});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...RAINBOW_WHIP, draw: drawRainbowWhip});
