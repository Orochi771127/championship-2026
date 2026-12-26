// 影脈飛彈 of the black-violet cannon hare (AW29, move 472). Three rings of a scope, green within and with hare ears on top, slide
// from it along the line to the foe, each smaller than the last. A long black missile with ears for fins leaves the hare, flies
// through ring after ring, which light up, and bursts on the foe. The rings run after it and close round the foe, and in
// them it bursts again for each further hit.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. Rings and missile lie in any direction (pack
// `hare-scope`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const HARE_SCOPE = Object.freeze({pack: 'hare-scope', strike: 86, lands: [88, 49, 0.7], latest: 112, ticks: 170, after: 84, echo: 22, leave: 132});

const LAUNCH = 64, FLIGHT = 86 - LAUNCH, RINGS = [{k: 0.3, born: 14, scale: 1.12, shut: 1.3}, {k: 0.65, born: 20, scale: 0.98, shut: 1.1}, {k: 1, born: 26, scale: 0.9, shut: 0.9}];

export function drawHareScope(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = HARE_SCOPE;
  if (!parts.ready(pack) || tick < 0 || since >= HARE_SCOPE.after && !again.length) return false;
  const {size, chest, heart, flip, far, ux, uy, angle, heading} = layout(show), blown = since ?? Math.min(tick - HARE_SCOPE.strike, -0.01), waits = since == null && tick >= HARE_SCOPE.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const way = heading === 'R' ? 'R' : heading === 'U' || heading === 'D' ? 'D' : 'DR', turned = heading === 'UR' ? -flip : flip; // the way up is the way down, mirrored
  const ring = (i, x, y, look) => { still(`far-${way}`, 5, i, x, y, {layer: 'under', flip: turned, ...look}); still(`near-${way}`, 5, i, x, y, {layer: 'top', flip: turned, ...look, ...(look.back ? {layer: 'under'} : {})}); };
  const line = k => ({x: mix(from.x, to.x, k), y: mix(chest, heart, k)});

  if (reducedMotion) {
    for (const age of again) if (age < 26) still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big * 0.6, alpha: 1 - age / 26});
    if (since >= HARE_SCOPE.after) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    for (const {k, scale} of RINGS) ring(blown < 0 ? 1 : 3, line(k).x, line(k).y, {scale: (k === 1 ? big : size) * scale, alpha, back: k < 1 && (heading === 'U' || heading === 'UR')});
    if (blown < 0) still('missile', 26, (angle + 90) / 15 * 2, line(0.3).x, line(0.3).y, {layer: 'top', flip, scale: size, alpha}); else still('burst', 7, 3, to.x, heart, {layer: 'top', scale: big, alpha});
    return true;
  }

  // The way of the missile: k from its master to where its muzzle meets the foe.
  const start = 14 * size, end = Math.max(start, far - 62 * size), spot = age => { const s = mix(start, end, clamp(age / FLIGHT) ** 1.7); return {x: from.x + ux * s, y: chest + uy * s, s}; };
  const flown = blown + FLIGHT, now = spot(flown);

  // The rings: 0 comes, 1-2 turns, 3 lit, 4 to pieces.
  for (const [n, {k, born, scale, shut}] of RINGS.entries()) {
    const out = blown - 68 - n * 2; if (tick < born || out >= 5 || since >= HARE_SCOPE.after) continue;
    const passed = flown > 0 && now.s >= far * k - 20 * size, hit = blown >= 0 && (blown < 6 || again.some(age => age < 4)), slide = smooth((tick - born) / 20), run = n < 2 ? smooth((blown - 3) / 9) : 1;
    const at = line(mix(k * slide, 1, blown > 0 ? run : 0)), near = k === 1 ? big : size, wide = blown > 0 ? mix(near * scale, big * shut, run) : near * scale * mix(1.35, 1, slide), kick = passed && blown < 0 ? 1.08 : hit ? 1.07 : waits ? 1 + 0.02 * Math.sin(tick) : 1;
    ring(out >= 0 ? 4 : tick < born + 4 ? 0 : passed && blown < 0 || hit ? 3 : 1 + Math.floor((tick + n * 3) / (blown > 0 ? 3 : 6)) % 2, at.x, at.y, {scale: wide * kick, back: k < 1 && (heading === 'U' || heading === 'UR') && run < 0.9}); // on the way up they would stand before the foe
  }

  if (blown < 0 && flown > -12) { // the missile, and smoke behind it
    const shake = flown < 0 || waits ? (tick % 4 < 2 ? 1.4 : -1.4) * size : 0, ready = smooth((flown + 12) / 8);
    still('missile', 26, (angle + 90) / 15 * 2 + Math.floor(tick / 2) % 2, now.x + uy * shake, now.y - ux * shake, {layer: heading === 'U' && flown < 5 ? 'under' : 'top', flip, scale: size * mix(0.6, 1, ready), alpha: ready});
  }
  for (let i = 0; i < 14; i++) {
    const thrown = i < 4 ? -8 + i * 2 : (i - 3) * 2, age = waits ? (tick + i * 2) % 20 : flown - thrown, life = 20; if (age < 0 || age >= life || flown < -8 || blown > 14) continue;
    const at = waits ? now : spot(thrown), back = (58 + (waits ? 40 * age / life : 0)) * size; if (at.s - back < -40 * size && i > 3) continue;
    still('smoke', 5, Math.floor(age / life * 5), at.x - ux * back + (some(i, 1) - 0.5) * 16 * size, at.y - uy * back + ((some(i, 2) - 0.5) * 16 - age * 0.5) * size, {layer: heading === 'U' || i % 3 === 0 ? 'top' : 'under', scale: size * (0.7 + 0.4 * some(i, 3))});
  }

  if (blown >= 0 && blown < 30 && since < HARE_SCOPE.after) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * (blown < 4 ? 1.3 : 1.12)});
  for (const age of again) if (age < 22) { // a further hit: a smaller burst within the rings, each at its own place
    const n = Math.round(blown - age), a = n * 2.4, r = (40 + 22 * some(n, 6)) * big, x = to.x + Math.cos(a) * r, y = heart + Math.sin(a) * r * 0.9;
    still('burst', 7, age < 4 ? Math.floor(age / 2) : 2 + Math.floor((age - 4) / 3.7), x, y, {layer: 'under', flip: n % 2 ? 1 : -1, scale: big * (0.56 + 0.16 * some(n, 7))});
    for (let i = 0; i < 3; i++) { const b = a + (i - 1) * 0.9, d = (34 + 70 * (1 - (1 - age / 22) ** 2)) * big; still(i === 1 ? 'spark' : 'chip', 4, i === 1 ? Math.min(3, Math.floor(age / 5.6)) : Math.floor(age / 3 + i + n) % 4, to.x + Math.cos(b) * d, heart + Math.sin(b) * d * 0.9, {layer: 'top', scale: big * 1.1}); }
  }

  for (let i = 0; i < 34; i++) { // green drops that the rings draw along the line; then splinters and drops
    const early = i < 10, age = early ? tick - 24 - i * 3.6 : blown - some(i, 1) * 6 - (i > 26 ? 66 : 0), life = early ? 20 : i > 26 ? 14 : 24 + 16 * some(i, 2); if (age < 0 || age >= life || early && blown > 0 || since >= HARE_SCOPE.after) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2;
    if (early) { const at = line(t), r = 46 * (1 - 0.4 * t) * size; still('spark', 4, Math.floor(age / 3 + i) % 3, at.x + Math.cos(a + age / 5) * r * 0.5, at.y + Math.sin(a + age / 5) * r, {layer: i % 2 ? 'top' : 'under', scale: size * 1.1}); continue; }
    const chip = i % 3 !== 0, out = (40 + 120 * some(i, 4) * (1 - (1 - t) ** 1.9)) * big;
    still(chip ? 'chip' : 'spark', 4, chip ? Math.floor(age / 3 + i) % 4 : Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * out, heart + (Math.sin(a) * out * 0.85 + 60 * t * t * big), {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * 1.25, alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...HARE_SCOPE, draw: drawHareScope});
