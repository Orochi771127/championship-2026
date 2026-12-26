// 煌羽聖輝 of the phoenix. It shoots up in flames and only its ashes come down; a golden egg rises out of them, beats, cracks,
// and the phoenix stands in it again between two wings of light. Their feathers fly to the foe and holy light falls on it.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `phoenix-egg`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const PHOENIX_EGG = Object.freeze({pack: 'phoenix-egg', strike: 86, latest: 112, ticks: 168, after: 66, echo: 24, leave: 132});

const UP = 14, BACK = 60; // it is away between these ticks

export function drawPhoenixEgg(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = PHOENIX_EGG;
  if (!parts.ready(pack) || tick < 0 || since >= PHOENIX_EGG.after && !again.length) return false;
  const {size, chest, heart} = layout(show), blown = since ?? Math.min(tick - PHOENIX_EGG.strike, -0.01), wide = size * clamp(Math.max(to.height / 120, to.width / 100) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const back = {x: from.x, y: chest + 6 * size};

  // It strikes up to six times: a thinner ray each time.
  if (reducedMotion) for (const age of again) if (age < 26) still('halo', 6, 2, to.x, heart, {layer: 'top', scale: wide * 0.74, alpha: 1 - age / 26}); // less motion: one still picture for each further hit
  if (!reducedMotion) for (const age of again) if (age < 22) { still('ray', 6, 1 + Math.floor(age / 4.4), to.x, to.y + 4 * wide, {layer: 'top', scale: wide * 0.8}); if (age < 18) still('halo', 6, Math.floor(age / 3), to.x, heart, {layer: 'top', scale: wide * 0.74}); }
  if (since >= PHOENIX_EGG.after) return true;
  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('wings', 11, 5, back.x, back.y, {layer: 'under', alpha}); if (blown < 0) still('halo', 6, 1, to.x, heart, {layer: 'under', scale: wide, alpha}); else still('ray', 6, 2, to.x, to.y, {layer: 'top', scale: wide, alpha});
    return true;
  }

  for (let i = 0; i < 16; i++) { // it goes up in feathers and embers; the ashes come down
    const age = tick - UP - i * 0.7, life = 24; if (age < 0 || age >= life) continue;
    const t = age / life, clip = i % 3 ? 'ember' : 'feather-r', count = i % 3 ? 4 : 6;
    still(clip, count, Math.floor(i % 3 ? t * 4 : age / 3 + i) % count, from.x + (some(i, 1) - 0.5) * (30 + 70 * t) * size, from.y - (30 + 150 * some(i, 2) * Math.sin(Math.PI * Math.min(1, t * 1.1))) * size, {layer: 'top', scale: size * 1.2});
  }
  if (tick >= 20 && tick < 72) still('ash', 8, tick < 32 ? Math.floor((tick - 20) / 4) : tick < 60 ? 3 + Math.floor(tick / 5) % 2 : 5 + Math.floor((tick - 60) / 4), from.x, from.y + 4 * size, {layer: 'top', scale: size * 1.15});
  // 0-2 rises, 3-4 beats, 5-7 cracks, 8-10 its upper half is gone and it falls to pieces.
  if (tick >= 32 && tick < 80 && blown < 0) {
    const i = tick < 41 ? Math.floor((tick - 32) / 3) : tick < 51 ? 3 + Math.floor((tick - 41) / 3) % 2 : tick < 62 ? 5 + Math.floor((tick - 51) / 3.7) : 8 + Math.floor((tick - 62) / 6);
    still('egg', 11, i, from.x, from.y + 5 * size, {layer: 'top', scale: size * 1.3});
  }
  if (tick >= 62 && blown < 28) still('wings', 11, tick < 80 ? Math.floor((tick - 62) / 3) : blown < 6 ? 5 : 6 + Math.floor((blown - 6) / 4.5), back.x, back.y + (tick >= 80 && blown < 6 ? 3 * Math.sin(tick / 3) * size : 0), {layer: 'under', scale: size * 1.12});
  if (tick >= 60 && tick < 76) still('halo', 6, Math.floor((tick - 60) / 2.7), from.x, from.y - 62 * size, {layer: 'under'});
  for (let i = 0; i < 9; i++) { // shells
    const age = tick - 62, life = 26; if (age < 0 || age >= life) continue;
    const t = age / life; still('shell', 4, Math.floor(age / 3 + i) % 4, from.x + (some(i, 3) * 2 - 1) * 110 * t * size, from.y - (70 + 90 * some(i, 4) * Math.sin(Math.PI * t) - 66 * t * t) * size, {layer: 'top', alpha: t > 0.8 ? (1 - t) / 0.2 : 1});
  }

  for (let i = 0; i < 14; i++) { // the feathers fly out of the wings and close round the foe
    const start = 72 + some(i, 5) * 8, t = clamp((tick - start) / 13); if (t <= 0 || t >= 1 && blown >= 0 || blown > 4) continue;
    const turn = i / 14 * Math.PI * 2, a = {x: from.x + (some(i, 6) - 0.5) * 220 * size, y: chest - (20 + 60 * some(i, 7)) * size}, b = {x: to.x + Math.cos(turn) * to.width * 0.62, y: heart + Math.sin(turn) * to.height * 0.5}, k = smooth(t);
    still(i % 2 ? 'feather-g' : 'feather-r', 6, Math.floor(tick / 3 + i) % 6, mix(a.x, b.x, k), mix(a.y, b.y, k) - Math.sin(Math.PI * t) * 50 * size, {layer: 'top', flip: b.x > a.x ? 1 : -1, scale: size * 1.25});
  }
  if (blown >= 0 && blown < 26) still('ray', 6, blown < 5 ? Math.floor(blown / 2.5) : 2 + Math.floor((blown - 5) / 5.3), to.x, to.y + 4 * wide, {layer: 'top', scale: wide * 1.1});
  if (blown >= 1 && blown < 22) still('halo', 6, Math.floor((blown - 1) / 3.5), to.x, heart, {layer: 'top', scale: wide});
  for (let i = 0; i < 24; i++) { // and feathers sink all over the place
    const age = blown - 3 - some(i, 8) * 12, life = 32 + 18 * some(i, 9); if (age < 0 || age >= life) continue;
    const t = age / life, own = i % 3 === 0, at = own ? from : to, k = own ? size : wide, x = at.x + ((some(i, 10) * 2 - 1) * (50 + 80 * t) + 12 * Math.sin(age / 7 + i)) * k, y = at.y - (150 * (0.4 + 0.6 * some(i, 11)) * (1 - t * 0.9)) * k;
    still(i % 4 === 1 ? 'ember' : i % 2 ? 'feather-g' : 'feather-r', i % 4 === 1 ? 4 : 6, i % 4 === 1 ? Math.floor(t * 4) : Math.floor(age / 4 + i) % 6, x, y, {layer: i % 3 ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: k * 1.1, alpha: t > 0.8 ? (1 - t) / 0.2 : 1});
  }
  return true;
}

/** Up in flames, out of sight, and back inside the egg, small, before it opens. */
export function phoenixEggBody({from, tick, reducedMotion = false}) {
  if (reducedMotion || tick < UP || tick >= 76) return null;
  if (tick < BACK) return {offsetX: 0, offsetY: 0, lift: from.height * 5 * clamp((tick - UP) / 10) ** 1.6, squashX: 1 - 0.3 * clamp((tick - UP) / 6), squashY: 1 + 0.3 * clamp((tick - UP) / 6)};
  const k = mix(0.55, 1, smooth((tick - BACK) / 14)); return {offsetX: 0, offsetY: 0, lift: from.height * 0.12 * Math.sin(Math.PI * clamp((tick - BACK) / 16)), squashX: k, squashY: k};
}

export const show = Object.freeze({...PHOENIX_EGG, draw: drawPhoenixEgg, body: phoenixEggBody});
