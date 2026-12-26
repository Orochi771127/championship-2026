// 聖焰獅皇炎 of the flame-steel lion (MA50, move 274). Gold stars run together into a circus hoop that stands up between the two
// and catches fire from its foot to its top. A lion of flame gathers itself at the caster and leaps through it; the ring of
// fire goes with it, down onto the foe, and there bursts open while the bare hoop falls to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. Hoop and lion turn to the foe (pack
// `circus-hoop`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CIRCUS_HOOP = Object.freeze({pack: 'circus-hoop', strike: 86, lands: [85, 75, 0.26], latest: 112, ticks: 168, after: 64, leave: 132});

const LEAP = 69, FLAMES = 20, YAW = {R: 58, DR: 34, D: 0, UR: 34, U: 0}; // it jumps; the fires of the ring; how far that is turned

export function drawCircusHoop(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CIRCUS_HOOP;
  if (!parts.ready(pack) || tick < 0 || since >= CIRCUS_HOOP.after) return false;
  const {size, chest, heart, flip, heading, ux, uy} = layout(show), blown = since ?? Math.min(tick - CIRCUS_HOOP.strike, -0.01), blow = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3), waits = since == null && tick >= CIRCUS_HOOP.strike;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The ring stands half way; leaps up and down the screen use its open view. Its left (or right) half is nearer to the viewer.
  const way = {R: 'R', DR: 'DR', UR: 'DR', D: 'D', U: 'D'}[heading], hand = heading === 'UR' ? -flip : flip, hx = mix(from.x, to.x, 0.5), hy = mix(from.y, to.y, 0.5) - 118 * size + 8 * size, yaw = YAW[heading] * Math.PI / 180;
  const rim = (a, r) => { const c = Math.cos(a), z = -c * Math.sin(yaw); return {x: hand * c * Math.cos(yaw) * r * size, y: (-Math.sin(a) * 0.954 + z * 0.3) * r * size, near: z > 0.05}; };
  const hoop = (part, i, look) => { if (part === 'far' || way !== 'D') still(`${part}-${way}`, 5, i, hx, hy, {layer: part === 'far' ? 'under' : 'top', flip: way === 'D' ? 1 : hand, ...look}); };
  const goal = {x: to.x - ux * 34 * blow, y: heart - uy * 34 * blow - (Math.abs(ux) > 0.4 ? 12 : 0) * blow};

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    hoop('far', 2, {alpha}); if (blown < 0) still(`lion-${heading}`, 5, 1, hx, hy, {layer: 'under', flip, alpha}); hoop('near', 2, {alpha});
    for (let i = 0; i < 12; i++) { const p = rim(i / 12 * Math.PI * 2, 88); still('flame', 5, 1 + i % 3, hx + p.x, hy + p.y, {layer: p.near ? 'top' : 'under', alpha}); }
    if (blown >= 0) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: blow, alpha});
    return true;
  }

  // Where the lion is: 0 at the caster, 0.5 in the ring, 1 at the foe.
  const t = tick < LEAP ? 0 : clamp((blown + 86 - LEAP) / (86 - LEAP)), high = mix(chest, goal.y, 0.5) - hy, lion = {x: mix(from.x, goal.x, t), y: mix(chest, goal.y, t) - high * Math.sin(Math.PI * t)}, through = t > 0.5;
  // 0-1 grows, 2 stands, 3-4 to pieces.
  const i = tick < 25 ? 0 : tick < 32 ? 1 : blown < 9 ? 2 : 3 + Math.floor((blown - 9) / 7), stands = tick >= 18 && i < 5, jolt = through && blown < 4 ? (tick % 4 < 2 ? 1.6 : -1.6) * size : 0;
  const beast = () => {
    if (tick < 52 || blown >= 15) return;
    const come = smooth((tick - 52) / 11), pose = tick < LEAP ? 0 : blown < -6 ? 1 + Math.floor(tick / 4) % 2 : blown < 7 ? waits && tick % 12 < 5 ? 2 : 3 : 4, shake = tick < LEAP || waits ? (tick % 4 < 2 ? 1.2 : -1.2) * size : 0;
    still(`lion-${heading}`, 5, pose, lion.x + shake, lion.y - (blown < 0 ? 0 : 6 * blown * 0.4) * size, {layer: waits || t < 0.3 && heading !== 'U' || blown >= 2 || t > (heading[0] === 'U' ? heading === 'U' ? 0.36 : 0.54 : 0.86) ? 'under' : 'top', flip, scale: size * mix(0.45, 1, come) * (blown >= 0 ? 1.1 : 1)});
  };
  // The ring of fire: it climbs up the hoop, then the lion takes it along; at the foe it opens and goes out.
  const along = through ? smooth((t - 0.5) / 0.3) : 0, open = blown < 0 ? mix(1, 0.86, along) : 0.86 + 0.75 * (1 - (1 - clamp(blown / 24)) ** 2), at = {x: mix(hx, lion.x, along), y: mix(hy, lion.y, along)}, fit = mix(1, blow / size, along);
  const fire = () => { for (let n = 0; n < FLAMES; n++) {
    const a = -Math.PI / 2 + n / FLAMES * Math.PI * 2, foot = Math.min(n, FLAMES - n), age = tick - 34 - foot * 2.1; if (age < 0 || blown >= 24) continue;
    const p = rim(a + (through ? (tick - 78) * 0.05 : 0), 88 * open * fit), j = blown > 8 ? Math.min(4, 2 + Math.floor((blown - 8) / 5)) : age < 4 ? 0 : 1 + Math.floor(tick / 4 + n * 1.7) % 3;
    still('flame', 5, j, at.x + p.x, at.y + p.y, {layer: p.near && !through || through && heading[0] === 'U' && blown < -2 ? 'top' : 'under', flip: n % 2 ? 1 : -1, scale: size * (0.66 + 0.26 * some(n, 2))});
  } };
  // Towards the viewer it comes out before the ring, away from him it goes in before it.
  const last = heading === 'D' && !through; if (last) beast();
  if (stands) hoop('far', i, {}); if (through) fire(); if (!last) beast(); if (stands) hoop('near', i, {}); if (!through) fire();

  for (let n = 0; n < 10; n++) { // the stars that become the hoop, from the floor up both sides
    const age = tick - 8 - n * 1.6; if (age < 0 || age >= 20) continue;
    const k = age / 20, a = -Math.PI / 2 + (n % 2 ? 1 : -1) * Math.PI * smooth(k), p = rim(a, 88 + 34 * (1 - k)); still('star', 5, Math.floor(age / 3 + n) % 5, hx + p.x, hy + p.y + 14 * (1 - k) * size, {layer: 'top', scale: size * 1.25});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * 1.1});

  for (let n = 0; n < 44; n++) { // sparks up from the ring; behind the lion; then stars and sparks from the blow
    const kind = n < 12 ? 0 : n < 24 ? 1 : 2, age = kind === 0 ? tick - 46 - n * 3.4 : kind === 1 ? tick - LEAP - (n - 12) * 1.3 : blown - some(n, 1) * 6, life = [20, 16, 26 + 24 * some(n, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 2) continue;
    const k = age / life, side = n % 2 ? 1 : -1, gold = kind === 2 && n % 4 < 2;
    if (kind === 0) { const p = rim(some(n, 3) * Math.PI * 2, 88); still('ember', 4, Math.floor(k * 4), hx + p.x + side * 8 * k * size, hy + p.y - (14 + 46 * k) * size, {layer: 'under'}); }
    else if (kind === 1) { const s = clamp((n - 12) * 1.3 / (86 - LEAP)); still('ember', 4, Math.floor(k * 4), mix(from.x, goal.x, s) + (some(n, 3) - 0.5) * 60 * size, mix(chest, goal.y, s) - high * Math.sin(Math.PI * s) + (some(n, 4) - 0.5) * 60 * size + 20 * k * k * size, {layer: 'under', scale: size * 1.4}); }
    else {
      const x = to.x + side * (10 + 44 * some(n, 6) + 116 * some(n, 3) * (1 - (1 - k) ** 1.8)) * blow, y = to.y + ((some(n, 4) - 0.6) * 44 - (50 + 120 * some(n, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * k))) * blow;
      still(gold ? 'star' : 'ember', gold ? 5 : 4, gold ? Math.floor(age / 3 + n) % 5 : Math.floor(k * 4), x, y, {layer: n % 3 && Math.abs(x - to.x) > 44 * blow ? 'top' : 'under', flip: side, scale: blow * (gold ? 0.9 : 1.3), alpha: k > 0.86 ? (1 - k) / 0.14 : 1});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CIRCUS_HOOP, draw: drawCircusHoop});
