// 孢子彈 of the mushroom-crown beast (GR35, move 126). Moss spreads in a ring; mushrooms pop up round the foe one after another,
// the last behind it twice as tall as a partner, with moss and young ones on its cap. They are pressed and spring back in turn
// like drums, spores jumping off them; then all of them swell, and blow out their spores at once.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `mushroom-ring`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const MUSHROOM_RING = Object.freeze({pack: 'mushroom-ring', strike: 86, lands: [161, 164, 0.02], latest: 112, ticks: 168, after: 68, leave: 132});

// Across, down the floor, size, the tick it pops up, the ticks it is beaten; from the back to the front. The great one is first.
const RING = Object.freeze([[0, -26, 1, 34, [51, 63, 72]], [-94, -32, 1.05, 30, [54, 69]], [94, -32, 1.05, 22, [48, 66]], [-134, 12, 1.2, 26, [56, 71]], [134, 12, 1.2, 18, [46, 64]], [-84, 50, 0.95, 38, [58, 73]], [84, 50, 0.95, 14, [44, 61]], [0, 66, 0.62, 42, [60, 75]]]);

export function drawMushroomRing(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = MUSHROOM_RING;
  if (!parts.ready(pack) || tick < 0 || since >= MUSHROOM_RING.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - MUSHROOM_RING.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const stand = (k, i, look) => { const [x, y, s] = RING[k]; still(k ? 'small' : 'great', 14, i, to.x + flip * x * big, to.y + (y - (k ? 0 : 90)) * big, {layer: y > 30 ? 'top' : 'under', flip: x < 0 ? flip : -flip, scale: big * s, ...look}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('moss', 7, 3, to.x, to.y, {layer: 'under', alpha}); RING.forEach((_, k) => stand(k, blown < 0 ? 3 : 9, {alpha})); if (blown >= 0) still('cloud', 8, 4, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  if (tick >= 6 && blown < 40) still('moss', 7, tick < 18 ? Math.floor((tick - 6) / 4) : blown < 22 ? 3 : 4 + Math.floor((blown - 22) / 6.1), to.x, to.y + 4 * big, {layer: 'under'});
  // 0-2 pops up, 3 stands, 4 pressed, 5 springs back, 6-7 swells, 8 blows, 9 empty, 10-13 to pieces.
  RING.forEach(([x, y, s, born, beats], k) => {
    const age = tick - born, out = blown - k * 0.4; if (age < 0) return;
    const hit = beats.find(at => tick >= at && tick < at + 9), since_ = hit === undefined ? -1 : tick - hit, swells = tick - 77 - k * 0.5;
    const i = age < 10 ? Math.floor(age / 3.4) : blown >= 0 ? (out < 7 ? 8 : out < 13 ? 9 : 10 + Math.floor((out - 13) / 4.6)) : hit !== undefined ? (since_ < 4 ? 4 : since_ < 7 ? 5 : 3) : swells < 0 ? (age < 13 ? 4 : 3) : swells < 4 ? 6 : 6 + Math.floor(tick / 3 + k) % 2;
    if (i > 13) return;
    stand(k, i, swells > 2 && blown < 0 ? {scale: big * s * (1 + 0.012 * (tick % 4 < 2 ? 1 : -1))} : {});
    const crown = hit !== undefined && blown < 0 ? Math.floor(since_ / 2.25) : blown >= 0 && blown < 10 ? Math.floor(blown / 2.5) : -1;
    if (crown >= 0) still('beat', 4, crown, to.x + flip * x * big, to.y + (y - (k ? 88 : 156) * s - since_ * 1.4) * big, {layer: y > 30 ? 'top' : 'under', scale: big * (k ? s : 1.7)});
  });
  if (blown >= 8 && blown < 50) still('cloud', 8, blown < 13 ? 1 : 2 + Math.floor((blown - 13) / 6.2), to.x, heart - (6 + Math.max(0, blown - 13) * 0.4) * big, {layer: 'top', flip, scale: big * 1.24});
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.8 : 1.28)});

  for (let i = 0; i < 46; i++) { // earth and moss where they come up, spores off the caps; then spores, dust and pieces
    const pop = i < 8, early = !pop && i < 18, own = RING[pop ? i : (i * 3) % 8], age = pop ? tick - own[3] : early ? tick - 47 - (i - 8) * 3.4 : blown - 1 - some(i, 1) * 9, life = pop ? 14 : early ? 24 : 30 + 28 * some(i, 2); if (age < 0 || age >= life || (pop || early) && blown > 2) continue;
    const t = age / life, side = (i + (i >> 2)) % 2 ? 1 : -1, clip = pop ? 'puff' : early ? 'spore' : ['spore', 'puff', 'spore', 'bit'][i % 4], count = clip === 'puff' ? 5 : 4;
    const x = to.x + (pop ? flip * own[0] + side * 6 * t : early ? flip * own[0] + side * (6 + 26 * t) : side * (22 + 142 * some(i, 3) * (1 - (1 - t) ** 1.8)) + (clip === 'spore' ? 7 * Math.sin(age / 5 + i) : 0)) * big;
    const y = to.y + (pop ? own[1] - 4 - 8 * t : early ? own[1] - 100 * own[2] - 40 * Math.sin(Math.PI * t * 0.8) : clip === 'spore' ? -(20 + 130 * some(i, 5)) + 40 * t * t - 30 * t + (some(i, 4) - 0.5) * 60 : clip === 'puff' ? (some(i, 4) - 0.8) * 90 - 30 * t : (some(i, 4) - 0.5) * 44 - (50 + 110 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t))) * big;
    still(clip, count, clip === 'puff' ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 4 + i) % 4, x, y, {layer: pop && own[1] < 30 || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (pop ? 1.3 : 1.15 - 0.3 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...MUSHROOM_RING, draw: drawMushroomRing});
