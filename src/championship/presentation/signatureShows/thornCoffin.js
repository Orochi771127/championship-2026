// 血棘瘴霧 of the blood-thorn flower guard (MA64). Red brambles rise from the floor on both sides and wind themselves to a coffin
// that stands behind the foe, twice as high; its doors turn half shut. All over it poison flowers open one after the other and
// drip. Then it glows red from inside and falls apart in petals, thorns and red mist.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `thorn-coffin`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const THORN_COFFIN = Object.freeze({pack: 'thorn-coffin', strike: 86, lands: [85, 79, 0.31], latest: 112, ticks: 170, after: 66, leave: 132});

const FLOWERS = [[-62, 88, 1.2], [80, 132, 1.3], [-84, 168, 1.1], [52, 50, 1.05], [-46, 28, 1.25], [58, 194, 1.05], [-52, 212, 0.95], [76, 88, 0.85], [-80, 126, 0.85], [78, 14, 1.1], [-84, 8, 1]]; // side, height, size

export function drawThornCoffin(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = THORN_COFFIN;
  if (!parts.ready(pack) || tick < 0 || since >= THORN_COFFIN.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - THORN_COFFIN.strike, -0.01), waits = since == null && tick >= THORN_COFFIN.strike, big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const back = to.y - 12 * big, mid = back - 118 * big; // its foot; its picture's middle

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('coffin', 16, blown < 0 ? 7 : 9, to.x, mid, {layer: 'under', flip, alpha}); for (const [dx, dy, s] of FLOWERS.slice(0, 6)) still('bloom', 7, 3, to.x + flip * dx * big, back - dy * big, {layer: 'under', flip, scale: big * s, alpha});
    still('briar', 5, 2, to.x, to.y, {layer: 'top', flip, alpha}); if (blown >= 0) still('mist', 8, 3, to.x, heart, {layer: 'top', flip, alpha});
    return true;
  }

  // 0-3 the brambles rise, 4 open, 5-7 its doors turn, 8-9 glows, 10-15 to pieces.
  if (tick >= 13 && blown < 32) {
    const i = tick < 41 ? Math.floor((tick - 13) / 7) : tick < 46 ? 4 : tick < 55 ? 5 + Math.floor((tick - 46) / 4.5) : blown < -12 ? 7 : blown < 2 ? 8 + Math.floor(tick / 3) % 2 : 10 + Math.floor((blown - 2) / 5);
    const shake = tick < 41 ? 1.2 : blown > -12 && blown < 2 ? 1.8 : 0;
    still('coffin', 16, i, to.x + (tick % 4 < 2 ? shake : -shake) * big, mid, {layer: 'under', flip, scale: big * (blown > -6 && blown < 2 ? 1.04 : 1)});
  }
  // The flowers: a bud, open, dripping; at the blow their petals fall.
  FLOWERS.forEach(([dx, dy, s], n) => {
    const age = tick - 50 - n * 2.6; if (age < 0 || blown >= 9) return;
    const beat = 1 + 0.07 * Math.sin(tick / 3 + n * 1.7);
    still('bloom', 7, blown >= 2 ? 6 : age < 9 ? Math.floor(age / 3) : 3 + Math.floor(tick / 5 + n) % 3, to.x + flip * dx * big, back - dy * big + (blown >= 2 ? (blown - 2) * 1.6 : 0) * big, {layer: 'under', flip: n % 2 ? 1 : -1, scale: big * s * (age < 9 ? 1 : beat)});
  });
  if (tick >= 24 && blown < 14) still('briar', 5, tick < 38 ? Math.floor((tick - 24) / 7) : blown < 4 ? 2 : 3 + Math.floor((blown - 4) / 5), to.x, to.y + (waits && tick % 4 < 2 ? 1 : 0) * big, {layer: 'top', flip});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.6 : 1.1)});
  if (blown >= 4 && blown < 50) still('mist', 8, blown < 13 ? Math.floor((blown - 4) / 4.5) : 2 + Math.floor((blown - 13) / 6.2), to.x, heart - (6 + Math.max(0, blown - 13) * 0.45) * big, {layer: blown < 13 ? 'under' : 'top', flip, scale: big * 1.12});

  for (let i = 0; i < 52; i++) { // leaves where the brambles break out; poison that drifts from the flowers; then petals and thorns, and petals that sink
    const kind = i < 8 ? 0 : i < 20 ? 1 : i < 38 ? 2 : 3, age = [tick - 14 - i * 2.4, waits ? (tick + i * 2.3) % 24 : tick - 60 - (i - 8) * 1.8, blown - some(i, 1) * 5, blown - 8 - some(i, 1) * 10][kind], life = [22, 24, 26 + 22 * some(i, 2), 44][kind]; if (age < 0 || age >= life || kind === 1 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, hop = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t)), out = 1 - (1 - t) ** 1.8, clip = kind === 1 ? 'spore' : kind === 2 && i % 2 ? 'thorn' : 'petal';
    const x = to.x + side * [82 + 30 * t, 40 + 50 * some(i, 3) - 26 * t + 5 * Math.sin(age / 4 + i), 26 + 136 * some(i, 3) * out, 20 + 100 * some(i, 3) + 10 * Math.sin(age / 6 + i)][kind] * big;
    const y = kind === 0 ? back - (50 + 40 * some(i, 5)) * hop * big : kind === 1 ? back - (40 + 170 * some(i, 5) - 44 * t) * big : kind === 2 ? to.y + ((some(i, 4) - 0.6) * 46 - (56 + 110 * some(i, 5)) * hop) * big : back - 210 * some(i, 5) * (1 - t) * big + 10 * t * big;
    still(clip, 4, clip === 'spore' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 5 + i) % 4, x, y, {layer: kind === 1 || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (clip === 'thorn' ? 1.2 : 1.1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...THORN_COFFIN, draw: drawThornCoffin});
