// 奇羽爆走 of the blue-beak bird (MA17, move 189). Wind and feathers whirl round the bird; over it they wind themselves into a
// drill as long as two of its kind, a golden beak with a thread, rings of blue and golden feathers, a yellow crest. It stands
// and turns, draws back, and drills into the foe; it bites deeper with every hit, breaks through, and only feathers are left.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The drill is drawn for every 15 degrees
// (pack `feather-drill`, scripts/vfx/specials). The first hit may come late: it turns before the foe until then.
import {clamp, layout, mix, smooth, some} from './stage.js';

export const FEATHER_DRILL = Object.freeze({pack: 'feather-drill', strike: 86, lands: [86], latest: 164, ticks: 190, after: 64, echo: 24, leave: 132});

const FLIGHT = 11, STAYS = 30, HOLD = 16; // ticks to the foe; so long it drills after the first hit, and after every later one

export function drawFeatherDrill(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = FEATHER_DRILL;
  if (!parts.ready(pack) || tick < 0 || since >= FEATHER_DRILL.after && !again.length) return false;
  const {size, heart, flip, angle} = layout(show), blown = since ?? Math.min(tick - FEATHER_DRILL.strike, -0.01), waits = since == null && tick >= FEATHER_DRILL.strike, big = size * clamp(Math.max(to.height / 112, to.width / 108) / size, 0.85, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The way of the drill on the screen, and how long half of it looks when it points that way.
  const a = angle * Math.PI / 180, vx = Math.cos(a) * flip, vy = Math.sin(a), half = 116 / Math.hypot(Math.cos(a), Math.sin(a) / 0.6) * big;
  // It stands over the bird's head, all of its beak to be seen; its point stops at the near side of the foe, and `deep` is right through.
  const edge = Math.min(to.width * 0.34, 60 * big) * Math.abs(vx) + Math.min(to.height * 0.36, 60 * big) * Math.abs(vy), deep = edge + 76 * big * (half / 116 / big) ** 0.5;
  const start = {x: from.x + vx * 14 * size, y: from.y - from.height - 40 * size - Math.max(0, vy) * (half * size / big - 6 * size)}, goal = {x: to.x - vx * (half + edge), y: heart - vy * (half + edge)};

  if (reducedMotion) for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.74, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (reducedMotion) {
    if (since >= FEATHER_DRILL.after) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    const p = blown < 0 ? start : goal; still(`drill-${angle}`, 4, 0, p.x, p.y, {layer: 'under', flip, scale: big, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big, alpha});
    return true;
  }

  // It drills for as long as hits follow one another; then `out` (0 to 1) it breaks through and falls to feathers.
  const last = again.length ? Math.min(...again) : 99, out = blown < STAYS || last < HOLD ? 0 : clamp(last < 24 ? Math.min((blown - STAYS) / 20, (last - HOLD) / 8) : (blown - STAYS) / 20);
  if (tick >= 9 && tick < 54) still('gale', 4, Math.floor(tick / 2.5) % 4, from.x, from.y + 4 * size, {layer: 'under', flip, scale: size * (tick < 40 ? 0.5 + 0.62 * smooth((tick - 9) / 16) : 1.12 - 0.5 * smooth((tick - 40) / 14))});
  if (tick >= 38 && out < 1) {
    const go = waits ? 1 : clamp((blown + FLIGHT) / FLIGHT) ** 2, grow = smooth((tick - 38) / 14), back = blown < -FLIGHT ? 26 * smooth((blown + 26) / 13) * size : 26 * size * (1 - go);
    const bite = blown < 0 ? 0 : deep * (0.72 * smooth((blown + 1) / 7) + 0.28 * smooth(blown / STAYS)), hit = Math.min(blown >= 0 ? blown : 99, last), jolt = hit < 6 ? 9 * (1 - hit / 6) : 0, far = bite + (jolt + 130 * out ** 1.4) * big, shake = go === 1 ? (tick % 4 < 2 ? 1.8 : -1.8) * big : tick % 6 < 3 ? size : -size;
    const x = mix(start.x, goal.x, go) - vx * back + vx * far - vy * shake, y = mix(start.y, goal.y, go) - vy * back + vy * far + vx * shake + (go ? 0 : 4 * Math.sin(tick / 6) * size);
    still(`drill-${angle}`, 4, out > 0.72 ? 3 : Math.floor(tick / 2) % 3, x, y, {layer: 'under', flip, scale: Math.max(0.2, mix(size, big, go) * (0.3 + 0.7 * grow) * (1 - 0.35 * out))});
    if (go === 1 && !out) for (let i = 0; i < 6; i++) { // what it bites off flies back along its sides
      const age = (tick + i * 3) % 18, t = age / 18, side = i % 2 ? 1 : -1, w = side * (18 + 52 * t) * big; still(i % 3 ? 'spark' : 'plume', i % 3 ? 4 : 8, i % 3 ? Math.min(3, Math.floor(t * 4)) : Math.floor(tick / 3) % 4 + (i ? 4 : 0), to.x - vx * (10 + 96 * t) * big - vy * w, heart - vy * (10 + 96 * t) * big + vx * w - 20 * t * big, {layer: 'top', flip: side, scale: big});
    }
  }
  for (const age of again) { // a smaller burst for each further hit
    if (age >= 20) continue;
    const k = Math.round(blown - age), turn = some(k, 1) * Math.PI * 2;
    still('burst', 7, age < 3 ? Math.floor(age / 1.5) : 2 + Math.floor((age - 3) / 3.5), to.x + Math.cos(turn) * 12 * big, heart + Math.sin(turn) * 12 * big, {layer: age < 3 ? 'under' : 'top', flip: k % 2 ? 1 : -1, scale: big * (age < 3 ? 1.1 : 0.74)});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.45 : 1.12)});

  // Feathers: they fly into the drill; they stay behind on its way; they are all that is left of it.
  for (let i = 0; i < 42; i++) {
    const kind = i < 12 ? 0 : i < 22 ? 1 : 2, k = 0.3 + (i - 12) / 14, age = [tick - 22 - i * 2.2, blown + FLIGHT * (1 - Math.sqrt(clamp(k))) - 1, blown - STAYS - 6 - some(i, 1) * 8][kind], life = [20, 34 + 18 * some(i, 2), 14 + 8 * some(i, 2)][kind];
    if (age < 0 || age >= life || kind === 0 && blown > 0 || kind === 1 && waits || kind === 2 && out === 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, turn = some(i, 3) * Math.PI * 2 + (kind ? 0 : age * 0.16), r = 104 * (1 - smooth(t)) * size;
    const x = kind === 0 ? start.x + Math.cos(turn) * r : kind === 1 ? mix(start.x, goal.x, k) + (side * 26 * some(i, 4) + 14 * Math.sin(age / 6 + i)) * size : to.x + vx * 90 * big + Math.cos(turn) * (20 + 76 * t) * big + 8 * Math.sin(age / 4 + i) * size;
    const y = kind === 0 ? start.y + Math.sin(turn) * r * 0.7 : kind === 1 ? mix(start.y, goal.y, k) + ((some(i, 5) - 0.5) * 50 + 62 * t * t) * size : heart + vy * 90 * big + (Math.sin(turn) * (16 + 56 * t) + 40 * t * t) * big;
    still('plume', 8, (Math.floor(age / 4 + i) % 4) + (i % 3 === 0 ? 4 : 0), x, y, {layer: kind === 0 || i % 4 === 0 ? 'under' : 'top', flip: side, scale: size * (1.25 - 0.4 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FEATHER_DRILL, draw: drawFeatherDrill});
