// 毒沼泥球 of the bog-core monster (MA35, move 221). Mud spreads under the foe, and a giant black pot with its master's grin comes
// up round it: it looks out over the rim, up to the chest in green stew. A brown lid drops on it, rattles and jumps on the
// steam; then the pot goes off, the lid is blown into the sky on a column of stew, with everything that was cooking in it.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `stew-pot`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const STEW_POT = Object.freeze({pack: 'stew-pot', strike: 86, lands: [85, 82, 0.34], latest: 112, ticks: 170, after: 68, leave: 132});

export function drawStewPot(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = STEW_POT;
  if (!parts.ready(pack) || tick < 0 || since >= STEW_POT.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - STEW_POT.strike, -0.01), waits = since == null && tick >= STEW_POT.strike, big = size * clamp(Math.max(to.height / 104, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const rim = to.y - 93 * big, open = Math.min(rim - 58 * big, to.y - to.height - 40 * big); // the lid shut, and high enough that the foe looks out

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown >= 0) still('geyser', 8, 3, to.x, rim, {layer: 'under', alpha});
    still('back', 14, blown < 0 ? 4 : 8, to.x, to.y, {layer: 'under', alpha}); still('front', 14, blown < 0 ? 4 : 8, to.x, to.y, {layer: 'top', alpha}); still('lid', 9, blown < 0 ? 0 : 3, to.x, open - (blown < 0 ? 0 : 90 * big), {layer: 'under', alpha});
    return true;
  }

  const mud = tick < 25 ? Math.floor((tick - 10) / 5) : blown < 34 ? 3 + Math.floor(tick / 8) % 2 : 5 + Math.floor((blown - 34) / 5);
  if (tick >= 10 && mud < 8) still('mire', 8, mud, to.x, to.y + 6 * big, {layer: 'under', scale: big * 1.08});

  // The lid: falls (47), lies crooked on the steam and jumps, is held down for the last beat (never over the foe), and flies.
  const beat = waits ? (tick - 86) % 13 : tick - 59, hop = waits ? 13 : 9.5, k = (beat % hop) / hop, count = Math.floor(beat / hop);
  const shut = blown > -6 && !waits, y = tick < 59 && !waits ? open - 190 * big * (1 - ((tick - 47) / 12) ** 2) : shut ? open + 16 * big * smooth((blown + 6) / 3) : open - 26 * Math.sin(Math.PI * k) * big;
  const back = blown < 0 ? (tick < 40 ? Math.floor((tick - 19) / 7) : tick < 60 ? 3 + Math.floor(tick / 6) % 3 : shut ? 8 + Math.floor(tick / 2) % 2 : 6 + Math.floor(tick / 5) % 2) : blown < 24 ? 8 + (blown < 12 ? Math.floor(tick / 2) % 2 : 0) : 10 + Math.floor((blown - 24) / 5);
  const shake = tick < 40 ? 1.3 : shut && blown < 0 || blown >= 0 && blown < 12 ? 2.4 : 0.8, sx = to.x + (blown < 12 ? (tick % 4 < 2 ? shake : -shake) * big : 0);
  if (blown >= 0 && blown < 30) still('geyser', 8, blown < 5 ? Math.floor(blown / 2.5) : blown < 17 ? 2 + Math.floor(tick / 4) % 3 : 5 + Math.floor((blown - 17) / 4.4), to.x, rim + 4 * big, {layer: 'under', scale: big * 1.12});
  if (tick >= 19 && back < 14) { still('back', 14, back, sx, to.y, {layer: 'under'}); still('front', 14, back, sx, to.y, {layer: 'top'}); }
  if (tick >= 47 && blown < 0) still('lid', 9, tick < 59 && !waits || shut ? 0 : 1 + count % 2, sx, y, {layer: y > to.y - to.height - 24 * big ? 'top' : 'under'});
  else if (blown >= 0 && blown < 46) { // away with it: up, over, and down beside the pot
    const t = blown / 46, up = rim - (250 * Math.sin(Math.PI * Math.min(1, t * 1.02)) - 70 * t * t) * big;
    still('lid', 9, blown < 3 ? 2 : 3 + Math.floor(blown / 4) % 6, to.x + flip * 128 * t * big, up, {layer: 'under', flip, scale: big * (1 - 0.3 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.05)});

  for (let i = 0; i < 14; i++) { // steam between rim and lid, thicker towards the end
    const age = waits ? (tick + i * 5) % 26 : tick - 40 - i * 3.4, life = 26; if (age < 0 || age >= life || blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1;
    still('steam', 5, Math.floor(t * 5), to.x + side * (64 + 44 * some(i, 1) + 34 * t) * big, rim - (4 + 54 * t) * big, {layer: i % 3 ? 'under' : 'top', flip: side, scale: big * (0.7 + 0.5 * some(i, 2))});
  }
  for (let i = 0; i < 40; i++) { // what was cooking in it, and drops
    const age = blown - some(i, 1) * 9, life = 34 + 20 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = i % 3 ? 'drop' : 'bit', land = to.y + (some(i, 4) * 50 - 14) * big, out = side * (20 + 150 * some(i, 3)) * (1 - (1 - t) ** 1.7) * big;
    still(clip, 4, clip === 'bit' ? Math.floor(some(i, 7) * 4) : Math.min(3, Math.floor(t * 4)), to.x + out, rim + (land - rim) * t * t - (50 + 130 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, t * 1.05)) * big, {layer: i % 4 && Math.abs(out) > 44 * big ? 'top' : 'under', flip: Math.floor(age / 5) % 2 ? side : -side, scale: big * (clip === 'bit' ? 1.35 - 0.3 * t : 1.1), alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...STEW_POT, draw: drawStewPot});
