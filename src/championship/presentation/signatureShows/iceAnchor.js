// 霜灣冰旋 of the polar bear viking (UL04, move 478). The floor freezes round the foe. A giant anchor of iron and gold falls into
// the ice on its chain and is pulled in circles round the foe; the ice breaks and turns with it, a whirl of floes. The chain
// tears the anchor out and drops it behind the foe: at once the whirl freezes to a crown of blades, and bursts.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `ice-anchor`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const ICE_ANCHOR = Object.freeze({pack: 'ice-anchor', strike: 86, lands: [85, 81, 0.26], latest: 112, ticks: 168, after: 64, leave: 132});

const FALL = 32, LAND = 39, PULL = 45, OUT = 72; // it falls, lands, is pulled round, is torn out

export function drawIceAnchor(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ICE_ANCHOR;
  if (!parts.ready(pack) || tick < 0 || since >= ICE_ANCHOR.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - ICE_ANCHOR.strike, -0.01), waits = since == null && tick >= ICE_ANCHOR.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const behind = to.y - 46 * big; // where the anchor stands in the end

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('sheet', 6, 4, to.x, to.y, {layer: 'under', flip, alpha}); else still('back', 6, 2, to.x, to.y, {layer: 'under', flip, alpha});
    still('anchor', 7, blown < 0 ? 2 : 3, to.x, behind, {layer: 'under', flip, scale: big * 1.16, alpha}); if (blown >= 0) still('front', 6, 2, to.x, to.y, {layer: 'top', flip, alpha});
    return true;
  }

  // The ice: 0-3 grows, 4-5 cracks, then the floes turn, faster and faster; then the crown.
  const jolt = tick >= LAND && tick < LAND + 5 || blown >= 0 && blown < 6 ? (tick % 4 < 2 ? 2 : -2) * big : 0, spin = tick < OUT ? Math.floor((tick - 50) ** 1.35 / 6) : Math.floor(22 ** 1.35 / 6 + (tick - OUT) / 1.8);
  if (tick >= 11 && blown < 0) {
    if (tick < 50) still('sheet', 6, tick < LAND ? Math.min(3, Math.floor((tick - 11) / 5)) : tick < 45 ? 4 : 5, to.x, to.y + jolt * 0.5, {layer: 'under', flip});
    else still('whirl', 8, spin % 8, to.x, to.y, {layer: 'under', flip});
  }
  const crown = blown < 2 ? 0 : blown < 7 ? 1 : blown < 30 ? 2 : 3 + Math.floor((blown - 30) / 6);
  if (blown >= 0 && crown < 6) still('back', 6, crown, to.x + jolt, to.y, {layer: 'under', flip});

  // The anchor and its chain. `hook`: where the chain holds it.
  let hook = null, front = false;
  const upright = (i, x, y, lean) => { still('anchor', 7, i, x, y, {layer: 'under', flip, scale: big * 1.16}); hook = {x: x + lean * 1.16 * flip * big, y: y - 208 * big}; };
  if (tick >= FALL && tick < PULL) {
    const t = clamp((tick - FALL) / (LAND - FALL)), x = to.x + 118 * flip * big;
    if (t < 1) upright(1, x, to.y - 270 * (1 - t * t) * big, 20); else { upright(2, x + jolt, to.y + 4 * big, 8); hook.y += 42 * big; }
  } else if (tick >= PULL && tick < OUT) {
    const a = Math.PI * 3.5 * ((tick - PULL) / (OUT - PULL)) ** 1.45, vx = -Math.sin(a), vy = Math.cos(a), i = Math.round((Math.atan2(vy, Math.abs(vx)) * 180 / Math.PI + 90) / 30), way = (vx < 0 ? -1 : 1) * flip;
    const x = to.x + Math.cos(a) * 118 * flip * big, y = to.y + Math.sin(a) * 68 * big; front = Math.sin(a) > 0.2;
    still('drag', 7, i, x, y, {layer: front ? 'top' : 'under', flip: way}); hook = {x: x + Math.abs(vx) * way * 84 * big, y: y + (50 * vy - 85) * big};
    for (let k = 1; k < 7; k++) { // what it throws up behind it
      const b = a - k * 0.2; if (b < 0) break;
      still(k % 2 ? 'spray' : 'chip', k % 2 ? 5 : 4, Math.min(3, k >> 1), to.x + Math.cos(b) * (122 + 5 * k) * flip * big, to.y + (Math.sin(b) * (70 + 3 * k) - 26 * Math.sin(k / 7 * Math.PI)) * big, {layer: Math.sin(b) > 0.2 ? 'top' : 'under', flip: k % 3 ? 1 : -1, scale: big * (1.3 - k * 0.08)});
    }
  } else if (tick >= OUT && blown < 0) {
    const up = smooth((tick - OUT) / 6), drop = waits || blown < -5 ? 0 : ((blown + 5) / 5) ** 2, sway = Math.floor(tick / 9) % 2;
    upright(sway, to.x, behind + mix(mix(-20, -70, up), 22, drop) * big, sway ? 20 : -20);
  } else if (blown >= 0 && blown < 48) {
    upright(blown < 5 ? 2 : blown < 31 ? 3 : 4 + Math.floor((blown - 31) / 5.7), to.x + jolt, behind, 8); hook = blown < 12 ? {x: hook.x, y: hook.y + 42 * big} : null;
  }
  if (hook) { // the chain comes from high above the foe
    const top = {x: to.x, y: Math.min(to.y - 330 * big, hook.y - 120 * big)}, long = Math.hypot(top.x - hook.x, top.y - hook.y) || 1, count = Math.ceil(long / (33 * big)), turn = ((Math.round(Math.atan2(top.y - hook.y, top.x - hook.x) * 12 / Math.PI) % 12) + 12) % 12;
    const limp = blown >= 0 ? blown / 12 : 0;
    for (let k = 0; k < count && k < 12; k++) { const q = (k + 0.5) * 33 * big / long; if (q < 1 - limp) still('link', 12, turn, mix(hook.x, top.x, q), mix(hook.y, top.y, q), {layer: front ? 'top' : 'under', scale: big * Math.min(1, (1.12 - q) * 3)}); }
  }

  if (blown >= 0 && blown < 17) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 2.7), to.x, heart, {layer: blown < 9 ? 'under' : 'top', flip, scale: big * 1.1});
  if (blown >= 0 && crown < 6) still('front', 6, crown, to.x + jolt, to.y, {layer: 'top', flip});

  for (let i = 0; i < 40; i++) { // where it falls in; at the blow; when the crown bursts
    const kind = i < 9 ? 0 : i < 24 ? 1 : 2, age = kind === 0 ? tick - LAND - some(i, 1) * 3 : blown - (kind === 2 ? 30 : 0) - some(i, 1) * 5, life = [18, 26 + 10 * some(i, 2), 20 + 9 * some(i, 2)][kind]; if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.8, soft = i % 3 === 0, x0 = kind === 0 ? 118 * flip : 0;
    const x = to.x + (x0 + side * (kind === 0 ? 16 + 54 * some(i, 3) * out : 60 + 120 * some(i, 3) * out)) * big, y = to.y + ((some(i, 4) - 0.5) * (kind ? 80 : 20) - (kind ? 50 + 90 * some(i, 5) : 60) * Math.sin(Math.PI * Math.min(1, 0.08 + 0.9 * t))) * big;
    still(soft ? 'spray' : 'chip', soft ? 5 : 4, soft ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 4 + i) % 4, x, y, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (soft ? 1.3 : 1.15), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...ICE_ANCHOR, draw: drawIceAnchor});
