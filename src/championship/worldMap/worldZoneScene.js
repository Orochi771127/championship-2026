// World map: one zone on screen (batch 1, 2026-11-30).
//
// Mounts one hunt map through the hunt's own loader (maps and hunt data are only read), and over it
// draws this mode's bodies, bullets, telegraphs, chests, exits, warp points, extraction beacon and fog.
// The battle is whatever createZoneBattle returned (WORLD_MAP_WORK_SPLIT_2026-11-30): this file only
// reads its state and events. The session (worldMapSession.js) owns the HUD, input and zone changes.
// One Pixi application, its one ticker (driven by the session), nothing saved.

import { loadHuntThreeMap } from '../presentation/vs2/huntThree/loadHuntThreeMap.mjs';
import { huntThreeProductionRequest } from '../presentation/vs2/huntThree/manifestBindings.mjs';
import { projectionForManifest } from '../presentation/vs2/huntThree/projection.mjs';
import { actorLocalQuad } from '../presentation/vs2/huntThree/actorBounds.mjs';
import { reviewedMoveRate } from '../presentation/dataArena/dataArenaReviewedMotion.js';
import { WORLD_TILE, WORLD_ZONE_SIZE, WORLD_ZONE_TILES } from './worldZoneTerrain.js';
import { FOG_UNSEEN, WORLD_SIGHT_TILES } from './worldFog.js';
// The batched body layer, shared with the hunt since 2026-11-30 (it began here as worldActorLayer.mjs).
import { createBatchedActorLayer as createWorldActorLayer } from '../presentation/vs2/huntThree/batchedActorLayer.mjs';
import { createDeepWaterLook } from '../presentation/vs2/huntThree/deepWaterLook.mjs';
import { huntWaterTint, huntDeepWaterTint, HUNT_GROUND_CONTACT } from '../presentation/vs2/huntThree/groundContact.mjs';
import { huntDeepWaterForMap } from '../hunt/huntDeepWater.js';
import { createWorldBulletLayer } from './worldBulletLayer.mjs';
import { createWorldEventModels } from './worldEventModels.mjs';
import { createWorldLootFx } from './worldLootFx.js';
import { uiText as T } from '../text/uiText.js';
import { createWindupPoses, poseQuad, markDashes } from './worldWindupPose.js';

const PHONE_VIEW_WIDTH = 512;              // world px across on a phone: the hunt's own distance
const DESKTOP_VIEW_WIDTH = 48 * WORLD_TILE; // desktop sees 48 tiles across, not the hunt's ~89
const SOUTH_EDGE_UNDER_HAND = 0.14;      // upright phone: share of the view that may show past the south edge (the card hand covers it)
// Screen px the view may show past the north edge, under the top HUD (danger meter, level, minimap). Upright keeps
// room for a notch above that HUD (about the south edge's share); screen px, so it holds at every zoom.
const NORTH_EDGE_UNDER_HUD_PX = Object.freeze({ UPRIGHT: 112, WIDE: 64 });
const ROLE_HEIGHT = Object.freeze({ PARTNER: 46, RIVAL_PARTNER: 46, MINION: 34, ELITE: 46, BOSS: 96, TAMER: 40, RIVAL_TAMER: 40 });
const OWN = new Set(['TAMER', 'PARTNER']);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

const fetchJson = async (url, signal) => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`WORLD_ZONE_HTTP_${response.status} ${url}`);
  return response.json();
};

function exitBand(exit) {
  const from = exit.from * WORLD_TILE, to = (exit.to + 1) * WORLD_TILE, depth = 1.5 * WORLD_TILE, size = WORLD_ZONE_SIZE;
  if (exit.side === 'N') return { x: from, y: 0, w: to - from, h: depth, ax: (from + to) / 2, ay: depth * 2.4, dir: -Math.PI / 2 };
  if (exit.side === 'S') return { x: from, y: size - depth, w: to - from, h: depth, ax: (from + to) / 2, ay: size - depth * 2.4, dir: Math.PI / 2 };
  if (exit.side === 'W') return { x: 0, y: from, w: depth, h: to - from, ax: depth * 2.4, ay: (from + to) / 2, dir: Math.PI };
  return { x: size - depth, y: from, w: depth, h: to - from, ax: size - depth * 2.4, ay: (from + to) / 2, dir: 0 };
}

/**
 * art: { bodyOf(unit) -> {actor, sprite} | null, sheetTexture(unit, time) -> texture | null, sheetHeight?(unit),
 *   ready?(unit), pending?(unit): its own species' art is loaded / is still owed (the body is rebuilt once it is in) }.
 *   A unit with no body is drawn from a plain sheet at 2 world px per art px (the tamer, fodder minions).
 * zoneName(mapId) -> text shown on exits. fog: this zone's createWorldFog() for the trip.
 */
/**
 * fx: batch 2's move effects (worldBattleFx.js), optional. fx(context) -> { frame(events, dtMs), dispose() }.
 * The context gives { PIXI, world, ground, front, liftAt, heightAt, camera, battle, freeze, shake }:
 * `ground` draws under the fog with the telegraphs, `front` over the bodies' bars; both are in world px.
 */
export async function mountZoneScene({ PIXI, stage, zone, terrain, battle, fog, art, zoneName = id => id, fx = null, coinTexture = null, onCollect = () => {}, signal }) {
  const app = stage.app, fieldId = zone.fieldId;
  const request = huntThreeProductionRequest(globalThis.location, fieldId);
  if (!request) throw new Error('WORLD_ZONE_MAP_NOT_ALLOWED_HERE');
  const manifest = await fetchJson(new URL(request.directory + request.manifest.file, globalThis.location.href), signal);
  const projection = projectionForManifest(manifest);
  let heights = null;
  if (manifest.groundHeights) {
    const grid = await fetchJson(new URL(request.directory + manifest.groundHeights.file, globalThis.location.href), signal);
    // Authored maps list [x, y, h]; the two baked maps (hm01, hm08) carry a grid[y][x] with null for no ground.
    heights = Array.isArray(grid.heights) ? new Map(grid.heights.map(([x, y, h]) => [y * WORLD_ZONE_TILES + x, h]))
      : new Map((grid.grid ?? []).flatMap((row, y) => row.map((h, x) => [y * WORLD_ZONE_TILES + x, h]).filter(([, h]) => Number.isFinite(h))));
  }
  const flatHeight = manifest.flatSupport?.height ?? 0;
  // Height of the ground under a point: its own tile, else the nearest measured tile within four.
  const heightAt = (x, y) => {
    if (!heights) return flatHeight;
    const tx = clamp(Math.floor(x / WORLD_TILE), 0, WORLD_ZONE_TILES - 1), ty = clamp(Math.floor(y / WORLD_TILE), 0, WORLD_ZONE_TILES - 1);
    const exact = heights.get(ty * WORLD_ZONE_TILES + tx);
    if (Number.isFinite(exact)) return exact;
    for (let ring = 1; ring <= 4; ring++) for (let dy = -ring; dy <= ring; dy++) for (let dx = -ring; dx <= ring; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== ring) continue;
      const near = heights.get(clamp(ty + dy, 0, WORLD_ZONE_TILES - 1) * WORLD_ZONE_TILES + clamp(tx + dx, 0, WORLD_ZONE_TILES - 1));
      if (Number.isFinite(near)) return near;
    }
    return 0;
  };
  const liftAt = (x, y) => projection.k * projection.c * heightAt(x, y);

  // HUNT_DEEP_WATER_20261223: water and ice partners swim in the deep, the others wade a little deeper. Drawing only,
  // from a body's place and species: everybody crosses the sea as before. Null on a map without deep water. The
  // player's own two bodies get the same look inside the hunt map.
  const deepWater = huntDeepWaterForMap(manifest.map), deepLook = createDeepWaterLook(deepWater, { elevationSin: projection.s });
  const rippleOf = { radiusX: 0, radiusY: 0, alpha: 0 };   // one for all bodies, read at once by the layer
  let layer = null, bullets = null, standing = null, mapFailure = null;
  const map = await loadHuntThreeMap({
    stage, signal,
    // This mode's bodies and bullets join the hunt map's own scene through the loader's extension point.
    sceneExtension: ({ THREE, GLTFLoader, DRACOLoader, dracoDecoderPath, scene, feet, map: fieldProjection, manifest: { map: mapKey }, actorLightUniforms, clearGround }) => {
      layer = createWorldActorLayer({ THREE, scene: feet, lift: feet.position.y, map: fieldProjection, light: actorLightUniforms,
        water: deepWater ? { tint: huntWaterTint(mapKey, manifest.kit?.liquid), deepTint: huntDeepWaterTint(mapKey, manifest.kit?.liquid), kc: fieldProjection.k * fieldProjection.c } : null });
      bullets = createWorldBulletLayer({ THREE, scene, map: fieldProjection });
      // Stall, shrine, spring, chests, warp gates and the beacon are models in the map's own light.
      standing = createWorldEventModels({ THREE, GLTFLoader, DRACOLoader, dracoDecoderPath, scene, map: fieldProjection, mapKey, fieldId, signal, clearGround,
        calm: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false });
      return { update: standing.update, dispose: () => { standing.dispose(); layer.dispose(); bullets.dispose(); } };
    },
    fieldArt: { getDiagnostics: () => ({ fieldId, frameIndex: 0 }) },
    fieldSource: { field: { getView: () => ({ worldWidthPx: WORLD_ZONE_SIZE, worldHeightPx: WORLD_ZONE_SIZE }) } },
    onFallback: error => { mapFailure = error; }
  });
  if (!map) throw mapFailure ?? new Error('WORLD_ZONE_MAP_UNAVAILABLE');
  if (!layer || !bullets || !standing) { map.dispose(); throw new Error('WORLD_ZONE_LAYER_UNAVAILABLE'); }
  // A zone without its models is a zone that did not load: the session says so and offers the way back.
  // The same for a trip that was left while they were read: nothing may be put on the stage any more.
  try { await standing.ready; signal?.throwIfAborted(); } catch (error) { map.dispose(); throw error; }

  // Bodies keep a hunt-shaped node: the tamer and partner go through the hunt's full shadow path,
  // everything else through this mode's batched layer.
  const snapshot = Object.freeze({ authority: 'HUNT_CHARACTER_PRESENTATION.v1', geometry: Object.freeze({ blank: false }), sequenceId: 0 });
  const views = new Map();
  // A pack that comes back has new bodies: the old ones go, with their sprite (its texture belongs to the art).
  function retireView(id, view) {
    if (!view.node.characterSprite.destroyed) view.node.characterSprite.destroy();
    views.delete(id); spentUntil.delete(id); deepLook?.remove(id);
  }
  function retireGone(state) {
    if (views.size <= state.enemies.length + 2) return;
    const here = new Set([state.tamer.id, state.partner.id]);
    for (const unit of state.enemies) here.add(unit.id);
    for (const [id, view] of views) if (!here.has(id)) { retireView(id, view); art.forget?.(id); }
  }
  function viewOf(unit) {
    let view = views.get(unit.id);
    // Burst evolution swaps the partner's species: rebuild its body once the new art is loaded.
    if (view && view.speciesKey !== (art.speciesOf?.(unit) ?? null) && art.ready?.(unit)) {
      retireView(unit.id, view); view = null;
    }
    if (view) return view;
    const body = art.bodyOf(unit);
    const sprite = body?.sprite ?? new PIXI.Sprite(art.sheetTexture(unit, 0) ?? PIXI.Texture.WHITE);
    if (!body) { sprite.anchor.set(0.5, 1); sprite.scale.set(2); }
    sprite.x = 0; sprite.y = 0;
    const node = {
      characterSprite: sprite, scale: { x: 1, y: 1 }, visible: true, alpha: 1, rotation: 0,
      contactShadow: { x: 0, y: 0, scale: { x: 1, y: 1 }, alpha: 1, visible: true, rotation: 0 },
      threeContactEllipses: [], nativeFramePresenter: { getSnapshot: () => snapshot }
    };
    view = { unit, node, actor: body?.actor ?? null, castSeen: unit.castId, height: (body ? null : art.sheetHeight?.(unit)) ?? ROLE_HEIGHT[unit.kind] ?? 40, owned: !body, speciesKey: art.pending?.(unit) ? null : art.speciesOf?.(unit) ?? null,
      wild: { wildId: `world:${unit.id}`, worldX: unit.x, worldY: unit.y, worldZ: 0, speciesId: unit.speciesId ?? null,
        instinct: unit.kind === 'ELITE' ? 'ELITE' : unit.kind === 'BOSS' ? 'ANCESTOR' : undefined } };
    views.set(unit.id, view);
    return view;
  }
  function poseBody(view, time) {
    const { unit, actor, node, wild } = view;
    wild.worldX = unit.x; wild.worldY = unit.y;
    if (frozenLeft > 0) return;
    if (!actor) { const texture = art.sheetTexture(unit, time); if (texture) node.characterSprite.texture = texture; return; }
    if (!actor.reviewedArena) return;
    if (unit.castId !== view.castSeen) {
      view.castSeen = unit.castId;
      const cast = { actionId: unit.castId, t: time, angle: unit.attackAngle, moveType: unit.kind === 'BOSS' ? 'RANGED' : 'MELEE' };
      actor.reviewedArena.observe({ type: 'CAST', ...cast }); actor.reviewedArena.observe({ type: 'CAST_RELEASE', ...cast });
    }
    const sample = actor.reviewedArena.sample({ time, hp: unit.hp, vx: unit.vx, vy: unit.vy, facing: unit.facing, hit: time < (unit.flashUntil ?? unit.hitUntil),
      attack: false, castId: unit.castId, angle: time < unit.attackUntil ? unit.attackAngle : null, moveRate: reviewedMoveRate(unit.vx, unit.vy, 130) });
    if (!sample?.geometry) return;
    const scale = view.height / (sample.geometry.referenceHeight ?? 64) / (sample.geometry.scale ?? 4);
    node.characterSprite.scale.set(scale * (sample.mirrorX ? -1 : 1), scale);
  }

  // This mode's own 2D layers, in world px, over the map.
  const world = new PIXI.Container(), marks = new PIXI.Graphics(), bars = new PIXI.Graphics(), floaters = new PIXI.Container(), labels = new PIXI.Container();
  const fogCanvas = document.createElement('canvas'); fogCanvas.width = fogCanvas.height = WORLD_ZONE_TILES;
  const fogContext = fogCanvas.getContext('2d'), fogPixels = fogContext.createImageData(WORLD_ZONE_TILES, WORLD_ZONE_TILES);
  const fogTexture = PIXI.Texture.from(fogCanvas); fogTexture.source.scaleMode = 'linear';
  const fogSprite = new PIXI.Sprite(fogTexture); fogSprite.width = fogSprite.height = WORLD_ZONE_SIZE;
  const fxGround = new PIXI.Container(), fxFront = new PIXI.Container(), lootLayer = new PIXI.Container();
  world.addChild(marks, fxGround, lootLayer, bars, fogSprite, labels, fxFront, floaters);
  app.stage.addChild(world);
  const textStyle = (size, fill) => ({ fontFamily: 'system-ui, "Microsoft JhengHei", sans-serif', fontSize: size, fontWeight: '800', fill, stroke: { color: 0x10141c, width: 3 } });
  // Each exit names the zone it leads to.
  for (const exit of zone.exits) {
    const band = exitBand(exit), label = new PIXI.Text({ text: `→ ${zoneName(exit.toMap)}`, style: textStyle(12, 0xffe680) });
    label.anchor.set(0.5); label.position.set(band.ax, band.ay - liftAt(band.ax, band.ay) - 14); labels.addChild(label);
  }

  // The fog as drawn (FOG_SMOOTH_20261207). The rules keep their tile states (worldFog.js, updated every 0.12 s);
  // the picture follows the watchers' exact positions every frame, so its rim glides instead of stepping a whole
  // tile at a time (the Owner's phone recording: the dark edge jumped as the tamer and partner moved).
  // Darkness per tile = the lesser of: what was explored (never seen 236, seen 132, eased in as sight sweeps over
  // it) and the sight around each watcher (clear to R - 2.5 tiles, full dark by R + 1.5).
  const size = WORLD_ZONE_TILES, R = WORLD_SIGHT_TILES, UNSEEN = 236, SEEN = 132;
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const explored = new Float32Array(size * size);
  {
    // A zone entered again this trip starts from the tiles seen so far, with the old softened rim.
    const raw = new Float32Array(explored.length), tmp = new Float32Array(explored.length);
    for (let i = 0; i < raw.length; i++) raw[i] = fog.state[i] === FOG_UNSEEN ? 0 : 1;
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x; tmp[i] = (raw[i] * 2 + raw[x > 0 ? i - 1 : i] + raw[x < size - 1 ? i + 1 : i]) / 4; }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = y * size + x; raw[i] = (tmp[i] * 2 + tmp[y > 0 ? i - size : i] + tmp[y < size - 1 ? i + size : i]) / 4; }
    }
    explored.set(raw);
    const data = fogPixels.data;
    for (let i = 0; i < explored.length; i++) { const at = i * 4; data[at] = 6; data[at + 1] = 10; data[at + 2] = 18; data[at + 3] = UNSEEN - (UNSEEN - SEEN) * explored[i]; }
    fogContext.putImageData(fogPixels, 0, 0);
    fogTexture.source.update();
  }
  let fogBox = null, fogEyes = null;
  function paintFog(watchers) {
    // Tile-space centres (a tile's centre is at +0.5), and the box this frame and the last one touch.
    const eyes = watchers.map(unit => ({ x: unit.x / WORLD_TILE - 0.5, y: unit.y / WORLD_TILE - 0.5 })), reach = R + 2;
    // Standing still uploads nothing (a phone pays for every texture upload).
    const key = eyes.map(eye => `${Math.round(eye.x * 50)},${Math.round(eye.y * 50)}`).join(';');
    if (key === fogEyes) return;
    fogEyes = key;
    let box = null;
    for (const eye of eyes) {
      const b = { x0: Math.floor(eye.x - reach), y0: Math.floor(eye.y - reach), x1: Math.ceil(eye.x + reach), y1: Math.ceil(eye.y + reach) };
      box = box ? { x0: Math.min(box.x0, b.x0), y0: Math.min(box.y0, b.y0), x1: Math.max(box.x1, b.x1), y1: Math.max(box.y1, b.y1) } : b;
    }
    const dirty = box && fogBox ? { x0: Math.min(box.x0, fogBox.x0), y0: Math.min(box.y0, fogBox.y0), x1: Math.max(box.x1, fogBox.x1), y1: Math.max(box.y1, fogBox.y1) } : box ?? fogBox;
    fogBox = box;
    if (!dirty) return;
    const x0 = Math.max(0, dirty.x0), y0 = Math.max(0, dirty.y0), x1 = Math.min(size - 1, dirty.x1), y1 = Math.min(size - 1, dirty.y1);
    if (x1 < x0 || y1 < y0) return;
    const data = fogPixels.data;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      let near = Infinity;
      for (const eye of eyes) near = Math.min(near, Math.hypot(x - eye.x, y - eye.y));
      const i = y * size + x;
      explored[i] = Math.max(explored[i], 1 - smooth(R - 1, R + 1, near));
      const remembered = UNSEEN - (UNSEEN - SEEN) * explored[i];
      data[i * 4 + 3] = Math.min(remembered, UNSEEN * smooth(R - 2.5, R + 1.5, near));
    }
    fogContext.putImageData(fogPixels, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    fogTexture.source.update();
  }
  paintFog([]);

  // Camera: follows the tamer and looks a little ahead of the way they walk.
  const start = battle.state.tamer;
  const camera = { left: 0, top: 0, scale: 1, cx: start.x, cy: start.y, aheadX: 0, aheadY: 0 };
  function placeCamera(dt) {
    const width = app.screen.width, height = app.screen.height;
    const across = width < 700 ? PHONE_VIEW_WIDTH : Math.min(DESKTOP_VIEW_WIDTH, width);
    camera.scale = Math.max(width / across, height / WORLD_ZONE_SIZE, width / WORLD_ZONE_SIZE);
    const tamer = battle.state.tamer, ease = 1 - Math.exp(-dt * 4);
    camera.aheadX += (clamp(tamer.vx, -120, 120) * 0.35 - camera.aheadX) * ease;
    camera.aheadY += (clamp(tamer.vy, -120, 120) * 0.35 - camera.aheadY) * ease;
    const spanX = width / camera.scale, spanY = height / camera.scale;
    // Upright phone: the card hand and supplies fill the bottom, so the tamer sits a little above centre.
    const upright = width < 700 && height > width, biasX = 0, biasY = upright ? spanY * 0.1 : 0;
    camera.cx = clamp(tamer.x + camera.aheadX + biasX, spanX / 2, WORLD_ZONE_SIZE - spanX / 2);
    // ...and at the zone's south edge the view may run a little past the map, under that hand: clamped to the
    // map alone, a tamer who had just come in from the south stood behind the cards (2026-12-18 play test).
    const under = upright ? spanY * SOUTH_EDGE_UNDER_HAND : 0;
    // The same at the north edge, under the top HUD: clamped to the map alone, a tamer who had just come in from
    // the north stood behind the danger meter (2026-12-18 official-site test F11).
    const over = (upright ? NORTH_EDGE_UNDER_HUD_PX.UPRIGHT : NORTH_EDGE_UNDER_HUD_PX.WIDE) / camera.scale;
    camera.cy = clamp(tamer.y - liftAt(tamer.x, tamer.y) + camera.aheadY + biasY, spanY / 2 - over, WORLD_ZONE_SIZE - spanY / 2 + under);
    camera.left = camera.cx - spanX / 2; camera.top = camera.cy - spanY / 2;
    // Shake (drawing only): a decaying offset on the world layer; the map, the battle and the HUD stay still.
    shakeLeft = Math.max(0, shakeLeft - dt);
    const amount = shakeLeft > 0 && !reducedMotion ? shakePower * (shakeLeft / shakeTotal) : 0;
    const jitterX = amount ? (Math.random() * 2 - 1) * amount : 0, jitterY = amount ? (Math.random() * 2 - 1) * amount : 0;
    world.scale.set(camera.scale); world.position.set(-camera.left * camera.scale + jitterX, -camera.top * camera.scale + jitterY);
    return { spanX, spanY };
  }

  const rings = [], texts = [];
  // SPENT bodies (batch 2): id -> the time they stand open until. Wind-up poses: worldWindupPose.js.
  const spentUntil = new Map(), windups = createWindupPoses();
  function arcPoints(x, y, radius, from, to) {
    const steps = Math.max(8, Math.ceil(Math.abs(to - from) * radius / 14)), points = [];
    for (let i = 0; i <= steps; i++) { const a = from + (to - from) * i / steps; points.push([x + Math.cos(a) * radius, y + Math.sin(a) * radius]); }
    return points;
  }
  // A closed outline drawn as dashes that crawl along it (12 px on, 8 off): the mark is still moving.
  function dashed(points, edge) {
    const runs = markDashes(points, battle.state.time * 40);
    for (let i = 0; i < runs.length; i += 4) marks.moveTo(runs[i], runs[i + 1]).lineTo(runs[i + 2], runs[i + 3]);
    marks.stroke(edge);
  }
  // A card being aimed (the HUD's hand): the tamer's reach and where it would land, in ground px.
  let aim = null;
  // Hit-stop is drawing only (juicy-monster-ui): bodies hold their drawn frame while the battle runs on.
  const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  let frozenLeft = 0, shakeLeft = 0, shakeTotal = 1, shakePower = 0;
  const freeze = seconds => { if (Number.isFinite(seconds) && seconds > 0) frozenLeft = Math.max(frozenLeft, Math.min(seconds, 0.2)); };
  const shake = (px, seconds = 0.25) => { if (!(px > 0)) return; shakePower = Math.max(amountNow(), Math.min(px, 14)); shakeTotal = shakeLeft = seconds; };
  const amountNow = () => shakeLeft > 0 ? shakePower * (shakeLeft / shakeTotal) : 0;
  let effects = null;
  function floatText(x, y, text, color, coin = false) {
    if (texts.length >= 24) texts.shift().node.destroy({ children: true });
    const label = new PIXI.Text({ text, style: textStyle(13, color) });
    let node = label;
    if (coin && coinTexture) {
      // Money that floats up wears the game's coin: the picture, then the amount, centred as one.
      const mark = new PIXI.Sprite(coinTexture), size = 13, gap = 2, left = -(size + gap + label.width) / 2;
      mark.anchor.set(0, 1); mark.width = mark.height = size; mark.position.set(left, 0);
      label.anchor.set(0, 1); label.position.set(left + size + gap, 0);
      node = new PIXI.Container(); node.addChild(mark, label);
    } else label.anchor.set(0.5, 1);
    node.position.set(x, y); floaters.addChild(node);
    texts.push({ node, at: battle.state.time, y });
  }
  function drawMarks(time) {
    const state = battle.state;
    marks.clear();
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    // Exits: a golden band on the border and a chevron pointing out.
    for (const exit of zone.exits) {
      const band = exitBand(exit), y = band.ay - liftAt(band.ax, band.ay);
      marks.rect(band.x, band.y - liftAt(band.ax, band.ay), band.w, band.h).fill({ color: 0xffd34d, alpha: 0.28 + 0.2 * pulse });
      const c = Math.cos(band.dir), s = Math.sin(band.dir), tip = 10 + 3 * pulse;
      marks.poly([band.ax + c * tip, y + s * tip, band.ax - s * 7 - c * 4, y + c * 7 - s * 4, band.ax + s * 7 - c * 4, y - c * 7 - s * 4])
        .fill({ color: 0xffe680, alpha: 0.95 }).stroke({ color: 0x5a3c00, width: 1.5 });
    }
    // The way out: its beacon is a model (worldEventModels.mjs); the ground round it calls with one spreading ring.
    const out = zone.spawns?.extraction;
    if (out && fog.stateAt(out.x, out.y) !== FOG_UNSEEN) {
      const y = out.y - liftAt(out.x, out.y);
      marks.circle(out.x, y, 30).stroke({ color: 0x7dffb0, width: 2, alpha: 0.55 });
      marks.circle(out.x, y, 30 * (0.4 + 0.6 * ((time * 0.8) % 1))).stroke({ color: 0xc8ffe0, width: 2, alpha: 1 - ((time * 0.8) % 1) });
    }
    // The partner's own zone moves (friendly) are batch 2's effects to draw; a cancelled mark is gone.
    for (const mark of state.telegraphs ?? []) {
      if (mark.friendly || mark.cancelled) continue;
      const lift = liftAt(mark.x, mark.y), y = mark.y - lift;
      const progress = clamp((time - mark.startedAt) / (mark.hitsAt - mark.startedAt), 0, 1), struck = time >= mark.hitsAt;
      // A tracking mark (it creeps after its foe or turns) is dashed until it commits at lockAt, solid after.
      const tracking = !struck && time < (mark.lockAt ?? -Infinity);
      const fill = struck ? { color: 0xfff1c0, alpha: 0.5 } : { color: 0xff2a1a, alpha: tracking ? 0.14 : 0.22 }, edge = { color: struck ? 0xffffff : 0xff5a3c, width: tracking ? 3 : 2, alpha: 0.95 };
      const inner = { color: 0xff3b24, alpha: 0.42 };
      const outline = points => (tracking ? dashed(points, edge) : marks.poly(points.flat()).stroke(edge));
      if (mark.shape === 'CIRCLE') {
        marks.circle(mark.x, y, mark.radius).fill(fill);
        outline(arcPoints(mark.x, y, mark.radius, 0, Math.PI * 2));
        if (!struck) marks.circle(mark.x, y, mark.radius * progress).fill(inner);
      } else if (mark.shape === 'RING') {
        marks.circle(mark.x, y, mark.radius).fill(fill).circle(mark.x, y, mark.inner).cut();
        outline(arcPoints(mark.x, y, mark.radius, 0, Math.PI * 2)); outline(arcPoints(mark.x, y, mark.inner, 0, Math.PI * 2));
        if (!struck) marks.circle(mark.x, y, mark.inner + (mark.radius - mark.inner) * progress).stroke({ color: 0xffd0c0, width: 3, alpha: 0.9 });
      } else if (mark.shape === 'CONE') {
        const sector = radius => marks.moveTo(mark.x, y).arc(mark.x, y, radius, mark.angle - mark.spread, mark.angle + mark.spread).closePath();
        sector(mark.radius).fill(fill);
        outline([[mark.x, y], ...arcPoints(mark.x, y, mark.radius, mark.angle - mark.spread, mark.angle + mark.spread)]);
        if (!struck) sector(mark.radius * progress).fill(inner);
      } else {
        const cos = Math.cos(mark.angle), sin = Math.sin(mark.angle), w = mark.halfWidth;
        const corners = length => [[mark.x - sin * w, y + cos * w], [mark.x + sin * w, y - cos * w],
          [mark.x + cos * length + sin * w, y + sin * length - cos * w], [mark.x + cos * length - sin * w, y + sin * length + cos * w]];
        marks.poly(corners(mark.length).flat()).fill(fill);
        outline(corners(mark.length));
        if (!struck) marks.poly(corners(mark.length * progress).flat()).fill(inner);
      }
    }
    // The tamer's dodge: a short streak behind it while it dashes; recall: a ring round the tamer.
    const tamer = state.tamer, roll = tamer.dodge;
    if (roll && time < roll.until) {
      const ty = tamer.y - liftAt(tamer.x, tamer.y) - 14, speed = Math.hypot(roll.vx, roll.vy) || 1, ux = roll.vx / speed, uy = roll.vy / speed;
      for (let i = 1; i <= 3; i++) marks.circle(tamer.x - ux * i * 9, ty - uy * i * 9, 9 - i * 2).fill({ color: 0xc8f4ff, alpha: 0.5 - i * 0.12 });
    }
    if (state.recallUntil > time && tamer.hp > 0) {
      const ty = tamer.y - liftAt(tamer.x, tamer.y);
      marks.circle(tamer.x, ty, 40 + 4 * Math.sin(time * 6)).stroke({ color: 0xffe066, width: 2, alpha: 0.7 });
    }
    // An elite or boss spent after its attack (batch 2's SPENT): a pulsing gold ring at its feet and
    // three stars round its head say "hit it now"; its body slumps and pants (in the body pass).
    for (const unit of state.enemies) {
      if (!(spentUntil.get(unit.id) > time) || unit.hp <= 0 || !fog.visibleAt(unit.x, unit.y)) continue;
      const y = unit.y - liftAt(unit.x, unit.y), head = y - (views.get(unit.id)?.height ?? 40) * 0.9, beat = 0.5 + 0.5 * Math.sin(time * 9);
      const r = (unit.radius ?? 16) + 10;
      marks.ellipse(unit.x, y, r * (1 + 0.12 * beat), r * 0.46 * (1 + 0.12 * beat)).stroke({ color: 0xffd34d, width: 3, alpha: 0.6 + 0.35 * beat });
      for (let i = 0; i < 3; i++) {
        const a = time * 4 + i * Math.PI * 2 / 3, sx = unit.x + Math.cos(a) * r * 0.8, sy = head + Math.sin(a) * r * 0.25;
        marks.star(sx, sy, 4, 9, 4, a).fill({ color: 0xffe680, alpha: 0.95 }).stroke({ color: 0x5a3c00, width: 1.5 });
      }
    }
    if (aim) {
      const tamer = state.tamer, ty = tamer.y - liftAt(tamer.x, tamer.y), y = aim.y - liftAt(aim.x, aim.y);
      const edge = aim.foe ? 0xff8a5c : 0x9fd8ff;
      marks.circle(tamer.x, ty, aim.reach).stroke({ color: 0xfdf6e3, width: 2, alpha: 0.35 });
      marks.moveTo(tamer.x, ty - 14).lineTo(aim.x, y).stroke({ color: 0xfdf6e3, width: 2, alpha: 0.5 });
      marks.circle(aim.x, y, aim.radius).fill({ color: edge, alpha: 0.16 + 0.08 * pulse }).stroke({ color: edge, width: 3, alpha: 0.95 });
      marks.circle(aim.x, y, 5).fill({ color: 0xffffff, alpha: 0.95 });
    }
    for (const ring of rings) {
      const age = (time - ring.at) / ring.life;
      marks.circle(ring.x, ring.y, ring.radius * (0.25 + 0.75 * age)).stroke({ color: ring.color, width: 4 * (1 - age) + 1, alpha: 1 - age });
      if (age < 0.25) marks.circle(ring.x, ring.y, ring.radius * 0.8).fill({ color: ring.color, alpha: 0.35 * (1 - age * 4) });
    }
  }
  // WORLD_SIXTEEN_20261218: another entrant's name over their head, as any player's is; it turns red while they are after you.
  const nameTags = new Map(), hostileTamers = new Set();
  function drawNames(state) {
    hostileTamers.clear();
    for (const team of battle.rivals?.() ?? []) if (team.hostile) hostileTamers.add(team.tamerId);
    for (const tag of nameTags.values()) tag.seen = false;
    for (const unit of state.enemies) {
      if (unit.kind !== 'RIVAL_TAMER' || !unit.teamName || unit.hp <= 0 || !fog.visibleAt(unit.x, unit.y)) continue;
      let tag = nameTags.get(unit.id);
      if (!tag) {
        tag = { text: new PIXI.Text({ text: unit.teamName, style: textStyle(11, 0xffffff) }), seen: true };
        tag.text.anchor.set(0.5, 1); labels.addChild(tag.text); nameTags.set(unit.id, tag);
      }
      tag.seen = true;
      tag.text.tint = hostileTamers.has(unit.id) ? 0xff9a8a : 0xffffff;
      tag.text.position.set(unit.x, unit.y - liftAt(unit.x, unit.y) - (views.get(unit.id)?.height ?? 40) - 11);
    }
    for (const [id, tag] of nameTags) if (!tag.seen) { tag.text.destroy(); nameTags.delete(id); }
  }
  /** How far a body has sunk into deep water: what floats over its head comes down with it. */
  const sunk = view => view?.node.deepWater?.sink ?? 0;
  function drawBars() {
    const state = battle.state;
    bars.clear();
    drawNames(state);
    for (const unit of [state.tamer, state.partner, ...state.enemies]) {
      if (unit.hp <= 0 || (!OWN.has(unit.kind) && (!unit.alert || !fog.visibleAt(unit.x, unit.y)))) continue;
      const view = views.get(unit.id), width = unit.kind === 'BOSS' ? 70 : 26, x = unit.x - width / 2, y = unit.y - liftAt(unit.x, unit.y) - (view?.height ?? 40) + sunk(view) - 7;
      bars.rect(x - 1, y - 1, width + 2, 5).fill({ color: 0x10141c, alpha: 0.85 });
      bars.rect(x, y, width * unit.hp / unit.maxHp, 3).fill({ color: unit.kind === 'TAMER' ? 0x6fe58a : unit.kind === 'PARTNER' ? 0x59c7ff : unit.kind === 'ELITE' ? 0xff7a3c : 0xff4d4d });
      if (state.focusId === unit.id) bars.poly([unit.x - 5, y - 9, unit.x + 5, y - 9, unit.x, y - 3]).fill({ color: 0xffe066 });
      // A hunter (batch 2) goes for the tamer, not the partner: a small red mark over its head.
      else if (unit.hunter && unit.kind === 'MINION') bars.rect(unit.x - 1.5, y - 10, 3, 5).fill({ color: 0xff4d4d }).rect(unit.x - 1.5, y - 4, 3, 2).fill({ color: 0xff4d4d });
      // The partner fights on its own (no move keys, Owner 2026-12-01): its energy under its life,
      // a notch at what the ultimate costs, pink and pulsing once the ultimate can go.
      if (unit.kind === 'PARTNER') {
        const max = unit.kit?.stats?.energyMax ?? battle.kit?.stats?.energyMax ?? 100, ultimate = (state.moves ?? []).find(row => row.ultimate);
        const share = clamp((unit.energy ?? 0) / max, 0, 1), cost = ultimate ? clamp(ultimate.energy / max, 0, 1) : null;
        const ready = ultimate && unit.energy >= ultimate.energy && state.time >= (ultimate.readyAt ?? 0);
        bars.rect(x - 1, y + 4, width + 2, 4).fill({ color: 0x10141c, alpha: 0.85 });
        bars.rect(x, y + 5, width * share, 2).fill({ color: ready ? 0xff6fb5 : 0xc9a7ff, alpha: ready ? 0.75 + 0.25 * Math.sin(state.time * 10) : 1 });
        if (cost !== null) bars.rect(x + width * cost - 0.5, y + 3, 1, 6).fill({ color: 0xfdf6e3 });
      }
    }
  }

  const terrainCanvas = document.createElement('canvas'); terrainCanvas.width = terrainCanvas.height = WORLD_ZONE_TILES;
  {
    const ctx = terrainCanvas.getContext('2d'), image = ctx.createImageData(WORLD_ZONE_TILES, WORLD_ZONE_TILES);
    for (let i = 0; i < terrain.cells.length; i++) {
      const value = terrain.cells[i], [r, g, b] = value === 1 ? [46, 40, 34] : value === 2 ? [70, 132, 176] : [196, 170, 112];
      image.data.set([r, g, b, 255], i * 4);
    }
    ctx.putImageData(image, 0, 0);
  }
  function drawMinimap(mini) {
    const state = battle.state, scale = mini.canvas.width / WORLD_ZONE_TILES;
    mini.save(); mini.imageSmoothingEnabled = false; mini.scale(scale, scale);
    mini.drawImage(terrainCanvas, 0, 0); mini.drawImage(fogCanvas, 0, 0);
    const dot = (unit, color, size) => { mini.fillStyle = color; mini.fillRect(Math.round(unit.x / WORLD_TILE - size / 2), Math.round(unit.y / WORLD_TILE - size / 2), size, size); };
    for (const chest of state.chests ?? []) if (!chest.opened && fog.stateAt(chest.x, chest.y) !== FOG_UNSEEN) dot(chest, '#ffd34d', 4);
    for (const enemy of state.enemies) if (enemy.hp > 0 && fog.visibleAt(enemy.x, enemy.y)) dot(enemy, enemy.kind === 'BOSS' ? '#c58bff' : enemy.kind === 'ELITE' ? '#ff7a3c' : '#ff4d4d', enemy.kind === 'BOSS' ? 7 : 4);
    for (const exit of zone.exits) {
      const mid = (exit.from + exit.to) / 2, at = exit.side === 'N' ? [mid, 2] : exit.side === 'S' ? [mid, 177] : exit.side === 'W' ? [2, mid] : [177, mid];
      mini.fillStyle = '#ffe066'; mini.fillRect(at[0] - 4, at[1] - 4, 8, 8);
    }
    const out = zone.spawns?.extraction;
    if (out && fog.stateAt(out.x, out.y) !== FOG_UNSEEN) { mini.fillStyle = '#3ddc84'; mini.beginPath(); mini.arc(out.x / WORLD_TILE, out.y / WORLD_TILE, 5, 0, Math.PI * 2); mini.fill(); }
    dot(state.partner, '#59c7ff', 5); dot(state.tamer, '#ffffff', 6);
    mini.strokeStyle = 'rgba(255,255,255,.8)'; mini.lineWidth = 1;
    mini.strokeRect(camera.left / WORLD_TILE, camera.top / WORLD_TILE, app.screen.width / camera.scale / WORLD_TILE, app.screen.height / camera.scale / WORLD_TILE);
    mini.restore();
  }

  let fogClock = 0, disposed = false, splashAt = -Infinity;
  const seenAt = (x, y) => fog.stateAt(x, y) !== FOG_UNSEEN;
  const wildNodes = new Map(), layered = [];
  const view = { wildCreatures: [], transform: { scale: 1 }, viewRect: null, visibleMapRect: null, viewportOffset: { x: 0, y: 0 },
    terrainAt: (x, y) => terrain.valueAt(x, y), selectedWildId: null };

  // Chests, coins and drops move (worldLootFx.js); the fog hides the ones out of sight.
  const loot = createWorldLootFx({ PIXI, renderer: app.renderer, layer: lootLayer, battle, liftAt, reducedMotion, coinTexture,
    visible: (x, y) => fog.visibleAt(x, y), seen: (x, y) => fog.stateAt(x, y) !== FOG_UNSEEN, onCollect });
  if (typeof fx === 'function') effects = fx({ PIXI, world, ground: fxGround, front: fxFront, liftAt, heightAt, camera, battle, freeze, shake,
    seen: (x, y) => fog.stateAt(x, y) !== FOG_UNSEEN });
  return Object.freeze({
    map, camera, heightAt, liftAt, freeze, shake,
    /** Draw the zone for the battle's current state, after it has stepped. events: what it raised this frame. */
    frame(dt, events) {
      if (disposed) return;
      frozenLeft = Math.max(0, frozenLeft - dt);
      const state = battle.state;
      for (const event of events) {
        const at = (x, y, up) => [x, y - liftAt(x, y) - up];
        windups.event(event, state.time);
        if (event.type === 'SPENT') spentUntil.set(event.sourceId, event.until);
        else if (event.type === 'NEAR_MISS') floatText(...at(event.x, event.y, 52), T('好險！'), 0x9fffd0);
        else if (event.type === 'HIT') floatText(...at(event.x, event.y, 30), `${event.amount}`, OWN.has(event.kind) ? 0xff8a7a : 0xffffff);
        else if (event.type === 'SKILL') rings.push({ x: event.x, y: event.y - liftAt(event.x, event.y), radius: event.radius, color: 0x7fe9ff, at: state.time, life: 0.45 });
        else if (event.type === 'LOOT' || event.type === 'CHEST_OPEN') floatText(...at(event.x, event.y, 44), `${coinTexture ? '' : '◆'}+${event.coins}`, 0xffe066, true);
        else if (event.type === 'BOSS_ENRAGE') rings.push({ x: event.x, y: event.y - liftAt(event.x, event.y), radius: 120, color: 0xc58bff, at: state.time, life: 0.7 });
      }
      for (let i = rings.length - 1; i >= 0; i--) if (state.time - rings[i].at >= rings[i].life) rings.splice(i, 1);
      for (let i = texts.length - 1; i >= 0; i--) {
        const text = texts[i], age = (state.time - text.at) / 0.8;
        if (age >= 1) { text.node.destroy({ children: true }); texts.splice(i, 1); } else { text.node.y = text.y - age * 22; text.node.alpha = 1 - age * age; }
      }
      fogClock -= dt;
      const watchers = [state.tamer, state.partner].filter(unit => unit.hp > 0);
      if (fogClock <= 0) { fogClock = 0.12; fog.update(watchers); }
      paintFog(watchers);

      const span = placeCamera(dt);
      view.transform.scale = camera.scale;
      view.viewRect = { left: camera.left, top: camera.top, right: camera.left + span.spanX, bottom: camera.top + span.spanY };
      view.visibleMapRect = view.viewRect;
      view.wildCreatures.length = 0; wildNodes.clear();
      retireGone(state);
      for (const unit of [state.tamer, state.partner, ...state.enemies]) {
        if (unit.hp <= 0 && !OWN.has(unit.kind) && state.time > unit.hitUntil + 0.6) continue;
        const body = viewOf(unit);
        poseBody(body, state.time);
        const own = OWN.has(unit.kind);
        body.node.visible = own || fog.visibleAt(unit.x, unit.y);
        if (!own) { if (body.node.visible) layered.push(body); continue; }
        view.wildCreatures.push(body.wild); wildNodes.set(body.wild.wildId, body.node);
      }
      // Far bodies first, so a nearer one is drawn over the one behind it.
      layered.sort((a, b) => a.unit.y - b.unit.y);
      layer.begin();
      for (const body of layered) {
        const { unit, node } = body, sprite = node.characterSprite;
        if (unit.y < view.viewRect.top - 160 || unit.y > view.viewRect.bottom + 60 || unit.x < view.viewRect.left - 120 || unit.x > view.viewRect.right + 120) continue;
        let quad = actorLocalQuad(node);
        const width = Math.abs(quad[2][0] - quad[0][0]);
        // A fodder minion's bite or shot (worldFodderArt.js): rear back and lunge, or puff and recoil.
        if (view.owned && unit.kind === 'MINION') {
          const move = art.sheetPose?.(unit, state.time);
          if (move && (move.dx || move.dy || move.sx !== 1 || move.sy !== 1)) quad = quad.map(([x, y]) => [x * move.sx + move.dx, y * move.sy + move.dy]);
        }
        // Winding up: the body tells what is coming (stretch, crouch, lean, swell, hop, flip).
        if (unit.kind === 'ELITE' || unit.kind === 'BOSS') quad = poseQuad(quad, windups.poseOf(unit, state.time));
        // Spent: wider and lower, panting, until it recovers.
        if (spentUntil.get(unit.id) > state.time) { const pant = 0.86 + 0.04 * Math.sin(state.time * 7); quad = quad.map(([x, y]) => [x * 1.07, y * pant]); }
        const glow = unit.kind === 'ELITE' ? 0xff2a10 : unit.kind === 'BOSS' ? 0x9a5cff : null;
        const deep = deepLook?.step(unit.id, unit.speciesId ?? null, unit.x, unit.y, Math.max(0, -Math.min(quad[0][1], quad[1][1])), state.time * 1000) ?? null;
        node.deepWater = deep;
        const ripple = deep && deep.share > 0.3 ? rippleOf : null;
        if (ripple) {
          const t = (state.time * 1000 / HUNT_GROUND_CONTACT.ripplePeriodMs + deep.phase0) % 1, r = HUNT_GROUND_CONTACT.rippleRadiusPx * (0.55 + 1.1 * t) * Math.max(0.8, width / 24);
          ripple.radiusX = r; ripple.radiusY = r * projection.s; ripple.alpha = HUNT_GROUND_CONTACT.rippleOpacity * (1 - t) * deep.share;
        }
        layer.add({ texture: sprite.texture, quad, worldX: unit.x, worldY: unit.y, groundHeight: heightAt(unit.x, unit.y),
          // A hit flashes once; a burn or poison keeps a steady tint instead of blinking on every tick (Owner 2026-12-12),
          // the same tints as the 3v3 status looks (battleStatusAilmentFx burning / poisoned).
          color: state.time < (unit.flashUntil ?? unit.hitUntil) ? 0xffb0a0 : state.time < (unit.burnUntil ?? 0) ? 0xffc8a0
            : state.time < (unit.poisonUntil ?? 0) ? 0xb4f09a : 0xffffff,
          sink: deep?.sink ?? 0, waterline: deep ? deep.line * Math.min(1, deep.share * 2) : 0, deep: deep?.share ?? 0, ripple,
          shadow: { radiusX: width * 0.42, radiusY: width * 0.42 * 0.46, color: glow ?? 0x02070a, alpha: glow ? 0.85 * (deep?.glow ?? 1) : 0.42 * (deep?.dry ?? 1) } });
      }
      // Props a battle system wants among the bodies (batch 2-3's map events), sorted by the same depth.
      effects?.props?.(entry => layer.add({ ...entry, groundHeight: heightAt(entry.worldX, entry.worldY) }), view.viewRect);
      layer.end(); layered.length = 0;
      bullets.draw((state.bullets ?? []).filter(shot => fog.visibleAt(shot.x, shot.y)), heightAt, state.time);
      view.selectedWildId = state.focusId ? `world:${state.focusId}` : null;
      standing.frame({ state, zone, time: state.time, seen: seenAt, view: view.viewRect, heightAt });
      map.sync({ view, wildNodes });
      // The player's own two going into deep water: the quiet water sound the hot spring has.
      for (const node of wildNodes.values()) if (node.deepWater?.entered) {
        node.deepWater.entered = false;
        if (state.time - splashAt < 1) continue;
        splashAt = state.time;
        app.canvas?.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind: 'bathe' } }));
      }
      drawMarks(state.time); drawBars();
      loot.frame(dt, events);
      effects?.frame?.(events, dt * 1000);
    },
    drawMinimap,
    /** World point under a client (screen) point. */
    toWorld(clientX, clientY) {
      const rect = app.canvas.getBoundingClientRect();
      return { x: camera.left + (clientX - rect.left) / rect.width * app.screen.width / camera.scale,
        y: camera.top + (clientY - rect.top) / rect.height * app.screen.height / camera.scale };
    },
    /** The ground point (battle coordinates) under a client point: the drawn point lifted back onto the ground. */
    groundAt(clientX, clientY) {
      const drawn = this.toWorld(clientX, clientY);
      let y = drawn.y;
      for (let i = 0; i < 3; i++) y = drawn.y + liftAt(drawn.x, y);
      return { x: drawn.x, y };
    },
    /** A card's aim ring, or null: { x, y, radius, reach, foe }. Drawn with the marks until cleared. */
    setAim(next) { aim = next ?? null; },
    /** The visible enemy drawn nearest a world point, within reach. */
    enemyNear(point, reach = 34) {
      let best = null, gap = reach;
      for (const enemy of battle.state.enemies) {
        if (enemy.hp <= 0 || !fog.visibleAt(enemy.x, enemy.y)) continue;
        const d = Math.hypot(enemy.x - point.x, enemy.y - liftAt(enemy.x, enemy.y) - 14 - point.y);
        if (d < gap) { gap = d; best = enemy; }
      }
      return best;
    },
    diagnostics: () => ({ threeMemory: map.getDiagnostics().three?.memory ?? null, map: map.getDiagnostics().map, threeUsed: map.getDiagnostics().threeUsed, actorCount: map.getDiagnostics().actorCount,
      layer: layer.diagnostics(), deepWater: deepLook?.diagnostics() ?? null, bullets: bullets.diagnostics(), standing: standing.diagnostics(), loot: loot.diagnostics() }),
    dispose() {
      if (disposed) return; disposed = true;
      try { effects?.dispose?.(); } catch (error) { console.warn('WORLD_ZONE_FX_DISPOSE', error); }
      loot.dispose();
      map.dispose();
      for (const text of texts) text.node.destroy({ children: true });
      world.destroy({ children: true }); fogTexture.destroy(true);
      for (const [id, view] of views) retireView(id, view);
    }
  });
}
