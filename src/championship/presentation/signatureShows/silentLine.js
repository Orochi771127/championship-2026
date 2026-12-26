// 電磁鐮刃 of the sky mantis (MA68, move 611). The floor cracks left and right of the foe and two giant scythes, the forelegs of
// a mantis with current along their edges, rise out of it, swing, and cross behind the foe. Then everything stands still: the air
// round them is one cold picture, the sparks hang where they were. One thin line of cyan - and the picture comes apart along it,
// its upper half sliding one way and its lower half the other, before both break.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `silent-line`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const SILENT_LINE = Object.freeze({pack: 'silent-line', strike: 86, lands: [113], latest: 112, ticks: 166, after: 64, leave: 132});

const RISE = 22, STILL = 64, TILT = 0.24, LOW = 70; // the scythes come up; everything stops; the cut: its slope and its height at the foe

export function drawSilentLine(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SILENT_LINE;
  if (!parts.ready(pack) || tick < 0 || since >= SILENT_LINE.after) return false;
  const {size, flip} = layout(show), blown = since ?? Math.min(tick - SILENT_LINE.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const stand = to.y - 130 * big, wound = to.y - LOW * big; // the pivot of the scythes; where the cut crosses the foe

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('scythes', 10, 8, to.x, stand, {layer: 'under', alpha});
    else { still('upper', 5, 0, to.x + flip * 26 * big, stand - 12 * big, {layer: 'under', alpha}); still('lower', 5, 0, to.x - flip * 22 * big, stand + 5 * big, {layer: 'under', alpha}); still('line', 5, 1, to.x, wound, {layer: 'under', alpha}); }
    return true;
  }

  // The two cracks that the scythes come out of.
  const crack = tick < 24 ? Math.floor((tick - 10) / 4.7) : 3 + Math.floor((tick - 24) / 5);
  if (tick >= 10 && crack < 5) for (const side of [-1, 1]) still('slit', 5, crack, to.x + side * 104 * big, to.y, {layer: 'under', flip: side});

  // 0-2 come up, 3 raised, 4-5 swing, 6 crossed, 7-9 the current flickers; then the still picture, then its two halves.
  if (tick >= RISE && tick < STILL + 3) {
    const i = tick < RISE + 12 ? Math.floor((tick - RISE) / 4) : tick < 44 ? 3 : tick < 50 ? 4 + Math.floor((tick - 44) / 3) : tick < 54 ? 6 : 7 + Math.floor((tick - 54) / 3) % 3, shake = i < 3 || i === 6 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0;
    still('scythes', 10, i, to.x + shake, stand, {layer: 'under'});
  }
  if (tick >= STILL && blown < 2) {
    if (tick >= STILL + 1) still('pane', 2, tick < STILL + 4 ? 0 : 1, to.x, stand, {layer: 'under'});
    const age = (tick - STILL - 6) % 22, t = age / 16; // the only thing that moves: a gleam that runs down the edge of one blade
    if (age >= 0 && age < 16 && blown < 0) still('glint', 3, t < 0.2 || t > 0.8 ? 0 : Math.floor(tick / 3) % 2 + 1, to.x + flip * mix(-112, 128, t) * big, to.y - mix(184, 30, t ** 1.5) * big, {layer: 'under', scale: big * 1.2});
  } else if (blown >= 2 && blown < 46) {
    const slid = 1 - (1 - clamp((blown - 5) / 20)) ** 3, i = blown < 24 ? 0 : 1 + Math.floor((blown - 24) / 5.5), way = 58 * slid + (blown > 24 ? (blown - 24) * 0.5 : 0);
    still('upper', 5, i, to.x + flip * way * big, stand - (way * TILT + 13 * slid) * big, {layer: 'under'});
    still('lower', 5, i, to.x - flip * way * big, stand + (way * TILT + 5 * slid) * big, {layer: 'under'});
  }

  if (blown >= 5 && blown < 24) still('burst', 7, blown < 9 ? Math.floor((blown - 5) / 2) : 2 + Math.floor((blown - 9) / 3), to.x, wound, {layer: blown < 9 ? 'under' : 'top', scale: big * 0.95});
  // The line: for one breath nothing but it, then it flares and goes out.
  if (blown >= 0 && blown < 15) still('line', 5, blown < 1 ? 0 : blown < 5 ? 1 : blown < 8 ? 2 : 3 + Math.floor((blown - 8) / 3.5), to.x, wound, {layer: blown < 3 ? 'top' : 'under', scale: big * 1.12});

  for (let i = 0; i < 46; i++) { // sparks that fly off the crossed blades and stop in the air; at the cut they fall, and splinters fly
    if (i % 7 === 6) continue; // no more than 48 pictures at once
    if (i < 16) {
      const born = 47 + (i % 8), age = Math.min(tick, STILL) - born, fall = Math.max(0, blown - 5), a = some(i, 1) * Math.PI * 2; if (age < 0 || fall > 20) continue;
      const out = (24 + 122 * some(i, 2)) * (1 - 0.86 ** age), at = to.y - (150 - Math.sin(a) * out * 0.8 + 6) * big + 0.34 * fall * fall * big; if (at > to.y + 20 * big) continue;
      still(i % 3 ? 'spark' : 'splinter', 4, tick < STILL ? Math.floor(age / 3 + i) % 4 : (Math.floor((STILL - born) / 3 + i) + Math.floor(fall / 3)) % 4, to.x + Math.cos(a) * out * 1.3 * big, at, {layer: i % 4 ? 'under' : 'top', flip: i % 2 ? 1 : -1});
      continue;
    }
    const age = blown - 5 - some(i, 1) * 7, life = 24 + 20 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.9, u = side * (34 + 150 * some(i, 3) * out);
    still(i % 3 ? 'splinter' : 'spark', 4, Math.floor(age / 3 + i) % 4, to.x + flip * u * big, wound - (u * TILT + (some(i, 4) - 0.5) * 90 * out + 26 * Math.sin(Math.PI * t) - 74 * t * t) * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * 1.15, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SILENT_LINE, draw: drawSilentLine});
