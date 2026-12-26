// 拼魔怨念 of the patched teddy demon (AW51, move 444). Crosses of golden thread sew a patch of plush into the air behind the foe,
// with a giant golden zip in it. The zip opens with a jerk; button eyes and dark wadding look out. A giant patched paw reaches
// out of it, takes aim and slaps down beside the foe, so that wadding flies; it draws back, and the zip closes.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The paw comes down on the side away from its
// master (pack `zipper-pocket`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const ZIPPER_POCKET = Object.freeze({pack: 'zipper-pocket', strike: 86, lands: [91, 75, 0.37], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawZipperPocket(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ZIPPER_POCKET;
  if (!parts.ready(pack) || tick < 0 || since >= ZIPPER_POCKET.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - ZIPPER_POCKET.strike, -0.01), waits = since == null && tick >= ZIPPER_POCKET.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 90 * big, line = mid - 62 * big; // the pivot of zip and paw; where the zip runs

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('zip', 17, 8, to.x, mid, {layer: 'under', flip, alpha}); still('paw', 7, blown < 0 ? 2 : 6, to.x, mid, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  for (let i = 0; i < 9; i++) { // the thread: one cross after the other, then the cloth grows over them
    const age = tick - 8 - Math.abs(i - 4) * 3.4; if (age < 0 || age >= 17) continue;
    still('stitch', 4, age < 3 ? 0 : age < 12 ? 1 + i % 2 : 3, to.x + (i - 4) * 34 * big, line + (i % 2 ? 9 : -9) * big, {layer: 'under', scale: big * 1.2});
  }
  // 0-2 is sewn on, 3 shut, 4-7 opens with a jerk, 8-10 open, 11-13 shuts, 14-16 to scraps.
  if (tick >= 20 && blown < 58) {
    const i = tick < 29 ? Math.floor((tick - 20) / 3) : tick < 38 ? 3 : tick < 49 ? 4 + Math.floor((tick - 38) / 2.75) : blown < 30 ? 8 + Math.floor((tick - 49) / 9) % 3 : blown < 43 ? 11 + Math.floor((blown - 30) / 4.34) : 14 + Math.floor((blown - 43) / 5.01);
    const shake = tick >= 34 && tick < 50 || blown >= 0 && blown < 9 || blown >= 41 && blown < 45 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
    still('zip', 17, i, to.x + shake, mid + (tick >= 50 && blown < 30 ? Math.round(1.5 * Math.sin(tick / 9)) : 0) * big, {layer: 'under', flip});
  }
  // The paw: 0-1 looks out, 2-3 takes aim, 4 on its way, 5-6 on the floor; and back by the same way.
  if (tick >= 54 && blown < 33) {
    const i = tick < 58 ? 0 : tick < 63 ? 1 : waits || blown < -9 ? 2 + Math.floor(tick / 7) % 2 : blown < -3 ? 3 : blown < 0 ? 4 : blown < 5 ? 5 : blown < 19 ? 6 : blown < 23 ? 4 : blown < 28 ? 1 : 0;
    const lift = i === 3 && blown > -9 && !waits ? -7 * big : 0, shake = (i === 2 || i === 3) && blown > -14 || blown >= 0 && blown < 7 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still('paw', 7, i, to.x + shake - (i > 4 ? 12 * flip * big : 0), mid + lift, {layer: 'under', flip});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 9 ? 'under' : 'top', flip, scale: big * 1.12});

  for (let i = 0; i < 40; i++) { // fluff that falls out of the opening; wadding, buttons and scraps from the blow; the rest of the patch
    const kind = i < 9 ? 0 : i < 31 ? 1 : 2, age = kind === 0 ? tick - 44 - i * 4 : kind === 1 ? blown - some(i, 1) * 4 : blown - 43 - some(i, 1) * 3, life = [26, 28 + 18 * some(i, 2), 17][kind]; if (age < 0 || age >= life || kind === 0 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.9, clip = kind === 0 || i % 3 === 0 ? 'cotton' : i % 3 === 1 ? 'scrap' : 'button', soft = clip === 'cotton';
    const x = to.x + (kind === 0 ? (some(i, 3) - 0.5) * 190 + 9 * Math.sin(age / 5 + i) : kind === 1 ? side * (50 + 104 * some(i, 3) * out) + 12 * flip : side * (30 + 120 * some(i, 3) + 22 * t)) * big;
    const y = kind === 0 ? line + (34 + 96 * t) * big : kind === 1 ? to.y - (10 + (50 + 110 * some(i, 4)) * Math.sin(Math.PI * (soft ? 0.15 + 0.6 * t : 0.1 + 0.88 * t))) * big : mix(line, line + 74 * big, t * t) - 18 * Math.sin(Math.PI * t) * big;
    still(clip, 4, soft ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, x, y, {layer: kind === 1 && i % 4 ? 'top' : 'under', flip: side, scale: big * (soft ? 1.15 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...ZIPPER_POCKET, draw: drawZipperPocket});
