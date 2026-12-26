// 焰耀戰刃砲 (the blade drake's special). The two blades of his arms burn into being beside him, each half a sword, and are
// knocked together over his head into one, longer than he is; it is drawn back and comes down, and the fire that leaves it
// runs to the foe and parts there in two walls. The sword burns out.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The sword is drawn for every 15 degrees all
// the way round (pack `twin-blade`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const TWIN_BLADE = Object.freeze({pack: 'twin-blade', strike: 86, latest: 112, ticks: 164, after: 60, leave: 132});

const FLIGHT = 6; // ticks the fire takes from the blade to the foe
const CUT = 5; // ticks the sword takes to come down
const place24 = deg => (Math.round(deg / 15) % 24 + 24) % 24;

export function drawTwinBlade(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = TWIN_BLADE;
  if (!parts.ready(pack) || tick < 0 || since >= TWIN_BLADE.after) return false;
  const {size, chest, heart, flip, angle} = layout(show), blown = since ?? Math.min(tick - TWIN_BLADE.strike, -0.01), shot = blown + FLIGHT, cut = shot + CUT;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const near = clamp(to.height / (120 * size), 0.85, 1.35) * size, big = size * 0.95;
  // Over his head while it is made, before his chest when it has come down.
  const over = {x: from.x, y: from.y - from.height * 1.02}, low = {x: from.x + flip * from.width * 0.3, y: chest}, end = Math.min(90, angle + 15), back = Math.min(-120, end - 135);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 20) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('sword', 24, 18, over.x, over.y, {layer: 'under', scale: big, alpha});
    else { still('sword', 24, place24(end), low.x, low.y, {layer: 'top', scale: big, alpha}); still('split', 7, 3, to.x, to.y - 54 * near, {layer: 'top', flip: 1, scale: near, alpha}); }
    return true;
  }

  if (tick >= 18 && tick < 50) { // the halves: beside him, then together
    const i = tick < 33 ? Math.floor((tick - 18) / 5) : 3, shut = clamp((tick - 42) / 8) ** 2, wide = (58 * (1 - shut) + 12 * smooth((tick - 36) / 6) * (1 - shut)) * size;
    for (const [clip, s] of [['half-l', -1], ['half-r', 1]]) still(clip, 4, i, over.x + s * wide, over.y + (1 - smooth((tick - 18) / 20)) * 40 * size, {layer: 'under', flip: 1, scale: big});
  }
  if (tick >= 50 && blown < 22) {
    const draw1 = smooth((tick - 62) / 10), fall = clamp(cut / CUT) ** 1.6, deg = mix(mix(-90, back, draw1), end, fall), grip = {x: mix(over.x, low.x, fall), y: mix(over.y, low.y, fall)};
    const fade = clamp(1 - (blown - 10) / 12), look = {layer: fall > 0.5 && end > -45 ? 'top' : 'under', scale: big, alpha: fade};
    if (cut > 1 && shot < 8) still('sweep', 24, place24(deg), grip.x, grip.y, {...look, alpha: shot < 2 ? 1 : 1 - (shot - 2) / 6});
    still('sword', 24, place24(deg), grip.x, grip.y, look);
  }
  if (tick >= 50 && tick < 62) still('clash', 4, Math.floor((tick - 50) / 3), over.x, over.y - 84 * big, {layer: 'top', flip: 1});

  if (shot >= 0 && blown < 0) {
    const t = shot / FLIGHT, a = angle * Math.PI / 180, tip = {x: low.x + flip * Math.cos(a) * 90 * size, y: low.y + Math.sin(a) * 90 * size};
    still(`shot-${angle}`, 3, Math.floor(tick / 2) % 3, mix(tip.x, to.x, t), mix(tip.y, heart, t), {layer: 'top', scale: mix(size, near, t) * 1.1});
  }
  if (blown >= 0 && blown < 32) still('split', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.6), to.x, to.y - 54 * near, {layer: 'top', flip: 1, scale: near});

  for (let i = 0; i < 28; i++) { // sparks when the halves meet, then embers from the foe and from the sword that burns out
    const kind = i < 8 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 51 - some(i, 1) * 2 : blown - (kind === 1 ? 1 + some(i, 1) * 8 : 10 + some(i, 1) * 9), life = 22 + 20 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, alpha = t > 0.85 ? (1 - t) / 0.15 : 1, r = 1 - (1 - t) ** 3, look = {layer: i % 3 ? 'top' : 'under', flip: 1, alpha};
    if (kind === 0) { const a = some(i, 3) * Math.PI * 2; still('chip', 4, Math.floor(age / 3 + i) % 4, over.x + Math.cos(a) * 70 * r * size, over.y - 84 * big + (Math.sin(a) * 60 * r + 70 * t * t) * size, look); }
    else if (kind === 1) draw('ember', t, to.x + (some(i, 3) - 0.5) * (70 + 120 * r) * near, to.y - (20 + 150 * some(i, 4) * r) * near, look);
    else { const a = end * Math.PI / 180, s = (20 + 140 * some(i, 4)) * big; draw('ember', t, low.x + flip * Math.cos(a) * s, low.y + Math.sin(a) * s - 46 * t * size, look); }
  }
  return true;
}

/** His own drawings carry the stroke: nothing moves his body. */
export const show = Object.freeze({...TWIN_BLADE, draw: drawTwinBlade});
