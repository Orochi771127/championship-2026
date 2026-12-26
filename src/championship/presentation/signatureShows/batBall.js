// 小魔暗彈 of the shadow-fang imp (GR29, move 114). Its shadow spreads on the floor in the shape of a bat; out of it a swarm of
// little bats winds up round the imp and closes to a giant black ball with horns and wings all round. It opens its eyes, grins,
// laughs, and flies at the foe with its mouth wide open; there it bursts into bats again.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The ball looks where it flies (pack
// `bat-ball`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const BAT_BALL = Object.freeze({pack: 'bat-ball', strike: 86, lands: [85, 80, 0.3], latest: 112, ticks: 166, after: 64, leave: 132});

const FLIGHT = 10; // ticks from its place over the imp to the foe

export function drawBatBall(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BAT_BALL;
  if (!parts.ready(pack) || tick < 0 || since >= BAT_BALL.after) return false;
  const {size, heart, heading: way, ...lay} = layout(show), flip = Math.abs(to.x - from.x) < 1 ? show.side || 1 : lay.flip, blown = since ?? Math.min(tick - BAT_BALL.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // Over its head, a little behind; where the foe is straight above, out to the side.
  const up = way === 'U', rest = up ? {x: from.x + flip * (from.width * 0.5 + 92 * size), y: from.y - from.height * 0.74} : {x: from.x - flip * 22 * size, y: from.y - from.height - 92 * size};
  const layer = up || way === 'UR' ? 'under' : 'top', ball = `ball-${way}`, small = size * 0.74, full = big * 0.86;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pool', 8, 3, from.x, from.y, {layer: 'under', scale: size * 0.9, alpha});
    if (blown < 0) still(ball, 4, 0, rest.x, rest.y, {layer, scale: small, alpha}); else still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big, alpha});
    return true;
  }

  if (tick >= 10 && tick < 78) still('pool', 8, tick < 22 ? Math.floor((tick - 10) / 4) : tick < 60 ? 3 + Math.floor(tick / 6) % 2 : 5 + Math.floor((tick - 60) / 6), from.x, from.y + 2 * size, {layer: 'under', scale: size * 0.95});
  // The swarm: round and round, up and inwards; behind the imp on the far side.
  for (let i = 0; i < 32; i++) {
    const age = tick - 13 - i * 1.05, life = 30; if (age < 0 || age >= life || blown > 0) continue;
    const t = age / life, a = i * 2.4 + age * 0.21, wide = mix(26, 92, Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.7) * (1 - 0.55 * t * t) * size, k = smooth(t);
    const x = mix(from.x, rest.x, k) + Math.cos(a) * wide, y = mix(from.y - 6 * size, rest.y, k) + Math.sin(a) * wide * 0.36, back = Math.sin(a) < 0;
    still(Math.abs(Math.sin(a)) > 0.45 ? 'dive' : 'bat', 4, Math.floor(age / 2.5 + i) % 4, x, y, {layer: back ? 'under' : 'top', flip: Math.sin(a) > 0 ? -1 : 1, scale: size * (back ? 0.8 : 1)});
  }
  // 0-3 closes; then it laughs, draws back, and goes.
  const fly = blown + FLIGHT;
  if (tick >= 38 && fly < 0 && tick < 58) still('form', 4, Math.floor((tick - 38) / 5), rest.x, rest.y, {layer, scale: small * (0.9 + 0.1 * ((tick - 38) % 5) / 5)});
  else if (tick >= 58 && blown < 0) {
    const t = clamp(fly / FLIGHT), go = t ** 1.7, back = fly < 0 ? smooth((fly + 8) / 8) : 1 - t, x = mix(rest.x, to.x, go) - lay.ux * 20 * back * size, y = mix(rest.y, heart, go) - lay.uy * 20 * back * size;
    const i = fly < -8 ? Math.floor(tick / 4) % 2 : fly < 1 ? 2 : 3, laugh = fly < -8 ? Math.abs(Math.sin(tick * 0.62)) * -5 * size : 0;
    for (let n = 5; n > 0 && fly > 0; n--) { const p = clamp(t - n * 0.1) ** 1.7; if (t - n * 0.1 > 0) still('wisp', 5, Math.min(4, n - 1), mix(rest.x, to.x, p) + (some(n, 3) - 0.5) * 60 * size, mix(rest.y, heart, p) + (some(n, 4) - 0.2) * 60 * size, {layer: 'under', scale: size * 1.9}); }
    still(ball, 4, i, x, y + laugh, {layer: fly > 6 ? 'top' : layer, scale: mix(small, full, go)});
  }
  if (blown >= 0 && blown < 4) still(ball, 4, 2, to.x + (tick % 2 ? 3 : -3) * big, heart, {layer: 'under', scale: full * 1.1}); // its teeth meet
  if (blown >= 2 && blown < 32) still('burst', 7, blown < 7 ? 1 : 2 + Math.floor((blown - 7) / 5), to.x, heart, {layer: blown < 7 ? 'under' : 'top', scale: big * (blown < 7 ? 1.3 + 0.05 * blown : 1.24)});
  for (let i = 0; i < 34; i++) { // it was bats all along: they flutter off to all sides and up
    const age = blown - 3 - some(i, 1) * 3, life = 32 + 24 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, a = i * 2.4 + some(i, 3) * 0.6, out = 1 - (1 - t) ** 2.1, side = Math.cos(a) < 0 ? -1 : 1, reach = 52 + (76 + 70 * some(i, 4)) * out;
    still(i % 3 ? 'dive' : 'bat', 4, Math.floor(age / 2.5 + i) % 4, to.x + Math.cos(a) * reach * big + Math.sin(age / 4 + i) * 5 * big, heart + (Math.sin(a) * reach * 0.72 - 74 * t * t + Math.sin(age / 3 + i * 2) * 5) * big, {layer: age < 5 || i % 3 === 1 ? 'under' : 'top', flip: side, scale: big * mix(1.15, 0.75, t), alpha: t > 0.84 ? (1 - t) / 0.16 : 1});
  }
  for (let i = 0; i < 12; i++) { // and black fire where it struck
    const age = blown - some(i, 5) * 8, life = 20 + 12 * some(i, 6); if (age < 0 || age >= life) continue;
    const t = age / life; still('wisp', 5, Math.floor(t * 5), to.x + (some(i, 8) - 0.5) * 190 * big, to.y + ((some(i, 7) - 0.5) * 52 - 24 * t) * big, {layer: i % 2 ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: big * (0.8 + 0.7 * some(i, 9))});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...BAT_BALL, draw: drawBatBall});
