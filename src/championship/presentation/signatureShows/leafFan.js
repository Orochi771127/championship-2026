// 蒼冠焰流砲 of the jade-crown dragon (GR24, move 103). Leaves gather behind it into a bundle on a golden handle, which opens
// into a fan of its own crown leaves, larger than itself. The fan is drawn back and swings forward once, and a stream of
// green fire with leaves for blades sweeps over the foe.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The stream runs from the fan to the foe
// at every angle (pack `leaf-fan`, scripts/vfx/specials).
import {clamp, layout, smooth, some} from './stage.js';

export const LEAF_FAN = Object.freeze({pack: 'leaf-fan', strike: 86, latest: 112, ticks: 168, after: 64, leave: 132});

const SWING = -14, WAY = 11, STOPS = 20; // from the blow: when it swings; how long the fire is on its way; when the fan gives no more

export function drawLeafFan(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = LEAF_FAN;
  if (!parts.ready(pack) || tick < 0 || since >= LEAF_FAN.after) return false;
  const {size, heart, flip, angle} = layout(show), blown = since ?? Math.min(tick - LEAF_FAN.strike, -0.01), blow = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // The hub of the fan: over its back; the fire comes from the middle of the leaves.
  const up = angle < -50, steep = Math.abs(angle) > 50, wide = size * 0.84, hub = {x: from.x - flip * (up ? 124 : steep ? 62 : 82) * size, y: from.y - (up ? 52 : 90) * size}, rest = up ? 8 : 7;
  const lean = (up ? 36 : 74) * Math.PI / 180, mouth = {x: hub.x + flip * Math.sin(lean) * 74 * wide, y: hub.y - Math.cos(lean) * 74 * wide};
  const dx = to.x - mouth.x, dy = heart - mouth.y, far = Math.hypot(dx, dy) || 1, ux = dx / far, uy = dy / far, side = dx < 0 ? -1 : 1;
  const turn = clamp(Math.round(Math.atan2(dy, Math.abs(dx)) * 180 / Math.PI / 15), -6, 6) + 6;

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('fan', 15, blown < 0 ? 3 : rest, hub.x, hub.y, {layer: 'under', flip, alpha});
    if (blown >= 0) { for (let n = 0; n < 4; n++) still('stream', 39, turn * 3 + n % 3, mouth.x + dx * n / 3, mouth.y + dy * n / 3, {layer: 'under', flip: side, alpha}); still('wash', 7, 3, to.x, heart, {layer: 'top', scale: blow, alpha}); }
    return true;
  }

  // The fan: 0-3 opens, 4 is drawn back, 5-6 swings, 7 or 8 rests, 9-14 to pieces.
  if (tick >= 20 && blown < 44) {
    const swing = blown - SWING, i = swing < -10 ? (tick < 32 ? 0 : tick < 38 ? 1 : tick < 44 ? 2 : 3) : swing < 0 ? 4 : swing < 3 ? 5 : swing < 6 && !up ? 6 : blown < 30 ? rest : (up ? 12 : 9) + Math.floor((blown - 30) / 4.7);
    const grow = 0.5 + 0.5 * smooth((tick - 20) / 10), pop = tick >= 44 && tick < 52 ? 0.06 * Math.sin(Math.PI * (tick - 44) / 8) : 0, blows = swing >= 6 && blown < STOPS ? (tick % 4 < 2 ? 1.6 : -1.6) * size : 0;
    const sway = swing < -10 && tick >= 44 ? 3 * Math.sin((tick - 44) / 5) * size : 0;
    still('fan', 15, i, hub.x + blows * ux + sway, hub.y + blows * uy + (1 - grow) * 40 * size, {layer: 'under', flip, scale: wide * (grow + pop)});
  }
  // The fire: stretches of it that run on, one behind the other, wider the farther they are.
  const runs = blown + WAY, reach = far + 64 * blow, speed = far / WAY, gap = Math.max(50 * size, reach / 13), front = Math.min(reach, runs * speed), back = Math.max(0, (blown - STOPS) * speed * 0.8);
  if (runs > 0 && back < reach) {
    const flow = runs * Math.min(speed, 11 * size), first = Math.ceil((back - flow) / gap);
    for (let n = Math.ceil((front - flow) / gap) - 1; n >= first; n--) {
      const at = n * gap + flow, k = at / far, end = clamp((reach - at) / (40 * blow)), start = clamp((at - back) / (26 * size) + (blown < STOPS ? 0.5 : 0.2));
      const wave = 5 * Math.sin(n * 2.1 + tick / 4) * size, near = clamp(k); if (end <= 0.15) continue;
      still('stream', 39, turn * 3 + ((n % 3) + 3) % 3, mouth.x + ux * at - uy * wave, mouth.y + uy * at + ux * wave, {layer: 'under', flip: side, scale: (size * (0.74 + 0.2 * near) + (blow - size) * near + 0.34 * blow * near) * (0.5 + 0.5 * Math.min(end, start))});
    }
  }
  if (blown >= 0 && blown < 32) still('wash', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.7), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * (blown < 4 ? 1.4 : 1.1)});

  for (let i = 0; i < 14; i++) { // leaves that come together to the bundle
    const age = tick - 8 - i * 1.5, life = 22; if (age < 0 || age >= life) continue;
    const t = age / life, a = i * 2.4 + t * 2.6, r = (100 - 86 * smooth(t)) * size;
    still('blade', 6, Math.floor(age / 3 + i) % 6, hub.x + Math.cos(a) * r, hub.y + (30 - 60 * t) * size + Math.sin(a) * r * 0.55, {layer: 'under', flip: i % 2 ? 1 : -1, scale: size * (1 - 0.3 * t)});
  }
  for (let i = 0; i < 16; i++) { // leaves for blades in the stream
    const age = blown + WAY - 1 - i * 1.9, life = WAY + 6; if (age < 0 || age >= life || blown > STOPS + 14) continue;
    const at = age / WAY * far, off = (some(i, 6) * 2 - 1) * (14 + 34 * age / life) * size;
    still('blade', 6, Math.floor(age / 2 + i) % 6, mouth.x + ux * at - uy * off, mouth.y + uy * at + ux * off, {layer: i % 3 === 1 && at > far * 0.5 ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: size * 1.05});
  }
  for (let i = 0; i < 34; i++) { // then all of it whirls up and away
    if (i % 5 === 4) continue; // no more than 48 pictures at once
    const age = blown - 1 - some(i, 1) * 12, life = 24 + 22 * some(i, 2); if (age < 0 || age >= life) continue;
    const t = age / life, a = i * 2.39996 + t * 1.5, out = 1 - (1 - t) ** 2, r = (58 + (36 + 70 * some(i, 3)) * out) * blow, leaf = i % 3;
    still(leaf ? 'blade' : 'ember', leaf ? 6 : 4, leaf ? Math.floor(age / 3 + i) % 6 : Math.min(3, Math.floor(t * 4)), to.x + Math.cos(a) * r, heart + (Math.sin(a) * r * 0.8) - 34 * t * blow, {layer: i % 4 ? 'top' : 'under', flip: i % 2 ? 1 : -1, scale: blow * (leaf ? 1.1 - 0.5 * t : 1.2), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...LEAF_FAN, draw: drawLeafFan});
