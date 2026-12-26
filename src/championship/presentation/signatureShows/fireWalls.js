// 赤棘焰息 of the red-thorn tyrant (MA41, move 229). Its breath becomes three walls of fire that roll like breakers from it to the
// foe, each higher than the last, black stripes like its hide in them and its golden back thorns along their crests. The first
// two break on the foe; the third rears up behind it as tall as a house, leans over, and falls on it.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The walls roll in any direction (pack
// `fire-walls`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const FIRE_WALLS = Object.freeze({pack: 'fire-walls', strike: 86, lands: [85, 86, 0.09], latest: 112, ticks: 168, after: 66, leave: 132});

const WALLS = [[12, 46, 0.56], [28, 60, 0.78], [44, 73, 1]]; // sets off, is there, how big

export function drawFireWalls(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FIRE_WALLS;
  if (!parts.ready(pack) || tick < 0 || since >= FIRE_WALLS.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - FIRE_WALLS.strike, -0.01), waits = since == null && tick >= FIRE_WALLS.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y - 12 * big, mid = foot - 100 * big; // the tower's pivot is 100 above the floor

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(`wave-${heading}`, 5, 0, mix(from.x, to.x, 0.4), mix(from.y, to.y, 0.4), {layer: 'under', flip, scale: size * 0.7, alpha}); still('tower', 10, blown < 0 ? 3 : 5, to.x, mid, {layer: 'under', alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The floor they have rolled over glows and cools.
  const dx = to.x - from.x, dy = to.y - from.y, far = Math.hypot(dx, dy / 0.6), marks = Math.round(clamp(far / (44 * size), 1, 8));
  for (let i = 0; i < marks; i++) {
    const k = (i + 0.8) / (marks + 0.6), age = tick - mix(16, 44, k), over = blown - 2 - k * 8; if (age < 0 || over >= 20) continue;
    still('scorch', 4, over >= 0 ? 2 + Math.floor(over / 10) : Math.floor(tick / 7 + i) % 2, from.x + dx * k, from.y + dy * k + 3 * size, {layer: 'under', flip: i % 2 ? 1 : -1, scale: size * mix(0.9, 1.4, k)});
  }
  // The two that break on the foe, and the third until it is there.
  const rolling = WALLS.map(([go, there, high], i) => ({i, t: (tick - go) / (there - go), age: tick - there, high})).filter(w => w.t >= 0 && (w.i < 2 ? w.age < 10 : w.t < 1) && blown < 0);
  for (const w of rolling.sort((a, b) => dy > 0 ? a.t - b.t : b.t - a.t)) {
    const t = Math.min(1, w.t), run = 0.12 + 0.82 * (t * 0.55 + 0.45 * t * t), broke = w.age >= 0, up = smooth(t * 3.2);
    still(`wave-${heading}`, 5, broke ? 3 + Math.floor(w.age / 5) : Math.floor(tick / 4 + w.i) % 3, from.x + dx * run, from.y + dy * run, {layer: 'under', flip, scale: size * w.high * (0.4 + 0.6 * up) * 1.06});
  }
  // The third behind the foe: 0-1 rears up, 2-4 leans over, 5-6 falls, 7-9 dies down.
  if (tick >= 70 && blown < 30) {
    const i = tick < 73 ? 0 : tick < 76 ? 1 : waits || blown < -3 ? 2 + Math.floor(tick / 4) % 2 : blown < 0 ? 4 : blown < 3 ? 5 : blown < 12 ? 6 : 7 + Math.floor((blown - 12) / 6), shake = blown >= 0 && blown < 9 || tick < 76 ? (tick % 4 < 2 ? 2.2 : -2.2) * big : 0;
    still('tower', 10, i, to.x + shake, mid + (blown >= 0 ? 10 : 0) * big, {layer: 'under', flip, scale: big * (blown >= 0 && blown < 4 ? 1.08 : 1)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.14});

  for (let i = 0; i < 44; i++) { // fire that flies off the walls; sparks before the third; then fire, thorns and sparks
    const kind = i < 12 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 16 - i * 4.4 : kind === 1 ? (tick < 72 + (i - 12) * 1.4 ? -1 : (tick - 72 - (i - 12) * 1.4) % 18) : blown - some(i, 1) * 9, life = [20, 18, 24 + 22 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = some(i, 7) < 0.5 ? 1 : -1, k = clamp((tick - age - 12) / 60), clip = kind === 0 ? (i % 3 ? 'flame' : 'ember') : kind === 1 ? 'ember' : ['flame', 'thorn', 'ember'][i % 3], count = clip === 'flame' ? 5 : 4, out = 1 - (1 - t) ** 1.8, a = some(i, 3) * Math.PI * 2;
    const x = kind === 0 ? from.x + dx * k + side * (14 + 40 * some(i, 4)) * size : kind === 1 ? to.x + side * (30 + 90 * some(i, 4)) * big : to.x + Math.cos(a) * (36 + 116 * some(i, 4) * out) * big;
    const y = kind === 0 ? from.y + dy * k - (20 + 60 * t) * size : kind === 1 ? foot - (20 + 110 * t) * big : heart + (Math.sin(a) * (30 + 84 * some(i, 5) * out) + (clip === 'thorn' ? 84 * t * t - 20 : -46 * t)) * big;
    still(clip, count, clip === 'thorn' ? Math.floor(age / 3 + i) % 4 : Math.min(count - 1, Math.floor(t * count)), x, y, {layer: kind === 1 || i % 3 === 0 ? 'under' : 'top', flip: side, scale: (kind ? big : size) * [0.8, 1.2, 1.25][kind], alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FIRE_WALLS, draw: drawFireWalls});
