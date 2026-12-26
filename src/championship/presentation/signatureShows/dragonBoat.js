// 潮鑄海戟 of the walrus captain (AW15, move 353). Water wells up round him and out of it comes a dragon boat, itself of water, with
// golden rails and a carved golden head that wears his tusks and his coral. Three strokes of its oars carry it to the foe; there its
// last oar stands up beside the foe, its blade fills with the sea to a giant halberd, and that comes down.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The boat is drawn from five sides and rows
// in any direction (pack `dragon-boat`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const DRAGON_BOAT = Object.freeze({pack: 'dragon-boat', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const STROKES = [35, 47, 59], PULL = 12, OAR = 60; // each stroke and how long it is; the last oar stands up

export function drawDragonBoat(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = DRAGON_BOAT;
  if (!parts.ready(pack) || tick < 0 || since >= DRAGON_BOAT.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - DRAGON_BOAT.strike, -0.01), waits = since == null && tick >= DRAGON_BOAT.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // It stops with its head beside the foe. The halberd's foot is on the side the boat comes from.
  const dx = to.x - from.x, dy = to.y - from.y, floor = Math.hypot(dx, dy / 0.6) || 1, stop = Math.max(0.35, 1 - 100 * size / floor), foot = {x: to.x - flip * 112 * big, y: to.y - 12 * big};
  const at = k => ({x: from.x + dx * k - 66 * size * (1 - k) * dx / floor, y: from.y + dy * k - 66 * size * (1 - k) * dy / floor - 4 * size}); // it comes up behind him
  const pike = (i, look) => still('halberd', 11, i, foot.x + flip * 75 * 1.08 * big + (look.shake ?? 0), foot.y - 140 * 1.08 * big, {layer: 'under', flip, scale: big * 1.08, ...look});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    const p = at(stop * 0.5); still('swell', 9, 4, foot.x, foot.y + 6 * big, {layer: 'under', scale: big * 0.6, alpha}); still(`boat-${heading}`, 7, 1, p.x, p.y, {layer: 'under', flip, scale: size, alpha});
    pike(blown < 0 ? 3 : 7, {alpha}); if (blown >= 0) still('crown-back', 6, 3, to.x, to.y - 60 * big, {layer: 'under', alpha});
    return true;
  }

  // The water it comes from, then what it leaves behind it.
  const swell = (born, x, y, scale, until = 1e9) => { const age = tick - born, end = tick - until; if (age < 0) return; const i = end >= 0 ? 6 + Math.floor(end / 5) : age < 12 ? Math.floor(age / 4) : 3 + Math.floor(tick / 7) % 3; if (i < 9) still('swell', 9, i, x, y, {layer: 'under', scale}); };
  swell(6, at(0).x, at(0).y + 6 * size, size * 1.05, 40);
  const pulls = STROKES.filter(t => tick >= t), last = pulls.at(-1), way = k => pulls.reduce((sum, t, n) => sum + (n + k < 0 ? 0 : smooth((tick - t) / PULL) ** 0.8 / 3), 0), gone = stop * way(0), p = at(gone);
  for (let n = 0; n < 3; n++) { const q = at(stop * (n + 0.4) / 3); swell(STROKES[n] + 7, q.x, q.y + 5 * size, size * 0.56, STROKES[n] + 21); }
  swell(OAR - 6, foot.x, foot.y + 6 * big, big * 0.6, DRAGON_BOAT.strike + (blown > 0 ? 2 : 30));
  if (blown >= 0) swell(DRAGON_BOAT.strike + (tick - DRAGON_BOAT.strike - blown), to.x, to.y + 2 * big, big * 1.12, DRAGON_BOAT.strike + (tick - DRAGON_BOAT.strike - blown) + 34);

  // The boat: 4 comes up, 0-3 a stroke, 5-6 it is water again.
  if (tick >= 20 && blown < 12) {
    const row = last == null ? Math.floor(tick / 5) % 2 * 3 : tick - last < PULL ? Math.min(3, Math.floor((tick - last) / PULL * 4)) : waits || blown < 0 ? (Math.floor(tick / 6) % 2 ? 3 : 0) : 0, i = tick < 27 ? 4 : blown < 1 ? row : 5 + Math.floor((blown - 1) / 5.5);
    const bob = Math.sin(tick / 4.5) * 2.4 * size, come = smooth((tick - 20) / 9), surge = last == null ? 0 : Math.sin(clamp((tick - last) / PULL) * Math.PI) * 6 * size;
    still(`boat-${heading}`, 7, i, p.x, p.y + bob - surge + 10 * (1 - come) * size, {layer: 'under', flip, scale: size * mix(0.72, 1.1, come)});
  }
  const splash = blown < 0 || blown >= 30 ? -1 : blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 6.5);
  if (splash >= 0) still('crown-back', 6, splash, to.x + flip * 12 * big, to.y - 60 * big, {layer: 'under', flip, scale: big});
  // 0-1 the oar stands up, 2-3 its blade fills, 4 leans back, 5-6 comes down, 7 lies, 8-10 runs away as water.
  if (tick >= OAR && blown < 31) {
    const age = tick - OAR, i = age < 4 ? 0 : age < 8 ? 1 : age < 12 ? 2 : waits ? 3 + Math.floor(tick / 6) % 2 : blown < -8 ? 3 : blown < -4 ? 4 : blown < -2 ? 5 : blown < 0 ? 6 : blown < 13 ? 7 : 8 + Math.floor((blown - 13) / 6);
    pike(i, {shake: (i === 4 || blown >= 0 && blown < 6 ? (tick % 4 < 2 ? 1.8 : -1.8) : 0) * big});
  }
  if (splash >= 0) still('crown-front', 6, splash, to.x + flip * 12 * big, to.y - 56 * big, {layer: 'top', flip, scale: big});

  for (let i = 0; i < 44; i++) { // spray of each stroke; drops that run up into the halberd; then the sea that rains down
    const kind = i < 12 ? 0 : i < 20 ? 1 : 2, born = kind === 0 ? STROKES[i % 3] + 3 + some(i, 1) * 5 : OAR + 5 + (i - 12) * 1.6, age = kind < 2 ? tick - born : blown - some(i, 1) * 8, life = [15, 12, 28 + 26 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 2) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = i % 3 ? 'drop' : 'foam', i4 = Math.min(3, Math.floor(t * 4));
    if (kind === 0) { const q = at(stop * clamp((i % 3 + 0.5) / 3)), away = side * (56 + 26 * t) * size; still(clip, 4, i4, q.x - dy / 0.6 / floor * away - dx / floor * 30 * t * size, q.y + dx / floor * away * 0.6 - (34 * Math.sin(Math.PI * t) + 4) * size, {layer: 'under', flip: side, scale: size * 1.1}); }
    else if (kind === 1) still('drop', 4, 3 - i4, foot.x + side * 46 * (1 - t) * big, foot.y - (30 + 196 * t) * big, {layer: 'under', flip: side, scale: big});
    else still(clip, 4, i4, to.x + side * (30 + 84 * some(i, 6) + 84 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, to.y + ((some(i, 4) - 0.45) * 52 - (60 + 130 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t))) * big, {layer: i % 3 === 1 ? 'top' : 'under', flip: side, scale: big * (1.15 - 0.3 * t)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...DRAGON_BOAT, draw: drawDragonBoat});
