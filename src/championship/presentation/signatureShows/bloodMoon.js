// The blood wolf's special. A red moon rises at its back; it howls three times, the moon beats, and each howl rolls to the
// foe; the last one grows into a wolf's head that shuts its jaws on it. Then the shadow eats the moon.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The howls and the head are drawn for each
// 15 degrees (pack `blood-moon`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const BLOOD_MOON = Object.freeze({pack: 'blood-moon', strike: 86, latest: 112, ticks: 170, after: 66, leave: 132});

const HOWLS = [48, 58, 68]; // it opens its mouth
const FLIGHT = 14, RUSH = 10; // ticks a howl and the head need to the foe

export function drawBloodMoon(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BLOOD_MOON;
  if (!parts.ready(pack) || tick < 0 || since >= BLOOD_MOON.after) return false;
  const {size, chest, heart, flip, ux, uy, angle} = layout(show), blown = since ?? Math.min(tick - BLOOD_MOON.strike, -0.01), rush = blown + RUSH;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const near = clamp(to.height / (120 * size), 0.85, 1.35) * size, tilt = clamp(angle, -60, 60);
  const moon = {x: from.x - flip * 14 * size, y: from.y - from.height * 0.86}, mouth = {x: from.x + ux * from.width * 0.3, y: chest - from.height * 0.2 + uy * 20 * size};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('moon', 12, 4, moon.x, moon.y, {layer: 'under', flip: 1, alpha});
    if (blown >= 0) still('bite', 6, 2, to.x, heart, {layer: 'top', flip: 1, scale: near, alpha});
    return true;
  }

  // 0-3 rises, 4 full, 5-6 beats, 7-11 is eaten.
  if (tick >= 14 && blown < 40) {
    const beat = HOWLS.map(at => tick - at).find(age => age >= 0 && age < 7), up = smooth((tick - 14) / 22);
    const i = tick < 32 ? Math.floor((tick - 14) / 4.5) : blown >= 12 ? 7 + Math.floor((blown - 12) / 5.6) : beat != null ? beat < 4 ? 5 : 6 : 4;
    still('moon', 12, i, moon.x, moon.y + (1 - up) * from.height * 0.5, {layer: 'under', flip: 1, scale: size * 1.05});
    if (tick >= 30 && blown < 16) still('cloud', 2, Math.floor(tick / 16) % 2, moon.x + (tick - 60) * 0.22 * size, moon.y + 34 * size, {layer: 'under', flip: 1, alpha: Math.min(clamp((tick - 30) / 8), clamp((16 - blown) / 8))});
  }
  for (const at of HOWLS) { // each howl is larger than the one before it
    const t = (tick - at - 2) / FLIGHT, n = HOWLS.indexOf(at); if (t < 0 || t >= 1 || rush > RUSH) continue;
    still(`howl-${angle}`, 3, Math.floor(tick / 2) % 3, mix(mouth.x, to.x, t), mix(mouth.y, heart, t), {layer: 'top', scale: mix(size * 0.55, near * (0.8 + 0.18 * n), t), alpha: t > 0.8 ? (1 - t) / 0.2 : 1});
  }
  // The head comes out of the third howl, its jaws wide, and they shut round the foe.
  if (rush >= 0 && blown < 3) {
    const t = clamp(rush / RUSH) ** 1.3, i = blown >= 0 ? 2 : Math.floor(tick / 2) % 2;
    still(`head-${tilt}`, 3, i, mix(mouth.x, to.x, t), mix(mouth.y, heart, t), {layer: 'top', scale: mix(size * 0.7, near * 1.05, t)});
  }
  if (blown >= 3 && blown < 26) still('bite', 6, blown < 6 ? 0 : 1 + Math.floor((blown - 6) / 4), to.x, heart, {layer: 'top', flip: 1, scale: near * 1.1});

  for (let i = 0; i < 26; i++) { // red sparks from the bite, and a few off the moon when it goes
    const own = i > 18, age = blown - (own ? 14 + some(i, 1) * 16 : 1 + some(i, 1) * 5), life = 26 + 22 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, a = some(i, 3) * Math.PI * 2, r = (own ? 60 + 34 * t : (30 + 96 * some(i, 4)) * (1 - (1 - t) ** 3)) * (own ? size : near), spot = own ? moon : {x: to.x, y: heart};
    draw('drop', t, spot.x + Math.cos(a) * r, spot.y + Math.sin(a) * r * 0.7 + (own ? -30 * t : 64 * t * t - 20 * Math.sin(Math.PI * t)) * size, {layer: own || i % 3 === 0 ? 'under' : 'top', flip: 1});
  }
  return true;
}

/** Its own drawings carry the howl: nothing moves its body. */
export const show = Object.freeze({...BLOOD_MOON, draw: drawBloodMoon});
