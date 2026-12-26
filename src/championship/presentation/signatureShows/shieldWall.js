// 星衛聖刃 of the star knight (AW03, move 326). Stars light up on the floor before the caster and six tall shields rise out of them
// side by side. In step they march to the foe and close round it in a half ring; then a giant sword of steel and light draws
// back behind them, and runs out between two of the shields.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The shields march in any direction (pack
// `shield-wall`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const SHIELD_WALL = Object.freeze({pack: 'shield-wall', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const SLOTS = [3, 33, 62, 90, 118, 176].map(a => a * Math.PI / 180), COS = 0.743, SIN = 0.669; // the half ring, with a gap for the sword; its way

export function drawShieldWall(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SHIELD_WALL;
  if (!parts.ready(pack) || tick < 0 || since >= SHIELD_WALL.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SHIELD_WALL.strike, -0.01), waits = since == null && tick >= SHIELD_WALL.strike, big = size * clamp(Math.max(to.height / 104, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const ring = j => ({x: to.x + Math.cos(SLOTS[j]) * 134 * big * flip, y: to.y - 2 * big - Math.sin(SLOTS[j]) * 56 * big});
  const blade = (along, i, more) => still('sword', 9, i, to.x + flip * COS * along * big, heart + SIN * along * big, {layer: 'under', flip, scale: big * 1.12, ...more});
  // The sword comes out between slot 4 and slot 5: before all others, behind the last one.
  const wall = [3, 2, 4, 1, 0, 'sword', 5];

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const j of wall) if (j === 'sword') blade(blown < 0 ? -215 : -112, 3, {alpha}); else { const at = ring(j); still(j % 5 ? 'shield' : 'turned', 8, blown < 0 ? 2 : 4, at.x, at.y - 58 * big, {layer: 'under', flip: j < 3 ? flip : -flip, scale: big * 0.88, alpha}); }
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The line before the caster, across its way to the foe, and how it marches: five steps, all together.
  const dx = to.x - from.x, dy = (to.y - from.y) / 0.6, floor = Math.hypot(dx, dy), ux = floor > 1 ? dx / floor : flip, uy = floor > 1 ? dy / floor : 0;
  const steps = clamp((tick - 38) / 6, 0, 5), n = Math.min(4, Math.floor(steps)), step = steps - n, gone = (n + smooth(step * 1.5)) / 5, hop = steps > 0 && steps < 5 ? Math.sin(Math.PI * clamp(step * 1.5)) * 13 : 0;
  const line = j => { const off = (j - 2.5) * 40 * size * flip * (uy < -0.3 ? -1 : 1), way = mix(Math.min(72 * size, floor * 0.4), floor, gone); return {x: from.x + ux * way - uy * off + Math.abs(ux) * off * 0.42, y: from.y + (uy * way + ux * off) * 0.6}; };
  const close = smooth((tick - 50) / 17), place = j => { const a = line(j), b = ring(j); return {x: mix(a.x, b.x, close), y: mix(a.y, b.y, close)}; };

  for (let j = 0; j < 6; j++) { // the stars they rise from
    const age = tick - 11 - j * 2; if (age >= 0 && age < 24) { const at = line(j); still('mark', 5, age < 3 ? 0 : age < 6 ? 1 : age < 16 ? 2 : age < 20 ? 3 : 4, at.x, at.y, {layer: 'under', scale: size}); }
  }
  // 0-1 rises out of light, 2 stands, 3-4 its star lights up, 5-7 to pieces. The sword: 0-1 of light, 2-4 shines, 5 white, 6-8 to pieces.
  const order = close >= 1 ? wall : [0, 1, 2, 3, 4, 5].sort((a, b) => place(a).y - place(b).y);
  for (const j of close >= 1 ? order : [...order.filter(j => j !== 5), 'sword', 5]) {
    if (j === 'sword') {
      if (blown >= 0 && blown < 4) still('burst', 7, Math.floor(blown / 2), to.x, heart, {layer: 'under', flip, scale: big * 1.12});
      if (tick < 58 || blown >= 36) continue;
      const push = blown < 0 ? (waits ? 0 : clamp((blown + 4) / 4)) ** 1.5 : 1, along = mix(-200 - 26 * smooth((tick - 70) / 11) + (waits ? 4 * Math.sin(tick / 4) : 0), -108, push) + (blown > 0 ? 7 * Math.exp(-blown / 5) : 0);
      const shake = blown >= 0 && blown < 8 || tick > 72 && blown < 0 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0;
      blade(along + shake, tick < 61 ? 0 : tick < 64 ? 1 : blown >= -2 && blown < 3 && !waits ? 5 : blown < 20 ? 2 + Math.floor(tick / 6) % 3 : 6 + Math.floor((blown - 20) / 5.4));
      continue;
    }
    const born = 15 + j * 2, over = blown - 24 - some(j, 1) * 6; if (tick < born || over >= 15) continue;
    const at = place(j), side = close >= 1 ? j % 5 === 0 : Math.abs(ux) > 0.6 && close < 0.6;
    const i = over >= 0 ? 5 + Math.floor(over / 5) : tick < born + 4 ? 0 : tick < born + 8 ? 1 : blown >= 0 && blown < 9 ? 4 : tick >= 66 && tick < 72 || blown > 0 || waits && Math.floor(tick / 5) % 2 ? 3 : 2;
    const push = blown >= 0 && blown < 10 ? Math.sin(blown / 10 * Math.PI) * 9 : 0, scale = mix(size * 0.95, big * 0.88, close) * (tick >= 66 && tick < 69 ? 1.08 : 1);
    still(side ? 'turned' : 'shield', 8, i, at.x + Math.cos(SLOTS[j]) * push * flip * big, at.y - (66 + hop) * scale, {layer: 'under', flip: close >= 1 ? (j < 3 ? flip : -flip) : -flip, scale});
  }
  if (blown >= 4 && blown < 28) still('burst', 7, 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: 'top', flip});

  for (let i = 0; i < 52; i++) { // sparks under each step; light that runs to the blade; splinters of all of it
    const kind = i < 12 ? 0 : i < 22 ? 1 : 2, age = kind === 0 ? tick - 42 - Math.floor(i / 3) * 6 : kind === 1 ? (tick - 60 - (i - 12) * 2.2) % (waits ? 24 : 1e9) : blown - (i % 3 ? 0 : 24) - some(i, 1) * 7, life = [11, 16, 22 + 14 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1;
    if (kind === 0) { const at = place((i * 5) % 6); still('glint', 4, Math.floor(t * 4), at.x + side * (12 + 20 * t) * size, at.y - 18 * Math.sin(Math.PI * t) * size, {layer: 'under', scale: size}); continue; }
    if (kind === 1) { const k = -40 - 190 * some(i, 3), off = side * 62 * (1 - t); still('glint', 4, 3 - Math.floor(t * 4), to.x + flip * (COS * k + SIN * off) * big, heart + (SIN * k - COS * off) * big, {layer: 'under', scale: big * 1.2}); continue; }
    const a = some(i, 3) * Math.PI * 2, r = (58 + 92 * some(i, 4)) * (0.7 + 0.5 * (1 - (1 - t) ** 2)) * big, x = to.x + Math.cos(a) * r, y = heart + (Math.sin(a) * r * 0.7 - 34 * Math.sin(Math.PI * t) * big + 44 * t * t * big);
    if (i % 2) still('chip', 4, Math.floor(age / 4 + i) % 4, x, y, {layer: i % 3 ? 'top' : 'under', flip: i % 4 > 1 ? 1 : -1, scale: big * (1.1 - 0.4 * t)}); else still('glint', 4, Math.floor(t * 4), x, y, {layer: i % 3 ? 'top' : 'under', scale: big * 1.2});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SHIELD_WALL, draw: drawShieldWall});
