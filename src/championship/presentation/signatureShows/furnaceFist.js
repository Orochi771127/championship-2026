// 炎靈核爆拳 of the flame-core spirit (MA54, move 255). An arched stove door of black iron with brass trim comes out of the fire in
// the air behind the caster. Something knocks at it from inside; it flies open, it blazes, and a giant fist of furnace iron,
// as big as the foe, shoots out on a tail of flame and strikes white-hot.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. Door and fist turn to the foe (pack
// `furnace-fist`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const FURNACE_FIST = Object.freeze({pack: 'furnace-fist', strike: 86, latest: 112, ticks: 164, after: 64, leave: 132});

const OPENS = 55, LAUNCH = 74; // the door flies open; the fist leaves it

export function drawFurnaceFist(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FURNACE_FIST;
  if (!parts.ready(pack) || tick < 0 || since >= FURNACE_FIST.after) return false;
  const {size, heart, flip, ux} = layout(show), blown = since ?? Math.min(tick - FURNACE_FIST.strike, -0.01), waits = since == null && tick >= FURNACE_FIST.strike, blow = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The door hangs behind him; where the foe is straight away from the viewer, beside him, and is seen from behind.
  const up = to.y < from.y - Math.abs(to.x - from.x) * 0.8, x = from.x - flip * (up ? 116 : 78 * Math.abs(ux)) * size, y = from.y - (up ? 88 : 172 - 54 * Math.abs(ux)) * size + (reducedMotion ? 0 : 3 * Math.sin(tick / 9) * size);
  const slope = Math.atan2((to.y - from.y) / 0.6, Math.abs(to.x - x)) * 180 / Math.PI, way = slope < -66 ? 'U' : slope < -22 ? 'UR' : slope < 23 ? 'R' : slope < 68 ? 'DR' : 'D', away = way[0] === 'U';
  // The fist stops before the foe, so that that is still seen.
  const dx = to.x - x, dy = heart - y, far = Math.hypot(dx, dy) || 1, stop = {x: to.x - dx / far * 62 * blow, y: heart - dy / far * (away ? 40 : 54) * blow};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(`door-${way}`, 6, 3, x, y, {layer: 'under', flip, alpha}); still(`fist-${way}`, 5, blown < 0 ? 0 : 2, blown < 0 ? x : stop.x, blown < 0 ? y : stop.y, {layer: 'under', flip, scale: blown < 0 ? size * 0.7 : blow, alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: blow, alpha});
    return true;
  }

  // 0 shut, 1 ajar, 2 open, 3 it blazes, 4-5 to pieces. It is knocked at three times.
  const knock = [38, 45, 51].reduce((most, at) => tick >= at && tick < at + 5 ? 1 - (tick - at) / 5 : most, 0), leafs = tick < OPENS ? knock > 0.5 ? 1 : 0 : tick < OPENS + 4 ? 1 : tick < OPENS + 9 ? 2 : blown < 12 ? 3 : 4 + Math.floor((blown - 12) / 7);
  const frame = () => {
    if (tick < 16 || leafs > 5) return;
    const age = tick - 16, pop = age < 12 ? 1.16 * Math.sin(Math.min(1, age / 8) * Math.PI / 2) - 0.16 * smooth((age - 6) / 6) : 1, kick = tick >= LAUNCH && !waits ? 14 * Math.exp(-(tick - LAUNCH) / 5) : 0, shake = (knock > 0 || tick > 62 && tick < LAUNCH || waits) ? (tick % 4 < 2 ? 1.8 : -1.8) * size : 0;
    still(`door-${way}`, 6, leafs, x + shake - flip * kick * Math.abs(ux) * size, y + (away ? 1 : -1) * kick * (1 - Math.abs(ux)) * size, {layer: 'under', flip, scale: size * Math.max(0.15, pop) * (1 + 0.07 * knock)});
    if (leafs < 4 && age > 6) still('flame', 5, 1 + Math.floor(tick / 4) % 3, x + shake, y - 122 * size, {layer: 'under', flip: tick % 14 < 7 ? 1 : -1, scale: size * (0.8 + 0.6 * knock + (leafs === 3 ? 0.5 : 0))});
  };
  const t = waits ? 0.5 + 0.03 * Math.sin(tick / 3) : tick < LAUNCH ? 0 : clamp((blown + 86 - LAUNCH) / (86 - LAUNCH)) ** 1.5;
  const path = k => ({x: mix(x, stop.x, k), y: mix(y + 6 * size, stop.y, k) - 26 * size * Math.sin(Math.PI * k)}), hand = path(t);
  const arm = () => {
    if (tick < OPENS + 6 || blown >= 24) return;
    const come = smooth((tick - OPENS - 6) / 12), back = tick < LAUNCH ? 8 * smooth((tick - 68) / 6) : 0, push = blown >= 0 ? 16 * (1 - Math.exp(-blown / 3)) * blow : 0, i = blown < -2 ? Math.floor(tick / 3) % 2 : blown < 10 ? 2 : 3 + Math.floor((blown - 10) / 7);
    const shake = waits || blown >= 0 && blown < 6 ? (tick % 4 < 2 ? 2 : -2) * size : 0;
    still(`fist-${way}`, 5, i, hand.x + (push - back * size) * dx / far + shake, hand.y + (push - back * size) * dy / far, {layer: blown >= 1 || !away && t > 0.8 || tick < LAUNCH ? 'under' : 'top', flip, scale: mix(size * mix(0.3, 0.72, come), blow * 1.12, clamp(t * 1.5)) * (blown >= 0 && blown < 4 ? 1.08 : 1)});
  };
  if (away) { arm(); frame(); } else frame();
  if (tick >= LAUNCH && blown < 8) for (let n = 0; n < 9; n++) { // the fire it leaves in the air
    const k = (n + 0.5) / 9, age = tick - LAUNCH - k ** (1 / 1.5) * (86 - LAUNCH) - 1; if (age < 0 || age >= 15 || k > t) continue;
    const p = path(k); still('flame', 5, Math.min(4, 1 + Math.floor(age / 4)), p.x + (some(n, 1) - 0.5) * 34 * size, p.y + (12 + (some(n, 2) - 0.5) * 34) * size, {layer: 'under', flip: n % 2 ? 1 : -1, scale: size * (1.1 + 0.4 * some(n, 3))});
  }
  if (!away) arm();

  if (tick >= 6 && tick < 26) for (let n = 0; n < 12; n++) { // fire that runs round where the door will be
    const age = tick - 6 - n * 1.1; if (age < 0 || age >= 13) continue;
    const a = -Math.PI / 2 + n / 12 * Math.PI * 2; still('flame', 5, Math.min(4, Math.floor(age / 2.6)), x + Math.cos(a) * 56 * Math.max(0.4, Math.abs(ux) < 0.5 || up ? 1 : 0.72) * size, y + (Math.sin(a) * 78 + 10) * size, {layer: 'under', flip: n % 2 ? 1 : -1, scale: size * 0.85});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * 1.14});

  for (let i = 0; i < 46; i++) { // embers out of the cracks at each knock and out of the open door; then iron and embers from the blow
    const kind = i < 12 ? 0 : i < 20 ? 1 : 2, born = kind === 0 ? [38, 45, 51][i % 3] + some(i, 1) * 2 : kind === 1 ? OPENS + 4 + (i - 12) * 2.6 : 0, age = kind < 2 ? tick - born : blown - some(i, 1) * 6, life = [16, 22, 26 + 24 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 2) continue;
    const k = age / life, hand2 = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, out = 1 - (1 - k) ** 1.8, iron = kind === 2 && i % 4 < 2;
    const px = kind < 2 ? x + Math.cos(a) * (46 + 50 * out) * size : to.x + hand2 * (12 + 40 * some(i, 6) + 124 * some(i, 3) * out) * blow, py = kind < 2 ? y + (Math.sin(a) * (56 + 34 * out) - 26 * k) * size : to.y + ((some(i, 4) - 0.6) * 46 - (50 + 116 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * k))) * blow;
    still(iron ? 'scrap' : 'ember', 4, iron ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(k * 4)), px, py, {layer: kind < 2 || i % 3 === 0 ? 'under' : 'top', flip: hand2, scale: kind < 2 ? size * 1.2 : blow * (iron ? 0.8 + 0.4 * some(i, 7) : 1.4), alpha: k > 0.86 ? (1 - k) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FURNACE_FIST, draw: drawFurnaceFist});
