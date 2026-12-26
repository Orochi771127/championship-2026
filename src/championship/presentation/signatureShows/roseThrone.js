// 棘月花冠光 of the rose lady. A throne of thorns grows behind the foe under a thin moon and two stems hold it; the seven buds
// of its crown light up one by one; she cracks her whip, all roses open at once, wither and fall to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `rose-throne`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const ROSE_THRONE = Object.freeze({pack: 'rose-throne', strike: 86, lands: [127, 125, 0.32], latest: 112, ticks: 170, after: 68, leave: 132});

export function drawRoseThrone(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ROSE_THRONE;
  if (!parts.ready(pack) || tick < 0 || since >= ROSE_THRONE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - ROSE_THRONE.strike, -0.01), big = size * clamp(Math.max(to.height / 120, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const moon = {x: to.x + flip * 96 * big, y: to.y - 226 * big};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('back', 19, blown < 0 ? 7 : 13, to.x, to.y, {layer: 'under', alpha}); still('arms', 9, 4, to.x, to.y, {layer: 'top', alpha});
    if (blown >= 0) still('bloom', 6, 3, to.x, heart, {layer: 'top', scale: big * 0.9, alpha});
    return true;
  }

  // The moon: 0-2 comes, 3 stands, 4-6 goes.
  if (tick >= 10 && blown < 30) still('moon', 7, tick < 22 ? Math.floor((tick - 10) / 4) : blown < 15 ? 3 : 4 + Math.floor((blown - 15) / 5), moon.x, moon.y, {layer: 'under', flip: -flip});
  // The throne: 0-3 grows, 4-11 the buds light up from the middle, 12-13 all wide open, 14-18 withers and falls to pieces.
  if (tick >= 16 && blown < 48) {
    const i = tick < 32 ? Math.floor((tick - 16) / 4) : blown < 0 ? Math.min(11, 3 + Math.max(0, Math.floor((tick - 38) / 5))) : blown < 20 ? 12 + Math.floor(blown / 4) % 2 : 14 + Math.floor((blown - 20) / 5.7);
    still('back', 19, i, to.x, to.y, {layer: 'under'});
  }
  if (tick >= 30 && blown < 38) still('arms', 9, tick < 45 ? Math.floor((tick - 30) / 3) : blown < 18 ? 4 : 5 + Math.floor((blown - 18) / 5.1), to.x, to.y, {layer: 'top'});
  if (blown >= 0 && blown < 10) still('lash', 4, Math.floor(blown / 2.6), to.x, heart, {layer: 'top', flip});
  if (blown >= 2 && blown < 24) still('bloom', 6, blown < 8 ? Math.floor((blown - 2) / 2) : 3 + Math.floor((blown - 8) / 5.4), to.x, heart, {layer: 'top', scale: big * 0.9});

  for (let i = 0; i < 40; i++) { // a few petals while it grows, a storm of them when it blooms
    const early = i < 8, age = early ? tick - 40 - i * 5 : blown - 3 - some(i, 1) * 16, life = 34 + 20 * some(i, 2); if (age < 0 || age >= life || early && blown > 8) continue;
    const t = age / life, turn = some(i, 3) * Math.PI * 2, far = early ? 20 : (60 + 110 * some(i, 4)) * (1 - (1 - t) ** 2.4), clip = i % 5 === 4 ? 'leaf' : i % 2 ? 'petal-r' : 'petal-p', count = clip === 'leaf' ? 4 : 6;
    const x = to.x + (early ? (some(i, 5) - 0.5) * 170 : 0) * big + (Math.cos(turn) * far + 12 * Math.sin(age / 6 + i)) * big, y = (early ? to.y - 180 * big : heart) + (Math.sin(turn) * far * 0.8 + (early ? 130 : 70) * t * t) * big;
    still(clip, count, Math.floor(age / 4 + i) % count, x, Math.min(y, to.y + 16 * big), {layer: i % 3 ? 'top' : 'under', flip: i % 2 ? 1 : -1, alpha: t > 0.8 ? (1 - t) / 0.2 : 1});
  }
  return true;
}

/** Her own drawings carry the whip: nothing moves her body. */
export const show = Object.freeze({...ROSE_THRONE, draw: drawRoseThrone});
