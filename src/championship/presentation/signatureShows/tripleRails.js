// 熔角刺 of the lava rhino (AW21, move 367). Three furrows full of lava run from it to the foe, one straight and two in a bow, the
// point of a horn before each. Where they end three giant horns of black rock with golden points break out of the floor, left,
// right and behind; their seams glow, and they close over the foe like the legs of a tripod.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The furrows run in any direction (pack
// `triple-rails`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const TRIPLE_RAILS = Object.freeze({pack: 'triple-rails', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const RUN = 10, THERE = 46; // the furrows start; the first is at the foe
// The horns: which picture, where its foot is, which way it leans, when it comes. The bows end left and right, the straight one behind.
const HORNS = [['back', 0, -44, 1, 8], ['side', -126, 12, 1, 0], ['side', 126, 12, -1, 4]];

export function drawTripleRails(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = TRIPLE_RAILS;
  if (!parts.ready(pack) || tick < 0 || since >= TRIPLE_RAILS.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - TRIPLE_RAILS.strike, -0.01), waits = since == null && tick >= TRIPLE_RAILS.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  // Three ways over the floor: bent lines from the caster to the foot of each horn. The two bows swing out to different sides.
  const dx = to.x - from.x, dy = (to.y - from.y) / 0.6, floor = Math.hypot(dx, dy) || 1, bow = clamp(floor * 0.4, 30 * size, 130 * size), left = dx * 20 + dy * 126 >= 0 ? 1 : -1;
  const ways = HORNS.map(([, x, y], n) => {
    const side = n === 0 ? 0 : n === 1 ? left : -left, end = {x: to.x + x * big, y: to.y + y * big}, mid = {x: (from.x + end.x) / 2 - dy / floor * bow * side, y: (from.y + end.y) / 2 + dx / floor * bow * side * 0.6};
    const at = k => ({x: from.x * (1 - k) ** 2 + 2 * mid.x * k * (1 - k) + end.x * k * k, y: from.y * (1 - k) ** 2 + 2 * mid.y * k * (1 - k) + end.y * k * k});
    let long = 0; for (let i = 0; i < 8; i++) { const a = at(i / 8), b = at((i + 1) / 8); long += Math.hypot(b.x - a.x, (b.y - a.y) / 0.6); }
    return {at, count: Math.round(clamp(long / (58 * size), 2, 9))};
  });
  const rail = (n, i, clip, look) => { // one piece, laid along its way
    const {at, count} = ways[n], a = at(i / count), b = at((i + 1) / count), long = Math.hypot(b.x - a.x, (b.y - a.y) / 0.6); if (long < 3 * size) return;
    const turn = ((Math.round(Math.atan2((b.y - a.y) / 0.6, b.x - a.x) * 12 / Math.PI) % 12) + 12) % 12;
    still(clip, 12, turn, (a.x + b.x) / 2, (a.y + b.y) / 2, {layer: 'under', scale: clamp(long / 70, 0.62 * size, 1.15 * size), ...look});
  };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (let n = 0; n < 3; n++) for (let i = 0; i < ways[n].count && i < 6; i++) rail(n, i, 'rail', {alpha});
    for (const [kind, x, y, flip] of HORNS) still(`horn-${kind}`, 10, blown < 0 ? 3 : 7, to.x + x * big, to.y + y * big, {layer: 'under', flip, alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  for (let n = 0; n < 3; n++) { // the furrows glow while the horns stand, go dark from the caster on, and break up
    const {at, count} = ways[n], arrive = THERE + HORNS[n][4], head = clamp((tick - RUN) / (arrive - RUN)) ** 1.25;
    for (let i = 0; i < count; i++) {
      if (head * count < i + 0.35) break;
      const gone = blown - 8 - i / count * 16; if (gone >= 18) continue;
      rail(n, i, gone >= 11 ? 'scar' : gone >= 0 || (tick + i * 3 + n * 5) % 17 < 2 ? 'cold' : 'rail', {});
    }
    if (tick >= RUN && tick < arrive) { const p = at(head); still('plough', 3, Math.floor(tick / 3) % 3, p.x, p.y - 2 * Math.abs(Math.sin(tick / 2)) * size, {layer: 'under', flip: dx < 0 ? -1 : 1, scale: size * 1.05}); }
  }
  if (blown >= 0 && blown < 4) still('burst', 7, Math.floor(blown / 2), to.x, heart - 6 * big, {layer: 'under', scale: big * 1.5}); // behind the horns, so that they are seen to strike
  // The horns: 0-1 breaks out, 2 stands, 3-4 its seams glow, 5 leans in, 6 strikes, 7 stays, 8-9 crumbles.
  for (const [kind, x, y, flip, late] of HORNS) {
    const age = tick - THERE - late, end = blown - 26 - late; if (age < 0 || end >= 14) continue;
    const i = age < 3 ? 0 : age < 6 ? 1 : age < 13 ? 2 : waits ? 3 + Math.floor(tick / 5) % 2 : blown < -12 ? 3 : blown < -4 ? 3 + Math.floor(tick / 3) % 2 : blown < -1 ? 5 : blown < 9 ? 6 : end < 0 ? 7 : 8 + Math.floor(end / 7);
    const shake = age < 9 || i === 4 || blown >= 0 && blown < 7 ? (tick % 4 < 2 ? 1.7 : -1.7) * big : 0, pop = age >= 6 && age < 10 ? 1.05 : 1;
    still(`horn-${kind}`, 10, i, to.x + x * big + shake, to.y + y * big, {layer: 'under', flip, scale: big * pop});
  }
  if (blown >= 4 && blown < 28) still('burst', 7, 2 + Math.floor((blown - 4) / 4.9), to.x, heart - 6 * big, {layer: 'top', scale: big * 1.04});

  for (let i = 0; i < 46; i++) { // sparks from the furrows; rocks where the horns break out; then splinters of all of it
    const kind = i < 9 ? 0 : i < 21 ? 1 : 2, n = i % 3, born = kind === 0 ? RUN + 4 + i * 3.4 : THERE + HORNS[n][4] + some(i, 1) * 3, age = kind < 2 ? tick - born : blown - some(i, 1) * 7, life = [15, 22, 28 + 24 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 2) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.8, stone = kind && i % 4 < 2, [, hx, hy] = HORNS[n];
    let x, y;
    if (kind === 0) { const p = ways[n].at(clamp((born - 2 - RUN) / (THERE + HORNS[n][4] - RUN)) ** 1.25); x = p.x + side * (8 + 26 * t) * size; y = p.y - (6 + 48 * Math.sin(Math.PI * t * 0.85)) * size; }
    else if (kind === 1) { x = to.x + (hx + side * (26 + 56 * some(i, 3) * out)) * big; y = to.y + (hy - (40 + 70 * some(i, 4)) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t))) * big; }
    else { const a = i * 2.4; x = to.x + Math.cos(a) * (44 + 124 * out * (0.4 + 0.6 * some(i, 5))) * big; y = to.y + ((some(i, 4) - 0.5) * 50 - (60 + 120 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t))) * big; }
    still(stone ? 'rock' : 'ember', 4, stone ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: kind < 2 || i % 3 === 0 ? 'under' : 'top', flip: side, scale: (kind ? big : size) * (stone ? 0.8 + 0.5 * some(i, 7) : 1.3)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...TRIPLE_RAILS, draw: drawTripleRails});
