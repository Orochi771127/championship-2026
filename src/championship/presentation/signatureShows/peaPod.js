// 葉角電珠 of the leaf-horn caterpillar (GR13). A sprout beside it swells into a pod half as tall again as its master, bent and
// tipped with yellow like its horn. It opens: five electric peas glow in a row. Four are shot at the foe one after the other,
// the great one in the middle comes last and goes off in leaves and lightning.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `pea-pod`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const PEA_POD = Object.freeze({pack: 'pea-pod', strike: 86, lands: [85, 80, 0.36], latest: 112, ticks: 164, after: 64, leave: 132});

const FLIGHT = 10; // ticks from the pod to the foe
const PEAS = [[-11, -56, 50], [-7, -142, 56], [-13, -77, 62], [-12, -122, 68], [-13, -98, 76]]; // where each lies in the pod, the tick it is shot; the great one last

export function drawPeaPod(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = PEA_POD;
  if (!parts.ready(pack) || tick < 0 || since >= PEA_POD.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - PEA_POD.strike, -0.01), near = size * clamp(Math.max(to.height / 100, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // It stands at its master's back, turned to the foe's side.
  const tall = size * 1.12, root = {x: from.x - flip * (from.width * 0.3 + 44 * size), y: from.y - 6 * size};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pod', 15, 9, root.x, root.y, {layer: 'under', flip, scale: tall, alpha});
    if (blown < 0) PEAS.forEach(([x, y], n) => still(n > 3 ? 'boss' : 'pea', 4, 0, root.x + flip * x * tall, root.y + y * tall, {layer: 'under', alpha})); else still('burst', 7, 3, to.x, heart, {layer: 'top', scale: near, alpha});
    return true;
  }

  // It is thrown back a little by each shot.
  const last = PEAS.reduce((kick, [, , shot], n) => { const age = tick - shot; return age >= 0 && age < 6 ? (6 - age) / 6 * (n > 3 ? 7 : 4) : kick; }, 0), back = -flip * last * size;
  if (tick >= 10 && blown < 36) { // 0-1 sprout, 2-4 swells, 5 shut, 6-8 opens, 9 open, 10-14 breaks
    const i = tick < 35 ? Math.floor((tick - 10) / 5) : tick < 38 ? 5 : tick < 50 ? 6 + Math.floor((tick - 38) / 4) : blown < 16 ? 9 : 10 + Math.floor((blown - 16) / 4);
    still('pod', 15, i, root.x + back, root.y, {layer: 'under', flip, scale: tall});
  }
  for (const n of [0, 1, 2, 3, 4]) {
    const [px, py, shot] = PEAS[n], great = n > 3, clip = great ? 'boss' : 'pea', x0 = root.x + flip * px * tall, y0 = root.y + py * tall, frame = Math.floor(tick / 3 + n * 2) % 4;
    if (tick < 43 || blown >= 0 && great || !great && tick >= shot + FLIGHT + 15) continue;
    if (tick < shot) { // lights up in its hollow, the great one swells before it goes
      still(clip, 4, frame, x0 + back, y0, {layer: 'under', flip, scale: size * smooth((tick - 42) / 7) * (great ? 0.74 + 0.42 * smooth((tick - 66) / 10) : 1.22)});
      continue;
    }
    const age = tick - shot, t = clamp(age / FLIGHT), aim = great ? 0 : (n - 1.5) * 13 * near, bow = (great ? 26 : 16 + 6 * n) * size;
    const way = q => ({x: mix(x0, to.x + aim * 0.5, q), y: mix(y0, heart + aim, q) - bow * Math.sin(Math.PI * q)});
    if (t < 1 || great) {
      const at = way(t);
      if (t < 1) for (const lag of [0.24, 0.13]) if (t > lag) { const p = way(t - lag); still('spark', 4, (frame + (lag > 0.2 ? 2 : 0)) % 4, p.x, p.y, {layer: 'top', flip, scale: size * (great ? 1.5 : 1)}); }
      still(clip, 4, frame, at.x, at.y, {layer: since == null && tick >= PEA_POD.strike ? 'under' : 'top', flip, scale: size * (great ? 1.2 : 1.22)});
    } else still('pop', 5, Math.floor((age - FLIGHT) / 3), to.x + aim * 0.5, heart + aim, {layer: 'top', flip, scale: near * 0.95});
  }
  // From the first hit on, lightning runs round the foe.
  if (tick >= PEAS[0][2] + FLIGHT && blown < 34) still('net', 6, blown < 26 ? Math.floor(tick / 3) % 4 : 4 + Math.floor((blown - 26) / 4), to.x, heart, {layer: tick % 6 < 3 ? 'top' : 'under', flip: tick % 12 < 6 ? 1 : -1, scale: near * (blown < 0 ? 0.94 : 1.12)});
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: near * (blown < 4 ? 1.55 : 1.08)});

  for (let i = 0; i < 38; i++) { // leaves when it opens, leaves and sparks from the blow, leaves from the pod as it breaks
    const kind = i < 8 ? 0 : i < 28 ? 1 : 2, age = kind === 0 ? tick - 38 - i * 1.4 : kind === 1 ? blown - some(i, 1) * 6 : blown - 16 - some(i, 1) * 10, life = kind ? 24 + 14 * some(i, 2) : 24; if (age < 0 || age >= life || !kind && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, sharp = kind === 1 && i % 2 === 0, out = (14 + (kind === 1 ? 126 : 56) * some(i, 3)) * (1 - (1 - t) ** 1.8), s = kind === 1 ? near : size;
    const x = (kind === 1 ? to.x : root.x) + (i % 4 < 2 ? 1 : -1) * out * s, y = (kind === 1 ? heart : root.y - (30 + 120 * some(i, 5)) * size) + ((some(i, 4) - 0.6) * 110 * (1 - (1 - t) ** 2) + 46 * t * t) * s;
    still(sharp ? 'spark' : 'leaf', sharp ? 4 : 6, sharp ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 3 + i) % 6, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: s});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...PEA_POD, draw: drawPeaPod});
