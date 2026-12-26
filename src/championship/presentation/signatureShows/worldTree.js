// 界根靈光 of the old tree sage (AW13, move 346). A sprout with a bud of light comes up behind the foe; in one breath it is a mighty
// tree, its roots round the foe's feet, mushrooms on its bark like the sage's own. Fruits of light ripen in the crown, light runs
// up the bark, they fall all at once and burst round the foe; the tree turns to gold and goes over into light and leaves.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `world-tree`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const WORLD_TREE = Object.freeze({pack: 'world-tree', strike: 86, lands: [87, 71, 0.41], latest: 112, ticks: 168, after: 66, leave: 132});

const TREE = 0.86, FOOT = 170, DROP = 9; // its size, how far its foot is below the pivot, the ticks a fruit falls
// The fruits: where each hangs (from the foot of the tree), where it comes down (from the foe), how much later it bursts.
const FRUIT = [[-128, -186, -112, 4, 1], [128, -190, 114, 2, 2], [-84, -170, -76, 28, 0], [88, -172, 80, 28, 1], [-40, -162, -66, -34, 2], [42, -164, 66, -34, 3], [2, -182, 0, -44, 0]];

export function drawWorldTree(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = WORLD_TREE;
  if (!parts.ready(pack) || tick < 0 || since >= WORLD_TREE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - WORLD_TREE.strike, -0.01), waits = since == null && tick >= WORLD_TREE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y - 24 * big, trunk = i => foot - FOOT * TREE * i * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('tree', 14, blown < 0 ? 5 : 9, to.x, trunk(1), {layer: 'under', flip, scale: big * TREE, alpha}); still('roots', 9, 3, to.x, to.y, {layer: 'top', alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-1 a sprout, 2-4 shoots up, 5-6 stands, 7-8 light runs up in it, 9 gold, 10-13 goes over into light.
  if (tick >= 12 && blown < 40) {
    const i = tick < 20 ? 0 : tick < 34 ? 1 : tick < 43 ? 2 + Math.floor((tick - 34) / 3) : tick < 70 ? 5 + Math.floor(tick / 8) % 2 : blown < 1 ? 7 + Math.floor(tick / 4) % 2 : blown < 14 ? 9 : 10 + Math.floor((blown - 14) / 6.6);
    const breath = tick < 34 ? 1 + 0.07 * Math.sin(tick / 2.4) : tick >= 34 && tick < 46 ? 1 + 0.1 * Math.sin((tick - 34) / 12 * Math.PI) : 1, shake = tick >= 34 && tick < 44 || blown > -DROP - 3 && blown < -DROP + 2 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still('tree', 14, i, to.x + shake, trunk(breath), {layer: 'under', flip, scale: big * TREE * breath});
  }
  if (tick >= 40 && blown < 28) still('roots', 9, tick < 52 ? Math.floor((tick - 40) / 4) : blown > -14 && blown < 4 ? 4 : blown < 8 ? 3 : 5 + Math.floor((blown - 8) / 5), to.x, to.y + 2 * big, {layer: 'top', flip});

  // The fruits: 0-1 grow, 2-3 ripe, 4 about to burst.
  for (const [i, [x0, y0, x1, y1, late]] of FRUIT.entries()) {
    const age = tick - 46 - i * 2.2, fall = blown + DROP - late, burst = blown - late; if (age < 0) continue;
    if (burst >= 0) { if (burst < 20) still('pop', 6, Math.floor(burst / 3.4), to.x + x1 * flip * big, to.y + (y1 - 8) * big, {layer: y1 > 0 ? 'top' : 'under', flip, scale: big * 1.45}); continue; }
    const t = waits ? 0 : clamp(fall / DROP) ** 1.8, look = age < 6 ? 0 : age < 12 ? 1 : fall < 0 || waits ? (blown > -17 ? 3 : 2) : 4, swing = t ? 0 : Math.sin(tick / 6 + i * 1.7) * 2.4;
    still('fruit', 5, look, to.x + (mix(x0 * TREE, x1, t) * flip + swing) * big, mix(foot + y0 * TREE * big, to.y + (y1 - 16) * big, t), {layer: t && y1 > 0 ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: big * (age % 6 < 2 && age < 18 ? 1.12 : 1.02)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.1});

  for (let i = 0; i < 42; i++) { // motes that rise from the floor, leaves shaken off as it shoots up; then leaves and light that drift
    const kind = i < 12 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? (tick - 8 - i * 5.6) % (waits ? 30 : 1e9) : kind === 1 ? tick - 40 - some(i, 1) * 5 : blown - some(i, 1) * 16, life = kind === 0 ? 28 : kind === 1 ? 30 : 32 + 16 * some(i, 2); if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = kind === 1 || kind === 2 && i % 3 ? 'leaf' : 'mote', crown = kind === 1 || kind === 2 && i % 3 === 1;
    const x = to.x + side * (kind === 0 ? 24 + 96 * some(i, 3) : crown ? 20 + 130 * some(i, 3) + 24 * t : 20 + 136 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big + (clip === 'leaf' ? 9 * Math.sin(age / 5 + i) * big : 0);
    const y = kind === 0 ? to.y + ((some(i, 4) - 0.5) * 40 - 84 * t) * big : crown ? foot + (-230 + 70 * some(i, 4) + 170 * t) * big : to.y + ((some(i, 4) - 0.5) * 40 - (50 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * t))) * big;
    still(clip, 4, clip === 'leaf' ? Math.floor(age / 5 + i) % 4 : t < 0.2 ? 2 : t < 0.55 ? 0 : t < 0.8 ? 1 : 3, x, y, {layer: kind === 2 && i % 3 ? 'top' : 'under', flip: side, scale: big * (clip === 'leaf' ? 1.05 : 1.15), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...WORLD_TREE, draw: drawWorldTree});
