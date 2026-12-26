// 闇翼魂刺 of the dark-wing fiend (MA44, move 236). Its shadow stretches a long arm over the floor to the foe and claws at the
// ground there. Out of it a giant shadow hand stands up behind the foe, dark wings at its wrist, a star of light in its palm.
// It closes its fingers round the foe; one long thorn of soul light forms above and stabs down.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The arm goes in any direction (pack
// `shadow-arm`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SHADOW_ARM = Object.freeze({pack: 'shadow-arm', strike: 86, latest: 112, ticks: 168, after: 66, leave: 132});

const START = 10, THERE = 38;

export function drawShadowArm(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SHADOW_ARM;
  if (!parts.ready(pack) || tick < 0 || since >= SHADOW_ARM.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - SHADOW_ARM.strike, -0.01), waits = since == null && tick >= SHADOW_ARM.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 100 * big, dx = to.x - from.x, dy = to.y - from.y, far = Math.hypot(dx, dy); // the hand's pivot is 100 above the floor

  // The arm on the floor winds a little; `out` is how far it reaches, `held` where it still begins.
  const sway = k => Math.sin(k * 7 + tick / 9) * 9 * Math.sin(Math.PI * k) * size, spot = k => ({x: from.x + dx * k - (far ? dy / far : 0) * sway(k), y: from.y + dy * k + (far ? dx / far : 0) * sway(k) * 0.6});
  const arm = (out, held, look) => {
    const count = Math.round(clamp(far / (34 * size), 1, 14));
    for (let i = 0; i < count; i++) {
      const k = (i + 0.5) / count; if (k > out || k < held) continue;
      const a = spot(k - 0.5 / count), b = spot(k + 0.5 / count), turn = ((Math.round(Math.atan2(b.y - a.y, b.x - a.x) * 12 / Math.PI) % 12) + 12) % 12, here = spot(k);
      still('band', 12, turn, here.x, here.y, {layer: 'under', scale: size * Math.max(0.5, far / count / size / 46), ...look});
    }
  };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    const a = blown < 0 ? 3 : 6; for (let i = 0; i < 4; i++) { const k = 0.2 + i * 0.16; still('band', 12, ((Math.round(Math.atan2(dy, dx) * 12 / Math.PI) % 12) + 12) % 12, from.x + dx * k, from.y + dy * k, {layer: 'under', scale: size * Math.max(0.5, far * 0.16 / size / 46), alpha}); }
    still('hand-b', 11, a, to.x, mid, {layer: 'under', flip, alpha}); if (blown >= 0) { still('hand-f', 6, 1, to.x, mid, {layer: 'top', flip, alpha}); still('soul', 7, 3, to.x, to.y - 100 * big, {layer: 'under', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  const out = 0.1 + 0.9 * smooth((tick - START) / (THERE - START)), held = blown < 4 ? 0 : smooth((blown - 4) / 16);
  if (tick >= START && held < 1) {
    arm(out - 0.03, held);
    const tip = spot(Math.min(1, out)), grab = tick >= THERE;
    if (tick < 52) still(`palm-${heading}`, 2, grab ? 1 : Math.floor(tick / 7) % 2, tip.x, tip.y + 2 * size, {layer: 'under', flip, scale: size * mix(0.8, 1.35, out) * (grab ? 1.1 : 1)});
  }

  // 0-2 stands up, 3-4 plays with its fingers, 5 closes, 6 grips, 7 squeezes, 8-10 to pieces; from 5 on the fingers are before the foe.
  if (tick >= 42 && blown < 32) {
    const i = tick < 51 ? Math.floor((tick - 42) / 3) : tick < 66 ? 3 + Math.floor(tick / 6) % 2 : tick < 70 ? 5 : blown < 0 ? 6 + (blown > -12 ? Math.floor(tick / 3) % 2 : 0) : blown < 15 ? 7 : 8 + Math.floor((blown - 15) / 5.7);
    const shake = tick < 51 || blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 2.2 : -2.2) * big : 0, look = {flip, scale: big * (blown >= 0 && blown < 4 ? 1.05 : 1)};
    still('hand-b', 11, i, to.x + shake, mid - 6 * big, {layer: 'under', ...look});
    if (i > 4) still('hand-f', 6, i - 5, to.x + shake, mid - 6 * big, {layer: 'top', ...look});
  }
  // The thorn: 0 a star, 1 grows, 2-3 hangs, 4 stabs, 3 stays in, 5-6 to pieces.
  if (tick >= 58 && blown < 24) {
    const fall = waits ? 0 : clamp((blown + 4) / 4), i = tick < 63 ? 0 : tick < 68 ? 1 : fall > 0 && blown < 3 ? 4 : blown < 0 ? (blown > -14 || waits ? 2 + Math.floor(tick / 3) % 2 : 2) : blown < 14 ? 3 : 5 + Math.floor((blown - 14) / 5);
    const up = blown >= 0 ? 0 : (118 + 16 * smooth((blown + 14) / 9)) * (1 - fall * fall) + 2 * Math.sin(tick / 5);
    still('soul', 7, i, to.x, to.y + 4 * big - (100 + up) * big, {layer: fall > 0.4 && blown < 1 ? 'top' : 'under', scale: big * (i === 0 ? 0.6 + 0.1 * (tick - 58) : 1)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.12});

  for (let i = 0; i < 42; i++) { // rags that rise from the arm; light drawn to the thorn; then rags and light
    const kind = i < 10 ? 0 : i < 20 ? 1 : 2, age = kind === 0 ? tick - 14 - i * 3.4 : kind === 1 ? (tick < 60 + (i - 10) * 1.5 ? -1 : (tick - 60 - (i - 10) * 1.5) % 17) : blown - some(i, 1) * 9, life = [24, 15, 26 + 22 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > (kind ? -5 : 0) && !waits) continue;
    const t = age / life, side = some(i, 7) < 0.5 ? 1 : -1, a = some(i, 3) * Math.PI * 2, light = kind === 1 || kind === 2 && i % 2 === 0, spread = 1 - (1 - t) ** 1.8, base = kind === 0 ? spot(Math.min(1, 0.1 + i * 0.09)) : null;
    const x = kind === 0 ? base.x + side * (6 + 12 * some(i, 4)) * size : to.x + Math.cos(a) * (kind === 1 ? 104 * (1 - t) : 54 + 112 * some(i, 4) * spread) * big;
    const y = kind === 0 ? base.y - (6 + 34 * t) * size : kind === 1 ? to.y - 250 * big + Math.sin(a) * 92 * (1 - t) * big : heart + (Math.sin(a) * (48 + 84 * some(i, 5) * spread) - (light ? 10 : 36) * t) * big;
    still(light ? 'glint' : 'wisp', light ? 3 : 5, light ? Math.min(2, Math.floor(t * 3)) : Math.min(4, Math.floor(t * 5)), x, y, {layer: light && kind === 2 && i % 3 ? 'top' : 'under', flip: side, scale: (kind ? big : size) * [0.8, 1, 1.2][kind], alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SHADOW_ARM, draw: drawShadowArm});
