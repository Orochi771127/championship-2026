// 風刃針 of the sky dragon (MA08, move 168). A sea of clouds gathers over the foe. The back of a dragon with fins of gold swims
// through it in two waves, and where it has passed the clouds are slit open; bright sky shows, and through the slit the wind
// falls on the foe as a waterfall of thin blades. It runs away over the floor and the clouds drift apart.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `cloud-rift`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const CLOUD_RIFT = Object.freeze({pack: 'cloud-rift', strike: 86, lands: [85, 80, 0.21], latest: 112, ticks: 166, after: 64, leave: 132});

export function drawCloudRift(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = CLOUD_RIFT;
  if (!parts.ready(pack) || tick < 0 || since >= CLOUD_RIFT.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - CLOUD_RIFT.strike, -0.01), waits = since == null && tick >= CLOUD_RIFT.strike, big = size * clamp(Math.max(to.height / 104, to.width / 100) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const high = to.y - Math.max(212 * big, to.height + 74 * big), slit = high + 24 * big, long = (to.y + 6 * big - slit) / 206; // the clouds, the slit, and how far it falls

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('cloud-b', 9, 3, to.x, high, {layer: 'under', flip, alpha}); if (blown < 0) still('dragon', 14, 5, to.x, high - 10 * big, {layer: 'under', flip, alpha}); else still('fall', 9, 3, to.x, slit, {layer: 'under', flip, scale: long, alpha});
    still('cloud-f', 14, blown < 0 ? 3 : 8, to.x, high, {layer: 'under', flip, alpha});
    return true;
  }

  const drift = 3 * Math.sin(tick / 13) * big, jolt = blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 2 : -2) * (1 - blown / 9) * big : 0;
  // Wind draws in on the floor, and runs away over it after the blow.
  if (tick >= 10 && tick < 40) still('gust', 6, 4 - Math.floor((tick - 10) / 6), to.x, to.y, {layer: 'under', flip: -flip, scale: big * 0.8});
  if (blown >= 1 && blown < 28) still('gust', 6, Math.floor((blown - 1) / 4.5), to.x, to.y + 2 * big, {layer: 'under', flip});

  if (tick >= 12 && blown < 46) still('cloud-b', 9, tick < 27 ? Math.floor((tick - 12) / 5) : blown < 24 ? 3 + Math.floor(tick / 12) % 2 : 5 + Math.floor((blown - 24) / 5.5), to.x - drift, high + jolt, {layer: 'under', flip});
  if (tick >= 34 && tick < 71 && blown < 0) still('dragon', 14, Math.floor((tick - 34) / 2.65), to.x, high - 8 * big, {layer: 'under', flip, scale: big * 0.92});
  // The waterfall: 0-1 begins, 2-5 falls, 6-8 ends.
  if (tick >= 77 && blown < 30) still('fall', 9, tick < 81 ? 0 : tick < 85 && blown < 0 || waits ? 1 : blown < 17 ? 2 + Math.floor(tick / 2) % 4 : 6 + Math.floor((blown - 17) / 4.4), to.x + (waits ? (tick % 4 < 2 ? 1.5 : -1.5) * big : 0), slit, {layer: 'under', flip, scale: long});
  // Its front: 0-2 gathers, 3-4 drifts, 5-7 is torn, 8-9 stands open, 10-13 goes.
  if (tick >= 14 && blown < 46) still('cloud-f', 14, tick < 29 ? Math.floor((tick - 14) / 5) : tick < 56 ? 3 + Math.floor(tick / 10) % 2 : tick < 71 ? 5 + Math.floor((tick - 56) / 5) : blown < 24 ? 8 + Math.floor(tick / 5) % 2 : 10 + Math.floor((blown - 24) / 5.5), to.x + drift, high + jolt, {layer: 'under', flip});
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.4 : 1.1)});

  for (let i = 0; i < 18; i++) { // single blades that fall before it
    const age = tick - 81 - i * 1.7; if (age < 0 || age >= 9 || blown > 24) continue;
    const t = age / 9, u = some(i, 3) * 2 - 1, land = to.y + (some(i, 4) * 26 - 4) * big; if (waits && t > 0.6) continue;
    still('blade', 4, i % 4, to.x + u * (54 + 26 * t) * big, slit + (land - slit - 30 * big) * t, {layer: i % 3 ? 'top' : 'under', scale: big * 1.1});
  }
  for (let i = 0; i < 34; i++) { // shreds of cloud that come together; then blades and shreds blown away
    const early = i < 12, age = early ? tick - 8 - i * 2 : blown - some(i, 1) * 10, life = early ? 22 : 24 + 22 * some(i, 2); if (age < 0 || age >= life || early && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2, r = 40 + 126 * some(i, 4) * (1 - (1 - t) ** 1.8);
    const x = early ? side * (190 - 110 * t) * (0.7 + 0.4 * some(i, 5)) : Math.cos(a) * r, y = early ? high + (some(i, 6) - 0.3) * 60 * big : to.y + (Math.sin(a) * r * 0.4 - (14 + 60 * some(i, 5)) * t) * big;
    still('puff', 5, early ? Math.min(2, Math.floor((1 - t) * 3)) : Math.min(4, 1 + Math.floor(t * 4)), to.x + x * big, y, {layer: early || i % 3 === 0 ? 'under' : 'top', flip: side, scale: big * (early ? 1.1 : 0.9)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...CLOUD_RIFT, draw: drawCloudRift});
