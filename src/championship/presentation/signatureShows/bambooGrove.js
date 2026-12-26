// 竹林棍陣 (the kung-fu panda's special). Shoots break out of the ground on the way to the foe, a grove grows round it,
// the panda vaults over the tops on its staff and comes down beside the foe, and the whole grove falls on it like a row
// of staffs, breaks into joints and is gone.
//
// One show for every mode: it knows nothing of a battle. It is handed who, whom and which tick (1/60 s) of the move it
// is, and draws that one picture from the pack `bamboo-grove` (scripts/vfx/specials). The same tick is always the same
// picture. `struck` is the tick of the mode's own hit, null until then: the leaning culms wait for it. `since` counts from
// the hit in the time of the picture, for a mode that hurries its own ticks on after a blow.
export const BAMBOO_GROVE = Object.freeze({pack: 'bamboo-grove', strike: 86, latest: 112, ticks: 182, after: 84, leave: 132});

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = v => { const t = clamp(v); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const RAD = Math.PI / 180;
/** Fixed "chance": the same grove every time. */
const some = (i, salt) => { const n = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453; return n - Math.floor(n); };

const TALL = {a: 158, b: 188, c: 134};
// Where the culms stand round the foe, in degrees (90 = towards the viewer). The front stays open: the foe is seen.
const CULMS = [-92, -118, -66, -141, -42, -164, -17, 171, 8, 153, 27, 137, 43].map((deg, i) => ({
  deg, kind: 'abc'[(i * 2 + (i > 6 ? 1 : 0)) % 3], wave: i % 3, far: 1 + (some(i, 1) - 0.5) * 0.22,
  x: Math.cos(deg * RAD), y: Math.sin(deg * RAD), beat: Math.floor(some(i, 2) * 28)
})).sort((a, b) => a.y - b.y);
const WAYS = [['R', 1], ['DR', 1], ['D', 1], ['DR', -1], ['R', -1], ['UR', -1], ['U', 1], ['UR', 1]]; // clockwise on the screen, from the right
const LEAVES = Array.from({length: 26}, (_, i) => ({calm: i < 9, i, kind: 'abc'[i % 3], x: some(i, 3) * 2 - 1, y: some(i, 4) * 2 - 1, late: some(i, 5), up: some(i, 6)}));
const RISE = 20, FALL = 10, WAVE = 5; // ticks: a culm grows; it falls; from one row to the next

/** Sizes and places that follow from the two bodies. `from`/`to`: {x, y (the floor under it), width, height} in px. */
function layout({from, to, side}) {
  const size = clamp(Math.max(to.height, from.height * 0.8) * 1.75 / 160, 0.35, 2.2), rx = Math.max(82 * size, to.width * 0.5 + 24 * size);
  return {size, rx, ry: rx * 0.5, land: {x: to.x - side * (to.width * 0.42 + from.width * 0.6), y: to.y + 1}};
}

/** How far the panda's own body is from where the mode has it standing: over the tops, down beside the foe, back again. */
export function bambooGroveBody(show) {
  const {from, tick, reducedMotion = false, leave = BAMBOO_GROVE.leave} = show;
  if (reducedMotion || tick < 0) return null;
  const {land} = layout(show), go = clamp((tick - 32) / 52), back = clamp((tick - leave) / (leave < BAMBOO_GROVE.leave ? 12 : 22));
  if (back >= 1) return null;
  const k = smooth(go) * (1 - smooth(back)), down = tick >= 84 && tick < 98 ? 1 - (tick - 84) / 14 : 0;
  return {offsetX: (land.x - from.x) * k, offsetY: (land.y - from.y) * k,
    lift: from.height * (Math.sin(Math.PI * go) * 0.62 + Math.sin(Math.PI * back) * 0.14), squashX: 1 + 0.07 * down, squashY: 1 - 0.1 * down};
}

export function drawBambooGrove(parts, show) {
  const {from, to, side, tick, struck = null, since = struck == null ? null : tick - struck, reducedMotion = false} = show, {pack} = BAMBOO_GROVE;
  if (!parts.ready(pack) || tick < 0 || since >= BAMBOO_GROVE.after) return false;
  const {size, rx, ry, land} = layout(show), blown = since ?? Math.min(tick - BAMBOO_GROVE.strike, -0.01); // ticks from the blow
  const draw = (clip, phase, x, y, look) => parts.draw(pack, clip, clamp(phase, 0, 0.999), x, y, {scale: size, flip: 1, ...look});
  const at = (deg, far = 1) => ({x: to.x + Math.cos(deg * RAD) * rx * far, y: to.y + Math.sin(deg * RAD) * ry * far});

  // The sign: shoots run along the ground to the foe and part to both sides of it.
  if (!reducedMotion) {
    const near = side > 0 ? 180 : 0, edge = at(near), start = {x: from.x + side * from.width * 0.35, y: from.y + 2};
    for (let i = 0; i < 7; i++) {
      const age = tick - 2 - (i < 3 ? i * 3 : 9 + Math.floor((i - 3) / 2) * 3), gone = tick - 30 - i * 2;
      if (age < 0 || gone >= 6) continue;
      const u = (i + 1) / 3.4, spot = i < 3 ? {x: mix(start.x, edge.x, u), y: mix(start.y, edge.y, u) + (i % 2 ? 5 : -4) * size} : at(near + (i % 2 ? 1 : -1) * side * (i < 5 ? 34 : 64), 1.12);
      draw(i % 2 ? 'shoot-b' : 'shoot-a', gone > 0 ? 1 - gone / 6 : age / 11, spot.x, spot.y, {layer: 'under'});
    }
  }

  // The grove. The side next to the panda comes up first. It falls in three quick rows, each culm across the middle.
  for (const [i, culm] of CULMS.entries()) {
    const x = to.x + culm.x * rx * culm.far, y = to.y + culm.y * ry * culm.far, layer = culm.y > 0.04 ? 'top' : 'under';
    const born = RISE + (1 + culm.x * side) * 8, age = tick - born, blow = blown - culm.wave * WAVE;
    if (age < 0 || (culm.y > 0.04 && culm.x * side < 0)) continue; // room for the panda to come down in
    if (reducedMotion) {
      if (blow < 0) draw(`sway-${culm.kind}`, 0, x, y, {layer, alpha: clamp(age / 12)});
      else if (blow < 24) draw('fall-' + WAYS[way(culm)][0], 6.5 / 12, x, y, {layer, flip: WAYS[way(culm)][1], alpha: 1 - blow / 24});
      continue;
    }
    if (blow < -FALL) {
      if (age < RISE) draw(`grow-${culm.kind}`, age / RISE, x, y, {layer});
      else draw(`sway-${culm.kind}`, ((tick + culm.beat) / 30) % 1, x, y, {layer});
      continue;
    }
    // Four pictures on the way down, the fifth is the blow; it lies for a moment and hops apart.
    const picture = blow < 0 ? Math.floor((blow + FALL) / FALL * 4) : blow < 3 ? 4 : blow < 8 ? 5 + Math.floor((blow - 3) / 2.5) : 7 + Math.floor((blow - 8) / 4);
    if (picture > 11) continue;
    const [heading, flip] = WAYS[way(culm)];
    draw(`fall-${heading}`, (picture + 0.5) / 12, x, y, {layer, flip, scale: size * TALL[culm.kind] / TALL.a});
  }
  if (reducedMotion) return true;

  // The staff itself, over the head and down.
  const swing = blown + 4;
  if (swing >= 0 && swing < 14) draw('sweep-R', swing / 14, land.x, land.y, {layer: 'top', flip: side, scale: from.height / 117});

  for (const leaf of LEAVES) {
    const age = leaf.calm ? tick - 46 - leaf.late * 34 : blown - leaf.late * 12, life = leaf.calm ? 62 + leaf.up * 20 : 44 + leaf.up * 26;
    if (age < 0 || age >= life || (!leaf.calm && struck == null)) continue;
    const t = age / life, drift = Math.sin(age / 8 + leaf.i * 1.7) * 7;
    const x = leaf.calm ? leaf.x * rx * 0.95 + drift * size : leaf.x * rx * mix(0.3, 1.35, 1 - (1 - t) ** 2) + drift * size * t;
    const y = leaf.y * ry * (leaf.calm ? 0.9 : mix(0.3, 1.1, t)), z = leaf.calm ? 128 * (1 - t) : 34 * (1 - t) + (30 + leaf.up * 62) * Math.sin(Math.PI * Math.min(1, t * 0.5 + 0.12) ) * (1 - t);
    draw(`leaf-${leaf.kind}`, (age / 26 + leaf.late) % 1, to.x + x, to.y + y - z * size, {layer: y > 0 ? 'top' : 'under'});
  }
  return true;
}

/** Which of the eight ways a culm falls: across the middle; those in front of the foe lean to the back, off the panda. */
function way(culm) {
  const angle = Math.atan2((culm.y > 0.04 ? -0.75 : 0) - culm.y, -culm.x);
  return (Math.round(angle / (Math.PI / 4)) + 8) % 8;
}

export const show = Object.freeze({...BAMBOO_GROVE, draw: drawBambooGrove, body: bambooGroveBody});
