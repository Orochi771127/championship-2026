// The stage round an evolving partner (Owner 2026-12-24: 「進化的時候就是專注在進化的角色，然後全場暫停」,
// 「變暗的時候…跑動一些文字我們之前設定的進化的文字」, 「從殼裡面要有光透出來裂開」).
//
// The shell itself stays battleBurstShell.js, frame for frame. This module draws what stands behind and in front of
// it: the field falls dark, the evolution writing already used on the ranch (the word in every language and the
// Owner's four glyphs) runs across, and light escapes from the shell as it cracks. One show may hold several bodies.
// Every pose is a pure function of the show's own frame count: no ticker, no timer, no Math.random.
import manifest from '../../../../assets/production/public-runtime/evolution-glyphs.v1.json' with { type: 'json' };
import { EVOLUTION_STREAM_WORDS, EVOLUTION_WRITING_COLOR } from '../../text/evolutionPresentationText.js';
import { burstShowMarks, burstShowBeat } from '../../contracts/burstEvolutionTimeline.js';
import { clampBattleCameraToMap } from '../battleFx/battleFxCamera.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = t => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
function hash(a, b) {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x6b43a9b5, 0xc2b2ae35);
  h ^= h >>> 15; h = Math.imul(h, 0x27d4eb2d); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
// The hand-back to the fight: the dark lifts and the camera returns over the show's last frames.
const RETURN = 24;
export const BURST_SHOW_Z = 1e7;

/** How dark the field is (0..1). */
export function burstShowDark(frame, options) {
  const m = burstShowMarks(options);
  return smooth(frame / 12) * (1 - smooth((frame - (m.total - RETURN)) / (RETURN - 4)));
}
/** How far the close-up has come in (0..1). */
export function burstShowFocus(frame, options) {
  const m = burstShowMarks(options);
  return smooth(frame / 24) * (1 - smooth((frame - (m.total - RETURN)) / (RETURN - 2)));
}
/** How much light escapes (0..1): a glimpse at the first fracture, all of it as the shell splits. */
export function burstShowLight(frame, options) {
  const m = burstShowMarks(options), f = frame;
  if (f < m.crack) return 0;
  if (f < m.split) return 0.42 * smooth((f - m.crack) / 9);
  if (f < m.flash) return 0.42 + 0.58 * smooth((f - m.split) / (m.flash - m.split));
  if (f < m.opened) return 1;
  if (f < m.reveal) return 1 - 0.7 * smooth((f - m.opened) / 14) + 0.7 * smooth((f - (m.reveal - 10)) / 10);
  return 1 - 0.55 * smooth((f - m.reveal) / 34) - 0.45 * smooth((f - m.scattered) / Math.max(1, m.total - m.scattered - 6));
}
/** The shell swells as the light pushes from inside, so a new form that is larger than the old one has room. */
export function burstShowSwell(frame, options) {
  const m = burstShowMarks(options);
  return 1 + 0.05 * smooth((frame - m.crack) / 8) + 0.11 * smooth((frame - m.split) / Math.max(1, m.flash - m.split));
}
/** The camera's own knock (screen px) as the shell cracks, splits and blows open. */
export function burstShowKnock(frame, options) {
  const m = burstShowMarks(options);
  let x = 0, y = 0;
  const beats = [[m.crack, 3, 9], [m.split, 5, 14], [m.reveal, 10, 22]];
  // The halo chain keeps its light bump as each hoop lands, and a little more for the pillar.
  if (m.chained) beats.push(...[19, 26, 33, 40, 47].map(at => [m.opened + at, 1.6, 6]), [m.opened + 50, 3.5, 12]);
  for (const [at, size, length] of beats) {
    const age = frame - at;
    if (age < 0 || age >= length) continue;
    const fall = size * (1 - age / length) ** 2;
    x += fall * Math.sin(age * 2.1); y += fall * Math.cos(age * 2.7);
  }
  return {x, y};
}
/** The body's own acting: it stands, and the new form shows its winning pose once the plates are gone. */
export function burstShowPose(frame, options) {
  const m = burstShowMarks(options), since = frame - m.reveal;
  const breath = 0.5 - 0.5 * Math.cos(frame / 60 * TAU * 0.8);
  if (since < 16) return {pose: 'idle', phase: breath, pop: 1};
  const act = clamp((since - 16) / 44, 0, 1);
  return {pose: 'win', phase: act, pop: 1 + 0.06 * Math.sin(Math.PI * clamp((since - 16) / 12, 0, 1))};
}
/** The shell's radius for a drawn body: the whole picture fits inside, wings, horns and tail included
 *  (Owner 2026-12-24: 「有的角色會比那個殼還大然後都會跑出來」). `least` is the size it had before. */
export function burstShellRadius({width = 0, height = 0, least = 0} = {}) {
  return Math.max(18, least, Math.hypot(width, height) * 0.5 * 1.03 + 4);
}
/** The view with the evolving body in the middle of the free area; `k` 0 leaves it as it was. `cover` {art, canvas}: the
 *  field picture the view may not leave, so a body at the edge stands beside the middle instead of beside bare ground. */
export function burstShowCloseUp(view, viewport, target, k, {insets = null, knock = null, cover = null} = {}) {
  if (!(k > 0)) return view;
  const left = insets?.left ?? 0, right = viewport.width - (insets?.right ?? 0);
  // At least half the height is free: for some seconds after a phone is turned the rows still count with their old size.
  const rows = (insets?.top ?? 0) + (insets?.bottom ?? 0), share = Math.min(1, viewport.height * 0.5 / Math.max(1, rows));
  const top = (insets?.top ?? 0) * share, bottom = viewport.height - (insets?.bottom ?? 0) * share;
  const span = Math.min(bottom - top, (right - left) * 0.9);
  // The shell takes a little under half of the free height; its light and the scatter need the rest.
  const near = clamp(span * 0.46 / (2 * target.radius), Math.min(view.zoom, span * 0.8 / (2 * target.radius)), view.zoom * 2.6);
  const zoom = view.zoom + (near - view.zoom) * k;
  const fromX = view.x + target.x * view.zoom, fromY = view.y + target.y * view.zoom;
  const x = fromX + ((left + right) / 2 - fromX) * k + (knock?.x ?? 0) * k - target.x * zoom;
  const y = fromY + ((top + bottom) / 2 - fromY) * k + (knock?.y ?? 0) * k - target.y * zoom;
  const shot = {...view, zoom, x, y, centerX: (viewport.width / 2 - x) / zoom, centerY: (viewport.height / 2 - y) / zoom,
    halfW: viewport.width / (2 * zoom), halfH: viewport.height / (2 * zoom)};
  return cover ? clampBattleCameraToMap({viewport, art: cover.art, canvas: cover.canvas, insets, transform: shot}) : shot;
}

const FONT = 'Tahoma, "Noto Sans Thai", Thonburi, "Yu Gothic", "Hiragino Sans", "Noto Sans JP", sans-serif';
const LINE = 64, ATLAS_WIDTH = 1024, GLYPH = 52;
// size and speed per row: large slow rows lie far back, small quick ones in front of them.
const ROWS = Object.freeze([
  {size: 0.62, speed: 1.9, alpha: 0.62}, {size: 1.15, speed: -0.95, alpha: 0.4}, {size: 0.78, speed: 2.6, alpha: 0.8},
  {size: 1.35, speed: -0.75, alpha: 0.34}, {size: 0.7, speed: -2.9, alpha: 0.82}, {size: 1.1, speed: 1.05, alpha: 0.42},
  {size: 0.6, speed: -2.1, alpha: 0.6}
]);
const TILT = -0.07;

function makeTextures(PIXI) {
  const doc = globalThis.document;
  const canvas = doc.createElement('canvas'), probe = canvas.getContext('2d');
  probe.font = `bold 44px ${FONT}`;
  const items = [];
  let x = 2, y = 2;
  const seat = width => {
    if (x + width + 2 > ATLAS_WIDTH) { x = 2; y += LINE; }
    const at = {x, y, width}; x += width + 6; return at;
  };
  for (const word of EVOLUTION_STREAM_WORDS) items.push({word, ...seat(Math.ceil(probe.measureText(word).width) + 8)});
  for (const asset of manifest.assets) items.push({asset, ...seat(GLYPH)});
  canvas.width = ATLAS_WIDTH; canvas.height = y + LINE;
  const ink = canvas.getContext('2d');
  ink.font = `bold 44px ${FONT}`; ink.textBaseline = 'middle'; ink.fillStyle = '#ffffff';
  for (const item of items) if (item.word) ink.fillText(item.word, item.x + 4, item.y + LINE / 2);
  const writing = PIXI.Texture.from(canvas);
  const words = items.map(item => ({glyph: Boolean(item.asset), texture: new PIXI.Texture({source: writing.source, frame: new PIXI.Rectangle(item.x, item.y, item.width, LINE - 2)})}));
  let closed = false;
  // The Owner's four glyphs join the same sheet when they arrive, in the writing's one colour.
  for (const item of items) {
    if (!item.asset || typeof globalThis.Image !== 'function') continue;
    const image = new globalThis.Image();
    image.onload = () => {
      if (closed) return;
      const stamp = doc.createElement('canvas'); stamp.width = stamp.height = GLYPH;
      const pen = stamp.getContext('2d');
      pen.drawImage(image, 0, 0, GLYPH, GLYPH);
      pen.globalCompositeOperation = 'source-in'; pen.fillStyle = '#ffffff'; pen.fillRect(0, 0, GLYPH, GLYPH);
      ink.drawImage(stamp, item.x, item.y + (LINE - GLYPH) / 2);
      writing.source.update?.();
    };
    image.src = item.asset.src;
  }
  // One shaft of light: bright and narrow where it leaves the shell, wide and gone at its end.
  const shaft = doc.createElement('canvas'); shaft.width = 128; shaft.height = 64;
  const pen = shaft.getContext('2d'), picture = pen.createImageData(128, 64);
  for (let py = 0; py < 64; py++) for (let px = 0; px < 128; px++) {
    const along = px / 127, half = 0.16 + 0.8 * along, across = Math.abs((py - 31.5) / 32) / half;
    const value = across >= 1 ? 0 : (1 - across * across) ** 1.6 * (1 - along) ** 1.35 * Math.min(1, px / 5);
    const i = (py * 128 + px) * 4;
    picture.data[i] = picture.data[i + 1] = picture.data[i + 2] = 255; picture.data[i + 3] = Math.round(255 * value);
  }
  pen.putImageData(picture, 0, 0);
  const halo = doc.createElement('canvas'); halo.width = halo.height = 128;
  const brush = halo.getContext('2d'), fade = brush.createRadialGradient(64, 64, 2, 64, 64, 63);
  fade.addColorStop(0, 'rgba(255,255,255,1)'); fade.addColorStop(0.3, 'rgba(255,255,255,.62)');
  fade.addColorStop(0.65, 'rgba(255,255,255,.2)'); fade.addColorStop(1, 'rgba(255,255,255,0)');
  brush.fillStyle = fade; brush.fillRect(0, 0, 128, 128);
  const ray = PIXI.Texture.from(shaft), glow = PIXI.Texture.from(halo);
  return {words, ray, glow, dispose() {
    closed = true;
    for (const word of words) word.texture.destroy(false);
    writing.destroy(true); ray.destroy(true); glow.destroy(true);
  }};
}

// Where the light leaves the shell (unit disc): the cocoon's own impact points, the upper pair first.
const LEAKS = Object.freeze([[0.1, -0.2, -1.25], [-0.08, -0.06, 2.75], [-0.5, 0.05, 3.0], [0.52, 0.12, 0.2], [-0.2, 0.55, 2.0], [0.25, -0.6, -1.0]]);
const BACK_RAYS = 11;

export function createBurstEvolutionShow({PIXI, layer, reducedMotion = false}) {
  let art = null, disposed = false;
  let veil = null, writing = null;
  const rows = [], lights = new Map();
  function sprite(texture, parent, add = true) {
    const s = new PIXI.Sprite(texture);
    s.anchor.set(0.5); s.eventMode = 'none';
    if (add) s.blendMode = 'add';
    parent.addChild(s);
    return s;
  }
  function open() {
    if (art) return;
    art = makeTextures(PIXI);
    veil = new PIXI.Graphics({label: 'evolution dark'});
    veil.eventMode = 'none'; veil.zIndex = BURST_SHOW_Z;
    // The ranch evolution's own night blue and its bands, drawn once over a unit square.
    veil.rect(0, 0, 1, 1).fill(0x08163f);
    for (let i = 0; i < 5; i++) veil.rect(0, i / 5, 1, 1 / 15).fill(i % 2 ? 0x0c205b : 0x102b77);
    writing = new PIXI.Container({label: 'evolution writing'});
    writing.eventMode = 'none'; writing.zIndex = BURST_SHOW_Z + 1;
    layer.addChild(veil, writing);
    ROWS.forEach((row, r) => {
      const pieces = [];
      for (let i = 0; i < art.words.length; i++) {
        // Every row starts at another word, and a glyph stands between every few.
        const word = art.words[(i * 5 + r * 3) % art.words.length], s = sprite(word.texture, writing);
        s.anchor.set(0, 0.5);
        pieces.push({s, width: word.texture.frame.width});
      }
      rows.push(pieces);
    });
  }
  function lightsFor(slot) {
    let entry = lights.get(slot);
    if (!entry) {
      const back = new PIXI.Container({label: `evolution light back ${slot}`}), front = new PIXI.Container({label: `evolution light ${slot}`});
      back.eventMode = front.eventMode = 'none';
      back.zIndex = BURST_SHOW_Z + 2; front.zIndex = BURST_SHOW_Z + 6;
      layer.addChild(back, front);
      // A quiet patch of night behind the body keeps the writing off its outline.
      const shade = sprite(art.glow, back, false), halo = sprite(art.glow, back), core = sprite(art.glow, front);
      const shafts = Array.from({length: BACK_RAYS}, () => { const s = sprite(art.ray, back); s.anchor.set(0, 0.5); return s; });
      const leaks = LEAKS.map(() => { const s = sprite(art.ray, front); s.anchor.set(0, 0.5); return s; });
      lights.set(slot, entry = {back, front, shade, halo, core, shafts, leaks});
    }
    return entry;
  }
  // The writing runs faster as the light grows; the distance is summed so that it never jumps.
  function travelled(frame, m) {
    const pace = [[0, m.crack, 1], [m.crack, m.split, 1.7], [m.split, m.flash, 2.8], [m.flash, m.reveal, 2.1], [m.reveal, m.total, 0.9]];
    return pace.reduce((sum, [from, to, speed]) => sum + clamp(frame - from, 0, to - from) * speed, 0);
  }
  function drawWriting(frame, m, area, dark) {
    const {unit} = area, width = area.width / unit, height = area.height / unit;
    writing.position.set(area.x + area.width / 2, area.y + area.height / 2);
    writing.scale.set(unit); writing.rotation = TILT; writing.alpha = dark;
    const run = reducedMotion ? 60 : travelled(frame, m), span = width * 1.12 + 40, pitch = height * 1.16 / ROWS.length;
    const size = clamp(pitch / LINE, 0.55, 1.7);
    rows.forEach((pieces, r) => {
      const row = ROWS[r], scale = size * row.size, gap = 34 * scale;
      const total = pieces.reduce((n, p) => n + p.width * scale + gap, 0), widest = 320 * scale;
      const loop = Math.max(total, span + widest), spread = loop / total;
      const shift = run * row.speed * 1.6 * size + r * 211;
      let along = 0;
      pieces.forEach((piece, i) => {
        const x = (((along + shift) % loop) + loop) % loop - widest;
        along += (piece.width * scale + gap) * spread;
        const s = piece.s;
        s.visible = x < span;
        if (!s.visible) return;
        s.position.set(x - span / 2, (r + 0.5) * pitch - pitch * ROWS.length / 2);
        s.scale.set(scale);
        s.tint = i % 4 === 1 ? 0x59c8ff : EVOLUTION_WRITING_COLOR;
        s.alpha = row.alpha * (i % 4 === 1 ? 1 : 0.86);
      });
    });
  }
  function drawLight(body) {
    const {frame, options, x, y, radius, color} = body, m = burstShowMarks(options), entry = lightsFor(body.slot);
    const level = burstShowLight(frame, options) * burstShowDark(frame, options), beat = burstShowBeat(frame, options).beat;
    const cracking = beat === 'CRACK' || beat === 'SPLIT' || beat === 'FLASH';
    const tint = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? parseInt(color.slice(1), 16) : 0x9fe2ff;
    const flicker = reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(frame * 0.55);
    entry.back.visible = true; entry.front.visible = level > 0.01 && cracking;
    entry.shade.position.set(x, y); entry.shade.tint = 0x060f30; entry.shade.width = entry.shade.height = radius * 5.2;
    entry.shade.alpha = 0.95 * burstShowDark(frame, options);
    entry.halo.position.set(x, y); entry.halo.tint = tint;
    entry.halo.width = entry.halo.height = radius * (3.2 + 1.8 * level); entry.halo.alpha = 0.75 * level;
    entry.shafts.forEach((s, i) => {
      const own = hash(i, 17), turn = reducedMotion ? 0 : frame * (0.0035 + 0.004 * hash(i, 5)) * (i % 2 ? 1 : -1);
      // The first fracture lets out only a few; the split lets out the rest.
      const opened = clamp((level - own * 0.62) / 0.3, 0, 1);
      s.visible = opened > 0;
      if (!s.visible) return;
      s.position.set(x, y); s.rotation = (i + 0.7 * hash(i, 3)) / BACK_RAYS * TAU + turn;
      s.width = radius * (1.5 + (1.5 + 1.5 * own) * opened * flicker); s.height = radius * (0.7 + 0.7 * hash(i, 9));
      s.tint = i % 3 === 0 ? 0xffffff : i % 3 === 1 ? tint : 0xffe9ad; s.alpha = 0.72 * opened;
    });
    if (!entry.front.visible) return;
    const pressed = beat === 'CRACK' ? 0 : smooth((frame - m.split) / 16);
    entry.core.position.set(x + radius * 0.04, y - radius * 0.1); entry.core.tint = 0xfff4cf;
    entry.core.width = entry.core.height = radius * (0.9 + 1.5 * pressed); entry.core.alpha = (0.3 + 0.4 * pressed) * flicker;
    entry.leaks.forEach((s, i) => {
      const [lx, ly, angle] = LEAKS[i], at = i < 2 ? m.crack + i * 5 : m.split + (i - 2) * 6;
      const grown = smooth((frame - at) / 12);
      s.visible = grown > 0;
      if (!s.visible) return;
      s.position.set(x + lx * radius, y + ly * radius);
      s.rotation = angle + (reducedMotion ? 0 : Math.sin(frame * 0.05 + i) * 0.09);
      s.width = radius * (1.1 + 0.9 * hash(i, 41) + 0.5 * pressed) * grown * flicker; s.height = radius * (0.34 + 0.2 * hash(i, 7)) * (1 + 0.5 * pressed);
      s.tint = i % 2 ? 0xfff0bd : 0xffffff; s.alpha = 0.85 * grown;
    });
  }
  return Object.freeze({
    /** Builds the pictures ahead of the first evolution. */
    prepare: open,
    /**
     * @param {object} area the visible rectangle in the layer's coordinates; `unit` = layer units per screen pixel
     * @param {Array<{slot:string,frame:number,options:object,x:number,y:number,radius:number,color?:string}>} bodies
     * @returns {number} how dark the field is now
     */
    update({area, bodies}) {
      if (disposed || !bodies.length) { this.stop(); return 0; }
      open();
      const lead = bodies.reduce((a, b) => burstShowDark(b.frame, b.options) > burstShowDark(a.frame, a.options) ? b : a);
      const dark = burstShowDark(lead.frame, lead.options);
      veil.visible = writing.visible = dark > 0.005;
      veil.position.set(area.x, area.y); veil.scale.set(area.width, area.height); veil.alpha = 0.93 * dark;
      drawWriting(lead.frame, burstShowMarks(lead.options), area, dark);
      const seen = new Set();
      for (const body of bodies) { seen.add(body.slot); drawLight(body); }
      for (const [slot, entry] of lights) if (!seen.has(slot)) entry.back.visible = entry.front.visible = false;
      return dark;
    },
    stop() {
      if (!art) return;
      veil.visible = writing.visible = false;
      for (const entry of lights.values()) entry.back.visible = entry.front.visible = false;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (!art) return;
      for (const entry of lights.values()) for (const part of [entry.back, entry.front]) if (!part.destroyed) part.destroy({children: true});
      lights.clear();
      for (const part of [veil, writing]) if (!part.destroyed) part.destroy({children: true});
      rows.length = 0;
      art.dispose(); art = null;
    },
    diagnostics: () => ({open: Boolean(art), dark: veil?.visible ? veil.alpha : 0, rows: rows.length, lights: lights.size})
  });
}
