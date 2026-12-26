// 星塵衝撞 of the stardust pig (GR39, move 597). A runway of star dust with stars for lamps lights up from it to the foe; over
// it a comet grows with the head of a giant boar, tusks before and a tail of its own colours behind, and charges down the
// runway into the foe. A piece of a galaxy stays behind the foe, turns, and is scattered.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The comet is drawn from five sides and
// faces the foe (pack `comet-boar`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const COMET_BOAR = Object.freeze({pack: 'comet-boar', strike: 86, latest: 112, ticks: 170, after: 68, leave: 132});

const GO = 63; // it charges

export function drawCometBoar(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = COMET_BOAR;
  if (!parts.ready(pack) || tick < 0 || since >= COMET_BOAR.after) return false;
  const {size, chest, heart, flip, ux, uy, heading} = layout(show), blown = since ?? Math.min(tick - COMET_BOAR.strike, -0.01), big = size, blow = size * clamp(Math.max(to.height / 104, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const head = {x: to.x - ux * 46 * blow, y: heart - uy * 34 * blow}, home = {x: from.x + flip * 14 * Math.abs(ux) * size, y: chest - 62 * size};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (let i = 0; i < 5; i++) still('dust', 8, 3, mix(from.x, to.x, i / 4), mix(from.y, to.y, i / 4), {layer: 'under', alpha});
    if (blown < 0) still(`boar-${heading}`, 5, 0, home.x, home.y, {layer: 'under', flip, alpha}); else still('galaxy', 10, 3, to.x, heart, {layer: 'under', scale: blow * 0.9, alpha});
    return true;
  }

  // The runway: patches of dust, and a star on each side of every second one. It goes out behind the comet.
  const dx = to.x - from.x, dy = to.y - from.y, floor = Math.hypot(dx, dy / 0.6) || 1, count = Math.round(clamp(floor / (34 * size), 4, 13)), run = clamp((tick - GO) / (COMET_BOAR.strike - GO)) ** 1.7;
  for (let i = 0; i <= count; i++) {
    const k = i / count, born = 10 + 30 * k, age = tick - born; if (age < 0) continue;
    const past = blown >= 0 ? blown + (1 - k) * 12 - 2 : run > k ? (run - k) * 12 : -1, j = past >= 0 ? 5 + Math.floor(past / 6) : age < 9 ? Math.floor(age / 3) : 3 + Math.floor(tick / 7 + i) % 2, x = from.x + dx * k, y = from.y + dy * k;
    if (j < 8) still('dust', 8, j, x, y + 2 * size, {layer: 'under', flip: i % 2 ? 1 : -1, scale: size * 1.08});
    if (i % 2 || i === count) continue;
    const lamp = past >= 0 ? 4 + Math.floor(past / 5) : age < 6 ? Math.floor(age / 3) : 2 + Math.floor(tick / 6 + i) % 2;
    if (lamp < 6) for (const side of [-1, 1]) { const px = x - side * dy / 0.6 / floor * 46 * size, py = y + side * dx / floor * 46 * 0.6 * size; still('lamp', 6, lamp, px, py, {layer: 'under', scale: size * 1.05}); }
  }

  // The comet: grows over it, draws back, charges; 0-2 burns, 3-4 goes to pieces.
  if (tick >= 38 && blown < 11) {
    const grow = smooth((tick - 38) / 16), back = blown < 0 ? 22 * size * smooth((tick - 54) / 10) * (1 - run) : 0, push = blown < 0 ? (tick >= COMET_BOAR.strike ? Math.sin(tick * 1.3) * 4 * big : 0) : 26 * blow * (1 - 1 / (1 + blown * 0.4));
    const shake = tick > 54 && tick < GO ? (tick % 4 < 2 ? 1.6 : -1.6) * size : 0, x = mix(home.x, head.x, run) - ux * back + ux * push + shake, y = mix(home.y, head.y, run) - uy * back * 0.7 + uy * push;
    const front = run > 0.12 && run < 0.8 && uy > -0.35;
    still(`boar-${heading}`, 5, blown < 3 ? Math.floor(tick / 3) % 3 : 3 + Math.floor((blown - 3) / 4), x, y, {layer: front ? 'top' : 'under', flip, scale: big * (0.3 + 0.7 * grow) * mix(1, 1.12 * blow / size, run) * (blown >= 0 ? 1.08 : 1)});
  }
  if (blown >= 3 && blown < 60) still('galaxy', 10, blown < 9 ? Math.floor((blown - 3) / 3) : blown < 33 ? 2 + Math.floor((blown - 9) / 6) : 6 + Math.floor((blown - 33) / 6.8), to.x, heart, {layer: 'under', flip, scale: blow * 0.98});
  if (blown >= 0 && blown < 26) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * 1.05});

  for (let i = 0; i < 40; i++) { // dust drawn in to the comet; what it loses on the way; then stars over the field
    const kind = i < 10 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 34 - i * 2.4 : kind === 1 ? tick - GO - 5 - (i - 10) * 1.5 : blown - 1 - some(i, 1) * 9, life = [16, 20, 30 + 24 * some(i, 2)][kind]; if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, i4 = Math.min(3, Math.floor((kind ? t : 1 - t) * 4)), clip = i % 3 ? 'star' : 'glint';
    if (kind === 0) still(clip, 4, i4, home.x + Math.cos(a) * 118 * (1 - t) * size, home.y + Math.sin(a) * 84 * (1 - t) * size, {layer: i % 2 ? 'top' : 'under', scale: size});
    else if (kind === 1) { const k = clamp((5 + (i - 10) * 1.5) / 20) ** 1.7; still(clip, 4, i4, mix(home.x, head.x, k) - uy * side * (40 + 40 * t) * size, mix(home.y, head.y, k) + ux * side * (40 + 30 * t) * size + 14 * t * size, {layer: 'under', scale: size * 1.2}); }
    else still(clip, 4, i4, to.x + (Math.cos(a) * (36 + (60 + 90 * some(i, 4)) * (1 - (1 - t) ** 2))) * blow, heart + (Math.sin(a) * (30 + 74 * (1 - (1 - t) ** 2)) + 30 * t * t) * blow, {layer: i % 3 ? 'top' : 'under', scale: blow * 1.3});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...COMET_BOAR, draw: drawCometBoar});
