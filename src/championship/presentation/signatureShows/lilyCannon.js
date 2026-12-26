// 綻光焰花砲 of the flower fairy (AW47, move 439). A pink lily bud grows out of the floor behind her, higher than she is, with
// rings of gold round its neck like a gun. It bends to the foe, its petals open one by one, pollen gathers to a ball of light
// in it, and it fires: a beam of petals and fire that breaks into blossom on the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The flower is drawn from five sides and
// fires in any direction (pack `lily-cannon`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const LILY_CANNON = Object.freeze({pack: 'lily-cannon', strike: 86, lands: [85, 81, 0.11], latest: 112, ticks: 166, after: 64, leave: 132});

// Where the flower looks on the floor and how far down (degrees), and where its root stands from its mistress.
const WAYS = {R: [14, -6, -46, -8], DR: [46, -8, -52, -14], D: [84, -10, -84, -10], UR: [-36, 4, -52, 4], U: [-80, 8, -92, 6]};
const LOW = 112 * 0.96, SHOT = 78, ENDS = 17; // the root of the flower over the floor; it fires; so long after the blow it goes on

export function drawLilyCannon(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = LILY_CANNON;
  if (!parts.ready(pack) || tick < 0 || since >= LILY_CANNON.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - LILY_CANNON.strike, -0.01), waits = since == null && tick >= LILY_CANNON.strike, big = size * 1.22, blow = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const [turn, up, sx, sy] = WAYS[heading].map((v, i) => i < 2 ? v * Math.PI / 180 : v), foot = {x: from.x + flip * sx * size, y: from.y + sy * size}, neck = {x: foot.x, y: foot.y - LOW * big};
  const mouth = {x: neck.x + flip * Math.cos(turn) * Math.cos(up) * 104 * big, y: neck.y + (Math.sin(turn) * Math.cos(up) * 0.28 - Math.sin(up) * 0.96) * 104 * big};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(`lily-${heading}`, 7, blown < 0 ? 3 : 2, neck.x, neck.y, {layer: 'under', flip, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: blow, alpha});
    return true;
  }

  // The flower: it grows (4), then 0 bends to the foe, 1 half open, 2 open, 3 glows, 4 fires, 5-6 to pieces.
  const fires = blown >= SHOT - 86 && blown < ENDS && !waits;
  if (tick >= 10 && blown < 34) {
    const kick = fires ? 7 * Math.exp(-(blown + 86 - SHOT) / 5) + 1.5 : 0, breath = tick >= 60 && !fires && blown < ENDS ? 0.02 * Math.sin(tick / 3) : 0;
    const shake = tick >= 66 && !fires && blown < 0 || waits ? (tick % 4 < 2 ? 1.3 : -1.3) * size : 0, x = neck.x + shake - flip * Math.cos(turn) * kick * size, y = neck.y - Math.sin(turn) * kick * 0.4 * size;
    if (tick < 40) { const age = (tick - 10) / 7.5, i = Math.floor(age), pop = 1 + 0.12 * (1 - age % 1) * (i ? 1 : 0); still('grow', 4, Math.min(3, i), neck.x, foot.y - LOW * big * pop, {layer: 'under', flip, scale: big * pop}); }
    else still(`lily-${heading}`, 7, tick < 47 ? 0 : tick < 53 ? 1 : tick < 61 ? 2 : waits ? 3 : blown < SHOT - 86 ? 3 : blown < ENDS ? 4 : blown < ENDS + 6 ? 2 : 5 + Math.floor((blown - ENDS - 6) / 5.6), x, y, {layer: 'under', flip, scale: big * (1 + breath + (tick >= 47 && tick < 50 || tick >= 53 && tick < 56 ? 0.05 : 0))});
  }

  // The beam: petals and fire, close behind one another, from the mouth to the edge of the foe.
  const dx = to.x - mouth.x, dy = heart - mouth.y, far = Math.hypot(dx, dy) || 1, end = Math.max(0.12, 1 - 74 * blow / far), way = Math.sign(dx) || flip, lean = clamp(Math.round((Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI + 90) / 15), 0, 12);
  if (fires) {
    const count = clamp(Math.ceil(far * end / (23 * size)), 1, 18), front = clamp((blown + 86 - SHOT) / 7), tail = clamp((blown - ENDS + 7) / 7), slip = tick % 4 / 4;
    for (let n = 0; n < count; n++) { const k = (n + slip) / count; if (k > front || k < tail) continue; still('beam', 13, lean, mix(mouth.x, to.x, k * end), mix(mouth.y, heart, k * end) + 2.4 * Math.sin(tick * 1.3 + n) * size, {layer: 'top', flip: way, scale: size * (0.95 + 0.3 * k + 0.1 * Math.sin(tick + n * 2))}); }
    for (let n = 0; n < 12; n++) { // petals that whirl round it
      const k = (n * 0.083 + tick / 26) % 1, a = tick / 3 + n * 1.9; if (k > front || k < tail) continue;
      still('petal', 4, (Math.floor(tick / 3) + n) % 4, mix(mouth.x, to.x, k * end) - dy / far * Math.sin(a) * 34 * size, mix(mouth.y, heart, k * end) + dx / far * Math.sin(a) * 34 * size, {layer: Math.cos(a) > 0 ? 'top' : 'under', flip: n % 2 ? 1 : -1, scale: size});
    }
  }

  if (blown >= 0 && blown < 40) { // while the beam lasts the blossom on the foe opens and opens; then it goes
    const i = blown < 4 ? Math.floor(blown / 2) : blown < ENDS ? 2 + Math.floor((blown - 4) / 3) % 2 : 4 + Math.floor((blown - ENDS) / 7.7);
    if (i < 7) still('burst', 7, i, to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * (blown < 4 ? 1.5 : 1.06 + 0.006 * blown)});
  }

  for (let i = 0; i < 48; i++) { // pollen that is drawn in; then petals and sparks from the blow
    const early = i < 16, age = early ? tick - 50 - (i % 16) * 1.7 : blown - some(i, 1) * 18, life = early ? 14 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || early && (blown > SHOT - 86 && !waits)) continue;
    const k = age / life, side = i % 2 ? 1 : -1, a = i * 2.4, out = 1 - (1 - k) ** 2, r = 92 * (1 - smooth(k)) * size;
    if (early) still('spark', 4, i % 3, mouth.x + Math.cos(a) * r, mouth.y + Math.sin(a) * r * 0.8, {layer: 'top', scale: size * 1.2});
    else still(i % 3 ? 'petal' : 'spark', 4, i % 3 ? (Math.floor(age / 4) + i) % 4 : Math.min(3, Math.floor(k * 4)), to.x + Math.cos(a) * (54 + (30 + 90 * some(i, 4)) * out) * blow, heart + (Math.sin(a) * (50 + 66 * out) + 46 * k * k) * blow, {layer: i % 4 ? 'top' : 'under', flip: side, scale: blow * 1.25, alpha: k > 0.86 ? (1 - k) / 0.14 : 1});
  }
  if (waits) for (let n = 0; n < 6; n++) { const a = tick / 6 + n * 1.047; still('spark', 4, n % 3, mouth.x + Math.cos(a) * 52 * size, mouth.y + Math.sin(a) * 44 * size, {layer: 'top', scale: size * 1.3}); }
  return true;
}

/** She acts with her ordinary attack: nothing moves her body. */
export const show = Object.freeze({...LILY_CANNON, draw: drawLilyCannon});
