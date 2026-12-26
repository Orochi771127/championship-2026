// 腐泥團 of the rotten-mud slime monster (MA26, move 300). A barrel as big as a house, in yellow and brown stripes, comes up beside
// it out of the slime, rolls in a high arc through the air until it hangs over the foe, tips over, and a mass of slime pours
// down behind the foe, bursts on the floor and lies round its feet, bubbling; the empty barrel falls to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The barrel rolls in any direction (pack
// `poison-barrel`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const POISON_BARREL = Object.freeze({pack: 'poison-barrel', strike: 86, lands: [85, 68, 0.45], latest: 112, ticks: 170, after: 68, leave: 132});

export function drawPoisonBarrel(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = POISON_BARREL;
  if (!parts.ready(pack) || tick < 0 || since >= POISON_BARREL.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - POISON_BARREL.strike, -0.01), waits = since == null && tick >= POISON_BARREL.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The slime falls 180 from the mouth to the floor; the barrel hangs so that its mouth is there.
  const back = to.y - 8 * big, over = {x: to.x - flip * 13 * big, y: back - 216 * big}, start = {x: from.x - flip * 50 * size, y: from.y - 74 * size};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('slick', 5, 2, to.x, to.y, {layer: 'under', alpha}); if (blown >= 0) still('fall', 9, 3, to.x, back, {layer: 'under', flip, alpha});
    still('barrel', 13, blown < 0 ? 0 : 7, over.x, over.y, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // Slime on the floor: where the barrel comes up, then under the foe.
  if (tick >= 6 && tick < 46) still('slick', 5, tick < 18 ? Math.floor((tick - 6) / 6) : tick < 34 ? 2 : 3 + Math.floor((tick - 34) / 6), start.x, from.y + 4 * size, {layer: 'under', scale: size * 0.9});
  const wet = tick < 58 ? Math.floor((tick - 46) / 4) : blown < 50 ? 2 : 3 + Math.floor((blown - 50) / 6);
  if (tick >= 46 && wet < 5) still('slick', 5, wet, to.x, to.y + 2 * big, {layer: 'under', flip, scale: big * (blown < 0 ? 0.85 + 0.03 * Math.sin(tick / 4) : 1.2)});

  // The slime that falls: it leaves the mouth, and its foot is on the floor when the blow lands.
  if (blown >= -7 && !waits && blown < 34) {
    const i = blown < 0 ? Math.min(1, Math.floor((blown + 7) / 3.5)) : blown < 3 ? 2 : blown < 18 ? 3 + Math.floor(blown / 4) % 3 : 6 + Math.floor((blown - 18) / 5.4);
    still('fall', 9, i, to.x, back, {layer: 'under', flip, scale: big * (blown >= 0 && blown < 4 ? 1.08 : 1)});
  }
  // The barrel: 0-3 rolls, 4-5 tips, 6 its mouth is down, 7-8 it pours and shakes, 9-12 falls to pieces.
  if (tick >= 14 && blown < 36) {
    const up = smooth((tick - 14) / 14), way = smooth((tick - 30) / 34), arc = Math.sin(Math.PI * way) * 40 * size, hang = way >= 1 ? 4 * Math.sin(tick / 5) * big : 0;
    const x = mix(start.x, over.x, way), y = mix(mix(from.y + 10 * size, start.y - 60 * size, up), over.y, way) - arc + hang, scale = mix(size * (0.45 + 0.4 * up), big, way);
    const i = tick < 66 ? Math.floor((tick - 14) / (tick < 30 ? 5 : 3)) % 4 : waits ? 4 : blown < -13 ? 4 : blown < -7 ? 5 : blown < 0 ? 6 : blown < 16 ? 7 + Math.floor(blown / 3) % 2 : 9 + Math.floor((blown - 16) / 5);
    const shake = waits || blown >= -7 && blown < 14 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0;
    still('barrel', 13, i, x + shake, y + (blown >= -7 && blown < 0 ? 5 * big : 0), {layer: 'under', flip, scale});
  }
  if (waits || tick >= 58 && blown < -7) for (let i = 0; i < 3; i++) { // it drips already
    const t = (tick + i * 7) % 21 / 21; still('glob', 4, 1, over.x + flip * (38 + 9 * i) * big, mix(over.y + 62 * big, to.y - 4 * big, t * t), {layer: 'under', flip});
  }
  if (blown >= 0 && blown < 56) still('mound', 10, blown < 9 ? Math.floor(blown / 3) : blown < 34 ? 3 + Math.floor(blown / 6) % 3 : 6 + Math.floor((blown - 34) / 5.6), to.x, to.y + 2 * big, {layer: 'top', flip});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.02)});

  for (let i = 0; i < 12; i++) { // globs that fall from the rolling barrel
    const born = 32 + i * 2.8, age = tick - born; if (age < 0 || age >= 18 || blown > 0) continue;
    const way = smooth((born - 30) / 34), t = age / 18, y0 = mix(start.y - 60 * size, over.y, way) - Math.sin(Math.PI * way) * 40 * size, land = mix(from.y, to.y, way) + (some(i, 1) - 0.5) * 24 * size;
    still('glob', 4, 1 + Math.floor(t * 2.9), mix(start.x, over.x, way) + (some(i, 2) - 0.5) * 60 * size, mix(y0 + 30 * size, land, t * t), {layer: 'under', flip: i % 2 ? 1 : -1, scale: size});
  }
  for (let i = 0; i < 42; i++) { // bubbles in the slime; and slime thrown out by the blow
    const boil = i < 16, age = boil ? (tick < 60 ? -1 : blown < 0 ? (tick - 60 - i * 3) % 40 : blown - 6 - i * 2.6) : blown - some(i, 1) * 8, life = boil ? 18 : 26 + 22 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, spread = i * 0.382 % 1;
    if (boil) still('bubble', 5, t > 0.84 ? 4 : Math.min(3, Math.floor(t * 4.7)), to.x + side * (34 + 76 * spread) * big * (blown < 0 ? 0.8 : 1), to.y + ((some(i, 4) - 0.35) * 34 - (blown < 0 ? 6 : 22) * t) * big, {layer: i % 3 ? 'top' : 'under', flip: 1});
    else still('glob', 4, Math.min(3, Math.floor(t * 3.4 + some(i, 6) * 0.6)), to.x + side * (26 + 46 * some(i, 7) + 96 * spread * (1 - (1 - t) ** 1.7)) * big, to.y + ((some(i, 4) - 0.45) * 50 - (70 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.82 * t))) * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * 1.15});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...POISON_BARREL, draw: drawPoisonBarrel});
