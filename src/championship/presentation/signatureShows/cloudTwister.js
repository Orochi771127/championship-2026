// 雲耳旋風 of the cloud-ear beast (GR21). Two of its own ears, as tall as houses, grow out of clouds on both sides of the foe, lean
// back and clap together behind it; the cloud between them curls up into a whirlwind round the foe, turns, and springs apart
// into a ring of little clouds.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `cloud-twister`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const CLOUD_TWISTER = Object.freeze({pack: 'cloud-twister', strike: 86, lands: [89, 76, 0.4], latest: 112, ticks: 168, after: 64, leave: 132});

const CLAP = 50; // the ears meet

export function drawCloudTwister(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CLOUD_TWISTER;
  if (!parts.ready(pack) || tick < 0 || since >= CLOUD_TWISTER.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - CLOUD_TWISTER.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const wide = Math.max(92 * big, to.width * 0.5 + 50 * big);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) for (const side of [-1, 1]) still('ear', 11, 3, to.x + side * wide, to.y, {layer: 'under', flip: -side, alpha}); else still('twister-back', 11, 3, to.x, to.y + 6 * big, {layer: 'under', alpha});
    return true;
  }

  // The ears: 0-2 come up, 3-4 sway, 5 lean back, 6-7 clap over, 8-10 go to pieces.
  if (tick >= 14 && tick < 64 && blown < 0) {
    const i = tick < 26 ? Math.floor((tick - 14) / 4) : tick < 38 ? 3 + Math.floor((tick - 26) / 6) % 2 : tick < 46 ? 5 : tick < CLAP ? 6 : tick < 55 ? 7 : 8 + Math.floor((tick - 55) / 3), back = 16 * smooth((tick - 34) / 9), shut = clamp((tick - 44) / 6) ** 2;
    for (const side of [-1, 1]) still('ear', 11, i, to.x + side * ((wide + back * big) * (1 - shut) + 62 * big * shut), to.y - (6 + 8 * shut) * big, {layer: 'under', flip: -side});
  }
  if (tick >= CLAP && tick < CLAP + 14 && blown < 0) still('clap', 4, Math.floor((tick - CLAP) / 3.5), to.x, to.y - 118 * big, {layer: 'under', scale: big * 1.1});
  // The whirlwind: 0-2 curls up, 3-6 turns (the faster the nearer the blow), 7-10 springs apart.
  if (tick >= 53 && blown < 22) {
    const i = tick < 65 ? Math.floor((tick - 53) / 4) : blown < 0 ? 3 + Math.floor(tick / (tick < 76 ? 2.5 : 1.5)) % 4 : 7 + Math.floor(blown / 5.5), tight = blown < 0 ? 1.04 - 0.14 * smooth((tick - 74) / 11) : 1, x = to.x + (blown < 0 ? Math.sin(tick / 5) * 4 * big : 0);
    still('twister-back', 11, i, x, to.y + 6 * big, {layer: 'under', scale: big * tight * 1.22}); if (blown < 5) still('twister-front', 11, i, x, to.y + 10 * big, {layer: 'top', scale: big * tight * 1.22});
  }
  if (blown >= 0 && blown < 22) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.16});

  if (blown >= 2) for (let i = 0; i < 14; i++) { // the ring of little clouds
    const t = clamp((blown - 2) / (44 + 14 * some(i, 1))); if (t >= 1) continue;
    const a = i / 14 * Math.PI * 2 + 0.7 * t, r = (46 + 104 * (1 - (1 - t) ** 2.4)) * big;
    still('puff', 5, t < 0.72 ? i % 3 : t < 0.88 ? 3 : 4, to.x + Math.cos(a) * r, to.y - 26 * big + Math.sin(a) * r * 0.5 - (12 * Math.sin(Math.PI * Math.min(1, t * 2)) + 16 * t) * big, {layer: Math.sin(a) < 0 ? 'under' : 'top', flip: i % 2 ? 1 : -1, scale: big * (1.15 + 0.35 * some(i, 2))});
  }
  for (let i = 0; i < 44; i++) { // little clouds run in to the ears; curls of wind go round with the twister; then they fly off
    const kind = i < 12 ? 0 : i < 28 ? 1 : 2, age = kind === 0 ? tick - 8 - i * 1.6 : kind === 1 ? tick - 58 - (i - 12) * 1.7 : blown - some(i, 1) * 6, life = [20, 15, 24 + 20 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, count = kind ? 4 : 5, clip = kind ? 'wisp' : 'puff', i4 = Math.min(count - 1, Math.floor((kind ? t : 1 - t) * count));
    if (kind === 0) still(clip, count, i4, to.x + side * (wide + (1 - t) * (20 + 70 * some(i, 3)) * (i % 4 < 2 ? 1 : -1) * big), to.y + (some(i, 4) - 0.6) * 26 * (1 - t) * big, {layer: 'under', flip: side});
    else if (kind === 1) { const a = i * 2.4 + t * 5, high = 12 + 150 * some(i, 5), r = (48 + 0.5 * high) * 1.15; still(clip, count, i4, to.x + Math.cos(a) * r * big, to.y - (high + 20 * t - Math.sin(a) * r * 0.27) * big, {layer: Math.sin(a) < 0 ? 'under' : 'top', flip: Math.sin(a) < 0 ? 1 : -1}); }
    else still(clip, count, i4, to.x + side * (22 + 40 * some(i, 6) + 110 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big, to.y - (10 + 150 * some(i, 5) * (0.5 + 0.5 * t) - 40 * t * t) * big, {layer: i % 3 ? 'top' : 'under', flip: side});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CLOUD_TWISTER, draw: drawCloudTwister});
