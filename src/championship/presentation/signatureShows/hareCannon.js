// 爆風連射 of the blast-wind hare (MA14, move 180). Behind it two barrels as high as a tree come out of the floor, white with
// teal and gold like its own ears; they prick up, lie over to the foe and fill with light. A great hare of a shell leaps out
// and bursts on the foe in a whirl of wind; then the two ears fire by turns, small hares, one burst for each further hit.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The ears are laid towards the foe (pack
// `hare-cannon`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const HARE_CANNON = Object.freeze({pack: 'hare-cannon', strike: 86, latest: 112, ticks: 170, after: 68, echo: 14, leave: 132});

// Where the ears point on the floor and how steep (degrees), and where their drum stands from its master.
const WAYS = {R: [14, 40, -92, -22], DR: [46, 36, -84, -54], D: [90, 24, 0, -96], UR: [-44, 26, -58, 6], U: [-90, 6, 0, 14]};
const FLIGHT = 11, BEAT = 9, LAST = 36; // ticks from an ear to the foe; between two small shells; so long they surely fire

export function drawHareCannon(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = HARE_CANNON;
  if (!parts.ready(pack) || tick < 0 || since >= HARE_CANNON.after && !again.length) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - HARE_CANNON.strike, -0.01), waits = since == null && tick >= HARE_CANNON.strike, blow = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const [turn, steep, dx, dy] = WAYS[heading], rise = steep * Math.PI / 180, fx = Math.cos(turn * Math.PI / 180), fz = Math.sin(turn * Math.PI / 180), foot = {x: from.x + flip * dx * size, y: from.y + dy * size};
  const mouth = ear => { const side = ear * 42, out = 164 * Math.cos(rise); return {x: foot.x + flip * (out * fx - side * fz) * size, y: foot.y + ((out * fz + side * fx) * 0.6 - (46 + 164 * Math.sin(rise)) * 0.8) * size}; };
  const near = heading[0] === 'U' ? 'under' : 'top';

  if (reducedMotion) for (const age of again) if (age < 26) still('pop', 5, 2, to.x, heart, {layer: 'top', scale: size * 1.15, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (reducedMotion) {
    if (since >= HARE_CANNON.after) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(`gun-${heading}`, 7, 1, foot.x, foot.y, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: blow, alpha});
    return true;
  }

  for (const age of again) { // a small burst for each further hit, its place chosen by when it comes
    if (age >= 14) continue;
    const k = Math.round(blown - age), a = some(k, 1) * Math.PI * 2;
    still('pop', 5, Math.floor(age / 2.8), to.x + Math.cos(a) * 26 * blow, heart + Math.sin(a) * 28 * blow, {layer: age < 2.8 ? 'under' : 'top', flip: k % 2 ? 1 : -1, scale: blow * (age < 2.8 ? 1.7 : 1.15)});
    for (let i = 0; i < 4; i++) { const b = a + i * 1.6 + 0.4, r = (34 + 6 * age) * blow; still(i % 2 ? 'tuft' : 'spark', 4, Math.min(3, Math.floor(age / 3.5)), to.x + Math.cos(b) * r, heart + (Math.sin(b) * r * 0.8 + age * age * 0.12 * blow), {layer: 'top', scale: size * 1.2}); }
  }

  // It fires for as long as hits follow one another, then it goes to pieces.
  const last = again.length ? Math.min(...again) : 99, gone = blown < LAST || last < 10 ? -1 : last < 14 ? last - 10 : blown - LAST;
  const shots = blown < 0 ? [] : [1, 2, 3, 4, 5, 6, 7, 8].map(n => [blown - n * BEAT, n]).filter(([age, n]) => age >= -FLIGHT && age < 6 && (n * BEAT <= LAST || gone < 0));
  if (tick >= 12 && gone < 21) {
    const kicks = shots.map(([age, n]) => [age + FLIGHT, n % 2]).concat(blown >= -FLIGHT && blown < 6 && !waits ? [[blown + FLIGHT, 0]] : []), kick = kicks.find(([age]) => age >= 0 && age < 5);
    if (tick < 40) { // the ears: 0-2 come up, 3 prick up
      still('ears', 4, tick < 27 ? Math.floor((tick - 12) / 5) : 3, foot.x + (tick < 27 ? (tick % 4 < 2 ? 1.4 : -1.4) * size : 0), foot.y - (tick >= 27 && tick < 32 ? 6 * size : 0), {layer: 'under', flip});
    } else {
      const i = gone >= 0 ? 4 + Math.floor(gone / 7) : tick < 46 ? 0 : kick ? 2 + kick[1] : 1, shake = tick >= 62 && blown < -FLIGHT || waits ? (tick % 4 < 2 ? 1.3 : -1.3) * size : 0;
      still(`gun-${heading}`, 7, i, foot.x + shake - (kick ? flip * fx * 5 * size : 0), foot.y - (kick ? fz * 3 * size : 0), {layer: 'under', flip});
    }
  }

  // The shells: a great hare for the first blow, small ones after it, from the two ears by turns.
  const leap = (ear, t, high) => { const m = mouth(ear), at = k => ({x: mix(m.x, to.x, k), y: mix(m.y, heart, k) - high * size * 4 * k * (1 - k)}); return at(t); };
  const fly = (age, ear, high, scale, i) => { // `age`: ticks since it left the ear
    const m = mouth(ear), t = age / FLIGHT; if (age < 8) still('muzzle', 4, Math.floor(age / 2), m.x, m.y, {layer: near, flip, scale: size * (0.8 + 0.3 * scale)}); if (t >= 1) return;
    for (let j = 4; j > 0; j--) { const k = t - j * 0.12; if (k > 0) { const p = leap(ear, k, high); still(j % 2 ? 'spark' : 'tuft', 4, Math.min(3, j - 1), p.x, p.y, {layer: 'top', scale: size * scale}); } }
    const p = leap(ear, t, high); still(`hare-${heading}`, 2, Math.floor(age / 3 + i) % 2, p.x, p.y, {layer: 'top', flip, scale: size * scale});
  };
  if (blown >= -FLIGHT && blown < 0 && !waits) fly(blown + FLIGHT, -1, 26, 1.75, 0);
  if (waits) { const hop = tick % 14 / 14; still(`hare-${heading}`, 2, hop > 0.5 ? 1 : 0, to.x + (Math.floor(tick / 14) % 2 ? 1 : -1) * mix(-34, 34, hop) * blow, to.y - to.height - (6 + 46 * Math.sin(Math.PI * hop)) * blow, {layer: 'top', flip: flip * (Math.floor(tick / 14) % 2 ? 1 : -1), scale: size * 1.5}); }
  for (const [age, n] of shots) fly(age + FLIGHT, n % 2 ? 1 : -1, 8 + 26 * some(n, 7), 0.92, n);

  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: blow * (blown < 4 ? 1.45 : 1.14)});

  for (let i = 0; i < 34; i++) { // light drawn into the two mouths; then fur and sparks out of the first blow
    const early = i < 14, age = early ? tick - 47 - i * 1.7 : blown - 1 - some(i, 1) * 6, life = early ? 14 : 24 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > -FLIGHT) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, m = mouth(side), r = 74 * (1 - smooth(t)) * size;
    const x = early ? m.x + Math.cos(a) * r : to.x + side * (26 + 126 * some(i, 3) * (1 - (1 - t) ** 1.8)) * blow, y = early ? m.y + Math.sin(a) * r * 0.8 : heart + ((some(i, 5) - 0.75) * 120 * (1 - (1 - t) ** 2) + 84 * t * t) * blow;
    still(early || i % 3 ? 'spark' : 'tuft', 4, early ? i % 3 : Math.min(3, Math.floor(t * 4)), x, y, {layer: early ? near : i % 4 ? 'top' : 'under', flip: side, scale: size * 1.35});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...HARE_CANNON, draw: drawHareCannon});
