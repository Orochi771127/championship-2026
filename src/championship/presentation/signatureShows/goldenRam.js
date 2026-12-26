// 煌甲突進 of the golden beetle (UL08). A castle gate comes up behind the foe and shuts the way out; a ram of gold with the
// beetle's own head rolls in on wheels, digs two ruts, and drives the foe through the gate, which goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `golden-ram`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const GOLDEN_RAM = Object.freeze({pack: 'golden-ram', strike: 86, lands: [131], latest: 112, ticks: 170, after: 68, echo: 22, leave: 132});

export function drawGoldenRam(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = GOLDEN_RAM;
  if (!parts.ready(pack) || tick < 0 || since >= GOLDEN_RAM.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - GOLDEN_RAM.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const near = to.x - flip * to.width * 0.34, axle = 69 * 0.92 * big;

  if (reducedMotion) for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.66, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) if (age < 20) still('burst', 7, 2 + Math.floor(age / 4), to.x, heart, {layer: 'top', scale: big * 0.66}); // the hits that follow
  if (since >= GOLDEN_RAM.after) return true;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('gate', 12, 4, to.x, to.y - 12 * big, {layer: 'under', alpha}); if (blown >= 0) still('ram', 9, 0, near, to.y + 4 * big - axle, {layer: 'top', flip, scale: big * 0.92, alpha});
    return true;
  }

  // 0-3 comes up, 4 stands, 5-6 bulges, 7-11 to pieces.
  if (tick >= 14 && blown < 34) still('gate', 12, blown >= 14 ? 7 + Math.floor((blown - 14) / 4) : blown >= 0 ? 5 + Math.floor(blown / 4) % 2 : tick < 34 ? Math.floor((tick - 14) / 5) : 4, to.x + (blown >= 0 && blown < 14 ? (tick % 4 < 2 ? 2 : -2) * big : 0), to.y - 12 * big, {layer: 'under', scale: big * 1.04});
  // The ram: it draws back a little, then it comes. 0-3 rolls, 4-8 to pieces.
  if (tick >= 40 && blown < 32) {
    const begin = {x: Math.abs(near - from.x) > 150 * big ? from.x + flip * 96 * big : near - flip * 62 * big, y: mix(to.y, from.y, 0.5)}, back = -18 * smooth((tick - 48) / 12) * (1 - smooth((tick - 62) / 6)), go = clamp((tick - 62) / 24) ** 2.2;
    const x = blown < 0 ? mix(begin.x + flip * back * big, near, go) : near + flip * 7 * big * Math.sin(Math.min(1, blown / 6) * Math.PI), y = mix(begin.y, to.y, blown < 0 ? go : 1) + 4 * big - axle;
    if (go > 0.05 || blown >= 0) still('rut', 3, blown > 14 ? 2 : go < 0.4 && blown < 0 ? 0 : 1, x - flip * 142 * big, y + axle - 4 * big, {layer: 'under', flip, scale: big * 0.9, alpha: clamp((32 - blown) / 10)});
    still('ram', 9, blown > 13 ? 4 + Math.floor((blown - 13) / 3.8) : Math.floor(tick / (go > 0.02 ? 2 : 6)) % 4, x, y, {layer: 'top', flip, scale: big * 0.92 * mix(0.6, 1, smooth((tick - 40) / 7)), alpha: clamp((tick - 40) / 4)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.06});

  for (let i = 0; i < 42; i++) { // dust at the gate and behind the wheels; stones and bolts when it goes
    const early = i < 14, wheel = i > 6, age = early ? tick - (wheel ? 60 + (i - 7) * 3.4 : 14 + i * 2) : blown - (i % 2 ? 0 : 13) - some(i, 1) * 5, life = early ? 20 : 24 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 6) continue;
    const t = age / life, side = i % 2 ? 1 : -1, bolt = !early && i % 4 === 1, k = clamp((i - 7) * 3.4 / 24) ** 2.2;
    const x = early ? (wheel ? mix(from.x, near - flip * 150 * big, k) - flip * 20 * t * big : to.x + side * (40 + 64 * some(i, 3)) * big) : to.x + (side * (14 + 146 * some(i, 3) * (1 - (1 - t) ** 1.7)) + flip * 30 * t) * big;
    const y = early ? (wheel ? mix(from.y, to.y, k) : to.y - 10 * big) - 14 * t * big : to.y + (some(i, 4) - 0.4) * 44 * big - (50 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.22 + 0.8 * t)) * big;
    still(early ? 'dust' : bolt ? 'bolt' : 'stone', early ? 5 : 4, early ? Math.min(4, Math.floor(t * 5)) : Math.floor(age / 4 + i) % 4, x, y, {layer: !early && i % 3 !== 1 ? 'top' : 'under', flip: side, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** Its own drawings carry the charge: nothing moves its body. */
export const show = Object.freeze({...GOLDEN_RAM, draw: drawGoldenRam});
