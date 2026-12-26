// 雪晶吐息 of the snow-crystal dragon (GR36, move 128). It breathes snow and crystals at the foe; the snow heaps up behind and
// round it, ball upon ball, into a snowman twice as tall as a partner: a little dragon with horns of ice, coal eyes, wings and
// a blue scarf. It puffs itself up, cracks run through it, and it bursts into snow and crystals.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The breath goes to any side, its crystals
// are drawn for every 15 degrees (pack `snow-dragon`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const SNOW_DRAGON = Object.freeze({pack: 'snow-dragon', strike: 86, lands: [92, 73, 0.42], latest: 112, ticks: 168, after: 66, leave: 132});

export function drawSnowDragon(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SNOW_DRAGON;
  if (!parts.ready(pack) || tick < 0 || since >= SNOW_DRAGON.after) return false;
  const {size, heart, flip, ux} = layout(show), blown = since ?? Math.min(tick - SNOW_DRAGON.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 104 * big; // the snowman's pivot is 90 above the floor, it stands a little behind the foe

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('dragon', 14, blown < 0 ? 4 : 7, to.x, mid, {layer: 'under', flip, alpha}); still('drift', 7, 3, to.x, to.y + 12 * big, {layer: 'top', alpha}); if (blown >= 0) still('cloud', 8, 4, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // 0 a heap, 1 its body, 2 a head, 3-4 a dragon, 5 breathes in, 6-7 cracks, 8-13 to pieces.
  if (tick >= 25 && blown < 28) {
    const i = tick < 32 ? 0 : tick < 40 ? 1 : tick < 49 ? 2 : tick < 53 ? 3 : tick < 70 ? 4 + Math.floor((tick - 53) / 6) % 2 : tick < 78 ? 6 : blown < 1 ? 7 : 8 + Math.floor((blown - 1) / 4.6);
    const born = [25, 32, 40, 49].findLast(at => tick >= at), pop = i < 5 && tick - born < 7 ? 0.09 * Math.sin((tick - born) / 7 * Math.PI) : 0, puff = tick < 64 || blown >= 1 ? 0 : 0.08 * clamp((tick - 66) / 18) ** 2, shake = tick >= 70 && blown < 1 ? (tick % 4 < 2 ? 1 : -1) * (0.6 + 1.6 * clamp((tick - 70) / 14)) : 0;
    const scale = big * (1 + pop + puff + (blown >= 1 ? 0.08 : 0));
    still('dragon', 14, i, to.x + shake * big, mid + 90 * (big - scale), {layer: 'under', flip, scale});
  }
  if (tick >= 24 && blown < 18) still('drift', 7, tick < 39 ? Math.floor((tick - 24) / 5) : blown < 3 ? 3 : 4 + Math.floor((blown - 3) / 5.1), to.x, to.y + 12 * big, {layer: 'top', flip});

  // The breath: billows that get wider on their way, crystals between them.
  const mouth = {x: from.x + flip * from.width * 0.42 * Math.max(0.3, Math.abs(ux)), y: from.y - from.height * 0.58}, goal = {x: to.x, y: to.y - 44 * big}, long = Math.hypot(goal.x - mouth.x, goal.y - mouth.y) || 1, nx = -(goal.y - mouth.y) / long, ny = (goal.x - mouth.x) / long;
  const turn = goal.x < mouth.x ? -1 : 1, slope = clamp(Math.round(Math.atan2(goal.y - mouth.y, Math.abs(goal.x - mouth.x)) * 12 / Math.PI), -6, 6) * 15;
  for (let i = 0; i < 44; i++) {
    const age = tick - 12 - i * 0.92, life = 15; if (age < 0 || age >= life || blown > 0) continue;
    const t = age / life, ice = i % 3 === 2, wide = (some(i, 3) * 2 - 1) * (4 + 46 * t) * big, k = ice ? t * 1.02 : t * 0.96, layer = k > 0.58 ? 'under' : 'top';
    const x = mix(mouth.x, goal.x, k) + nx * wide, y = mix(mouth.y, goal.y, k) + ny * wide - (k > 0.6 ? (k - 0.6) * 60 * some(i, 4) * big : 0);
    if (ice) draw(`spear-${slope}`, 0.5, x, y, {layer, flip: turn, scale: size * (0.7 + 0.5 * t)}); else still('gust', 6, Math.min(5, Math.floor(t * 6)), x, y, {layer, flip: i % 2 ? 1 : -1, scale: size * mix(0.75, 1.5, t)});
  }

  if (blown >= 4 && blown < 48) still('cloud', 8, blown < 13 ? Math.floor((blown - 4) / 4.5) : 2 + Math.floor((blown - 13) / 5.9), to.x, heart - (6 + Math.max(0, blown - 13) * 0.3) * big, {layer: 'top', flip, scale: big * 1.12});
  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.7 : 1.14)});

  for (let i = 0; i < 44; i++) { // snowflakes in the air round it; then crystals, lumps of snow and flakes
    const early = i < 14, age = early ? tick - 30 - i * 3.8 : blown - 1 - some(i, 1) * 8, life = early ? 30 : 30 + 26 * some(i, 2); if (age < 0 || age >= life || early && blown > 2) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = early ? 'flake' : ['crystal', 'lump', 'flake'][i % 3], soft = clip === 'flake';
    const x = to.x + side * (early ? 40 + 100 * some(i, 3) : 22 + 140 * some(i, 3) * (1 - (1 - t) ** 1.8)) * big + (soft ? 9 * Math.sin(age / 6 + i) * big : 0);
    const y = early ? to.y - (190 * some(i, 4) + 40 - 60 * t) * big : soft ? heart - (30 + 90 * some(i, 5) - 84 * t) * big : to.y + ((some(i, 4) - 0.5) * 42 - (56 + 116 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t))) * big;
    still(clip, 4, soft ? (t > 0.8 ? 3 : t > 0.6 ? 2 : Math.floor(age / 6 + i) % 2) : Math.floor(age / 3 + i) % 4, x, y, {layer: early && i % 3 || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (soft ? 0.9 : 1.2 - 0.4 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SNOW_DRAGON, draw: drawSnowDragon});
