// 重力碎牆 of the meteor-armour boar (MA65). It stamps, and between it and the foe five meteor rocks with plates of amber on
// top come out of the floor to a wall across the way; small stones float round it, held by its blue marks of gravity. Two
// blows from behind make its cracks light up, the third bursts it, and its pieces hail on the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The wall is drawn for each way it can stand
// across (pack `meteor-wall`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const METEOR_WALL = Object.freeze({pack: 'meteor-wall', strike: 86, latest: 112, ticks: 168, after: 64, leave: 132});

const RAMS = [-27, -18], BREAK = -10; // two blows from behind, and the one that bursts it
const RUNS = {R: [0, 0.6], DR: [0.72, -0.42], D: [1, 0], UR: [0.72, 0.42]}; // along the wall, on the screen
const ROCKS = [[0, -46, -30], [0, 44, -8], [0, 0, -74], [4, 34, 34], [7, -40, 22], [10, 50, -44], [13, -20, 44], [16, -54, -8], [19, 24, -52]]; // when each strikes, and where on the foe

export function drawMeteorWall(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = METEOR_WALL;
  if (!parts.ready(pack) || tick < 0 || since >= METEOR_WALL.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - METEOR_WALL.strike, -0.01), waits = since == null && tick >= METEOR_WALL.strike, blow = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The wall stands half way, but never far from its master.
  const dx = to.x - from.x, dy = to.y - from.y, way = heading === 'U' ? 'D' : heading, k = Math.min(0.5, 150 * size / (Math.hypot(dx, dy / 0.6) || 1)), foot = {x: from.x + dx * k, y: from.y + dy * k};
  const far = Math.hypot(dx, dy) || 1, ux = dx / far, uy = dy / far, [rx, ry] = RUNS[way];

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(`wall-${way}`, 11, blown < 0 ? 3 : 6, foot.x, foot.y - 70 * size, {layer: 'under', flip, alpha});
    if (blown >= 0) { still('dust', 7, 2, to.x, heart, {layer: 'under', scale: blow, alpha}); for (const n of [0, 1, 3, 4]) still('rock', 4, n % 4, to.x + ROCKS[n][1] * 1.3 * blow, heart + ROCKS[n][2] * 1.3 * blow, {layer: 'top', scale: blow, alpha}); }
    return true;
  }

  if (tick >= 9 && tick < 25) still('dust', 7, Math.floor((tick - 9) / 16 * 7), from.x, from.y - 4 * size, {layer: 'under', scale: size * 0.62}); // the stamp
  for (const at of [...RAMS, BREAK]) { // where it is struck: light and dust from behind it
    const age = blown - at; if (age < 0 || age >= 14 || waits) continue;
    if (age < 8) still('burst', 7, 2 + Math.floor(age / 2), foot.x - ux * 16 * size, foot.y - 66 * size, {layer: 'under', scale: size * (at === BREAK ? 0.95 : 0.5)});
    still('dust', 7, Math.floor(age / 2), foot.x - ux * (at === BREAK ? 0 : 20) * size, foot.y - (at === BREAK ? 14 : 24) * size, {layer: 'under', scale: size * (at === BREAK ? 1.1 : 0.9)});
  }
  // 0-2 comes up, 3 stands, 4-5 its cracks light up, 6-10 flies apart, on towards the foe.
  if (tick >= 14 && blown < BREAK + 23) {
    const rammed = RAMS.filter(at => blown >= at), last = blown - (rammed[rammed.length - 1] ?? -99), over = blown - BREAK, i = tick < 32 ? Math.floor((tick - 14) / 6) : over >= 0 ? 6 + Math.min(4, Math.floor(over / 4.6)) : 3 + rammed.length;
    const push = over >= 0 ? 5 * over * (1 - over / 60) : last < 8 ? 9 * Math.exp(-last / 3) : 0, shake = tick < 32 || last < 6 || over > -5 && over < 0 ? (tick % 4 < 2 ? 1.6 : -1.6) : 0;
    still(`wall-${way}`, 11, i, foot.x + (ux * push + shake) * size, foot.y + (uy * push * 0.8 - 70) * size, {layer: 'under', flip});
  }

  // Its big pieces: three strike together, the others hail down after them. If the hit is late, they circle round the foe.
  ROCKS.forEach(([at, ox, oy], n) => {
    const goal = {x: to.x + ox * blow, y: heart + oy * blow}, turn = Math.floor(tick / 3 + n) % 4, look = {layer: n % 2 ? 'top' : 'under', flip: n % 3 ? 1 : -1};
    if (waits) { const spin = tick / 9 + n * Math.PI * 2 / 9; still('rock', 4, turn, to.x + Math.cos(spin) * 98 * blow, to.y - (34 - 30 * Math.sin(spin)) * blow - (n % 3) * 24 * blow, {...look, layer: Math.sin(spin) > 0 ? 'top' : 'under', scale: blow * 0.8}); return; }
    const leave = BREAK + n * 0.5, t = (blown - leave) / (at - leave); if (t < 0) return;
    if (t < 1) {
      const s = ((n * 4) % 9 / 8 - 0.5) * 190, start = {x: foot.x + flip * s * rx * size, y: foot.y + (s * ry - 40 - 80 * some(n, 7)) * size}, high = (at ? 90 + 7 * at : 26) * size;
      still('rock', 4, turn, mix(start.x, goal.x, t), mix(start.y, goal.y, t) - high * 4 * t * (1 - t), {...look, layer: t > 0.75 ? look.layer : 'under', scale: mix(size, blow, t) * (n < 3 ? 1.15 : 0.95)});
    } else if (at && blown - at < 10) still('burst', 7, 2 + Math.floor((blown - at) / 2), goal.x, goal.y, {layer: 'under', scale: blow * 0.5});
  });
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * (blown < 4 ? 1.65 : 1.2)});
  if (blown >= 4 && blown < 42) still('dust', 7, Math.floor((blown - 4) / 5.5), to.x, heart + (8 - blown * 0.3) * blow, {layer: blown < 20 ? 'under' : 'top', scale: blow * 1.14});

  for (let i = 0; i < 48; i++) { // stones that come up with it; stones and light that float round it; then all that is thrown up at the foe
    const kind = i < 8 ? 0 : i < 22 ? 1 : 2, age = [tick - 15 - i * 1.6, tick - 34 - (i - 8) * 1.4, blown - ROCKS[i % 9][0] - some(i, 1) * 4][kind], life = [22, 99, 24 + 20 * some(i, 2)][kind]; if (age < 0 || age >= life || kind === 1 && blown >= BREAK) continue;
    const t = age / life, side = i % 2 ? 1 : -1, hop = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t)), light = kind ? i % 3 === 0 : false, s = (some(i, 3) - 0.5) * 230, out = 1 - (1 - t) ** 1.8;
    const x = kind < 2 ? foot.x + (flip * s * rx + side * (kind ? 10 + 5 * Math.sin(age / 7 + i) : 18 + 20 * t)) * size : to.x + side * (24 + 120 * some(i, 3) * out) * blow;
    const y = kind === 0 ? foot.y + (s * ry - 60 * hop) * size : kind === 1 ? foot.y + (s * ry - (light ? 20 + (age * 1.6 + 150 * some(i, 5)) % 170 : Math.min(age * 6, 60 + 130 * some(i, 5)) + 6 * Math.sin(age / 8 + i))) * size : to.y + ((some(i, 4) - 0.6) * 46 - (46 + 100 * some(i, 5)) * hop) * blow;
    still(light ? 'mote' : 'stone', 4, light ? (kind === 1 ? 1 + i % 2 : Math.min(3, Math.floor(t * 4))) : i % 9 === 4 ? 3 : Math.floor(age / (kind === 1 ? 9 : 4) + i) % 3, x, y, {layer: kind === 2 && i % 4 ? 'top' : 'under', flip: side, scale: size * (kind === 1 ? 0.95 : 1.25 - 0.4 * t), alpha: kind !== 1 && t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...METEOR_WALL, draw: drawMeteorWall});
