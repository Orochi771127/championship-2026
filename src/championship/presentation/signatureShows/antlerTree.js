// 曠原日矛 of the plain horned rider (MA27, move 206). A wreath of golden leaves winds round the foe on the floor; behind it two
// golden antlers grow up from one root, as high as a house; on their eight points suns ripen like fruit. A gleam runs up the
// horn, the suns turn white, fall one after the other and come down round the foe as spears of sunlight that stand in the floor.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `antler-tree`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const ANTLER_TREE = Object.freeze({pack: 'antler-tree', strike: 86, lands: [85, 83, 0.11], latest: 112, ticks: 166, after: 64, leave: 132});

// The points of the right antler (from the root), where the spear that falls from each stands (from the foe), and how late.
const FRUIT = [[30, -126, 40, -16, 0], [120, -173, 74, 14, 1], [132, -112, 104, -10, 3], [88, -58, 58, 30, 5]];
const DROP = 7; // ticks from the point to the floor

export function drawAntlerTree(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ANTLER_TREE;
  if (!parts.ready(pack) || tick < 0 || since >= ANTLER_TREE.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - ANTLER_TREE.strike, -0.01), waits = since == null && tick >= ANTLER_TREE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const root = to.y - 20 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('wreath', 7, 2, to.x, to.y, {layer: 'under', alpha}); still('tree', 13, 4, to.x, root, {layer: 'under', alpha});
    for (const side of [-1, 1]) for (const [x, y, sx, sy] of FRUIT) if (blown < 0) still('sun', 7, 4, to.x + side * x * big, root + y * big, {layer: 'under', alpha}); else if (sy !== 14) still('spear-15', 3, 1, to.x + side * sx * big, to.y + sy * big, {layer: sy > 0 ? 'top' : 'under', flip: -side, alpha});
    return true;
  }

  // The wreath: 0-2 winds round, 3-4 glows, 5-6 withers.
  const ring = tick < 28 ? Math.floor((tick - 10) / 6) : blown < 34 ? 2 + (tick > 58 || blown >= 0 ? 1 + Math.floor(tick / 6) % 2 : 0) : 5 + Math.floor((blown - 34) / 6);
  if (tick >= 10 && ring < 7) still('wreath', 7, ring, to.x, to.y + 2 * big, {layer: 'under', scale: big * (blown >= 0 && blown < 5 ? 1.16 : 1.04)});

  // The antlers: 0-4 grow, 4-7 a gleam runs up them, 8 shine, 9-12 go to pieces.
  if (tick >= 24 && blown < 38) {
    const i = tick < 49 ? Math.floor((tick - 24) / 5) : blown < -10 && !waits ? [4, 4, 5, 6, 7, 4][Math.floor((tick - 49) / 3) % 6] : waits ? 5 + Math.floor(tick / 3) % 3 : blown < 6 ? 8 : blown < 18 ? 4 : 9 + Math.floor((blown - 18) / 5);
    const shake = tick < 49 || waits || blown >= -8 && blown < 8 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0;
    still('tree', 13, i, to.x + shake, root, {layer: 'under', scale: big * (i === 8 ? 1.03 : 1)});
  }

  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.02)});

  // The suns, and the spears they turn into. The first two land with the blow.
  for (const [n, [x, y, sx, sy, late]] of FRUIT.entries()) for (const side of [-1, 1]) {
    const born = tick - 47 - n * 4 - (side > 0 ? 2 : 0), own = late + (side > 0 && n ? 1 : 0), fall = blown - own + DROP; if (born < 0 || blown - own >= 24) continue;
    const px = to.x + side * x * big, py = root + y * big, tx = to.x + side * Math.max(sx * big, to.width * 0.5 * sx / 46), ty = to.y + sy * big, turn = clamp(Math.round(Math.atan2(Math.abs(tx - px), ty - py) * 12 / Math.PI), 0, 3) * 15;
    if (fall < 0 || waits) still('sun', 7, waits || fall > -7 ? (waits && Math.floor(tick / 4 + n) % 2 ? 5 : 6) : born < 16 ? Math.floor(born / 4) : 4 + Math.floor(tick / 5 + n) % 2, px, py + (waits ? 1.5 * Math.sin(tick / 2 + n) : 0) * big, {layer: 'under', flip: side, scale: big * (1.26 + 0.09 * Math.sin(tick / 4 + n))});
    else if (fall < DROP) { const t = (fall / DROP) ** 1.6; still(`spear-${turn}`, 3, 0, mix(px, tx, t), mix(py + 24 * big, ty, t), {layer: sy > 0 ? 'top' : 'under', flip: tx >= px ? 1 : -1}); }
    else { const age = blown - own, stuck = age < 17; still(`spear-${turn}`, 3, stuck ? 1 : 2, tx + (age < 5 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0), ty, {layer: sy > 0 ? 'top' : 'under', flip: tx >= px ? 1 : -1}); }
  }

  for (let i = 0; i < 40; i++) { // leaves and light that rise round it as it grows; then all of it is thrown out
    const early = i < 14, age = early ? tick - 22 - i * 3.6 : blown - some(i, 1) * 9, life = early ? 28 : 28 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = i % 3 ? 'mote' : 'leaf', spread = i * 0.382 % 1;
    const x = to.x + side * (early ? 34 + 96 * spread + 8 * Math.sin(age / 5 + i) : 26 + 46 * some(i, 7) + 96 * spread * (1 - (1 - t) ** 1.7)) * big;
    const y = to.y + ((some(i, 4) - 0.5) * 48 - (early ? 120 * t : (70 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t)))) * big;
    still(clip, 4, clip === 'leaf' ? Math.floor(age / 4 + i) % 4 : early ? (t < 0.2 ? 2 : t > 0.75 ? 3 : 1) : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 === 1 ? 'top' : 'under', flip: side, scale: big * (early ? 1 : 1.2)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...ANTLER_TREE, draw: drawAntlerTree});
