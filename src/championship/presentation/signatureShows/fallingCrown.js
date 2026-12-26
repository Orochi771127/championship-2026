// 耀冠焰爪連擊 of the lion king with the golden crown (AW31, move 462). A sun of fire is drawn on the floor; a giant golden crown falls
// on it and stands round the foe, and fires light on its points one after the other. Then three claws of fire rake across, from
// this side and from that, once for each hit; the crown cracks, glows and breaks into hot pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. Each later hit in `again` is a stroke of the
// claws of its own, chosen by when it comes (pack `falling-crown`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const FALLING_CROWN = Object.freeze({pack: 'falling-crown', strike: 86, lands: [76], latest: 112, ticks: 172, after: 86, echo: 14, leave: 132});

const LANDS = 34; // the crown stands
// Where the fires sit, from the crown's pivot (`POINTS` in bake_falling_crown.py), in the order in which they light.
const FIRES = [[-42, 69], [-109, 39], [-128, -18], [-86, -75], [0, -126], [86, -75], [128, -18], [109, 39], [42, 69]];

export function drawFallingCrown(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, again = [], reducedMotion = false} = show, {pack} = FALLING_CROWN;
  if (!parts.ready(pack) || tick < 0 || since >= FALLING_CROWN.after && !again.length) return false;
  const {size, heart, flip} = layout(show), blown = since ?? Math.min(tick - FALLING_CROWN.strike, -0.01), waits = since == null && tick >= FALLING_CROWN.strike, big = size * clamp(Math.max(to.height / 104, to.width / 92) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const mid = to.y - 94 * big; // the crown's pivot is 90 above its floor

  if (reducedMotion) {
    for (const age of again) if (age < 26) still('rake', 5, 2, to.x, heart, {layer: 'under', flip, scale: big * 0.8, alpha: 1 - age / 26});
    if (since >= FALLING_CROWN.after) return true;
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('back', 9, blown < 0 ? 1 : 4, to.x, mid, {layer: 'under', alpha}); still('front', 9, blown < 0 ? 1 : 4, to.x, mid, {layer: 'top', alpha});
    for (const [x, y] of FIRES) if (y < 0) still('fire', 4, 1, to.x + x * big, mid + (y - 4) * big, {layer: 'under', scale: big * 0.8, alpha});
    if (blown >= 0) still('rake', 5, 1, to.x, heart, {layer: 'under', flip, alpha});
    return true;
  }

  // The hits: [ticks since it, which stroke it is]. The first comes from the caster's side.
  const hits = again.map(age => [age, Math.floor((Math.round(blown - age) + 1) / 6)]);
  if (blown >= 0 && blown < 14) hits.push([blown, 0]);
  const jolt = hits.some(([age]) => age < 3), gone = since >= FALLING_CROWN.after;

  // The sun on the floor: 0-2 is drawn, 3-4 burns, 5 fades.
  if (tick >= 10 && tick < 48) still('sign', 6, tick < 22 ? Math.floor((tick - 10) / 4) : tick < 42 ? 3 + Math.floor(tick / 4) % 2 : 5, to.x, to.y - 2 * big, {layer: 'under', scale: big * (tick < 22 ? 0.95 : 1)});

  // The crown: 0 cold, 1-2 lit by the fires, 3 struck, 4 cracked, 5 all cracks glow, 6-8 to pieces.
  if (tick >= 24 && blown < 81) {
    const lit = (tick - 40) / 4, i = blown >= 66 ? 6 + Math.floor((blown - 66) / 5) : jolt && blown < 30 ? 3 : blown >= 48 ? (jolt || tick % 8 < 4 ? 5 : 4) : blown >= 24 ? (jolt ? 5 : 4) : lit < 1 ? 0 : waits || blown > -8 ? 1 + Math.floor(tick / 3) % 2 : 1;
    const fall = tick < LANDS ? -330 * (1 - ((tick - 24) / 10) ** 1.7) : -9 * Math.max(0, Math.sin((tick - LANDS) / 7 * Math.PI)) * (tick < LANDS + 7 ? 1 : 0), shake = jolt || tick >= LANDS && tick < LANDS + 4 || waits ? (tick % 4 < 2 ? 1.6 : -1.6) : 0;
    for (const half of ['back', 'front']) still(half, 9, i, to.x + shake * big, mid + fall * big, {layer: half === 'back' ? 'under' : 'top', scale: big * (jolt && blown < 60 ? 1.03 : 1)});
    for (const [n, [x, y]] of FIRES.entries()) { // one after the other
      const age = tick - 40 - n * 4; if (age < 0 || blown > 62 + n % 3 * 3) continue;
      const near = y > 0, flare = blown > -8 && blown < 6 || waits || jolt ? 1.25 : 1, grow = age < 6 ? 0.5 + 0.9 * Math.sin(age / 6 * 2) : 1;
      still('fire', 4, Math.floor(tick / 4 + n * 3) % 4, to.x + (x + shake) * big, mid + (y - 4) * big, {layer: near ? 'top' : 'under', flip: x < 0 ? -1 : 1, scale: big * flare * grow * (near ? 0.52 : n === 4 ? 1.15 : 0.86)});
    }
  }

  if (blown >= 0 && blown < 28) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 4.9), to.x, heart, {layer: blown < 9 ? 'under' : 'top', scale: big * (blown < 4 ? 1.3 : 1)});
  for (const [age, n] of hits) if (age < 14) { // the claws: 0 strikes, 1 whole, 2-4 burns out
    const side = n % 2 ? flip : -flip, clip = n % 3 === 2 ? 'swipe' : 'rake'; // -flip: from its master's side to the other
    still(clip, 5, age < 1 ? 0 : age < 5 ? 1 : age < 8 ? 2 : age < 11 ? 3 : 4, to.x + (n % 4 === 3 ? 10 : 0) * big, heart - 6 * big, {layer: 'under', flip: side, scale: big * (n === 0 ? 1.02 : n > 11 ? 1 : 0.88)});
    if (n) for (let i = 0; i < 4; i++) { // sparks and chips where they pass
      const a = some(i + n * 5, 6) * Math.PI * 2, r = (36 + 76 * (1 - (1 - age / 14) ** 2)) * big, chip = i === 0;
      still(chip ? 'chunk' : 'ember', 4, chip ? Math.floor(age / 4 + n) % 4 : Math.min(3, Math.floor(age / 3.5)), to.x + Math.cos(a) * r, heart + Math.sin(a) * r * 0.85, {layer: 'top', flip: side, scale: big * (chip ? 0.7 : 1.3)});
    }
  }

  for (let i = 0; i < 46; i++) { // dust and sparks as it lands; sparks of the first blow; then its hot pieces
    const kind = i < 12 ? 0 : i < 26 ? 1 : 2, age = kind === 0 ? tick - LANDS - some(i, 1) * 3 : kind === 1 ? blown - some(i, 1) * 5 : blown - 64 - some(i, 1) * 3, life = kind === 2 ? 18 : 18 + 14 * some(i, 2); if (gone || age < 0 || age >= life) continue;
    const t = age / life, side = i % 2 ? 1 : -1, chip = kind === 2 && i % 3 !== 0, out = 1 - (1 - t) ** 2;
    const x = to.x + side * (kind === 0 ? 112 + 60 * out : (kind === 2 ? 70 : 34) + 110 * some(i, 3) * out) * big, y = to.y - (kind === 0 ? 4 + 40 * some(i, 4) * Math.sin(Math.PI * t) : 14 + 130 * some(i, 4) + 46 * Math.sin(Math.PI * t) - 120 * t * t) * big;
    still(chip ? 'chunk' : 'ember', 4, chip ? Math.floor(age / 4 + i) % 4 : Math.min(3, Math.floor(t * 4)), x, y, {layer: i % 3 ? 'top' : 'under', flip: side, scale: big * (chip ? 0.95 : 1.4), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...FALLING_CROWN, draw: drawFallingCrown});
