// 闇羽墜擊 of the dark-feather familiar (GR20). A black feather, longer than the foe is tall, comes out of the dark over the
// familiar and sinks towards the foe, rocking from side to side, three pink stars on it; over the foe it stands up, its stars
// burn, and it falls like a lance: the floor breaks and small feathers whirl.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `black-plume`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const BLACK_PLUME = Object.freeze({pack: 'black-plume', strike: 86, lands: [174, 179, 0.04], latest: 112, ticks: 168, after: 66, leave: 132});

const TURN = 66, FALL = 81, HALF = 98; // it stands up; it falls; half its length

export function drawBlackPlume(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BLACK_PLUME;
  if (!parts.ready(pack) || tick < 0 || since >= BLACK_PLUME.after) return false;
  const {size, heart, ...way} = layout(show), flip = Math.abs(to.x - from.x) < 1 ? show.side || 1 : way.flip, blown = since ?? Math.min(tick - BLACK_PLUME.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // It comes down behind the foe, a little to the far side, so that both are seen.
  const spot = {x: to.x + flip * Math.max(40 * big, to.width * 0.56), y: to.y - 10 * big}, high = to.y - Math.max(to.height + 46 * big, 150 * big);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('mark', 4, 1, to.x, to.y, {layer: 'under', alpha}); if (blown < 0) still('float', 9, 4, to.x, high, {layer: 'under', alpha}); else { still('crack', 8, 3, spot.x, spot.y, {layer: 'under', alpha}); still('lance', 10, 1, spot.x, spot.y, {layer: 'under', alpha}); }
    return true;
  }

  // Its way through the air: three swings, each lower than the one before; at the end of a swing it hangs still for a moment.
  const air = age => {
    const t = clamp((age - 12) / (TURN - 12)), swing = Math.sin(t * Math.PI * 5), wide = 46 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.06)) * big;
    return {x: mix(from.x, spot.x, smooth(t)) + swing * wide, y: mix(Math.min(from.y - from.height - 62 * size, high - 26 * big), high, t) - Math.abs(swing) * 15 * big, lean: Math.cos(t * Math.PI * 5) * Math.min(1, t * 6)};
  };
  if (tick >= 34 && blown < 6) still('mark', 4, tick < 42 ? 0 : 1 + Math.floor(tick / 6) % 3, to.x, to.y + 2 * big, {layer: 'under', flip: 1, scale: big * (tick < 42 ? 1 : 1.04)});
  // 0-1 tears, 2-4 glows, 5-7 cools.
  if (blown >= 0 && blown < 42) still('crack', 8, blown < 4 ? Math.floor(blown / 2) : blown < 18 ? 2 + Math.floor((blown - 4) / 4.7) : 5 + Math.floor((blown - 18) / 8), spot.x - flip * 6 * big, to.y - 4 * big, {layer: 'under', scale: big * 1.2});
  if (tick >= 12 && tick < TURN && blown < 0) {
    const at = air(tick), grown = tick < 24;
    if (grown) still('grow', 3, Math.floor((tick - 12) / 4), at.x, at.y, {layer: 'under'}); else still('float', 9, clamp(Math.round(4 + at.lean * 4.4), 0, 8), at.x, at.y, {layer: 'under'});
  } else if (tick >= TURN && blown < 0) { // it stands up, draws back, and falls
    const t = clamp((tick - TURN) / 8), fall = clamp((tick - FALL) / (BLACK_PLUME.strike - FALL)), last = air(TURN), back = smooth((tick - TURN - 4) / 9), shake = back >= 1 && !fall ? (tick % 4 < 2 ? 1.2 : -1.2) * big : 0;
    const x = mix(last.x, spot.x, smooth(t)) + shake, y = mix(last.y, high - 40 * big, back);
    if (t < 1) still('turn', 4, Math.floor(t * 4), x, y, {layer: 'under'});
    else still('lance', 10, 1 + Math.floor(tick / 3) % 2, x, mix(y + HALF * big, spot.y, fall < 1 ? fall * fall : 0.64 + 0.03 * Math.sin(tick / 2)), {layer: 'under'});
  } else if (blown >= 0 && blown < 38) still('lance', 10, blown < 15 ? (blown < 3 ? 2 : 3 + Math.floor(blown / 2) % 2) : 5 + Math.floor((blown - 15) / 4.7), spot.x, spot.y + 12 * big, {layer: 'under'});
  if (blown >= 0 && blown < 24) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.06});

  for (let i = 0; i < 58; i++) { // sparks and down that the great feather loses on its way, then feathers thrown up by the blow
    const early = i < 26, born = 14 + i * 2.6, age = early ? tick - born : blown - some(i, 1) * 5 - (i % 3 ? 0 : 12), life = early ? 26 : 32 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, spark = i % 3 === 1, clip = spark ? 'glint' : 'small', alpha = t > 0.84 ? (1 - t) / 0.16 : 1, i4 = spark ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 6;
    if (early) { const at = air(Math.min(born, TURN)); still(clip, spark ? 4 : 6, i4, at.x + (some(i, 3) - 0.5) * 150 * big + Math.sin(age / 5 + i) * 9 * big, at.y + (18 + 74 * t) * big, {layer: 'under', flip: side, alpha}); continue; }
    const x = to.x + side * (16 + 40 * some(i, 6) + 104 * some(i, 3) * (1 - (1 - t) ** 2)) * big + Math.sin(age / 6 + i) * 8 * t * big, y = to.y + ((some(i, 4) - 0.5) * 40 - (70 + 130 * some(i, 5)) * (t < 0.36 ? Math.sin(t / 0.36 * Math.PI / 2) : 1 - 0.8 * ((t - 0.36) / 0.64) ** 1.3)) * big;
    still(clip, spark ? 4 : 6, i4, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, alpha});
  }
  return true;
}

/** Its own drawings carry the beat of its wings: nothing moves its body. */
export const show = Object.freeze({...BLACK_PLUME, draw: drawBlackPlume});
