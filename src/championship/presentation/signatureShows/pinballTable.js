// 鋼豆旋衝 of the golden cannon robot (AW36, move 405). The floor under the foe folds open into a pinball table, its high back
// with the mouth of a cannon stands up behind it, four golden bumpers and two flippers jump up all round. A steel ball comes
// flying from its master and shoots from bumper to bumper, faster and faster; the flippers catch it and hammer it into the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `pinball-table`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const PINBALL_TABLE = Object.freeze({pack: 'pinball-table', strike: 86, lands: [85, 88, 0.04], latest: 112, ticks: 170, after: 66, leave: 132});

const BUMPERS = [[-116, -44], [132, 22], [116, -44], [-132, 22]], CAP = 46; // from the foe's feet; how high the ball touches them
const WAY = [[46, 0], [53, 1], [59, 2], [64, 3], [68, 0], [71.5, 1], [75, 2], [78, 3]], CAUGHT = 82; // tick by which it is at which bumper

export function drawPinballTable(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = PINBALL_TABLE;
  if (!parts.ready(pack) || tick < 0 || since >= PINBALL_TABLE.after) return false;
  const {size, heart, chest, flip} = layout(show), blown = since ?? Math.min(tick - PINBALL_TABLE.strike, -0.01), waits = since == null && tick >= PINBALL_TABLE.strike, big = size * clamp(Math.max(to.height / 112, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = to.y - 164 * big, pin = side => ({x: to.x - side * 88 * big, y: to.y + 42 * big});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('table', 9, blown < 0 ? 2 : 5, to.x, to.y + 4 * big, {layer: 'under', alpha}); still('board', 9, blown < 0 ? 2 : 5, to.x, high, {layer: 'under', alpha});
    for (const [x, y] of BUMPERS) still('bumper', 6, 1, to.x + x * big, to.y + y * big, {layer: y < 0 ? 'under' : 'top', alpha});
    for (const side of [1, -1]) still('flipper', 5, blown < 0 ? 0 : 2, pin(side).x, pin(side).y, {layer: 'top', flip: side, alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // Where the ball is: on its way from the cannon, between two bumpers, caught by a flipper, in the foe, thrown off.
  const cap = n => ({x: to.x + BUMPERS[n][0] * flip * 0.84 * big, y: to.y + (BUMPERS[n][1] - CAP) * big});
  let steps = WAY; // when the blow comes late, it goes on from bumper to bumper
  if (waits) { const n = Math.floor((tick - 86) / 4); steps = [[86 + n * 4, n % 4], [90 + n * 4, (n + 1) % 4]]; }
  const next = steps.findIndex(([time]) => tick < time), rest = {x: to.x - flip * 40 * big, y: to.y + 26 * big}, touched = steps.filter(([time]) => tick >= time && tick < time + 6);
  let ball = null, front = true, speed = 1;
  if (blown >= 0) { // it bounces off, high up against the board, and down to the side
    const t = blown / 34, x = to.x + flip * 132 * t * big, y = t < 1 ? mix(heart, to.y + 14 * big, t) - 210 * big * Math.sin(Math.PI * t) * (1 - 0.35 * t) : to.y + 14 * big; if (blown < 34) ball = {x, y}; front = t > 0.6;
  } else if (next === 0 && !waits) { const t = clamp((tick - 34) / 12), at = cap(0); if (tick >= 34) ball = {x: mix(from.x, at.x, t), y: mix(chest, at.y, t) - 46 * size * Math.sin(Math.PI * t)}; }
  else if (next > 0) { const [t0, a] = steps[next - 1], [t1, b] = steps[next], t = (tick - t0) / (t1 - t0), p = cap(a), q = cap(b); ball = {x: mix(p.x, q.x, t), y: mix(p.y, q.y, t)}; front = BUMPERS[a][1] + BUMPERS[b][1] > 0; speed = 1.5; }
  else if (tick < CAUGHT) { const t = smooth((tick - 78) / (CAUGHT - 78)), p = cap(3); ball = {x: mix(p.x, rest.x, t), y: mix(p.y, rest.y, t)}; }
  else { const t = clamp((blown + 4) / 4) ** 1.3; ball = {x: mix(rest.x, to.x, t), y: mix(rest.y, heart, t)}; speed = 2; }

  // The table: 0-1 folds open, 2-4 its lamps run, 5 all of them, 6-8 to pieces; its back likewise.
  const jolt = blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 2 : -2) * (1 - blown / 9) * big : 0, lamps = 2 + Math.floor(tick / (blown > -30 ? 3 : 6)) % 3;
  if (tick >= 12 && blown < 60) still('table', 9, tick < 22 ? Math.floor((tick - 12) / 5) : blown < 0 ? lamps : blown < 22 ? (Math.floor(blown / 3) % 2 ? lamps : 5) : blown < 42 ? lamps : 6 + Math.floor((blown - 42) / 6), to.x + jolt * 0.5, to.y + 4 * big, {layer: 'under'});
  if (tick >= 20 && blown < 52) still('board', 9, tick < 30 ? Math.floor((tick - 20) / 5) : blown < 0 ? lamps : blown < 34 ? (Math.floor(blown / 3) % 2 ? lamps : 5) : 6 + Math.floor((blown - 34) / 6), to.x + jolt, high, {layer: 'under'});
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * 1.1});
  BUMPERS.forEach(([x, y], n) => { // 0 comes up, 1 waits, 2-3 is hit, 4-5 to pieces
    const born = 28 + n * 3, hit = touched.find(([, b]) => b === n), age = hit ? tick - hit[0] : 9, end = blown - 38 - n * 2; if (tick < born || end >= 10) return;
    still('bumper', 6, end >= 0 ? 4 + Math.floor(end / 5) : tick < born + 4 ? 0 : age < 3 ? 2 : age < 6 || blown >= 0 && blown < 6 ? 3 : 1, to.x + x * flip * big, to.y + y * big, {layer: y < 0 ? 'under' : 'top', scale: big * (age < 3 ? 1.08 : 1)});
  });
  for (const side of [1, -1]) { // 0 hangs, 1-2 strikes up, 3 swings back, 4 to pieces
    const at = pin(side), end = blown - 36; if (tick < 38 || end >= 8) continue;
    const i = end >= 0 ? 4 : waits ? (Math.floor(tick / 9) % 2 ? 1 : 0) : blown < -5 ? 0 : blown < -3.5 ? 1 : blown < 7 ? 2 : blown < 11 ? 3 : 0;
    still('flipper', 5, i, at.x, at.y + (tick < 42 ? 6 : 0) * big, {layer: 'top', flip: side, scale: big * (tick < 42 ? 0.8 : 1.05)});
  }

  if (ball) {
    const spin = Math.floor(tick / (speed > 1 ? 1.5 : 3)) % 4, layer = front ? 'top' : 'under';
    for (let k = 3; k > 0 && speed > 1; k--) { // light that it draws after it
      const back = blown > -4 && !waits ? {x: mix(ball.x, rest.x, k * 0.2), y: mix(ball.y, rest.y, k * 0.2)} : next > 0 ? {x: mix(ball.x, cap(steps[next - 1][1]).x, k * 0.16), y: mix(ball.y, cap(steps[next - 1][1]).y, k * 0.16)} : ball;
      still('spark', 4, k, back.x, back.y, {layer, scale: big * (2.4 - k * 0.3)});
    }
    still('ball', 4, spin, ball.x, ball.y, {layer, scale: big * (blown >= 0 ? 1.05 * (1 - 0.4 * clamp((blown - 26) / 8)) : speed > 1.6 ? 1.2 : 1)});
  }
  for (const [time, n] of touched) for (let i = 0; i < 4; i++) { const t = (tick - time) / 6, a = some(i + time, 1) * Math.PI * 2, at = cap(n); still('spark', 4, Math.min(3, Math.floor(t * 4)), at.x + Math.cos(a) * 44 * t * big, at.y + Math.sin(a) * 34 * t * big, {layer: BUMPERS[n][1] < 0 ? 'under' : 'top', scale: big * 1.2}); }

  for (let i = 0; i < 36; i++) { // sparks as it all jumps up; nuts, bulbs and sparks of the blow; and as it goes to pieces
    const kind = i < 10 ? 0 : i < 26 ? 1 : 2, age = kind === 0 ? tick - 16 - i * 2 : blown - (kind === 2 ? 36 : 0) - some(i, 1) * 6, life = [16, 28 + 10 * some(i, 2), 22][kind]; if (age < 0 || age >= life || kind === 0 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.7, clip = kind && i % 3 ? 'bit' : 'spark';
    const x = to.x + side * (kind ? 34 + 132 * some(i, 3) * out : 90 + 80 * some(i, 3)) * big, y = to.y + ((some(i, 4) - 0.6) * 50 - (kind === 1 ? 50 + 110 * some(i, 5) : 26 + 60 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t))) * big;
    still(clip, 4, clip === 'bit' ? (i + Math.floor(age / 4)) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (clip === 'bit' ? 1.1 : 1.3), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...PINBALL_TABLE, draw: drawPinballTable});
