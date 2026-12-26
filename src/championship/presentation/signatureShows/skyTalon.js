// 蒼風裂空爪 of the blue-wind falcon (GR31, move 119). Three falcons of wind circle the foe over a whirl on the floor; one after
// the other they tear three rifts in the sky behind it. Out of the sky comes the foot of a giant falcon, trousers of navy and
// cyan feathers, claws of gold; it opens, stoops, and closes round the foe. Then it blows away as feathers.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `sky-talon`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SKY_TALON = Object.freeze({pack: 'sky-talon', strike: 86, latest: 112, ticks: 164, after: 62, leave: 132});

export function drawSkyTalon(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SKY_TALON;
  if (!parts.ready(pack) || tick < 0 || since >= SKY_TALON.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SKY_TALON.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const sky = heart - 96 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26), i = blown < 0 ? 0 : 6, y = heart - (blown < 0 ? 70 : 0) * big; if (alpha <= 0) return true;
    still('rift', 11, 3, to.x, sky, {layer: 'under', flip, alpha}); still('leg', 12, i, to.x, y, {layer: 'under', alpha}); still('toes', 12, i, to.x, y, {layer: blown < 0 ? 'under' : 'top', alpha});
    return true;
  }

  if (tick >= 10 && blown < 18) still('gust', 6, blown < 0 ? Math.floor(tick / 3) % 3 : 3 + Math.floor(blown / 6), to.x, to.y, {layer: 'under', scale: big * (0.55 + 0.45 * smooth((tick - 10) / 14))});
  // The rifts: 0-2 torn one by one, 3-5 open, 6-10 close.
  if (tick >= 45 && blown < 44) still('rift', 11, tick < 63 ? Math.floor((tick - 45) / 6) : blown < 20 ? 3 + Math.floor(tick / 6) % 3 : 6 + Math.floor((blown - 20) / 4.8), to.x, sky + (tick % 6 < 2 && tick < 63 ? 3 : 0) * big, {layer: 'under', flip});
  // Three falcons of wind round the foe, then up and through the sky: each leaves a rift.
  for (let n = 0; n < 3; n++) {
    const born = 12 + n * 4, off = 42 + n * 6, age = tick - born; if (age < 0 || tick >= off + 12) continue;
    const a = n * Math.PI * 2 / 3 + tick * 0.115, away = clamp((tick - off) / 12), wide = 132 * smooth(age / 12) * big, cx = Math.cos(a), sy = Math.sin(a);
    const home = {x: to.x + cx * wide, y: heart + (sy * 54 - 2 - 10 * n) * big}, goal = {x: to.x + flip * (-96 + 98 * n) * big, y: sky - 130 * big}, x = mix(home.x, goal.x, away), y = mix(home.y, goal.y, away ** 1.3), side = Math.abs(cx) < 0.86 || away > 0;
    still(side ? 'shade' : 'turn', 4, Math.floor(tick / 4 + n) % 4, x, y, {layer: sy < 0 || away > 0.3 ? 'under' : 'top', flip: away > 0 ? (goal.x >= home.x ? 1 : -1) : sy > 0 ? -1 : 1, scale: big * (0.86 + 0.14 * sy) * 0.92, alpha: Math.min(clamp(age / 5), 1 - 0.8 * clamp((away - 0.7) / 0.3))});
  }
  // The foot: out of the sky, wide open; it draws back, stoops, and shuts.
  if (tick >= 58 && blown < 32) {
    const out = smooth((tick - 58) / 12), stoop = clamp((blown + 9) / 8.5) ** 2.2, y = heart + (mix(mix(-330, -150, out) - 16 * smooth((blown + 17) / 8), 0, stoop) + (blown < -9 ? 4 * Math.sin(tick / 4) : 0)) * big;
    const i = blown < -2.5 ? Math.floor(tick / 5) % 3 : blown < -1 ? 3 : blown < 0 ? 4 : blown < 5 ? 5 : blown < 16 ? 6 + Math.floor(blown / 3) % 2 : 8 + Math.floor((blown - 16) / 4), shake = blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 3 : -3) * big : 0, look = {scale: big * 1.04, alpha: clamp((tick - 57) / 6)};
    still('leg', 12, i, to.x + shake, y, {...look, layer: 'under'}); still('toes', 12, i, to.x + shake, y, {...look, layer: 'top'});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.min(1, Math.floor(blown)) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 12 ? 'under' : 'top', scale: big * 1.2});

  for (let i = 0; i < 38; i++) { // feathers in the whirl, then all of it as feathers on the wind
    const early = i < 12, age = early ? tick - 14 - i * 5 : blown - (i % 3 ? 15 : 1) - some(i, 1) * 9, life = early ? 26 : 24 + 13 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, a = i * 2.4 + age * 0.17, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.7;
    const x = to.x + (early ? Math.cos(a) * (150 - 30 * t) : side * (24 + 140 * some(i, 3) * out) + 12 * Math.sin(age / 5 + i)) * big, y = early ? to.y + (Math.sin(a) * 46 - 70 * t) * big : heart + (mix(-150, 30, some(i, 4)) * (0.7 + 0.3 * out) - 20 * Math.sin(Math.PI * t) + 70 * t * t) * big;
    still('plume', 4, Math.floor(age / 4 + i) % 4, x, y, {layer: early ? (Math.sin(a) < 0 ? 'under' : 'top') : i % 3 === 1 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SKY_TALON, draw: drawSkyTalon});
