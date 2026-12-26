// 焚天炎砲 of the earth-flame dragon (MA34, move 215). The floor tears open in red cracks; behind the foe a volcano pushes out of
// the ground, its master's glowing back plates on its flanks. It smokes, its veins fill with fire, then it goes off like a gun:
// lava stands in the sky and runs down its sides, and a glowing rock comes down on the foe. More of them fall round about.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `small-volcano`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const SMALL_VOLCANO = Object.freeze({pack: 'small-volcano', strike: 86, latest: 112, ticks: 168, after: 68, leave: 132});

const FLIGHT = 15; // ticks from the crater up and down on the foe

export function drawSmallVolcano(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SMALL_VOLCANO;
  if (!parts.ready(pack) || tick < 0 || since >= SMALL_VOLCANO.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - SMALL_VOLCANO.strike, -0.01), waits = since == null && tick >= SMALL_VOLCANO.strike, big = size * clamp(Math.max(to.height / 104, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const foot = to.y - 34 * big, mid = foot - 90 * big, crater = foot - 190 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('mount', 21, blown < 0 ? 8 : 14, to.x, mid, {layer: 'under', alpha}); if (blown >= 0) { still('fountain', 8, 3, to.x, crater, {layer: 'under', alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  if (tick >= 10 && blown < 0) still('crack', 4, Math.min(3, Math.floor((tick - 10) / 5)), to.x, to.y - 12 * big, {layer: 'under'});
  // 0-3 pushes up, 4-6 stands, 7-9 glows, 10-12 lava runs down, 13-15 full, 16-20 to pieces.
  if (tick >= 20 && blown < 44) {
    const fire = blown + FLIGHT + 3, live = Math.floor(tick / 5) % 3; // `fire`: ticks since it went off
    const i = tick < 44 ? Math.floor((tick - 20) / 6) : tick < 54 ? 4 + live : fire < 0 || waits ? 7 + live : fire < 15 ? 10 + Math.floor(fire / 5) : blown < 24 ? 13 + live : 16 + Math.floor((blown - 24) / 4);
    const shake = tick < 44 ? 1.6 : fire < 0 || waits ? 0.6 + 1.6 * clamp((tick - 54) / 14) : fire < 8 || blown >= 0 && blown < 9 ? 3 : 0;
    still('mount', 21, i, to.x + (tick % 4 < 2 ? shake : -shake) * big, mid + (fire >= 0 && fire < 5 && !waits ? 5 * big : 0), {layer: 'under'});
    if (fire >= 0 && !waits && blown < 25) still('fountain', 8, fire < 6 ? Math.floor(fire / 3) : blown < 14 ? 2 + Math.floor(tick / 4) % 3 : 5 + Math.floor((blown - 14) / 3.7), to.x, crater, {layer: 'under'});
  }
  if (blown >= -1 && blown < 40 && !waits) still('pool', 9, blown < 5 ? Math.floor((blown + 1) / 2) : blown < 22 ? 3 + Math.floor(tick / 6) % 2 : 5 + Math.floor((blown - 22) / 4.5), to.x, to.y + 9 * big, {layer: 'under'});
  for (let i = 0; i < 16; i++) { // smoke: a thin column first, a thick one after it went off
    const late = i > 8, age = late ? blown + 4 - (i - 9) * 5 : waits ? (tick - 40 - i * 4) % 36 : tick - 40 - i * 4, life = 36; if (age < 0 || age >= life || late && waits) continue;
    const t = age / life, sway = (some(i, 1) - 0.5) * 2;
    still('smoke', 6, Math.floor(t * 6), to.x + (sway * (6 + (late ? 84 : 32) * t) + flip * 22 * t * t) * big, crater - (late ? 70 + 70 * t : 8 + 84 * t) * big, {layer: 'under', flip: i % 2 ? 1 : -1, scale: big * (late ? 1.25 : 0.85)});
  }
  if (blown >= -FLIGHT && blown < 0 && !waits) { // the great one: up out of the crater and down on the foe
    const at = b => { const k = b / FLIGHT + 1, up = k < 0.45; return {x: to.x + flip * 26 * Math.sin(Math.PI * k) * big, y: up ? crater - 84 * big * Math.sin(Math.PI * k / 0.9) : crater - 84 * big + (heart - crater + 84 * big) * ((k - 0.45) / 0.55) ** 2}; };
    for (let n = 5; n > 0; n--) if (blown - n * 0.8 > -FLIGHT) { const p = at(blown - n * 0.8); still('ember', 4, Math.min(3, n >> 1), p.x, p.y, {layer: 'top', scale: big * (4.2 - n * 0.5)}); }
    const p = at(blown); still('bomb', 4, Math.floor(tick / 2) % 4, p.x, p.y, {layer: 'top', flip, scale: big * (0.8 + 0.5 * (blown / FLIGHT + 1))});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.35 : 1)});
  for (let i = 0; i < 7; i++) { // smaller ones that fall round about
    const age = blown + 6 - i * 4.4, life = 21; if (age < 0 || waits) continue;
    const t = age / life, side = i % 2 ? 1 : -1, far = side * (58 + 84 * some(i, 1)) * big, land = to.y + (some(i, 2) * 40 - 14) * big;
    if (t < 1) still('bomb', 4, Math.floor(age / 3 + i) % 4, to.x + far * t, crater + (land - crater) * t * t - 74 * big * Math.sin(Math.PI * t), {layer: t > 0.55 && land > to.y ? 'top' : 'under', flip: side, scale: big * (0.42 + 0.14 * some(i, 3))});
    else if (age < life + 12) still('burst', 7, Math.floor((age - life) / 1.8), to.x + far, land, {layer: land > to.y ? 'top' : 'under', scale: big * 0.3});
  }

  for (let i = 0; i < 34; i++) { // clods thrown up while it rises; then rocks and sparks out of the blow
    const early = i < 12, age = early ? tick - 18 - i * 2 : blown - some(i, 1) * 6, life = early ? 22 : 26 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, clip = i % 3 ? 'ember' : 'lump', out = early ? 60 + 80 * some(i, 3) + 26 * t : 16 + 130 * some(i, 3) * (1 - (1 - t) ** 1.8);
    const y = (early ? foot + 24 * big : to.y) + ((some(i, 4) - 0.4) * 40 - (40 + (early ? 34 : 104) * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.88 * t))) * big;
    still(clip, 4, clip === 'ember' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, to.x + side * out * big, y, {layer: early || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (clip === 'lump' ? 1.15 - 0.6 * t : 1.1)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...SMALL_VOLCANO, draw: drawSmallVolcano});
