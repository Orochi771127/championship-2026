// BM04 island tide, what it looks like (Owner 2026-12-08, RELAY_FIELD_TIDE_20261208): the whole lagoon floods but for
// seven round daises that rise out of the shallows as the tide warns 「漲潮後整片地圖就露出小圓臺 其他都是水域」; two coral
// walls rise with them; ice moves freeze the flood into floes and thunder charges it 「水要能導電跟結冰」. Every piece is a
// Blender render in the field's own stone-and-coral style (scripts/battle-canvas/tide_bm04_blender.py, packed by
// tide_bm04_pack.py). Display only: the tide controller and the grid own every rule; this reads state.relay.tide, the
// grid's ice and charge, the bodies' tide fields and the tide events.
import { RELAY_TIDE_ART as ART } from './dataArenaRelayTideArtData.js';
import { RELAY_TIDE_COVER, RELAY_TIDE_RULES as RULES } from '../../modes/dataArena/dataArenaRelayTide.js';
import { DATA_ARENA_GRID_RULES } from '../../modes/dataArena/dataArenaConfig.js';

const TAU = Math.PI * 2;
const ROWS = 34;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const k = clamp01(v); return k * k * (3 - 2 * k); };
const hash = (i) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
// The water's own colours, so the swimmer's collar matches the flood around it.
const SEA = 0x17598f, FOAM = 0xeaf8ff;
const TEAM_GLOW = [0x7fe0ff, 0xffd060];

/** The tide pilot's pictures: one atlas of pieces, the flood and its wave tile. Held in the match's own asset scope. */
export async function loadRelayTideArt({ PIXI, scope }) {
  const held = [];
  const load = async (src) => { const texture = await scope.Assets.load(src); held.push(src); return texture; };
  const release = () => Promise.allSettled(held.splice(0).map((src) => scope.Assets.unload(src)));
  try {
    const [pieces, flood, waves] = await Promise.all([load(ART.pieces.src), load(ART.flood.src), load(ART.waves.src)]);
    const frames = new Map();
    for (const [name, [x, y, w, h]] of Object.entries(ART.frames)) {
      frames.set(name, new PIXI.Texture({ source: pieces.source, frame: new PIXI.Rectangle(x, y, w, h) }));
    }
    let disposed = false;
    return {
      pieces, flood, waves, frames,
      async dispose() {
        if (disposed) return;
        disposed = true;
        for (const texture of frames.values()) texture.destroy(false);
        frames.clear();
        await release();
      }
    };
  } catch (error) {
    await release();
    throw error;
  }
}

/**
 * Mounts the flood under the bodies. `fx` lends the scene's particles, camera and sound: { spawn, textures, trauma, cue }.
 * Returns hooks the scene calls each frame and for each event.
 */
export function mountRelayTideView({ PIXI, art, sim, grid, world, anchor, objects, particles, portrait = false, fx, reducedMotion = false, rich = true }) {
  const state = sim.getState();
  const cell = grid.cell;
  const R = ART.riseFrames;
  const frame = (name) => art.frames.get(name);
  // Landscape art inside a portrait match turns with the field picture (as mountRelayMapArt places it).
  const place = (container) => { if (portrait) { container.rotation = Math.PI / 2; container.position.set(ROWS * cell, 0); } return container; };
  const toWorld = (x, y) => (portrait ? { x: ROWS * cell - y, y: x } : { x, y });

  // ---------------------------------------------------------------- layers, over the field picture, under the bodies
  const under = place(new PIXI.Container({ label: 'tide flood and daises' }));
  const floes = new PIXI.Container({ label: 'tide floes' });
  const slabs = new PIXI.Container({ label: 'tide floe slabs' }), tops = new PIXI.Container({ label: 'tide floe tops' });
  const charge = new PIXI.Graphics({ label: 'tide charged water' });
  floes.addChild(charge, slabs, tops);
  const arcs = new PIXI.Graphics({ label: 'tide arcs' }); arcs.blendMode = 'add';
  const at = world.getChildIndex(anchor) + 1;
  world.addChildAt(under, at);
  world.addChildAt(floes, at + 1);
  particles.addChild(arcs);

  const flood = new PIXI.Sprite(art.flood);
  flood.scale.set(ART.flood.scale);
  flood.visible = false;
  const waves = [1, 1.37].map((scale) => {
    const tile = new PIXI.TilingSprite({ texture: art.waves, width: 52 * cell, height: ROWS * cell });
    tile.tileScale.set(scale);
    tile.visible = false;
    return tile;
  });
  under.addChild(flood, ...waves);

  // The daises: shadow, the back of the foam ring, the stone, the front of the ring.
  const daises = Object.entries(ART.daises).map(([id, d], k) => {
    const shadow = new PIXI.Sprite(frame(`dais-${id}-shadow`));
    const [, , , , sx, sy] = ART.frames[`dais-${id}-shadow`];
    shadow.position.set(sx, sy);
    const ring = (part) => {
      const sprite = new PIXI.Sprite(frame(`foam-${part}`));
      const s = d.r * 1.1 / ART.foam.rx, [, , w, h] = ART.frames[`foam-${part}`];
      sprite.anchor.set(0.5, part === 'back' ? 1 : 0);
      sprite.scale.set(s, s * 0.78 * ART.foam.rx / ART.foam.ry);
      sprite.position.set(d.x, d.y + d.face);
      sprite.alpha = 0;
      return { sprite, w, h };
    };
    const back = ring('back'), front = ring('front');
    const stone = new PIXI.Sprite(frame(`dais-${id}`));
    const group = new PIXI.Container({ label: `tide dais ${id}` });
    group.addChild(shadow, back.sprite, stone, front.sprite);
    group.visible = false;
    under.addChild(group);
    return { id, d, k, group, shadow, back: back.sprite, front: front.sprite, stone, step: -1, sprayAt: 0 };
  });

  // ---------------------------------------------------------------- coral walls (cover), sorted with the bodies
  const wallCentres = RELAY_TIDE_COVER.map(([c, r, w, h]) => ({ x: (c + w / 2) * cell, y: (r + h / 2) * cell }));
  const walls = new Map();
  function wallIndex(prop) {
    const lx = portrait ? (prop.row + prop.height / 2) * cell : (prop.col + prop.width / 2) * cell;
    const ly = portrait ? (ROWS - prop.col - prop.width / 2) * cell : (prop.row + prop.height / 2) * cell;
    let best = 0, bestD = Infinity;
    wallCentres.forEach((c, k) => { const dd = Math.hypot(c.x - lx, c.y - ly); if (dd < bestD) { bestD = dd; best = k; } });
    return best;
  }
  function wallView(prop) {
    const k = wallIndex(prop);
    const container = place(new PIXI.Container({ label: `tide wall ${prop.id}` }));
    const shadow = new PIXI.Sprite(frame(`wall-${k}-shadow`));
    const [, , , , sx, sy] = ART.frames[`wall-${k}-shadow`];
    shadow.position.set(sx, sy);
    const body = new PIXI.Sprite(frame(`wall-${k}-intact`));
    container.addChild(shadow, body);
    const bar = new PIXI.Graphics({ label: 'tide wall health' });
    objects.addChild(container, bar);
    const entry = { k, container, shadow, body, bar, name: '', sinking: null, hitAt: -Infinity, lastHp: prop.hp, gone: false,
      x: (prop.col + prop.width / 2) * cell, y: (prop.row + prop.height / 2) * cell, bottom: (prop.row + prop.height) * cell };
    walls.set(prop.id, entry);
    return entry;
  }
  function showWall(entry, name, elapsed) {
    if (entry.name !== name) {
      entry.name = name;
      entry.body.texture = frame(name);
      const [, , , , x, y] = ART.frames[name];
      entry.body.position.set(x, y);
    }
    const shake = elapsed - entry.hitAt < 0.16 && !reducedMotion ? Math.sin((elapsed - entry.hitAt) * 90) * 2.5 : 0;
    entry.body.x = ART.frames[name][4] + shake;
  }

  // ---------------------------------------------------------------- floes: every slab, then every top
  const floeViews = new Map(), slabPool = [], topPool = [];
  const floeTexture = (variant, part) => frame(`floe-${variant}-${part}`);
  function floeSprite(pool, layer) {
    const sprite = pool.pop() ?? new PIXI.Sprite();
    sprite.visible = true;
    layer.addChild(sprite);
    return sprite;
  }
  function syncFloes(elapsed) {
    for (const [i, view] of floeViews) {
      if (grid.ice[i] > 0) continue;
      for (const [sprite, pool] of [[view.slab, slabPool], [view.top, topPool]]) { sprite.visible = false; sprite.parent?.removeChild(sprite); pool.push(sprite); }
      floeViews.delete(i);
    }
    for (let i = 0; i < grid.count; i++) {
      if (!(grid.ice[i] > 0)) continue;
      let view = floeViews.get(i);
      if (!view) {
        view = { slab: floeSprite(slabPool, slabs), top: floeSprite(topPool, tops), born: elapsed, variant: -1 };
        floeViews.set(i, view);
      }
      const cracking = grid.ice[i] <= DATA_ARENA_GRID_RULES.iceWarnSeconds;
      const h = hash(i);
      const variant = cracking ? ART.floes.whole + (h % (ART.floes.count - ART.floes.whole)) : h % ART.floes.whole;
      if (variant !== view.variant) {
        view.variant = variant;
        view.slab.texture = floeTexture(variant, 'slab');
        view.top.texture = floeTexture(variant, 'top');
      }
      // A new floe snaps out of the water with a small overshoot; an old one rocks a little as it cracks.
      const age = elapsed - view.born;
      const k = clamp01(age / 0.18);
      const pop = reducedMotion ? 1 : k < 1 ? 0.55 + 0.45 * (1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)) : 1;
      const cx = (i % grid.cols + 0.5) * cell, cy = (Math.floor(i / grid.cols) + 0.5) * cell;
      const rock = cracking && !reducedMotion ? Math.sin(elapsed * 9 + (h & 15)) * 0.8 : 0;
      for (const [sprite, part] of [[view.slab, 0], [view.top, 1]]) {
        const [ox, oy] = ART.floes.offsets[variant * 2 + part];
        sprite.scale.set(pop);
        sprite.position.set(cx + ox * pop + rock, cy + oy * pop);
      }
    }
  }

  // ---------------------------------------------------------------- charged water: a glow per cell and live arcs
  let arcFrame = 0;
  function drawCharge() {
    charge.clear();
    if ((arcFrame++ & 1) === 0) arcs.clear();
    const redrawArcs = (arcFrame & 1) === 1;
    let candidates = 0;
    const maxArcs = rich ? 22 : 10;
    for (let i = 0; i < grid.count; i++) {
      const seconds = grid.charge[i];
      if (!(seconds > 0)) continue;
      const fade = clamp01(seconds / 0.45);
      const cx = (i % grid.cols + 0.5) * cell, cy = (Math.floor(i / grid.cols) + 0.5) * cell;
      const team = grid.chargeTeam[i] === 0 ? 0 : 1;
      charge.ellipse(cx, cy, cell * 0.66, cell * 0.44).fill({ color: TEAM_GLOW[team], alpha: 0.2 * fade });
      candidates++;
      if (!redrawArcs || reducedMotion || Math.random() > 0.3 || candidates > maxArcs * 3) continue;
      const a = Math.random() * TAU, len = 16 + Math.random() * 26;
      const pts = [cx, cy];
      for (let s = 1; s <= 4; s++) {
        const t = s / 4, jitter = (Math.random() - 0.5) * 12;
        pts.push(cx + Math.cos(a) * len * t - Math.sin(a) * jitter, cy + (Math.sin(a) * len * t + Math.cos(a) * jitter) * 0.6);
      }
      arcs.poly(pts, false).stroke({ color: 0xffe27a, width: 4, alpha: 0.32 * fade });
      arcs.poly(pts, false).stroke({ color: 0xffffff, width: 1.6, alpha: 0.95 * fade });
    }
  }

  // ---------------------------------------------------------------- bodies: swim, sink, fly and hop
  const collars = new Map(), squash = new Map(), wakeAt = new Map(), draftAt = new Map();
  function collarOf(key) {
    let g = collars.get(key);
    if (!g) { g = new PIXI.Graphics({ label: `tide collar ${key}` }); objects.addChild(g); collars.set(key, g); }
    return g;
  }
  /** Extra lift and sink for one body (the actor view draws them). */
  function bodyLook(body, elapsed) {
    if (!body || !state.relay?.tide) return { lift: 0, sink: 0 };
    const fly = body.flyLift ?? 0;
    const lift = fly > 0 ? fly * 30 + (reducedMotion ? 0 : Math.sin(elapsed * 5.2 + (body.x > 0 ? 0 : 1)) * 4 * fly) : 0;
    const sink = body.sink ? Math.min(1, 0.3 + 0.7 * body.sink.t / RULES.sinkSeconds) : body.swimming && !body.hop ? 0.28 : 0;
    return { lift, sink };
  }
  /** After the actor view drew a body: the water round a swimmer, the take-off and landing squash, a flier's downdraft. */
  function afterBody(key, body, view, elapsed, floorY = body.y) {
    const g = collarOf(key);
    g.clear();
    if (!body || body.hp <= 0 || !view?.container?.visible) { g.visible = false; return; }
    const inWater = (body.swimming && !body.hop) || body.sink;
    g.visible = Boolean(inWater);
    if (inWater) {
      const w = (view.roleHeight ?? 80) * 0.42, h = w * 0.32;
      g.ellipse(0, 2, w, h).fill({ color: SEA, alpha: 0.9 });
      g.ellipse(0, 2, w, h).stroke({ color: FOAM, width: 2.2, alpha: 0.85 });
      if (!reducedMotion) {
        const phase = (elapsed * 1.3) % 1;
        g.ellipse(0, 2, w * (1 + 0.45 * phase), h * (1 + 0.45 * phase)).stroke({ color: FOAM, width: 1.5, alpha: 0.5 * (1 - phase) });
      }
      g.position.set(body.x, floorY);
      g.zIndex = body.y + 0.5;
      if (body.sink) {
        const k = body.sink.t / RULES.sinkSeconds;
        view.sprite.alpha *= 1 - 0.85 * clamp01((k - 0.55) / 0.45);
        if (!reducedMotion && Math.random() < 0.35) fx.spawn({ x: body.x + (Math.random() - 0.5) * w, y: floorY - 4, vy: -60 - Math.random() * 40,
          texture: fx.textures.dot, tint: FOAM, scale: 0.35 + Math.random() * 0.3, scaleTo: 0.15, life: 0.45, alpha: 0.8, add: false });
      }
      const speed = Math.hypot(body.vx ?? 0, body.vy ?? 0);
      if (body.swimming && speed > 40 && elapsed >= (wakeAt.get(key) ?? 0) && !reducedMotion) {
        wakeAt.set(key, elapsed + 0.07);
        fx.spawn({ x: body.x - (body.vx / speed) * w * 0.8, y: floorY + 2 - (body.vy / speed) * h, texture: fx.textures.dot, tint: FOAM,
          scale: 0.5, scaleTo: 1.4, life: 0.55, alpha: 0.55, add: false });
      }
    }
    // A flier's wings beat the water flat under it.
    const tide = state.relay?.tide;
    if ((body.flyLift ?? 0) > 0.6 && tide?.flooded && grid.surfaceAt(body.x, body.y) === 'WATER' && elapsed >= (draftAt.get(key) ?? 0) && !reducedMotion) {
      draftAt.set(key, elapsed + 0.42);
      fx.spawn({ x: body.x, y: floorY, texture: fx.textures.ring, tint: FOAM, scale: 0.08, scaleTo: 0.5, life: 0.6, alpha: 0.42, add: false });
    }
    // A shock in charged water lights the body up for a moment.
    const zap = elapsed - (zapAt.get(key) ?? -Infinity);
    if (zap < 0.28 && !reducedMotion) view.sprite.tint = Math.floor(zap / 0.05) % 2 ? 0xffffff : 0xfff1a0;
    const sq = squash.get(key);
    if (sq && !reducedMotion) {
      const age = elapsed - sq.at, dur = sq.kind === 'land' ? 0.22 : 0.14;
      if (age >= dur) squash.delete(key);
      else {
        const k = age / dur, amount = (sq.kind === 'land' ? 0.24 : -0.16) * Math.sin(Math.PI * (1 - k) * 0.5) * (1 - k);
        view.sprite.scale.y *= 1 - amount;
        view.sprite.scale.x *= 1 + amount * 0.6;
      }
    }
  }

  // ---------------------------------------------------------------- per frame
  let riseWas = 0, disposed = false;
  function update({ elapsed, dt }) {
    const tide = state.relay?.tide;
    if (!tide) return;
    const level = smooth(tide.level), raise = clamp01(tide.raise);
    flood.visible = level > 0.002;
    flood.alpha = level;
    waves.forEach((tile, k) => {
      tile.visible = level > 0.05;
      tile.alpha = level * (k ? 0.2 : 0.3);
      if (!reducedMotion) { tile.tilePosition.x = elapsed * (k ? -5 : 8); tile.tilePosition.y = elapsed * (k ? 2 : 3) + Math.sin(elapsed * 0.7 + k) * 3; }
    });
    const rising = raise > riseWas + 1e-4, sinking = raise < riseWas - 1e-4;
    riseWas = raise;
    for (const dais of daises) {
      const step = raise <= 0 ? 0 : Math.min(R, Math.ceil(raise * R));
      dais.group.visible = step > 0;
      if (!step) continue;
      if (step !== dais.step) {
        dais.step = step;
        const name = step >= R ? `dais-${dais.id}` : `dais-${dais.id}-rise-${step}`;
        dais.stone.texture = frame(name);
        const [, , , , x, y] = ART.frames[name];
        dais.stone.position.set(x, y);
      }
      dais.shadow.alpha = smooth((raise - 0.6) / 0.4) * 0.9;
      const pulse = reducedMotion ? 0.8 : 0.72 + 0.2 * Math.sin(elapsed * 2.1 + dais.k * 1.3);
      dais.back.alpha = dais.front.alpha = pulse * Math.min(1, raise * 1.5) * (0.55 + 0.45 * level);
      const breathe = reducedMotion ? 1 : 1 + 0.025 * Math.sin(elapsed * 2.1 + dais.k * 1.3);
      const sx = dais.d.r * 1.1 / ART.foam.rx * breathe;
      for (const ring of [dais.back, dais.front]) ring.scale.set(sx, sx * 0.78 * ART.foam.rx / ART.foam.ry);
      // Spray off the rim while the stone breaks the surface.
      if ((rising || sinking) && raise < 1 && elapsed >= dais.sprayAt && !reducedMotion) {
        dais.sprayAt = elapsed + (rich ? 0.035 : 0.08);
        const a = Math.random() * TAU, p = toWorld(dais.d.x + Math.cos(a) * dais.d.r, dais.d.y + dais.d.face + Math.sin(a) * dais.d.r * 0.78);
        fx.spawn({ x: p.x, y: p.y, vx: Math.cos(a) * 40, vy: -140 - Math.random() * 90, gravity: 520, texture: fx.textures.dot, tint: FOAM,
          scale: 0.45 + Math.random() * 0.35, scaleTo: 0.2, life: 0.55, alpha: 0.9, add: false });
      }
    }
    // Coral walls: rise with the daises, crack below half, fall to rubble, sink on the ebb.
    const seen = new Set(), tideIn = state.relay?.tide?.phase === 'WARNING' || state.relay?.tide?.phase === 'FLOOD';
    for (const prop of grid.props) {
      // A wall lowered on the ebb, or rubble once the tide is out, goes (it sinks below and is dropped).
      if (!prop.temporary || prop.owner !== 'arena-tide' || prop.retracted || (prop.destroyed && !tideIn)) continue;
      seen.add(prop.id);
      const entry = walls.get(prop.id) ?? wallView(prop);
      if (prop.hp !== entry.lastHp) { entry.lastHp = prop.hp; entry.hitAt = elapsed; }
      const step = Math.min(R, Math.ceil(Math.max(0.01, raise) * R));
      const share = prop.hp / Math.max(1, prop.maxHp);
      const name = prop.destroyed ? `wall-${entry.k}-rubble` : step < R ? `wall-${entry.k}-rise-${step}` : `wall-${entry.k}-${share < 0.5 ? 'cracked' : 'intact'}`;
      showWall(entry, name, elapsed);
      entry.shadow.alpha = prop.destroyed ? 0.4 : smooth((raise - 0.6) / 0.4) * 0.9;
      entry.container.zIndex = prop.destroyed ? entry.y - cell : entry.bottom;
      entry.bar.clear();
      if (!prop.destroyed && elapsed - entry.hitAt < 2.3) {
        const bw = 52, x = entry.x - bw / 2, y = entry.bottom - 84;
        entry.bar.rect(x, y, bw, 5).fill({ color: 0x111c2c, alpha: 0.85 });
        entry.bar.rect(x + 1, y + 1, (bw - 2) * share, 3).fill({ color: share > 0.4 ? 0xd0bc79 : 0xe59370 });
        entry.bar.zIndex = entry.bottom + 1;
      }
    }
    for (const [id, entry] of walls) {
      if (seen.has(id)) continue;
      entry.bar.clear();
      entry.sinking ??= { from: elapsed };
      const k = (elapsed - entry.sinking.from) / 0.8;
      if (k >= 1) { entry.container.destroy({ children: true }); entry.bar.destroy(); walls.delete(id); continue; }
      const step = Math.max(1, Math.ceil((1 - k) * (R - 1)));
      showWall(entry, entry.name.endsWith('rubble') ? entry.name : `wall-${entry.k}-rise-${step}`, elapsed);
      entry.shadow.alpha = 0.9 * (1 - k);
      if (entry.name.endsWith('rubble')) entry.container.alpha = 1 - k;
    }
    syncFloes(elapsed);
    drawCharge();
  }

  // ---------------------------------------------------------------- events: motion, splash and sound (no text)
  const splash = (x, y, count, speed, scale = 0.6) => {
    for (let n = 0; n < (rich ? count : Math.ceil(count / 2)); n++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      fx.spawn({ x: x + (Math.random() - 0.5) * 10, y, vx: Math.cos(a) * speed * (0.4 + Math.random() * 0.6), vy: Math.sin(a) * speed * (0.6 + Math.random() * 0.5),
        gravity: 620, texture: fx.textures.dot, tint: FOAM, scale: scale * (0.6 + Math.random() * 0.6), scaleTo: scale * 0.3, life: 0.5 + Math.random() * 0.2, alpha: 0.95, add: false });
    }
  };
  const ripple = (x, y, size = 0.5, life = 0.55, alpha = 0.6) => fx.spawn({ x, y, texture: fx.textures.ring, tint: FOAM, scale: 0.08, scaleTo: size, life, alpha, add: false });
  const sparks = (x, y, count, tint = 0xffe27a, speed = 220) => {
    for (let n = 0; n < (rich ? count : Math.ceil(count / 2)); n++) {
      const a = Math.random() * TAU;
      fx.spawn({ x, y, vx: Math.cos(a) * speed * (0.5 + Math.random() * 0.5), vy: Math.sin(a) * speed * 0.6 * (0.5 + Math.random() * 0.5), drag: 2.4,
        texture: fx.textures.spark, tint, scale: 1, scaleTo: 0.2, life: 0.28 + Math.random() * 0.12, alpha: 1, add: true, align: true });
    }
  };
  const shards = (x, y, count, tint = 0xd8f6ff) => {
    for (let n = 0; n < (rich ? count : Math.ceil(count / 2)); n++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      fx.spawn({ x, y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 150, gravity: 460, texture: fx.textures.shard, tint, scale: 0.9, scaleTo: 0.4, life: 0.4, alpha: 1, add: false, spin: 6 });
    }
  };
  const mid = grid.cols * cell / 2, zapAt = new Map();
  /** Returns true when the scene's own handling of this event should be skipped. */
  function onEvent(event, elapsed) {
    switch (event.type) {
      case 'TIDE_WARNING':
        fx.cue('tideRumble', mid); fx.trauma(0.14);
        for (const dais of daises) { const p = toWorld(dais.d.x, dais.d.y + dais.d.face); ripple(p.x, p.y, dais.d.r / 40, 0.9, 0.55); }
        return true;
      case 'TIDE_FLOOD':
        fx.cue('tideFlood', mid); fx.trauma(0.22);
        for (let n = 0; n < (rich ? 10 : 5); n++) {
          const x = (0.1 + 0.8 * Math.random()) * grid.cols * cell, y = (0.15 + 0.7 * Math.random()) * grid.rows * cell;
          if (grid.surfaceAt(x, y) === 'WATER') { splash(x, y, 5, 200, 0.5); ripple(x, y, 0.9, 0.8, 0.5); }
        }
        return true;
      case 'TIDE_EBB':
        fx.cue('tideEbb', mid);
        return true;
      case 'TIDE_HOP': {
        fx.cue('tideHop', event.x); splash(event.x, event.y, 6, 170, 0.55); ripple(event.x, event.y, 0.5);
        squash.set(event.side, { kind: 'hop', at: elapsed });
        return true;
      }
      case 'TIDE_LAND':
        fx.cue('tideLand', event.x); fx.trauma(0.05);
        for (let n = 0; n < (rich ? 6 : 3); n++) fx.spawn({ x: event.x + (n - 2.5) * 6, y: event.y, vx: (n - 2.5) * 28, vy: -30, drag: 3, texture: fx.textures.dot,
          tint: 0xe8dcc0, scale: 0.6, scaleTo: 0.2, life: 0.35, alpha: 0.7, add: false });
        squash.set(event.side, { kind: 'land', at: elapsed });
        return true;
      case 'TIDE_SINK':
        fx.cue('tideSink', event.x); fx.trauma(0.18);
        splash(event.x, event.y, 14, 300, 0.75); ripple(event.x, event.y, 0.9, 0.7, 0.7);
        return true;
      case 'TIDE_PULL': {
        fx.cue('tidePull', event.x); fx.trauma(0.12);
        // A spout carries the body from where it sank to the dais.
        splash(event.fromX, event.fromY, 8, 260, 0.6);
        for (let n = 0; n <= 8; n++) {
          const k = n / 8, x = event.fromX + (event.x - event.fromX) * k, y = event.fromY + (event.y - event.fromY) * k - Math.sin(Math.PI * k) * 46;
          fx.spawn({ x, y, vy: -20, texture: fx.textures.dot, tint: FOAM, scale: 0.7, scaleTo: 0.2, life: 0.25 + k * 0.35, alpha: 0.85, add: false });
        }
        splash(event.x, event.y, 6, 160, 0.5); ripple(event.x, event.y, 0.6);
        return true;
      }
      case 'TIDE_CHARGE':
        fx.cue('tideZap', event.x); fx.trauma(0.08);
        sparks(event.x, event.y, 12); ripple(event.x, event.y, Math.min(2.4, (event.cells ?? 10) / 18), 0.45, 0.8);
        return true;
      case 'TIDE_SHOCK': {
        fx.cue(event.first ? 'paralyze' : 'tideZap', event.x);
        sparks(event.x, event.y - 30, event.first ? 14 : 7, 0xfff4a8, event.first ? 260 : 180);
        if (event.first) fx.trauma(0.1);
        zapAt.set(event.side, elapsed);
        return true;
      }
      case 'TIDE_FREEZE':
        fx.cue('freezeSnap', event.x);
        shards(event.x, event.y, 8); ripple(event.x, event.y, 0.7, 0.4, 0.7);
        return true;
      case 'TIDE_THAW':
        fx.cue('tideThaw', event.x);
        for (let n = 0; n < (rich ? 8 : 4); n++) fx.spawn({ x: event.x + (Math.random() - 0.5) * 40, y: event.y - 6, vy: -70 - Math.random() * 50, drag: 1.2,
          texture: fx.textures.dot, tint: 0xf4fbff, scale: 0.8, scaleTo: 1.6, life: 0.7, alpha: 0.45, add: false });
        return true;
      case 'ICE_FORM': {
        // Floes form a whole trail at once: a chip off every third cell, and the floe itself pops up.
        if ((event.cell ?? hash(Math.round(event.x) * 7 + Math.round(event.y))) % 3 === 0) shards(event.x, event.y, 2);
        return true;
      }
      case 'ICE_MELT':
        splash(event.x, event.y, 3, 120, 0.45); ripple(event.x, event.y, 0.4, 0.4, 0.5);
        return true;
      case 'TEMP_PROP_SPAWN':
        if (event.owner !== 'arena-tide') return false;
        ripple(event.x, event.y, 0.9, 0.8, 0.6); splash(event.x, event.y, 6, 220, 0.55);
        return true;
      case 'TEMP_PROP_SINK':
        if (event.owner !== 'arena-tide') return false;
        ripple(event.x, event.y, 0.9, 0.8, 0.6); splash(event.x, event.y, 5, 160, 0.5);
        return true;
      default:
        return false;
    }
  }

  return {
    update,
    onEvent,
    bodyLook,
    afterBody,
    /** The flood draws every floe on this field; the scene's square ice cells stay off. */
    ownsIce: true,
    ownsProp: (prop) => prop.owner === 'arena-tide',
    diagnostics: () => ({ level: state.relay?.tide?.level ?? 0, raise: state.relay?.tide?.raise ?? 0, floes: floeViews.size, walls: walls.size,
      charged: Array.prototype.reduce.call(grid.charge, (n, s) => n + (s > 0 ? 1 : 0), 0) }),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const g of collars.values()) g.destroy();
      collars.clear();
      for (const entry of walls.values()) { entry.container.destroy({ children: true }); entry.bar.destroy(); }
      walls.clear();
      for (const sprite of [...slabPool, ...topPool]) sprite.destroy();
      arcs.destroy();
      under.destroy({ children: true });
      floes.destroy({ children: true });
    }
  };
}
