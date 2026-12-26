// 星環暗齒 of the star-ring gear spirit (GR26, move 107). The floor breaks open left and right of the foe, and two gears
// come up, taller than a house, one of gold and one of dark red, each with its star and its ruby. They turn, close in behind
// the foe till tooth runs into gap, draw apart once more and slam together: it is ground between them in a spray of sparks.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `twin-gears`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const TWIN_GEARS = Object.freeze({pack: 'twin-gears', strike: 86, lands: [85, 78, 0.37], latest: 112, ticks: 168, after: 64, leave: 132});

const MESH = 88, GRINDS = 26, BITS = [['tooth', 4], ['spark', 4], ['cog', 4], ['spark', 4]]; // half the way between their middles; how long they grind

export function drawTwinGears(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = TWIN_GEARS;
  if (!parts.ready(pack) || tick < 0 || since >= TWIN_GEARS.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - TWIN_GEARS.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 90 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('red', 19, 0, to.x + MESH * big, mid, {layer: 'under', alpha}); still('gold', 19, 0, to.x - MESH * big, mid, {layer: 'under', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-11 turns, 12-14 comes up, 15-18 to pieces.
  if (tick >= 20 && blown < GRINDS + 17) {
    const hit = blown < 0 ? tick : tick - blown, spin = Math.floor((hit < 58 ? Math.max(0, hit - 38) / 3.4 : 5.9 + (hit - 58) / 2) + Math.max(0, blown) * 0.72);
    const i = tick < 38 ? 12 + Math.floor((tick - 20) / 6) : blown < GRINDS ? spin % 12 : 15 + Math.floor((blown - GRINDS) / 4.3);
    const close = mix(146, MESH + 2, smooth((tick - 50) / 20)), apart = blown < 0 ? close + 22 * smooth((blown + 12) / 7) * (1 - smooth((blown + 4) / 4)) : MESH + (blown < GRINDS ? 0 : (blown - GRINDS) * 1.3);
    const work = tick < 38 ? 1.2 : blown < -12 ? (tick > 68 ? 0.8 : 0) : blown < 0 ? 0 : blown < GRINDS ? 1.2 + 3 * Math.exp(-blown / 7) : 0, shake = (tick % 4 < 2 ? work : -work) * big, press = blown >= 0 && blown < 6 ? 1.04 : 1;
    still('red', 19, i, to.x + apart * big, mid + shake, {layer: 'under', scale: big * press}); still('gold', 19, i, to.x - apart * big, mid - shake, {layer: 'under', scale: big * press});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.45 : 1.12)});
  if (blown >= 2 && blown < GRINDS + 4) still('shower', 6, Math.floor(blown / 2.4) % 6, to.x, heart, {layer: 'top', flip: Math.floor(blown / 14.4) % 2 ? -1 : 1, scale: big * (blown > GRINDS - 2 ? 0.8 : 1.05)});

  for (let i = 0; i < 14; i++) { // dust where they come up, on both sides
    const age = tick - 14 - i * 1.8, life = 20; if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1; still('dust', 5, Math.floor(t * 5), to.x + side * (146 + (some(i, 3) - 0.5) * 190 * (0.6 + 0.4 * t)) * big, to.y + (4 + 12 * some(i, 4) - 18 * t) * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big});
  }
  for (let i = 0; i < 10; i++) { // first sparks, as soon as they touch
    const age = tick - 68 - i * 1.7, life = 12; if (age < 0 || age >= life || blown >= 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1; still('spark', 4, Math.floor(t * 4), to.x + side * (8 + 54 * some(i, 3) * t) * big, mid - (46 + 74 * t - 50 * t * t) * big, {layer: 'under', flip: side, scale: big * 1.1});
  }
  for (let i = 0; i < 44; i++) { // teeth, small gears and sparks: some at once, the rest when they break
    const late = i > 19, age = blown - (late ? GRINDS - 1 : 1) - some(i, 1) * (late ? 5 : 16), life = 24 + 14 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, u = (i * 0.618034 % 1) * 2 - 1, side = u < 0 ? -1 : 1, [clip, count] = BITS[late ? i % 4 : i % 5 ? 1 : 0], start = late ? 60 + 70 * some(i, 6) : 16;
    const x = to.x + side * (start + (30 + 124 * Math.abs(u)) * (1 - (1 - t) ** 1.8)) * big, y = mix(late ? mid + (some(i, 7) - 0.5) * 120 * big : heart, to.y + (some(i, 4) - 0.4) * 40 * big, t * t) - (40 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t)) * big;
    still(clip, count, clip === 'spark' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, x, y, {layer: i % 4 && Math.abs(u) > 0.3 ? 'top' : 'under', flip: side, scale: big * (clip === 'cog' ? 0.9 : 1.1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...TWIN_GEARS, draw: drawTwinGears});
