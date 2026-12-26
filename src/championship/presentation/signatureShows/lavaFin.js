// 裂顎貫角 of the split-jaw tyrant (MA21, move 195). Only the row of its glowing back fins is seen: it cuts through the floor to
// the foe like a shark, a furrow of lava behind it, and circles it. The fins dive; then the tyrant's head breaks straight up
// out of the floor, the foe between its two rows of teeth, a burning horn on its nose. It snaps and crumbles.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The fins go any way (pack `lava-fin`,
// scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const LAVA_FIN = Object.freeze({pack: 'lava-fin', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

const START = 11, FINS = [0.56, 0.84, 1, 0.86, 0.66, 0.46]; // from the first to the last
const wayOf = (dx, dy) => { const a = Math.atan2(dy / 0.6, Math.abs(dx)) * 180 / Math.PI; return a < -68 ? 'U' : a < -23 ? 'UR' : a <= 23 ? 'R' : a <= 68 ? 'DR' : 'D'; };

export function drawLavaFin(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = LAVA_FIN;
  if (!parts.ready(pack) || tick < 0 || since >= LAVA_FIN.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - LAVA_FIN.strike, -0.01), waits = since == null && tick >= LAVA_FIN.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) for (let k = 0; k < 4; k++) { const u = 0.72 - k * 0.17; still(`fin-${heading}`, 3, 1, mix(from.x, to.x, u), mix(from.y, to.y, u), {layer: 'under', flip, scale: big * FINS[k + 1], alpha}); }
    else { still('jaws', 10, 3, to.x, to.y - 180 * big, {layer: 'under', flip, alpha}); still('rim', 6, 2, to.x, to.y - 2 * big, {layer: 'top', alpha}); }
    return true;
  }

  // Its way: out of the floor before the caster, in a bow to the foe and round it, for as long as it has to wait.
  const wide = 122 * big, deep = 50 * big, sx = (from.x + flip * 20 * size - to.x) / wide, sy = (from.y + 4 * size - to.y) / deep, r0 = Math.hypot(sx, sy), a0 = Math.atan2(sy, sx);
  const path = t => {
    const k = t - 24, a = a0 + flip * (k < 0 ? 0 : k < 16 ? 0.0041 * k * k : 0.131 * (k - 8)), r = mix(r0, 1, smooth((t - START) / 32));
    return {x: to.x + Math.cos(a) * r * wide, y: to.y + Math.sin(a) * r * deep};
  };
  const now = blown < 0 ? tick : LAVA_FIN.strike, dive = waits ? 0 : clamp((blown + 7) / 7);

  for (let m = 0; m < 26; m++) { // the furrow: glows, cools, closes
    const laid = START + 3 + m * 4, age = tick - laid; if (age < 0 || age >= 38 || laid > now) continue;
    const at = path(laid); still('scar', 5, Math.min(4, Math.floor(age / 7.6)), at.x, at.y, {layer: 'under', flip: m % 2 ? 1 : -1, scale: big * (0.8 + 0.2 * some(m, 1))});
  }
  if (tick >= 60 && blown < 20) still('scar', 5, blown < 0 ? Math.floor(tick / 4) % 2 : 2 + Math.floor(blown / 7), to.x, to.y, {layer: 'under', scale: big * (1 + 0.7 * smooth((tick - 60) / 22))}); // it glows under the foe
  if (blown < 0 && tick >= START) { // the row of fins, each a step behind the one before it
    const row = []; let t = now, last = path(t), gone = 0;
    for (let k = 0; k < FINS.length; k++) {
      const goal = k * 37 * big; while (gone < goal && t > START) { t -= 0.5; const p = path(t); gone += Math.hypot(p.x - last.x, (p.y - last.y) / 0.6); last = p; }
      if (gone < goal || t <= START) break;
      const ahead = path(t + 1), behind = path(t - 1); row.push({k, x: last.x, y: last.y, dx: ahead.x - behind.x, dy: ahead.y - behind.y, up: smooth((t - START) / 7) * (1 - smooth(dive * 1.7 - k * 0.1))});
    }
    for (const f of row.sort((a, b) => a.y - b.y)) if (f.up > 0.12) still(`fin-${wayOf(f.dx, f.dy)}`, 3, Math.floor(tick / 3 + f.k) % 3, f.x, f.y, {layer: f.y > to.y + 2 ? 'top' : 'under', flip: f.dx < 0 ? -1 : 1, scale: big * FINS[f.k] * f.up});
  }

  // The fire of the blow stands behind the jaws, so that one sees them.
  if (blown >= 0 && blown < 24) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.1), to.x, heart, {layer: 'under', scale: big * 1.24});
  // 0-1 breaks out, 2-3 wide, 4 snaps, 5 shut, 6-9 crumbles.
  if (blown >= -2 && !waits && blown < 36) {
    const i = blown < 0 ? 0 : blown < 2 ? 1 : blown < 10 ? 2 + Math.floor(blown / 3) % 2 : blown < 12 ? 4 : blown < 20 ? 5 : 6 + Math.floor((blown - 20) / 4), quake = blown < 9 || i === 5 && blown < 16 ? (tick % 4 < 2 ? 2.6 : -2.6) * big : 0;
    still('jaws', 10, i, to.x + quake, to.y - (180 + (blown >= 0 && blown < 9 ? 12 * Math.exp(-blown / 3) : 0)) * big, {layer: 'under', flip});
    if (blown >= 0) still('rim', 6, blown < 3 ? 0 : blown < 7 ? 1 : blown < 22 ? 2 : Math.min(5, 3 + Math.floor((blown - 22) / 4.7)), to.x, to.y - 2 * big, {layer: 'top', flip});
  }

  for (let i = 0; i < 40; i++) { // stones and fire that the fins throw up; stones that jump under the foe; then all of it
    const kind = i < 12 ? 0 : i < 18 ? 1 : 2, age = kind === 0 ? tick - 14 - i * 5.6 : kind === 1 ? tick < 62 + (i - 12) * 2.2 ? -1 : (tick - 62 - (i - 12) * 2.2) % 18 : blown - (i % 2 ? 16 * some(i, 1) : some(i, 1) * 4), life = [18, 16, 26 + 18 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, fire = i % 3 === 0, base = kind === 0 ? path(tick - age) : to, out = 1 - (1 - t) ** 1.7;
    const x = base.x + side * (kind === 0 ? 8 + 34 * t : kind === 1 ? 30 + 44 * some(i, 3) + 14 * t : 34 + 128 * some(i, 3) * out) * big, y = base.y + ((some(i, 4) - 0.5) * (kind ? 34 : 8) - [40, 30, 60 + 130 * some(i, 5)][kind] * Math.sin(Math.PI * Math.min(1, 0.05 + t))) * big;
    still(fire ? 'flame' : 'rock', fire ? 5 : 6, fire ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 4 + i) % 6, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (kind === 2 ? 1.15 : 0.72), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...LAVA_FIN, draw: drawLavaFin});
