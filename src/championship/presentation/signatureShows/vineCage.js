// 花藤纏縛 of the flower-vine princess (GR28, move 112). Vines creep in from all sides and weave a cage round the foe, leaf by leaf.
// Morning glories like the one on her head open all over it and turn their mouths to the foe; then all of them blow violet and
// golden pollen at once while the cage draws tight. It falls apart into leaves and petals.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `vine-cage`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const VINE_CAGE = Object.freeze({pack: 'vine-cage', strike: 86, latest: 112, ticks: 164, after: 64, leave: 132});

// The flowers: place (from the pivot, 95 above the floor), drawing, which way, the tick it buds, before or behind, size.
const FLOWERS = [[0, -128, 'bloom', 1, 58, 'under', 1.3], [-92, 34, 'side', -1, 44, 'top', 1], [96, 12, 'side', 1, 47, 'top', 1], [-100, -34, 'side', -1, 50, 'under', 1.06], [98, -56, 'side', 1, 53, 'under', 1.06],
  [-54, -84, 'bloom', -1, 55, 'under', 0.94], [52, -96, 'bloom', 1, 57, 'under', 0.94], [-76, 84, 'bloom', -1, 46, 'top', 0.86], [74, 88, 'bloom', 1, 49, 'top', 0.92], [-4, -62, 'bloom', 1, 61, 'under', 1]];

export function drawVineCage(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = VINE_CAGE;
  if (!parts.ready(pack) || tick < 0 || since >= VINE_CAGE.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - VINE_CAGE.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 91 * big, draws = clamp((blown + 4) / 7) ** 2; // the pivot; how tight it is

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('back', 15, 6, to.x, mid, {layer: 'under', alpha});
    for (const [x, y, clip, flip, , layer, more] of FLOWERS) still(clip, 8, blown < 0 ? 3 : 5, to.x + x * big, mid + y * big, {layer, flip, scale: big * more, alpha});
    still('front', 15, 6, to.x, mid, {layer: 'top', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-6 creeps in and climbs, 7-8 sways, 9-10 tight, 11-14 falls apart.
  const shake = blown > -3 && blown < 9 ? (tick % 4 < 2 ? 2.4 : -2.4) * big : 0, x0 = to.x + shake;
  if (tick >= 10 && blown < 36) {
    const i = tick < 52 ? Math.floor((tick - 10) / 6) : blown < -4 ? 7 + Math.floor(tick / 9) % 2 : blown < 0 ? 9 : blown < 5 ? 9 : blown < 14 ? 10 : 11 + Math.floor((blown - 14) / 5.5), drop = blown > 14 ? 0.06 * (blown - 14) ** 2 * big : 0;
    still('back', 15, i, x0, mid + drop * 0.6, {layer: 'under'}); still('front', 15, i, x0, mid + drop, {layer: blown >= 0 && blown < 3 ? 'under' : 'top'});
  }
  // The flowers: 0-1 bud, 2-3 open, 4 swells, 5 blows, 6-7 wilts.
  FLOWERS.forEach(([x, y, clip, flip, born, layer, more], n) => {
    const age = tick - born, fade = 15 + n * 1.3; if (age < 0 || blown >= fade + 12) return;
    const i = age < 4 ? 0 : age < 8 ? 1 : age < 12 ? 2 : blown < -9 ? 3 : blown < -1 ? 4 : blown < 9 ? 5 : blown < fade ? 3 : 6 + Math.floor((blown - fade) / 6);
    const puff = blown < -9 || blown > 9 ? 0 : blown < -1 ? -5 * smooth((blown + 9) / 8) : 6 * Math.exp(-(blown + 1) / 3), way = clip === 'side' ? -flip : 0; // draws back, then gives it all
    still(clip, 8, i, x0 + (x * (1 - 0.15 * draws) + way * puff) * big, mid + (y * (1 - 0.05 * draws) + Math.sin(tick / 9 + n * 2) * (blown < 0 ? 1.4 : 0)) * big, {layer, flip, scale: big * more});
  });
  // Pollen out of every mouth, a stream of two clouds each, to the foe.
  for (let i = 0; i < 20; i++) {
    const [x, y, , , , layer] = FLOWERS[i % 10], late = Math.floor(i / 10), age = blown + 3 - late * 3 - some(i, 7) * 2, life = 20 + 8 * some(i, 1); if (age < 0 || age >= life) continue;
    const t = age / life, go = 1 - (1 - t) ** 2.4, a = Math.atan2(y - 40, x), goal = 46 + 14 * late;
    still('pollen', 6, t < 0.5 ? Math.floor(t * 6) : Math.min(5, 3 + Math.floor((t - 0.5) * 6)), to.x + mix(x * 0.8, Math.cos(a) * goal, go) * big, mid + mix(y, 40 + Math.sin(a) * goal, go) * big - 16 * t * t * big, {layer: late === 0 && t > 0.2 ? 'under' : layer, flip: i % 2 ? 1 : -1, scale: big * (0.8 + 0.4 * some(i, 2))});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.min(1, Math.floor(blown)) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});

  for (let i = 0; i < 34; i++) { // leaves torn up by the vines; then leaves and petals come down
    if (i % 5 === 4) continue; // no more than 48 pictures at once
    const early = i < 10, age = early ? tick - 14 - i * 3.6 : blown - 8 - some(i, 1) * 16, life = early ? 20 : 26 + 12 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early || i % 3 === 0 ? 'leaf' : 'petal', wave = Math.sin(age / 5 + i) * 7;
    const x = to.x + (side * (early ? 170 - 60 * t - 30 * some(i, 3) : 20 + 110 * some(i, 3) + 26 * t) + wave) * big, y = to.y + (early ? 10 - 34 * Math.sin(Math.PI * t) : (some(i, 4) - 0.5) * 40 - (60 + 150 * some(i, 5)) * (1 - t ** 1.5)) * big;
    still(clip, 4, Math.floor(age / 4 + i) % 4, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...VINE_CAGE, draw: drawVineCage});
