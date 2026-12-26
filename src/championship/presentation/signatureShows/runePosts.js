// 聖銘刃爪 of the white wolf monk (AW49, move 447). Four training posts of pale wood come up out of light round the foe, a rope
// with paper tags behind it. A paw of light leaps from one to the next and strikes, and on each the print of a paw begins to
// shine. When all four shine, so does the floor, and a giant claw of light rakes across from post to post.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `rune-posts`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const RUNE_POSTS = Object.freeze({pack: 'rune-posts', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const SPOTS = [[-126, 30], [70, -46], [126, 30], [-70, -46]]; // where the posts stand, in the order in which they are struck
const FIRST = 40, NEXT = 8, RAISED = 69; // the blows on the posts; the great claw appears

export function drawRunePosts(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = RUNE_POSTS;
  if (!parts.ready(pack) || tick < 0 || since >= RUNE_POSTS.after) return false;
  const {size, chest, heart, flip} = layout(show), blown = since ?? Math.min(tick - RUNE_POSTS.strike, -0.01), waits = since == null && tick >= RUNE_POSTS.strike, big = size * clamp(Math.max(to.height / 104, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const spot = n => ({x: to.x + flip * SPOTS[n][0] * big, y: to.y + SPOTS[n][1] * big, layer: SPOTS[n][1] > 0 ? 'top' : 'under'});
  const order = [1, 3, 0, 2]; // those behind first

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('seal', 4, 1, to.x, to.y, {layer: 'under', alpha}); still('rope', 4, 0, to.x, to.y, {layer: 'under', alpha}); for (const n of order) { const p = spot(n); still('post', 10, 5, p.x, p.y, {layer: p.layer, scale: big * 0.92, alpha}); }
    if (blown >= 0) { still('claw', 5, 2, to.x + flip * 62 * big, heart - 8 * big, {layer: 'under', flip, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The floor shines when the last post does.
  const glow = tick - FIRST - NEXT * 3; if (glow >= 0 && blown < 26) still('seal', 4, glow < 5 ? 0 : blown < 20 ? 1 + Math.floor(tick / 4) % 2 : 3, to.x, to.y, {layer: 'under', scale: big * mix(0.6, 1.04, smooth(glow / 6))});
  if (tick >= 32 && blown < 15) still('rope', 4, blown < 3 ? Math.floor(tick / 6) % 2 : blown < 9 ? 2 : 3, to.x, to.y, {layer: 'under', scale: big * mix(0.8, 1, smooth((tick - 32) / 5))});

  // A post: 0-2 comes up, 3 stands, 4 is struck, 5-6 shines, 7-9 to pieces.
  for (const n of order) {
    const p = spot(n), born = 12 + n * 3, hit = tick - FIRST - n * NEXT, out = blown - 15 - n * 2.5; if (tick < born || out >= 15) continue;
    const i = tick < born + 12 ? Math.floor((tick - born) / 4) : hit < 0 ? 3 : hit < 3 || blown >= 0 && blown < 4 ? 4 : out >= 0 ? 7 + Math.floor(out / 5) : 5 + Math.floor(tick / 6 + n) % 2;
    const sway = hit >= 0 && hit < 9 ? Math.sin(hit * 1.4) * 6 * (1 - hit / 9) : blown >= 0 && blown < 10 ? Math.sin(blown * 1.4) * 5 * (1 - blown / 10) : 0;
    still('post', 10, i, p.x + sway * big, p.y, {layer: p.layer, scale: big * 0.92 * (hit >= 0 && hit < 3 ? 1.06 : 1)});
    const pad = {x: p.x, y: p.y - 72 * big}; if (hit >= 0 && hit < 12) still('hit', 4, Math.floor(hit / 3), pad.x, pad.y, {layer: p.layer, scale: big * 1.3});
  }

  // The paw of light that strikes them: from its master to the first, then from post to post.
  for (let n = 0; n < 4; n++) {
    const age = tick - FIRST - n * NEXT + NEXT; if (age < 0 || age >= NEXT) continue;
    const a = n ? spot(n - 1) : {x: from.x, y: chest + 72 * big}, b = spot(n), k = age / NEXT, x = mix(a.x, b.x, k), y = mix(a.y, b.y, k) - (72 + 46 * Math.sin(Math.PI * k)) * big, way = Math.sign(b.x - a.x) || flip;
    still('claw', 5, k < 0.5 ? 1 : 2, x, y, {layer: 'under', flip: way, scale: size * 0.46}); still('spark', 4, 1, x - way * 26 * size, y - 8 * size, {layer: 'under', scale: size});
  }

  const burst = (i, layer, scale) => still('burst', 7, i, to.x, heart, {layer, flip, scale: big * scale});
  if (blown >= 0 && blown < 7) burst(blown < 2 ? 0 : 1, 'under', 1.5);

  // The great claw: 0 raised over the posts behind, 1 rakes across, 2 has struck, 3-4 to pieces.
  if (tick >= RAISED && blown < 28) {
    const come = smooth((tick - RAISED) / 8), t = waits ? 0 : smooth((blown + 5) / 6), up = {x: to.x - flip * (92 + 8 * come) * big, y: heart - 112 * big}, down = {x: to.x + flip * 88 * big, y: heart + 2 * big};
    const i = t <= 0.1 ? 0 : blown < 1.5 ? 1 : blown < 14 ? 2 : 3 + Math.floor((blown - 14) / 7), shake = t <= 0 && tick > RAISED + 6 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    still('claw', 5, i, mix(up.x, down.x, t) + shake, mix(up.y, down.y, t) + 20 * (1 - come) * big - 30 * Math.sin(Math.PI * t) * big, {layer: 'under', flip, scale: big * mix(0.5, 1.12, come)});
  }

  if (blown >= 7 && blown < 31) burst(2 + Math.floor((blown - 7) / 4.9), 'top', 1.14);
  if (blown >= -1.5 && !waits && blown < 20) still('slash', 5, blown < 0 ? 0 : blown < 4 ? 1 : 2 + Math.floor((blown - 4) / 5.4), to.x, heart - 4 * big, {layer: blown < 2 ? 'top' : 'under', flip, scale: big * 1.12});

  for (let i = 0; i < 50; i++) { // chips from each post; light that gathers in the claw; then sparks, and pieces of the posts
    const kind = i < 16 ? 0 : i < 24 ? 1 : i < 38 ? 2 : 3, age = kind === 0 ? tick - FIRST - (i % 4) * NEXT : kind === 1 ? (tick - RAISED - (i - 16) * 1.5) % (waits ? 14 : 1e9) : kind === 2 ? blown - some(i, 1) * 5 : blown - 15 - (i % 4) * 2.5, life = [15, 12, 26 + 20 * some(i, 2), 20][kind]; if (age < 0 || age >= life || kind === 1 && blown > -5 && !waits) continue;
    const k = age / life, side = i % 2 ? 1 : -1, a = i * 2.4, out = 1 - (1 - k) ** 2, chip = kind === 3 || kind === 0 && i % 3 === 0, p = spot(i % 4);
    const x = kind === 1 ? to.x - flip * 98 * big + Math.cos(a) * 96 * (1 - k) * big : kind === 2 ? to.x + Math.cos(a) * (50 + (30 + 100 * some(i, 4)) * out) * big : p.x + (side * (8 + 44 * some(i, 3) * out)) * big;
    const y = kind === 1 ? heart - 112 * big + Math.sin(a) * 84 * (1 - k) * big : kind === 2 ? heart + (Math.sin(a) * (46 + 70 * out) + 40 * k * k) * big : p.y - ((kind ? 20 + 100 * some(i, 5) * (1 - k * k) : 72) + 34 * Math.sin(Math.PI * k) - (kind ? 0 : 50 * k * k)) * big;
    still(chip ? 'chip' : 'spark', 4, chip ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(k * 4)), x, y, {layer: kind === 2 ? i % 3 ? 'top' : 'under' : kind === 1 ? 'under' : p.layer, flip: side, scale: big * (chip ? 1 : 1.3), alpha: k > 0.86 ? (1 - k) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...RUNE_POSTS, draw: drawRunePosts});
