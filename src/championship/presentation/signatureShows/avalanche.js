// 雪崩巨岩 of the frost-mane ape (MA55, move 258). Behind it a snowy mountain piles up, crystals of blue ice in its ridge like
// those on its own back. One stamp, and a crack runs through the snow: the whole slope comes down, billows and blocks of ice,
// and rolls to the foe. It heaps up behind it as high as a house, and the bare rock that is left crumbles.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The slope slides in any direction (pack
// `avalanche`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const AVALANCHE = Object.freeze({pack: 'avalanche', strike: 86, lands: [86, 73, 0.42], latest: 112, ticks: 166, after: 66, leave: 132});

const STAMP = 50, SLIDE = 54; // it stamps; the snow comes down

export function drawAvalanche(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = AVALANCHE;
  if (!parts.ready(pack) || tick < 0 || since >= AVALANCHE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - AVALANCHE.strike, -0.01), waits = since == null && tick >= AVALANCHE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The mountain stands behind it; where the foe is straight away from the viewer, beside it.
  const up = to.y < from.y - Math.abs(to.x - from.x) * 0.8, foot = {x: from.x - flip * (up ? 122 : 58) * size, y: from.y - (up ? 6 : 34) * size};
  const start = {x: mix(foot.x, from.x, up ? 0.3 : 0.6), y: mix(foot.y, from.y, 0.6)}, dx = to.x - start.x, dy = (to.y - start.y) / 0.6, floor = Math.hypot(dx, dy) || 1, ax = -dy / floor, ay = dx / floor * 0.6; // across the way
  const spot = (k, off) => ({x: mix(start.x, to.x, k) + ax * off * size, y: mix(start.y, to.y, k) + ay * off * size});
  const depth = (k, x, y) => k > 0.5 || y < from.y + 8 * size || Math.hypot(x - to.x, y - 30 * size - heart) < to.height * 0.5 + 62 * size ? 'under' : 'top'; // never over the foe

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('mountain', 12, blown < 0 ? 4 : 8, foot.x, foot.y - 120 * size, {layer: 'under', flip, alpha});
    if (blown >= 0) { still('heap', 9, 3, to.x, to.y - 70 * big, {layer: 'under', scale: big, alpha}); still('lip', 6, 2, to.x, to.y + 10 * big, {layer: 'top', scale: big, alpha}); }
    return true;
  }

  // 0-3 piles up, 4-5 stands, 6 cracked, 7-8 the snow is off, 9-11 to pieces.
  if (tick >= 12 && blown < 26) {
    const i = tick < 32 ? Math.floor((tick - 12) / 5) : tick < STAMP ? 4 + Math.floor(tick / 9) % 2 : tick < SLIDE + 3 ? 6 : tick < SLIDE + 10 ? 7 : blown < 8 ? 8 : 9 + Math.floor((blown - 8) / 6);
    const shake = tick < 32 ? 1.2 : tick >= STAMP && tick < SLIDE + 14 ? 2.4 : 0;
    still('mountain', 12, i, foot.x + (tick % 4 < 2 ? shake : -shake) * size, foot.y - (120 - (tick >= STAMP && tick < STAMP + 3 ? 4 : 0)) * size, {layer: 'under', flip});
  }

  // The slope on its way: rows of billows side by side, the first one the widest, blocks of ice before them.
  const run = tick < SLIDE ? -1 : waits ? 1 : clamp((tick - SLIDE) / (AVALANCHE.strike - SLIDE)) ** 1.35;
  if (run >= 0 && blown < 3) {
    const crowd = [];
    for (let row = 0; row < 4; row++) for (let n = 0; n < 4; n++) {
      const k = run - row * 0.13 - (n % 3 ? 0 : 0.035); if (k < -0.06) continue;
      const wide = (0.45 + 0.55 * clamp(k * 1.6)) * (1 - row * 0.1), at = spot(Math.max(0, k), (n - 1.5) * 47 * wide), high = k < 0.12 ? (0.12 - k) * 560 : 0; // it starts up on the slope
      crowd.push({k, clip: 'roll', count: 6, i: Math.floor(tick / 3 + n * 2 + row) % 6, x: at.x, y: at.y, up: 30 * wide + high + 5 * Math.abs(Math.sin(tick / 4 + n * 2 + row)), scale: size * (0.62 + 0.42 * wide) * (row ? 0.86 : 1)});
    }
    for (let n = 0; n < 6; n++) {
      const k = run + 0.05 + 0.07 * some(n, 2) - (n % 2) * 0.16; if (k < 0.03) continue;
      const at = spot(Math.min(k, 0.98), (n - 2.5) * 34), hop = Math.abs(Math.sin(tick / 6 + n * 1.7));
      crowd.push({k, clip: 'block', count: 6, i: Math.floor(tick / 3 + n) % 6, x: at.x, y: at.y, up: 14 + 40 * hop, scale: size * (0.8 + 0.5 * some(n, 4))});
    }
    for (const p of crowd.sort((a, b) => a.y - b.y)) still(p.clip, p.count, p.i, p.x, p.y - p.up * size, {layer: depth(p.k, p.x, p.y), flip, scale: p.scale});
  }
  // Behind the foe: 0-2 heaps up, 3-4 lies, 5-8 sinks. Before it only a low bank.
  if (blown >= 0 && blown < 54) still('heap', 9, blown < 7 ? Math.floor(blown / 2.4) : blown < 24 ? 3 : Math.min(8, 5 + Math.floor((blown - 24) / 7.5)), to.x, to.y - (70 - (blown < 24 ? 0 : 4)) * big, {layer: 'under', flip, scale: big * (blown > 2 && blown < 6 ? 1.12 : 1.06)});
  if (blown >= 2 && blown < 48) still('lip', 6, blown < 8 ? Math.floor((blown - 2) / 3) : blown < 26 ? 2 : Math.min(5, 3 + Math.floor((blown - 26) / 7.4)), to.x, to.y + 9 * big, {layer: 'top', flip, scale: big});
  if (blown >= 0 && blown < 27) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.7), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.5 : 1.12)});

  for (let i = 0; i < 44; i++) { // snow that falls on the growing mountain; the trodden way; powder and bits out of the blow
    const kind = i < 12 ? 0 : i < 26 ? 1 : 2, k = (i - 12) / 14, age = kind === 0 ? tick - 10 - i * 1.7 : kind === 1 ? tick - SLIDE - 5 - 29 * k ** 0.74 : blown - 1 - some(i, 1) * 7, life = [22, 34, 26 + 24 * some(i, 2)][kind]; if (age < 0 || age >= life || kind === 0 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = kind === 1 || i % 3 === 0 ? 'puff' : kind === 2 && i % 3 === 1 ? 'block' : 'flake', count = clip === 'puff' ? 5 : clip === 'block' ? 6 : 4;
    const way = kind === 1 ? spot(k, side * (30 + 26 * some(i, 3))) : null, u = some(i, 3) * 2 - 1, out = 1 - (1 - t) ** 1.8;
    const x = kind === 0 ? foot.x + (u * 104 + 8 * Math.sin(age / 4)) * size : kind === 1 ? way.x : to.x + side * (44 + 116 * some(i, 3) * out) * big;
    const y = kind === 0 ? foot.y - ((1 - Math.abs(u)) * 190 * clamp((tick - 12) / 20) + 90 * (1 - t)) * size : kind === 1 ? way.y - 6 * size : to.y + ((some(i, 4) - 0.6) * 44 - (50 + 96 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t))) * big;
    still(clip, count, clip === 'puff' ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 3 + i) % count, x, y, {layer: kind === 1 ? depth(k, x, y) : i % 3 && clip !== 'block' ? 'top' : 'under', flip: side, scale: (kind === 2 ? big : size) * (clip === 'block' ? 0.85 - 0.3 * t : 1.15), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...AVALANCHE, draw: drawAvalanche});
