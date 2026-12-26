// 羽皇天喙 of the peacock (AW19, move 362). The long feathers of a train come down and stick in the floor in a ring round the foe,
// and their eyes look at it. Over it feathers gather to a cloud; out of it comes the head of the king of birds with his crest and
// his golden beak. He cries, draws back, and pecks once, right beside the foe; then he is feathers again.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `heaven-beak`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const HEAVEN_BEAK = Object.freeze({pack: 'heaven-beak', strike: 86, lands: [85, 67, 0.59], latest: 112, ticks: 166, after: 64, leave: 132});

const TIP = [39, 174]; // the tip of the beak at the blow, from the picture's pivot
// The train: which feather, where in the ring (degrees, 90 is towards the viewer), how large. They fall in this order.
const TRAIN = [['b', 205, 1, -1], ['b', -25, 1, 1], ['a', 236, 0.95, -1], ['a', -56, 0.95, 1], ['b', 158, 0.86, -1], ['b', 22, 0.86, 1], ['a', 122, 0.56, -1], ['a', 58, 0.56, 1]];

export function drawHeavenBeak(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = HEAVEN_BEAK;
  if (!parts.ready(pack) || tick < 0 || since >= HEAVEN_BEAK.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - HEAVEN_BEAK.strike, -0.01), waits = since == null && tick >= HEAVEN_BEAK.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // He strikes the floor between the caster and the foe, a little behind it.
  const spot = {x: to.x - flip * Math.max(66 * big, to.width * 0.66), y: to.y - 8 * big}, king = {x: spot.x - flip * TIP[0] * big, y: spot.y - TIP[1] * big};
  const root = ([, turn]) => ({x: to.x + Math.cos(turn * Math.PI / 180) * 142 * flip * big, y: to.y + Math.sin(turn * Math.PI / 180) * 66 * big});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const feather of TRAIN) { const p = root(feather); still(`plume-${feather[0]}`, 8, 4, p.x, p.y, {layer: p.y > to.y ? 'top' : 'under', flip: feather[3] * flip, scale: big * feather[2], alpha}); }
    still('head', 11, blown < 0 ? 2 : 6, king.x, king.y, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  if (blown >= 0 && blown < 46) still('crack', 5, blown < 3 ? 0 : blown < 12 ? 1 : blown < 24 ? 2 : blown < 36 ? 3 : 4, spot.x, spot.y + 2 * big, {layer: 'under', scale: big * 1.1});
  // The feathers: 0 falls, 1-2 sticks and shivers, 3-4 sways, 5 its eye shines, 6-7 falls to down.
  const train = front => {
    for (const [n, feather] of TRAIN.entries()) {
      const p = root(feather), age = tick - 10 - n * 4, out = blown - 26 - n * 1.6; if (p.y > to.y !== front || age < 0 || out >= 12) continue;
      const fall = clamp(age / 8), i = age < 8 ? 0 : age < 11 ? 1 : age < 14 ? 2 : out >= 0 ? 6 + Math.floor(out / 6) : blown > -34 && blown < -24 || blown >= 0 && blown < 9 ? 5 : 3 + Math.floor((tick + n * 5) / 11) % 2;
      still(`plume-${feather[0]}`, 8, i, p.x, p.y - 210 * (1 - fall) * big, {layer: front ? 'top' : 'under', flip: feather[3] * flip, scale: big * feather[2]});
    }
  };
  train(false);

  const light = layer => { if (blown >= 0 && blown < 30 && (blown < 4 ? 'under' : 'top') === layer) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x + flip * 8 * big, heart, {layer, scale: big}); };
  light('under'); // behind him, so that one sees the beak strike

  // The king: 0-1 the cloud gathers, 2 looks out, 3 cries, 4 draws back, 5 comes down, 6 pecks, 7 stays, 8-10 is feathers again.
  if (tick >= 36 && blown < 38) {
    const i = tick < 41 ? 0 : tick < 47 ? 1 : tick < 55 ? 2 : waits ? 3 + Math.floor(tick / 8) % 2 : tick < 69 ? 3 : blown < -5 ? 4 : blown < -1.5 ? 5 : blown < 9 ? 6 : blown < 20 ? 7 : 8 + Math.floor((blown - 20) / 6);
    const come = smooth((tick - 36) / 9), shake = i === 3 && tick % 4 < 2 || blown >= 0 && blown < 7 && tick % 4 < 2 ? 2.2 * big : 0, bob = blown < -5 ? 3 * Math.sin(tick / 7) * big : 0;
    still('head', 11, i, king.x + shake, king.y + bob - 16 * (1 - come) * big, {layer: 'under', flip, scale: big * mix(0.6, 1, come)});
  }
  train(true);
  light('top');

  for (let i = 0; i < 46; i++) { // feathers that fly up to the cloud; light round his cry; then feathers that rain down
    const kind = i < 14 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 26 - i * 1.7 : kind === 1 ? tick - 56 - (i - 14) * 1.6 : blown - some(i, 1) * 9, life = [18, 14, 34 + 20 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = i * 2.4, out = 1 - (1 - t) ** 2, top = {x: king.x - flip * 52 * big, y: king.y - 142 * big}, clip = i % 4 === 3 || kind === 1 ? 'gleam' : 'feather', i4 = clip === 'gleam' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 6 + i) % 4;
    if (kind === 0) still(clip, 4, i4, top.x + Math.cos(a + t * 2) * 150 * (1 - t) * big, top.y + (Math.sin(a + t * 2) * 80 * (1 - t) + 50 * (1 - t)) * big, {layer: 'under', flip: side});
    else if (kind === 1) still(clip, 4, i4, top.x + flip * (150 + 60 * some(i, 3) * t) * big, top.y + (120 + (some(i, 4) - 0.3) * 110) * big, {layer: 'under', scale: big * 1.3});
    else still(clip, 4, i4, to.x + (Math.cos(a) * (40 + (54 + 84 * some(i, 4)) * out) + 7 * Math.sin(age / 5 + i)) * big, heart + (Math.sin(a) * (34 + 74 * out) - 22 * Math.sin(Math.PI * t) + 46 * t * t) * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (clip === 'gleam' ? 1.3 : 1.1), alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...HEAVEN_BEAK, draw: drawHeavenBeak});
