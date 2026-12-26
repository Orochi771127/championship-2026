// 玩具爆彈 of the iron toy tyrannosaur (GR23, move 99). A golden key as big as its master stands in the floor beside it and
// winds itself up, click by click. Three tin tyrannosaurs, each with a key of its own, march off in a row to the foe, stop at
// its feet, glow and blow up one after the other, the third at the blow; springs, cogs and stars are all that is left.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The toys are seen from the side, from the
// front or from behind, as they go (pack `toy-parade`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const TOY_PARADE = Object.freeze({pack: 'toy-parade', strike: 86, lands: [89, 72, 0.4], latest: 112, ticks: 168, after: 66, leave: 132});

const SETS_OFF = [20, 34, 48], BLOWS = [-30, -15, 0], HOT = 8; // when each starts; when it bursts, seen from the blow; how long it glows
const BITS = [['spring', 4], ['gear', 4], ['star', 4], ['tin', 4], ['gear', 4]];

export function drawToyParade(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = TOY_PARADE;
  if (!parts.ready(pack) || tick < 0 || since >= TOY_PARADE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - TOY_PARADE.strike, -0.01), blow = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  // The way over the floor, and across it. The key stands behind the master; on a way straight up or down, beside it.
  const dx = to.x - from.x, dy = (to.y - from.y) / 0.6, floor = Math.hypot(dx, dy) || 1, fx = dx / floor, fy = dy / floor, steep = Math.abs(fy) > 0.8;
  const way = !steep ? 'side' : fy > 0 ? 'front' : 'back', small = size * 0.72;
  const stand = {x: from.x - flip * (steep ? 96 : 74) * size, y: from.y - (steep ? 6 : 16) * size};
  // Where each ends: at the near side of the foe, not on top of it, and not in one heap.
  const reach = to.width * 0.5 + 26 * small, across = [-34, 34, 0];
  const goal = n => steep ? {x: to.x + (n === 2 ? flip * -8 : n ? 1 : -1) * (n === 2 ? 1 : reach * 0.94), y: to.y - Math.sign(fy) * (n === 2 ? fy < 0 ? 62 : 40 : 16) * size}
    : {x: to.x - fx * (reach + (n === 2 ? 8 : 0) * small), y: to.y - fy * reach * 0.6 + (across[n] * 0.5 + 6) * small};
  const start = {x: mix(stand.x, from.x, 0.3) - flip * (steep ? 0 : 10) * size, y: from.y + (steep ? 0 : 16) * size};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('key', 13, 2, stand.x, stand.y - 90 * size, {layer: 'under', alpha});
    for (let n = 0; n < 3; n++) if (blown < 0) still(`toy-${way}`, 6, n === 2 ? 4 : 1, goal(n).x, goal(n).y, {layer: goal(n).y < to.y - 1 ? 'under' : 'top', flip, scale: small, alpha});
    if (blown >= 0) still('blast', 8, 3, to.x, heart, {layer: 'top', scale: blow, alpha});
    return true;
  }

  // The key: 0-1 comes up, 2-9 turns with a click, 10-12 to pieces.
  if (tick >= 11 && tick < 82) {
    const click = Math.floor((tick - 19) / 5), part = clamp(((tick - 19) % 5) / 3), i = tick < 19 ? Math.floor((tick - 11) / 4) : tick < 68 ? 2 + Math.floor((click + part) * 2) % 8 : 10 + Math.floor((tick - 68) / 4.7);
    still('key', 13, i, stand.x, stand.y - (90 + (tick >= 19 && tick < 68 && (tick - 19) % 5 < 2 ? 2 : 0)) * size, {layer: 'under', flip});
  }

  const burst = (n, age) => { // the first two are smaller and stay low at the foe's feet
    if (age < 0 || age >= 34) return;
    const last = n === 2, spot = goal(n), i = age < 4 ? Math.floor(age / 2) : 2 + Math.floor((age - 4) / 5), x = last ? to.x : spot.x, y = last ? heart : spot.y - 30 * small;
    if (age < 4 || last || i > 1) still('blast', 8, i, x, y, {layer: age < 4 && last ? 'under' : !last && spot.y < to.y - 1 ? 'under' : 'top', flip: n % 2 ? -1 : 1, scale: last ? blow * (age < 4 ? 1.6 : 1.12) : blow * 0.56});
  };
  // From far to near, so that the nearer toy covers the farther one.
  for (const n of [0, 1, 2].sort((a, b) => goal(a).y - goal(b).y)) {
    const at = TOY_PARADE.strike + BLOWS[n], age = n === 2 ? blown : tick - at, there = at - HOT, k = clamp((tick - SETS_OFF[n]) / (there - SETS_OFF[n]));
    if (tick < SETS_OFF[n]) continue;
    if (age >= 0) { burst(n, age); continue; }
    const end = goal(n), side = steep ? -flip * 46 * size * Math.sin(Math.PI * Math.min(1, k * 1.15)) : 0, x = mix(start.x, end.x, k) + side, y = mix(start.y, end.y, k);
    const beat = Math.floor((tick - SETS_OFF[n]) / 3), hot = k >= 1, up = clamp((tick - SETS_OFF[n]) / 5), hop = k < 1 && beat % 2 ? 3 : 0;
    const i = hot ? 4 + Math.floor(tick / (age > -4 ? 1 : 2)) % 2 : beat % 4, shake = hot ? (tick % 2 ? 1.6 : -1.6) * small : 0, swell = hot ? 1 + 0.12 * smooth((tick - there) / HOT) + 0.02 * (tick % 3) : 0.4 + 0.6 * up;
    const layer = k < 0.5 ? (y < from.y - 1 ? 'under' : 'top') : y < to.y - 1 ? 'under' : 'top';
    still(`toy-${way}`, 6, i, x + shake, y - hop * small, {layer, flip, scale: small * swell});
    const trod = (tick - SETS_OFF[n]) % 6; if (k < 1 && trod < 5) still('puff', 5, trod, x - fx * 20 * small, y + 2 * small, {layer, flip: beat % 4 ? 1 : -1, scale: small * 0.8});
  }

  for (let i = 0; i < 12; i++) { // steam and sparks round the plate while the key turns
    const age = tick - 20 - i * 4, life = 16; if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1; still(i % 3 ? 'puff' : 'star', i % 3 ? 5 : 4, Math.min(i % 3 ? 4 : 3, Math.floor(t * (i % 3 ? 5 : 4))), stand.x + side * (44 + 30 * t) * size, stand.y - (4 + (i % 3 ? 14 : 60) * t) * size, {layer: 'under', flip: side, scale: size * 0.8});
  }
  for (let i = 0; i < 48; i++) { // what was inside: a few of the first two, most of the last
    const n = i < 9 ? 0 : i < 18 ? 1 : 2, age = (n === 2 ? blown : tick - TOY_PARADE.strike - BLOWS[n]) - 1 - some(i, 1) * 4, life = (n === 2 ? 34 : 22) + 20 * some(i, 2); if (age < 0 || age >= life || n < 2 && blown >= 22) continue;
    const t = age / life, u = (i * 0.618034 % 1) * 2 - 1, side = u < 0 ? -1 : 1, last = n === 2, [clip, count] = BITS[i % 5], x0 = last ? to.x : goal(n).x, y0 = last ? to.y : goal(n).y, wide = last ? 26 + 136 * Math.abs(u) : 12 + 64 * Math.abs(u), high = last ? 40 + 150 * some(i, 5) : 44 + 44 * some(i, 5);
    const x = x0 + side * (last ? 26 * blow : 0) + side * wide * (1 - (1 - t) ** 1.9) * blow, y = y0 + ((some(i, 4) - 0.45) * 40 - high * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t))) * blow;
    still(clip, count, clip === 'star' ? Math.min(3, Math.floor(t * 4)) : clip === 'tin' ? i % 4 : Math.floor(age / 4 + i) % 4, x, y, {layer: i % 4 && Math.abs(u) > 0.3 && (!last || Math.abs(x - to.x) > 40 * blow) ? 'top' : 'under', flip: side, scale: blow * (last ? 1.15 : 0.8) * (clip === 'star' ? 1.2 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...TOY_PARADE, draw: drawToyParade});
