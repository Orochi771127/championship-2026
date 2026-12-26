// 沉眠夢霧 of the sleep-cloud tapir (GR25, move 105). A bubble of cloud rises behind the foe, its dream: blue sky, and a
// little cloud sheep that hops. Evening falls in it, the sheep turns to a shadow with burning eyes, and out of the dark
// behind comes the head of a giant tapir made of night cloud and stars, which swallows the whole dream in one bite.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `dream-eater`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const DREAM_EATER = Object.freeze({pack: 'dream-eater', strike: 86, lands: [85, 78, 0.36], latest: 112, ticks: 170, after: 66, leave: 132});

export function drawDreamEater(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = DREAM_EATER;
  if (!parts.ready(pack) || tick < 0 || since >= DREAM_EATER.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - DREAM_EATER.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 122 * big, jaw = to.y - 98 * big; // the middle of the dream; of the mouth

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) { still('tapir', 12, 3, to.x, jaw, {layer: 'under', flip, alpha}); still('dream', 9, 7, to.x, mid, {layer: 'under', scale: big * 0.8, alpha}); still('sheep', 8, 6, to.x, mid - 14 * big, {layer: 'under', flip, alpha}); }
    else { still('tapir', 12, 6, to.x, jaw, {layer: 'under', flip, alpha}); still('gulp', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The eater: 0-2 comes out of the dark, 3-4 stands open, 5 falls shut, 6-7 shut, 8-11 to pieces.
  const eater = () => {
    if (tick < 58 || blown >= 24) return;
    const i = tick < 70 ? Math.floor((tick - 58) / 4) : blown < -3 ? 3 + Math.floor(tick / 6) % 2 : blown < 0 ? (tick < 86 ? 5 : 4 + Math.floor(tick / 5) % 2) : blown < 4 ? 6 : blown < 8 ? 7 : 8 + Math.floor((blown - 8) / 4);
    const near = smooth((tick - 58) / 16), lunge = blown < -3 ? -10 * smooth((blown + 12) / 9) : blown < 0 ? 6 : 14 * Math.exp(-blown / 7), shake = blown >= 0 && blown < 7 ? (tick % 2 ? 3 : -3) : 0;
    still('tapir', 12, i, to.x + flip * (lunge - 54 * (1 - near)) * big, jaw + (26 * (1 - near) + shake) * big, {layer: 'under', flip, scale: big * (0.84 + 0.16 * near)});
  };
  if (blown >= 0 && blown < 4 || blown >= 7 && blown < 34) still('gulp', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 7) / 5.5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.7 : 1.16)});
  eater();

  // The dream: 0-2 grows, 3-4 day, 5-6 dusk, 7-8 night.
  if (tick >= 18 && blown < 0) {
    const i = tick < 32 ? Math.floor((tick - 18) / 4.7) : (tick < 48 ? 3 : tick < 58 ? 5 : 7) + Math.floor(tick / 6) % 2, float = 3 * Math.sin(tick / 9) * big, caught = smooth((tick - 60) / 14), drawn = smooth((blown + 6) / 6), scale = big * (0.8 - 0.08 * caught - 0.12 * drawn);
    const x = to.x + flip * (22 * caught - 26 * drawn) * big, y = mid + float + (18 * caught + 12 * drawn) * big; still('dream', 9, i, x, y, {layer: 'under', scale});
    if (tick >= 30) {
      const hop = Math.floor((tick - 30) / 4), walk = tick < 48 ? Math.sin((tick - 30) / 18 * Math.PI) * 18 - 20 : -16, k = tick < 48 ? hop % 4 : tick < 58 ? 4 + hop % 2 : 6 + Math.floor(tick / 3) % 2;
      still('sheep', 8, k, x + flip * walk * big, y - (12 - (tick >= 58 ? 2 : 0)) * big, {layer: 'under', flip, scale: scale * (tick < 58 ? 1.35 : 1.5 + 0.03 * (tick % 3)) * clamp((tick - 27) / 6)});
    }
  }

  for (let i = 0; i < 16; i++) { // wool that rises from the sleeper to its dream; later stars fall towards the mouth
    const wool = i < 9, age = tick - (wool ? 8 + i * 2.6 : 62 + (i - 9) * 3), life = wool ? 22 : 16; if (age < 0 || age >= life || blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, x = to.x + side * (wool ? 20 + 34 * some(i, 3) - 12 * t : (150 - 110 * t) * (0.7 + 0.4 * some(i, 3))) * big;
    still(wool ? 'fluff' : 'star', 4, Math.min(3, Math.floor((wool ? 1 - t * 0.9 : t) * 4)), x, wool ? to.y - (10 + 110 * t) * big : mid + (some(i, 4) - 0.5) * 150 * (1 - t) * big, {layer: 'under', flip: side, scale: big * (wool ? 1 : 1.2)});
  }
  for (let i = 0; i < 32; i++) { // what is left of the dream
    const age = blown - 6 - some(i, 1) * 9, life = 26 + 24 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, a = i * 2.39996, out = 1 - (1 - t) ** 2, r = (72 + (30 + 74 * some(i, 3)) * out) * big, wool = i % 2;
    still(wool ? 'fluff' : 'star', 4, Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * r, heart + Math.sin(a) * r * 0.8 + (wool ? 26 * t : -22 * t) * big, {layer: i % 4 ? 'top' : 'under', flip: i % 4 < 2 ? 1 : -1, scale: big * (1.35 - 0.3 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...DREAM_EATER, draw: drawDreamEater});
