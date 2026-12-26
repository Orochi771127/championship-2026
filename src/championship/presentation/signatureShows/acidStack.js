// 腐沼毒核 of the rotten-swamp core beast (MA61). Two rusty chimneys, held by claws of bone, break out of the floor at its back,
// like those it carries, and smoke. The smoke draws over to the foe and gathers above it to a poison cloud with a face; its
// cheeks fill with light, and it spits one heavy core of acid, that bursts on the foe's head. The chimneys fall to pieces.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle (pack `acid-stack`, scripts/vfx/specials).
import {clamp, layout, mix, some} from './stage.js';

export const ACID_STACK = Object.freeze({pack: 'acid-stack', strike: 86, lands: [93, 74, 0.37], latest: 112, ticks: 170, after: 68, leave: 132});

const FALL = 9; // ticks from the mouth of the cloud to the foe

export function drawAcidStack(parts, show) {
  const {from, to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = ACID_STACK;
  if (!parts.ready(pack) || tick < 0 || since >= ACID_STACK.after) return false;
  const {size, heart, flip, ux} = layout(show), blown = since ?? Math.min(tick - ACID_STACK.strike, -0.01), waits = since == null && tick >= ACID_STACK.strike, blow = size * clamp(Math.max(to.height / 108, to.width / 104) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  // They stand at its back; where the foe is straight away from the viewer or below, more to the side.
  const steep = 1 - Math.abs(ux), foot = {x: from.x - flip * (64 + 42 * steep) * size, y: from.y - 26 * size}, mouth = {x: foot.x - flip * 8 * size, y: foot.y - 226 * size};
  const sky = {x: to.x, y: to.y - to.height - 84 * blow}, crown = to.y - to.height - 8 * blow; // the cloud; where the core strikes
  const over = to.y > from.y + 24 * size ? 'top' : 'under'; // a foe nearer to the viewer: its cloud hangs before the master

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('stack', 12, 4, foot.x, foot.y - 150 * size, {layer: 'under', flip, alpha}); still('cloud', 15, blown < 0 ? 6 : 8, sky.x, sky.y, {layer: 'under', scale: blow, alpha});
    if (blown >= 0) { still('pool', 7, 2, to.x, to.y, {layer: 'under', scale: blow, alpha}); still('splash', 8, 3, to.x, heart, {layer: 'top', scale: blow, alpha}); }
    return true;
  }

  // The chimneys: 0-3 come up, 4-6 smoke, 7-11 to pieces.
  if (tick >= 11 && blown < 46) {
    const i = tick < 27 ? Math.floor((tick - 11) / 4) : blown < 22 ? 4 + Math.floor(tick / 5) % 3 : 7 + Math.floor((blown - 22) / 4.8), shake = tick < 27 || blown > 12 && blown < 24 ? (tick % 4 < 2 ? 1.6 : -1.6) * size : 0;
    still('stack', 12, i, foot.x + shake, foot.y - 150 * size + Math.max(0, blown - 22) * 0.5 * size, {layer: 'under', flip});
  }
  if (blown >= 1) still('pool', 7, blown < 9 ? Math.floor((blown - 1) / 2.7) : blown < 34 ? 3 : 4 + Math.min(2, Math.floor((blown - 34) / 9)), to.x, to.y + 3 * blow, {layer: 'under', scale: blow * 1.04, alpha: blown > 60 ? (68 - blown) / 8 : 1});

  // The smoke: out of the chimney, up, and in a bow over to the foe.
  for (let i = 0; i < 26; i++) {
    const age = tick - 22 - i * 1.7, life = 27; if (age < 0 || age >= life || blown > 0) continue;
    const t = age / life, k = t * t * (3 - 2 * t), wave = Math.sin(age * 0.3 + i * 1.7) * 9 * size, small = i % 4 === 3 ? 38 * size : 0;
    still('puff', 6, t < 0.12 ? 0 : t < 0.26 ? 1 : t < 0.86 ? 2 + i % 2 : 4, mix(mouth.x + flip * small, sky.x, k), mix(mouth.y + small * 1.9, sky.y + (some(i, 2) - 0.5) * 30 * blow, k) - 52 * size * Math.sin(Math.PI * k) + wave * Math.sin(Math.PI * t), {layer: k > 0.55 ? over : 'under', flip: i % 2 ? 1 : -1, scale: size * (0.8 + 0.55 * k + 0.25 * some(i, 1))});
  }
  // The cloud: 0-2 gathers, 3-5 looks, 6-7 fills, 8-9 spits, 10-14 is torn.
  if (tick >= 42 && blown < 34) {
    const i = tick < 57 ? Math.floor((tick - 42) / 5) : tick < 68 ? 3 + Math.floor((tick - 57) / 4) : blown < -FALL ? 6 + Math.floor(tick / 2) % 2 : blown < 12 ? 8 + Math.floor(tick / 4) % 2 : 10 + Math.floor((blown - 12) / 4.5);
    const full = tick >= 68 && blown < -FALL ? (tick % 4 < 2 ? 2 : -2) : 0, kick = blown >= -FALL && blown < 6 && !waits ? -12 * Math.exp(-(blown + FALL) / 5) : 0;
    still('cloud', 15, i, sky.x + full * blow, sky.y + (3 * Math.sin(tick / 7) + kick) * blow, {layer: over, flip, scale: blow * (full ? 1.1 : 1.04)});
  }
  if (blown >= -FALL && blown < 0) { // the core; when the hit is late, it lies on the foe's head and boils
    const t = waits ? 1 : (blown + FALL) / FALL, y = mix(sky.y + 30 * blow, crown - 26 * blow, t * t);
    still('core', 4, Math.floor(tick / 3) % 4, to.x + (waits ? (tick % 4 < 2 ? 1.5 : -1.5) * blow : 0), y, {layer: 'top', flip, scale: blow * (waits ? 0.94 + 0.05 * Math.sin(tick / 2) : 0.55 + 0.45 * t)});
  }
  if (blown >= 0 && blown < 34) still('splash', 8, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: blow * (blown < 4 ? 1.5 : 1.08)});

  for (let i = 0; i < 44; i++) { // stones where it breaks out; drops from the cloud; then acid, bone and rust out of the blow and off the chimneys
    const kind = i < 7 ? 0 : i < 14 ? 1 : i < 34 ? 2 : 3, age = [tick - 12 - i * 2, tick - 60 - (i - 7) * 3, blown - some(i, 1) * 5, blown - 23 - some(i, 1) * 8][kind], life = [22, 16, 28 + 22 * some(i, 2), 26][kind]; if (age < 0 || age >= life || kind === 1 && blown >= -FALL) continue;
    const t = age / life, side = i % 2 ? 1 : -1, hop = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t)), clip = kind === 1 || kind === 2 && i % 4 ? 'drop' : 'scrap', out = 1 - (1 - t) ** 1.8;
    const x = kind === 0 ? foot.x + side * (40 + 50 * t) * size : kind === 1 ? sky.x + (some(i, 3) - 0.5) * 190 * blow : kind === 2 ? to.x + side * (26 + 130 * some(i, 3) * out) * blow : foot.x + side * (20 + 80 * some(i, 3) * out) * size;
    const y = kind === 0 ? foot.y - 46 * hop * size : kind === 1 ? sky.y + (30 + 90 * t * t) * blow : kind === 2 ? to.y + ((some(i, 4) - 0.6) * 46 - (50 + 110 * some(i, 5)) * hop) * blow : foot.y - (170 * some(i, 4) * (1 - t * t) + 26 * hop) * size;
    still(clip, 4, clip === 'drop' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, x, y, {layer: kind === 2 && i % 4 ? 'top' : 'under', flip: side, scale: size * (kind === 1 ? 0.8 : 1.25 - 0.4 * t), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...ACID_STACK, draw: drawAcidStack});
