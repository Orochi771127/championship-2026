// 聖鈴裂爪 of the holy-bell cat (MA42, move 231). A ball of yarn, lavender, cream and gold, grows as tall as a house and rolls
// to the foe, a golden bell on it, its thread left on the floor behind. Behind the foe it spins on and winds the foe in. Out
// of a golden anklet full of light comes a giant paw, spreads its claws, and slaps: the bell rings and all threads snap.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The ball rolls in any direction (pack
// `yarn-ball`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const YARN_BALL = Object.freeze({pack: 'yarn-ball', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const START = 12, THERE = 50, R = 80, WAY = {R: ['R', 1, 1], DR: ['DR', 1, 1], D: ['D', 1, 1], UR: ['DR', -1, -1], U: ['D', -1, 1]}; // the way: pictures, forwards or backwards, mirrored

export function drawYarnBall(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = YARN_BALL;
  if (!parts.ready(pack) || tick < 0 || since >= YARN_BALL.after) return false;
  const {size, heart, flip, heading} = layout(show), blown = since ?? Math.min(tick - YARN_BALL.strike, -0.01), waits = since == null && tick >= YARN_BALL.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look), around = (n, count) => ((n % count) + count) % count;
  const [way, sense, mirror] = WAY[heading], goal = {x: to.x, y: to.y - 24 * big}, top = goal.y - 62 * big, hook = {x: to.x - flip * 98 * big, y: to.y - 182 * big};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still(`ball-${way}`, 6, 0, to.x, top, {layer: 'under', flip: flip * mirror, alpha}); still('bell', 8, 0, to.x, top - 66 * big, {layer: 'under', alpha});
    still('back', 7, 3, to.x, to.y, {layer: 'under', alpha}); still('front', 7, 3, to.x, to.y, {layer: 'top', alpha});
    if (blown >= 0) { still('paw', 8, 6, hook.x, hook.y, {layer: 'under', flip: -flip, alpha}); still('rake', 4, 2, to.x, heart, {layer: 'top', flip: -flip, alpha}); }
    return true;
  }

  // The way of the ball, and the thread it leaves behind.
  const sx = from.x + flip * 12 * size, sy = from.y + 2 * size, dx = goal.x - sx, dy = goal.y - sy, far = Math.hypot(dx, dy / 0.6), at = t => { const k = clamp((t - START) / (THERE - START)); return 0.4 * k + 0.6 * k * k * (3 - 2 * k); };
  const gone = at(tick), bits = Math.round(clamp(Math.hypot(dx, dy) / (42 * size), 1, 12)), turn = around(Math.round(Math.atan2(dy, dx) * 8 / Math.PI), 8);
  for (let i = 0; i < bits; i++) { const k = (i + 0.5) / bits; if (gone > k && blown < 2 + i * 1.2) still('cord', 8, turn, sx + dx * k, sy + dy * k + 3 * size, {layer: 'under', scale: size * Math.max(0.5, Math.hypot(dx, dy) / bits / size / 44)}); }

  if (tick >= START && blown < 2) {
    const s = big * mix(0.34, 1, smooth((tick - START) / 24)), left = (1 - gone) * far / (R * s), spin = tick < THERE ? -Math.round(left * 6 / (Math.PI * 2)) : Math.floor((tick - THERE) / 4), x = sx + dx * gone, y = sy + dy * gone - 62 * s - (tick < THERE ? 7 * Math.abs(Math.sin(gone * 9)) * s : 0);
    const tug = tick >= THERE && blown > -9 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0, rest = smooth((tick - THERE + 5) / 9), a = tick < THERE ? spin * Math.PI / 3 : 0, h = {R: 0, DR: 45, D: 90, UR: -45, U: -90}[heading] * Math.PI / 180;
    const bell = {x: x + flip * Math.sin(a) * Math.cos(h) * R * 1.16 * s, y: y + (Math.sin(a) * Math.sin(h) * 0.6 - Math.cos(a) * 0.8) * R * 1.12 * s + 6 * rest * s, near: 0.6 * Math.cos(a) + 0.8 * Math.sin(a) * Math.sin(h) > -0.1};
    const ring = () => still('bell', 8, around(tick < THERE ? Math.round(a * 4 / Math.PI) * flip : Math.round(0.7 * Math.sin(tick / 5)), 8), bell.x + tug, bell.y, {layer: 'under', scale: s});
    if (!bell.near) ring();
    still(`ball-${way}`, 6, around(spin * sense, 6), x + tug, y, {layer: 'under', flip: flip * mirror, scale: s});
    if (bell.near) ring();
  }
  if (blown >= 2 && blown < 17) still('loose', 3, Math.floor((blown - 2) / 5), to.x, top, {layer: 'under', flip});
  if (blown >= 2 && blown < 42) { // the bell rings on by itself, then drops
    const fall = Math.max(0, blown - 24), y = top - 66 * big - 26 * Math.sin(Math.PI * Math.min(1, blown / 24)) * big + 0.9 * fall * fall * big;
    still('bell', 8, around(blown < 24 ? Math.round(1.3 * Math.sin(blown / 1.9)) : Math.floor(fall / 3), 8), to.x + flip * fall * 2 * big, y, {layer: 'under', scale: big * 1.1, alpha: blown > 37 ? (42 - blown) / 5 : 1});
    for (const late of [0, 9]) { const age = blown - 2 - late; if (age >= 0 && age < 12) still('chime', 3, Math.floor(age / 4), to.x, y, {layer: 'under'}); }
  }

  // The thread round the foe: 0-3 a turn more each time, 4 pulled tight, 5-6 snapped.
  if (tick >= THERE - 2 && blown < 11) {
    const i = blown >= 0 ? 5 + Math.floor(blown / 5.5) : blown < -11 ? Math.min(3, Math.floor((tick - THERE + 2) / 5.5)) : Math.floor(tick / 4) % 2 ? 3 : 4, pull = i === 4 ? 0.97 : 1;
    still('back', 7, i, to.x, to.y, {layer: 'under', flip, scale: big * pull}); still('front', 7, i, to.x, to.y, {layer: 'top', flip, scale: big * pull});
  }
  // The paw: 0 light in the anklet, 1 comes out, 2-3 raised, 4 strikes, 5 hits, 6 is through, 7 and 0 goes back.
  if (tick >= 56 && blown < 24) {
    const i = tick < 60 ? 0 : tick < 64 ? 1 : waits || blown < -7 ? 2 + (blown > -13 || waits ? 1 : Math.floor(tick / 5) % 2) : blown < -2 ? 4 : blown < 2 ? 5 : blown < 15 ? 6 : blown < 19 ? 7 : 0, sway = i === 3 || i === 2 ? 2.4 * Math.sin(tick / 3) * big : blown >= 0 && blown < 7 ? (tick % 4 < 2 ? 2.4 : -2.4) * big : 0;
    still('paw', 8, i, hook.x, hook.y + sway, {layer: blown > -4 && blown < 0 && !waits ? 'top' : 'under', flip: -flip, scale: big * 1.06});
  }
  if (blown >= 0 && blown < 26) still('burst', 5, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 7.4), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big});
  if (blown >= 0 && blown < 20) still('rake', 4, blown < 2 ? 0 : blown < 9 ? 1 : 2 + Math.floor((blown - 9) / 5.6), to.x, heart, {layer: blown < 2 ? 'top' : 'under', flip: -flip, scale: big * 0.96});

  for (let i = 0; i < 42; i++) { // light the ball sheds; light drawn into the anklet; then ends of thread and light
    const kind = i < 10 ? 0 : i < 17 ? 1 : 2, age = kind === 0 ? tick - 15 - i * 3.6 : kind === 1 ? tick - 57 - (i - 10) * 2.4 : blown - some(i, 1) * 7, life = [22, 15, 28 + 24 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = some(i, 7) < 0.5 ? 1 : -1, a = some(i, 3) * Math.PI * 2, thread = kind === 2 && i % 5 < 3, out = 1 - (1 - t) ** 1.8, k = at(tick - age);
    const x = kind === 0 ? sx + dx * k + side * (20 + 50 * some(i, 4)) * big : kind === 1 ? hook.x + Math.cos(a) * 88 * (1 - t) * big : to.x + Math.cos(a) * (36 + 120 * some(i, 4) * out) * big;
    const y = kind === 0 ? sy + dy * k - (30 + 70 * some(i, 5) + 22 * t) * big : kind === 1 ? hook.y + Math.sin(a) * 88 * (1 - t) * big : heart + (Math.sin(a) * (30 + 90 * some(i, 5) * out) + (thread ? 100 * t * t - 34 * Math.sin(Math.PI * t) : -14 * t)) * big;
    still(thread ? 'snip' : 'glint', thread ? 4 : 3, thread ? Math.floor(age / 5 + i) % 4 : Math.min(2, Math.floor(t * 3)), x, y, {layer: kind === 1 || i % 3 === 0 || kind === 2 && Math.hypot(x - to.x, y - heart) < 56 * big ? 'under' : 'top', flip: side, scale: big * (kind === 2 ? 1.2 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...YARN_BALL, draw: drawYarnBall});
