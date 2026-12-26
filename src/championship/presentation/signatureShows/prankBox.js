// 惡作劇火球 of the night-fang imp (GR16). In a puff of violet smoke it pushes a purple box over to the foe: ears on the lid, a
// grinning face, a crank that turns by itself. The box shakes three times, each time its face burns brighter; it ducks, the
// lid flies open, and a fist of fire on a spring comes over and down on the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `prank-box`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const PRANK_BOX = Object.freeze({pack: 'prank-box', strike: 86, lands: [85, 83, 0.16], latest: 112, ticks: 166, after: 66, leave: 132});

const FOOT = 70, SHAKES = [44, 54, 64]; // the foot of the box under its pivot; when it shakes

export function drawPrankBox(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = PRANK_BOX;
  if (!parts.ready(pack) || tick < 0 || since >= PRANK_BOX.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - PRANK_BOX.strike, -0.01), big = size * clamp(Math.max(to.height / 100, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // It stands beside the foe, on its master's side, and a little behind it; so the way of the fist is always the same.
  const spot = {x: to.x - flip * 98 * big, y: to.y - 6 * big}, tall = big * 1.06, top = {x: to.x - flip * 20 * big, y: to.y - Math.max(74 * big, to.height * 0.7)};
  const boxAt = (i, x, y, scale, more) => still('box', 14, i, x, y - FOOT * scale, {layer: 'under', flip, scale, ...more});

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    boxAt(blown < 0 ? 0 : 7, spot.x, spot.y, tall, {alpha}); if (blown >= 0) still('punch', 11, 3, spot.x, spot.y - FOOT * tall, {layer: 'top', flip, scale: tall, alpha});
    return true;
  }

  if (tick >= 10 && tick < 30) still('puff', 5, Math.floor((tick - 10) / 4), from.x + flip * from.width * 0.3, from.y - 26 * size, {layer: 'under', scale: size * 1.2});
  // 0 shut, 1-4 leans, 5 ducks, 6 swells, 7-8 open, 9-13 breaks.
  if (tick >= 13 && blown < 42) {
    const way = smooth((tick - 13) / 24), scale = tall * mix(0.4, 1, way), hop = tick < 38 ? 22 * Math.abs(Math.sin((tick - 13) / 25 * Math.PI * 3)) * size : 0;
    const n = SHAKES.findIndex(at => tick >= at && tick < at + 7), hit = blown >= 0 && blown < 6 ? 4 * big * (1 - blown / 6) : 0;
    const i = tick < 38 ? 0 : n >= 0 ? (n < 1 ? 1 : 3) + Math.floor((tick - SHAKES[n]) / 2) % 2 : tick < 44 ? 0 : blown < -14 ? (tick < 64 ? 0 : 5) : blown < -9 ? 5 : blown < -7 ? 6 : blown < 22 ? 7 + Math.floor((blown + 8) / 4) % 2 : 9 + Math.floor((blown - 22) / 4);
    boxAt(i, mix(from.x + flip * from.width * 0.3, spot.x, way) - flip * hit, mix(from.y, spot.y, way) - hop - (n >= 0 && (tick - SHAKES[n]) % 4 < 2 ? 3 * big : 0), scale);
  }
  // 0-2 out and over, 3 hits, 4-6 springs back and forth, 7-10 breaks; it sways over the foe if the hit is late.
  if (blown >= -7 && blown < 36) {
    const i = blown < 0 ? (tick >= 86 ? 1 + Math.floor(tick / 4) % 2 : Math.floor((blown + 7) / 2.34)) : blown < 5 ? 3 : blown < 20 ? 4 + Math.floor((blown - 5) / 3) % 3 : 7 + Math.floor((blown - 20) / 4);
    still('punch', 11, i, spot.x, spot.y - FOOT * tall, {layer: 'top', flip, scale: tall});
  }
  if (blown >= 0 && blown < 26) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.5), blown < 4 ? top.x : to.x, blown < 4 ? mix(top.y, heart, 0.4) : heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.35 : 1)});

  for (let i = 0; i < 48; i++) { // small flames while it is pushed, stars at each shake, then paper, stars and flames
    const kind = i < 8 ? 0 : i < 20 ? 1 : 2, turn = (i - 8) % 3, age = kind === 0 ? tick - 15 - i * 2.6 : kind === 1 ? tick - SHAKES[turn] - (i % 2) : (i % 3 ? blown : tick - PRANK_BOX.strike + 8) - some(i, 1) * 7, life = kind === 0 ? 18 : kind === 1 ? 15 : 32 + 22 * some(i, 2);
    if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1;
    if (kind === 0) { const q = smooth((2 + i * 2.6) / 24); still('flame', 4, Math.min(3, Math.floor(t * 4)), mix(from.x + flip * from.width * 0.3, spot.x, q), mix(from.y, spot.y, q) - 6 * size - 10 * t * size, {layer: 'under', flip: side, scale: size * 0.9}); continue; }
    if (kind === 1) { const a = i / 12 * Math.PI * 2; still(i % 4 < 3 ? 'star' : 'flame', 4, Math.min(3, Math.floor(t * 4)), spot.x + Math.cos(a) * (66 + 30 * t) * big, spot.y - (62 + Math.sin(a) * (66 + 30 * t)) * big, {layer: 'under', flip: side}); continue; }
    // Out of the open box with the fist, or from the foe when it hits.
    const own = i % 3 === 0, base = own ? {x: spot.x, y: spot.y - 104 * tall} : {x: to.x, y: heart}, clip = own ? 'slip' : ['star', 'slip', 'flame'][Math.floor(i / 3) % 3];
    const x = base.x + side * (own ? 12 + 70 * some(i, 3) : 26 + 112 * some(i, 3)) * (1 - (1 - t) ** 1.8) * big, y = base.y - (own ? 50 + 60 * some(i, 5) : 40 + 70 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.8 * t)) * big + (own ? 96 : 46) * t * t * big;
    still(clip, 4, clip === 'slip' ? Math.floor(age / 3 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (1.15 - 0.4 * t)});
  }
  return true;
}

/** Its own drawings carry the prank: nothing moves its body. */
export const show = Object.freeze({...PRANK_BOX, draw: drawPrankBox});
