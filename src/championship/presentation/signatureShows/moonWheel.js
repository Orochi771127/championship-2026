// 夜月聖斬 (the crescent bearer's special). A full moon opens behind her; night comes over it, and the bright edge that is
// left comes off as a crescent as tall as she is. It rolls along the floor through the foe, turns behind it, flies back over
// its head and is gone in her hand.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `moon-wheel`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const MOON_WHEEL = Object.freeze({pack: 'moon-wheel', strike: 86, lands: [146], latest: 112, ticks: 172, after: 70, leave: 132});

const OFF = 58, GO = -12, BACK = 44; // it comes off the moon at this tick; it sets out, and is back, this many ticks from the hit

export function drawMoonWheel(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = MOON_WHEEL;
  if (!parts.ready(pack) || tick < 0 || since >= MOON_WHEEL.after) return false;
  const {size, heart, flip, far, ux, uy, angle, chest} = layout(show), blown = since ?? Math.min(tick - MOON_WHEEL.strike, -0.01);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const moon = {x: from.x - flip * 14 * size, y: from.y - from.height * 0.5 - 34 * size};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 4) / 10), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('moon', 14, blown < 0 ? 5 : 8, moon.x, moon.y, {layer: 'under', scale: size * 1.3, alpha});
    if (blown >= 0) still('cut', 6, 2, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-4 opens, 5 full, 6-9 night comes over it, 10-13 goes out.
  if (tick >= 6 && blown < 30) {
    const i = tick < 21 ? Math.floor((tick - 6) / 3) : tick < 38 ? 5 : tick < OFF ? 6 + Math.floor((tick - 38) / 7) : blown < 10 ? 9 : 10 + Math.floor((blown - 10) / 5);
    still('moon', 14, i, moon.x, moon.y, {layer: 'under', scale: size * 1.3});
  }

  // Where the crescent is: out to the foe and past it along the floor, then back over its head.
  const beyond = 104 * size;
  const along = s => ({x: from.x + ux * s, y: mix(from.y, to.y, clamp(s / far, 0, 1.6)) - 60 * size * 1.05});
  const past = far + beyond, spot = b => {
    if (b < GO) { const t = smooth((tick - OFF) / 12), start = along(26 * size); return {x: mix(moon.x + flip * 18 * size, start.x, t), y: mix(moon.y, start.y, t)}; }
    if (b < 0) return along(mix(26 * size, far, ((b - GO) / -GO) ** 1.5));
    if (b < 9) return along(far + beyond * (1 - (1 - b / 9) ** 2));
    const t = clamp((b - 9) / (BACK - 9)), turn = along(past), k = t * t * (3 - 2 * t), lift = Math.sin(Math.PI * Math.min(1, k * 1.05)) * (to.height * 0.72 + 40 * size);
    return {x: mix(turn.x, from.x + flip * 20 * size, k), y: mix(turn.y, chest, k) - lift};
  };
  if (tick >= OFF && blown < BACK) {
    const here = spot(blown), fast = blown >= GO, turn = Math.floor(fast ? tick / 1.5 : (tick - OFF) / 5) % 12, home = clamp((blown - 28) / 16), scale = size * mix(1.12, 0.4, home);
    // Before the foe only as it goes through it.
    const layer = blown > -5 && blown < 4 ? 'top' : blown >= 9 ? 'top' : 'under';
    if (fast) still('blur', 12, turn, here.x, here.y, {layer, scale: scale * 1.06});
    still('wheel', 12, turn, here.x, here.y, {layer, scale});
  }

  // The cut in the floor, piece by piece where it has passed.
  const reach = 64 * size * Math.max(0.72, 1 / Math.hypot(ux, uy / 0.6));
  for (let s = 40 * size, i = 0; s < far + beyond * 0.8 && i < 16; s += reach, i++) {
    const when = s <= far ? GO - GO * clamp((s - 26 * size) / (far - 26 * size)) ** (1 / 1.5) : (s - far) / beyond * 5, age = blown - when - 1; if (age < 0 || age >= 34) continue;
    still(`furrow-${angle}`, 5, age < 4 ? 0 : 1 + Math.floor((age - 4) / 7.6), along(s).x, along(s).y + 62 * size, {layer: 'under'});
  }
  if (blown >= 0 && blown < 24) still('cut', 6, Math.floor(blown / 4), to.x, heart, {layer: 'top', scale: size * clamp(to.height / (120 * size), 0.8, 1.35)});

  // Splinters of moonlight: they fall off the moon as it wanes, and out of the foe.
  for (let i = 0; i < 26; i++) {
    const first = i < 10, age = first ? tick - 40 - i * 3 : blown - some(i, 1) * 5, life = 30 + some(i, 2) * 26; if (age < 0 || age >= life) continue;
    const t = age / life, a = some(i, 3) * Math.PI * 2, r = first ? 78 * size : (24 + 84 * some(i, 4)) * size * (1 - (1 - t) ** 3), at = first ? moon : {x: to.x, y: heart};
    draw(i % 2 ? 'shard-a' : 'shard-b', t, at.x + Math.cos(a) * r + Math.sin(age / 8 + i) * 5 * size, at.y + Math.sin(a) * r * 0.8 + (first ? 44 : 30) * t * t * size, {layer: first ? 'under' : 'top'});
  }
  return true;
}

/** Her own drawings carry the leap and the stroke: nothing moves her body. */
export const show = Object.freeze({...MOON_WHEEL, draw: drawMoonWheel});
