// 星彩手裏劍 of the star-colour fighter (MA36, move 223). Five giant shuriken, each in a colour of its own, fly out one after the
// other and stick in the floor round the foe. Light runs from one to the next until a star lies on the floor, full of the night
// sky of his cloak; it flashes and a star in five colours bursts open. For each later hit one more shuriken tears itself loose
// and flies through the middle.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `five-stars`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const FIVE_STARS = Object.freeze({pack: 'five-stars', strike: 86, lands: [118], latest: 112, ticks: 166, after: 80, echo: 22, leave: 132});

const PLACES = [0, 1, 2, 3, 4].map(k => { const a = (72 * k - 90) * Math.PI / 180; return [Math.cos(a) * 138, Math.sin(a) * 84]; });
const NEXT = 16, TURN = [2, 4, 1, 3, 0]; // so many ticks from hit to hit; the order in which they leave

export function drawFiveStars(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = FIVE_STARS;
  if (!parts.ready(pack) || tick < 0 || since >= FIVE_STARS.after && !again.length) return false;
  const {size, heart, chest} = layout(show), blown = since ?? Math.min(tick - FIVE_STARS.strike, -0.01), waits = since == null && tick >= FIVE_STARS.strike, big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const place = n => ({x: to.x + PLACES[n][0] * big, y: to.y + PLACES[n][1] * big}), front = n => PLACES[n][1] > 0 ? 'top' : 'under';

  const gone = new Set();
  if (reducedMotion) for (const age of again) if (age < 26) still('nova', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.6, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) { // out of the floor, through the foe and away over the other side
    const n = TURN[Math.max(0, Math.round((since - age) / NEXT) - 1) % 5], [px, py] = PLACES[n], far = Math.hypot(px, py), ux = -px / far, uy = -py / far; gone.add(n);
    const slant = Math.round(Math.atan2(uy, ux) * 12 / Math.PI), at = 26 + 200 * (1 - Math.max(0, 1 - age / 22) ** 1.7);
    if (age < 9) still('streak', 12, (slant + 24) % 12, to.x + ux * (age * 9 - 20) * big, heart + uy * (age * 9 - 20) * big, {layer: age < 4 ? 'under' : 'top', scale: big * (1.15 - age * 0.08)});
    if (age < 18) still('nova', 7, Math.min(6, 2 + Math.floor(age / 3.6)), to.x, heart, {layer: 'top', scale: big * 0.6});
    for (let i = 0; i < 6; i++) { const k = age - i * 1.5; if (k > 0) still('star', 5, n, to.x + ux * (26 + 200 * (1 - Math.max(0, 1 - k / 22) ** 1.7) - 14) * big + (some(i, 1) - 0.5) * 26 * big, heart + uy * (26 + 200 * (1 - Math.max(0, 1 - k / 22) ** 1.7) - 14) * big + (some(i, 2) - 0.5) * 26 * big, {layer: 'top', scale: big * (1 - i * 0.12)}); }
    if (age < 22) still(`fly-${n}`, 3, Math.floor(age / 1.5) % 3, to.x + ux * at * big, heart + uy * at * big, {layer: uy > 0 ? 'top' : 'under', scale: big * (1.1 - 0.3 * age / 22), alpha: age > 17 ? (22 - age) / 5 : 1});
  }
  if (since >= FIVE_STARS.after) return true;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('sign', 12, blown < 0 ? 5 : 7, to.x, to.y, {layer: 'under', alpha}); for (let n = 0; n < 5; n++) still(`set-${n}`, 4, 0, place(n).x, place(n).y, {layer: front(n), alpha}); if (blown >= 0) still('nova', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The star on the floor: 0-4 line after line, 5-7 full, 8 white, 9-11 to pieces.
  if (tick >= 50 && blown < 38) {
    const i = tick < 70 ? Math.floor((tick - 50) / 4) : blown < -3 || waits ? 5 + Math.floor(tick / 4) % 3 : blown < 3 ? 8 : blown < 24 ? 5 + Math.floor(tick / 4) % 3 : 9 + Math.floor((blown - 24) / 4.7);
    still('sign', 12, i, to.x, to.y, {layer: 'under'});
  }
  for (let n = 0; n < 5; n++) { // they fly out one after the other
    const born = 12 + n * 6, t = (tick - born) / 14, {x, y} = place(n), turn = n === 0 ? 5 : TURN.indexOf(n) + 1; if (t < 0) continue;
    if (t < 1) {
      const at = k => ({x: mix(from.x, x, k), y: mix(chest, y - 47 * big, k) - 46 * size * Math.sin(Math.PI * k)});
      for (let i = 3; i > 0; i--) if (t - i * 0.13 > 0) { const p = at(t - i * 0.13); still('star', 5, n, p.x, p.y, {layer: front(n), scale: big * (1.2 - i * 0.2)}); }
      const p = at(t); still(`fly-${n}`, 3, Math.floor(tick / 1.5) % 3, p.x, p.y, {layer: front(n), scale: big * (0.55 + 0.7 * t)}); continue;
    }
    const age = tick - born - 14, end = blown - NEXT * turn - 2, lit = age < 4 || tick >= 70 && blown < 3 && (blown > -3 && !waits || Math.floor(tick / 4) % 5 === n) || Math.abs(blown - NEXT * turn + 4) < 4;
    if (gone.has(n) || end >= 10 || turn === 5 && blown >= 74) continue;
    const jolt = age < 8 ? (tick % 4 < 2 ? 2.4 : -2.4) * (1 - age / 8) * big : tick > 76 && blown < 0 ? (tick % 4 < 2 ? 0.9 : -0.9) * big : 0;
    still(`set-${n}`, 4, turn === 5 ? (blown < 62 ? (lit ? 1 : 0) : blown < 68 ? 2 : 3) : end >= 0 ? 2 + Math.floor(end / 5) : lit ? 1 : 0, x + jolt, y, {layer: front(n)});
    if (age < 12) for (let i = 0; i < 4; i++) still('mote', 4, Math.floor(age / 3), x + (i - 1.5) * (8 + age * 2.4) * big, y - (6 + 26 * Math.sin(Math.PI * age / 12) * (0.6 + 0.5 * some(i, n))) * big, {layer: front(n), scale: big * 1.3});
  }
  if (blown >= 0 && blown < 30) still('nova', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.05)});

  for (let i = 0; i < 38; i++) { // sparks that rise from the lines; then stars in all five colours
    if (i % 7 === 6) continue; // no more than 48 pictures at once
    const early = i < 14, age = early ? (tick - 54 - i * 2.3) % 24 : blown - some(i, 1) * 6, life = early ? 20 : 28 + 24 * some(i, 2); if (tick < 54 + (early ? i * 2.3 : 0) || age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - t) ** 1.9, edge = early ? 40 + 70 * some(i, 4) : 30 + 130 * some(i, 4) * out;
    const x = to.x + Math.cos(a) * edge * big, y = early ? to.y + (Math.sin(a) * edge * 0.6 - 60 * t) * big : heart + (Math.sin(a) * edge * 0.8 - 26 * Math.sin(Math.PI * t) + 70 * t * t) * big;
    still(early ? 'mote' : 'star', early ? 4 : 5, early ? Math.min(3, Math.floor(t * 4)) : i % 5, x, y, {layer: early ? (Math.sin(a) > 0 ? 'top' : 'under') : i % 4 ? 'top' : 'under', flip: side, scale: big * (early ? 1.3 : 1.5 - 0.9 * t), alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FIVE_STARS, draw: drawFiveStars});
