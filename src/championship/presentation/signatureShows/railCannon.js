// 滅界焚天砲 (the war drake's special). Track is laid from under him to the foe, length by length; a gun with two barrels,
// longer than he is, is put together over it and rolls out; its mouths light up green, and the shell flies along the track
// into the foe. The gun is thrown back, falls apart, and the track cools and breaks.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. Everything along the way is drawn for each
// 15 degrees (pack `rail-cannon`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const RAIL_CANNON = Object.freeze({pack: 'rail-cannon', strike: 86, latest: 112, ticks: 172, after: 70, leave: 132});

const FLIGHT = 6; // ticks from the mouth to the foe

export function drawRailCannon(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = RAIL_CANNON;
  if (!parts.ready(pack) || tick < 0 || since >= RAIL_CANNON.after) return false;
  const place = layout(show), {size, flip, heart} = place, blown = since ?? Math.min(tick - RAIL_CANNON.strike, -0.01), shot = blown + FLIGHT;
  // Along the floor from one to the other: the track, the wheels and the shell all keep to it.
  const dx = to.x - from.x, dy = to.y - from.y, apart = Math.hypot(dx, dy), far = Math.max(apart, 1), ux = apart < 1 ? flip : dx / far, uy = apart < 1 ? 0 : dy / far, seen = Math.max(0.72, 1 / Math.hypot(ux, uy / 0.6));
  const angle = clamp(Math.round(Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI / 15), -6, 6) * 15;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = 50 * size, gun = 1.05, mouth = 72 * size * gun * seen;
  // The mouths stay short of the foe: close to it, the gun stands further back, over him.
  const rest = Math.max(-64 * size, Math.min(far * 0.44, 88 * size, far - mouth - to.width * 0.42));
  const at = s => ({x: from.x + ux * s, y: from.y + uy * s});

  // The track, from him to a little past the foe.
  const step = 50 * size * seen, count = Math.min(14, Math.ceil((far + 30 * size) / step));
  for (let i = 0; i <= count; i++) {
    const age = tick - 14 - i * 22 / count, cool = blown - 20 - i * 14 / count; if (!reducedMotion && (age < 0 || cool >= 28)) continue;
    const spot = at(i * step), look = {layer: 'under'};
    if (reducedMotion) { const alpha = Math.min(clamp(tick / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha > 0) still(`rail-${angle}`, 6, 1, spot.x, spot.y, {...look, alpha}); }
    else still(`rail-${angle}`, 6, age < 4 ? 0 : cool < 0 ? 1 : 2 + Math.floor(cool / 7), spot.x, spot.y, look);
  }

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 20) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    const spot = at(rest); still(`cannon-${angle}`, 13, blown < 0 ? 5 : 3, spot.x, spot.y - high, {layer: 'under', alpha});
    if (blown >= 0) still('blast', 9, 4, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-2 put together, 3-4 the wheels turn, 5-6 charged, 7-8 thrown back, 9-12 falls apart.
  if (tick >= 30 && blown < 34) {
    const roll = smooth((tick - 42) / 22), kick = shot < 0 ? 0 : 20 * size * Math.exp(-shot / 7) * Math.min(1, shot + 0.4);
    const i = tick < 42 ? Math.floor((tick - 30) / 4) : tick < 64 ? 3 + Math.floor(tick / 4) % 2 : shot < 0 ? tick < 71 ? 5 : 5 + Math.floor(tick / 3) % 2 : shot < 5 ? 7 : shot < 12 ? 8 : blown < 14 ? 3 : 9 + Math.floor((blown - 14) / 5);
    const spot = at(mix(Math.min(-10 * size, rest - 50 * size), rest, roll) - kick), shake = tick >= 66 && shot < 0 ? (tick % 4 < 2 ? 1 : -1) * size : 0;
    if (i < 13) still(`cannon-${angle}`, 13, i, spot.x + shake, spot.y - high, {layer: uy > 0.25 ? 'top' : 'under', scale: size * gun});
  }
  const nozzle = at(rest + mouth * 0.9);
  if (shot >= 0 && shot < 11) still(`muzzle-${angle}`, 4, Math.floor(shot / 2.8), nozzle.x, nozzle.y - high, {layer: 'top', scale: size * 1.15});
  if (shot >= 0 && blown < 0) {
    const t = shot / FLIGHT, s = mix(Math.min(rest + mouth, far * 0.9), far, t), spot = at(s);
    still(`shell-${angle}`, 3, Math.floor(tick / 2) % 3, spot.x, mix(spot.y - high, heart, t), {layer: 'top', scale: size * 1.1});
  }
  if (blown >= 0 && blown < 32) still('blast', 9, blown < 3 ? Math.floor(blown / 1.5) : 2 + Math.floor((blown - 3) / 4.2), to.x, heart, {layer: 'top', scale: size * clamp(to.height / (120 * size), 0.8, 1.4)});

  // Smoke along the way of the shell and out of the mouths; splinters out of the blast.
  for (let i = 0; i < 12; i++) {
    const own = i < 5, age = shot - (own ? 2 + i * 2.4 : 3 + i * 0.7), life = 34 + 12 * some(i, 1); if (age < 0 || age >= life) continue;
    const t = age / life, spot = own ? nozzle : at(mix(rest + mouth, far, (i - 5) / 7));
    draw('smoke', t, spot.x + (some(i, 2) - 0.5) * 30 * size, spot.y - high - (10 + 40 * t) * size, {layer: 'under', alpha: 0.9});
  }
  for (let i = 0; i < 18; i++) {
    const age = blown - 3 - some(i, 3) * 3, life = 30 + 22 * some(i, 4); if (age < 0 || age >= life) continue;
    const t = age / life, a = some(i, 5) * Math.PI * 2, r = (50 + 80 * some(i, 6)) * size * (1 - (1 - t) ** 3);
    still('scrap', 4, Math.floor(age / 4 + i) % 4, to.x + Math.cos(a) * r, heart + Math.sin(a) * r * 0.7 + (70 * t * t - 24 * Math.sin(Math.PI * t)) * size, {layer: i % 3 ? 'top' : 'under', alpha: t > 0.85 ? (1 - t) / 0.15 : 1});
  }
  return true;
}

/** His own drawings carry the recoil: nothing moves his body. */
export const show = Object.freeze({...RAIL_CANNON, draw: drawRailCannon});
