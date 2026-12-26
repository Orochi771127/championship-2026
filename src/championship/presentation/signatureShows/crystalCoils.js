// 曜脈雷霆爪 of the vein-light dragon (MA19, move 317). The green crystals fly off its back and strike the floor in a ring round
// the foe, each in a foot of its armour and wound with steel. Lightning jumps from coil to coil, and out of it a dragon's claw
// as big as a house is pulled up over the foe, with a red jewel and red nails. It stretches, snaps shut, and the coils burst.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `crystal-coils`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CRYSTAL_COILS = Object.freeze({pack: 'crystal-coils', strike: 86, latest: 112, ticks: 166, after: 64, leave: 132});

const FLY = 13, land = i => 21 + i * 3.4, PULL = 44, ORDER = [4, 5, 3, 0, 2, 1], RING = [0, 50, 130, 180, 230, 310]; // back to front; degrees on the ring

export function drawCrystalCoils(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CRYSTAL_COILS;
  if (!parts.ready(pack) || tick < 0 || since >= CRYSTAL_COILS.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - CRYSTAL_COILS.strike, -0.01), waits = since == null && tick >= CRYSTAL_COILS.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const ring = n => { const a = RING[n] * Math.PI / 180; return {x: to.x + Math.cos(a) * 158 * big, y: to.y + (Math.sin(a) * 66 - 6) * big, layer: Math.sin(a) > 0.1 ? 'top' : 'under'}; };
  const palm = to.y - 128 * big; // the claw's pivot

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const n of ORDER) { const at = ring(n); still('coil', 11, 3, at.x, at.y, {layer: at.layer, scale: big * 0.8, alpha}); }
    still('claw', 14, blown < 0 ? 3 : 8, to.x, palm, {layer: 'under', alpha});
    still('nail', 14, blown < 0 ? 3 : 8, to.x, palm, {layer: blown < 0 ? 'under' : 'top', alpha});
    return true;
  }

  // Lightning along a line, in pieces of about 60 px.
  const bolt = (x0, y0, x1, y1, seed, layer) => {
    const long = Math.hypot(x1 - x0, y1 - y0), pieces = clamp(Math.round(long / (64 * big)), 1, 4), turn = Math.round(Math.atan2(y1 - y0, x1 - x0) * 12 / Math.PI), up = (Math.floor(tick / 3) + seed) % 2; if (long < 8 * big) return;
    for (let n = 0; n < pieces; n++) still('arc', 12, ((turn + ((n + up) % 2 ? 1 : 0)) % 12 + 12) % 12, mix(x0, x1, (n + 0.5) / pieces), mix(y0, y1, (n + 0.5) / pieces), {layer, scale: long / pieces / 68});
  };
  // 0-2 is pulled out, 3-5 stretches, 6 closes, 7-9 shut, 10-13 tears.
  const hand = tick < PULL || blown >= 32 ? -1 : blown < 0 ? (tick < PULL + 12 ? Math.floor((tick - PULL) / 4) : waits || blown < -9 ? 3 + Math.floor(tick / 4) % 2 : blown < -3 ? 5 : 6) : blown < 4 ? 7 : blown < 17 ? 8 + Math.floor(blown / 3) % 2 : 10 + Math.floor((blown - 17) / 3.8);
  const shake = hand > 2 && hand < 6 ? (tick % 4 < 2 ? 1.2 : -1.2) * big : blown >= 0 && blown < 9 ? (tick % 4 < 2 ? 2.6 : -2.6) * big : 0, drop = blown < 0 ? -14 * smooth((blown + 12) / 8) * (waits ? 0 : 1) : 6 * Math.exp(-blown / 5);
  const live = n => tick - land(n) >= 6, spent = blown - 12;

  for (const n of ORDER) { // the coils, back to front, and what jumps between them
    const at = ring(n), age = tick - land(n), burst = spent - n * 1.6;
    if (age < 0 && age >= -FLY) {
      const t = 1 + age / FLY, x0 = from.x - flip * from.width * 0.2, y0 = from.y - from.height * 0.78;
      still('shard', 6, Math.floor(tick / 2.4 + n) % 6, mix(x0, at.x, t), mix(y0, at.y - 30 * big, t) - 118 * size * Math.sin(Math.PI * t * 0.94), {layer: 'top', flip, scale: big * (0.8 + 0.3 * t)});
    }
    if (age >= 0 && burst < 20) {
      const j = burst >= 0 ? 7 + Math.floor(burst / 5) : age < 3 ? 0 : age < 8 ? 1 : blown >= -3 && blown < 5 && !waits ? 6 : tick < PULL + 8 ? 2 + Math.floor(tick / 4 + n) % 2 : 4 + Math.floor(tick / 3 + n) % 2;
      still('coil', 11, j, at.x, at.y + 6 * big, {layer: at.layer, flip: n % 2 ? 1 : -1, scale: big * 0.8});
    }
    const next = (n + 1) % 6;
    if (live(n) && live(next) && blown < 8 && (tick + n * 5) % 13 < 11) { const b = ring(next), pull = blown >= 0 ? 0.5 * smooth(blown / 5) : 0, mid = to.y - 40 * big; bolt(mix(at.x, to.x, pull), mix(at.y - 58 * big, mid, pull), mix(b.x, to.x, pull), mix(b.y - 58 * big, mid, pull), n, n < 2  ? 'top' : 'under'); }
    if (hand >= 0 && hand < 10 && n > 2 && (tick + n * 3) % 9 < 7) bolt(at.x, at.y - 96 * big, to.x + Math.cos(RING[n] * Math.PI / 180) * 40 * big, palm - (86 - drop) * big, n, 'under');
  }
  if (hand >= 0) {
    still('claw', 14, hand, to.x + shake, palm + drop * big, {layer: 'under'}); still('nail', 14, hand, to.x + shake, palm + drop * big, {layer: hand > 6 ? 'top' : 'under'});
  }
  if (blown >= 0 && blown < 26) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 0.92 : 1.08)});

  for (let i = 0; i < 36; i++) { // sparks off the coils; then splinters of crystal
    const early = i < 10, age = early ? tick < 30 + i * 3 ? -1 : (tick - 30 - i * 3) % 24 : blown - (i % 2 ? 12 : 0) - some(i, 1) * 9, life = early ? 11 : 22 + 18 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, home = i % 2 || early ? ring(i % 6) : {x: to.x, y: to.y - 20 * big}; if (early && !live(i % 6)) continue;
    const out = 1 - (1 - t) ** 1.7, a = some(i, 3) * Math.PI * 2, clip = early || i % 3 === 0 ? 'spark' : 'chip';
    const x = home.x + Math.cos(a) * (early ? 16 + 30 * t : (i % 2 ? 14 : 58) + 90 * some(i, 4) * out) * big, y = home.y + (early ? -60 - 34 * some(i, 5) + 30 * t : -20 - (50 + 70 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.1 + 0.95 * t)) + 26 * t) * big;
    still(clip, 4, Math.floor(age / 3 + i) % 4, x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (early ? 0.9 : 1.15), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CRYSTAL_COILS, draw: drawCrystalCoils});
