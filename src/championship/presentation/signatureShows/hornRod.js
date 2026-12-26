// 雷角電轟 of the thunder-horn beetle (GR22). Behind the beetle its own horn breaks out of the floor, golden, as high as a tower, in
// a foot of navy plates; thunder falls from the sky into its tip and winds round it; the horn bows over and throws all of it at
// the foe in one thick golden bolt, which breaks out of the foe on all sides.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The bolt is laid from pieces drawn for every
// 15 degrees, so it runs in any direction (pack `horn-rod`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const HORN_ROD = Object.freeze({pack: 'horn-rod', strike: 86, lands: [85, 75, 0.39], latest: 112, ticks: 168, after: 64, leave: 132});

const CALL = 56, THROW = 81, TIPS = [[46, -186], [98, -161], [114, -150]]; // thunder falls; the bolt leaves; the tip: upright, bowing, bowed

export function drawHornRod(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = HORN_ROD;
  if (!parts.ready(pack) || tick < 0 || since >= HORN_ROD.after) return false;
  const {size, heart, ...way} = layout(show), flip = Math.abs(to.x - from.x) < 1 ? show.side || 1 : way.flip, blown = since ?? Math.min(tick - HORN_ROD.strike, -0.01), near = size * clamp(Math.max(to.height / 108, to.width / 100) / size, 0.8, 1.3), big = size * 1.12;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = {x: from.x - flip * (from.width * 0.42 + 12 * size), y: from.y - 5 * size}, tip = n => ({x: foot.x + flip * TIPS[n][0] * big, y: foot.y + TIPS[n][1] * big}), top = tip(0), bowed = tip(2);
  /** Thunder from one point to another, as far as `share` of the way: pieces end to end, each turned to the nearest 15 degrees. */
  const thunder = (a, b, share, thin, layer, scale) => {
    const dx = b.x - a.x, dy = b.y - a.y, long = Math.hypot(dx, dy) || 1, pull = Math.max(scale, long / (60 * 26)), n = Math.max(1, Math.round(long / (60 * pull))), side = Math.sign(dx) || 1;
    const angle = clamp(Math.round(Math.atan2(dy, Math.abs(dx)) * 12 / Math.PI), -6, 6) * 15;
    for (let k = 0; k < Math.ceil(n * share); k++) still(`bolt-${angle}`, 3, thin ? 2 : (k + Math.floor(tick / 2)) % 2, a.x + dx * (k + 0.5) / n, a.y + dy * (k + 0.5) / n, {layer, flip: side, scale: pull});
  };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('horn', 15, 4, foot.x, foot.y, {layer: 'under', scale: big, alpha}); if (blown >= 0) still('strike', 6, 3, to.x, heart, {layer: 'top', flip: 1, scale: near, alpha});
    return true;
  }

  const shake = tick < 40 ? (tick % 4 < 2 ? 1.4 : -1.4) * size : tick >= CALL && tick < CALL + 10 ? (tick % 4 < 2 ? 2 : -2) * size : 0;
  if (tick >= 12 && tick < 24) still('floor', 6, Math.floor((tick - 12) / 2), foot.x, foot.y, {layer: 'under', scale: size * 0.6}); // where it will come up
  // The horn: 0-3 comes up, 4 stands, 5-7 full of thunder, 8-9 bows over, 10-14 goes to pieces.
  if (tick >= 20 && blown < 34) still('horn', 15, tick < 40 ? Math.floor((tick - 20) / 5) : tick < CALL ? 4 : tick < THROW - 3 ? 5 + Math.floor(tick / 3) % 3 : tick < THROW ? 8 : blown < 12 ? 9 : 10 + Math.floor((blown - 12) / 4.5), foot.x + shake, foot.y, {layer: 'under', scale: big});
  if (tick >= CALL - 3 && tick < CALL + 13 && blown < 0) thunder({x: top.x - flip * 22 * big, y: top.y - 300 * big}, top, (tick - CALL + 4) / 3 > 1 ? 1 : (tick - CALL + 4) / 3, tick >= CALL + 8, 'under', big);
  if (tick >= CALL && tick < CALL + 12) still('strike', 6, Math.floor((tick - CALL) / 2), top.x, top.y, {layer: 'under', scale: size * 0.62});
  // The throw.
  if (tick >= THROW && blown < 13) {
    const share = blown < 0 ? clamp((blown + 5.2) / 5) : 1, long = Math.hypot(to.x - bowed.x, heart - bowed.y) || 1, stop = 1 - Math.min(0.5, to.width * 0.34 / long), foe = {x: mix(bowed.x, to.x, stop), y: mix(bowed.y, heart, stop)}; // to the edge of its body
    thunder(bowed, foe, share, blown >= 9, 'top', size * 1.3);
    still('strike', 6, 2 + Math.floor(tick / 2) % 2, bowed.x, bowed.y, {layer: 'top', scale: size * 0.42});
  }
  if (blown >= 0 && blown < 28) still('strike', 6, blown < 4 ? Math.floor(blown / 2) : blown < 14 ? 2 + Math.floor(blown / 2.5) % 2 : 4 + Math.floor((blown - 14) / 7), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip: Math.floor(blown / 5) % 2 ? 1 : -1, scale: near * 1.1});
  if (blown >= 0 && blown < 30) still('floor', 6, Math.floor(blown / 5), to.x, to.y, {layer: 'under', flip: 1, scale: near * 1.1});

  for (let i = 0; i < 46; i++) { // splinters where it comes up, sparks along the horn, then both from the foe
    const kind = i < 10 ? 0 : i < 22 ? 1 : 2, age = kind === 0 ? tick - 21 - some(i, 1) * 8 : kind === 1 ? tick - CALL - (i - 10) * 2 : blown - some(i, 1) * 8, life = [20, 13, 24 + 20 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, chip = kind === 0 || kind === 2 && i % 4 === 0, clip = chip ? 'chip' : 'spark', i4 = chip ? Math.floor(age / 3 + i) % 4 : Math.min(3, Math.floor(t * 4)), alpha = t > 0.86 ? (1 - t) / 0.14 : 1;
    if (kind === 1) { const k = some(i, 3); still(clip, 4, i4, mix(foot.x, top.x, k * k) + side * (16 + 34 * t) * size, mix(foot.y, top.y, k) + 20 * t * size, {layer: 'under', flip: side}); continue; }
    const spot = kind ? {x: to.x, y: to.y} : foot, scale = kind ? near : size, out = kind ? 18 + 36 * some(i, 6) + 110 * some(i, 3) * (1 - (1 - t) ** 1.7) : 30 + 60 * some(i, 3) * t, high = kind ? 60 + 120 * some(i, 5) : 30 + 34 * some(i, 5);
    still(clip, 4, i4, spot.x + side * out * scale, spot.y + ((some(i, 4) - 0.4) * (kind ? 44 : 14) - high * Math.sin(Math.PI * Math.min(1, 0.12 + 0.9 * t))) * scale, {layer: kind && i % 3 ? 'top' : 'under', flip: side, scale, alpha});
  }
  return true;
}

/** Its own drawings carry the thrust: nothing moves its body. */
export const show = Object.freeze({...HORN_ROD, draw: drawHornRod});
