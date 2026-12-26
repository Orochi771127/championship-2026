// 聖鈴清音 of the holy-bell dog (GR33, move 122). A halo with a star is drawn on the floor; a golden bell with navy bands, as big
// as a house, comes down over the foe, which is seen through the window in its front. It swings higher and higher, the clapper
// strikes: the bell turns white, rings of sound shaped like the dog's own halo roll outwards, and it goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `holy-bell`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const HOLY_BELL = Object.freeze({pack: 'holy-bell', strike: 86, lands: [96, 75, 0.4], latest: 112, ticks: 166, after: 66, leave: 132});

export function drawHolyBell(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack, strike} = HOLY_BELL;
  if (!parts.ready(pack) || tick < 0 || since >= HOLY_BELL.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 98 * big; // the bell's pivot is 90 above its lip, which hangs just off the floor
  const halo = (i, y, look) => { still('halo-b', 7, i, to.x, y, {layer: 'under', ...look}); still('halo-f', 7, i, to.x, y, {layer: 'top', ...look}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('seal', 7, 3, to.x, to.y, {layer: 'under', alpha}); still('bell', 15, blown < 0 ? 2 : 6, to.x, mid, {layer: 'under', flip, alpha}); if (blown >= 0) halo(3, heart, {alpha});
    return true;
  }

  // 0-2 is drawn, 3-4 shines, 5-6 goes.
  if (tick >= 12 && blown < 22) still('seal', 7, tick < 27 ? Math.floor((tick - 12) / 5) : blown < 12 ? 3 + (Math.floor(tick / 7) % 2) : 5 + Math.floor((blown - 12) / 5), to.x, to.y + 2 * big, {layer: 'under'});
  // 0-4 swings, 5-6 struck, 7-8 rings on, 9-14 to pieces.
  const phase = Math.cos((strike - tick) * Math.PI / 13), sway = phase * clamp((tick - 40) / 30);
  if (tick >= 26 && blown < 40) {
    const i = tick < 40 ? 2 : blown < 0 ? 2 + Math.round(2 * sway) : blown < 3 ? 5 : blown < 6 ? 6 : blown < 14 ? 7 + Math.floor((blown - 6) / 4) : 9 + Math.floor((blown - 14) / 4.4);
    const drop = clamp((tick - 26) / 11), fall = tick < 37 ? 290 * (1 - drop * drop) : 0, land = tick >= 37 && tick < 44 ? 9 * Math.sin((tick - 37) / 7 * Math.PI) : 0, shake = blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 2.4 : -2.4) : 0;
    still('bell', 15, i, to.x + shake * big, mid - (fall + land) * big, {layer: 'under', flip, alpha: clamp((tick - 25) / 4)});
  }
  if (tick >= 37 && tick < 49) halo(1 + Math.floor((tick - 37) / 3), to.y - 4 * big, {scale: big * 0.95}); // it has come down
  for (const at of [60, 73]) if (tick >= at && tick < at + 12 && blown < 0) halo(1 + Math.floor((tick - at) / 2.4), heart - 24 * big, {scale: big * (at > 60 ? 0.86 : 0.7)});
  if (struck == null && tick >= strike) { const t = (tick - strike) % 13; halo(1 + Math.floor(t / 2.7), heart - 24 * big, {scale: big * 0.86}); }

  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.12)});
  for (const [at, up, scale] of [[0, 0, 1.12], [8, 30, 1], [16, -26, 1.06]]) if (blown >= at && blown < at + 24) halo(Math.floor((blown - at) / 3.45), heart - up * big, {scale: big * scale});

  for (let i = 0; i < 36; i++) { // lights that rise round it; then small bells, lights and feathers
    const early = i < 12, age = early ? tick - 20 - i * 5 : blown - 1 - some(i, 1) * 8, life = early ? 28 : 28 + 24 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early ? 'star' : ['chime', 'star', 'plume'][i % 3], soft = clip === 'plume';
    const x = to.x + side * (early ? 78 + 50 * some(i, 3) : 24 + 128 * some(i, 3) * (1 - (1 - t) ** 1.8) + (soft ? 9 * Math.sin(age / 6 + i) : 0)) * big;
    const y = early ? to.y - (6 + 130 * t) * big : soft ? heart - (70 * some(i, 5) + 34 - 92 * t) * big : to.y + ((some(i, 4) - 0.5) * 40 - (56 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t))) * big;
    still(clip, 4, clip === 'star' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...HOLY_BELL, draw: drawHolyBell});
