// 王狼雷鋼彈 of the thunder wolf (UL13). Two pylons come out of the floor on both sides of the foe and shut it in with thunder;
// a steel shell with a wolf's head comes down out of the sky from the wolf's own side, and everything lets go at once.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `wolf-shell`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const WOLF_SHELL = Object.freeze({pack: 'wolf-shell', strike: 86, lands: [85, 60, 0.45], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawWolfShell(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = WOLF_SHELL;
  if (!parts.ready(pack) || tick < 0 || since >= WOLF_SHELL.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - WOLF_SHELL.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const wide = 62 * big + to.width * 0.36, ball = to.y - (128 * 0.9 + 6) * big, spot = {x: to.x - flip * to.width * 0.16, y: heart - to.height * 0.08};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const s of [-1, 1]) still('pylon', 11, 3, to.x + s * wide, to.y - 6 * big, {layer: 'under', scale: big * 0.9, alpha}); if (blown >= 0) { still('shell', 8, 0, spot.x, spot.y, {layer: 'under', flip, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // 0-2 comes up, 3 stands, 4-6 charged, 7-10 to pieces.
  for (const s of [-1, 1]) {
    const age = tick - (s === -flip ? 12 : 18); if (age < 0 || blown >= 30) continue;
    const i = age < 12 ? Math.floor(age / 4) : tick < 38 ? 3 : blown < 14 ? 4 + Math.floor(tick / 3 + (s > 0 ? 1 : 0)) % 3 : 7 + Math.floor((blown - 14) / 4);
    still('pylon', 11, i, to.x + s * wide, to.y - 6 * big, {layer: 'under', scale: big * 0.9});
  }
  if (tick >= 40 && blown < 14) { // thunder from ball to ball, then a fence of it round the foe
    const k = wide * 2 / 200; still('arc', 4, Math.floor(tick / 3) % 4, to.x, ball, {layer: 'under', scale: k});
    if (tick >= 52) still('arc', 4, Math.floor(tick / 3 + 2) % 4, to.x, to.y - 44 * big, {layer: 'under', scale: k * 0.9, flip: -1});
    if (tick >= 60) still('arc', 4, Math.floor(tick / 3 + 1) % 4, to.x, to.y + 2 * big, {layer: 'top', scale: k * 0.9});
  }
  // The shell: seen high up, then it is there. 0-2 whole, 3-7 to pieces.
  if (tick >= 64 && blown < 24) {
    const go = clamp((blown + 8) / 8) ** 1.8, hang = 1 - 0.12 * smooth((tick - 66) / 10), far = 250 * big * hang * (1 - go), i = blown < 5 ? Math.floor(tick / 2) % 3 : 3 + Math.floor((blown - 5) / 3.8);
    still('shell', 8, Math.min(i, 7), spot.x - flip * far * 0.67, spot.y - far * 0.74, {layer: blown < -1 ? 'top' : 'under', flip, scale: big * (0.6 + 0.4 * go) * smooth((tick - 60) / 9)});
  }
  if (blown >= 0 && blown < 16) for (const s of [-1, 1]) still('bolt', 5, Math.floor(blown / 3.3), to.x + s * wide, ball + 10 * big, {layer: 'under', flip: s, scale: big * 0.8});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.06});

  for (let i = 0; i < 36; i++) { // sparks at the pylons; steel and sparks after the blow
    const early = i < 12, age = early ? tick - 40 - i * 3 : blown - some(i, 1) * 6, life = early ? 14 : 24 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, bit = !early && i % 3 > 0;
    const x = to.x + side * (early ? wide + (some(i, 3) * 40 - 20) * t * big : (16 + 142 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big), y = early ? ball + 60 * t * t * big : to.y + (some(i, 4) - 0.4) * 46 * big - (50 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.83 * t)) * big;
    still(bit ? 'bit' : 'spark', 4, bit ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 === 1 ? 'under' : 'top', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the leap: nothing moves its body. */
export const show = Object.freeze({...WOLF_SHELL, draw: drawWolfShell});
