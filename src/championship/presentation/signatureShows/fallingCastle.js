// 背岩投射 of the rock-shield tortoise (MA45, move 240). The little castle on its back shakes loose and shoots into the sky. A
// shadow with battlements grows on the floor under the foe; then a whole castle on a lump of rock comes down behind it like
// a stamp, the floor breaks and stands up in slabs. Loose towers and stones follow it down, then the castle falls apart.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. Each later hit in `again` is a tower of its
// own, its place chosen by when it comes (pack `falling-castle`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const FALLING_CASTLE = Object.freeze({pack: 'falling-castle', strike: 86, lands: [85, 85, 0.1], latest: 150, ticks: 184, after: 68, echo: 24, leave: 132});

const FALL = 7; // ticks from where it hangs down to the floor

export function drawFallingCastle(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = FALLING_CASTLE;
  if (!parts.ready(pack) || tick < 0 || since >= FALLING_CASTLE.after && !again.length) return false;
  const {size, flip} = layout(show), blown = since ?? Math.min(tick - FALLING_CASTLE.strike, -0.01), waits = since == null && tick >= FALLING_CASTLE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y - 12 * big, turn = k => ((k % 3) + 3) % 3, sideOf = k => some(k, 7) < 0.5 ? 1 : -1, place = k => ({x: to.x + sideOf(k) * (74 + 34 * some(k, 1)) * big, y: to.y + (some(k, 2) * 34 - 14) * big}); // where a later hit comes down

  if (reducedMotion) {
    for (const age of again) if (age < 26) { const k = Math.round(blown - age), at = place(k); still('tower', 6, turn(k), at.x, at.y, {layer: at.y > to.y ? 'top' : 'under', alpha: 1 - age / 26}); }
    if (since >= FALLING_CASTLE.after) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) { still('shadow', 5, 4, to.x, to.y, {layer: 'under', alpha: alpha * 0.62}); still('castle', 10, 3, to.x, foot - 190 * big, {layer: 'under', alpha}); }
    else { still('castle', 10, 3, to.x, foot, {layer: 'under', alpha}); still('dust', 8, 3, to.x, to.y, {layer: 'under', alpha}); }
    return true;
  }

  // The little castle: it shakes on its master's back, then it is gone upwards.
  if (tick >= 6 && tick < 44 && blown < 0) {
    const t = Math.max(0, tick - 17), up = (0.32 * t * t + 1.2 * t) * size, x = from.x + (t ? 0 : (tick % 4 < 2 ? 1.8 : -1.8) * size), y = from.y - from.height * 0.72;
    still('keep', 3, t ? 1 + Math.floor(tick / 2) % 2 : 0, x, y - up, {layer: 'top', flip, scale: size * (0.8 + 0.3 * smooth((tick - 6) / 11))});
    for (let i = 0; i < 9; i++) { const age = tick - 17 - i * 1.2; if (age < 0 || age >= 20) continue; still(i % 3 ? 'stone' : 'gem', 4, Math.floor(age / 4 + i) % 4, from.x + (some(i, 8) - 0.5) * (30 + 4 * age) * size, y + (12 - 22 * Math.sin(age / 20 * Math.PI) + 44 * (age / 20) ** 2) * size, {layer: 'top', flip: i % 2 ? 1 : -1, scale: size * 0.62 * (1 - age / 34)}); }
  }

  // Its shadow on the floor; the nearer it is, the bigger and the darker.
  if (tick >= 24 && blown < 2) { const near = clamp((tick - 24) / 40); still('shadow', 5, Math.min(4, Math.floor(near * 5)), to.x, to.y, {layer: 'under', scale: big * (1 + (near === 1 ? 0.04 * Math.sin(tick / 3) : 0)), alpha: 0.42 + 0.3 * near}); }
  if (blown >= 0 && blown < 52) still('crack', 5, blown < 2 ? 0 : blown < 26 ? 1 : 2 + Math.floor((blown - 26) / 9), to.x, foot + 6 * big, {layer: 'under', scale: big * 1.3});
  if (blown >= 0 && blown < 38) still('dust', 8, blown < 6 ? Math.floor(blown / 3) : 2 + Math.floor((blown - 6) / 5.4), to.x, foot + 10 * big, {layer: 'under', scale: big * 1.06});
  if (blown >= 1 && blown < 32) still('slam', 7, blown < 7 ? Math.floor((blown - 1) / 3) : 2 + Math.floor((blown - 7) / 5.1), to.x, foot + 4 * big, {layer: 'under', scale: big * 0.94});

  // The castle. 0-1 in the air, 2 has just hit, 3 stands, 4-9 falls apart.
  if (tick >= 46 && blown < 64) {
    const high = 218 * big, hang = blown < -FALL || waits, y = blown >= 0 ? foot - (blown > 2 && blown < 9 ? 7 * Math.sin((blown - 2) / 7 * Math.PI) * big : 0) : hang ? foot - high - 330 * (1 - smooth((tick - 46) / 22)) * big - 12 * smooth((tick - 70) / 8) * big + 4 * Math.sin(tick / 5) * big : mix(foot - high - 12 * big, foot, ((blown + FALL) / FALL) ** 2);
    const i = blown < 0 ? hang && tick > 66 ? 3 : Math.floor(tick / 3) % 2 : blown < 4 ? 2 : blown < 38 ? 3 : 4 + Math.floor((blown - 38) / 4.4), shake = blown >= 0 && blown < 12 ? 3 * (1 - blown / 12) : hang && tick > 68 ? 1.4 : blown > 30 && blown < 40 ? 1.6 : 0;
    still('castle', 10, i, to.x + (tick % 4 < 2 ? shake : -shake) * big, y, {layer: 'under', flip, scale: big * (blown >= 0 && blown < 3 ? 1.07 : 1)});
  }

  for (const age of again) { // a tower that comes down beside the foe, and stones
    if (age >= 24) continue;
    const k = Math.round(blown - age), at = place(k), side = sideOf(k);
    if (age < 14) still('dust', 8, 1 + Math.floor(age / 2), at.x, at.y + 4 * big, {layer: 'under', scale: big * 0.42});
    still('tower', 6, age < 9 ? turn(k) : 3 + Math.floor((age - 9) / 5), at.x, at.y - (age < 2 ? 26 * (1 - age / 2) : 0) * big, {layer: at.y > to.y + 4 * big ? 'top' : 'under', flip: age < 9 ? side : 1, scale: big * (age < 3 ? 1.1 : 1)});
    for (let i = 0; i < 5; i++) { const t = age / 24, w = (some(i + k, 3) - 0.5) * 150 * (1 - (1 - t) ** 2); still(i % 2 ? 'gem' : 'stone', 4, Math.floor(age / 4 + i) % 4, at.x + w * big, at.y - (20 + (40 + 46 * some(i + k, 4)) * Math.sin(Math.PI * (0.1 + 0.9 * t)) - 24 * t) * big, {layer: 'top', flip: i % 2 ? 1 : -1, scale: big * (0.9 - 0.45 * t)}); }
  }

  for (let i = 0; i < 40; i++) { // pebbles fall ahead of it; then stones and crystals out of the blow, and more when it falls apart
    const kind = i < 12 ? 0 : i < 30 ? 1 : 2, age = kind === 0 ? (tick - 34 - i * 3) % 36 : kind === 1 ? blown - 1 - some(i, 1) * 3 : blown - 38 - some(i, 1) * 5, life = [16, 26 + 18 * some(i, 2), 20][kind]; if (age < 0 || age >= life || kind === 0 && (tick < 34 + i * 3 || blown > -4 && !waits) || since >= FALLING_CASTLE.after) continue;
    const t = age / life, side = i % 2 ? 1 : -1, wide = (kind ? 44 + 112 * some(i, 3) * (1 - (1 - t) ** 1.8) + 24 * t : 24 + 90 * some(i, 3)) * big;
    const y = kind === 0 ? to.y + (some(i, 4) - 0.5) * 40 * big - 210 * (1 - t * t) * big : to.y + ((some(i, 4) - 0.5) * 44 - (kind === 1 ? 50 + 120 * some(i, 5) : 34 + 60 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.9 * t))) * big;
    still(i % 3 ? 'stone' : 'gem', 4, Math.floor(age / 4 + i) % 4, to.x + side * wide, y, {layer: i % 3 === 1 ? 'under' : 'top', flip: side, scale: big * (kind ? 1.15 - 0.6 * t : 0.55 + 0.3 * some(i, 6))});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FALLING_CASTLE, draw: drawFallingCastle});
