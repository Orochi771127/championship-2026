// 冰原碎岩 of the far-tide horned beast (MA05, move 161). The floor freezes over, from it to the foe and all round the foe. Under
// the ice a dark shape swims there, horn ahead, and draws its circles round the foe; the sheet cracks, and a wound horn as high
// as a house breaks up through it behind the foe. Slabs and water fly; the horn goes down again and the ice breaks up.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The shape swims in any direction. Each later
// hit in `again` is a small horn of its own beside the foe (pack `under-ice`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const UNDER_ICE = Object.freeze({pack: 'under-ice', strike: 86, lands: [113, 89, 0.47], latest: 112, ticks: 170, after: 68, echo: 22, leave: 132});

const HEADINGS = [[-68, 'U'], [-23, 'UR'], [23, 'R'], [68, 'DR'], [91, 'D']], THERE = 58; // it reaches the foe, and circles

export function drawUnderIce(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = UNDER_ICE;
  if (!parts.ready(pack) || tick < 0 || since >= UNDER_ICE.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - UNDER_ICE.strike, -0.01), waits = since == null && tick >= UNDER_ICE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) for (const age of again) if (age < 26) still('spike', 6, 2, to.x + 50 * big, to.y + 8 * big, {layer: 'top', scale: big, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) { // its place follows from when it comes: left and right, before and behind
    if (age < 0 || age > UNDER_ICE.echo) continue;
    const k = Math.round(blown - age), side = k % 2 ? 1 : -1, x = to.x + side * (44 + 40 * some(k, 1)) * big, y = to.y + (some(k, 2) * 46 - 24) * big, scale = big * (0.86 + 0.3 * some(k, 3));
    still('spike', 6, age < 2 ? 0 : age < 5 ? 1 : age < 11 ? 2 : Math.min(5, 3 + Math.floor((age - 11) / 4)), x, y, {layer: y > to.y ? 'top' : 'under', flip: side, scale});
    if (age < 14) still('burst', 7, 2 + Math.floor(age / 3), x, y - 34 * big, {layer: 'under', scale: big * 0.5});
    for (let i = 0; i < 4; i++) { const t = age / 21, way = i % 2 ? 1 : -1; if (t < 1) still(i > 1 ? 'floe' : 'drop', 4, i > 1 ? Math.floor(age / 4 + i) % 4 : Math.floor(t * 4), x + way * (16 + 50 * some(k + i, 4)) * t * big, y - (14 + 74 * (0.6 + some(k + i, 5)) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t))) * big, {layer: 'top', flip: way, scale: big * 0.8}); }
  }
  if (since >= UNDER_ICE.after) return true;

  const rear = {x: to.x + flip * 12 * big, y: to.y - 20 * big}; // where the horn comes out
  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('sheet', 9, 3, to.x, to.y, {layer: 'under', alpha});
    if (blown < 0) still('shade-R', 3, 0, to.x - flip * 60 * big, to.y + 8 * big, {layer: 'under', flip, alpha});
    else { still('hole-b', 5, 2, rear.x, rear.y, {layer: 'under', alpha}); still('horn', 5, 3, rear.x, rear.y - 104 * big, {layer: 'under', flip, alpha}); still('hole-f', 5, 2, rear.x, rear.y + 6 * big, {layer: 'under', alpha}); }
    return true;
  }

  // The way there freezes piece by piece, then the great sheet; after the blow it breaks up from the horn outwards.
  const dx = to.x - from.x, dy = to.y - from.y, floor = Math.hypot(dx, dy / 0.6), plates = Math.round(clamp(floor / (70 * size), 1, 6));
  for (let k = 0; k < plates; k++) {
    const t = k / plates, age = tick - 8 - k * (16 / plates), over = blown - 20 - (plates - k) * 2; if (age < 0 || over >= 12) continue;
    still('plate', 5, over >= 0 ? 3 + Math.floor(over / 6) : age < 8 ? Math.floor(age / 4) : 2, from.x + dx * t, from.y + dy * t, {layer: 'under', flip: k % 2 ? 1 : -1, scale: mix(size, big, t) * 1.5});
  }
  const bulge = blown < 0 && tick >= 78 ? 1 + 0.03 * Math.abs(Math.sin(tick * 0.9)) : 1;
  if (tick >= 20 && blown < 58) still('sheet', 9, tick < 35 ? Math.floor((tick - 20) / 5) : tick < 78 ? 3 : blown < 26 ? 4 : 5 + Math.floor((blown - 26) / 8), to.x, to.y, {layer: 'under', scale: big * bulge});

  // The shape: from its master to the foe, then round and round it until the ice gives way.
  if (tick >= 26 && blown < 0) {
    const back = Math.atan2(-dy / 0.6, -dx), swim = q => { // where it is at tick q
      const turn = back + Math.max(0, q - THERE) * 0.125 * (flip > 0 ? 1 : -1), ring = {x: to.x + Math.cos(turn) * 88 * big, y: to.y + 9 * big + Math.sin(turn) * 88 * 0.42 * big}, k = smooth((q - 26) / (THERE - 26));
      return {x: mix(from.x, ring.x, k), y: mix(from.y, ring.y, k)};
    };
    const here = swim(tick), next = swim(tick + 2), mx = next.x - here.x, my = (next.y - here.y) / 0.6, slope = Math.atan2(my, Math.abs(mx)) * 180 / Math.PI, moves = Math.hypot(mx, my) > 0.2 * size, ahead = moves ? HEADINGS.find(([deg]) => slope <= deg)[1] : 'R';
    still(`shade-${ahead}`, 3, Math.floor(tick / 5) % 3, here.x, here.y, {layer: 'under', flip: moves && Math.abs(mx) > 0.05 ? Math.sign(mx) : flip, scale: mix(size, big, clamp((tick - 26) / 32)) * 1.3 * (0.5 + 0.5 * clamp((tick - 26) / 12))});
  }

  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart - 12 * big, {layer: 'under', scale: big * (blown < 4 ? 1.5 : 1.36)}); // behind the horn and the foe
  // The horn: 0-2 up, 3 stands, 4 lit; then down the way it came.
  if (blown >= 0 && blown < 38) {
    const hole = blown < 2 ? 0 : blown < 6 ? 1 : blown < 28 ? 2 : 3 + Math.floor((blown - 28) / 5), up = blown < 2 ? 1 : blown < 6 ? 2 : blown < 10 ? 4 : blown < 22 ? 3 : blown < 26 ? 1 : 0, shake = blown < 9 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
    still('hole-b', 5, hole, rear.x, rear.y, {layer: 'under', scale: big * 1.2});
    if (blown < 30) still('horn', 5, up, rear.x + shake, rear.y - 106 * 1.18 * big, {layer: 'under', flip, scale: big * 1.18});
    still('hole-f', 5, hole, rear.x, rear.y + 7 * big, {layer: 'under', scale: big * 1.2});
  }

  for (let i = 0; i < 40; i++) { // chips from the sheet before it gives way; then slabs and water, high up
    if (i % 3 === 2) continue; // no more than 48 pictures at once
    const early = i < 10, age = early ? (tick - 72 - i * 1.6) % (waits ? 18 : 1e9) : blown - some(i, 1) * 7, life = early ? 14 : 30 + 26 * some(i, 2); if (age < 0 || age >= life || early && (blown > 0 || tick < 72 + i * 1.6)) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = i % 3 ? 'floe' : 'drop', i4 = clip === 'drop' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4;
    const x = to.x + side * (early ? 20 + 80 * some(i, 3) : 34 + 146 * some(i, 4) * (1 - (1 - t) ** 1.8)) * big, y = to.y + (early ? (some(i, 5) - 0.6) * 40 - 26 * Math.sin(Math.PI * t) : (some(i, 5) - 0.5) * 60 - (70 + 140 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t))) * big;
    still(clip, 4, i4, x, y, {layer: early || i % 4 ? 'top' : 'under', flip: side, scale: big * (early ? 0.7 : 1.4 - 0.6 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...UNDER_ICE, draw: drawUnderIce});
