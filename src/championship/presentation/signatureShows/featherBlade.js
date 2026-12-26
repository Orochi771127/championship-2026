// 曜羽霜刃 of the feathered lancer (UL05). Golden feathers float down round the foe and turn into swords, eight in a ring, all
// pointing at it; one after the other they go in, frost spreads under it, and a sword as high as a tower comes down behind it.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `feather-blade`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const FEATHER_BLADE = Object.freeze({pack: 'feather-blade', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

const SWORDS = 8;

export function drawFeatherBlade(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FEATHER_BLADE;
  if (!parts.ready(pack) || tick < 0 || since >= FEATHER_BLADE.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - FEATHER_BLADE.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 96) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // Where sword k stands: on a ring round the foe, seen from above, its point to the middle of it.
  const sword = (k, turn, r, look) => {
    const a = k / SWORDS * Math.PI * 2 + turn, dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.56, points = Math.atan2(-dy, -dx) / Math.PI * 12;
    still('blade', 24, ((Math.round(points) % 24) + 24) % 24, to.x + dx, heart + dy - 6 * big, {layer: dy > 0 ? 'top' : 'under', ...look});
  };
  const far = Math.max(100 * big, to.width * 0.7 + 44 * big);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('rime', 10, blown < 0 ? 2 : 5, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) for (let k = 0; k < SWORDS; k++) sword(k, 0.2, far, {alpha}); else still('great', 9, 0, to.x, to.y + 6 * big, {layer: 'under', alpha});
    return true;
  }

  if (tick >= 60 && blown < 36) still('rime', 10, tick < 80 ? Math.floor((tick - 60) / 4) : blown < 20 ? 5 : 6 + Math.floor((blown - 20) / 4), to.x, to.y, {layer: 'under'});
  for (let k = 0; k < SWORDS; k++) {
    const born = 14 + k * 3, enter = 68 + (k * 3 % SWORDS) * 2, age = tick - born; if (age < 0 || tick >= enter + 5 || blown >= 0) continue;
    const turn = 0.2 + 1.5 * smooth(tick / 62), a = k / SWORDS * Math.PI * 2 + turn;
    if (age < 14) { still('plume', 6, Math.floor(age / 2.4) % 6, to.x + Math.cos(a) * far + 8 * Math.sin(age / 3) * big, heart + Math.sin(a) * far * 0.56 - (1 - age / 14) * 120 * big, {layer: Math.sin(a) > 0 ? 'top' : 'under'}); continue; }
    const back = 16 * smooth((tick - enter + 9) / 8), into = clamp((tick - enter) / 4) ** 2;
    sword(k, turn, mix(far + back * big, 34 * big, into), {alpha: into > 0.9 ? 0.6 : 1});
  }
  if (tick >= 68 && blown < 0) for (let k = 0; k < SWORDS; k++) { const age = tick - 72 - (k * 3 % SWORDS) * 2, a = k / SWORDS * Math.PI * 2 + 1.7; if (age >= 0 && age < 8) still('flake', 4, Math.floor(age / 2), to.x + Math.cos(a) * 30 * big, heart + Math.sin(a) * 20 * big, {layer: 'top', scale: big * 1.7}); }

  // The great sword: comes down behind the foe, rime runs over it, it breaks.
  if (blown >= -5 && blown < 34) {
    const down = clamp((blown + 5) / 5) ** 2, i = blown < 0 ? 0 : blown < 5 ? 1 : blown < 12 ? 2 : blown < 20 ? 3 : 4 + Math.floor((blown - 20) / 2.8), shake = blown > 0 && blown < 9 ? (tick % 4 < 2 ? 2 : -2) * (1 - blown / 9) * big : 0;
    if (i < 9) still('great', 9, i, to.x + shake, to.y - 4 * big - (1 - down) * 300 * big, {layer: 'under', scale: big * 1.08, alpha: clamp((blown + 5) / 2)});
  }
  if (blown >= 0 && blown < 5) still('burst', 7, Math.floor(blown / 2.5), to.x, to.y - 6 * big, {layer: 'under'});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 5 ? 2 : 2 + Math.floor((blown - 5) / 5.1), to.x, to.y + 10 * big, {layer: 'top'});

  for (let i = 0; i < 34; i++) { // feathers, frost and pieces of the swords
    const age = blown - some(i, 1) * 6 - (i % 3 ? 0 : 16), life = 28 + 20 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, way = side * (24 + 130 * some(i, 3) * (1 - (1 - t) ** 2)) * big, floor = to.y + (some(i, 4) - 0.4) * 44 * big;
    const clip = i % 3 === 0 ? 'chip' : i % 3 === 1 ? 'flake' : 'plume', count = clip === 'plume' ? 6 : 4, high = clip === 'chip' ? 150 * some(i, 5) * (1 - t * t) : clip === 'plume' ? 120 * Math.sin(Math.PI * Math.min(1, t * 1.02)) * (0.5 + 0.5 * some(i, 5)) : 40 + 90 * some(i, 5) - 40 * t;
    still(clip, count, clip === 'flake' ? Math.floor(t * 4) : Math.floor(age / 4 + i) % count, to.x + way, floor - high * big, {layer: i % 4 ? 'top' : 'under', flip: side, alpha: t > 0.85 ? (1 - t) / 0.15 : 1});
  }
  return true;
}

/** Its own drawings carry the thrust: nothing moves its body. */
export const show = Object.freeze({...FEATHER_BLADE, draw: drawFeatherBlade});
