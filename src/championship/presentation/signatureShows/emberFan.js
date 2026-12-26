// 曦炎羽焰 of the dawn-flame giant bird (MA48, move 247). Its two wings let their feathers go, and behind the foe they join to a
// folding fan on golden ribs, twice as tall as the foe. The fan opens, sweeps to the left, sweeps to the right; each sweep
// leaves a band of fire behind the foe. The bands cross and are pulled tight to a great bow of fire.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The feathers fly to the foe in any
// direction (pack `ember-fan`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const EMBER_FAN = Object.freeze({pack: 'ember-fan', strike: 86, lands: [85, 78, 0.26], latest: 112, ticks: 170, after: 66, leave: 132});

const SWEEPS = [[56, -1], [69, 1]]; // when the fan swings, and to which side

export function drawEmberFan(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = EMBER_FAN;
  if (!parts.ready(pack) || tick < 0 || since >= EMBER_FAN.after) return false;
  const {size, chest, heart, flip} = layout(show), blown = since ?? Math.min(tick - EMBER_FAN.strike, -0.01), waits = since == null && tick >= EMBER_FAN.strike, big = size * clamp(Math.max(to.height / 104, to.width / 96) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const hub = to.y - 104 * big, mid = heart - 10 * big; // the fan's pivot is 80 over its rivet

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('fan', 13, 4, to.x, hub, {layer: 'under', alpha}); else { still('bow', 9, 3, to.x, mid, {layer: 'under', scale: big * 1.1, alpha}); still('burst', 7, 4, to.x, heart, {layer: 'top', scale: big * 1.2, alpha}); }
    return true;
  }

  // The fan. 0 shut, 1-3 opens, 4-5 burns, 6-7 leans, 8 white hot, 9-12 its feathers leave.
  if (tick >= 28 && blown < 13) {
    let i = tick < 36 ? 0 : tick < 48 ? 1 + Math.floor((tick - 36) / 4) : 4 + Math.floor(tick / 4) % 2, way = 1;
    for (const [at, side] of SWEEPS) { const age = tick - at; if (age >= -4 && age < 9) { i = age < -1 ? 6 : age < 1 ? 4 : age < 3 ? 6 : age < 7 ? 7 : 6; way = age < -1 ? -side : side; } }
    if (blown >= -5 && !waits) i = blown < 1 ? 8 : 9 + Math.floor((blown - 1) / 3);
    const grow = smooth((tick - 28) / 8), sink = i < 6 ? 1.6 * Math.sin(tick / 5) : 0;
    still('fan', 13, i, to.x, hub + (sink + 40 * (1 - grow)) * big, {layer: 'under', flip: way * flip, scale: big * (0.5 + 0.56 * grow) * (i === 8 ? 1.06 : 1)});
  }

  // The bands lie across it; when the blow comes they are pulled into the bow.
  for (const [at, side] of SWEEPS) {
    const age = tick - at - 2; if (age < 0 || blown >= 0) continue;
    const pull = waits ? 0 : clamp((blown + 5) / 5) ** 2, i = age < 6 ? Math.floor(age / 2) : 3 + Math.floor((tick + side * 2) / 4) % 2;
    still('band', 5, i, to.x, mid + (waits ? 3 * Math.sin(tick / 3 + side) : 0) * big, {layer: 'under', flip: -side * flip, scale: big * (1.08 - 0.4 * pull)});
  }
  if (blown >= 0 && blown < 52) {
    const i = blown < 2 ? 0 : blown < 5 ? 1 : blown < 9 ? 2 : blown < 34 ? 3 + Math.floor(blown / 5) % 2 : 5 + Math.floor((blown - 34) / 4.6);
    still('bow', 9, i, to.x, mid - (i > 4 ? (blown - 34) * 0.5 : 0) * big, {layer: 'under', scale: big * (blown < 9 ? 1.24 : 1.14)});
  }

  if (blown >= 0 && blown < 19) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', flip, scale: big * (blown < 4 ? 1.5 : 1.24)});

  for (let i = 0; i < 52; i++) { // feathers from its wings to the fan; sparks of each sweep; then all of it as feathers and sparks
    const kind = i < 14 ? 0 : i < 26 ? 1 : 2, own = kind === 1 ? SWEEPS[i % 2] : null, age = kind === 0 ? tick - 9 - i * 1.4 : kind === 1 ? tick - own[0] - 1 - (i - 14) * 0.5 : blown - 1 - some(i, 1) * 7, life = [21, 18, 28 + 18 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, a = some(i, 3) * Math.PI * 2;
    if (kind === 0) {
      const k = smooth(t), wing = {x: from.x + side * from.width * (0.35 + 0.3 * some(i, 4)), y: chest - from.height * (0.5 * some(i, 5) - 0.05)}, bend = side * 46 * Math.sin(Math.PI * k) * size;
      still('plume', 6, Math.floor(age / 3 + i) % 6, mix(wing.x, to.x, k) + bend, mix(wing.y, to.y - 90 * big, k) - 52 * Math.sin(Math.PI * k) * size, {layer: i % 3 ? 'top' : 'under', flip: side, scale: mix(size, big, k) * 1.1});
    } else if (kind === 1) {
      still('ember', 4, Math.min(3, Math.floor(t * 4)), to.x + own[1] * flip * mix(-96, 116, some(i, 6)) * big, mid + (mix(-56, 50, some(i, 6)) - 46 * t) * big, {layer: i % 3 ? 'under' : 'top', flip: side, scale: big * 1.3});
    } else {
      const feather = i % 3 === 0, r = (70 + 92 * some(i, 4) * (1 - (1 - t) ** 2)) * big;
      still(feather ? 'plume' : 'ember', feather ? 6 : 4, feather ? Math.floor(age / 4 + i) % 6 : Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * r + 6 * Math.sin(age / 4 + i) * big, heart + Math.sin(a) * r * 0.8 + (feather ? 46 * t * t : -34 * t) * big, {layer: i % 4 ? 'top' : 'under', flip: side, scale: big * (feather ? 1.1 - 0.4 * t : 1.4), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
    }
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...EMBER_FAN, draw: drawEmberFan});
