// 潮鳴共振 of the tide-song frog (MA24, move 201). Two of its golden swirl horns come out of the floor behind it, as high as
// trees, and sound to the foe; to their beat columns of water jump out of the floor in two rows, like the bars of an equaliser,
// nearer and nearer and higher and higher; the last one shoots up behind the foe, higher than a house, and breaks over it.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The horns turn to the foe, the rows run in
// any direction (pack `tide-organ`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const TIDE_ORGAN = Object.freeze({pack: 'tide-organ', strike: 86, lands: [85, 76, 0.29], latest: 112, ticks: 168, after: 66, leave: 132});

const PLACES = {R: [[-64, -8], [24, -40]], DR: [[-78, 4], [34, -44]], D: [[-74, -22], [74, -22]], UR: [[-92, 8], [-22, -46]], U: [[-92, 4], [92, 4]]}; // the two horns, from their master
const BEAT = 9; // ticks from one beat to the next

export function drawTideOrgan(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = TIDE_ORGAN;
  if (!parts.ready(pack) || tick < 0 || since >= TIDE_ORGAN.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - TIDE_ORGAN.strike, -0.01), waits = since == null && tick >= TIDE_ORGAN.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const horns = PLACES[heading].map(([x, y]) => ({x: from.x + flip * x * size, y: from.y + y * size})), back = to.y - 20 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const {x, y} of horns) still(`horn-${heading}`, 7, 2, x, y, {layer: 'under', flip, alpha});
    still('tower', 9, blown < 0 ? 1 : 3, to.x, back, {layer: 'under', scale: big, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big, alpha});
    return true;
  }

  const beat = (tick - 34) % BEAT;
  for (const born of [36, 54, 72, 90, 108]) { // rings of sound run out from under the foe, and one from its master
    const age = tick - born; if (age >= 0 && age < 24 && blown < 0) still('wave', 6, Math.floor(age / 4), to.x, to.y, {layer: 'under', scale: big * 0.82});
  }
  if (tick >= 8 && tick < 32) still('wave', 6, Math.floor((tick - 8) / 4), from.x, from.y, {layer: 'under', scale: size * 0.9});
  if (blown >= 0 && blown < 27) still('wave', 6, Math.floor(blown / 4.5), to.x, to.y, {layer: 'under', scale: big * 1.24});

  // The horns: 0-1 come up, 2 stand, 3-4 sound on the beat, 5-6 to pieces.
  if (blown < 26) for (const [n, {x, y}] of [...horns.entries()].sort((a, b) => a[1].y - b[1].y)) {
    const age = tick - 12 - n * 5; if (age < 0) continue;
    const loud = age >= 14 && blown < 6 && beat < 5, i = age < 5 ? 0 : age < 10 ? 1 : blown >= 14 ? 5 + Math.floor((blown - 14) / 6) : loud ? 3 + Math.floor(beat / 2.5) : 2;
    still(`horn-${heading}`, 7, i, x + (age < 10 ? (tick % 4 < 2 ? 1.6 : -1.6) * size : 0), y, {layer: 'under', flip, scale: size * (loud && beat < 2.5 ? 1.05 : 1)});
  }

  // The bars: two rows that go from the horns past both sides of the foe; each jumps to the beat, a wave runs through them.
  const dx = to.x - from.x, dy = to.y - from.y, floor = Math.hypot(dx, dy / 0.6), far = Math.max(floor, 1), px = floor < 1 ? 0 : -dy / 0.6 / far, py = floor < 1 ? 0.6 : dx / far * 0.6;
  const count = Math.round(clamp(floor / (56 * size), 2, 5)), bars = [];
  for (let i = 0; i < count; i++) for (const side of [-1, 1]) {
    const k = mix(0.26, 0.94, i / (count - 1)), off = side * mix(38 * size, Math.max(80 * big, to.width * 0.5 + 38 * big), k);
    bars.push({x: from.x + dx * k + px * off, y: from.y + dy * k + py * off, i, side, k});
  }
  for (const {x, y, i, side, k} of bars.sort((a, b) => a.y - b.y)) {
    const age = tick - 34 - 26 * i / count, over = blown - (count - i) * 1.4 - 2; if (age < 0 || over >= 10) continue;
    const jump = Math.abs(Math.sin((tick - 34) * Math.PI / BEAT / 2 - i * 0.9 + (side > 0 ? 0.5 : 0))), most = (3 + 5 * k) * (y > to.y + 8 * size ? 0.5 : 1);
    const n = over >= 0 ? 8 + Math.floor(over / 5) : Math.round(clamp(most * Math.min(1, age / 7) * (0.3 + 0.7 * jump), 1, 8)) - 1;
    still('bar', 10, n, x, y, {layer: y > to.y + 2 && blown < 0 || y > from.y + 8 * size && y > to.y ? 'top' : 'under'});
  }
  // The last column: water swells behind the foe; 0-2 it shoots up, 3-4 stands, 5-8 falls down.
  if (tick >= 58 && blown < 32) {
    const i = blown < -3 ? 0 : blown < 0 ? 1 : blown < 3 ? 2 : blown < 13 ? 3 + Math.floor(blown / 3) % 2 : 5 + Math.floor((blown - 13) / 4.8), swell = blown < -3 ? 0.5 + 0.34 * smooth((tick - 58) / 22) + 0.06 * Math.abs(Math.sin((tick - 34) * Math.PI / BEAT / 2)) : blown < 3 && blown >= 0 ? 1.12 : 1.04;
    still('tower', 9, i, to.x + (waits || blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : 0), back, {layer: 'under', scale: big * swell});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.04)});

  for (let i = 0; i < 40; i++) { // drops that dance over the bars; then all of it rains down
    const early = i < 12, spot = bars[i * 5 % bars.length], age = early ? tick - 42 - i * 3.4 : blown - some(i, 1) * 10, life = early ? 20 : 28 + 24 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, x = early ? spot.x + side * 26 * t * size : to.x + side * (26 + 46 * some(i, 7) + 96 * (i * 0.382 % 1) * (1 - (1 - t) ** 1.7)) * big;
    const y = early ? spot.y - (30 + 70 * Math.sin(Math.PI * (0.2 + 0.7 * t))) * size : to.y + ((some(i, 4) - 0.4) * 46 - (80 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.22 + 0.8 * t))) * big;
    still('drop', 4, early ? i % 3 : Math.min(3, Math.floor(t * 3 + some(i, 6))), x, y, {layer: i % 4 ? 'top' : 'under', flip: side, scale: early ? size : big * 1.15});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...TIDE_ORGAN, draw: drawTideOrgan});
