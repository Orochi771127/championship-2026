// 滾岩重擊 of the rock-armoured digger (GR02, move 64). Stones and crystals jump out of the ground and hold together; the lump
// rolls round it and at the foe, picks up all that lies on its way and gets as big as a house. It rolls right over the foe, and on the far
// side it goes to pieces: a crown of crystals shoots up.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. It rolls to R, DR and D; the other ways are
// the same drawings mirrored or run backwards (pack `crystal-boulder`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CRYSTAL_BOULDER = Object.freeze({pack: 'crystal-boulder', strike: 86, latest: 112, ticks: 172, after: 74, leave: 132});

const OVER = 13; // ticks from the blow to the far side

export function drawCrystalBoulder(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CRYSTAL_BOULDER;
  if (!parts.ready(pack) || tick < 0 || since >= CRYSTAL_BOULDER.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - CRYSTAL_BOULDER.strike, -0.01), big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.85, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The way along the floor: from behind it, round it, to the foe and on.
  const dx = to.x - from.x, dy = to.y - from.y, apart = Math.hypot(dx, dy / 0.6), ux = apart < 1 ? flip : dx / apart, uy = apart < 1 ? 0 : dy / apart, steep = Math.abs(uy) / 0.6;
  const way = steep < 0.42 ? 'R' : steep < 0.92 ? 'DR' : 'D', back = uy < -0.24, turn = (Math.sign(ux) || 1) * (back && way === 'DR' ? -1 : 1);
  const radius = 84 * big, begin = -104 * size, meet = Math.max(1, apart * 0.4, apart - to.width * 0.36 - radius * 0.7), end = apart + (uy > 0.24 ? 200 : 124) * big;
  const bend = s => 104 * size * Math.cos(clamp(s / (s < 0 ? 150 * size : meet), -1, 1) * Math.PI / 2), round = way === 'D' ? [-flip, 0] : [Math.abs(uy) * Math.sign(uy) * (Math.sign(ux) || 1), -0.6 * Math.abs(ux)], spot = s => ({x: from.x + ux * s + round[0] * bend(s), y: from.y + uy * s + round[1] * bend(s)});
  const go = clamp((tick - 34) / 52) ** 1.9, over = clamp(blown / OVER), s = blown < 0 ? mix(begin, meet, go) : mix(meet, end, over), wait = struck == null && tick > CRYSTAL_BOULDER.strike;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26), at = spot(blown < 0 ? begin : end); if (alpha <= 0) return true;
    if (blown < 0) still(`boulder-${way}`, 6, 0, at.x, at.y - radius * 0.7, {layer: 'under', flip: turn, scale: big * 0.7, alpha}); else { still('spray', 7, 2, at.x, at.y, {layer: 'under', alpha}); still('crush', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The torn floor behind it.
  for (let i = 0; i < 12; i++) {
    const at = mix(begin, end, i / 11), born = at <= meet ? 34 + 52 * ((at - begin) / Math.max(1, meet - begin)) ** (1 / 1.9) - CRYSTAL_BOULDER.strike : (at - meet) / (end - meet) * OVER, age = blown - born; if (age < 0 || blown >= 44) continue;
    const p = spot(at); still('rut', 3, blown > 32 ? 2 : age < 8 ? 0 : 1, p.x, p.y + 3 * size, {layer: 'under', flip: i % 2 ? 1 : -1, scale: big * mix(0.5, 1.05, i / 11)});
  }
  // The ball: four stones at first, then a house.
  const grown = tick < 30 ? 0 : clamp((tick - 30) / 36), house = grown > 0.3, scale = big * (house ? mix(0.56, 1, (grown - 0.3) / 0.7) : mix(0.5, 1.22, smooth((tick - 16) / 30)));
  if (tick >= 16 && blown < OVER) {
    const count = house ? 6 : 4, reach = (house ? 84 : 36) * scale, spin = Math.floor(tick * 0.18 + s / (0.24 * radius) + (wait ? tick * 0.4 : 0)), turned = (spin % count + count) % count, i = back ? count - 1 - turned : turned, p = spot(s);
    const hop = blown < 0 ? 3 * Math.abs(Math.sin(tick * 0.5)) * go * big : Math.sin(Math.PI * over) * to.height * 0.62, layer = (back ? tick < CRYSTAL_BOULDER.strike && s >= 30 * size : uy > 0.24 && s > apart + 96 * big) ? 'top' : 'under';
    still(`${house ? 'boulder' : 'small'}-${way}`, count, i, p.x + (wait ? (tick % 4 < 2 ? 2 : -2) * big : 0), p.y - reach * 0.9 - hop, {layer, flip: turn, scale});
  }
  if (blown >= 0 && blown < 28) still('crush', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5), to.x, heart, {layer: blown < OVER - 3 ? 'under' : 'top', flip, scale: big * 1.05});
  const last = blown - OVER, far = spot(end);
  if (last >= 0 && last < 42) still('spray', 7, last < 9 ? Math.floor(last / 3) : last < 22 ? 3 : 4 + Math.floor((last - 22) / 6.7), far.x, far.y, {layer: uy > 0.24 ? 'top' : 'under', flip: turn, scale: big * (uy > 0.24 ? 0.86 : 1.1)});
  if (last >= 0 && last < 14) still('crush', 7, 2 + Math.floor(last / 3), far.x, far.y - 70 * big, {layer: 'top', scale: big});

  for (let i = 0; i < 22; i++) { // stones and crystals that it picks up: out of the floor and into the ball
    const first = i < 8, born = first ? 12 + i * 1.6 : 32 + (i - 8) * 3.2, age = tick - born; if (age < 0 || age >= 15 || blown > 0) continue;
    const t = age / 15, ahead = begin + (meet - begin) * clamp((born + 15 - 34) / 52) ** 1.9, goal = spot(ahead), side = i % 2 ? 1 : -1, wide = side * (34 + 40 * some(i, 1)) * size, kind = i % 3 === 1 ? 'crystal' : 'stone', k = t * t;
    still(kind, 4, Math.floor(age / 3 + i) % 4, goal.x + (wide * (1 - uy * uy) - uy * wide + ux * 24 * size) * (1 - k), goal.y + (some(i, 2) - 0.3) * 26 * size * (1 - k) - (62 * Math.sin(Math.PI * Math.min(1, t * 0.8)) + 30 * k) * size, {layer: i % 4 ? 'top' : 'under', flip: side, scale: size * 1.05});
  }
  for (let i = 0; i < 46; i++) { // dust behind it; then the pieces
    if (i % 7 === 6) continue; // no more than 48 pictures at once
    const early = i < 12, hit = i < 26, age = early ? tick - 36 - i * 4 : blown - (hit ? 0 : OVER) - some(i, 1) * 5, life = early ? 20 : 26 + 16 * some(i, 2); if (age < 0 || age >= life || early && blown > 4) continue;
    const t = age / life, side = i % 2 ? 1 : -1, home = early ? spot(mix(begin, meet, clamp((i * 4 + 2) / 52) ** 1.9)) : hit ? to : far, kind = early || i % 6 === 5 ? 'dust' : i % 3 === 1 ? 'crystal' : 'stone';
    const x = home.x + side * (early ? 20 + 16 * t : 20 + 128 * some(i, 3) * (1 - (1 - t) ** 1.7)) * big, y = home.y + (early ? -6 - 16 * t : (some(i, 4) - 0.4) * 44 - (kind === 'dust' ? 20 : 50 + 116 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.18 + 0.82 * t))) * big;
    still(kind, kind === 'dust' ? 5 : 4, kind === 'dust' ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 4 + i) % 4, x, y, {layer: early || i % 3 === 0 || hit && Math.abs(x - to.x) < 46 * big ? 'under' : 'top', flip: side, scale: big * (early ? 1.2 : 0.8 + 0.5 * some(i, 6)), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CRYSTAL_BOULDER, draw: drawCrystalBoulder});
