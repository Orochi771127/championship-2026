// 閃躍飛彈 of the running hare (AW46, move 435). A rocket with the ears of a hare leaps up and writes a target into the air behind
// the foe with its trail: a ring of white cloud, one of lime, one of gold. Then three such rockets come from the caster in
// high hops, like hares over a field, and go through the bull's eye; the rings are blown away.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The hops go in any direction; each later
// hit in `again` is a smaller blow, its place chosen by when it comes (pack `cloud-target`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const CLOUD_TARGET = Object.freeze({pack: 'cloud-target', strike: 86, lands: [85, 79, 0.39], latest: 112, ticks: 170, after: 66, echo: 18, leave: 132});

const WRITES = 16, HOP = 27, LATER = [0, 6, 13]; // the rings begin; ticks from the caster to the foe; when each rocket arrives

export function drawCloudTarget(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = CLOUD_TARGET;
  if (!parts.ready(pack) || tick < 0 || since >= CLOUD_TARGET.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - CLOUD_TARGET.strike, -0.01), waits = since == null && tick >= CLOUD_TARGET.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3), open = since == null || since < CLOUD_TARGET.after;
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const eye = {x: to.x, y: heart - 26 * big};
  // A rocket that flies from p to q (on the screen).
  const rocket = (p, q, scale, layer) => { const dx = q.x - p.x, dy = q.y - p.y, way = Math.abs(dx) < 0.01 ? flip : Math.sign(dx), turn = clamp(Math.round((Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI + 90) / 15), 0, 12); still('rocket', 26, turn + (Math.floor(tick / 3) % 2 ? 13 : 0), p.x, p.y, {layer, flip: way, scale}); };

  if (reducedMotion) {
    for (const age of again) if (age < 26) still('pop', 5, 2, to.x, heart, {layer: 'top', scale: big * 1.1, alpha: 1 - age / 26});
    if (!open) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('target', 14, blown < 0 ? 7 : 9, eye.x, eye.y, {layer: 'under', alpha});
    if (blown < 0) still('rocket', 26, 4, from.x + flip * 30 * size, from.y - 118 * size, {layer: 'top', flip, scale: size, alpha}); else still('burst', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  const jolt = blown >= 0 && blown < 6 || again.some(age => age < 4) ? (tick % 4 < 2 ? 2.4 : -2.4) * big : 0;
  // The target: 0-6 is written, 7-8 stands, 9 is shot through, 10-13 is blown away.
  const rings = [[106, WRITES, 22, 0], [66, WRITES + 22, 15, 3], [29, WRITES + 37, 7, 6]];
  const writes = rings.find(([, at, long]) => tick >= at && tick < at + long), gone = blown - 32;
  if (tick >= WRITES + 4 && gone < 20) {
    const i = writes ? writes[3] - 1 + (writes[3] === 6 ? 0 : Math.floor((tick - writes[1]) / writes[2] * 3)) : gone >= 0 ? 10 + Math.floor(gone / 5) : blown >= 1 ? 9 : 7 + Math.floor(tick / 7) % 2;
    if (i >= 0) still('target', 14, i, eye.x + jolt, eye.y, {layer: 'under', scale: big * (1.06 + (blown >= 0 && blown < 5 ? 0.1 : 0) + (tick >= 60 && tick < 64 ? 0.06 : 0))});
  }
  // The one that writes it: up from the caster, then round and round, smaller each time.
  const pen = n => { const ring = rings.find(([, at, long]) => n >= at && n < at + long); if (ring) { const a = -Math.PI / 2 + (n - ring[1]) / ring[2] * Math.PI * 2; return {x: eye.x + Math.cos(a) * ring[0] * 1.06 * big, y: eye.y + Math.sin(a) * ring[0] * 1.06 * big}; }
    const k = clamp((n - 4) / (WRITES - 4)); return {x: mix(from.x, eye.x, k), y: mix(from.y - 60 * size, eye.y - 112 * big, k) - 60 * size * Math.sin(Math.PI * k)}; };
  if (tick >= 4 && tick < WRITES + 43) {
    const p = pen(tick), q = pen(tick + 0.5); rocket(p, q, size * (tick < WRITES + 37 ? 0.86 : 0.86 - 0.08 * (tick - WRITES - 37)), 'under');
    for (let n = 1; n < 9; n++) if (tick - n * 1.2 >= 4 && tick < WRITES + 38) { const at = pen(tick - n * 1.2); still('puff', 5, tick < WRITES + 4 ? Math.min(4, n) : 1, at.x, at.y, {layer: 'under', scale: (tick < WRITES + 4 ? 0.9 : 0.8) * size}); }
  }

  // The three: two high hops over the floor and down into the bull's eye.
  const side = [0, -1, 1], floor = Math.hypot(to.x - from.x, (to.y - from.y) / 0.6) || 1, across = {x: -(to.y - from.y) / 0.6 / floor, y: (to.x - from.x) / floor * 0.6};
  const hop = (n, t) => { const u = t < 0.5 ? t * 2 : t * 2 - 1, off = side[n] * 62 * size * Math.sin(Math.PI * t), high = (t < 0.5 ? 74 : 96) * size * 4 * u * (1 - u) + (t < 0.5 ? (1 - u) * 34 * size : u * (to.y - heart));
    return {x: mix(from.x, to.x, t) + across.x * off, y: mix(from.y, to.y, t) + across.y * off - high}; };
  for (let n = 0; n < 3; n++) {
    const age = blown + HOP - LATER[n], t = age / HOP; if (waits || age < 0 || age >= HOP + 9 || n === 0 && t >= 1) continue;
    if (t >= 1) { still('puff', 5, Math.floor((age - HOP) / 2) + 1, eye.x + side[n] * 30 * big, eye.y, {layer: 'under', scale: big * 2}); continue; }
    const p = hop(n, t); rocket(p, hop(n, Math.min(1, t + 0.02)), size * 1.06, 'top');
    for (let j = 1; j < 5; j++) if (t - j * 0.07 > 0) { const at = hop(n, t - j * 0.07); still(j % 2 ? 'puff' : 'spark', j % 2 ? 5 : 4, j - (j % 2 ? 0 : 1), at.x, at.y, {layer: 'under', scale: size * 0.8}); }
    if (t >= 0.5 && t < 0.86) { const foot = hop(n, 0.5); for (const b of [-1, 1]) still('puff', 5, 1 + Math.floor((t - 0.5) * 11), foot.x + b * (12 + 70 * (t - 0.5)) * size, foot.y, {layer: 'under', flip: b, scale: size * 0.8}); } // where it touches the floor
  }
  if (waits) for (let n = 0; n < 3; n++) { const a = tick / 9 + n * 2.094, at = b => ({x: eye.x + Math.cos(b) * 122 * big, y: eye.y + Math.sin(b) * 96 * big}); rocket(at(a), at(a + 0.05), size, 'under'); } // they circle until they may

  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.5 : 1.12)});
  for (const age of again) { // a small blow for each later hit
    if (age >= 18) continue;
    const k = Math.round(blown - age), a = some(k, 1) * Math.PI * 2, x = to.x + Math.cos(a) * Math.max(66 * big, to.width * 0.6), y = heart + Math.sin(a) * 60 * big;
    still('pop', 5, age < 3 ? 0 : 1 + Math.floor((age - 3) / 3.8), x, y, {layer: age < 3 ? 'under' : 'top', flip: k % 2 ? 1 : -1, scale: big * (age < 3 ? 1.5 : 0.94)});
    for (let j = 0; j < 3; j++) { const b = a + j * 2.1, r = (24 + 5 * age) * big; still(j ? 'spark' : 'puff', j ? 4 : 5, Math.min(3, Math.floor(age / 4.5)) + (j ? 0 : 1), x + Math.cos(b) * r, y + Math.sin(b) * r * 0.8, {layer: 'under', scale: big}); }
  }

  for (let i = 0; i < 30; i++) { // cloud and sparks out of the blow
    const age = blown - some(i, 1) * 12, life = 24 + 22 * some(i, 2); if (age < 0 || age >= life || !open) continue;
    const k = age / life, way = i % 2 ? 1 : -1, out = 1 - (1 - k) ** 2, cloud = i % 3 === 0;
    still(cloud ? 'puff' : 'spark', cloud ? 5 : 4, Math.min(cloud ? 4 : 3, Math.floor(k * (cloud ? 5 : 4))), to.x + way * (40 + 24 * some(i, 6) + 104 * some(i, 3) * out) * big, to.y + ((some(i, 4) - 0.6) * 40 - (30 + 130 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.16 + 0.8 * k))) * big, {layer: i % 3 === 1 ? 'top' : 'under', flip: way, scale: big * 1.2, alpha: k > 0.86 ? (1 - k) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CLOUD_TARGET, draw: drawCloudTarget});
