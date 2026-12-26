// 曜極天爆 of the sun dragon. A setting sun as wide as a house comes out behind the foe, whose shadow grows long over the
// floor; the sun sinks onto it, turns white-hot and bursts.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `low-sun`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const LOW_SUN = Object.freeze({pack: 'low-sun', strike: 86, latest: 112, ticks: 164, after: 62, leave: 132});

export function drawLowSun(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = LOW_SUN;
  if (!parts.ready(pack) || tick < 0 || since >= LOW_SUN.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - LOW_SUN.strike, -0.01), big = size * clamp(Math.max(to.height / 120, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = to.y - to.height - 118 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 12) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('shadow', 8, 5, to.x, to.y, {layer: 'under', alpha}); still('sun', 12, 3, to.x, high, {layer: 'under', alpha});
    if (blown >= 0) still('blast', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.9, alpha});
    return true;
  }

  // It hangs until 58, then sinks behind the foe, and is there when it bursts.
  const sink = smooth((tick - 56) / 28), y = mix(high, heart - 12 * big, sink * 0.86) + (tick < 56 ? (1 - smooth((tick - 10) / 16)) * 30 * big : 0), hot = tick >= 74;
  if (tick >= 18 && blown < 20) still('glow', 6, blown < 0 ? tick < 30 ? Math.floor((tick - 18) / 6) : 2 + Math.floor(tick / 5) % 4 : blown < 8 ? 2 : blown < 14 ? 1 : 0, to.x, to.y - 4 * big, {layer: 'under', scale: big * (0.9 + 0.3 * sink), alpha: 0.85});
  if (tick >= 26 && blown < 4) still('shadow', 8, blown < 0 ? tick < 50 ? Math.floor((tick - 26) / 4.1) : 5 : 6 + Math.floor(blown / 2), to.x, to.y - 3 * big, {layer: 'under', alpha: 0.8, scale: big * (0.86 + 0.14 * sink)});
  if (tick >= 10 && blown < 2) still('sun', 12, tick < 22 ? Math.floor((tick - 10) / 4) : hot ? 9 + Math.min(2, Math.floor((tick - 74) / 4)) : 3 + Math.floor(tick / 4) % 6, to.x, y, {layer: 'under', scale: big * (1 + 0.1 * sink)});
  if (blown >= 0 && blown < 27) still('blast', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.7), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.05});

  for (let i = 0; i < 40; i++) { // sparks rise to it while it hangs; rays, embers and hot dust when it bursts
    const early = i < 10, kind = early || i % 3 === 1 ? 'ember' : i % 3 ? 'dust' : 'ray', age = early ? tick - 30 - i * 5 : blown - 2 - some(i, 1) * 5, life = (early ? 26 : 24) + 16 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, turn = some(i, 3) * Math.PI * 2, far = (60 + 120 * some(i, 4)) * (1 - (1 - t) ** 2.2) * big;
    if (early) { still('ember', 4, Math.floor(t * 4), to.x + (some(i, 5) - 0.5) * 220 * big * (1 - t * 0.6), to.y - 150 * t * big, {layer: i % 2 ? 'top' : 'under'}); continue; }
    if (kind === 'dust') { still('dust', 4, Math.floor(t * 4), to.x + Math.cos(turn) * far, to.y + Math.sin(turn) * far * 0.26 - 10 * t * big, {layer: Math.sin(turn) < 0 ? 'under' : 'top', scale: big * 1.2}); continue; }
    still(kind, 4, Math.floor(t * 4), to.x + Math.cos(turn) * far, heart + Math.sin(turn) * far * 0.8 + 60 * t * t * big, {layer: i % 2 ? 'top' : 'under', flip: Math.cos(turn) < 0 ? -1 : 1});
  }
  return true;
}

/** Its own drawings carry the roar: nothing moves its body. */
export const show = Object.freeze({...LOW_SUN, draw: drawLowSun});
