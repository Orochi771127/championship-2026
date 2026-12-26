// 鯨噴水箭 of the golden-armoured whale (AW34, move 395). The floor round the foe turns to sea; behind it comes up the giant back
// of a whale in golden armour, coral on its head, its tail in the air. It shuts its eye, draws in, and blows: a fountain goes
// up, bends over, and falls back as a rain of water arrows that stand in the floor and burst, volley after volley.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. Each later hit in `again` is an arrow of its
// own at the foe (pack `whale-spout`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const WHALE_SPOUT = Object.freeze({pack: 'whale-spout', strike: 86, lands: [86, 76, 0.21], latest: 112, ticks: 172, after: 84, echo: 22, leave: 132});

const FALL = 9, STANDS = 8, BURSTS = 9, HOLE = {x: 40, y: 150}; // ticks of an arrow; the blowhole, from the middle of the floor

export function drawWhaleSpout(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = WHALE_SPOUT;
  if (!parts.ready(pack) || tick < 0 || since >= WHALE_SPOUT.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - WHALE_SPOUT.strike, -0.01), waits = since == null && tick >= WHALE_SPOUT.strike, big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const hole = {x: to.x + flip * HOLE.x * big, y: to.y - (HOLE.y + 8) * big}; // it looks away from its master

  if (reducedMotion) {
    for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.6, alpha: 1 - age / 26});
    if (since >= WHALE_SPOUT.after) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pool', 9, 4, to.x, to.y, {layer: 'under', alpha}); still('whale', 11, 3, to.x, to.y - 138 * big, {layer: 'under', flip: -flip, alpha}); still('fountain', 8, 3, hole.x, hole.y - 34 * big, {layer: 'under', alpha});
    if (blown >= 0) for (const side of [-1, 1]) still('arrow', 7, 2, to.x + side * 62 * big, to.y + 6 * big, {layer: 'top', flip: side, alpha});
    return true;
  }

  // One arrow, `age` ticks after it struck the floor at (x, y); before that it falls.
  const arrow = (age, x, y, side, scale, layer) => {
    if (age < -FALL || age >= STANDS + BURSTS) return;
    if (age < 0) { const t = 1 + age / FALL, way = 1 - t ** 1.5; still('arrow', 7, Math.floor(tick / 2) % 2, x + (hole.x - x) * 0.3 * way - side * 14 * way * big, y - 210 * way * big, {layer, flip: side, scale}); }
    else still('arrow', 7, age < STANDS ? 2 + Math.floor(age / 2) % 2 : 4 + Math.floor((age - STANDS) / 3), x, y, {layer, flip: side, scale});
  };
  // The later hits: an arrow at its feet and a small crown of water behind it.
  for (const age of again) {
    const k = Math.round(blown - age), side = some(k, 1) > 0.5 ? 1 : -1, x = to.x + side * (22 + 34 * some(k, 2)) * big;
    if (age < 16) still('burst', 7, Math.min(6, 2 + Math.floor(age / 3.3)), to.x + side * 12 * big, heart, {layer: 'under', flip: side, scale: big * 0.72});
    arrow(age, x, to.y + (4 + 16 * some(k, 3)) * big, side, big * 1.05, 'top');
  }
  if (since >= WHALE_SPOUT.after) return true;

  if (tick >= 8 && blown < 82) still('pool', 9, tick < 24 ? Math.floor((tick - 8) / 5.4) : blown < 66 ? 3 + Math.floor(tick / 6) % 3 : 6 + Math.floor((blown - 66) / 5.4), to.x, to.y + 4 * big, {layer: 'under', scale: big * 1.08});
  // The whale: 0-2 comes up, 3-4 breathes, 5 draws in, 6-7 blows, 8-10 dives.
  if (tick >= 20 && blown < 74) {
    const i = tick < 38 ? Math.floor((tick - 20) / 6) : tick < 54 ? 3 + Math.floor(tick / 8) % 2 : tick < 63 ? 5 : blown < 56 ? 6 + Math.floor(tick / 6) % 2 : 8 + Math.floor((blown - 56) / 6);
    const shake = tick >= 56 && tick < 63 || blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0;
    still('whale', 11, i, to.x + shake, to.y - 138 * big, {layer: 'under', flip: -flip});
  }
  // The fountain: 0-1 bubbles up, 2-4 stands, 5-7 falls in.
  if (tick >= 63 && blown < 66) still('fountain', 8, tick < 70 ? Math.floor((tick - 63) / 3.5) : blown < 50 ? 2 + Math.floor(tick / 4) % 3 : 5 + Math.floor((blown - 50) / 5.4), hole.x, hole.y - 34 * big, {layer: 'under', flip, scale: big * (tick < 70 ? 1 : 1.04)});

  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * 1.15});
  // The rain: the first volley strikes all at once, the great arrow at the foe; then it goes on all round it.
  for (let i = 0; i < 24; i++) {
    const first = i < 5, side = i % 2 ? 1 : -1, lands = first ? 0 : 3 + (i - 5) * 3.1, age = waits && first ? -FALL * (0.72 + 0.1 * Math.sin(tick / 5 + i)) : blown - lands;
    const far = first ? [0, 78, 64, 126, 118][i] : 52 + 98 * some(i, 1), deep = first ? [10, 14, -12, 0, 20][i] : -26 + 56 * some(i, 2);
    arrow(age, to.x + side * far * big, to.y + deep * big, side, big * (i ? 0.92 + 0.3 * some(i, 3) : 1.6), i === 0 && age >= 2 || deep < 0 ? 'under' : 'top');
  }

  for (let i = 0; i < 40; i++) { // foam as it comes up; drops from the fountain; spray of the blow
    const kind = i < 12 ? 0 : i < 24 ? 1 : 2, age = kind === 0 ? tick - 20 - i * 1.6 : kind === 1 ? (tick - 66 - (i - 12) * 2) % 24 : blown - some(i, 1) * 6, life = [22, 22, 24 + 14 * some(i, 2)][kind]; if (age < 0 || age >= life || kind === 0 && blown > 0 || kind === 1 && (tick < 66 + (i - 12) * 2 || blown > 46)) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.7, puff = i % 3 === 0;
    const x = kind === 1 ? hole.x + side * (20 + 120 * some(i, 3)) * mix(0.3, 1, t) * big : to.x + side * (kind ? 30 + 130 * some(i, 3) * out : 70 + 90 * some(i, 3) + 14 * t) * big;
    const y = kind === 1 ? hole.y - (130 * Math.sin(Math.PI * (0.35 + 0.65 * smooth(t)))) * big : to.y + ((some(i, 4) - 0.5) * 44 - (kind ? 50 + 90 * some(i, 5) : 46 * some(i, 5) + 12) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t))) * big;
    still(puff ? 'foam' : 'drop', 4, Math.min(3, Math.floor(t * 4)), x, y, {layer: kind === 1 || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (puff ? 0.9 : 1.2)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...WHALE_SPOUT, draw: drawWhaleSpout});
