// The 3v3 field shows what hit it: broken, burnt, frozen and wet ground, holes, and chips of its own material.
//
// Display only. It reads the simulation's events and surfaces and never decides anything. The scene's one ticker
// drives it; every sprite is pooled. The four looks are painted per field by the same maker as the field itself
// (one sheet, 2 x 2: broken, burnt / frozen, wet) and are shown through one small mask in a single draw call.

import { groundRuleOf } from './dataArenaGroundMoves.js';
import { castTurn } from './dataArenaMoveVariants.js';

/** What the sheet covers, in the field picture's own pixels (the fighting range and 64 px round it). */
export const GROUND_BOX = Object.freeze({ x: -112, y: 52, width: 1888, height: 1208 });
export const GROUND_CHANNELS = Object.freeze({ broken: 0, burnt: 1, frozen: 2, wet: 3 });
const TEXEL = 12, MAX_STAMPS = 56, MAX_HOLES = 6, MAX_CHIPS = 56, MAX_LIFTED = 20, MAX_RINGS = 26;
/** Fire dries and melts, water and ice put out. */
const DRIVES_OUT = Object.freeze({ burnt: ['frozen', 'wet'], frozen: ['burnt'], wet: ['burnt'], broken: ['frozen'] });
/** Seconds a mark stays, then the seconds it needs to heal from its edge inward. */
const STAY = Object.freeze({ broken: [1.1, 1.2], burnt: [1.1, 1.4], frozen: [3, 3.5], wet: [0.6, 1.4] });
/** Seconds until a mark has run out from the point of the blow to its full size: cracks shoot, water splashes, fire and frost creep. */
const SPREAD = Object.freeze({ broken: 0.22, wet: 0.26, burnt: 0.36, frozen: 0.42 });
/** What passes leaves less than what lands. */
const TRAIL = Object.freeze({ stay: 0.6, heal: 1 }), STAY_ARC = Object.freeze({ stay: 0.8, heal: 1.2 });
const WHIRL = Object.freeze({ stay: 0.6, heal: 0.9 }), WHIRL_WET = Object.freeze({ stay: 0.25, heal: 0.7 });
const PATCH_LOOK = Object.freeze({ WATER_PUDDLE: 'wet', ELECTRIFIED_WATER: 'wet', ICE_PATCH: 'frozen', FIRE_PATCH: 'burnt' });
const ELEMENT_LOOK = Object.freeze({ FIRE: 'burnt', SUN: 'burnt', THUNDER: 'burnt', ICE: 'frozen', WATER: 'wet', EARTH: 'broken', METAL: 'broken' });
/** Blows that break the ground: radius in px, chips thrown, and the hole they leave (0 dug in, 1 burst out, 2 dent). */
const BLOWS = Object.freeze({
  LEAP_SLAM_HIT: [100, 14, 2], GRAB_SLAM_HIT: [82, 12, 2], TK_SLAM_HIT: [86, 12, 2], GROUND_WAVE_LAND: [70, 8, null],
  WALL_SLAM: [54, 6, null], GROUND_SPIKE_ERUPT: [46, 5, null], BURROW_START: [42, 9, 0], BURROW_ERUPT: [62, 18, 1]
});

/** What an event does to the ground: its look and size, chips and hole (null = nothing). Pure, so it can be tested without a stage. */
export function groundBlow(event, elementOf = () => null) {
  if (!event || !Number.isFinite(event.x) || !Number.isFinite(event.y)) return null;
  const at = { x: event.x, y: event.y }, blow = BLOWS[event.type], rule = groundRuleOf(event.moveId);
  if (rule !== undefined) {                                                // a 3v3 move: the table decides, not the engine's kind
    const part = event.type === 'CAST_RELEASE' ? (event.burstIndex > 0 ? null : rule?.cast) : ['MOVE_CONTACT', 'SKILL_HIT', 'ZONE_BURST'].includes(event.type) ? rule?.hit : null;
    return part ? { ...at, look: part.look, r: part.r, ...(part.life ? { life: part.life } : {}), ...(part.shape ? { shape: part.shape } : {}), chips: event.final === false ? Math.ceil((part.chips ?? 0) / 2) : part.chips ?? 0, hole: event.final === false ? null : part.hole ?? null, angle: event.angle ?? null } : null;
  }
  if (blow) return { ...at, look: 'broken', r: blow[0], chips: blow[1], hole: blow[2], angle: event.angle ?? null };
  if (event.type === 'SHOCKWAVE_START') return { ...at, look: 'broken', r: Math.min(150, (event.maxRadius ?? 180) * 0.6), chips: 16, hole: 2, angle: null };
  if (event.type === 'NOVA' || event.type === 'ZONE_BURST') {
    const look = ELEMENT_LOOK[elementOf(event.moveId)];
    return look ? { ...at, look, r: Math.min(150, Math.max(48, (event.radius ?? 90) * 0.8)), chips: 10, hole: null, angle: null } : null;
  }
  if (event.type === 'SKILL_HIT') {
    const look = ELEMENT_LOOK[elementOf(event.moveId)];
    return look ? { ...at, look, r: look === 'broken' ? 34 : 42, chips: 4, hole: null, angle: null } : null;
  }
  return null;
}

/** From a point to a mark: a circle's middle, or the line a trail or beam was drawn along. */
function away(s, x, y, squash = 1) {
  const dx = s.x2 - s.x, dy = (s.y2 - s.y) / squash, px = x - s.x, py = (y - s.y) / squash, n = dx * dx + dy * dy, t = n ? Math.min(1, Math.max(0, (px * dx + py * dy) / n)) : 0;
  return Math.hypot(px - dx * t, py - dy * t);
}

/** The line a mark is laid along: from, to and half its thickness, in shares of its radius. Together they never reach past the radius. */
const LAID = Object.freeze({ streak: [-0.24, 0.42, 0.56], band: [-0.6, 0.6, 0.4], slash: [-0.62, 0.62, 0.34], swirl: [-0.45, 0.45, 0.36] });
/** Where the outline draws in (0..amount) at this angle: every mark has an edge of its own, a blast throws rays. */
function drawnIn(s, x, y) {
  if (!s.edge) return 1;
  const a = Math.atan2((y - s.y) / 0.79, x - s.x), k = s.shape === 'rays' ? 6 : 2;
  return 1 - s.edge * (0.5 + 0.25 * Math.sin(a * k + s.seed) + 0.15 * Math.sin(a * (k + 2) + s.seed * 1.7) + 0.1 * Math.sin(a * (2 * k + 1) + s.seed * 2.3));
}

/** The marks themselves: circles and lines that grow in, stay, and heal; one byte per channel and texel. No drawing here. */
export function createGroundMarkField({ box = GROUND_BOX, texel = TEXEL, max = MAX_STAMPS, instant = false } = {}) {
  const cols = Math.ceil(box.width / texel), rows = Math.ceil(box.height / texel);
  const data = new Uint8Array(cols * rows * 4), stamps = [], byPatch = new Map();
  let dirty = true, growing = false;
  function level(s, now) {
    const over = now - s.until;
    return over <= 0 ? 1 : Math.max(0, 1 - over / s.heal);
  }
  /** How far the mark has run out by now (share of its radius): fast at first, then it settles. A line grows by being drawn on. */
  function front(s, now) { const t = s.line || s.shape === 'swath' ? 1 : Math.min(1, (now - s.born) / SPREAD[s.look]); return 0.22 + 0.78 * (1 - (1 - t) ** 3); }
  function release(s, now, heal) { if (s.until > now || s.heal > heal) { s.until = Math.min(s.until, now); s.heal = Math.min(s.heal, heal); } }
  function drive(look, x, y, r, now) { for (const s of stamps) if (DRIVES_OUT[look].includes(s.look) && away(s, x, y) < r + s.r * 0.35) release(s, now, 0.7); }
  /** Draws a line on: straight on it grows one mark, at a bend it starts the next. Returns the mark to go on with. */
  function draw(s, look, x, y, x2, y2, r, now, { stay = STAY[look][0], heal = STAY[look][1] } = {}) {
    const bend = !s || !stamps.includes(s) || s.look !== look || Math.abs((x2 - s.x) * (s.y2 - s.y) - (y2 - s.y) * (s.x2 - s.x)) > r * 0.5 * Math.hypot(s.x2 - s.x, s.y2 - s.y) || (x2 - s.x2) * (s.x2 - s.x) + (y2 - s.y2) * (s.y2 - s.y) < -1;
    if (bend) {
      if (stamps.length >= max) stamps.splice(stamps.reduce((a, o, i) => o.until < stamps[a].until ? i : a, 0), 1);
      s = { look, x, y, x2: x, y2: y, r, born: now, until: 0, heal, patch: null, line: true };
      stamps.push(s);
    }
    drive(look, x2, y2, r, now);
    s.x2 = x2; s.y2 = y2; s.until = now + stay; dirty = true;
    return s;
  }
  /** `shape` and `angle` say how the move came down: a streak along its flight, a band across it, crossing cuts, an arc, rays; none = round. */
  function add(look, x, y, r, now, { stay = STAY[look][0], heal = STAY[look][1], shape = null, angle = null, from = null } = {}) {
    if (x < box.x - r || y < box.y - r || x > box.x + box.width + r || y > box.y + box.height + r) return null;
    drive(look, x, y, r, now);
    // The same blow on the same spot renews the mark instead of piling up.
    let s = stamps.find(o => o.look === look && !o.patch && !o.line && o.shape === shape && Math.hypot(o.at[0] - x, o.at[1] - y) < Math.min(o.size, r) * 0.45 && !from && (shape !== 'slash' || Math.abs(Math.sin(o.angle - angle)) < 0.3));
    if (s) { if (!LAID[shape]) s.r = s.size = Math.max(s.r, r); s.until = Math.max(s.until, now + stay); s.heal = heal; }
    else {
      if (stamps.length >= max) stamps.splice(stamps.reduce((a, o, i) => o.until < stamps[a].until ? i : a, 0), 1);
      const laid = angle == null ? null : LAID[shape], turn = shape === 'band' || shape === 'swirl' ? angle + Math.PI / 2 : angle, cx = laid ? Math.cos(turn) * r : 0, cy = laid ? Math.sin(turn) * r * 0.79 : 0;
      s = { look, x: x + cx * (laid?.[0] ?? 0), y: y + cy * (laid?.[0] ?? 0), x2: x + cx * (laid?.[1] ?? 0), y2: y + cy * (laid?.[1] ?? 0), r: laid ? r * laid[2] : r, born: now, until: now + stay, heal, patch: null, line: false,
        shape, angle, at: [x, y], size: r, seed: (x * 0.13 + y * 0.17 + now * 3) % 6.283, edge: laid ? 0 : shape === 'rays' ? 0.55 : 0.26 };
      if (from) { s.x = from[0]; s.y = from[1]; s.edge = 0; }                 // washed over all the way from there to here
      stamps.push(s);
    }
    dirty = true;
    return s;
  }
  return {
    cols, rows, data, add, draw,
    /** The simulation's own surfaces (puddles, ice, burning ground): a mark as long as they lie there, then its trace. */
    follow(patches, now) {
      const seen = new Set();
      for (const p of patches ?? []) {
        const look = PATCH_LOOK[p.kind];
        if (p.done || !look) continue;
        seen.add(p.id);
        let s = byPatch.get(p.id);
        if (s && (s.look !== look || !stamps.includes(s))) { release(s, now, 0.8); s.patch = null; byPatch.delete(p.id); s = null; }
        if (!s) {
          s = add(look, p.x, p.y, p.radius, now);
          if (!s) continue;
          s.patch = p.id; s.edge = 0; byPatch.set(p.id, s);
        }
        if (s.x !== p.x || s.y !== p.y || s.r !== p.radius) dirty = true;
        s.x = s.x2 = p.x; s.y = s.y2 = p.y; s.r = p.radius; s.until = now + STAY[look][0] * 0.6;
      }
      for (const [id, s] of byPatch) if (!seen.has(id)) { s.patch = null; byPatch.delete(id); }
    },
    /** Writes the mask; false when nothing changed since the last time. */
    compose(now) {
      let moving = false; growing = false;
      for (let i = stamps.length - 1; i >= 0; i--) {
        const s = stamps[i];
        if (now >= s.until + s.heal) { stamps.splice(i, 1); if (s.patch != null) byPatch.delete(s.patch); dirty = true; }
        else if (now > s.until) moving = true;
        else if (!instant && !s.line && now - s.born < SPREAD[s.look] + 0.05) moving = growing = true;
      }
      if (!moving && !dirty) return false;
      dirty = moving; // one more pass after the last movement
      data.fill(0);
      for (const s of stamps) {
        // A line stays just above the shader's edge, so its noise breaks it into patches instead of a solid bar.
        const k = level(s, now) * (s.line ? 0.72 : 1), channel = GROUND_CHANNELS[s.look], size = s.r * (instant ? 1 : front(s, now)), reach = size * 1.3;
        const c0 = Math.max(0, Math.floor((Math.min(s.x, s.x2) - reach - box.x) / texel)), c1 = Math.min(cols - 1, Math.ceil((Math.max(s.x, s.x2) + reach - box.x) / texel));
        const r0 = Math.max(0, Math.floor((Math.min(s.y, s.y2) - reach * 0.8 - box.y) / texel)), r1 = Math.min(rows - 1, Math.ceil((Math.max(s.y, s.y2) + reach * 0.8 - box.y) / texel));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
          const px = box.x + (c + 0.5) * texel, py = box.y + (r + 0.5) * texel, d = away(s, px, py, 0.79) / (size * drawnIn(s, px, py)); // the camera looks down at 52 degrees
          const v = Math.min(1, Math.max(0, (1.3 - d) / 0.6)) * k * 255;
          const at = (r * cols + c) * 4 + channel;
          if (v > data[at]) data[at] = v;
        }
      }
      return true;
    },
    clear() { stamps.length = 0; byPatch.clear(); dirty = true; },
    get count() { return stamps.length; },
    /** A mark is running out right now: write the mask every frame instead of 20 times a second. */
    get growing() { return growing; },
    /** Which look lies at a point (the strongest), or null: chips and splashes take their colour from it. */
    lookAt(x, y) {
      const c = Math.floor((x - box.x) / texel), r = Math.floor((y - box.y) / texel);
      if (c < 0 || r < 0 || c >= cols || r >= rows) return null;
      let best = null, top = 127;
      for (const [look, channel] of Object.entries(GROUND_CHANNELS)) { const v = data[(r * cols + c) * 4 + channel]; if (v > top) { top = v; best = look; } }
      return best;
    }
  };
}

const VERTEX = `in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}`;
const FRAGMENT = `in vec2 vUV;
uniform sampler2D uSheet;
uniform sampler2D uMask;
uniform vec2 uSize;
uniform float uGlow;
uniform float uTime;
uniform vec2 uCrack;
uniform float uInWater;
uniform vec3 uDamp;
uniform vec4 uColor;
out vec4 finalColor;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec4 m = texture(uMask, vUV);
  if (max(max(m.r, m.g), max(m.b, m.a)) < 0.06) discard;
  vec2 p = vUV * uSize;
  float n = noise(p / 38.0) * 0.6 + noise(p / 13.0) * 0.4 - 0.5;
  vec4 v = m + n * 0.55 * step(0.06, m);
  vec4 w = smoothstep(0.46, 0.54, v);
  vec2 u = clamp(vUV, 0.002, 0.998) * 0.5;
  vec3 broken = texture(uSheet, u).rgb, burnt = texture(uSheet, u + vec2(0.5, 0.0)).rgb;
  vec3 frozen = texture(uSheet, u + vec2(0.0, 0.5)).rgb, wet = texture(uSheet, u + vec2(0.5, 0.5)).rgb;
  // Cracks run on past the broken middle; soot thins out; a dark damp edge lies round water; ice ends in white frost.
  float lum = dot(broken, vec3(0.3, 0.59, 0.11)); bool shines = uCrack.x > uCrack.y; // dark cracks, or ones that glow
  float crack = (shines ? smoothstep(uCrack.y, uCrack.x, lum) : 1.0 - smoothstep(uCrack.x, uCrack.y, lum)) * smoothstep(0.14, 0.40, v.r);
  if (shines) broken *= 1.0 + 0.35 * uGlow * smoothstep(uCrack.y, uCrack.x, lum);
  w.r = max(crack * 0.92, smoothstep(0.50, 0.66, v.r));
  w.g = smoothstep(0.16, 0.60, v.g) * 0.94;
  burnt += vec3(1.0, 0.55, 0.15) * max(burnt.r - burnt.b - 0.35, 0.0) * uGlow;
  burnt = mix(mix(vec3(0.13, 0.10, 0.09), vec3(0.93, 0.98, 0.97), uInWater), burnt, smoothstep(0.42, 0.62, v.g)); // on water and ice: steam, not soot
  frozen = mix(vec3(1.0), frozen, smoothstep(0.54, 0.66, v.b));
  // Water soaks in: the ground shows through in its own darker tone, with thin water standing in a few low spots. No rim.
  float damp = smoothstep(0.16, 0.66, v.a) * mix(0.44, 0.0, uInWater), low = noise(p / 27.0 + 7.3) * 0.7 + noise(p / 11.0) * 0.3;
  float film = smoothstep(0.55, 0.70, low + (v.a - 0.8) * 0.25) * smoothstep(0.46, 0.80, v.a), glint = 0.0;
  if (film > 0.01) glint = film * smoothstep(0.70, 0.84, noise(vec2(p.x / 19.0 + uTime * 0.25, p.y / 5.0 - uTime * 0.12))) * 0.55;
  film *= mix(0.20, 0.26, uInWater);
  vec3 c = vec3(0.0); float a = 0.0;
  c = mix(c, broken * 0.95, w.r); a = mix(a, 1.0, w.r);
  c = mix(c, uDamp, damp); a = mix(a, 1.0, damp);
  c = mix(c, mix(wet, vec3(0.66, 0.85, 0.94), 0.6), film); a = mix(a, 1.0, film);
  c = mix(c, vec3(0.94, 0.99, 1.0), glint); a = mix(a, 1.0, glint);
  c = mix(c, burnt, w.g); a = mix(a, 1.0, w.g);
  c = mix(c, frozen, w.b); a = mix(a, 1.0, w.b);
  finalColor = vec4(c, a) * uColor;
}`;

// Chips: small pieces drawn pixel by pixel (light, middle, dark), 4 world px each like the fighters' own pixels.
const CHIP_SHAPES = Object.freeze([
  ['.112.', '11222', '12223', '.233.'], ['.11.', '1122', '2233', '.33.'], ['112', '223', '.3.'], ['..11..', '.1122.', '112223', '.22233', '..333.'], ['12', '23']
]);

// The hole sheet: three rows (dug in, burst out, dent) of six pictures (0, 1 opening, 2 open, 3-5 filling up); the radius each row was modelled for.
const HOLE_STEPS = 6, HOLE_FILL = 0.34, HOLE_RADIUS = Object.freeze([58, 92, 100]);

/** Wet ground = the field's own darkest chip tone, deeper in colour. */
function dampTone(chips) {
  const hex = /^#([0-9a-f]{6})$/i.exec(chips?.[0]?.at(-1) ?? '')?.[1];
  return hex ? [0, 2, 4].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 1.6) : [0.12, 0.10, 0.10];
}

export function createDataArenaGroundMarks({ PIXI, renderer, layer, front, sheet, holes = null, chips = null, crack = [0.3, 0.42], soot = true, waterAt = null, elementOf, reducedMotion = false, toPicture = (x, y) => [x, y] }) {
  if (renderer?.type !== PIXI.RendererType?.WEBGL || !PIXI.Mesh || !PIXI.GlProgram || !PIXI.BufferImageSource || !sheet?.source) return null;
  const marks = createGroundMarkField({ instant: reducedMotion }), box = GROUND_BOX;
  const maskSource = new PIXI.BufferImageSource({ resource: marks.data, width: marks.cols, height: marks.rows, format: 'rgba8unorm', alphaMode: 'no-premultiply-alpha', scaleMode: 'linear' });
  const uniforms = new PIXI.UniformGroup({ uSize: { value: new Float32Array([box.width, box.height]), type: 'vec2<f32>' }, uGlow: { value: 0.4, type: 'f32' }, uTime: { value: 0, type: 'f32' }, uCrack: { value: new Float32Array(crack), type: 'vec2<f32>' }, uInWater: { value: soot ? 0 : 1, type: 'f32' }, uDamp: { value: new Float32Array(dampTone(chips)), type: 'vec3<f32>' } });
  const geometry = new PIXI.Geometry({
    attributes: { aPosition: [0, 0, box.width, 0, box.width, box.height, 0, box.height], aUV: [0, 0, 1, 0, 1, 1, 0, 1] }, indexBuffer: [0, 1, 2, 0, 2, 3]
  });
  const shader = new PIXI.Shader({
    glProgram: PIXI.GlProgram.from({ vertex: VERTEX, fragment: FRAGMENT, name: 'arena-ground-marks', preferredFragmentPrecision: 'highp' }),
    resources: { uSheet: sheet.source, uMask: maskSource, groundMarks: uniforms }
  });
  const mesh = new PIXI.Mesh({ geometry, shader, label: 'ground marks' });
  mesh.position.set(box.x, box.y); mesh.visible = false;
  layer.addChild(mesh);

  const holeLayer = new PIXI.Container({ label: 'ground holes' }), holeFrames = [], holeSprites = [];
  layer.addChild(holeLayer);
  if (holes?.texture) for (let kind = 0; kind < 3; kind++) {
    const w = holes.texture.width / HOLE_STEPS, h = holes.texture.height / 3;
    holeFrames.push(Array.from({ length: HOLE_STEPS }, (_, i) => new PIXI.Texture({ source: holes.texture.source, frame: new PIXI.Rectangle(i * w, kind * h, w, h) })));
  }
  function dig(kind, x, y, r, now) {
    if (!holeFrames[kind]) return;
    let h = holeSprites.find(o => !o.sprite.visible);
    if (!h && holeSprites.length < MAX_HOLES) { h = { sprite: new PIXI.Sprite(holeFrames[kind][0]) }; h.sprite.anchor.set(0.5); holeLayer.addChild(h.sprite); holeSprites.push(h); }
    h ??= holeSprites.reduce((a, o) => o.born < a.born ? o : a);
    // A dent (2) lies inside its cracks; a dug hole is as wide as the body that came through.
    h.kind = kind; h.size = Math.min(1.2, Math.max(0.42, r * (kind === 2 ? 0.8 : 1) / HOLE_RADIUS[kind])); h.sprite.position.set(x, y); h.sprite.visible = true; h.born = now; h.stay = kind === 2 ? 1 : 1.2; show(h, now);
  }

  /** The ground bulges, opens and lies open; later it fills up again from picture to picture. */
  function show(h, now) {
    const age = now - h.born, closing = age - h.stay, open = reducedMotion ? 2 : age < 0.07 ? 0 : age < 0.15 ? 1 : 2;
    const step = closing < 0 ? open : reducedMotion ? 2 : Math.min(HOLE_STEPS - 1, 3 + Math.floor(closing / HOLE_FILL)), fade = closing - (reducedMotion ? 0 : HOLE_FILL * 2.4);
    if (fade > 0.6) { h.sprite.visible = false; return; }
    h.sprite.texture = holeFrames[h.kind][step]; h.sprite.alpha = fade > 0 ? 1 - fade / 0.6 : 1;
    h.sprite.scale.set(h.size * (reducedMotion || age > 0.32 ? 1 : 1 + 0.07 * Math.sin(Math.min(1, age / 0.32) * Math.PI)));
  }

  // Water answers with rings instead of holes and cracks: from the blow, from what dives through it, and from every step.
  const ringLayer = waterAt && !reducedMotion ? new PIXI.Graphics({ label: 'water rings' }) : null, rings = [], wades = new Map();
  if (ringLayer) layer.addChild(ringLayer);
  function ripple(x, y, size, life = 0.8, alpha = 0.7, late = 0) {
    if (!ringLayer) return;
    if (rings.length >= MAX_RINGS) rings.shift();
    rings.push({ x, y, size, life, alpha, age: -late });
  }
  function drawRings(dt) {
    if (!ringLayer || !rings.length && !ringLayer.visible) return;
    ringLayer.clear(); ringLayer.visible = rings.length > 0;
    for (let i = rings.length - 1; i >= 0; i--) {
      const o = rings[i], t = (o.age += dt) / o.life;
      if (t >= 1) { rings.splice(i, 1); continue; }
      if (t < 0) continue;
      const wide = o.size * (0.2 + 0.8 * (1 - (1 - t) ** 2));
      ringLayer.ellipse(o.x, o.y, wide, wide * 0.79).stroke({ color: 0xffffff, alpha: o.alpha * (1 - t), width: o.size > 40 ? 5 - 2 * t : 3 });
    }
  }
  /** Feet in the water leave a ring every other step; a partner on the wing leaves none until it comes down. */
  function wade(b, rise) {
    const old = wades.get(b.id);
    if (rise > 4 && waterAt(b.x, b.y)) { wades.set(b.id, { x: Infinity, y: 0 }); return; }
    if (!waterAt(b.x, b.y) || b.air || b.airZ > 0) { wades.delete(b.id); return; }
    if (old && Math.hypot(b.x - old.x, b.y - old.y) < 34) return;
    wades.set(b.id, { x: b.x, y: b.y });
    if (old) ripple(...toPicture(b.x, b.y), 30, 0.75, 0.55);
  }

  // One small sheet holds every chip: the field's own ground, water, ice, embers.
  const chipFrames = {}, chipPool = [], liveChips = [];
  let chipSheet = null;
  if (chips?.length && globalThis.document?.createElement) {
    const sets = { ground: chips, wet: [['#ffffff', '#a6ecf0', '#3fa9cf']], frozen: [['#ffffff', '#b8e4f7', '#5fa8d6']], burnt: [['#ffe9a0', '#ff8a2a', '#a8320f'], ['#8b7d76', '#4a3f3b', '#241c1a']] };
    const rows = Object.entries(sets).flatMap(([look, tones]) => tones.map(tone => [look, tone])), canvas = document.createElement('canvas');
    canvas.width = CHIP_SHAPES.length * 28; canvas.height = rows.length * 24;
    const pen = canvas.getContext('2d'), frames = [];
    rows.forEach(([look, tone], r) => CHIP_SHAPES.forEach((shape, c) => {
      const w = Math.max(...shape.map(line => line.length));
      shape.forEach((line, y) => [...line].forEach((dot, x) => { if (dot !== '.') { pen.fillStyle = tone[Number(dot) - 1]; pen.fillRect(c * 28 + x * 4, r * 24 + y * 4, 4, 4); } }));
      frames.push([look, new PIXI.Rectangle(c * 28, r * 24, w * 4, shape.length * 4)]);
    }));
    chipSheet = PIXI.Texture.from(canvas, true);
    chipSheet.source.scaleMode = 'nearest';
    for (const [look, frame] of frames) (chipFrames[look] ??= []).push(new PIXI.Texture({ source: chipSheet.source, frame }));
  }
  function takeChip(kind) {
    const frames = chipFrames[kind] ?? chipFrames.ground, sprite = chipPool.pop() ?? new PIXI.Sprite(frames[0]);
    sprite.texture = frames[Math.floor(Math.random() * frames.length)]; sprite.anchor.set(0.5); sprite.visible = true; sprite.alpha = 1; sprite.rotation = 0;
    front.addChild(sprite);
    return sprite;
  }
  function throwChips(count, x, y, r, angle, kind = 'ground') {
    if (!chipSheet || reducedMotion) return;
    for (let i = 0; i < count && liveChips.length < MAX_CHIPS; i++) {
      const a = angle == null || i % 3 === 0 ? Math.random() * Math.PI * 2 : angle + (Math.random() - 0.5) * 1.6, speed = 60 + Math.random() * 190, from = r * (0.15 + Math.random() * 0.4);
      liveChips.push({ sprite: takeChip(kind), x: x + Math.cos(a) * from, y: y + Math.sin(a) * from * 0.79, z: 4, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * 0.79, vz: 210 + Math.random() * 260, turn: 0, age: 0, rest: 0.5 + Math.random() * 0.7, storm: null });
    }
  }
  /** What flies up where the ground is hit: the state that lies there, or the field's own material. */
  const materialAt = (px, py, look) => look === 'wet' || look === 'frozen' || look === 'burnt' ? look : ['wet', 'frozen'].includes(marks.lookAt(px, py)) ? marks.lookAt(px, py) : 'ground';

  let now = 0, last = null, wait = 0;
  const trails = new Map(), arcs = new Map(), storms = new Map(), dug = new Map();
  /** One hole per move and place, however many hits it reports. */
  function firstOf(event, role) {
    const id = event.actionId ?? null;
    if (id == null) return true;
    const key = `${id}:${role}`;
    if (dug.has(key)) return false;
    dug.set(key, now);
    if (dug.size > 40) dug.delete(dug.keys().next().value);
    return true;
  }
  let cuts = 0;
  const whirls = new Map();
  /** An angle on the field, as it lies in the picture. */
  function turned(x, y, angle) {
    if (angle == null) return null;
    const a = toPicture(x, y), b = toPicture(x + Math.cos(angle) * 10, y + Math.sin(angle) * 10);
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  /** A jet wets the spot where it comes down: on a body, or at the end of its reach. Turned while it sprays, it draws that way over the ground. */
  function spray(beam, part) {
    if (!(beam.len > 30) || !beam.o) return;
    const key = `t${beam.id}`, old = trails.get(key) ?? { len: 0, chip: 0 }, x = beam.contact?.x ?? beam.o.x + beam.dirX * beam.len, y = beam.contact?.y ?? beam.o.y + beam.dirY * beam.len;
    const down = Boolean(beam.contact) || beam.len - old.len < 4;            // still shooting out: nothing has come down yet
    old.len = beam.len; old.seen = now; trails.set(key, old);
    if (!down) return;
    const [px, py] = toPicture(x, y);
    marks.add(part.look, px, py, part.r, now, { ...part.life, shape: 'streak', angle: turned(x, y, Math.atan2(beam.dirY, beam.dirX)) });
    if (++old.chip % 3 === 0) throwChips(1, x, y, part.r, Math.atan2(beam.dirY, beam.dirX), part.look);
  }
  /** A ray that is swung in the picture (see SWUNG): while the shot flies, its end comes in from below; then it swings on past the target. */
  function swing(p, part, foe) {
    const key = `a${p.id ?? p.actionId}`;
    let o = arcs.get(key);
    if (!o) {
      const aim = Math.atan2(p.vy ?? 0, p.vx ?? 1);
      o = { part, x: p.x, y: p.y, aim, side: Math.cos(aim) >= 0 ? 1 : -1, far: foe ? Math.max(60, Math.hypot(foe.x - p.x, foe.y - p.y)) : 235, born: now, after: 0, tip: null, mark: null };
      if (foe) o.aim = Math.atan2(foe.y - p.y, foe.x - p.x);
      arcs.set(key, o);
    }
    o.seen = now;
    const f = Math.min(1, Math.hypot(p.x - o.x, p.y - o.y) / o.far);
    burn(o, o.aim + o.side * part.lead * (1 - f), o.far); // the arc in front, not the ray shooting out
  }
  function burn(o, angle, reach) {
    const off = angle - o.aim, lie = o.aim + Math.atan2(Math.sin(off) * 0.79, Math.cos(off)), long = reach * Math.hypot(Math.cos(off), Math.sin(off) * 0.79); // the ground is seen from above at 52 degrees
    const x = o.x + Math.cos(lie) * long, y = o.y + Math.sin(lie) * long, b = toPicture(x, y), a = o.tip;
    if (a && Math.hypot(b[0] - a[0], b[1] - a[1]) < 6) return;
    if (a) { o.mark = marks.draw(o.mark, o.part.look, a[0], a[1], b[0], b[1], o.part.r, now, STAY_ARC); throwChips(1, x, y, o.part.r, angle, o.part.look); }
    o.tip = b;
  }
  /** The shot has landed or run out: the second half of the swing, on its own clock. */
  function swingOn() {
    for (const [key, o] of arcs) {
      if (now - o.seen < 0.06) continue;
      o.landed ??= now;
      const left = Math.max(0.12, o.part.seconds - (o.landed - o.born)), u = Math.min(1, (now - o.landed) / left);
      burn(o, o.aim - o.side * o.part.sweep * u, o.far);
      if (u >= 1) arcs.delete(key);
    }
  }
  /** A wave wets the line it stands on and runs on. */
  function wash(key, body, part) {
    const old = trails.get(key) ?? { x: body.x, y: body.y }, far = Math.hypot(body.x - old.x, body.y - old.y);
    old.seen = now; trails.set(key, old);
    if (far < 16) return;
    const from = toPicture(old.x, old.y);
    old.x = body.x; old.y = body.y;
    if (far > 420) return;                                                   // a jump, not a path
    marks.add(part.look, ...toPicture(body.x, body.y), part.r, now, { ...part.life, shape: 'swath', from });
  }
  /** A whirl draws round and round on the ground under it. */
  function whirl(m, part) {
    const wide = Math.min(100, Math.max(40, part.r)), a = now * 7, x = m.x + Math.cos(a) * wide, y = m.y + Math.sin(a) * wide * 0.79, b = toPicture(x, y);
    const old = whirls.get(m.moveId);
    if (old && Math.hypot(b[0] - old.tip[0], b[1] - old.tip[1]) < wide * 0.7 && now - old.at < 0.3) return;   // long pieces: a ring takes few marks
    const on = old && now - old.at < 0.3 && Math.hypot(b[0] - old.tip[0], b[1] - old.tip[1]) < wide * 1.6;
    // A fresh piece every step: the ring heals behind the whirl while it is still being drawn in front.
    if (on) marks.draw(null, part.look, old.tip[0], old.tip[1], b[0], b[1], Math.max(10, wide * 0.2), now, part.look === 'wet' ? WHIRL_WET : WHIRL);
    whirls.set(m.moveId, { at: now, tip: b });
  }
  /** A body or a shot leaves a line behind it. */
  function follow(key, body, part, digging) {
    const [px, py] = toPicture(body.x, body.y), old = trails.get(key) ?? { x: px, y: py, mark: null, chip: 0 };
    old.seen = now; trails.set(key, old);
    const far = Math.hypot(px - old.x, py - old.y), wet = part.look === 'broken' && waterAt?.(body.x, body.y);
    if (far < (wet ? part.r : part.r * 0.35)) return;
    if (far > 420) { old.x = px; old.y = py; old.mark = null; return; }    // a jump, not a path
    if (wet) { old.mark = null; ripple(px, py, part.r * 1.2, 0.7, 0.7); } else old.mark = marks.draw(old.mark, part.look, old.x, old.y, px, py, part.r, now, TRAIL);
    old.x = px; old.y = py; old.chip += far;
    if (old.chip > part.r) { old.chip = 0; throwChips(digging ? 3 : 1, body.x, body.y, part.r, null, wet ? 'wet' : materialAt(px, py, part.look)); }
  }
  /** A beam marks the ground under its whole length; one that is swung round burns the arc its end draws. */
  function scar(beam, part) {
    if (!(beam.len > 30) || !beam.o) return;
    const key = `m${beam.id}`, old = trails.get(key) ?? { mark: null, chip: 0 }, a = toPicture(beam.o.x + beam.dirX * 24, beam.o.y + beam.dirY * 24), ex = beam.o.x + beam.dirX * beam.len, ey = beam.o.y + beam.dirY * beam.len, b = toPicture(ex, ey);
    old.seen = now; trails.set(key, old);
    if (beam.move?.beamSweep) {
      const jump = old.tip ? Math.hypot(b[0] - old.tip[0], b[1] - old.tip[1]) : 0, wide = Math.max(12, part.r * 1.25);
      if (old.tip && jump > 6 && jump < 110) { old.mark = marks.draw(old.mark, part.look, old.tip[0], old.tip[1], b[0], b[1], wide, now, STAY_ARC); old.tip = b; if (++old.chip % 2 === 0) throwChips(1, ex, ey, wide, Math.atan2(beam.dirY, beam.dirX), part.look); }
      else if (!old.tip || jump >= 110) { old.mark = null; old.tip = b; }     // shooting out, or stopped by a body: the arc goes on from there
      return;
    }
    old.mark = marks.draw(old.mark, part.look, a[0], a[1], b[0], b[1], part.r, now, TRAIL);
    if (++old.chip % 3 === 0) { const t = Math.random(); throwChips(1, beam.o.x + (ex - beam.o.x) * t, beam.o.y + (ey - beam.o.y) * t, part.r, null, part.look); }
  }
  return {
    observe(raw) {
      if (raw?.type === 'ROUND_INTRO') { marks.clear(); trails.clear(); arcs.clear(); whirls.clear(); storms.clear(); wades.clear(); rings.length = 0; for (const h of holeSprites) h.sprite.visible = false; return; }
      const event = raw?.type === 'MOVE_CONTACT' ? { ...raw.contact, type: raw.type } : raw, blow = groundBlow(event, elementOf);
      if (!blow) return;
      const [px, py] = toPicture(blow.x, blow.y), splash = Boolean(waterAt?.(blow.x, blow.y)), kind = splash && blow.look === 'broken' ? 'wet' : materialAt(px, py, blow.look);
      const drawn = blow.shape === 'swirl' && now - (whirls.get(event.moveId)?.at ?? -9) < 1.2;   // the whirl has drawn its own ring
      if (blow.look && !drawn && !(splash && blow.look === 'broken')) marks.add(blow.look, px, py, blow.r, now, { ...blow.life, shape: blow.shape ?? null, angle: turned(blow.x, blow.y, blow.shape === 'slash' ? (blow.angle ?? 0) + (cuts++ % 2 ? 0.7 : -0.7) : blow.angle) });
      if (splash && blow.look && firstOf(event, `rings-${event.type === 'CAST_RELEASE' ? 'cast' : event.hitIndex ?? 'hit'}`)) {
        ripple(px, py, blow.r, 0.75, 0.85);
        if (blow.look === 'broken' || blow.look === 'wet') ripple(px, py, blow.r * 0.7, 0.7, 0.7, 0.12);
        if (blow.hole != null) ripple(px, py, blow.r, 0.9, 0.6, 0.26);
      }
      if (blow.hole != null && !splash && firstOf(event, blow.hole)) dig(blow.hole, px, py, blow.r, now);
      if (firstOf(event, `chips-${event.type === 'CAST_RELEASE' ? 'cast' : event.hitIndex ?? 'hit'}`)) throwChips(blow.chips, blow.x, blow.y, blow.r, blow.angle, kind);
    },
    /** arena = the simulation's published state (read only). */
    update(elapsed, arena = null, rise = null) {
      const dt = last == null ? 0 : Math.min(0.1, Math.max(0, elapsed - last));
      last = elapsed; now += dt; wait -= dt;
      if (wait <= 0) {
        wait = 1 / 20;
        const bodies = arena ? [arena.player, ...arena.rivals] : [];
        for (const p of arena?.projectiles ?? []) { const rule = groundRuleOf(p.moveId), key = `p${p.id ?? p.actionId}`; if (rule?.path) follow(key, p, rule.path, false); else if (rule?.arc && castTurn(p.moveId, p.casterId, p.actionId) === 1) follow(key, p, rule.arc, false); else if (rule?.arc) swing(p, rule.arc, p.owner === 'player' ? arena.rivals.find(r => r.active !== false && r.hp > 0) : arena.player); else if (rule?.wash) wash(key, p, rule.wash); }
        for (const beam of arena?.beams ?? []) { const rule = beam.dead ? null : groundRuleOf(beam.moveId); if (rule?.path) scar(beam, rule.path); else if (rule?.touch) spray(beam, rule.touch); }
        for (const b of bodies) {
          if (!b || b.hp <= 0) continue;
          if (ringLayer) wade(b, rise?.(b.id) ?? 0);
          const part = b.burrowed ? { look: 'broken', r: 27 } : b.lunge ? groundRuleOf(b.lunge.moveId)?.path : null;
          const water = !part && b.lunge ? groundRuleOf(b.lunge.moveId)?.wash : null;
          if (part) follow(`b${b.id}`, b, part, part.look === 'broken'); else if (water) wash(`b${b.id}`, b, water); else trails.delete(`b${b.id}`);
        }
        for (const [key, t] of trails) if (now - t.seen > 0.4) trails.delete(key);
        if (arcs.size) swingOn();
        // Storms and whirlpools pick up what lies under them and carry it round.
        for (const m of [...(arena?.projectiles ?? []), ...(arena?.zones ?? [])]) if (groundRuleOf(m.moveId)?.lift || groundRuleOf(m.moveId)?.hit?.shape === 'swirl') {
          if (groundRuleOf(m.moveId).hit?.shape === 'swirl') whirl(m, groundRuleOf(m.moveId).hit);
          if (!groundRuleOf(m.moveId).lift) continue;
          const storm = storms.get(m) ?? { count: 0 };
          Object.assign(storm, { x: m.x, y: m.y, seen: now }); storms.set(m, storm);
          if (chipSheet && !reducedMotion && storm.count < MAX_LIFTED && liveChips.length < MAX_CHIPS) {
            const kind = materialAt(...toPicture(m.x, m.y), null); storm.count++;
            liveChips.push({ sprite: takeChip(kind), x: m.x, y: m.y, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, age: 0, rest: 0.4, storm, a: Math.random() * 6.3, r: 26 + Math.random() * 40, up: 50 + Math.random() * 90 });
          }
        }
        for (const [key, storm] of storms) if (now - storm.seen > 0.12) { storm.over = true; storms.delete(key); }
        marks.follow(arena?.puddles?.map(p => { const [x, y] = toPicture(p.x, p.y); return { id: p.id, kind: p.kind, done: p.done, radius: p.radius, x, y }; }), now);
        if (!reducedMotion) uniforms.uniforms.uTime = now % 600;
        uniforms.uniforms.uGlow = reducedMotion ? 0.4 : 0.45 + 0.35 * Math.sin(now * 3.1) * Math.sin(now * 1.3 + 1);
      }
      if (wait === 1 / 20 || marks.growing) { if (marks.compose(now)) maskSource.update(); mesh.visible = marks.count > 0; }
      for (const h of holeSprites) if (h.sprite.visible) show(h, now);
      drawRings(dt);
      for (let i = liveChips.length - 1; i >= 0; i--) {
        const c = liveChips[i];
        c.age += dt;
        if (c.storm) {
          c.a += dt * (11 - c.z * 0.03); c.z = Math.min(170, c.z + c.up * dt); c.turn += dt * 9;
          const wide = c.r * (0.7 + c.z / 170);
          const x = c.storm.x + Math.cos(c.a) * wide, y = c.storm.y + Math.sin(c.a) * wide * 0.4;
          if (c.storm.over) { c.storm = null; c.vx = -Math.sin(c.a) * 210; c.vy = Math.cos(c.a) * 90; c.vz = 60; c.age = 0; }
          c.x = x; c.y = y; c.sprite.rotation = Math.floor(c.turn) * Math.PI / 2;
        } else if (c.z > 0 || c.vz > 0) {
          c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.vz -= 980 * dt; c.turn += dt * 9;
          if (c.z <= 0) { c.z = 0; if (c.vz < -190) { c.vz *= -0.32; c.vx *= 0.45; c.vy *= 0.45; } else { c.vz = 0; c.age = 0; } }
          c.sprite.rotation = Math.floor(c.turn) * Math.PI / 2; // quarter turns keep the pixels square
        } else if (c.age > c.rest * 0.2) {
          c.sprite.alpha = Math.max(0, 1 - (c.age - c.rest * 0.2) / 0.25);
          if (c.sprite.alpha <= 0) { c.sprite.removeFromParent(); chipPool.push(c.sprite); liveChips.splice(i, 1); continue; }
        }
        c.sprite.position.set(c.x, c.y - c.z); c.sprite.zIndex = c.y;
      }
    },
    diagnostics() { return { marks: marks.count, holes: holeSprites.filter(h => h.sprite.visible).length, chips: liveChips.length, chipPool: chipPool.length, rings: rings.length }; },
    lookAt(x, y) { return marks.lookAt(...toPicture(x, y)); },
    dispose() {
      for (const c of liveChips) c.sprite.destroy();
      for (const s of chipPool) s.destroy();
      liveChips.length = chipPool.length = 0;
      for (const frames of Object.values(chipFrames)) for (const t of frames) t.destroy(false);
      chipSheet?.destroy(true);
      for (const t of holeFrames.flat()) t.destroy(false);
      holeLayer.destroy({ children: true }); ringLayer?.destroy();
      mesh.destroy(); geometry.destroy(); shader.destroy(); maskSource.destroy();
    }
  };
}
