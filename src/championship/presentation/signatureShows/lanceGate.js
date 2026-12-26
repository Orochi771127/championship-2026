// 女武神裁 of the holy-blade maiden (MA40, move 225). Her shield rises behind her as a gate as tall as a house, navy doors with
// a golden star in a golden rim. It spreads ice-blue wings, the doors open on white light, the point of a giant lance comes
// out of it; the lance thrusts through the foe, is drawn back, and the gate shuts and goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The gate turns to the foe and the lance
// goes any way (pack `lance-gate`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const LANCE_GATE = Object.freeze({pack: 'lance-gate', strike: 86, latest: 112, ticks: 170, after: 68, leave: 132});

const LONG = 172; // from the lance's middle to its point

export function drawLanceGate(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = LANCE_GATE;
  if (!parts.ready(pack) || tick < 0 || since >= LANCE_GATE.after) return false;
  const {size, heart, flip, ux} = layout(show), blown = since ?? Math.min(tick - LANCE_GATE.strike, -0.01), waits = since == null && tick >= LANCE_GATE.strike, big = size * 1.04, blow = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // It stands behind her; where the foe is straight away from the viewer, beside her.
  const up = to.y < from.y - Math.abs(to.x - from.x) * 0.8, x = from.x - flip * (up ? 118 : 70 * Math.abs(ux)) * size, y = from.y - (up ? -6 : 46 - 12 * Math.abs(ux)) * size;
  const slope = Math.atan2((to.y - y) / 0.6, Math.abs(to.x - x)) * 180 / Math.PI, way = up || slope < -14 ? 'UR' : slope < 36 ? 'R' : slope < 74 ? 'DR' : 'D', gate = `gate-${way}`, stand = y - 120 * big;
  const door = {x, y: y - 104 * big}, dx = to.x - door.x, dy = heart - door.y, far = Math.hypot(dx, dy) || 1, vx = dx / far, vy = dy / far, turn = clamp(Math.round(Math.atan2(vy, Math.abs(vx)) * 12 / Math.PI), -6, 6) + 6, face = dx < 0 ? -1 : 1;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(gate, 9, 5, x, stand, {layer: 'under', flip, alpha});
    if (blown < 0) still('tip', 13, turn, door.x + vx * 20 * big, door.y + vy * 20 * big, {layer: 'under', flip: face, alpha});
    else { still('lance', 13, turn, to.x - vx * 68 * big, heart - vy * 68 * big, {layer: 'under', flip: face, alpha}); still('burst', 6, 2, to.x, heart, {layer: 'top', scale: blow, alpha}); }
    return true;
  }

  // 0 out of the ground, 1 stands, 2-3 its wings, 4-5 its doors, 6 shut, 7-8 to pieces.
  if (tick >= 14 && blown < 42) {
    const i = tick < 22 ? 0 : tick < 30 ? 1 : tick < 35 ? 2 : tick < 46 ? 3 : tick < 51 ? 4 : blown < 21 ? 5 : blown < 24 ? 4 : blown < 31 ? 6 : 7 + Math.floor((blown - 31) / 5.5);
    const shake = tick < 22 || blown >= 24 && blown < 28 ? (tick % 4 < 2 ? 2 : -2) * big : 0, kick = blown >= -5 && blown < 8 && !waits ? -7 * Math.exp(-Math.max(0, blown) / 4) : 0;
    still(gate, 9, i, x + shake + vx * kick * big, stand + (tick < 22 ? 14 * (1 - (tick - 14) / 8) : i === 3 || i === 5 ? 2.4 * Math.sin(tick / 6) : 0) * big, {layer: 'under', flip});
  }
  // The lance: its point comes out of the light and waits; then it goes through the foe, whole as soon as its rear end is out, and is drawn back.
  const goal = far + 104 * big - LONG * big, start = 26 * big, dash = blown < 0 ? smooth((blown + 6) / 6) : blown < 9 ? 1 + 0.03 * Math.min(1, blown / 4) : 1 - smooth((blown - 9) / 10);
  if (tick >= 52 && (waits || blown < -6)) { const out = mix(-30, 14, smooth((tick - 52) / 12)) - 12 * smooth((blown + 16) / 9) + (waits || tick > 66 ? 1.6 * Math.sin(tick / 2.2) : 0); still('tip', 13, turn, door.x + vx * out * big, door.y + vy * out * big, {layer: 'under', flip: face, scale: big * (tick < 57 ? 0.7 : 1)}); }
  else if (blown >= -6 && blown < 17 && !waits) {
    const at = mix(start, Math.max(goal, start), dash), px = door.x + vx * at, py = door.y + vy * at;
    still(at > 138 * big ? 'lance' : 'tip', 13, turn, px, py, {layer: blown > -4 && blown < 0 ? 'top' : 'under', flip: face});
  } else if (blown >= 17 && blown < 21) still('tip', 13, turn, door.x - vx * 10 * big, door.y - vy * 10 * big, {layer: 'under', flip: face, scale: big * 0.75});
  if (blown >= 0 && blown < 28) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 6.1), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * 1.06});

  for (let i = 0; i < 42; i++) { // light drawn to the doors, feathers of the wings; then light and feathers from the foe and the gate
    const kind = i < 12 ? 0 : i < 18 ? 1 : i < 34 ? 2 : 3, age = kind === 0 ? (tick < 48 + i * 1.7 ? -1 : (tick - 48 - i * 1.7) % 21) : kind === 1 ? tick - 32 - (i - 12) * 5 : blown - (kind === 3 ? 31 : 0) - some(i, 1) * 8, life = [15, 32, 24 + 20 * some(i, 2), 20 + 6 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > (kind ? 10 : -7) && !waits) continue;
    const t = age / life, side = some(i, 7) < 0.5 ? 1 : -1, a = some(i, 3) * Math.PI * 2, plume = kind === 1 || kind > 1 && i % 2 === 0, out = 1 - (1 - t) ** 1.8;
    let px, py; if (kind === 0) { px = door.x + Math.cos(a) * 130 * (1 - t) * big; py = door.y + Math.sin(a) * 110 * (1 - t) * big; }
    else if (kind === 1) { px = x + (side * (56 + 60 * some(i, 4)) + 12 * Math.sin(age / 6 + i)) * big; py = y - (170 - 40 * some(i, 5) - 70 * t) * big; }
    else { const base = kind === 2 ? {x: to.x, y: heart} : {x, y: y - 100 * big}; px = base.x + Math.cos(a) * (34 + 110 * some(i, 4) * out) * blow; py = base.y + (Math.sin(a) * (30 + 90 * some(i, 5) * out) + (plume ? 60 * t * t : -10 * t)) * blow; }
    still(plume ? 'feather' : 'glint', 3, plume ? Math.floor(age / 6 + i) % 3 : Math.min(2, Math.floor(t * 3)), px, py, {layer: kind < 2 || i % 3 === 0 ? 'under' : 'top', flip: side, scale: big * [1, 0.9, 1.25, 1.1][kind], alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...LANCE_GATE, draw: drawLanceGate});
