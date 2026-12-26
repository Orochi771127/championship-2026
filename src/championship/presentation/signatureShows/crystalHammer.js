// 晶錘重擊 of the crystal-chain armour dragon (MA04, move 159). The club of its tail grows into a hammer of plated stone with faces
// of blue crystal, as big as itself, on a chain. It goes round over the dragon in a full circle, faster and faster, flies out and
// comes down behind the foe, face first: the floor breaks open and crystals higher than the foe shoot up all round it.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The hammer flies in any direction (pack
// `crystal-hammer`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CRYSTAL_HAMMER = Object.freeze({pack: 'crystal-hammer', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const TURN = Math.PI * 2, way = (a, n) => ((Math.round(a / TURN * n) % n) + n) % n; // an angle -> its picture

export function drawCrystalHammer(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CRYSTAL_HAMMER;
  if (!parts.ready(pack) || tick < 0 || since >= CRYSTAL_HAMMER.after) return false;
  const {size, heart, chest, flip} = layout(show), blown = since ?? Math.min(tick - CRYSTAL_HAMMER.strike, -0.01), waits = since == null && tick >= CRYSTAL_HAMMER.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const huge = 1.14 * big, lies = {x: to.x + flip * 54 * big, y: to.y - 12 * big - 66 * huge}; // where it ends, in the floor behind the foe
  const tail = {x: from.x - flip * from.width * 0.36, y: from.y - from.height * 0.7};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('head', 16, 4, to.x, to.y - to.height - 60 * big, {layer: 'under', alpha});
    else { still('crack', 5, 2, to.x, to.y, {layer: 'under', alpha}); still('spikes-b', 7, 3, to.x, to.y - 104 * big, {layer: 'under', alpha}); still('stuck', 4, 0, lies.x, lies.y, {layer: 'under', flip, scale: huge, alpha}); still('spikes-f', 7, 3, to.x, to.y - 104 * big, {layer: 'top', alpha}); }
    return true;
  }

  if (blown >= 0 && blown < 46) still('crack', 5, blown < 6 ? Math.floor(blown / 3) : blown < 34 ? 2 : 3 + Math.floor((blown - 34) / 6), to.x, to.y - 2 * big, {layer: 'under', scale: big * 1.1});
  if (blown >= 1 && blown < 44) {
    const i = blown < 10 ? Math.floor((blown - 1) / 3) : blown < 26 ? 3 : 4 + Math.floor((blown - 26) / 6);
    still('spikes-b', 7, i, to.x, to.y - 104 * big, {layer: 'under'}); if (blown >= 3) still('spikes-f', 7, Math.min(i, 6), to.x, to.y - 104 * big, {layer: 'top'});
  }
  // The hammer: grows at the tail, a full circle over the dragon, then out and down. `round`: its angle, 0 ahead, over the top.
  if (tick >= 12 && blown < 34) {
    const grow = clamp((tick - 12) / 16), turn = clamp((tick - 26) / 46), round = (155 + 475 * (0.45 * turn + 0.55 * turn * turn)) * Math.PI / 180, r = mix(66, 152, smooth(grow)) * size, hub = {x: from.x, y: chest - 26 * size};
    const at = {x: hub.x + flip * Math.cos(round) * r, y: hub.y + Math.sin(round) * r}, out = clamp((tick - 72) / 14), run = out * (0.5 + 0.5 * out) * (waits ? 0.8 : 1), shiver = waits ? (tick % 4 < 2 ? 2 : -2) * size : 0;
    let x = at.x, y = at.y, a = flip > 0 ? round : Math.PI - round, scale = size * mix(0.34, 1, smooth(grow));
    if (tick >= 72) { x = mix(at.x, lies.x, run) + shiver; y = mix(at.y, lies.y, run * run) - 46 * big * Math.sin(Math.PI * run); scale = mix(size, huge, run); a = flip > 0 ? mix(-Math.PI / 2, 0, smooth(run)) : mix(-Math.PI / 2, -Math.PI, smooth(run)); }
    if (blown >= 0) { x = lies.x; y = lies.y + (blown < 3 ? 6 * big : 0); scale = huge; a = flip > 0 ? 0 : Math.PI; }
    if (turn > 0.12 && tick < 72) still('sweep', 8, way(round - 0.12, 8), hub.x, hub.y, {layer: 'under', flip, scale: size * 1.29});
    // The chain from the tail to its ring; it hangs a little, and falls off link by link after the blow.
    const ring = {x: x - Math.cos(a) * 71 * scale, y: y - Math.sin(a) * 71 * scale}, dx = ring.x - tail.x, dy = ring.y - tail.y, long = Math.hypot(dx, dy), links = Math.round(clamp(long / (17 * size), 1, 18)), slope = Math.atan2(dy, dx), sag = blown < 0 ? 10 * size * (1 - run) : 16 * big;
    for (let k = 0; k < links; k++) {
      const t = (k + 0.5) / links, gone = blown - 6 - (links - k) * 0.7, fall = gone > 0 ? gone * gone * 0.35 * size : 0; if (gone > 12) continue;
      still('link', 16, way(slope + (0.5 - t) * -0.3 + (gone > 0 ? gone * 0.2 * (k % 2 ? 1 : -1) : 0), 16) % 8 + (k % 2) * 8, tail.x + dx * t, tail.y + dy * t + sag * Math.sin(Math.PI * t) + fall, {layer: 'under', scale: size * Math.max(0.9, long / links / (17 * size) * 0.9)});
    }
    if (blown < 0) still('head', 16, way(a, 16), x, y, {layer: 'under', scale});
    else still('stuck', 4, blown < 16 ? 0 : 1 + Math.floor((blown - 16) / 6), x, y, {layer: 'under', flip, scale});
  }
  if (blown >= 0 && blown < 25) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.3), to.x, heart + 10 * big, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.32)});

  for (let i = 0; i < 44; i++) { // crystals drawn into the club as it grows; chips off the circle; then stones and crystals
    if (i % 5 === 4) continue; // no more than 48 pictures at once
    const kind = i < 8 ? 0 : i < 14 ? 1 : 2, age = kind === 0 ? tick - 8 - i * 2 : kind === 1 ? tick - 36 - (i - 8) * 6 : blown - some(i, 1) * 6, life = [12, 18, 28 + 26 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * TURN, ice = i % 3 > 0, count = ice ? 4 : 3, clip = ice ? 'shard' : 'stone', turn = Math.floor(age / 3 + i) % count;
    if (kind === 0) still('shard', 4, i % 4, tail.x + Math.cos(a) * 74 * (1 - t) * size, tail.y + Math.sin(a) * 60 * (1 - t) * size, {layer: 'top', flip: side, scale: size * 0.8});
    else if (kind === 1) still(clip, count, turn, from.x + Math.cos(a) * (150 + 50 * t) * size, chest - 26 * size + Math.sin(a) * (150 + 40 * t) * size + 50 * t * t * size, {layer: 'under', flip: side, scale: size * (0.9 - 0.4 * t)});
    else {
      const x = to.x + side * (36 + 140 * some(i, 4) * (1 - (1 - t) ** 1.8)) * big, y = to.y + ((some(i, 5) - 0.5) * 54 - (60 + 130 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t))) * big;
      still(clip, count, turn, x, y, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (1.4 - 0.6 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CRYSTAL_HAMMER, draw: drawCrystalHammer});
