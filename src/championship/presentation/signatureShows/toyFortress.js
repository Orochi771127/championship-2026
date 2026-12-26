// 鋼城砲擊 of the steel-city guard (MA13, move 187). The floor breaks and a toy castle wall with three towers comes up at its
// back, as if it were its big brother. The golden ports open one after the other, a gun looks out of each; three round shells
// go up in three bows, a high one, a lower one and a flat one, and all come down on the foe at once. The wall sinks again.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The wall faces the foe (pack
// `toy-fortress`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const TOY_FORTRESS = Object.freeze({pack: 'toy-fortress', strike: 86, lands: [85, 66, 0.46], latest: 112, ticks: 168, after: 66, leave: 132});

// Where its front looks on the floor (degrees), and where it stands from its master.
const WAYS = {R: [22, -84, -8], DR: [48, -70, -36], D: [90, 0, -40], UR: [-42, -46, -26], U: [-90, 0, -26]};
const GUNS = [[-82, 58, 68], [82, 58, 68], [0, 104, 70]], SHOTS = [-27, -20, -12], HIGH = [150, 96, 40]; // side, height, out; when each fires; its bow

export function drawToyFortress(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = TOY_FORTRESS;
  if (!parts.ready(pack) || tick < 0 || since >= TOY_FORTRESS.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - TOY_FORTRESS.strike, -0.01), waits = since == null && tick >= TOY_FORTRESS.strike, blow = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const [turn, dx, dy] = WAYS[heading], fx = Math.cos(turn * Math.PI / 180), fz = Math.sin(turn * Math.PI / 180), foot = {x: from.x + flip * dx * size, y: from.y + dy * size};
  const mouth = n => { const [side, high, out] = GUNS[n]; return {x: foot.x + flip * (out * fx - side * fz) * size, y: foot.y + ((out * fz + side * fx) * 0.6 - high * 0.8) * size}; };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(`wall-${heading}`, 8, 7, foot.x, foot.y, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 8, 3, to.x, heart, {layer: 'top', scale: blow, alpha});
    return true;
  }

  // 0-3 comes up, 4 shut, 5-7 the ports open; after the blow 4, then 3-0 back into the floor.
  const sink = blown - 18, last = SHOTS.reduce((at, t) => blown >= t ? t : at, -99), kick = blown - last < 5 && !waits ? -4 * (1 - (blown - last) / 5) : 0;
  if (tick >= 12 && sink < 28) {
    const i = tick < 32 ? Math.floor((tick - 12) / 5) : sink >= 0 ? (sink < 4 ? 4 : 3 - Math.floor((sink - 4) / 6)) : tick < 38 ? 4 : tick < 44 ? 5 : tick < 50 ? 6 : 7, shake = tick < 32 || sink > 4 ? (tick % 4 < 2 ? 1.4 : -1.4) : 0;
    if (i >= 0) still(`wall-${heading}`, 8, i, foot.x + (flip * fx * kick + shake) * size, foot.y + fz * kick * 0.6 * size, {layer: 'under', flip});
  }
  for (let i = 0; i < 26; i++) { // dust along its foot while it moves
    const down = i >= 13, k = (i % 13) / 12 - 0.5, age = (down ? sink - 3 : tick - 11) - some(i, 1) * 14, life = 18; if (age < 0 || age >= life) continue;
    const s = k * 226, side = i % 2 ? 1 : -1; still('puff', 5, Math.floor(age / life * 5), foot.x + (flip * -s * fz + side * age * 0.9) * size, foot.y + (s * fx * 0.6 + 6 + 8 * some(i, 2) - age * 0.5) * size, {layer: 'under', flip: side, scale: size * (0.8 + 0.5 * some(i, 3))});
  }
  // The shells: up in a bow and down on the foe, all three at the same moment. A hit that is late: they hang in the air.
  for (let n = 0; n < 3; n++) {
    const shot = blown - SHOTS[n], m = mouth(n), look = n === 2 || heading[0] === 'U' ? 'under' : 'top'; if (shot < 0 || since == null && tick < TOY_FORTRESS.strike + SHOTS[n]) continue;
    if (shot < 9 && !waits) still('muzzle', 4, Math.floor(shot / 2.25), m.x, m.y, {layer: look, flip});
    const at = k => ({x: mix(m.x, to.x + (n - 1) * 16 * size, k), y: mix(m.y, heart, k) - HIGH[n] * size * 4 * k * (1 - k)});
    if (waits) { const spin = tick / 9 + n * 2.1; still('shell', 4, Math.floor(tick / 3 + n) % 4, to.x + Math.cos(spin) * 62 * blow, to.y - to.height - (44 - 14 * Math.sin(spin)) * blow, {layer: Math.sin(spin) > 0 ? 'top' : 'under'}); continue; }
    if (blown >= 0) continue;
    const t = shot / -SHOTS[n];
    for (let j = 6; j > 0; j--) { const k = t - j * 0.055; if (k > 0.02) still(j > 2 ? 'puff' : 'spark', j > 2 ? 5 : 4, j > 2 ? Math.min(4, j - 2) : j - 1, at(k).x, at(k).y, {layer: 'top', scale: size * (j > 2 ? 0.7 : 1.7)}); }
    still('shell', 4, Math.floor(tick / 2 + n) % 4, at(t).x, at(t).y, {layer: 'top', scale: size * 1.12});
  }
  if (blown >= 0 && blown < 34) still('burst', 8, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * (blown < 4 ? 1.5 : 1.12)});
  for (const [n, side] of [[1, -1], [2, 1]]) { const age = blown - n * 3; if (age >= 0 && age < 9) still('muzzle', 4, Math.floor(age / 2.25), to.x + side * 56 * blow, heart + (n - 1.5) * 50 * blow, {layer: 'under', scale: blow * 1.3}); } // the other two

  for (let i = 0; i < 34; i++) { // bricks when it breaks through the floor; bricks and sparks out of the blow
    const early = i < 10, age = early ? tick - 13 - i * 1.4 : blown - 1 - some(i, 1) * 5, life = early ? 24 : 28 + 22 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early || i % 3 ? 'brick' : 'spark', hop = Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t)), s = (some(i, 3) - 0.5) * 210;
    const x = early ? foot.x + (flip * -s * fz + side * 34 * t) * size : to.x + side * (22 + 130 * some(i, 3) * (1 - (1 - t) ** 1.8)) * blow, y = early ? foot.y + (s * fx * 0.6 - 62 * hop) * size : to.y + ((some(i, 4) - 0.5) * 46 - (40 + 110 * some(i, 5)) * hop) * blow;
    still(clip, 4, clip === 'brick' ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: early || i % 4 === 0 ? 'under' : 'top', flip: side, scale: size * (clip === 'brick' ? 1.15 - 0.5 * t : 1.3), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...TOY_FORTRESS, draw: drawToyFortress});
