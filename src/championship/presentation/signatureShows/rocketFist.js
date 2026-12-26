// 旭煌重拳 of the golden mech dragon (AW45, move 433). Cannon barrels, plates and rings fly together over it and are a fist of
// gold as big as the foe; its three jets light, it draws back and goes off as a rocket. Where it strikes it opens: a hand of
// gold with a sun in its palm that rises behind the foe, its fingers like the rays.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The fist is drawn from five sides and flies
// in any direction (pack `rocket-fist`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const ROCKET_FIST = Object.freeze({pack: 'rocket-fist', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const SHUT = 50, LIT = 59, GO = 71; // its parts are one; the jets burn; it flies

export function drawRocketFist(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ROCKET_FIST;
  if (!parts.ready(pack) || tick < 0 || since >= ROCKET_FIST.after) return false;
  const {size, chest, heart, flip, ux, heading} = layout(show), blown = since ?? Math.min(tick - ROCKET_FIST.strike, -0.01), waits = since == null && tick >= ROCKET_FIST.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // It begins over the caster, or beside it where the foe is straight away from the viewer, and stops before the foe, so that that is still seen.
  const away = heading[0] === 'U', home = heading === 'U' ? {x: from.x - flip * 112 * size, y: chest - 20 * size} : {x: from.x - flip * 34 * Math.abs(ux) * size, y: chest - 116 * size}, dx = to.x - home.x, dy = heart - home.y, far = Math.hypot(dx, dy) || 1, stop = {x: to.x - dx / far * 92 * big, y: heart - dy / far * (away ? 44 : 70) * big};
  const palm = {x: to.x, y: heart - 58 * big};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still(`fist-${heading}`, 6, 2, home.x, home.y, {layer: 'under', flip, scale: size * 0.86, alpha});
    else { still('hand', 6, 1, palm.x, palm.y, {layer: 'under', flip, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  for (let i = 0; i < 16; i++) { // what it is made of comes up out of the floor round the caster and flies in
    const born = 8 + i * 1.9, age = tick - born, life = 20; if (age < 0 || age >= life) continue;
    const t = age / life, a = i * 2.4, k = smooth(t), wide = Math.cos(a) * 128 * (1 - k), high = mix(from.y - home.y + Math.sin(a) * 34 * size, 0, k) - Math.sin(Math.PI * t) * 26 * size;
    still('part', 8, (i % 4) * 2 + Math.floor(age / 4 + i) % 2, home.x + (wide + 24 * Math.cos(a) * k) * size, home.y + high + 16 * Math.sin(a) * k * size, {layer: 'under', flip: i % 2 ? 1 : -1, scale: size * (1.1 - 0.25 * k) * clamp(0.4 + age / 5)});
    if (age < 8) still('spark', 4, Math.floor(age / 2), home.x + Math.cos(a) * 128 * size, from.y + Math.sin(a) * 34 * size, {layer: 'under', scale: size * 1.2});
  }

  // The fist: 0 its parts apart, 1 nearer, 2 one piece, 3-4 the jets burn, 5 white-hot.
  const t = waits ? 0.44 + 0.03 * Math.sin(tick / 3) : clamp((blown + ROCKET_FIST.strike - GO) / (ROCKET_FIST.strike - GO)) ** 1.8;
  const path = k => ({x: mix(home.x, stop.x, k), y: mix(home.y, stop.y, k)});
  if (tick >= GO - 2 && blown < 12) for (let n = 0; n < 12; n++) { // its smoke and fire stay in the air
    const k = (n + 0.2) / 12, age = tick - GO - k ** (1 / 1.8) * (ROCKET_FIST.strike - GO) - 1; if (age < 0 || age >= 17 || k > t) continue;
    const p = path(k), off = (some(n, 1) - 0.5) * 36 * size; still(n % 3 ? 'puff' : 'jet', 4, Math.floor(age / 4.3), p.x - dx / far * 60 * size + off, p.y - dy / far * 60 * size + (some(n, 2) - 0.5) * 30 * size - age * 0.6 * size, {layer: 'under', flip: n % 2 ? 1 : -1, scale: size * (1 + 0.5 * some(n, 3))});
  }
  if (tick >= 28 && blown < 3) {
    const come = smooth((tick - 28) / 10), back = tick < GO ? 26 * smooth((tick - LIT - 2) / 9) * size : 26 * (1 - t) * size, i = tick < 42 ? 0 : tick < SHUT ? 1 : tick < LIT ? 2 : blown >= -1 && !waits ? 5 : 3 + Math.floor(tick / 3) % 2;
    const jolt = tick >= SHUT && tick < SHUT + 5 || tick >= LIT && tick < GO || waits ? (tick % 4 < 2 ? 1.9 : -1.9) * size : 0, p = path(t);
    still(`fist-${heading}`, 6, i, p.x - back * dx / far + jolt, p.y - back * dy / far + (tick < LIT ? 3 * Math.sin(tick / 6) * size : 0), {layer: 'under', flip, scale: mix(size * mix(0.4, 0.94, come), big * 1.12, clamp(t * 1.4)) * (tick >= SHUT && tick < SHUT + 4 ? 1.1 : 1)});
  }
  if (tick >= SHUT && tick < SHUT + 12) for (let n = 0; n < 8; n++) { const a = n * Math.PI / 4 + 0.3, r = (50 + 6 * (tick - SHUT)) * size; still('spark', 4, Math.floor((tick - SHUT) / 3), home.x + Math.cos(a) * r, home.y + Math.sin(a) * r * 0.8, {layer: 'under', scale: size * 1.5}); }

  // The blow: a sun comes up behind the foe, and before it the hand opens: 0 half, 1 open, 2 it blazes, 3-5 to pieces.
  if (blown >= 0 && blown < 17) { const up = smooth(blown / 8); still('burst', 7, blown < 2 ? 0 : 1, to.x, mix(heart, palm.y, up), {layer: 'under', scale: big * (blown < 2 ? 1.5 : 1.36 + 0.03 * Math.min(blown, 8) - 0.12 * Math.max(0, blown - 12))}); }
  if (blown >= 3 && blown < 42) {
    const i = blown < 6 ? 0 : blown < 12 ? 2 : blown < 26 ? 1 : 3 + Math.floor((blown - 26) / 5.4), shake = blown < 11 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
    still('hand', 6, i, palm.x + shake, palm.y + 40 * (1 - smooth((blown - 2) / 6)) * big, {layer: 'under', flip, scale: big * (blown < 6 ? 0.92 : 1.16 - 0.08 * smooth((blown - 6) / 8))});
  }
  if (blown >= 6 && blown < 32) still('burst', 7, 2 + Math.floor((blown - 6) / 5.3), to.x, mix(heart, palm.y, 0.4), {layer: 'top', scale: big * 1.24});

  for (let i = 0; i < 40; i++) { // sparks and plates out of the blow
    if (i % 7 === 6) continue; // no more than 48 pictures at once
    const age = blown - 1 - some(i, 1) * 7, life = 26 + 24 * some(i, 2); if (age < 0 || age >= life) continue;
    const k = age / life, side = i % 2 ? 1 : -1, iron = i % 5 === 0, out = 1 - (1 - k) ** 1.9;
    still(iron ? 'part' : i % 10 === 1 ? 'puff' : 'spark', iron ? 8 : 4, iron ? 2 + i % 4 : Math.min(3, Math.floor(k * 4)), to.x + side * (38 + 36 * some(i, 6) + 110 * some(i, 3) * out) * big, to.y + ((some(i, 4) - 0.6) * 46 - (40 + 130 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * k))) * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (iron ? 0.8 - 0.3 * k : 1.3), alpha: k > 0.86 ? (1 - k) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...ROCKET_FIST, draw: drawRocketFist});
