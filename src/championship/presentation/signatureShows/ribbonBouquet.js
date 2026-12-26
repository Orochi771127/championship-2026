// 迷香花霧 of the flower-tassel princess (GR34, move 124). A bouquet tied with a bow opens over her, is thrown in an arc, turning
// over, and comes down behind the foe, twice as tall as a partner. The bow comes loose and winds round the foe; the paper folds
// back, the flowers open wide and shine, and all of it bursts: great petals, then perfumed mist with a hole for the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `ribbon-bouquet`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const RIBBON_BOUQUET = Object.freeze({pack: 'ribbon-bouquet', strike: 86, lands: [85, 78, 0.35], latest: 112, ticks: 166, after: 66, leave: 132});

const THROW = 25, LAND = 46;

export function drawRibbonBouquet(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = RIBBON_BOUQUET;
  if (!parts.ready(pack) || tick < 0 || since >= RIBBON_BOUQUET.after) return false;
  const {size, heart, flip, far} = layout(show), blown = since ?? Math.min(tick - RIBBON_BOUQUET.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y - 12 * big, mid = foot - 90 * big; // the bouquet's pivot is 90 above the floor

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('bunch', 14, blown < 0 ? 0 : 7, to.x, mid, {layer: 'under', alpha}); if (blown >= 0) still('mist', 8, 4, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // Over her head, then through the air: once and a half round, higher the further it goes.
  const hand = {x: from.x + flip * 6 * size, y: from.y - from.height - 58 * size}, goal = {x: to.x, y: foot - 128 * big}, arc = 74 * size + 0.16 * far;
  const spot = t => ({x: mix(hand.x, goal.x, t), y: mix(hand.y, goal.y, t) - arc * 4 * t * (1 - t)});
  if (tick >= 10 && tick < LAND) {
    const t = clamp((tick - THROW) / (LAND - THROW)), at = spot(t), grown = smooth((tick - 10) / 12), turn = tick < THROW ? 0 : Math.floor(t * 11.9) % 6, dip = tick < THROW ? 7 * Math.sin(clamp((tick - 17) / 8) * Math.PI) : 0;
    still('toss', 6, turn, at.x, at.y + (dip + 26 * (1 - grown)) * size, {layer: t < 0.86 ? 'top' : 'under', flip, scale: mix(size * (0.3 + 0.62 * grown), big * 1.3, t)});
  }
  // 0-1 tied, 2-3 the bow comes loose, 4-5 opens, 6-7 wide open, 8-13 apart.
  if (tick >= LAND && blown < 30) {
    const i = tick < 57 ? (Math.floor(tick / 5) % 2) : tick < 67 ? 2 + Math.floor((tick - 57) / 5) : tick < 76 ? 4 + Math.floor((tick - 67) / 4.5) : blown < 1 ? 6 + Math.floor(tick / 3) % 2 : 8 + Math.floor((blown - 1) / 4.9);
    const land = tick < 54 ? 8 * Math.sin((tick - LAND) / 8 * Math.PI) : 0, shake = tick >= 78 && blown < 1 ? (tick % 4 < 2 ? 1.6 : -1.6) : 0;
    still('bunch', 14, i, to.x + shake * big, mid - land * big, {layer: 'under', flip, scale: big * (blown < 1 ? 1 + 0.06 * clamp((tick - 74) / 11) : 1.06)});
  }
  if (tick >= 60 && blown < 9) { // the ribbon round the foe
    const i = tick < 68 ? Math.floor((tick - 60) / 4) : blown < 0 ? 2 + Math.floor(tick / 5) % 2 : 4 + Math.floor(blown / 4.6), look = {scale: big * (blown < 0 ? 1 - 0.12 * clamp((tick - 70) / 15) : 1 + 0.06 * blown), flip};
    still('band-b', 6, i, to.x, heart, {layer: 'under', ...look}); still('band-f', 6, i, to.x, heart, {layer: 'top', ...look});
  }
  if (blown >= 8 && blown < 48) still('mist', 8, blown < 13 ? 1 : 2 + Math.floor((blown - 13) / 5.9), to.x, heart - (4 + Math.max(0, blown - 13) * 0.36) * big, {layer: 'top', flip, scale: big * 1.24});
  if (blown >= 0 && blown < 28) still('petals', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.7 : 1.28)});

  for (let i = 0; i < 48; i++) { // petals behind it in the air, scent out of the open flowers; then flowers, petals and scent
    const trail = i < 12, scent = !trail && i < 20, age = trail ? tick - 12 - i * 2.9 : scent ? tick - 58 - (i - 12) * 3.6 : blown - 1 - some(i, 1) * 8, life = trail ? 26 : scent ? 26 : 30 + 26 * some(i, 2); if (age < 0 || age >= life || (trail || scent) && blown > 2) continue;
    const t = age / life, side = (i + (i >> 2)) % 2 ? 1 : -1, clip = trail ? 'petal' : scent ? 'puff' : ['flower', 'petal', 'petal', 'puff'][i % 4], home = trail ? spot(clamp((12 + i * 2.9 - THROW) / (LAND - THROW))) : to;
    const x = home.x + side * (trail ? 8 + 30 * some(i, 3) + 12 * t : scent ? 20 + 74 * some(i, 3) + 22 * t : 20 + 136 * some(i, 3) * (1 - (1 - t) ** 1.8) + 7 * Math.sin(age / 5 + i)) * big;
    const y = trail ? home.y + (some(i, 4) * 40 - 20 + 66 * t * t + 5 * Math.sin(age / 4 + i)) * big : scent ? foot - (130 + 60 * some(i, 5) + 34 * t) * big : clip === 'puff' ? heart - (some(i, 4) * 90 - 20 + 46 * t) * big : to.y + ((some(i, 4) - 0.5) * 40 - (56 + 116 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t))) * big;
    const count = clip === 'puff' ? 5 : 4;
    still(clip, count, clip === 'puff' ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 4 + i) % 4, x, y, {layer: scent ? 'under' : i % 4 ? 'top' : 'under', flip: side, scale: big * (clip === 'flower' ? 1.15 - 0.4 * t : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...RIBBON_BOUQUET, draw: drawRibbonBouquet});
