// 苔核毒孢 of the moss-core guard (MA52, move 249). A harmless carpet of moss with white flowers spreads under the foe; it heaves,
// two yellow eyes look out of it. Then it is flung to both sides: the foe stands in a giant flytrap, teeth all round. That
// draws back, snaps shut, puffs a cloud of poison spores and chews before it goes to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `moss-trap`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const MOSS_TRAP = Object.freeze({pack: 'moss-trap', strike: 86, lands: [85, 76, 0.37], latest: 112, ticks: 168, after: 66, leave: 132});

const FLUNG = 47; // the moss is thrown open

export function drawMossTrap(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = MOSS_TRAP;
  if (!parts.ready(pack) || tick < 0 || since >= MOSS_TRAP.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - MOSS_TRAP.strike, -0.01), waits = since == null && tick >= MOSS_TRAP.strike, big = size * clamp(Math.max(to.height / 104, to.width / 92) / size, 0.8, 1.35);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const floor = to.y - 8 * big;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    if (blown < 0) still('open', 5, 3, to.x, floor, {layer: 'under', alpha});
    else { still('back', 5, 2, to.x, floor, {layer: 'under', alpha}); still('front', 5, 2, to.x, floor, {layer: 'top', alpha}); still('puff', 6, 3, to.x, heart, {layer: 'top', alpha}); }
    return true;
  }

  const quake = tick > 38 && tick < FLUNG ? (tick % 4 < 2 ? 1.6 : -1.6) * big : 0;
  // 0-2 spreads, 3-4 heaves.
  if (tick >= 8 && tick < FLUNG) still('carpet', 5, tick < 13 ? 0 : tick < 18 ? 1 : tick < 31 ? 2 : tick < 37 ? 3 : 4, to.x + quake, floor, {layer: 'under'});
  // 0-1 the moss flies open, 2-3 it breathes, 4 draws back.
  if (tick >= FLUNG && blown < -3) {
    const age = tick - FLUNG, i = age < 4 ? 0 : age < 8 ? 1 : blown > -12 ? 4 : 2 + Math.floor((age - 8) / 7) % 2, shake = i === 4 ? (tick % 4 < 2 ? 1.4 : -1.4) * big : 0;
    still('open', 5, i, to.x + shake, floor, {layer: 'under', scale: big * (age < 4 ? 0.94 : age < 10 ? 1.06 : 1)});
  }
  // 0 comes up, 2 shut but for a gap (the foe stays in sight; it chews), 3-4 to pieces. Picture 1, quite shut, is not used.
  if (blown >= -3 && blown < 42) {
    const chew = waits ? Math.floor(tick / 5) % 2 : 0, i = waits ? (chew ? 0 : 2) : blown < 0 ? 0 : blown < 29 ? 2 : 3 + Math.floor((blown - 29) / 6.5);
    const bite = blown >= 6 && blown < 29 ? Math.sin((blown - 6) / 23 * Math.PI * 4) : 0, snap = blown >= 0 && blown < 6 ? 1.1 : 1 + 0.03 * bite, shake = blown >= 0 && blown < 8 ? (tick % 4 < 2 ? 2.4 : -2.4) * big : 0;
    still('back', 5, i, to.x + shake, floor, {layer: 'under', scale: big * snap}); still('front', 5, i, to.x + shake, floor, {layer: 'top', scale: big * snap});
  }
  if (blown >= 0 && blown < 28) still('bite', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.8), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * 1.16});
  if (blown >= 3 && blown < 34) still('puff', 6, Math.floor((blown - 3) / 5.2), to.x, heart - (6 + blown * 0.7) * big, {layer: 'under', scale: big * 1.12});
  if (blown >= 11 && blown < 40) still('puff', 6, Math.floor((blown - 11) / 4.85), to.x, to.y - (118 + (blown - 11) * 1.3) * big, {layer: 'under', flip: -1, scale: big * 0.56});

  for (let i = 0; i < 48; i++) { // moss and earth that fly to both sides; spores that rise from the open trap; spores and moss from the blow
    const kind = i < 12 ? 0 : i < 24 ? 1 : 2, age = kind === 0 ? tick - FLUNG - some(i, 1) * 5 : kind === 1 ? (tick - FLUNG - 10 - (i - 12) * 2.8) % (waits ? 30 : 1e9) : blown - some(i, 1) * 10, life = [28 + 8 * some(i, 2), 24, 30 + 24 * some(i, 2)][kind]; if (age < 0 || age >= life || kind < 2 && blown > 0) continue;
    const t = age / life, side = i % 2 ? 1 : -1, moss = kind === 0 || kind === 2 && i % 3 === 0, out = 1 - (1 - t) ** 1.7;
    const x = to.x + side * (kind === 0 ? 46 + (50 + 90 * some(i, 3)) * out : kind === 1 ? 20 + 76 * some(i, 3) + 6 * Math.sin(age / 4) : 14 + 40 * some(i, 6) + 110 * some(i, 3) * out) * big;
    const y = kind === 1 ? to.y - (10 + 86 * t) * big : to.y + ((some(i, 4) - 0.5) * 40 - (kind ? 50 + 110 * some(i, 5) : 50 + 60 * some(i, 5)) * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * (kind && !moss ? t * 0.62 : t)))) * big;
    still(moss ? 'tuft' : 'spore', 4, moss ? Math.floor(age / 4 + i) % 4 : kind === 1 ? 3 - Math.min(3, Math.floor(t * 4)) : Math.min(3, Math.floor(t * 4)), x, y, {layer: kind === 1 || i % 3 === 0 ? 'under' : 'top', flip: side, scale: big * (moss ? 0.55 + 0.45 * some(i, 7) : 1.15), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...MOSS_TRAP, draw: drawMossTrap});
