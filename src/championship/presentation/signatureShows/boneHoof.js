// 冥骨霜踏 (the bone mammoth's special). A round shadow closes in on the foe; a foreleg as high as a tower comes down out of
// the frost and treads. Ice breaks out of the split floor and climbs up the leg until it is frozen, and it goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `bone-hoof`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const BONE_HOOF = Object.freeze({pack: 'bone-hoof', strike: 86, latest: 112, ticks: 180, after: 78, leave: 132});

const FALL = 8;

export function drawBoneHoof(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BONE_HOOF;
  if (!parts.ready(pack) || tick < 0 || since >= BONE_HOOF.after) return false;
  const {size} = layout(show), blown = since ?? Math.min(tick - BONE_HOOF.strike, -0.01), big = size * clamp(Math.max(to.height / 120, to.width / 100) / size, 0.85, 1.35);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The sole comes down on the head of the foe, stays a moment, and is then behind it: the foe is hidden for six ticks only.
  const sole = {x: to.x, y: to.y - to.height * 0.62};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 20) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('shadow', 6, 3, to.x, to.y, {layer: 'under', alpha});
    else { still('crack', 6, 2, to.x, to.y, {layer: 'under', alpha}); still('leg', 10, 3, to.x, to.y - 10 * big, {layer: 'under', alpha}); }
    return true;
  }

  if (tick >= 20 && blown < 0) still('shadow', 6, Math.min(5, Math.floor((tick - 20) / 58 * 6)), to.x, to.y, {layer: 'under'});
  if (blown >= 0 && blown < 60) still('crack', 6, blown < 3 ? 0 : blown < 30 ? 1 : 2 + Math.floor((blown - 30) / 7.5), to.x, to.y, {layer: 'under', scale: big * 1.05});

  // Teeth of ice out of the splits, one after the other, all round the foe.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9 + 0.03) * Math.PI * 2, age = blown - 4 - i % 3 * 3 - some(i, 1) * 3, melt = blown - 34 - some(i, 2) * 8; if (age < 0 || melt >= 12) continue;
    const back = Math.sin(a) < 0.1; still('spike', 7, melt >= 0 ? 4 + Math.floor(melt / 4) : Math.min(3, Math.floor(age / 2)), to.x + Math.cos(a) * 82 * big, to.y + Math.sin(a) * 34 * big, {layer: back ? 'under' : 'top', flip: i % 2 ? 1 : -1, scale: big * (0.7 + 0.45 * some(i, 3))});
  }

  if (blown >= -FALL && blown < 50) {
    const drop = blown < 0 ? (1 - ((blown + FALL) / FALL) ** 1.4) * 400 * big : 0, bounce = blown >= 3 && blown < 9 ? 5 * big * Math.sin((blown - 3) / 6 * Math.PI) : 0;
    const i = blown < 0 ? 0 : blown < 3 ? 2 : blown < 12 ? 1 : blown < 18 ? 3 : blown < 27 ? 4 : 5 + Math.floor((blown - 27) / 4.6);
    const front = blown < 5; still('leg', 10, i, sole.x, (front ? sole.y : to.y - 14 * big) - drop - bounce, {layer: front ? 'top' : 'under', scale: big * 1.1});
  }

  for (let i = 0; i < 12; i++) { // frost rolls out over the floor
    const a = (i + some(i, 4)) / 12 * Math.PI * 2, age = blown - some(i, 5) * 4, life = 30 + 14 * some(i, 6); if (age < 0 || age >= life) continue;
    const t = age / life, r = (44 + 96 * (1 - (1 - t) ** 2.4)) * big; draw('frost', t, to.x + Math.cos(a) * r, to.y + Math.sin(a) * r * 0.42 - 12 * t * big, {layer: Math.sin(a) > 0.2 ? 'top' : 'under'});
  }
  for (let i = 0; i < 18; i++) { // splinters when the leg breaks
    const age = blown - 27 - some(i, 7) * 8, life = 26 + 16 * some(i, 8); if (age < 0 || age >= life) continue;
    const t = age / life, x = (some(i, 9) * 2 - 1) * (30 + 80 * t) * big, high = (30 + 150 * some(i, 10)) * big;
    still(i % 2 ? 'ice' : 'bone', 4, Math.floor(age / 4 + i) % 4, to.x + x, to.y - high * (1 - t * t), {layer: i % 3 ? 'under' : 'top', alpha: t > 0.85 ? (1 - t) / 0.15 : 1});
  }
  return true;
}

/** Its own drawings carry the stamp: nothing moves its body. */
export const show = Object.freeze({...BONE_HOOF, draw: drawBoneHoof});
