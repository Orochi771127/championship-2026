// 黃銅妖音 of the baboon singer. A dance floor is laid under the foe, tile by tile, and a mirror ball comes down over it; the
// tiles change on every beat, its lights wander, close in and stand on the foe, and the last beat bursts. The ball falls to
// pieces and the floor goes out.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `mirror-ball`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const MIRROR_BALL = Object.freeze({pack: 'mirror-ball', strike: 86, lands: [85, 73, 0.36], latest: 112, ticks: 168, after: 66, leave: 132});

const BEAT = 9;

export function drawMirrorBall(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = MIRROR_BALL;
  if (!parts.ready(pack) || tick < 0 || since >= MIRROR_BALL.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - MIRROR_BALL.strike, -0.01), big = size * clamp(Math.max(to.height / 120, to.width / 100) / size, 0.8, 1.2);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const hang = to.y - to.height * 1.05 - 62 * big, reach = (to.y - hang) / 150; // the lights end on the floor under the foe

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('floor', 12, 4, to.x, to.y, {layer: 'under', alpha}); still('ball', 13, 0, to.x, hang, {layer: 'top', alpha});
    if (blown >= 0) still('boom', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.9, alpha});
    return true;
  }

  const beat = Math.floor(tick / BEAT);
  // 0-3 laid, 4-7 the beats, 8-11 goes out from the middle.
  if (tick >= 16 && blown < 44) still('floor', 12, tick < 28 ? Math.floor((tick - 16) / 3) : blown < 26 ? 4 + (blown < 0 ? beat : Math.floor(blown / 5)) % 4 : 8 + Math.floor((blown - 26) / 4.6), to.x, to.y, {layer: 'under'});
  // The lights lie over the floor and behind the foe; when they stand on it one shines before it, thinly.
  if (tick >= 40 && blown < 12) {
    const i = tick < 58 ? Math.floor((tick - 40) / BEAT) % 2 : tick < 73 ? 2 + Math.floor((tick - 58) / 5) : 5 + Math.floor(tick / 3) % 2, alpha = blown < 0 ? 0.62 : 0.62 * (1 - blown / 12);
    still('lights', 7, i, to.x, hang, {layer: 'under', scale: reach, alpha}); if (i > 4) still('lights', 7, i, to.x, hang, {layer: 'top', scale: reach, alpha: alpha * 0.35});
  }
  if (tick >= 26 && blown < 34) {
    const down = 1 - smooth((tick - 26) / 14), pop = tick % BEAT < 3 && tick >= 58 && blown < 0 || blown >= 0 && blown < 4;
    const i = pop ? 6 + tick % 2 : blown < 12 ? Math.floor(tick / 3) % 6 : 8 + Math.floor((blown - 12) / 4.6);
    still('ball', 13, i, to.x, hang - down * 190 * big + (blown >= 12 ? ((blown - 12) / 22) ** 2 * 50 * big : 0), {layer: 'top'});
  }
  if (blown >= 0 && blown < 26) still('boom', 7, blown < 2 ? 0 : 1 + Math.floor((blown - 2) / 4.1), to.x, heart, {layer: 'top', scale: big * 0.95});

  for (let i = 0; i < 24; i++) { // notes on the beats, then notes and mirrors
    const early = i < 6, age = early ? tick - 42 - i * BEAT * 0.8 : blown - (i % 2 ? 1 : 13) - some(i, 1) * 5, life = 30 + 16 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = !early && i % 2 === 0 ? 'tile' : i % 3 ? 'note-a' : 'note-b', from = clip === 'tile' ? hang : heart;
    const x = to.x + side * (30 + (early ? 34 : 100) * some(i, 3) + 34 * t) * big, y = from + (clip === 'tile' ? 150 * t * t - 40 * Math.sin(Math.PI * t) : -80 * t + (some(i, 4) - 0.5) * 60 + 6 * Math.sin(age / 4)) * big;
    still(clip, 4, Math.floor(age / 4 + i) % 4, x, y, {layer: i % 3 ? 'top' : 'under', alpha: t > 0.8 ? (1 - t) / 0.2 : 1});
  }
  return true;
}

/** His own drawings carry the song: nothing moves his body. */
export const show = Object.freeze({...MIRROR_BALL, draw: drawMirrorBall});
