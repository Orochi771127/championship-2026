// World map survival: batch 0 PROTOTYPE view (2026-11-30). Loopback sandbox only.
//
// It mounts one hunt map through the hunt mode's own loader, unchanged, and hands
// it this mode's bodies in the shape that loader already draws, so partners get the
// same light, shadows and ground contact as in the hunt. Everything the new mode
// adds (telegraphs, fog, bars, minimap, controls) is its own layer on top.
// One Pixi application and its ticker; nothing here is saved.

import { loadHuntThreeMap } from '../presentation/vs2/huntThree/loadHuntThreeMap.mjs';
import { huntThreeProductionRequest } from '../presentation/vs2/huntThree/manifestBindings.mjs';
import { projectionForManifest } from '../presentation/vs2/huntThree/projection.mjs';
import { dataArenaArtRecord, loadDataArenaCharacter } from '../presentation/dataArena/dataArenaRoster.js';
import { reviewedMoveRate } from '../presentation/dataArena/dataArenaReviewedMotion.js';
import { createWorldZoneTerrain, WORLD_TILE, WORLD_ZONE_SIZE, WORLD_ZONE_TILES } from './worldZoneTerrain.js';
import { createWorldFog, FOG_UNSEEN, FOG_VISIBLE } from './worldFog.js';
import { createWorldPrototypeSim, WORLD_STRATEGIES } from './worldPrototypeSim.js';
import { createWorldActorLayer } from './worldActorLayer.mjs';
import { actorLocalQuad } from '../presentation/vs2/huntThree/actorBounds.mjs';

const PHONE_VIEW_WIDTH = 512;        // world px across on a phone, the hunt's own distance
const DESKTOP_VIEW_WIDTH = 48 * WORLD_TILE;
const ROLE_HEIGHT = Object.freeze({ PARTNER: 46, MINION: 34, ELITE: 46, BOSS: 96, TAMER: 40 });
const STRATEGY_LABEL = Object.freeze({ BALANCED: '均衡', GUARD: '護主', ATTACK: '進攻' });
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

const fetchJson = async (url, signal) => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`WORLD_PROTOTYPE_HTTP_${response.status} ${url}`);
  return response.json();
};

// A stand-in body for the tamer until the Owner picks the free sprite.
function tamerPlaceholderTexture(PIXI) {
  const canvas = document.createElement('canvas'); canvas.width = 28; canvas.height = 44;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1c2a3a'; ctx.fillRect(8, 16, 12, 18); ctx.fillRect(9, 34, 4, 9); ctx.fillRect(15, 34, 4, 9);
  ctx.fillStyle = '#ffd9a8'; ctx.fillRect(8, 4, 12, 12);
  ctx.fillStyle = '#e8483a'; ctx.fillRect(7, 2, 14, 5); ctx.fillRect(18, 5, 6, 2);
  ctx.fillStyle = '#3fd0ff'; ctx.fillRect(8, 20, 12, 4);
  const texture = PIXI.Texture.from(canvas);
  texture.source.scaleMode = 'nearest';
  return texture;
}

// Trial of the Owner's pick for the tamer (screensmith "Townspeople", CC0): sixteen walkers on one
// sheet, each a 54x104 block of 18x26 cells, rows facing down / left / right / up, three frames a row.
async function loadTamerWalker(PIXI, url, index) {
  const image = new Image(); image.src = url; await image.decode();
  const cellW = 18, cellH = 26, blockX = (index % 4) * cellW * 3, blockY = Math.floor(index / 4) * cellH * 4;
  const probe = document.createElement('canvas'); probe.width = cellW * 3; probe.height = cellH * 4;
  const probeContext = probe.getContext('2d', { willReadFrequently: true });
  probeContext.drawImage(image, blockX, blockY, probe.width, probe.height, 0, 0, probe.width, probe.height);
  // Feet stand on the lowest drawn row of each facing, so the body does not float above its shadow.
  const frames = {};
  ['D', 'L', 'R', 'U'].forEach((direction, row) => {
    const pixels = probeContext.getImageData(0, row * cellH, probe.width, cellH).data;
    let bottom = cellH;
    for (let y = cellH - 1; y >= 0 && bottom === cellH; y--) for (let x = 0; x < probe.width; x++) if (pixels[(y * probe.width + x) * 4 + 3] > 0) { bottom = y + 1; break; }
    frames[direction] = [0, 1, 2].map(column => {
      const canvas = document.createElement('canvas'); canvas.width = cellW; canvas.height = bottom;
      canvas.getContext('2d').drawImage(probe, column * cellW, row * cellH, cellW, bottom, 0, 0, cellW, bottom);
      const texture = PIXI.Texture.from(canvas); texture.source.scaleMode = 'nearest';
      return texture;
    });
  });
  return frames;
}

// bodies: which bodies the mode's own layer draws. 'enemies' (default) leaves the tamer and the partner
// on the hunt's full shadow path; 'all' draws everyone in the layer; 'hunt' is the batch 0 behaviour.
export async function mountWorldMapPrototype({ PIXI, stage, host, mapKey = 'hm16', species = {}, minions = 4, tamer = null, bodies = 'enemies', signal }) {
  const app = stage.app, fieldId = `field_${mapKey}_01`;
  const repo = new URL('../../../', import.meta.url);
  const [expansions, layout] = await Promise.all([
    fetchJson(new URL('src/data/championship/catalogs/hunt-art-expansions-20261023.json', repo), signal),
    fetchJson(new URL('docs/reports/world-map-2026-11-30/world-layout.draft.json', repo), signal)
  ]);
  const terrain = createWorldZoneTerrain(expansions.environments[fieldId]);
  const zone = layout.zones.find(entry => entry.mapId === mapKey);
  if (!zone) throw new Error(`WORLD_PROTOTYPE_UNKNOWN_ZONE ${mapKey}`);

  // The map itself: the hunt loader, with the two small objects it asks its caller for.
  const request = huntThreeProductionRequest(globalThis.location, fieldId);
  if (!request) throw new Error('WORLD_PROTOTYPE_LOOPBACK_ONLY');
  const manifest = await fetchJson(new URL(request.directory + request.manifest.file, globalThis.location.href), signal);
  const projection = projectionForManifest(manifest);
  let heights = null;
  if (manifest.groundHeights) {
    const grid = await fetchJson(new URL(request.directory + manifest.groundHeights.file, globalThis.location.href), signal);
    heights = new Map(grid.heights.map(([x, y, h]) => [y * WORLD_ZONE_TILES + x, h]));
  }
  const flatHeight = manifest.flatSupport?.height ?? 0;
  // Screen lift of a point standing on raised ground, in world px.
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
  let layer = null;
  let mapFailure = null;
  const map = await loadHuntThreeMap({
    stage, signal,
    // The mode's own body layer joins the hunt map's scene through the loader's extension point.
    sceneExtension: bodies === 'hunt' ? null : ({ THREE, scene, map: fieldProjection, actorLightUniforms }) => {
      layer = createWorldActorLayer({ THREE, scene, map: fieldProjection, light: actorLightUniforms });
      return { dispose: () => layer.dispose() };
    },
    fieldArt: { getDiagnostics: () => ({ fieldId, frameIndex: 0 }) },
    fieldSource: { field: { getView: () => ({ worldWidthPx: WORLD_ZONE_SIZE, worldHeightPx: WORLD_ZONE_SIZE }) } },
    onFallback: error => { mapFailure = error; console.error('[world-map prototype] map fallback', error); }
  });
  if (!map) throw mapFailure ?? new Error('WORLD_PROTOTYPE_MAP_UNAVAILABLE');

  // Where things start: the boss on its throne, the player a walk away, a pack between.
  const throne = zone.bossThrone ? { x: zone.bossThrone.cell[0] * WORLD_TILE + 8, y: zone.bossThrone.cell[1] * WORLD_TILE + 8 } : null;
  const anchor = throne ?? { x: WORLD_ZONE_SIZE / 2, y: WORLD_ZONE_SIZE / 2 };
  // Open ground only: a spot whose whole neighbourhood (three tiles round it) is walkable.
  const roomy = (x, y) => { for (let dy = -48; dy <= 48; dy += 16) for (let dx = -48; dx <= 48; dx += 16) if (!terrain.walkableAt(x + dx, y + dy)) return false; return true; };
  const place = (dx, dy) => {
    const x = clamp(anchor.x + dx, 80, WORLD_ZONE_SIZE - 80), y = clamp(anchor.y + dy, 80, WORLD_ZONE_SIZE - 80);
    for (let ring = 0; ring <= 20; ring++) for (let step = 0; step < Math.max(1, ring * 8); step++) {
      const angle = step / Math.max(1, ring * 8) * Math.PI * 2, px = x + Math.cos(angle) * ring * 16, py = y + Math.sin(angle) * ring * 16;
      if (roomy(px, py)) return { x: px, y: py };
    }
    return terrain.nearestOpen(x, y, 6, 30) ?? anchor;
  };
  const start = place(680, 170);
  const sim = createWorldPrototypeSim({
    terrain, start, seed: 20261130,
    packs: [{ ...place(360, 150), minions, elite: true }, { ...place(470, -240), minions: Math.max(2, minions - 1), elite: false }],
    boss: throne ? { ...throne, minions: 4 } : null,
    chests: [place(600, 60), place(200, 280), place(60, -220)]
  });
  const fog = createWorldFog();

  // Bodies: each species' art comes through the arena's own read-only loader.
  const speciesOf = { PARTNER: species.partner ?? 'species-034', MINION: species.minion ?? 'species-061', ELITE: species.elite ?? 'species-064', BOSS: species.boss ?? 'species-187' };
  const bundles = new Map();
  await Promise.all([...new Set(Object.values(speciesOf))].map(async speciesId => {
    const art = dataArenaArtRecord(speciesId);
    if (!art) throw new Error(`WORLD_PROTOTYPE_NO_ART ${speciesId}`);
    bundles.set(speciesId, await loadDataArenaCharacter({ art, PIXI, signal }));
  }));
  const tamerTexture = tamerPlaceholderTexture(PIXI);
  const tamerWalker = tamer ? await loadTamerWalker(PIXI, tamer.url, tamer.index) : null;
  let tamerFacing = 'D';
  const snapshot = Object.freeze({ authority: 'HUNT_CHARACTER_PRESENTATION.v1', geometry: Object.freeze({ blank: false }), sequenceId: 0 });
  const views = new Map();
  function viewOf(unit) {
    let view = views.get(unit.id);
    if (view) return view;
    const speciesId = speciesOf[unit.kind] ?? null;
    const actor = speciesId ? bundles.get(speciesId).createActor({ side: 'main', animation: 0, reducedMotion: false }) : null;
    const sprite = actor?.sprite ?? new PIXI.Sprite(tamerTexture);
    if (!actor) { sprite.anchor.set(0.5, 1); sprite.scale.set(tamerWalker ? 2 : ROLE_HEIGHT.TAMER / 44); if (tamerWalker) sprite.texture = tamerWalker.D[1]; }
    sprite.x = 0; sprite.y = 0;
    const node = {
      characterSprite: sprite, scale: { x: 1, y: 1 }, visible: true, alpha: 1, rotation: 0,
      contactShadow: { x: 0, y: 0, scale: { x: 1, y: 1 }, alpha: 1, visible: true, rotation: 0 },
      threeContactEllipses: [], nativeFramePresenter: { getSnapshot: () => snapshot }
    };
    view = { unit, node, actor, speciesId, castSeen: 0, height: ROLE_HEIGHT[unit.kind] ?? 40,
      wild: { wildId: `world:${unit.id}`, worldX: unit.x, worldY: unit.y, worldZ: 0, speciesId, instinct: unit.kind === 'ELITE' ? 'ELITE' : unit.kind === 'BOSS' ? 'ANCESTOR' : undefined } };
    views.set(unit.id, view);
    return view;
  }
  function poseBody(view, time) {
    const { unit, actor, node, wild } = view;
    wild.worldX = unit.x; wild.worldY = unit.y;
    if (!actor && tamerWalker) {
      // Four facings; the middle frame stands, the outer two step.
      const moving = Math.hypot(unit.vx, unit.vy) > 4;
      if (moving) tamerFacing = Math.abs(unit.vx) > Math.abs(unit.vy) ? (unit.vx > 0 ? 'R' : 'L') : (unit.vy > 0 ? 'D' : 'U');
      node.characterSprite.texture = tamerWalker[tamerFacing][moving ? [0, 1, 2, 1][Math.floor(time * 8) % 4] : 1];
      return;
    }
    if (!actor?.reviewedArena) { if (!actor) node.characterSprite.scale.x = Math.abs(node.characterSprite.scale.x) * (unit.facing >= 0 ? 1 : -1); return; }
    if (unit.castId !== view.castSeen) {
      view.castSeen = unit.castId;
      const cast = { actionId: unit.castId, t: time, angle: unit.attackAngle, moveType: unit.kind === 'BOSS' ? 'RANGED' : 'MELEE' };
      actor.reviewedArena.observe({ type: 'CAST', ...cast }); actor.reviewedArena.observe({ type: 'CAST_RELEASE', ...cast });
    }
    const sample = actor.reviewedArena.sample({ time, hp: unit.hp, vx: unit.vx, vy: unit.vy, facing: unit.facing, hit: time < unit.hitUntil,
      attack: false, castId: unit.castId, angle: time < unit.attackUntil ? unit.attackAngle : null, moveRate: reviewedMoveRate(unit.vx, unit.vy, 130) });
    if (!sample?.geometry) return;
    const scale = view.height / (sample.geometry.referenceHeight ?? 64) / (sample.geometry.scale ?? 4);
    node.characterSprite.scale.set(scale * (sample.mirrorX ? -1 : 1), scale);
  }

  // The new mode's own layers, in world px.
  const world = new PIXI.Container(), marks = new PIXI.Graphics(), bars = new PIXI.Graphics(), floaters = new PIXI.Container();
  const fogCanvas = document.createElement('canvas'); fogCanvas.width = fogCanvas.height = WORLD_ZONE_TILES;
  const fogContext = fogCanvas.getContext('2d'), fogPixels = fogContext.createImageData(WORLD_ZONE_TILES, WORLD_ZONE_TILES);
  const fogTexture = PIXI.Texture.from(fogCanvas); fogTexture.source.scaleMode = 'linear';
  const fogSprite = new PIXI.Sprite(fogTexture); fogSprite.width = fogSprite.height = WORLD_ZONE_SIZE;
  world.addChild(marks, bars, fogSprite, floaters);
  app.stage.addChild(world);
  let fogRevision = -1;
  const fogShade = new Float32Array(WORLD_ZONE_TILES * WORLD_ZONE_TILES), fogBlur = new Float32Array(fogShade.length);
  function paintFog() {
    if (fogRevision === fog.revision) return;
    fogRevision = fog.revision;
    // Two box passes over the darkness soften the rim of what is in sight.
    const size = WORLD_ZONE_TILES, data = fogPixels.data;
    for (let i = 0; i < fog.state.length; i++) fogShade[i] = fog.state[i] === FOG_VISIBLE ? 0 : fog.state[i] === FOG_UNSEEN ? 236 : 132;
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const i = y * size + x;
        fogBlur[i] = (fogShade[i] * 2 + fogShade[x > 0 ? i - 1 : i] + fogShade[x < size - 1 ? i + 1 : i]) / 4;
      }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const i = y * size + x;
        fogShade[i] = (fogBlur[i] * 2 + fogBlur[y > 0 ? i - size : i] + fogBlur[y < size - 1 ? i + size : i]) / 4;
      }
    }
    for (let i = 0; i < fog.state.length; i++) {
      const at = i * 4;
      data[at] = 6; data[at + 1] = 10; data[at + 2] = 18; data[at + 3] = fogShade[i];
    }
    fogContext.putImageData(fogPixels, 0, 0);
    fogTexture.source.update();
  }

  // HUD (DOM): bars, danger, minimap, controls.
  const hud = document.createElement('div'); hud.className = 'wm-hud';
  hud.innerHTML = `
    <div class="wm-vitals">
      <div class="wm-vital" data-role="tamer"><b>馴獸師</b><i><s></s></i></div>
      <div class="wm-vital" data-role="partner"><b>搭檔</b><i><s></s></i></div>
    </div>
    <div class="wm-danger"><b>危險 <span data-danger>1</span></b><i><s></s></i></div>
    <canvas class="wm-minimap" width="180" height="180" aria-label="小地圖"></canvas>
    <div class="wm-coins">◆ <span data-coins>0</span></div>
    <div class="wm-actions">
      <button type="button" class="wm-btn wm-btn--strategy" data-action="strategy">均衡</button>
      <button type="button" class="wm-btn wm-btn--skill" data-action="skill">招式</button>
    </div>
    <div class="wm-stick" hidden><span></span></div>
    <div class="wm-end" hidden><b></b><button type="button" class="wm-btn" data-action="restart">再來一次</button></div>
    <div class="wm-warn" hidden></div>`;
  host.append(hud);
  const pick = selector => hud.querySelector(selector);
  const minimap = pick('.wm-minimap'), mini = minimap.getContext('2d');
  const terrainCanvas = document.createElement('canvas'); terrainCanvas.width = terrainCanvas.height = WORLD_ZONE_TILES;
  {
    const ctx = terrainCanvas.getContext('2d'), image = ctx.createImageData(WORLD_ZONE_TILES, WORLD_ZONE_TILES);
    for (let i = 0; i < terrain.cells.length; i++) {
      const value = terrain.cells[i], [r, g, b] = value === 1 ? [46, 40, 34] : value === 2 ? [70, 132, 176] : [196, 170, 112];
      image.data.set([r, g, b, 255], i * 4);
    }
    ctx.putImageData(image, 0, 0);
  }

  // Input: WASD or arrows, and a stick that appears under the left thumb.
  const keys = new Set(), stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
  const stickView = pick('.wm-stick');
  const onKey = event => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) return;
    event.preventDefault();
    if (event.type === 'keydown') { keys.add(key); if (key === ' ' && !event.repeat) sim.castSkill(); } else keys.delete(key);
  };
  const toWorld = event => {
    const rect = app.canvas.getBoundingClientRect();
    return { x: camera.left + (event.clientX - rect.left) / rect.width * app.screen.width / camera.scale,
      y: camera.top + (event.clientY - rect.top) / rect.height * app.screen.height / camera.scale };
  };
  const onPointerDown = event => {
    if (event.target.closest('.wm-btn, .wm-minimap')) return;
    const rect = host.getBoundingClientRect();
    if (event.clientX - rect.left < rect.width * 0.5 && stick.id === null) {
      stick.id = event.pointerId; stick.ox = event.clientX; stick.oy = event.clientY; stick.x = stick.y = 0;
      stickView.hidden = false; stickView.style.left = `${event.clientX - rect.left}px`; stickView.style.top = `${event.clientY - rect.top}px`;
      stickView.firstElementChild.style.transform = 'translate(-50%, -50%)';
      return;
    }
    // A tap on an enemy makes it the partner's target; a tap on open ground clears it.
    const point = toWorld(event);
    let best = null, gap = 34;
    for (const enemy of sim.state.enemies) {
      if (enemy.hp <= 0 || !fog.visibleAt(enemy.x, enemy.y)) continue;
      const d = Math.hypot(enemy.x - point.x, enemy.y - liftAt(enemy.x, enemy.y) - 14 - point.y);
      if (d < gap) { gap = d; best = enemy; }
    }
    sim.focus(best?.id ?? null);
  };
  const onPointerMove = event => {
    if (event.pointerId !== stick.id) return;
    const dx = event.clientX - stick.ox, dy = event.clientY - stick.oy, reach = 44, length = Math.hypot(dx, dy) || 1;
    const pull = Math.min(reach, length);
    stick.x = dx / length * pull / reach; stick.y = dy / length * pull / reach;
    stickView.firstElementChild.style.transform = `translate(calc(-50% + ${stick.x * reach}px), calc(-50% + ${stick.y * reach}px))`;
  };
  const onPointerUp = event => { if (event.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; stickView.hidden = true; };
  const onClick = event => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'skill') sim.castSkill();
    else if (action === 'strategy') sim.setStrategy(WORLD_STRATEGIES[(WORLD_STRATEGIES.indexOf(sim.state.strategy) + 1) % WORLD_STRATEGIES.length]);
    else if (action === 'restart') globalThis.location.reload();
  };
  globalThis.addEventListener('keydown', onKey); globalThis.addEventListener('keyup', onKey);
  host.addEventListener('pointerdown', onPointerDown); globalThis.addEventListener('pointermove', onPointerMove);
  globalThis.addEventListener('pointerup', onPointerUp); globalThis.addEventListener('pointercancel', onPointerUp);
  hud.addEventListener('click', onClick);
  const inputVector = () => {
    let x = stick.x, y = stick.y;
    if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('d') || keys.has('ArrowRight')) x += 1;
    if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('s') || keys.has('ArrowDown')) y += 1;
    return { x: clamp(x, -1, 1), y: clamp(y, -1, 1) };
  };

  // Camera: follows the tamer and looks a little ahead of the way they walk.
  const camera = { left: 0, top: 0, scale: 1, cx: start.x, cy: start.y, aheadX: 0, aheadY: 0 };
  function placeCamera(dt) {
    const width = app.screen.width, height = app.screen.height;
    const across = width < 700 ? PHONE_VIEW_WIDTH : Math.min(DESKTOP_VIEW_WIDTH, width);
    camera.scale = Math.max(width / across, height / WORLD_ZONE_SIZE, width / WORLD_ZONE_SIZE);
    const tamer = sim.state.tamer, ease = 1 - Math.exp(-dt * 4);
    camera.aheadX += (clamp(tamer.vx, -120, 120) * 0.35 - camera.aheadX) * ease;
    camera.aheadY += (clamp(tamer.vy, -120, 120) * 0.35 - camera.aheadY) * ease;
    const spanX = width / camera.scale, spanY = height / camera.scale;
    camera.cx = clamp(tamer.x + camera.aheadX, spanX / 2, WORLD_ZONE_SIZE - spanX / 2);
    camera.cy = clamp(tamer.y - liftAt(tamer.x, tamer.y) + camera.aheadY, spanY / 2, WORLD_ZONE_SIZE - spanY / 2);
    camera.left = camera.cx - spanX / 2; camera.top = camera.cy - spanY / 2;
    world.scale.set(camera.scale); world.position.set(-camera.left * camera.scale, -camera.top * camera.scale);
    return { spanX, spanY };
  }

  function drawMarks(time) {
    marks.clear();
    for (const mark of sim.state.telegraphs) {
      const lift = liftAt(mark.x, mark.y), y = mark.y - lift;
      const progress = clamp((time - mark.startedAt) / (mark.hitsAt - mark.startedAt), 0, 1), struck = time >= mark.hitsAt;
      const fill = struck ? { color: 0xfff1c0, alpha: 0.5 } : { color: 0xff2a1a, alpha: 0.22 }, edge = { color: struck ? 0xffffff : 0xff5a3c, width: 2, alpha: 0.95 };
      const inner = { color: 0xff3b24, alpha: 0.42 };
      if (mark.shape === 'CIRCLE') {
        marks.circle(mark.x, y, mark.radius).fill(fill).stroke(edge);
        if (!struck) marks.circle(mark.x, y, mark.radius * progress).fill(inner);
      } else if (mark.shape === 'RING') {
        marks.circle(mark.x, y, mark.radius).fill(fill).stroke(edge).circle(mark.x, y, mark.inner).cut();
        marks.circle(mark.x, y, mark.inner).stroke(edge);
        if (!struck) marks.circle(mark.x, y, mark.inner + (mark.radius - mark.inner) * progress).stroke({ color: 0xffd0c0, width: 3, alpha: 0.9 });
      } else if (mark.shape === 'CONE') {
        const sector = radius => marks.moveTo(mark.x, y).arc(mark.x, y, radius, mark.angle - mark.spread, mark.angle + mark.spread).closePath();
        sector(mark.radius).fill(fill).stroke(edge);
        if (!struck) sector(mark.radius * progress).fill(inner);
      } else {
        const cos = Math.cos(mark.angle), sin = Math.sin(mark.angle), w = mark.halfWidth;
        const bar = length => marks.poly([mark.x - sin * w, y + cos * w, mark.x + sin * w, y - cos * w,
          mark.x + cos * length + sin * w, y + sin * length - cos * w, mark.x + cos * length - sin * w, y + sin * length + cos * w]);
        bar(mark.length).fill(fill).stroke(edge);
        if (!struck) bar(mark.length * progress).fill(inner);
      }
    }
    for (const chest of sim.state.chests) {
      if (fog.stateAt(chest.x, chest.y) === FOG_UNSEEN) continue;
      const y = chest.y - liftAt(chest.x, chest.y);
      marks.roundRect(chest.x - 9, y - 12, 18, 13, 3).fill({ color: chest.opened ? 0x6b5a3a : 0xd9a441 }).stroke({ color: 0x3a2a12, width: 1.5 });
      if (!chest.opened) marks.rect(chest.x - 2, y - 8, 4, 4).fill({ color: 0xfff2b0 });
      if (chest.progress > 0 && !chest.opened) marks.arc(chest.x, y - 6, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chest.progress).stroke({ color: 0xffffff, width: 3 });
    }
    for (const ring of rings) {
      const age = (time - ring.at) / ring.life;
      marks.circle(ring.x, ring.y, ring.radius * (0.25 + 0.75 * age)).stroke({ color: ring.color, width: 4 * (1 - age) + 1, alpha: 1 - age });
      if (age < 0.25) marks.circle(ring.x, ring.y, ring.radius * 0.8).fill({ color: ring.color, alpha: 0.35 * (1 - age * 4) });
    }
  }
  const rings = [], texts = [];
  function floatText(x, y, text, color) {
    if (texts.length >= 24) texts.shift().node.destroy();
    const node = new PIXI.Text({ text, style: { fontFamily: 'system-ui, sans-serif', fontSize: 13, fontWeight: '800', fill: color, stroke: { color: 0x10141c, width: 3 } } });
    node.anchor.set(0.5, 1); node.position.set(x, y); floaters.addChild(node);
    texts.push({ node, at: sim.state.time, y });
  }
  function drawBars() {
    bars.clear();
    const state = sim.state;
    for (const unit of [state.tamer, state.partner, ...state.enemies]) {
      if (unit.hp <= 0 || (unit.kind !== 'TAMER' && unit.kind !== 'PARTNER' && (!unit.alert || !fog.visibleAt(unit.x, unit.y)))) continue;
      const view = views.get(unit.id), width = unit.kind === 'BOSS' ? 70 : 26, x = unit.x - width / 2, y = unit.y - liftAt(unit.x, unit.y) - (view?.height ?? 40) - 7;
      bars.rect(x - 1, y - 1, width + 2, 5).fill({ color: 0x10141c, alpha: 0.85 });
      bars.rect(x, y, width * unit.hp / unit.maxHp, 3).fill({ color: unit.kind === 'TAMER' ? 0x6fe58a : unit.kind === 'PARTNER' ? 0x59c7ff : unit.kind === 'ELITE' ? 0xff7a3c : 0xff4d4d });
      if (state.focusId === unit.id) bars.poly([unit.x - 5, y - 9, unit.x + 5, y - 9, unit.x, y - 3]).fill({ color: 0xffe066 });
    }
  }
  function drawMinimap() {
    mini.imageSmoothingEnabled = false;
    mini.drawImage(terrainCanvas, 0, 0);
    mini.drawImage(fogCanvas, 0, 0);
    const dot = (unit, color, size) => { mini.fillStyle = color; mini.fillRect(Math.round(unit.x / WORLD_TILE - size / 2), Math.round(unit.y / WORLD_TILE - size / 2), size, size); };
    for (const chest of sim.state.chests) if (!chest.opened && fog.stateAt(chest.x, chest.y) !== FOG_UNSEEN) dot(chest, '#ffd34d', 4);
    for (const enemy of sim.state.enemies) if (enemy.hp > 0 && fog.visibleAt(enemy.x, enemy.y)) dot(enemy, enemy.kind === 'BOSS' ? '#c58bff' : enemy.kind === 'ELITE' ? '#ff7a3c' : '#ff4d4d', enemy.kind === 'BOSS' ? 7 : 4);
    for (const exit of zone.exits) {
      const mid = (exit.from + exit.to) / 2, at = exit.side === 'N' ? [mid, 2] : exit.side === 'S' ? [mid, 177] : exit.side === 'W' ? [2, mid] : [177, mid];
      mini.fillStyle = '#ffe066'; mini.fillRect(at[0] - 4, at[1] - 4, 8, 8);
    }
    dot(sim.state.partner, '#59c7ff', 5); dot(sim.state.tamer, '#ffffff', 6);
    mini.strokeStyle = 'rgba(255,255,255,.8)'; mini.lineWidth = 1;
    mini.strokeRect(camera.left / WORLD_TILE, camera.top / WORLD_TILE, app.screen.width / camera.scale / WORLD_TILE, app.screen.height / camera.scale / WORLD_TILE);
  }

  const stats = { frames: 0, ms: 0, worst: 0, window: [] };
  let fogClock = 0, hudClock = 0, warnUntil = 0, disposed = false;
  const wildNodes = new Map(), layered = [];
  const view = { wildCreatures: [], transform: { scale: 1 }, viewRect: null, visibleMapRect: null, viewportOffset: { x: 0, y: 0 },
    terrainAt: (x, y) => terrain.valueAt(x, y), selectedWildId: null };
  function tick(ticker) {
    if (disposed) return;
    const frameMs = ticker.deltaMS, dt = Math.min(frameMs, 100) / 1000, state = sim.state;
    stats.frames++; stats.ms += frameMs; stats.worst = Math.max(stats.worst, frameMs); stats.window.push(frameMs); if (stats.window.length > 240) stats.window.shift();
    sim.step(dt, inputVector());
    for (const event of sim.takeEvents()) {
      if (event.type === 'HIT') floatText(event.x, event.y - liftAt(event.x, event.y) - 30, `${event.amount}`, event.kind === 'TAMER' || event.kind === 'PARTNER' ? 0xff8a7a : 0xffffff);
      else if (event.type === 'SKILL') rings.push({ x: event.x, y: event.y - liftAt(event.x, event.y), radius: event.radius, color: 0x7fe9ff, at: state.time, life: 0.45 });
      else if (event.type === 'LOOT' || event.type === 'CHEST_OPEN') floatText(event.x, event.y - liftAt(event.x, event.y) - 44, `◆+${event.coins}`, 0xffe066);
      else if (event.type === 'DANGER_UP') { pick('.wm-warn').textContent = `危險 ${event.level}`; pick('.wm-warn').hidden = false; warnUntil = state.time + 1.6; hud.classList.add('wm-hud--alarm'); }
      else if (event.type === 'BOSS_ENRAGE') rings.push({ x: event.x, y: event.y - liftAt(event.x, event.y), radius: 120, color: 0xc58bff, at: state.time, life: 0.7 });
      else if (event.type === 'RUN_END') { pick('.wm-end b').textContent = '馴獸師倒下 · 這一趟的收穫全失'; pick('.wm-end').hidden = false; }
    }
    if (warnUntil && state.time > warnUntil) { warnUntil = 0; pick('.wm-warn').hidden = true; hud.classList.remove('wm-hud--alarm'); }
    for (let i = rings.length - 1; i >= 0; i--) if (state.time - rings[i].at >= rings[i].life) rings.splice(i, 1);
    for (let i = texts.length - 1; i >= 0; i--) {
      const text = texts[i], age = (state.time - text.at) / 0.8;
      if (age >= 1) { text.node.destroy(); texts.splice(i, 1); } else { text.node.y = text.y - age * 22; text.node.alpha = 1 - age * age; }
    }
    fogClock -= dt;
    if (fogClock <= 0) { fogClock = 0.12; fog.update([state.tamer, state.partner].filter(unit => unit.hp > 0)); paintFog(); }

    const span = placeCamera(dt);
    view.transform.scale = camera.scale;
    view.viewRect = { left: camera.left, top: camera.top, right: camera.left + span.spanX, bottom: camera.top + span.spanY };
    view.visibleMapRect = view.viewRect;
    view.wildCreatures.length = 0; wildNodes.clear();
    for (const unit of [state.tamer, state.partner, ...state.enemies]) {
      if (unit.hp <= 0 && unit.kind !== 'PARTNER' && unit.kind !== 'TAMER' && state.time > unit.hitUntil + 0.6) continue;
      const body = viewOf(unit);
      poseBody(body, state.time);
      const own = unit.kind === 'TAMER' || unit.kind === 'PARTNER';
      body.node.visible = own || fog.visibleAt(unit.x, unit.y);
      if (layer && (bodies === 'all' || !own)) { if (body.node.visible) layered.push(body); continue; }
      view.wildCreatures.push(body.wild); wildNodes.set(body.wild.wildId, body.node);
    }
    if (layer) {
      // Far bodies first, so a nearer one is drawn over the one behind it.
      layered.sort((a, b) => a.unit.y - b.unit.y);
      layer.begin();
      for (const body of layered) {
        const { unit, node } = body, sprite = node.characterSprite;
        if (unit.y < view.viewRect.top - 160 || unit.y > view.viewRect.bottom + 60 || unit.x < view.viewRect.left - 120 || unit.x > view.viewRect.right + 120) continue;
        const quad = actorLocalQuad(node), width = Math.abs(quad[2][0] - quad[0][0]);
        const glow = unit.kind === 'ELITE' ? 0xff2a10 : unit.kind === 'BOSS' ? 0x9a5cff : null;
        layer.add({ texture: sprite.texture, quad, worldX: unit.x, worldY: unit.y, groundHeight: heightAt(unit.x, unit.y),
          color: state.time < unit.hitUntil ? 0xffb0a0 : 0xffffff,
          shadow: { radiusX: width * 0.42, radiusY: width * 0.42 * 0.46, color: glow ?? 0x02070a, alpha: glow ? 0.85 : 0.42 } });
      }
      layer.end(); layered.length = 0;
    }
    view.selectedWildId = state.focusId ? `world:${state.focusId}` : null;
    if (!map.sync({ view, wildNodes })) console.warn('[world-map prototype] map sync refused', map.getDiagnostics().cleanupErrors);
    drawMarks(state.time); drawBars();

    hudClock -= dt;
    if (hudClock > 0) return;
    hudClock = 0.1;
    pick('[data-role="tamer"] s').style.width = `${state.tamer.hp / state.tamer.maxHp * 100}%`;
    pick('[data-role="partner"] s').style.width = `${state.partner.hp / state.partner.maxHp * 100}%`;
    pick('[data-danger]').textContent = state.danger; pick('.wm-danger s').style.width = `${state.dangerProgress * 100}%`;
    pick('[data-coins]').textContent = state.coins;
    pick('[data-action="strategy"]').textContent = STRATEGY_LABEL[state.strategy];
    const wait = Math.max(0, state.skillReadyAt - state.time), skill = pick('[data-action="skill"]');
    skill.textContent = wait > 0 ? wait.toFixed(1) : '招式'; skill.classList.toggle('wm-btn--wait', wait > 0);
    drawMinimap();
  }
  app.ticker.add(tick);

  return Object.freeze({
    sim, fog, map,
    stats() {
      const sorted = [...stats.window].sort((a, b) => a - b);
      return { frames: stats.frames, averageMs: +(stats.ms / Math.max(1, stats.frames)).toFixed(2), recentMedianMs: +(sorted[sorted.length >> 1] ?? 0).toFixed(2),
        recentP95Ms: +(sorted[Math.floor(sorted.length * 0.95)] ?? 0).toFixed(2), worstMs: +stats.worst.toFixed(1), bodies: sim.state.enemies.filter(e => e.hp > 0).length + 2,
        map: map.getDiagnostics().map, threeUsed: map.getDiagnostics().threeUsed, actorCount: map.getDiagnostics().actorCount, layer: layer?.diagnostics() ?? null };
    },
    dispose() {
      if (disposed) return; disposed = true;
      app.ticker.remove(tick);
      globalThis.removeEventListener('keydown', onKey); globalThis.removeEventListener('keyup', onKey);
      host.removeEventListener('pointerdown', onPointerDown); globalThis.removeEventListener('pointermove', onPointerMove);
      globalThis.removeEventListener('pointerup', onPointerUp); globalThis.removeEventListener('pointercancel', onPointerUp);
      hud.removeEventListener('click', onClick); hud.remove();
      map.dispose();
      for (const text of texts) text.node.destroy();
      world.destroy({ children: true }); fogTexture.destroy(true); tamerTexture.destroy(true);
      if (tamerWalker) for (const list of Object.values(tamerWalker)) for (const texture of list) texture.destroy(true);
      for (const bundle of bundles.values()) bundle.dispose?.();
    }
  });
}
