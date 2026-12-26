// 曦羽聖光 of the dawn-feather envoy (MA09, move 170). A stained-glass window as tall as a church door comes down behind the foe,
// carried by its own two wings: a rising sun under a rose, in a golden frame. Light runs up through the panes and falls out of
// it over the floor as a second window of colours, the foe in the middle; it turns white and bursts into shining glass.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `light-window`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const LIGHT_WINDOW = Object.freeze({pack: 'light-window', strike: 86, lands: [85, 82, 0.1], latest: 112, ticks: 166, after: 64, leave: 132});

const LANDS = 40; // the window stands on the floor

export function drawLightWindow(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = LIGHT_WINDOW;
  if (!parts.ready(pack) || tick < 0 || since >= LIGHT_WINDOW.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - LIGHT_WINDOW.strike, -0.01), big = size * clamp(Math.max(to.height / 100, to.width / 100) / size, 0.8, 1.35);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const stands = to.y - 124 * big, wings = (i, y, look) => { for (const side of [-1, 1]) still(side < 0 ? 'wing-l' : 'wing-r', 8, i, to.x + side * 60 * big, y - 6 * big, look); };

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pattern', 9, 3, to.x, to.y + 12 * big, {layer: 'under', alpha}); wings(2, stands, {layer: 'under', alpha}); still('window', 13, blown < 0 ? 4 : 6, to.x, stands, {layer: 'under', alpha});
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The light on the floor: 0-2 grows, 3-5 shines, 6-8 goes.
  if (tick >= 46 && blown < 26) still('pattern', 9, tick < 58 ? Math.floor((tick - 46) / 4) : blown < 8 ? 3 + Math.floor(tick / 4) % 3 : 6 + Math.floor((blown - 8) / 6), to.x, to.y + 12 * big, {layer: 'under'});
  // It comes down, its wings beating; it stands, they open wide.
  if (tick >= 12 && blown < 28) {
    const fall = clamp((LANDS - tick) / (LANDS - 12)), y = stands - 250 * fall ** 1.8 * big + (tick < LANDS || tick > LANDS + 8 ? 0 : -5 * Math.sin((tick - LANDS) / 8 * Math.PI) * big), alpha = clamp((tick - 11) / 6);
    const shake = blown > -12 && blown < 3 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
    const i = tick < 44 ? 0 : tick < 60 ? 1 + Math.floor((tick - 44) / 4) : blown < -8 && since == null && tick < LIGHT_WINDOW.strike ? 5 + Math.floor(tick / 6) % 2 : blown < 3 ? (since == null ? 6 + Math.floor(tick / 3) % 2 : 7) : 8 + Math.floor((blown - 3) / 5);
    const w = tick < LANDS ? [1, 2, 3, 4, 3, 2][Math.floor(tick / 2.6) % 6] : tick < 48 ? 1 : blown < 2 ? 2 + [0, 1, 0, 2][Math.floor(tick / 5) % 4] : 5 + Math.floor((blown - 2) / 6);
    if (w < 8) wings(w, y, {layer: 'under', alpha}); still('window', 13, i, to.x + shake, y, {layer: 'under', alpha, scale: big * (blown > -8 && blown < 3 ? 1.02 : 1)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.4 : 1.14)});

  for (let i = 0; i < 48; i++) { // lights and feathers round it as it comes; lights in the beam; then glass everywhere
    const kind = i < 12 ? 0 : i < 22 ? 1 : 2, age = kind === 0 ? tick - 8 - i * 3 : kind === 1 ? (tick - 52 - (i - 12) * 3) % 30 : blown - some(i, 1) * 6, life = [30, 24, 28 + 26 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = kind === 0 ? (i % 3 ? 'plume' : 'glint') : kind === 1 ? 'glint' : i % 5 === 0 ? 'plume' : i % 5 === 2 ? 'glint' : 'pane', count = clip === 'pane' ? 8 : 4;
    const x = kind === 0 ? side * (40 + 90 * some(i, 3)) + 10 * Math.sin(age / 6 + i) : kind === 1 ? (some(i, 3) - 0.5) * (80 + 90 * t) : side * (18 + 150 * some(i, 3) * (1 - (1 - t) ** 1.8));
    const y = kind === 0 ? -230 + 90 * some(i, 4) + 130 * t : kind === 1 ? -130 * (1 - t) - 20 + 50 * some(i, 5) * t : -30 + (some(i, 4) - 0.5) * 50 - (70 + 120 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.86 * t)) + 26 * t;
    still(clip, count, clip === 'glint' ? Math.min(3, Math.floor(Math.abs(t - 0.5) * 8)) : Math.floor(age / 4 + i) % count, to.x + x * big, to.y + y * big, {layer: kind === 0 || i % 3 === 0 ? 'under' : 'top', flip: side, scale: big * (kind === 2 ? 1.2 : 1), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...LIGHT_WINDOW, draw: drawLightWindow});
