import { createPbPartLibrary, STAGE_FIELD_PACK } from "./dataArenaPbPartLibrary.js";

// STAGE_MECHANICS_20261215: the ground a Journey stage lays as its rule (team "field" patches, thorn rows).
//
// A move's leftover puddle is drawn faint on purpose; a stage's own mud or vines are the fight's rule, so
// they are drawn as ground the player can read at a glance and steer around: a dark body the size of the
// area that acts, a rim, and a slow motion of its own (mud bubbles, vine buds, a glint on the thorns).
// Fallback when the stage atlas fails to load.
//
// Two layers, so a phone does not rebuild the whole drawing every frame: "ground" is the still part and is
// redrawn only when stageGroundKey changes; "life" is the few moving marks and is redrawn each frame.

const TAU = Math.PI * 2;
const frac = (value) => value - Math.floor(value);
/** A steady 0..1 number per patch and slot, so a patch keeps its shape from frame to frame. */
const seeded = (id, slot) => frac(Math.sin(id * 127.1 + slot * 311.7) * 43758.5453);
const wants = (layer, part) => layer === "both" || layer === part;

export const STAGE_PATCH_ART = Object.freeze({
  MUD_PATCH: Object.freeze({ rim: 0x3a2413, body: 0x62401f, wet: 0x8a5f33, shine: 0xc49a66 }),
  VINE_PATCH: Object.freeze({ rim: 0x173a1c, body: 0x24592a, vine: 0x3f8f3a, leaf: 0x86d35f, bud: 0xb45fd6 })
});

/** Patches this module draws: laid by the field itself, of a kind it has art for. */
export const isStagePatch = (patch) => Boolean(patch) && !patch.done && patch.team === "field" && Object.hasOwn(STAGE_PATCH_ART, patch.kind);

/** A patch pushes up through the ground over its first third of a second, in ten steps. */
const growOf = (patch) => 0.35 + 0.65 * Math.round(Math.min(1, Math.max(0, (patch.maxTtl ?? 0) - (patch.ttl ?? 0)) / 0.33) * 10) / 10;
// The rule acts inside a circle; the field is seen from above and a little forward, so the mark is nearly as tall as wide.
const reachOf = (patch) => ({ rx: patch.radius * 0.98, ry: patch.radius * 0.84 });

/** Changes exactly when the still part of the stage's ground has to be drawn again. */
export function stageGroundKey(patches, layers = null) {
  const parts = [];
  for (const patch of patches ?? []) if (isStagePatch(patch)) parts.push(`${patch.id}:${patch.kind}:${Math.round(patch.x)}:${Math.round(patch.y)}:${Math.round(patch.radius)}:${growOf(patch)}`);
  if (layers) parts.push(`thorns:${(layers.player ?? 0) > 0 ? 1 : 0}:${(layers.rival ?? 0) > 0 ? 1 : 0}`);
  return parts.join("|");
}

/** The blotch: a centre and five lobes around it, the same every frame for one patch. */
function blotch(gfx, patch, rx, ry, scale, color, alpha) {
  gfx.ellipse(patch.x, patch.y, rx * 0.8 * scale, ry * 0.8 * scale).fill({ color, alpha });
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * TAU + seeded(patch.id, i) * 0.7, reach = 0.36 + seeded(patch.id, i + 9) * 0.14;
    const size = 0.5 + seeded(patch.id, i + 17) * 0.14;
    gfx.ellipse(patch.x + Math.cos(angle) * rx * reach * scale, patch.y + Math.sin(angle) * ry * reach * scale, rx * size * scale, ry * size * scale).fill({ color, alpha });
  }
}

function drawMud(gfx, patch, rx, ry, grow, time, art, layer) {
  if (wants(layer, "ground")) {
    blotch(gfx, patch, rx, ry, grow, art.rim, 0.92);
    blotch(gfx, patch, rx, ry, grow * 0.86, art.body, 0.95);
    for (let i = 0; i < 3; i++) {
      const angle = seeded(patch.id, 30 + i) * TAU, reach = 0.2 + seeded(patch.id, 40 + i) * 0.3;
      gfx.ellipse(patch.x + Math.cos(angle) * rx * reach, patch.y + Math.sin(angle) * ry * reach, rx * 0.2 * grow, ry * 0.11 * grow).fill({ color: art.wet, alpha: 0.85 });
    }
  }
  if (!wants(layer, "life")) return;
  // Three slow bubbles, each on its own beat: swell, then a pop ring.
  for (let i = 0; i < 3; i++) {
    const beat = frac(time / (1.9 + i * 0.45) + seeded(patch.id, 50 + i));
    const turn = Math.floor(time / (1.9 + i * 0.45) + seeded(patch.id, 50 + i));
    const angle = seeded(patch.id + turn, 60 + i) * TAU, reach = seeded(patch.id + turn, 70 + i) * 0.5;
    const bx = patch.x + Math.cos(angle) * rx * reach, by = patch.y + Math.sin(angle) * ry * reach;
    if (beat < 0.7) {
      const size = 2 + beat * 7;
      gfx.circle(bx, by, size).fill({ color: art.wet, alpha: 0.95 });
      gfx.circle(bx - size * 0.3, by - size * 0.35, Math.max(1, size * 0.3)).fill({ color: art.shine, alpha: 0.9 });
    } else {
      const pop = (beat - 0.7) / 0.3;
      gfx.circle(bx, by, 7 + pop * 7).stroke({ color: art.shine, width: 2, alpha: 0.8 * (1 - pop) });
    }
  }
}

function drawVines(gfx, patch, rx, ry, grow, time, art, layer) {
  if (wants(layer, "ground")) {
    blotch(gfx, patch, rx, ry, grow, art.rim, 0.78);
    blotch(gfx, patch, rx, ry, grow * 0.84, art.body, 0.8);
  }
  // Five runners across the patch, each with leaves down its length and a poison bud that breathes.
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI + seeded(patch.id, 80 + i) * 0.5, bend = (seeded(patch.id, 90 + i) - 0.5) * 0.9;
    const ax = patch.x - Math.cos(angle) * rx * 0.82 * grow, ay = patch.y - Math.sin(angle) * ry * 0.82 * grow;
    const bx = patch.x + Math.cos(angle) * rx * 0.82 * grow, by = patch.y + Math.sin(angle) * ry * 0.82 * grow;
    const cx = patch.x - Math.sin(angle) * rx * bend, cy = patch.y + Math.cos(angle) * ry * bend;
    if (wants(layer, "ground")) {
      gfx.moveTo(ax, ay).quadraticCurveTo(cx, cy, bx, by).stroke({ color: art.rim, width: 7, alpha: 0.9, cap: "round" });
      gfx.moveTo(ax, ay).quadraticCurveTo(cx, cy, bx, by).stroke({ color: art.vine, width: 4, alpha: 1, cap: "round" });
      for (let k = 1; k <= 3; k++) {
        const u = k / 4, v = 1 - u;
        const px = v * v * ax + 2 * v * u * cx + u * u * bx, py = v * v * ay + 2 * v * u * cy + u * u * by;
        const side = (k + i) % 2 ? 1 : -1, lx = -Math.sin(angle) * side, ly = Math.cos(angle) * side;
        gfx.poly([px, py, px + lx * 11 + Math.cos(angle) * 5, py + ly * 9 + Math.sin(angle) * 4, px + lx * 4 - Math.cos(angle) * 4, py + ly * 4 - Math.sin(angle) * 3]).fill({ color: art.leaf, alpha: 0.95 });
      }
    }
    if (!wants(layer, "life")) continue;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + i * 1.7 + seeded(patch.id, 100 + i) * TAU);
    const u = 0.3 + seeded(patch.id, 110 + i) * 0.4, v = 1 - u;
    const qx = v * v * ax + 2 * v * u * cx + u * u * bx, qy = v * v * ay + 2 * v * u * cy + u * u * by;
    gfx.circle(qx, qy, 4 + pulse * 2).fill({ color: art.bud, alpha: 0.95 });
    gfx.circle(qx - 1.2, qy - 1.4, 1.4).fill({ color: 0xf3d6ff, alpha: 0.9 });
  }
}

/**
 * Draws every field-laid patch onto a ground Graphics. `time` is the scene clock in seconds.
 * layer: "ground" (the still part), "life" (the moving marks) or "both".
 */
export function drawStagePatches(gfx, patches, time, layer = "both") {
  let drawn = 0;
  for (const patch of patches ?? []) {
    if (!isStagePatch(patch)) continue;
    const art = STAGE_PATCH_ART[patch.kind], grow = growOf(patch), { rx, ry } = reachOf(patch);
    if (patch.kind === "MUD_PATCH") drawMud(gfx, patch, rx, ry, grow, time, art, layer);
    else drawVines(gfx, patch, rx, ry, grow, time, art, layer);
    drawn++;
  }
  return drawn;
}

export const STAGE_THORN_ART = Object.freeze({ stem: 0x4a2a16, dark: 0x7a2f2a, bright: 0xd9694f, tip: 0xffe9c9, shade: 0x0b1a0d });

/**
 * A stage's thorn rows (ENTRY_HAZARD): a bramble hedge across each side's way in, standing while that side's
 * layer stands. `gates` holds each side's spawn point; the hedge sits a step in front of it, facing the centre.
 * The hedge is still; a glint runs along its tips.
 */
export function drawStageThorns(gfx, gates, layers, centre, time, layer = "both", art = STAGE_THORN_ART) {
  let drawn = 0;
  for (const side of ["player", "rival"]) {
    const gate = gates?.[side];
    if (!gate || !((layers?.[side] ?? 0) > 0)) continue;
    const dx = centre.x - gate.x, dy = centre.y - gate.y, length = Math.hypot(dx, dy) || 1;
    const fx = dx / length, fy = dy / length, px = -fy, py = fx;
    const hx = gate.x + fx * 78, hy = gate.y + fy * 78;
    const seedId = side === "player" ? 3 : 11, count = 6, step = 46;
    if (wants(layer, "ground")) {
      const ax = hx - px * step * 2.9, ay = hy - py * step * 2.9, bx = hx + px * step * 2.9, by = hy + py * step * 2.9;
      gfx.moveTo(ax, ay).quadraticCurveTo(hx + fx * 10, hy + fy * 10, bx, by).stroke({ color: art.shade, width: 16, alpha: 0.45, cap: "round" });
      gfx.moveTo(ax, ay).quadraticCurveTo(hx + fx * 10, hy + fy * 10, bx, by).stroke({ color: art.stem, width: 9, alpha: 1, cap: "round" });
    }
    const lit = Math.floor(frac(time / 2.4 + (side === "player" ? 0 : 0.5)) * (count + 3));
    for (let i = 0; i < count; i++) {
      const offset = (i - (count - 1) / 2) * step, wobble = (seeded(seedId, i) - 0.5) * 12;
      const x = hx + px * offset + fx * wobble, y = hy + py * offset + fy * wobble;
      const tall = 36 + seeded(seedId, i + 20) * 14, top = y - tall;
      if (wants(layer, "ground")) {
        gfx.ellipse(x, y + 6, 17, 6).fill({ color: art.shade, alpha: 0.4 });
        gfx.poly([x, top, x + 15, y + 4, x, y + 9]).fill({ color: art.dark, alpha: 1 });
        gfx.poly([x, top, x, y + 9, x - 15, y + 4]).fill({ color: art.bright, alpha: 1 });
      }
      if (wants(layer, "life")) gfx.circle(x - 2, top + 8, i === lit ? 4.2 : 2.6).fill({ color: art.tip, alpha: i === lit ? 1 : 0.9 });
    }
    drawn++;
  }
  return drawn;
}

const REQUIRED = [
  'basalt-core', 'bog-0', 'bog-1', 'bog-2', 'boost',
  'bubble', 'bud-core', 'charge-flecks', 'chip', 'coal-scar',
  'coil-back', 'coil-front', 'coil-wake', 'crown', 'dash',
  'drop', 'edge-BLOOM', 'edge-ECHO', 'edge-RECHARGE', 'edge-SUPER_CORE',
  'edge-TIDE', 'edge-UPDRAFT', 'edge-VENT', 'facet', 'flower',
  'front-ribbons-loop', 'frost', 'glint', 'globule', 'guide',
  'hail-l', 'hail-m', 'hail-s', 'hail-shade', 'heart',
  'heel', 'impact-spray', 'leaf-crown', 'lens', 'mirage',
  'mire-core', 'mist', 'muck', 'mud-bed', 'nova-star',
  'pearl', 'petal', 'pulse', 'rain', 'rear-ribbons-loop',
  'salt-dust', 'sand-spiral', 'seal', 'shore1', 'slick',
  'snare', 'snow-star', 'sod', 'splinter', 'split-core',
  'spores', 'stem-0', 'stem-1', 'stem-2', 'sun-crown',
  'sunseed', 'sunshaft', 'surge', 'thorn-0', 'thorn-1',
  'thorn-2', 'turf', 'undertow', 'vent1', 'wellspring',

];

// Native-size field tiles and retained production cels share one preloaded sheet.
// State (including transformed patch ids and per-team claims) stays with the simulation.
const PACK = STAGE_FIELD_PACK;
const unit = n => Math.max(0, Math.min(1, n));
const ease = n => 1 - (1 - unit(n)) ** 3;
const wave = n => .5 - .5 * Math.cos(TAU * n);
const sides = ['player', 'rival'];
// What the field draws itself when a move hits its ground; anything else stays with the scene.
const PATCH_REACTIONS = Object.freeze({ WILDFIRE_IGNITE: 'ignite', OVERGROW: 'sprout', VINE_SHRED: 'shred' });

export function createStageFieldArt({ PIXI, ground, front, sky, reducedMotion, rich }) {
  const parts = createPbPartLibrary(PIXI, ground, front, sky);
  parts.preparePack(PACK);
  const tracks = new Map(), walls = new Map(), reactions = [];
  let clock = 0, time = 0, checked = false, available = false;

  function ready() {
    if (!checked && parts.ready(PACK)) {
      checked = true;
      const sheet = parts.sheet(PACK);
      available = REQUIRED.every(name => sheet.data.clips?.[name]?.length &&
        sheet.data.clips[name].every(i => sheet.data.frames?.[i]?.length === 6));
    }
    return available;
  }
  function begin(dt, mechanic) {
    if (mechanic !== 'PATCHES') tracks.clear();
    if (mechanic !== 'ENTRY_HAZARD') walls.clear();
    parts.beginFrame();
    clock += dt;
    time = reducedMotion ? .42 : clock;
  }
  function put(clip, phase, x, y, scaleX, scaleY = scaleX, alpha = 1, tint = 0xffffff, flip = 1, rotation = 0, layer = 'under') {
    if (alpha <= .01) return;
    parts.draw(PACK, clip, phase, x, y, { layer, scaleX, scaleY, alpha, tint, flip, rotation });
  }
  function react(kind, at, duration, extra) {
    if (reactions.length >= 24) reactions.shift();
    reactions.push({ kind, x: at.x, y: at.y, radius: at.radius, start: clock, duration, ...extra });
  }
  // All native tiles are drawn at 1:1. Only camera zoom and facing change their footprint.
  function tile(name, x, y, alpha = 1, flip = 1, angle = 0, layer = 'under', phase = 0, tint = 0xffffff) {
    put(name, phase, x, y, 1, 1, alpha, tint, flip, angle, layer);
  }
  function mud(p, age, fade = 1) {
    const { x, y, id } = p;
    const grow = reducedMotion ? 1 : ease(age/.35);
    const t = time + seeded(id, 7)*4;
    const reach = p.radius/80; // the tile is drawn for the stage's own bog; a wider one must look as wide as it slows
    put('bog-'+(id%3), 0, x, y, reach, reach, fade*(.55+.45*grow));
    for (let i=0; i<3; i++) {
      const bx = x + (i-1)*43, by = y + (seeded(id, 14+i)-.5)*76;
      const drift = frac(t/(3.6+i)+i*.31);
      tile('slick', bx*.8+x*.2+12*(drift-.5), y+42*(1-i)+5*drift, wave(drift)*fade*grow, i===1?-1:1, 0, 'under', i/3);
      const phase = frac(t/(1.9+.37*i)+seeded(id, 31+i));
      tile('bubble', bx, by, fade*grow, 1, 0, 'under', phase);
    }
  }
  function vines(p, age, fade = 1) {
    const { x, y, radius:r, id } = p;
    const t = time + seeded(id, 9)*3, s = r/72;
    const grow = reducedMotion ? 1 : ease(age/.38);
    put('mire-core', frac(t*.6), x, y, 2*r/60, 2*r/43, fade*.9, 0xb3ffc7);
    for (let i = 0; i < 5; i++) {
      const angle = TAU * (i/5 + seeded(id, 4)), phase = frac(t*.45+i*.37);
      const bx = x + Math.cos(angle)*r*.62, by = y + Math.sin(angle)*r*.62;
      const swell = .78 + .24*wave(phase);
      put('turf', phase, bx, by+10*s, 1.1*s, .9*s*grow, fade, 0xa3ffae);
      put('shore1', .46, bx, by+12*s, 1.12*s, s*grow, fade, 0xd4ff77, i%2 ? -1 : 1, .23*Math.sin(t*2+i));
      put('coil-front', .55+.18*Math.sin(t*2+i), bx, by, 1.65*s, 1.45*s*grow, fade, 0xabf3ab, 1, angle);
      if (i%2 === 0) {
        put('mire-core', phase, bx, by-6*s, .56*s*swell, .73*s*swell*grow, fade);
        if (phase > .5) put('spores', phase*2-1, bx, by-(phase-.5)*74*s, 1.5*s, 1.5*s, fade*wave(phase*2));
      }
    }
    put('leaf-crown', frac(t*.7), x, y+15*s, 1.44*s, 1.5*s*grow, fade, 0x9ee679);
  }
  function contact(track, body, side) {
    const p = track.patch;
    const inside = body && body.hp > 0 && !body.burrowed && !(body.airZ > 16) &&
      Math.hypot(body.x-p.x, body.y-p.y) <= p.radius + (body.radius ?? 18)*.45;
    if (!inside) { track[side] = null; return; }
    if (p.kind === 'MUD_PATCH') tile('muck', body.x, body.y+1, 1, 1, 0, 'top');
    const last = track[side], wet = p.kind === 'MUD_PATCH';
    if (!last || (wet && !reducedMotion && Math.hypot(body.x-last.x, body.y-last.y)>32 && clock-last.start>.14)) {
      track[side] = { x:body.x, y:body.y, start:clock };
      if (wet) react(last ? 'print' : 'splash', body, .54);
      else react('bind', body, .68, { body });
    }
  }
  function patches(state) {
    const rival = state.rivals.find(b => b.active && b.hp > 0);
    for (const p of state.puddles) {
      if (p.done) continue;
      let track = tracks.get(p.id);
      if (!isStagePatch(p) && !track) continue;
      if (!track) {
        track = { start:clock, patch:{...p} };
        tracks.set(p.id, track);
      }
      if (p.kind === 'FIRE_PATCH' && track.patch.kind === 'VINE_PATCH') {
        track.fire = true;
        const t = time + p.id;
        put('mud-bed', 0, p.x, p.y-p.radius*.22, 2*p.radius/61, 2*p.radius/18, .9, 0x9d5751);
        put('coal-scar', .5, p.x, p.y, p.radius/13, p.radius/13);
        for (let j=0; j<4; j++) {
          const angle = j*TAU/4 + .4;
          put('vent1', .27+.31*wave(t*1.25+j*.34), p.x+Math.cos(angle)*p.radius*.5, p.y+Math.sin(angle)*p.radius*.52+18, 1.24);
        }
      } else if (isStagePatch(p)) {
        track.patch.radius = p.radius;
        (p.kind === 'MUD_PATCH' ? mud : vines)(p, clock-track.start);
        contact(track, state.player, 'player');
        contact(track, rival, 'rival');
      } else continue;
      track.seen = true;
    }
    for (const [id, track] of tracks) {
      if (track.seen) { track.seen = false; continue; }
      if (track.fire) react('char', track.patch, 3.8);
      else react('sink', track.patch, .35, { patch:track.patch });
      tracks.delete(id);
    }
  }
  function hedge(gate, centre, side, age, breaking = false) {
    const angle = Math.atan2(centre.y-gate.y,centre.x-gate.x);
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const turn = dx < 0 ? angle - Math.PI : angle, flip = dx < 0 ? 1 : -1;
    for (let i=0; i<6; i++) {
      const shift = (i-2.5)*46, depth = 78 + (i%2)*7;
      const x = gate.x+dx*depth-dy*shift, y = gate.y+dy*depth+dx*shift;
      const growth = reducedMotion || breaking ? 1 : ease((age-i*.04)/.38);
      const lift = (1-growth)*22, fall = breaking ? age : 0;
      const kind = (i+(side==='player'?1:0))%3;
      tile('sod', x, y+16, 1-fall, flip, turn);
      tile('stem-'+kind, x, y+lift+fall*15+Math.round(2*wave(time*.55+i*.18)), growth*(1-fall), flip, turn);
      tile('thorn-'+kind, x, y+lift, unit(growth*2-.75)*(1-fall), flip, turn);
      if (breaking) for (const dir of [-1,1]) {
        tile('splinter', x+dir*(8+age*32), y-38*Math.sin(Math.PI*age)+dir*9, 1-age, dir, dir*age*3);
      }
    }
  }
  function thorns(gates, layers, centre) {
    for (const side of sides) {
      const gate = gates[side];
      if (!gate) continue;
      if (layers[side] > 0) {
        if (!walls.has(side)) walls.set(side,clock);
        hedge(gate,centre,side,clock-walls.get(side));
      } else if (walls.delete(side)) react('break', gate, .52, { centre, side });
    }
  }
  function observe(event, state) {
    if (!ready()) return false;
    if (event.type === 'HAZARD_TRIGGERED') {
      react('snag', event, .58, { body: event.side === 'player' ? state.player : state.rivals.find(b => b.active) });
      return true;
    }
    if (event.type === 'SURFACE_REACT') {
      for (const {patch} of tracks.values()) if (patch.kind === event.fromKind && patch.x === event.x && patch.y === event.y) {
        const act = PATCH_REACTIONS[event.kind];
        if (!act) return false; // not drawn here: the scene's own burst answers the hit
        react(act, patch, .62, { reach: event.radius ?? patch.radius });
        return true;
      }
    }
    return false;
  }
  function drawReactions() {
    for (let i=reactions.length-1; i>=0; i--) {
      const e = reactions[i], age = (clock-e.start)/e.duration;
      if (age >= 1) { reactions.splice(i,1); continue; }
      const p = reducedMotion ? .38 : age;
      const a = 1-p**2, x = e.body?.x ?? e.x, y = e.body?.y ?? e.y;
      switch (e.kind) {
        case 'break': hedge(e,e.centre,e.side,p,true); break;
        case 'char':
          put('mud-bed', 0, x, y-12, e.radius/34, e.radius/11, .74*a, 0x594645);
          put('coal-scar', .54, x, y, 3.8, 3.8, a, 0x614443);
          break;
        case 'ignite':
          // The fire reaches as far as it burns: one column, and a ring of smaller ones at the edge of the blast.
          for (let j=0; j<6; j++) {
            const angle = j*TAU/6 + .5, q = unit((p-.05*(j%3))/.85), out = (e.reach-30)*ease(.45+p);
            if (q > 0) put('vent1', q, x+Math.cos(angle)*out, y+Math.sin(angle)*out+18, 1.24, 1.24, a);
          }
          put('vent1', p, x, y+26, 2.3, 2.3, a);
          break;
        case 'sprout':
          // Watered: shoots push out to the new edge.
          for (let j=0; j<9; j++) {
            const angle = j*TAU/9 + .2, out = (e.reach-16)*(.62+.38*ease(p*1.6)), tall = ease((p-.04*(j%3))*3);
            put('leaf-crown', frac(p*2+j*.13), x+Math.cos(angle)*out, y+Math.sin(angle)*out+8, 1.15, 1.25*tall, a, 0xc8ff8e, j%2 ? -1 : 1);
          }
          put('spores', p, x, y-30-26*p, 1.5, 1.5, a);
          break;
        case 'shred':
          // Cut: leaves and splinters fly to the edge of the patch.
          for (let j=0; j<10; j++) {
            const angle = j*TAU/10 + .3, out = e.reach*ease(p*1.3)*(j%2 ? .95 : .66), dir = j%2 ? -1 : 1;
            const px = x+Math.cos(angle)*out, py = y+Math.sin(angle)*out-40*Math.sin(p*Math.PI);
            if (j%2) tile('splinter', px, py, a, dir, dir*p*5, 'top');
            else put('leaf-crown', frac(p*2+j*.2), px, py, .8, .8, a, 0xc8ff8e, dir, dir*p*4, 'top');
          }
          break;
        case 'sink': (e.patch.kind === 'MUD_PATCH' ? mud : vines)(e.patch, 1, 1-ease(p)); break;
        case 'print':
        case 'splash':
          tile('heel', x, y, a);
          if (e.kind === 'splash') for (const flip of [-1,1]) {
            tile('muck', x+flip*(10+21*ease(p)), y+6, a, flip);
            tile('drop', x+flip*(14+28*ease(p)), y-34*Math.sin(p*Math.PI), a, flip, flip*p, 'top');
            tile('drop', x+flip*(9+39*ease(p)), y-15*Math.sin(p*Math.PI), a, flip, flip*p, 'top');
          }
          break;
        case 'snag':
          tile('snare', x, y-14*Math.sin(Math.PI*p), a, 1, 0, 'top');
          if (p>.44) for (const flip of [-1,1]) tile('splinter', x+flip*52*p, y-12, a, flip, flip*p);
          break;
        case 'bind': {
          const stretch = 1.6+.85*Math.sin(Math.PI*p);
          put('coil-back', p, x, y-12, stretch, 1.6, a, 0xb9ff85);
          put('coil-front', p, x, y-10, stretch, 1.4, a, 0xb9ff85, 1, 0, 'top');
          break;
        }
        default: claim(e,p,a);
      }
    }
  }

  const rims = {
    BLOOM: 0xfffda8, TIDE: 0x88ffff, VENT: 0xffda69, UPDRAFT: 0xafffff,
    RECHARGE: 0xffed5c, ECHO: 0xe4aaff, SUPER_CORE: 0xffee89
  };
  function supports(kind) { return ready() && Object.hasOwn(rims, kind); }
  function zone(kind, z, phase, spent, channel, rivalChannel, remaining = 2.5) {
    if (!supports(kind)) return false;
    const { x, y, radius:r } = z;
    const active = phase === 'ACTIVE', t = time + (z.id ?? 0)*.31;
    const a = spent ? .35 : active ? 1 : .66, pulse = wave(t*.83);
    const size = active ? 1 : .58;
    switch (kind) {
      case 'BLOOM':
        for (let i=0; i<6; i++) {
          const angle = i*TAU/6+.18;
          const px = x+Math.cos(angle)*r*.76, py = y+Math.sin(angle)*r*.76;
          put('leaf-crown', frac(t*.6+i*.23), px, py+9, 1, .95, a);
          if (active && i%2 === 0) put('flower', frac(t+i*.36), px, py-4, .6, .6, a, i ? 0xffe49f : 0xffffff);
        }
        put('leaf-crown', frac(t*.77), x, y+23, 1.83, 1.55, a);
        if (active) {
          put('flower', frac(t*.85), x, y-7, 1.26+.12*pulse, 1.26+.12*pulse, a);
          put('heart', frac(t), x, y-39-5*wave(t), .7, .7, a);
        } else put('bud-core', frac(t), x, y, .95, .95, a);
        break;
      case 'TIDE':
        put('undertow', frac(t), x, y, size*2*r/112, size*2*r/45, a*.87);
        if (active) put('crown', frac(t*1.4), x, y+18, 1, .94+.28*pulse, a);
        put('globule', frac(t), x, y-(active ? 30+12*pulse : 0), 1, 1, a);
        break;
      case 'VENT':
        tile('wellspring', x, y, a);
        if (active) tile('surge', x, y-5, a, 1, 0, 'under', frac(t*1.9));
        for (let i=0; i<3; i++) {
          const v = frac(t*.51+i/3);
          tile('mist', x+(i-1)*22+4*Math.sin(TAU*v), y-13-v*36, a*.75*wave(v), i%2?-1:1);
          if (active) tile('pearl', x+(i-1)*19+4*Math.sin(TAU*v), y+9-v*54, a*unit(5*v)*unit(6*(1-v)));
        }
        break;
      case 'UPDRAFT': {
        if (active) put('rear-ribbons-loop', frac(t), x, y+42, 1.15, 1.08, a);
        put('snow-star', frac(t), x, y-24*size*pulse, 1.27, 1.27, a);
        if (active) put('front-ribbons-loop', frac(t), x, y+42, 1.15, 1.08, a);
        break;
      }
      case 'RECHARGE':
        for (let i=0; i<4; i+=active ? 1 : 2) {
          const angle = i*TAU/4+.45;
          put('coil-wake', frac(t*1.45+i*.23), x+Math.cos(angle)*31, y+Math.sin(angle)*31, 1.36, 1.82, a, 0xffffff, 1, angle+Math.PI);
        }
        if (active) put('charge-flecks', frac(t*1.4), x, y, 1.88, 1.84, a);
        put('split-core', frac(t), x, y, size*2.55, size*2.55, a, 0xffffff, 1, -1.12);
        break;
      case 'ECHO':
        put('basalt-core', frac(t*.72), x, y+6, .82*size, .82*size, a);
        put('lens', frac(t), x, y-6, 1.2*size, 1.32*size, a, 0xffaaff);
        if (active) for (const flip of [-1,1]) {
          put('pulse', frac(t), x+flip*(39+7*pulse), y, .9, 1.45, a, 0xf4adff, flip);
        }
        break;
      case 'SUPER_CORE':
        put('seal', frac(t), x, y, 2.92, 3.38, a);
        if (active) put('sun-crown', frac(t), x, y, 2.63, 2.63, a);
        put('facet', frac(t), x, y-10*pulse, 1.66*size, 1.66*size, a);
        if (active) put('nova-star', frac(t), x, y-10*pulse, 1.43, 1.43, a);
        break;
    }
    // Last on this layer so that the centrepiece cannot interrupt the circumference.
    tile('edge-'+kind, x, y, spent ? .28 : 1, 1, 0, 'under', 0, active ? 0xffffff : 0x878ba4);
    if (!active) {
      const turn = reducedMotion ? .25 : unit(1-remaining/2.5);
      for (let j=0; j<5; j++) {
        const angle = (turn-j*.021)*TAU-Math.PI/2;
        tile('guide', x+(r-5)*Math.cos(angle), y+(r-5)*Math.sin(angle), 1-j*.21, 1, 0, 'under', 0, j?rims[kind]:0xffffff);
      }
    }
    progress(z,channel,kind === 'SUPER_CORE' ? .65 : .7,0xffffff);
    progress(z,rivalChannel,.7,0xff7777);
    return true;
  }

  function progress(z, seconds, duration, tint) {
    if (!(seconds>0)) return;
    const count = Math.ceil(10 * unit(seconds/duration));
    for (let i=0; i<count; i++) {
      const angle = i*TAU/10-Math.PI/2, r = z.radius+(tint === 0xffffff ? 5 : 14);
      tile('guide', z.x+r*Math.cos(angle), z.y+r*Math.sin(angle), 1, 1, 0, 'under', 0, tint);
    }
  }
  function pickup(event, state) {
    if (!supports(event.kind)) return false;
    const body = event.team === 1 ? state.rivals.find(b => b.active) : state.player;
    react(event.kind, event, .64, {body});
    return true;
  }
  function claim(e,p,a) {
    const u = ease(p), x = e.x + ((e.body?.x ?? e.x)-e.x)*u;
    const y = e.y + ((e.body?.y ?? e.y)-e.y)*u;
    const lift = y-24-u*76;
    switch (e.kind) {
      case 'BLOOM':
        put('heart', p, x, lift, 1.25, 1.25, a);
        for (const flip of [-1,1]) put('petal',p,x+flip*45*Math.sin(p*Math.PI),y-u*64,1.5,1.5,a,0xffffff,flip);
        break;
      case 'TIDE':
        put('crown', p, x, y+12, 1, 1.1, a);
        break;
      case 'VENT': {
        const dir = e.body?.facing < 0 ? -1 : 1;
        for (let i=-1; i<=1; i++) {
          const q = ease(p/.78);
          tile('pearl', x+i*26*(1-q), y-6-27*q-25*Math.sin(p*Math.PI), a*(1-p**3), 1, 0, 'top');
        }
        tile('dash', x+dir*(76*u-39), y+3, a, dir);
        tile('boost', x+dir*(12+50*u), y-11, a, dir, 0, 'top');
        break;
      }
      case 'RECHARGE':
        put('charge-flecks', p, x, y-u*72, 1.7, 2.1, a, 0xffffff, 1, 0, 'top');
        break;
      case 'ECHO':
        for (const flip of [-1,1]) put('pulse', p, x+flip*(22+45*u), y-40, 1.1, 1.7, a, 0xf1aaff, flip);
        break;
      case 'SUPER_CORE':
        tile('edge-SUPER_CORE', e.x, e.y, 1-u);
        put('sun-crown', p, x, lift, 1.8, 1.8, a);
        put('nova-star', p, x, lift, 1.75, 1.75, a);
        break;
    }
  }
  function weather(kind, viewport, view) {
    if (!ready() || !view || !['SUN','RAIN','HAIL','SAND'].includes(kind)) return false;
    const {width:w,height:h} = viewport;
    // Sprites live behind marks and actors. Undo the camera for screen-sized weather.
    const native = kind === 'SUN' || kind === 'HAIL';
    const zoom = native ? view.zoom : 1;
    sky.scale?.set(1/zoom);
    sky.position?.set(native ? -view.x/zoom : 0, native ? -view.y/zoom : 0);
    if (native) return skyTiles(kind, w, h);
    const count = kind === 'RAIN' ? (rich ? 36 : 24) : (rich ? 29 : 21);
    const size = 1/view.zoom;
    for (let i=0; i<count; i++) {
      const speed = .45+seeded(i,6)*.34;
      const p = frac(time*speed*(kind === 'RAIN' ? 3 : 1)+seeded(i,3));
      const x = (seeded(i,7)*w-view.x)*size, y = ((.18+.85*seeded(i,9))*h-view.y)*size;
      const alpha = wave(p);
      if (kind === 'SAND') {
        const sx = ((w+144)*p-72-view.x)*size;
        const sy = y+Math.sin(TAU*p)*16*size;
        if (i%3) put('salt-dust', p, sx, sy, .75*size, .6*size, alpha*.76, 0xffe2a5, 1, .14, 'sky');
        else put('sand-spiral', p, sx, sy, 1.42*size, 1.12*size, alpha*.86, 0xffea94, 1, 0, 'sky');
      } else {
        const fall = unit(p/.81);
        const dy = h*(.26+.48*seeded(i,2))*(1-fall*fall);
        if (p < .81) put('rain', p, x+dy*.28*size, y-dy*size, size*1.48, size*1.48, .88, 0xffffff, 1, 0, 'sky');
        else put('impact-spray', (p-.81)/.19, x, y, size*.57, size*.57, .8, 0xffffff, 1, 0, 'sky');
      }
    }
    return true;
  }

  function skyTiles(kind, w, h) {
    const draw = (name, x, y, a, turn = 0) => tile(name, x, y, a, 1, turn, 'sky');
    if (kind === 'SUN') {
      for (let i=0; i<Math.ceil(w/154)+1; i++) {
        const x = 40+i*154+26*Math.sin(time*.48+i*.75);
        draw('sunshaft', x, 0, .75+.19*wave(time*.2+i*.36));
        if (i%2) draw('sunshaft', x+64, -50, .58);
      }
      for (let i=0; i<(rich?32:24); i++) {
        const p = frac(time*(.33+seeded(i,6)*.31)+seeded(i,3));
        const x = seeded(i,7)*w+Math.sin(p*TAU)*6, y = (.28+.75*seeded(i,9))*h;
        if (i%3) draw('sunseed', x, y-48*p, wave(p));
        else {
          draw('mirage', x, y-p*24, wave(p));
          draw('mirage', x+10, y+6-p*29, wave(p)*.85);
        }
      }
    } else {
      for (let i=0; i<(rich?32:24); i++) {
        const p = frac(time*(.66+.26*seeded(i,6))+seeded(i,3));
        const x = (.03+.92*seeded(i,7))*w, y = (.28+.69*seeded(i,9))*h;
        const dy = (y+28)*(1-unit(p/.51)**2);
        const bounce = unit((p-.51)/.18);
        if (p>.32 && p<.72) draw('hail-shade', x, y+5, unit((p-.32)*5));
        if (p<.69) {
          const stone = i%3===0 ? 'hail-l' : i%3===1 ? 'hail-m' : 'hail-s';
          draw(stone, x+dy*.17-bounce*10, y-dy-5-21*Math.sin(bounce*Math.PI), 1, p*3);
        } else {
          const t = (p-.69)/.31;
          draw('frost', x-10, y+3, 1-t*t);
          for (let k=-1; k<=1; k++) draw('chip', x-10+k*(3+ease(t)*17), y-(k?12:20)*Math.sin(t*Math.PI), 1-t, k*t*4);
        }
      }
    }
    return true;
  }

  function dispose() {
    parts.dispose();
    tracks.clear();
    walls.clear();
    reactions.length = 0;
  }
  return { ready, begin, patches, thorns, zone, supports, pickup, weather, observe, drawReactions, dispose,
    owns: patch => tracks.has(patch.id) };
}
