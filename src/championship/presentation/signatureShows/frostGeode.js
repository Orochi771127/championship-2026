// 冰核碎晶 of the ice-core stone spirit (MA02, move 310). Two halves of a geode as big as a house come out of the floor left and
// right of the foe, rolled back like the bowls of an open clam, full of blue points; they roll together behind it and shut.
// The core of ice in their middle lights up, brighter and brighter, until the whole stone is white and flies apart in points.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `frost-geode`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const FROST_GEODE = Object.freeze({pack: 'frost-geode', strike: 86, lands: [85, 78, 0.35], latest: 112, ticks: 164, after: 62, leave: 132});

export function drawFrostGeode(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = FROST_GEODE;
  if (!parts.ready(pack) || tick < 0 || since >= FROST_GEODE.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - FROST_GEODE.strike, -0.01), big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const floor = to.y + 2 * big, middle = floor - 108 * big;
  const halves = (i, apart, scale, alpha) => { for (const [clip, s] of [['left', -1], ['right', 1]]) still(clip, 15, i, to.x + s * (90 * scale + apart * big), floor - 100 * scale, {layer: 'under', scale, alpha}); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    halves(blown < 0 ? 6 : 9, 0, big, alpha); still('core', 5, blown < 0 ? 1 : 4, to.x, middle, {layer: 'under', alpha}); still('lip', 7, 2, to.x, to.y + 12 * big, {layer: 'top', alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  if (tick >= 14 && tick < 39) still('dust', 5, Math.floor((tick - 14) / 5), to.x, to.y, {layer: 'under', scale: big * 1.2});
  // 0-1 out of the floor, 2 lies open, 3-4 rolls together, 5 shut, 6-9 lights up, 10-14 flies apart.
  if (tick >= 14 && blown < 25) {
    const i = tick < 24 ? Math.floor((tick - 14) / 5) : tick < 40 ? 2 : tick < 45 ? 3 : tick < 48 ? 4 : tick < 56 ? 5 : tick < 64 ? 6 : tick < 74 ? 7 + Math.floor(tick / 4) % 2 : blown < 0 ? 8 + Math.floor(tick / 3) % 2 : 10 + Math.floor(blown / 5);
    const heat = blown < 0 ? clamp((tick - 60) / 26) : 0, shake = tick >= 48 && tick < 54 || tick < 24 ? 2 : heat * 1.8, rock = i === 2 && tick < 32 ? 1.5 * Math.sin(tick) : 0;
    const scale = big * (1.03 + 0.06 * heat ** 2 + (blown >= 0 ? 0.06 : 0));
    halves(i, (tick % 4 < 2 ? shake : -shake) * 0.5 + rock + (blown < 0 ? 3 * heat ** 2 : 0), scale);
    if (tick >= 48 && blown < 2) still('core', 5, tick < 56 ? 0 : tick < 64 ? 1 : blown < -10 ? 2 + Math.floor(tick / 4) % 2 : 3 + Math.floor(tick / 3) % 2, to.x, floor - 106 * scale, {layer: 'under', scale});
  }
  if (tick >= 46 && blown < 16) still('lip', 7, tick < 54 ? Math.floor((tick - 46) / 4) : blown < 2 ? (tick < 66 || tick % 8 < 4 ? 2 : 3) : 4 + Math.floor((blown - 2) / 4.7), to.x, to.y + 12 * big, {layer: 'top'});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart - (blown < 4 ? 24 : 12) * big, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.5 : 1.2)});
  if (blown >= 3 && blown < 28) still('dust', 5, Math.floor((blown - 3) / 5), to.x, to.y, {layer: 'under', scale: big * 1.2});

  for (let i = 0; i < 48; i++) { // stones as it breaks out and shuts; ice that is drawn into the core; then points and stones
    const kind = i < 12 ? 0 : i < 22 ? 1 : 2, age = kind === 0 ? tick - (i < 6 ? 14 + i : 47) : kind === 1 ? tick - 54 - (i - 12) * 2.2 : blown - some(i, 1) * 7, life = [22, 13, 28 + 26 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, i4 = Math.floor(age / 3 + i) % 4, a = some(i, 3) * Math.PI * 2;
    if (kind === 0) still('stone', 4, i4, to.x + side * ((i < 6 ? 120 : 24) + 50 * some(i, 4) * t) * big, to.y - (50 + 30 * some(i, 5)) * Math.sin(Math.PI * t) * big, {layer: 'under', flip: side, scale: big * 0.8});
    else if (kind === 1) still('shard', 4, i4, to.x + Math.cos(a) * 150 * (1 - t) * big, middle + Math.sin(a) * 120 * (1 - t) * big, {layer: 'under', flip: side, scale: big * (1.1 - 0.5 * t)});
    else {
      const x = to.x + side * (30 + 140 * some(i, 4) * (1 - (1 - t) ** 1.8)) * big, y = to.y + ((some(i, 5) - 0.5) * 56 - (60 + 130 * some(i, 6)) * Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * t))) * big;
      still(i % 3 ? 'shard' : 'stone', 4, i4, x, y, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (1.3 - 0.6 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FROST_GEODE, draw: drawFrostGeode});
