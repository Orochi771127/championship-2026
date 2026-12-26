// 森核藤彈 of the forest-core tree spirit (MA07, move 165). The floor splits on both sides of the foe and glows green; out of each
// crack grows a giant hand of twisted roots, a ruff of leaves round its wrist and a green heart in its palm. They spread their
// fingers, lean back, and clap together round the foe; a storm of leaves whirls up and the hands fall to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `root-hands`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const ROOT_HANDS = Object.freeze({pack: 'root-hands', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

export function drawRootHands(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ROOT_HANDS;
  if (!parts.ready(pack) || tick < 0 || since >= ROOT_HANDS.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - ROOT_HANDS.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const wide = Math.max(100 * big, to.width * 0.5 + 54 * big);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const side of [-1, 1]) { still('crack', 7, 3, to.x + side * wide, to.y, {layer: 'under', alpha}); still(side < 0 ? 'hand-l' : 'hand-r', 12, blown < 0 ? 3 : 7, to.x + side * wide, to.y - 8 * big, {layer: 'under', alpha}); }
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  const bang = blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 2.4 : -2.4) * (1 - blown / 9) * big : 0;
  for (const side of [-1, 1]) { // the caster's side first
    const late = side === flip ? 6 : 0, crack = tick - 10 - late, age = tick - 26 - late, x = to.x + side * wide;
    if (crack >= 0 && blown < 34) still('crack', 7, crack < 12 ? Math.floor(crack / 4) : blown < 22 ? 2 + Math.floor(tick / 5) % 3 : 5 + Math.floor((blown - 22) / 6), x, to.y + 2 * big, {layer: 'under', flip: side});
    if (age < 0 || blown >= 32) continue;
    // 0-2 grows, 3-4 plays with its fingers, 5 leans back, 6 swings, 7 has clapped, 8-11 to pieces.
    const i = age < 15 ? Math.floor(age / 5) : blown < -15 ? 3 + Math.floor((tick + late) / 7) % 2 : blown < -3 ? 5 : blown < -0.02 ? 6 : since == null ? 5 : blown < 14 ? 7 : 8 + Math.floor((blown - 14) / 4.5);
    const shake = age < 15 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : i === 5 ? (tick % 4 < 2 ? 1 : -1) * big : 0, in_ = blown < -3 || since == null ? -8 * smooth((tick - 71) / 9) : blown < 0 ? 4 : 10;
    still(side < 0 ? 'hand-l' : 'hand-r', 12, i, x - side * in_ * big + shake + side * bang, to.y - 8 * big, {layer: 'under', scale: big * (i === 7 && blown < 4 ? 1.1 : 1.04)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.35 : 1.12)});

  for (let i = 0; i < 46; i++) { // earth from the cracks, leaves that fall from the hands; then the storm of leaves
    const kind = i < 10 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 14 - i * 2.6 : kind === 1 ? tick - 44 - (i - 10) * 4 : blown - some(i, 1) * 8, life = kind === 2 ? 34 + 20 * some(i, 2) : kind ? 34 : 22; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = kind === 0 && i % 3 || kind === 2 && i % 5 === 0 ? 'splinter' : i % 7 === 3 ? 'blossom' : 'leaf', count = clip === 'leaf' ? 6 : 4;
    let x = side * (wide / big + (some(i, 3) - 0.5) * 70), y = 0;
    if (kind === 0) { x += side * 22 * t * (some(i, 6) - 0.5); y = -(26 + 44 * some(i, 5)) * Math.sin(Math.PI * (0.1 + 0.86 * t)); }
    else if (kind === 1) { x += 10 * Math.sin(age / 5 + i); y = -110 + 40 * some(i, 5) + 84 * t; }
    else { const turn = some(i, 3) * Math.PI * 2 + age * 0.085, far = 50 + 100 * some(i, 4) * (1 - (1 - t) ** 1.8) + 14 * t; x = Math.cos(turn) * far; y = -40 + Math.sin(turn) * far * 0.42 - (100 * some(i, 5) + 40) * t; }
    still(clip, count, clip === 'blossom' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % count, to.x + x * big, to.y + y * big, {layer: kind === 2 ? (Math.sin(some(i, 3) * Math.PI * 2 + age * 0.085) > 0 ? 'top' : 'under') : i % 3 ? 'top' : 'under', flip: side, scale: big * (kind === 2 ? 1.25 - 0.4 * t : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...ROOT_HANDS, draw: drawRootHands});
