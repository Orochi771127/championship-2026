// The azure dragon's special (UL02, move 592). Its picture opens on the floor under the foe; high
// above, a round gate comes ring by ring, draws its blades back, and light runs into it; a pillar of blue light falls straight
// down. Then the gate goes to pieces and rains down.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `sky-gate`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const SKY_GATE = Object.freeze({pack: 'sky-gate', strike: 86, lands: [73, 68, 0.11], latest: 112, ticks: 172, after: 70, leave: 132});

export function drawSkyGate(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = SKY_GATE;
  if (!parts.ready(pack) || tick < 0 || since >= SKY_GATE.after) return false;
  const {size} = layout(show), blown = since ?? Math.min(tick - SKY_GATE.strike, -0.01), big = size * clamp(Math.max(to.height / 112, to.width / 96) / size, 0.8, 1.25);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = to.y - 200 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('aim', 9, 3, to.x, to.y, {layer: 'under', alpha}); still('gate', 19, blown < 0 ? 9 : 12, to.x, high, {layer: 'under', alpha});
    if (blown >= 0) still('beam', 8, 4, to.x, to.y, {layer: 'under', alpha});
    return true;
  }

  if (tick >= 14 && blown < 40) still('aim', 9, tick < 30 ? Math.floor((tick - 14) / 4) : blown < 0 ? tick < 66 ? 3 : 4 : blown < 24 ? 4 : 6 + Math.floor((blown - 24) / 5.4), to.x, to.y, {layer: 'under'});
  // 0-3 ring by ring, 4-7 the blades draw back, 8-11 light runs in, 12-13 fires, 14-18 to pieces.
  if (tick >= 22 && blown < 46) {
    const i = tick < 42 ? Math.floor((tick - 22) / 5) : tick < 58 ? 4 + Math.floor((tick - 42) / 4) : blown < -4 ? 8 + Math.min(3, Math.floor((tick - 58) / 6)) : blown < 24 ? 12 + (blown < 0 ? 0 : 1) : 14 + Math.floor((blown - 24) / 4.4);
    const come = 1 - smooth((tick - 22) / 20), kick = blown >= -4 && blown < 12 ? -9 * Math.exp(-(blown + 4) / 4) : 0, fall = blown > 24 ? ((blown - 24) / 22) ** 2 * 70 : 0;
    if (i < 19) still('gate', 19, i, to.x, high + (kick + fall - 34 * come) * big, {layer: 'under'});
  }
  if (tick >= 60 && blown < -4) still('beam', 8, 0, to.x, to.y, {layer: 'under', alpha: 0.35 + 0.4 * (tick % 6 < 3)}); // a thread of it first
  if (blown >= -4 && blown < 26) still('beam', 8, blown < 2 ? 1 + Math.floor(Math.max(0, blown + 4) / 3) : 3 + Math.floor((blown - 2) / 4.9), to.x, to.y + 4 * big, {layer: 'under'});
  if (blown >= 0 && blown < 32) still('splash', 7, blown < 6 ? 2 : 2 + Math.floor((blown - 6) / 5.3), to.x, to.y + 10 * big, {layer: 'top'});
  if (blown >= 0 && blown < 6) still('splash', 7, Math.floor(blown / 3), to.x, to.y - 6 * big, {layer: 'under'});
  for (let i = 0; i < 4; i++) { const age = blown - i * 4; if (age >= 0 && age < 16) still('halo', 5, Math.floor(age / 3.3), to.x, high + (to.y - high) * (age / 16) ** 1.4, {layer: 'under'}); }

  for (let i = 0; i < 38; i++) { // light drawn up into the gate; later its sparks and its pieces
    const early = i < 14, age = early ? tick - 52 - i * 2.1 : blown - (i % 2 ? 1 + some(i, 1) * 10 : 25 + some(i, 1) * 9), life = early ? 20 : 26 + 14 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, a = some(i, 3) * Math.PI * 2;
    if (early) { const r = (104 - 64 * t) * big; still('mote', 4, Math.floor(t * 4), to.x + Math.cos(a) * r, to.y + Math.sin(a) * r * 0.44 + (high - to.y) * t * t, {layer: Math.sin(a) > 0 && t < 0.4 ? 'top' : 'under'}); continue; }
    const r = (i % 2 ? 40 + 90 * t : 30 + 90 * some(i, 4)) * big, floor = to.y + Math.sin(a) * r * 0.44;
    if (i % 2) still('mote', 4, Math.floor(t * 4), to.x + Math.cos(a) * r, floor - (60 + 60 * some(i, 5)) * Math.sin(Math.PI * t) * big, {layer: i % 3 ? 'top' : 'under'});
    else still('bit', 4, Math.floor(age / 4 + i) % 4, to.x + Math.cos(a) * r, t < 0.75 ? high + (floor - high) * (t / 0.75) ** 2 : floor - 14 * big * Math.sin(Math.PI * (t - 0.75) / 0.25), {layer: Math.sin(a) > 0 ? 'top' : 'under', alpha: t > 0.88 ? (1 - t) / 0.12 : 1});
  }
  return true;
}

/** The dragon's own drawings carry the roar: nothing moves its body. */
export const show = Object.freeze({...SKY_GATE, draw: drawSkyGate});
