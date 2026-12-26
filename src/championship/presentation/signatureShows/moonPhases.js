// 月鐮冥月 of the violet rabbit reaper (AW11, move 467). Three scythes stand behind the foe like the hands of a clock; their blades
// are the new, the half and the full moon, and light up one after the other. The new moon swings over to one side, the half
// moon to the other; the full moon is eclipsed, leans back on the caster's side, and falls on the foe like an axe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `moon-phases`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const MOON_PHASES = Object.freeze({pack: 'moon-phases', strike: 86, lands: [85, 84, 0.26], latest: 112, ticks: 164, after: 62, leave: 132});

const REACH = 146, FALL = 7; // from the end of its handle to the middle of the full moon; the ticks of its fall
// The two that swing first: drawing, side, the tick it comes, the tick it swings.
const FIRST = [['new', 1, 12, 56], ['half', -1, 22, 65]];

export function drawMoonPhases(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = MOON_PHASES;
  if (!parts.ready(pack) || tick < 0 || since >= MOON_PHASES.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - MOON_PHASES.strike, -0.01), waits = since == null && tick >= MOON_PHASES.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3), tall = big * 1.12;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: tall, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // Where the handles meet; and where the last one stands, so that its moon comes down on the foe (80 degrees from upright).
  const foot = {x: to.x, y: to.y - 22 * big}, axe = {x: to.x - flip * REACH * 0.985 * tall, y: heart - 8 * big + REACH * 0.174 * tall};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const [clip, side] of FIRST) still(clip, 13, 2, foot.x, foot.y, {layer: 'under', flip: side * flip, alpha});
    still('full', 17, blown < 0 ? 2 : 5, foot.x, foot.y, {layer: 'under', flip, alpha}); if (blown >= 0) still('cut', 6, 3, to.x, heart, {layer: 'under', flip, alpha});
    return true;
  }

  // 0-3 its light grows, 4 draws back, 5-9 swings, 10-12 to pieces.
  for (const [clip, side, born, swing] of FIRST) {
    const age = tick - born, go = tick - swing; if (age < 0 || go >= 32) continue;
    const i = go < 0 ? (age < 9 ? 0 : age < 14 ? 1 : 2 + (Math.floor(age / 6) % 3 === 0 ? 1 : 0)) : go < 5 ? 4 : go < 13 ? 5 + Math.floor((go - 5) / 2) : go < 16 ? 9 : 10 + Math.floor((go - 16) / 5.4), come = 1 - (1 - clamp(age / 9)) ** 3;
    still(clip, 13, i, foot.x, foot.y + (1 - come) * 46 * big, {layer: 'under', flip: side * flip, scale: tall * mix(0.7, 1, come) * (age > 9 && age < 13 ? 1.06 : 1), alpha: clamp(age / 5)});
  }
  // 0-3 its light grows, 4-5 is eclipsed, 6-7 leans back, 8-10 falls, 11-12 lies, 13-16 to pieces.
  if (tick >= 32 && blown < 34) {
    const age = tick - 32, walk = smooth((tick - 66) / 9), come = 1 - (1 - clamp(age / 9)) ** 3, fall = blown + FALL;
    const i = tick < 58 ? (age < 9 ? 0 : age < 14 ? 1 : 2 + (Math.floor(age / 6) % 3 === 0 ? 1 : 0)) : tick < 63 ? 4 : tick < 69 ? 5 : waits || fall < 0 ? 6 + Math.floor(tick / 4) % 2 : fall < 2.4 ? 8 : fall < 4.7 ? 9 : fall < FALL ? 10 : blown < 3 ? 11 : blown < 12 ? 12 : 13 + Math.floor((blown - 12) / 5.5);
    const shake = waits || tick > 73 && fall < 0 || blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 1.5 : -1.5) * big : 0;
    still('full', 17, i, mix(foot.x, axe.x, walk) + shake, mix(foot.y, axe.y, walk) + (1 - come) * 46 * big - 26 * Math.sin(Math.PI * walk) * big, {layer: 'under', flip, scale: tall * mix(0.7, 1, come) * (age > 9 && age < 13 || tick > 58 && tick < 63 ? 1.05 : 1), alpha: clamp(age / 5)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});
  if (blown >= 0 && blown < 24) still('cut', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5), to.x, heart, {layer: blown < 2 ? 'top' : 'under', flip, scale: big * 1.08});

  for (let i = 0; i < 40; i++) { // stars round the moons, slivers off the two that swing, then all of it
    const kind = i < 12 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? (tick - 16 - i * 2.7) % (waits ? 22 : 1e9) : kind === 1 ? tick - (i % 2 ? 70 : 79) - some(i, 1) * 5 : blown - some(i, 1) * 8, life = kind === 0 ? 20 : kind === 1 ? 20 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = kind === 0 ? 'mote' : i % 3 ? 'sliver' : 'mote', a = (i % 3 - 1) * 0.87 * flip;
    const x = kind === 0 ? foot.x + Math.sin(a) * REACH * tall + (some(i, 3) - 0.5) * 130 * big : kind === 1 ? foot.x + (i % 2 ? 1 : -1) * flip * (118 + 40 * some(i, 3) + 20 * t) * big : to.x + side * (18 + 142 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big;
    const y = kind === 0 ? foot.y - Math.cos(a) * REACH * tall + (some(i, 4) - 0.5) * 120 * big - 14 * t * big : kind === 1 ? foot.y + (10 - 60 * Math.sin(Math.PI * t) + 30 * some(i, 4)) * big : to.y + ((some(i, 4) - 0.5) * 40 - (56 + 118 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t))) * big;
    still(clip, 4, clip === 'sliver' ? Math.floor(age / 4 + i) % 4 : t < 0.2 ? 2 : t < 0.5 ? 0 : t < 0.8 ? 1 : 3, x, y, {layer: kind === 2 && i % 3 ? 'top' : 'under', flip: side, scale: big * (clip === 'sliver' ? 1.1 : 1.3), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...MOON_PHASES, draw: drawMoonPhases});
