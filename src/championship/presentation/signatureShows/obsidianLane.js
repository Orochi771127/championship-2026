// 黑曜角斬 of the blazing-horn armour dragon (MA56, move 260). Blades of black glass stab out of the floor left and right, pair
// after pair, a lane that runs from it to the foe. At its end, behind the foe, comes a giant head of obsidian with three horns,
// its frill edged with amber: it bows, its horns glow, and it tosses the foe up.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The lane runs in any direction (pack
// `obsidian-lane`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const OBSIDIAN_LANE = Object.freeze({pack: 'obsidian-lane', strike: 86, latest: 112, ticks: 166, after: 66, leave: 132});

const RISE = 44; // the head comes out of the floor

export function drawObsidianLane(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = OBSIDIAN_LANE;
  if (!parts.ready(pack) || tick < 0 || since >= OBSIDIAN_LANE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - OBSIDIAN_LANE.strike, -0.01), waits = since == null && tick >= OBSIDIAN_LANE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = to.y - 134 * big; // the head's pivot, 119 above the floor behind the foe

  // The lane: where the pairs stand. What stands before a body is low, so that the body is seen.
  const dx = to.x - from.x, dy = (to.y - from.y) / 0.6, floor = Math.hypot(dx, dy) || 1, pairs = Math.round(clamp(floor / (54 * size), 2, 6)), ax = -dy / floor, ay = dx / floor * 0.6;
  const blades = [];
  for (let n = 1; n <= pairs; n++) for (const side of [-1, 1]) {
    const k = n / pairs, last = n === pairs, off = side * (last ? 74 * big : (50 + 10 * k) * size), x = from.x + dx * k + ax * off, y = from.y + (to.y - from.y) * k + ay * off * 1.12, met = [from, to].filter(b => Math.abs(x - b.x) < b.width * 0.5 + 62 * size), near = met.length > 0 && met.every(b => y > b.y + 1);
    blades.push({x, y: y + (near ? 9 * size : 0), n, side, k, near, turn: Math.abs(ax * off) > 12 * size ? Math.sign(ax * off) : side * flip, scale: (0.72 + 0.4 * k) * size * (near ? 0.46 : 1), layer: near ? 'top' : 'under'});
  }
  blades.sort((a, b) => a.y - b.y);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const b of blades) still(b.side > 0 ? 'blade' : 'blade2', 8, 3, b.x, b.y, {layer: b.layer, flip: b.turn, scale: b.scale, alpha});
    still('head', 14, blown < 0 ? 3 : 9, to.x, high, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0-2 stabs up, 3-4 stands with light running over it, 5-7 to pieces, the first pair first.
  const step = 34 / pairs;
  for (const b of blades) {
    const age = tick - 12 - (b.n - 1) * step - (b.side > 0 ? step * 0.4 : 0), over = blown - 6 - b.n * 2.2; if (age < 0 || over >= 15) continue;
    const i = over >= 0 ? 5 + Math.floor(over / 5) : age < 6 ? Math.floor(age / 2) : 3 + (Math.floor(tick / 5 + b.n * 2) % 5 === 0 ? 1 : 0), quake = blown >= 0 && blown < 6 || waits ? (tick % 4 < 2 ? 1 : -1) * size : 0;
    still(b.side > 0 ? 'blade' : 'blade2', 8, i, b.x + quake, b.y, {layer: b.layer, flip: b.turn, scale: b.scale});
  }
  // 0-2 comes up, 3 bowed, 4-5 glows, 6 bows deeper, 7-8 tosses, 9-10 stands high, 11-13 to pieces.
  if (tick >= RISE && blown < 32) {
    const i = tick < RISE + 9 ? Math.floor((tick - RISE) / 3) : tick < RISE + 14 ? 3 : blown < -9 ? 4 + Math.floor(tick / (tick < 68 ? 5 : 3)) % 2 : blown < -2.5 ? 6 : blown < 1.5 ? 7 : blown < 5 ? 8 : blown < 16 ? (blown < 10 ? 9 : 10) : 11 + Math.floor((blown - 16) / 5.4);
    const shake = tick < RISE + 9 || i === 6 || waits || blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0;
    still('head', 14, i, to.x + shake, high, {layer: 'under', flip, scale: big * (blown >= 0 && blown < 5 ? 1.08 : 1.02)});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.35 : 1.08)});

  for (let i = 0; i < 46; i++) { // embers out of the cracks; embers that run into the horns; glass and embers thrown up
    const kind = i < 12 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 14 - i * 3 : kind === 1 ? (tick - RISE - 12 - (i - 12) * 2) % (waits ? 16 : 1e9) : blown - some(i, 1) * 9, life = [20, 14, 26 + 24 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, glass = kind === 2 && i % 3, a = some(i, 3) * Math.PI * 2, b = blades[(i * 5) % blades.length];
    const x = kind === 0 ? b.x + side * (6 + 26 * t) * size : kind === 1 ? to.x + (flip * 60 + Math.cos(a) * 76 * (1 - t)) * big : to.x + side * (46 + 112 * some(i, 4) * (1 - (1 - t) ** 1.8)) * big;
    const y = kind === 0 ? b.y - (8 + 60 * t) * size : kind === 1 ? high + (24 + Math.sin(a) * 66 * (1 - t)) * big : to.y + ((some(i, 5) - 0.6) * 44 - (60 + 120 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t))) * big;
    still(glass ? 'shard' : 'ember', glass ? 6 : 4, glass ? Math.floor(age / 3 + i) % 6 : Math.min(3, Math.floor(t * 4)), x, y, {layer: kind === 0 ? b.layer : kind === 2 && i % 4 ? 'top' : 'under', flip: side, scale: (kind ? big : size) * (glass ? 1.15 - 0.4 * t : 1.3), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...OBSIDIAN_LANE, draw: drawObsidianLane});
