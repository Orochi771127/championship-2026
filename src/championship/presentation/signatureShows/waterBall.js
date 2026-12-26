// 潮鬃水砲 of the tide-mane seal (GR17). On its nose a drop of sea turns and grows into a ball bigger than the seal, with a mane of
// water on its back; a tail of water with the seal's own mark swings up behind it and slaps it over to the foe, where it bursts
// and stands up as a crown.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `water-ball`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const WATER_BALL = Object.freeze({pack: 'water-ball', strike: 86, lands: [107, 93, 0.4], latest: 112, ticks: 168, after: 66, leave: 132});

const FLIGHT = 9; // ticks from the slap to the foe

export function drawWaterBall(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = WATER_BALL;
  if (!parts.ready(pack) || tick < 0 || since >= WATER_BALL.after) return false;
  const {size, heart, heading, ...way} = layout(show), flip = Math.abs(to.x - from.x) < 1 ? show.side || 1 : way.flip, blown = since ?? Math.min(tick - WATER_BALL.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // On its nose. A foe straight above would stand in the ball: there it is held out to the side.
  const up = heading === 'U', nose = {x: from.x + flip * from.width * (up ? 0.52 : 0.36), y: from.y - from.height * (up ? 0.5 : 0.8)}, layer = up ? 'under' : 'top';
  const grown = smooth((tick - 14) / 40), bob = tick > 40 && blown < -FLIGHT ? Math.sin(tick / 4.5) * 3 * size : 0;
  const rest = {x: nose.x + flip * 14 * size * grown + bob * 0.8, y: nose.y - (18 + 56 * grown) * size - Math.abs(bob)};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('ball', 8, 3, nose.x + flip * 14 * size, nose.y - 74 * size, {layer, alpha}); else { still('crown-back', 9, 3, to.x, to.y - 8 * big, {layer: 'under', flip: 1, scale: big, alpha}); still('crown-front', 9, 3, to.x, to.y - 8 * big, {layer: 'top', flip: 1, scale: big, alpha}); }
    return true;
  }

  for (const born of [12, 28, 44]) { const age = tick - born; if (age >= 0 && age < 24) still('ripple', 6, Math.floor(age / 4), from.x, from.y, {layer: 'under', flip: 1, scale: size * 0.8}); }
  // The tail: 0-1 draws back, 2-3 swings, 4 slaps, 5-7 runs off.
  const slap = blown + FLIGHT; // 0 when it meets the ball
  if (slap >= -26 && slap < 13) still('tail', 8, slap < -18 ? 0 : slap < -5 ? 1 : slap < -2 ? 2 : slap < 0 ? 3 : slap < 5 ? 4 : 5 + Math.floor((slap - 5) / 2.7), rest.x - flip * 104 * size, rest.y + (76 + (slap < -5 ? 5 * Math.sin(tick / 3) : 0)) * size, {layer, scale: size * 0.98});
  // The ball: 0-2 grows, 3-6 turns, 7 is flattened by the slap.
  if (tick >= 14 && blown < 0) {
    const t = clamp(slap / FLIGHT), way = t * t * 0.45 + t * 0.55, i = tick < 38 ? Math.floor((tick - 14) / 8) : slap >= -1 && slap < 2 ? 7 : 3 + Math.floor(tick / (slap > 0 ? 2 : 4)) % 4;
    const x = mix(rest.x, to.x, way), y = mix(rest.y, heart, way) - Math.sin(Math.PI * way) * 26 * size;
    still('ball', 8, i, x, y, {layer: slap > 5 ? 'top' : layer, scale: mix(size, big, way) * (t ? 1 : 1 + 0.02 * Math.sin(tick / 3))});
  }
  if (blown >= 0 && blown < 24) still('ripple', 6, Math.floor(blown / 4), to.x, to.y + 2 * big, {layer: 'under', flip: 1, scale: big * 1.25});
  // The crown: 0-2 shoots up, 3-4 stands, 5-8 falls.
  if (blown >= 2 && blown < 40) {
    const i = blown < 11 ? Math.floor((blown - 2) / 3) : blown < 22 ? 3 + Math.floor(blown / 4) % 2 : 5 + Math.floor((blown - 22) / 4.5);
    still('crown-back', 9, i, to.x, to.y - 8 * big, {layer: 'under', flip: 1, scale: big * 1.16}); still('crown-front', 9, i, to.x, to.y - 8 * big, {layer: 'top', flip: 1, scale: big * 1.16});
  }
  if (blown >= 0 && blown < 18) still('burst', 6, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3.5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip: 1, scale: big * 1.1});

  for (let i = 0; i < 52; i++) { // drops that run together into the ball; spray from the slap; then the crown as rain
    const kind = i < 16 ? 0 : i < 26 ? 1 : 2, age = kind === 0 ? tick - 12 - i * 2.4 : kind === 1 ? slap - some(i, 1) * 5 : blown - some(i, 1) * 12, life = [18, 16, 24 + 22 * some(i, 2)][kind]; if (age < 0 || age >= life || kind === 0 && slap > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, wet = i % 4 ? 'drop' : 'bubble', count = i % 4 ? 4 : 3, a = some(i, 3) * Math.PI * 2, look = {layer: i % 3 ? 'top' : 'under', flip: side};
    if (kind === 0) still(wet, count, Math.min(count - 1, Math.floor((1 - t) * count)), rest.x + Math.cos(a) * mix(118, 30 + 50 * grown, t) * size, rest.y + Math.sin(a) * mix(110, 30 + 50 * grown, t) * size, {...look, layer});
    else if (kind === 1) still(wet, count, Math.min(count - 1, Math.floor(t * count)), mix(rest.x, to.x, 0.5 * t * some(i, 4)) - flip * 62 * size + Math.cos(a) * 80 * t * size, mix(rest.y, heart, 0.5 * t * some(i, 4)) + Math.sin(a) * 60 * t * size + 40 * t * t * size, {...look, layer});
    else still(wet, count, Math.min(count - 1, Math.floor(t * count)), to.x + side * (16 + 130 * some(i, 4) * (1 - (1 - t) ** 1.7)) * big, to.y + ((some(i, 6) - 0.4) * 44 - (60 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.86 * t))) * big, {...look, scale: big});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...WATER_BALL, draw: drawWaterBall});
