// 棘龍海嘯 of the sea serpent (AW38, move 411). A ring of water rises round the foe, high behind it and low before it, and runs
// round like a storm; spiky fins with golden spines swim in it. Then the fins go under and for a moment all is calm in the eye.
// The ring closes on the foe and shoots up as a spout, and the spout is a serpent with golden antlers that roars.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `storm-eye`, scripts/vfx/specials).
import {clamp, layout, mix, smooth, some} from './stage.js';

export const STORM_EYE = Object.freeze({pack: 'storm-eye', strike: 86, lands: [153], latest: 112, ticks: 170, after: 68, leave: 132});

const CALM = 62, CLOSES = 76; // the fins go under; the ring draws in

export function drawStormEye(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = STORM_EYE;
  if (!parts.ready(pack) || tick < 0 || since >= STORM_EYE.after) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - STORM_EYE.strike, -0.01), waits = since == null && tick >= STORM_EYE.strike, big = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const ring = to.y - 76 * big, spout = to.y - 142 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('pool', 8, 3, to.x, to.y + 4 * big, {layer: 'under', alpha});
    if (blown < 0) { still('back', 9, 3, to.x, ring, {layer: 'under', alpha}); still('front', 9, 3, to.x, ring, {layer: 'top', alpha}); } else { still('serpent', 8, 3, to.x, spout, {layer: 'under', flip, alpha}); still('burst', 7, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  // The floor in the eye: 0-1 spreads, 2-5 turns, 6-7 runs off. In the calm it turns slowly.
  const calm = tick >= CALM && tick < CLOSES, pace = calm ? 9 : 4;
  if (tick >= 8 && blown < 62) still('pool', 8, tick < 18 ? Math.floor((tick - 8) / 5) : blown < 50 ? 2 + Math.floor(tick / pace) % 4 : 6 + Math.floor((blown - 50) / 6), to.x, to.y + 4 * big, {layer: 'under', scale: big * 1.06});

  // The fins: they come up in the wall, go round, sail behind the foe and small before it, and dive.
  const fins = front => {
    for (let n = 0; n < 3; n++) {
      const born = 32 + n * 5, gone = tick - CALM - n * 2; if (tick < born || gone >= 8 || blown >= 0) continue;
      const a = -Math.PI * 0.95 + (tick - born) * 0.125 + n * 2.09, s = Math.sin(a), near = s > 0; if (near !== front) continue;
      const wall = near ? 96 - 60 * s : 96 - 58 * s, under = clamp(1 - smooth((tick - born) / 7) + smooth(gone / 8)), size = big * (near ? mix(0.8, 0.62, s) * (1 - 0.8 * under) : mix(0.76, 1, clamp(-s * 2)));
      still('fin', 4, Math.abs(Math.cos(a)) > 0.93 ? 2 : Math.floor(tick / 5 + n) % 2, to.x + Math.cos(a) * 130 * big, ring + (80 + 50 * s - wall + (near ? 18 : 14 + 90 * under)) * big, {layer: near ? 'top' : 'under', flip: near ? -1 : 1, scale: size});
    }
  };
  // The ring: 0-2 rises, 3-6 runs round, 7-8 closes.
  if (tick >= 16 && blown < 0) {
    const i = tick < 34 ? Math.floor((tick - 16) / 6) : waits ? 7 + Math.floor(tick / 5) % 2 : tick < CLOSES ? 3 + Math.floor(tick / pace) % 4 : tick < 81 ? 7 : 8, low = calm ? 10 * Math.sin(Math.PI * (tick - CALM) / (CLOSES - CALM)) * big : 0;
    fins(false); still('back', 9, i, to.x, ring + low, {layer: 'under'}); fins(true); still('front', 9, i, to.x, ring + low * 0.4, {layer: 'top'});
  }

  // The spout: 0-1 shoots up, 2-4 roars, 5-7 falls in as water.
  if (blown >= 0 && blown < 56) {
    const i = blown < 3 ? 0 : blown < 7 ? 1 : blown < 38 ? 2 + [0, 1, 2, 1][Math.floor((blown - 7) / 5) % 4] : 5 + Math.floor((blown - 38) / 6);
    still('serpent', 8, i, to.x + (blown > 7 && blown < 22 ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0), spout + (blown < 3 ? 40 * (1 - blown / 3) : -8 * Math.exp(-(blown - 3) / 5)) * big, {layer: 'under', flip});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * 1.05});

  for (let i = 0; i < 44; i++) { // spray that runs round with the ring; glitter in the calm; the blow; the spout as it falls
    const kind = i < 12 ? 0 : i < 18 ? 1 : i < 34 ? 2 : 3, age = kind === 0 ? tick - 20 - i * 3.4 : kind === 1 ? tick - CALM - (i - 12) * 2 : blown - (kind === 3 ? 36 : 0) - some(i, 1) * 6, life = [20, 12, 26 + 12 * some(i, 2), 20 + 5 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown >= 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, out = 1 - (1 - t) ** 1.7, puff = i % 3 === 0, turn = some(i, 3) * Math.PI * 2 + (kind === 0 ? age * 0.09 : 0);
    let x = to.x + side * (30 + 130 * some(i, 3) * out) * big, y = to.y + ((some(i, 4) - 0.5) * 46 - (50 + 100 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.14 + 0.86 * t))) * big, layer = i % 3 ? 'top' : 'under';
    if (kind === 0) { const s = Math.sin(turn); x = to.x + Math.cos(turn) * 160 * big; y = to.y + (4 + 52 * s - (s > 0 ? 30 : 60) * Math.sin(Math.PI * t)) * big; layer = s > 0 ? 'top' : 'under'; }
    if (kind === 1) { x = to.x + side * (52 + 40 * some(i, 4)) * big; y = to.y - (20 + 110 * some(i, 5) + 16 * t) * big; layer = 'under'; }
    if (kind === 3) { x = to.x + side * (14 + 92 * some(i, 4) * (0.4 + 0.6 * t)) * big; y = to.y - (60 + 170 * some(i, 5)) * (1 - t * t) * big; layer = i % 3 ? 'under' : 'top'; }
    still(puff ? 'foam' : 'drop', 4, Math.min(3, Math.floor(t * 4)), x, y, {layer, flip: side, scale: big * (kind === 1 ? 0.8 : puff ? 0.95 : 1.2)});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...STORM_EYE, draw: drawStormEye});
