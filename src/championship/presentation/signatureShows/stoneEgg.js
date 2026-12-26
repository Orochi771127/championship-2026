// 石化邪瞳 of the blazing-crest rooster (MA30, move 208). Slab by slab the floor under the foe turns to stone; two half shells
// of stone rise and close round it to an egg as big as a house, open in front. A giant rooster's head comes together above,
// its look wakes the eye that is carved in the shell; it draws back and pecks once, and the egg breaks from the top down.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `stone-egg`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const STONE_EGG = Object.freeze({pack: 'stone-egg', strike: 86, lands: [85, 85, 0.08], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawStoneEgg(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = STONE_EGG;
  if (!parts.ready(pack) || tick < 0 || since >= STONE_EGG.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - STONE_EGG.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 90 * big, crown = to.y - 206 * big; // the egg's pivot; where the beak goes in
  const beak = (i, x, y, look) => still('head', 12, i, x - flip * 80 * big, y - 60 * big, {flip, ...look}); // by the tip of the beak

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('tiles', 9, 5, to.x, to.y, {layer: 'under', alpha}); still('egg', 14, blown < 0 ? 5 : 8, to.x, mid, {layer: 'under', alpha});
    beak(blown < 0 ? 3 : 7, to.x - flip * (blown < 0 ? 40 : 14) * big, crown - (blown < 0 ? 30 : 0) * big, {layer: 'under', alpha});
    return true;
  }

  // The floor: 0-4 turns to stone from the middle outwards, 5 lies, 6-8 to pieces.
  const floor = tick < 40 ? Math.floor((tick - 10) / 6) : blown < 30 ? 5 : 6 + Math.floor((blown - 30) / 6);
  if (tick >= 10 && floor < 9) still('tiles', 9, floor, to.x, to.y, {layer: 'under', scale: big * 1.05});
  // The egg: 0-3 closes, 4 stands, 5-6 its eye is awake, 7-8 cracked, 9-13 to pieces.
  if (tick >= 28 && blown < 36) {
    const i = tick < 48 ? Math.floor((tick - 28) / 5) : tick < 62 ? 4 : blown < 0 ? 5 + Math.floor(tick / 5) % 2 : blown < 3 ? 7 : blown < 11 ? 8 : 9 + Math.floor((blown - 11) / 5);
    const shake = tick < 48 || blown >= 0 && blown < 11 ? (tick % 4 < 2 ? 2 : -2) * big : 0, dip = blown >= 0 && blown < 3 ? 5 * big : 0;
    still('egg', 14, i, to.x + shake, mid + dip, {layer: 'under'});
    if (i < 9) still('cup', 8, Math.min(i, 4), to.x + shake, mid + dip, {layer: 'top'}); else if (blown < 26) still('cup', 8, 5 + Math.floor((blown - 11) / 5), to.x, mid, {layer: 'top'});
  }
  // The head: 0-2 comes together, 3-4 looks, 5 draws back, 6 on its way, 7 in the shell, 8-11 to feathers.
  if (tick >= 48 && blown < 36) {
    const i = tick < 57 ? Math.floor((tick - 48) / 3) : blown < -12 ? 3 + (tick > 61 && tick < 70 ? 1 : 0) : blown < -4 ? 5 : blown < 0 ? 6 : blown < 14 ? 7 : 8 + Math.floor((blown - 14) / 5.5);
    const back = smooth((blown + 13) / 6), down = clamp((blown + 4) / 4) ** 2, sway = Math.sin(tick / 7) * 3 * (1 - back);
    const away = mix(mix(34, 66, back), 12, down), high = mix(mix(34 + sway, 62, back), -10, down) + (blown > 1 ? 9 * smooth((blown - 1) / 8) : 0);
    beak(i, to.x - flip * away * big, crown - high * big, {layer: 'under'});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, blown < 4 ? crown : heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 0.8 : 1)});

  for (let i = 0; i < 48; i++) { // dust where stone moves; then shell, feathers and dust
    const early = i < 14, kind = early || i % 4 === 0 ? 'dust' : i % 4 === 1 ? 'plume' : 'shard', count = kind === 'dust' ? 5 : 4;
    const age = early ? tick - 12 - i * 2.8 : blown - (kind === 'plume' ? 12 : 0) - some(i, 1) * 8, life = early ? 18 : 26 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.7, high = kind === 'plume' ? crown - 40 * big : to.y - (kind === 'shard' ? 60 + 90 * some(i, 5) : 6) * big;
    const x = to.x + side * (early ? 84 + 40 * some(i, 3) + 14 * t : 34 + 136 * some(i, 3) * out) * big + (kind === 'plume' ? 12 * Math.sin(age / 5 + i) - flip * 60 : 0) * big;
    const y = high + (kind === 'dust' ? (some(i, 4) - 0.5) * 40 - 16 * t : kind === 'plume' ? -30 * Math.sin(Math.PI * t) + 96 * t : -52 * Math.sin(Math.PI * t) + 110 * t * t) * big;
    still(kind, count, kind === 'dust' ? Math.floor(t * 5) : Math.floor(age / 4 + i) % 4, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (kind === 'dust' ? 1.1 : 0.8 + 0.5 * some(i, 6)), alpha: t > 0.86 && kind !== 'dust' ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the look: nothing moves its body. */
export const show = Object.freeze({...STONE_EGG, draw: drawStoneEgg});
