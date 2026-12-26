// 銀河正義拳 of the star sheriff (AW16, move 470). His badge, as wide as a house, comes down flat under the foe; round it stars light
// up at its six points, one after the other. Over him a small galaxy turns, winds up and is a glove, bigger than the foe, gold
// on its knuckles; with the last star it flies, and the whole badge flashes when it strikes.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The glove is drawn from five sides and
// flies in any direction (pack `star-badge`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const STAR_BADGE = Object.freeze({pack: 'star-badge', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const STAMP = 20, LAMPS = 28, GO = 72; // the badge is down; the first star, then one every 7 ticks; the glove flies

export function drawStarBadge(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = STAR_BADGE;
  if (!parts.ready(pack) || tick < 0 || since >= STAR_BADGE.after) return false;
  const {size, chest, heart, flip, ux, heading} = layout(show), blown = since ?? Math.min(tick - STAR_BADGE.strike, -0.01), waits = since == null && tick >= STAR_BADGE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The glove begins over him, or beside him where the foe is straight away from the viewer, and stops before the foe, so that that is still seen.
  const away = heading[0] === 'U', home = heading === 'U' ? {x: from.x - flip * 108 * size, y: chest - 22 * size} : {x: from.x - flip * 26 * Math.abs(ux) * size, y: chest - 112 * size}, dx = to.x - home.x, dy = heart - home.y, far = Math.hypot(dx, dy) || 1, stop = {x: to.x - dx / far * 74 * big, y: heart - dy / far * (away ? 40 : 60) * big};
  const point = n => { const a = -Math.PI / 2 + n * Math.PI / 3; return {x: to.x + Math.cos(a) * 140 * 1.06 * big, y: to.y + (Math.sin(a) * 84 * 1.06 - 5) * big}; };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('badge', 8, blown < 0 ? 3 : 4, to.x, to.y, {layer: 'under', scale: big * 1.06, alpha}); for (let n = 0; n < 6; n++) { const p = point(n); still('lamp', 5, 1, p.x, p.y, {layer: p.y > to.y ? 'top' : 'under', alpha}); }
    still(`glove-${heading}`, 5, 0, blown < 0 ? home.x : stop.x, blown < 0 ? home.y : stop.y, {layer: 'under', flip, scale: blown < 0 ? size * 0.7 : big, alpha}); if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The badge: 0-1 comes down, 2-4 lies and shines more and more, 5 flashes, 6-7 goes to pieces.
  const lit = Math.floor((tick - LAMPS) / 7) + 1;
  if (tick >= 8 && blown < 34) {
    const fall = clamp((tick - 8) / (STAMP - 8)), i = tick < 15 ? 0 : tick < STAMP ? 1 : tick < STAMP + 3 || blown >= 0 && blown < 7 ? 5 : blown >= 22 ? 6 + Math.floor((blown - 22) / 6) : lit < 3 ? 2 : lit < 6 ? 3 : 3 + Math.floor(tick / 5) % 2;
    const jolt = tick >= STAMP && tick < STAMP + 6 || blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 2 : -2) * big : 0;
    still('badge', 8, i, to.x + jolt, to.y - 190 * (1 - fall ** 2) * big, {layer: 'under', scale: big * (1.06 + 0.3 * (1 - fall))});
  }
  for (let n = 0; n < 6; n++) { // 0 lights up, 1-2 glows, 3-4 goes out
    const age = tick - LAMPS - n * 7, out = blown - 12 - n * 1.5; if (age < 0 || out >= 10) continue;
    const p = point(n); still('lamp', 5, out >= 0 ? 3 + Math.floor(out / 5) : age < 4 ? 0 : 1 + Math.floor(tick / 6 + n) % 2, p.x, p.y, {layer: p.y > to.y ? 'top' : 'under', scale: big * (blown >= 0 && blown < 7 ? 1.35 : 1)});
  }

  // The galaxy gathers (0-3 by turns), winds up (4-5) and is the glove.
  if (tick >= 26 && tick < 59) { const age = tick - 26, i = age < 5 ? 0 : age < 10 ? 1 : age < 24 ? 2 + Math.floor(age / 4) % 2 : age < 28 ? 4 : 5; still('galaxy', 6, i, home.x, home.y, {layer: 'under', flip, scale: size * 1.15}); }
  const t = waits ? 0.42 + 0.03 * Math.sin(tick / 3) : clamp((blown + STAR_BADGE.strike - GO) / (STAR_BADGE.strike - GO)) ** 1.7;
  if (tick >= 52 && blown < 20) {
    const come = smooth((tick - 52) / 9), back = tick < GO ? 20 * smooth((tick - 62) / 8) * size : 20 * (1 - t) * size, push = blown >= 0 ? 14 * (1 - Math.exp(-blown / 3)) * big : 0, i = blown < -1 ? Math.floor(tick / 3) % 2 : blown < 8 ? 2 : 3 + Math.floor((blown - 8) / 6);
    const shake = tick > 62 && tick < GO || waits || blown >= 0 && blown < 6 ? (tick % 4 < 2 ? 1.8 : -1.8) * size : 0, x = mix(home.x, stop.x, t) + (push - back) * dx / far + shake, y = mix(home.y, stop.y, t) + (push - back) * dy / far;
    still(`glove-${heading}`, 5, i, x, y, {layer: 'under', flip, scale: mix(size * mix(0.25, 0.86, come), big * 1.1, clamp(t * 1.4)) * (blown >= 0 && blown < 4 ? 1.1 : 1)});
  }
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big});

  for (let i = 0; i < 50; i++) { // dust the badge throws up; stars drawn in to the galaxy; what the glove loses; then stars over the field
    const kind = i < 10 ? 0 : i < 20 ? 1 : i < 28 ? 2 : 3, born = [STAMP, 24 + (i - 10) * 2.6, GO + 4 + (i - 20) * 1.4, 0][kind], age = kind < 3 ? tick - born : blown - some(i, 1) * 8, life = [16, 16, 18, 26 + 26 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const k = age / life, side = i % 2 ? 1 : -1, a = i * 2.4, i4 = Math.min(3, Math.floor((kind === 1 ? 1 - k : k) * 4)), clip = i % 3 ? 'star' : 'dust', out = 1 - (1 - k) ** 2;
    if (kind === 0) still(clip, 4, i4, to.x + Math.cos(i * 0.63) * (90 + 84 * out) * big, to.y + (Math.sin(i * 0.63) * (54 + 50 * out) - 18 * Math.sin(Math.PI * k)) * big, {layer: 'under', flip: side, scale: big * 1.3});
    else if (kind === 1) still(clip, 4, i4, home.x + Math.cos(a) * 124 * (1 - k) * size, home.y + Math.sin(a) * 76 * (1 - k) * size, {layer: 'under', flip: side, scale: size * 1.1});
    else if (kind === 2) { const q = clamp((born + 1 - GO) / 14) ** 1.7; still(clip, 4, i4, mix(home.x, stop.x, q) + side * (10 + 34 * some(i, 5)) * size * dy / far, mix(home.y, stop.y, q) + (side * (10 + 34 * some(i, 5)) * -dx / far + 16 * k) * size, {layer: 'under', flip: side, scale: size * 1.3}); }
    else still(clip, 4, i4, to.x + Math.cos(a) * (44 + (50 + 90 * some(i, 4)) * out) * big, heart + (Math.sin(a) * (40 + 78 * out) + 34 * k * k) * big, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * 1.3});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...STAR_BADGE, draw: drawStarBadge});
