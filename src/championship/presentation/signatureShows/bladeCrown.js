// 機冕飛彈雨 of the red mech wyvern (AW42, move 422). Seven red blades shoot up from its wings and line up high over the foe on a golden
// ring: a giant crown. Red marks light up on the floor. One blade after the other fires its jet, leaves the crown, turns over
// and comes down as a rocket beside the foe; the last and biggest strikes close behind it, and the empty ring falls to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `blade-crown`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const BLADE_CROWN = Object.freeze({pack: 'blade-crown', strike: 86, lands: [85, 78, 0.27], latest: 112, ticks: 168, after: 66, leave: 132});

// The place of each blade in the crown [to the side, how it leans, its size], where it comes down [to the side, on the floor], and when (ticks before the blow).
const BLADES = Object.freeze([[-99, 2, 0.86, -112, 4, -25], [99, 2, 0.86, 112, 4, -21], [-72, 1, 0.98, -66, -38, -17], [72, 1, 0.98, 66, -38, -13], [-38, 1, 1.1, -84, 34, -9], [38, 1, 1.1, 84, 34, -5], [0, 0, 1.28, 0, -16, 0]]);
const DIVE = 13, UP = 20; // ticks from the crown to the floor, and from its wings to the crown

export function drawBladeCrown(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BLADE_CROWN;
  if (!parts.ready(pack) || tick < 0 || since >= BLADE_CROWN.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - BLADE_CROWN.strike, -0.01), waits = since == null && tick >= BLADE_CROWN.strike, big = size * 1.06 * clamp(Math.max(to.height / 108, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const ring = to.y - 146 * big + 2.5 * Math.sin(tick / 9) * big, place = ([side, lean, s]) => ({x: to.x + side * big, y: ring - (58 * s * Math.cos(lean * Math.PI / 12) + 14 - 12 * Math.abs(side) / 99) * big});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('band-back', 5, 0, to.x, to.y - 146 * big, {layer: 'under', alpha});
    for (const b of BLADES) { const at = place(b); still('blade', 26, b[1], at.x, at.y - ring + to.y - 146 * big, {layer: 'under', flip: b[0] < 0 ? -1 : 1, scale: big * b[2], alpha}); }
    still('band-front', 5, blown < 0 ? 0 : 1, to.x, to.y - 146 * big, {layer: 'under', alpha}); if (blown >= 0) { still('stuck', 3, 0, to.x, to.y - 16 * big, {layer: 'under', scale: big * 1.5, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // Each blade: [what, x, y, look, nearer] in one list, so that the crown can be put together from the back to the front.
  const rows = [], glows = tick > 48 && blown < 0;
  BLADES.forEach((b, i) => {
    const [, lean, s, spotX, spotY, before] = b, slot = place(b), side = b[0] < 0 ? -1 : 1, floor = {x: to.x + spotX * big, y: to.y + spotY * big}, front = spotY > 0 ? 'top' : 'under', last = i === 6;
    const born = 9 + i * 3.4, age = tick - born, hit = (last ? blown : Math.max(blown, tick - BLADE_CROWN.strike)) - before, dive = hit + DIVE; // since it left the wings; since it came down; since it left the crown
    if (tick >= 40 + i * 2 && hit < 3) still('aim', 3, hit >= 0 ? 2 : Math.floor(tick / (hit > -14 ? 3 : 7) + i) % 2, floor.x, floor.y, {layer: 'under', scale: big * (last ? 2.5 : 1.25)});
    if (age < 0) return;
    if (dive < 0) {
      const t = clamp(age / UP), k = smooth(t), home = {x: from.x - flip * from.width * (0.2 + 0.05 * i), y: from.y - from.height * 0.72}, tall = 70 * Math.sin(Math.PI * t) * size;
      const x = mix(home.x, slot.x, k), y = mix(home.y, slot.y, k) - tall, dx = slot.x - home.x, dy = slot.y - home.y - 70 * Math.PI * Math.cos(Math.PI * t) * size;
      const turned = t < 0.8, turn = turned ? clamp(Math.round(Math.atan2(dy, Math.abs(dx)) * 12 / Math.PI), -6, 6) + 6 : lean;
      if (t < 1) for (let n = 1; n < 4; n++) { const q = t - n * 0.09, w = smooth(q); if (q > 0) still('smoke', 5, n + 1, mix(home.x, slot.x, w), mix(home.y, slot.y, w) - 70 * Math.sin(Math.PI * q) * size, {layer: 'top', flip: n % 2 ? 1 : -1, scale: size * 0.8}); }
      const lit = t < 1 || dive > -9, shake = dive > -9 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0;
      rows.push([lean + (t < 1 ? 4 : 0), 'blade', 26, turn + (lit ? 13 : 0), x + shake, y, {layer: t < 1 ? 'top' : 'under', flip: turned ? (dx < 0 ? -1 : 1) : side, scale: big * s * mix(0.42, 1, k)}]);
    } else if (hit < 0 || last && waits) { // up out of the ring, over, and down
      const t = last && waits ? 1 : dive / DIVE, tip = {x: floor.x, y: floor.y - 66 * s * big}, over = {x: slot.x + side * (last ? 0 : 46) * big, y: slot.y - 118 * big};
      const x = (1 - t) ** 2 * slot.x + 2 * t * (1 - t) * over.x + t * t * tip.x, y = (1 - t) ** 2 * slot.y + 2 * t * (1 - t) * over.y + t * t * tip.y;
      const vx = (1 - t) * (over.x - slot.x) + t * (tip.x - over.x), vy = (1 - t) * (over.y - slot.y) + t * (tip.y - over.y), turn = clamp(Math.round(Math.atan2(vy, Math.abs(vx)) * 12 / Math.PI), -6, 6) + 6;
      if (!waits) for (let n = 1; n < 4; n++) { const q = t - n * 0.12; if (q > 0) still('smoke', 5, n, (1 - q) ** 2 * slot.x + 2 * q * (1 - q) * over.x + q * q * tip.x, (1 - q) ** 2 * slot.y + 2 * q * (1 - q) * over.y + q * q * tip.y - 40 * big, {layer: 'under', flip: n % 2 ? 1 : -1, scale: big * (last ? 1.6 : 1)}); }
      rows.push([9, 'blade', 26, turn + 13, x + (waits ? (tick % 4 < 2 ? 2 : -2) * big : 0), y, {layer: last ? 'under' : front, flip: vx < 0 ? -1 : 1, scale: big * s * (last ? 1 + 0.25 * t : 1)}]);
    } else {
      const gone = last ? blown - 24 : blown - 12 - i * 2; // they stand in the floor until the end
      if (gone < 12) still('stuck', 3, gone < 0 ? 0 : gone < 6 ? 1 : 2, floor.x + (hit < 5 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0), floor.y, {layer: front, flip: side, scale: big * s * (last ? 1.42 : 1)});
      if (!last && hit < 15) still('burst', 7, hit < 3 ? 1 : Math.min(6, 2 + Math.floor((hit - 3) / 2.4)), floor.x, floor.y - 26 * big, {layer: hit < 3 ? 'under' : front, scale: big * 0.5});
      if (!last && hit < 20) for (let n = 0; n < 2; n++) still('smoke', 5, Math.floor(hit / 4), floor.x + (n ? 1 : -1) * (16 + 1.6 * hit) * big, floor.y - (8 + hit) * big, {layer: front, flip: n ? 1 : -1, scale: big * 1.15});
    }
  });
  const crown = tick >= 26 && blown < 22, j = blown < 5 ? (glows && Math.floor(tick / 5) % 2 ? 1 : 0) : 2 + Math.floor((blown - 5) / 5.7), sink = Math.max(0, blown - 5) ** 2 * 0.12 * big, grow = mix(0.3, 1, smooth((tick - 26) / 9));
  if (crown) still('band-back', 5, j, to.x, ring + sink, {layer: 'under', scale: big * grow});
  for (const [, clip, count, i, x, y, look] of rows.filter(r => r[0] < 4).sort((a, b) => b[0] - a[0])) still(clip, count, i, x, y, look);
  if (crown) still('band-front', 5, j, to.x, ring + sink, {layer: 'under', scale: big * grow});
  for (const [near, clip, count, i, x, y, look] of rows) if (near >= 4) still(clip, count, i, x, y, look);

  if (blown >= 0 && blown < 5) still('burst', 7, Math.min(1, Math.floor(blown / 2)), to.x, heart - 8 * big, {layer: 'under', scale: big * 1.45});
  if (blown >= 6 && blown < 30) still('burst', 7, 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: 'top', scale: big * 1.14});
  if (blown >= 0) for (let i = 0; i < 32; i++) { // what flies from the blow
    if (i % 7 === 6) continue; // no more than 48 pictures at once
    const age = blown - some(i, 1) * 5, life = 24 + 24 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = ['chip', 'flame', 'chip', 'smoke'][i % 4], count = clip === 'smoke' ? 5 : 4;
    const x = to.x + side * (40 + 134 * some(i, 3) * (1 - (1 - t) ** 2)) * big, y = to.y + ((some(i, 4) - 0.5) * 40 - (clip === 'smoke' ? 20 + 60 * t : (50 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.9 * t)))) * big;
    still(clip, count, clip === 'chip' ? Math.floor(age / 3 + i) % 4 : Math.min(count - 1, Math.floor(t * count)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (clip === 'chip' ? 1.1 : 0.9), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...BLADE_CROWN, draw: drawBladeCrown});
