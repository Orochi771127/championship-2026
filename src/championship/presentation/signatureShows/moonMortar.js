// 月影羽擊 of the moon-shadow feather hare (MA63). A mortar of jade with golden moons on it comes out of the floor round the foe,
// moon dust in it, its front rim low before the foe's feet. Over it hangs a pestle between two feathered wings. It pounds: once,
// twice, each time the dust glows more, and the third time everything bursts into dust, moons and stars.
//
// One show for every mode: who, whom and which tick (1/60 s), nothing of a battle. The damage comes late: until then the show
// goes at half its pace (pack `moon-mortar`, scripts/vfx/specials).
import {clamp, layout, some} from './stage.js';

export const MOON_MORTAR = Object.freeze({pack: 'moon-mortar', strike: 86, lands: [155], latest: 112, ticks: 170, after: 68, leave: 132});

const POUNDS = [-44, -23, 0], DROP = 3, HIGH = 116; // when it pounds; ticks it falls; how high it is lifted

/** How high the pestle is: down in three ticks, a moment at rest, and slowly up again. */
function lifted(blown) {
  const next = POUNDS.find(at => at > blown), last = POUNDS.filter(at => at <= blown).pop();
  if (next !== undefined && blown > next - DROP) return 1 - ((blown - next + DROP) / DROP) ** 2;
  if (last === undefined) return 1;
  if (last === 0) return 0;
  const t = clamp((blown - last - 4) / 9); return t * t * (3 - 2 * t);
}

export function drawMoonMortar(parts, show) {
  const {to, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = MOON_MORTAR;
  if (!parts.ready(pack) || tick < 0 || since >= MOON_MORTAR.after) return false;
  const {size, heart} = layout(show), blown = since ?? Math.min(tick - MOON_MORTAR.strike, -0.01), waits = since == null && tick >= MOON_MORTAR.strike, big = size * clamp(Math.max(to.height / 108, to.width / 98) / size, 0.8, 1.3);
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: big, flip: 1, ...look});
  const still = (clip, count, i, x, y, look) => draw(clip, (i + 0.5) / count, x, y, look);
  const floor = to.y - 40 * big, tool = lift => floor - (HIGH * lift + 96) * big; // where the pestle strikes; its picture's middle

  if (reducedMotion) {
    const alpha = Math.min(clamp((tick - 16) / 12), blown < 0 ? 1 : 1 - blown / 26); if (alpha <= 0) return true;
    still('mortar', 13, blown < 0 ? 5 : 7, to.x, to.y, {layer: 'under', alpha}); still('pestle', 10, blown < 0 ? 2 : 3, to.x, tool(blown < 0 ? 1 : 0), {layer: 'under', alpha}); still('lip', 4, 0, to.x, to.y, {layer: 'top', alpha});
    if (blown >= 0) still('dust', 7, 3, to.x, heart, {layer: 'top', alpha});
    return true;
  }

  // The mortar: 0-3 comes up, 4 empty, 5-7 its dust glows, 8-12 breaks.
  const blows = POUNDS.filter(at => blown >= at).length, last = POUNDS[blows - 1] ?? -99, hit = blown - last, jolt = hit < 5 ? 5 * Math.exp(-hit / 2) : 0;
  if (tick >= 10 && blown < 38) {
    const i = tick < 24 ? Math.floor((tick - 10) / 3.5) : blown < 12 ? Math.min(7, 4 + blows) : 8 + Math.floor((blown - 12) / 5.2), shake = tick < 24 || waits ? (tick % 4 < 2 ? 1.4 : -1.4) : 0;
    still('mortar', 13, i, to.x + shake * big, to.y + jolt * big, {layer: 'under'});
    if (tick >= 22) { const j = blown < 12 ? 0 : 1 + Math.floor((blown - 12) / 5.2); if (j < 4) still('lip', 4, j, to.x + shake * big, to.y + jolt * big, {layer: 'top'}); }
  }
  // The pestle: 0-1 takes shape, 2 hangs, 3 glows, 4-5 falls, 6-9 breaks. When the hit is late, it grinds in the bowl.
  if (tick >= 22 && blown < 30) {
    const lift = waits ? 0 : lifted(blown), falls = !waits && POUNDS.some(at => blown > at - DROP && blown < at), i = tick < 30 ? Math.floor((tick - 22) / 4) : blown >= 10 ? 6 + Math.floor((blown - 10) / 5) : falls ? 4 + Math.floor(tick) % 2 : blows && hit < 7 || waits ? 3 : 2;
    still('pestle', 10, i, to.x + (waits ? 26 * Math.sin(tick / 3) : lift > 0.95 ? 2 * Math.sin(tick / 4) : 0) * big, tool(lift) + (blown > 10 ? -(blown - 10) * 0.6 : 0) * big, {layer: 'under'});
  }
  for (const at of POUNDS.slice(0, 2)) { // the first two times: dust out of the bowl
    const age = blown - at; if (age >= 0 && age < 15) still('dust', 7, Math.floor(age / 15 * 7), to.x, floor - (14 + age * 0.8) * big, {layer: 'under', scale: big * (at === POUNDS[0] ? 0.86 : 1.02)});
  }
  if (blown >= 0 && blown < 30) still('burst', 7, blown < 4 ? Math.floor(blown / 2) : 2 + Math.floor((blown - 4) / 5.3), to.x, heart, {layer: blown < 4 ? 'under' : 'top', scale: big * (blown < 4 ? 1.6 : 1.16)});
  if (blown >= 3 && blown < 38) still('dust', 7, Math.floor((blown - 3) / 5), to.x, heart - (4 + blown * 0.5) * big, {layer: blown < 14 ? 'under' : 'top', flip: -1, scale: big * 1.2});

  for (let i = 0; i < 46; i++) { // dust that is drawn down into the bowl; a few moons and stars at each pounding; then all of them, and jade
    const kind = i < 10 ? 0 : i < 26 ? 1 : 2, at = POUNDS[i % 2], age = [tick - 14 - i * 1.5, blown - at, blown - some(i, 1) * 6][kind], life = [14, 15, 28 + 26 * some(i, 2)][kind]; if (age < 0 || age >= life) continue;
    const t = age / life, side = i % 4 < 2 ? 1 : -1, hop = Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * t)), out = 1 - (1 - t) ** 1.8, clip = kind === 0 ? 'star' : ['crescent', 'star', 'chip'][kind === 1 ? (i >> 1) % 2 : i % 3];
    const x = to.x + side * (kind === 0 ? 20 + 90 * some(i, 3) * (1 - t) : kind === 1 ? 24 + 100 * some(i, 3) * out : 26 + 140 * some(i, 3) * out) * big;
    const y = kind === 0 ? floor - 190 * (1 - t) * big : kind === 1 ? floor - (24 + 100 * some(i, 5) + 20) * hop * big : to.y + ((some(i, 4) - 0.6) * 50 - (60 + 120 * some(i, 5)) * hop) * big;
    still(clip, 4, clip === 'star' ? Math.min(3, Math.floor(t * 4)) : Math.floor(age / 4 + i) % 4, x, y, {layer: kind < 2 || i % 4 === 0 ? 'under' : 'top', flip: side, scale: big * (clip === 'chip' ? 1.3 - 0.5 * t : 1.15), alpha: t > 0.86 ? (1 - t) / 0.14 : 1});
  }
  return true;
}

/** It acts with its ordinary attack: nothing moves its body. */
export const show = Object.freeze({...MOON_MORTAR, draw: drawMoonMortar});
