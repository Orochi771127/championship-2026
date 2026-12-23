import { huntContactShadow, huntShadowGroundTransform } from './huntContactShadow.js';
import { createHuntFactoryShutters } from './huntFactoryShutters.js';
// VS2 -- Hunt field scene on the single Championship Pixi stage.
//
// The world is 2048x2048 px and the viewport is roughly 390x780. This module
// renders a CAMERA WINDOW over that world: a world container translated by the
// camera origin, with modular terrain chunks built once and reused as they enter
// and leave view. The coordinate adapter preserves 256 native horizontal pixels
// while portrait height changes the camera window; it never fits the whole map.
//
// The logical grid stays hidden. Blocked tiles are drawn edge to edge so they
// merge into masses; open tiles are drawn not at all. There are no tile lines, no
// coordinate readout and no grid overlay.
//
// Every visual here is product-authored neutral technical art. No ROM pixel is
// loaded, and none of it is a claim about original terrain, props or creatures.

import { describeHuntActorSilhouette } from "./huntFoliageDither.js";
import { createHuntFieldPointer } from "./huntFieldPointer.js";
import { createHuntActorMotion, stepHuntActorMotion, stepHuntDust, HUNT_ACTOR_MOTION } from "./huntActorMotion.js";
import { stepFacingTurn } from "../grounding/facingTurn.js";
import { flashScale } from '../presentationPreferences.js';
import { applyNativeCharacterCellGeometry } from '../nativeHuntCharacterAction.js';
import {huntTrapLayers,huntPlacedDepth} from '../huntFeedbackArt.js';
import { captureStorageTarget, captureStorageVfxFrame } from '../vfx/captureStorageVfx.js';
import { createHuntRopeVfx } from './huntRopeVfx.js';
import { createHuntWireVfx } from './huntWireVfx.js';
const ACTOR_BODY_RADIUS = 8;
const TEMPORARY_ART_ID = "art:hunt_field:vs2:temporary-signal-grove-kit";

const TERRAIN = Object.freeze({
  ground: 0x0b2930,
  groundLow: 0x0a222a,
  groundSignal: 0x2f6870,
  blocked: 0x17252a,
  blockedLift: 0x294048,
  blockedEdge: 0x3b6065,
  cyan: 0x65b8c3,
  gold: 0xd2ad5d
});

// The wild creature's stamina gauge.
//
// Owner QA: "狩獵場捕捉也看不到他的耐力減少，可是原作有耐力減少". The original
// draws a bar with the creature while you wear it down; `currentHp` and `maxHp`
// were already published to this renderer every frame and simply never drawn.
//
// Track dark, fill green while healthy and red once low, so the state reads at
// the size a creature occupies on a phone. The original's exact palette is not
// settled -- the reference photograph shows a green remnant on a red track for
// a weakened target, which this matches, but a second photograph is ambiguous.
// Treated as authored presentation until the recording confirms it.
const STAMINA = Object.freeze({
  width: 22, height: 3, offsetY: 9,
  track: 0x0d1f18, edge: 0x061119,
  high: 0x46d62c, mid: 0xffdf46, low: 0xe8402a
});
const staminaFill = (fraction) => (fraction > 0.5 ? STAMINA.high : fraction > 0.22 ? STAMINA.mid : STAMINA.low);

/**
 * Whether a creature's gauge is drawn, and how full. Pure, so the rule is
 * testable without a renderer -- the drawing below is the only part that needs
 * Pixi, and a rule that decides what the player can see should not need a
 * browser to check.
 *
 * Drawn once a creature has actually been worn down, or while it is the one
 * being worked on: a full gauge over every idle creature is noise, and what
 * the Owner could not see was the depletion.
 *
 * @param {{currentHp:number, maxHp:number}} wild a published wild creature
 * @param {boolean} tethered whether this is the selected creature
 */
export function huntStaminaGauge(wild, tethered) {
  const currentHp = wild?.currentHp, maxHp = wild?.maxHp;
  if (!Number.isFinite(currentHp) || !Number.isFinite(maxHp) || maxHp <= 0) {
    return Object.freeze({ visible: false, fraction: 0, color: STAMINA.low });
  }
  const fraction = Math.max(0, Math.min(1, currentHp / maxHp));
  const { width, height, offsetY } = STAMINA;
  return Object.freeze({
    visible: currentHp < maxHp || tethered === true,
    fraction,
    color: staminaFill(fraction),
    // Centred on the creature and below its feet, which sit at y 0. Returned
    // rather than computed at the draw site so the placement is testable: a
    // gauge behind the sprite or off the actor is the failure that would
    // otherwise only show up in someone's QA session.
    x: -width / 2, y: offsetY, width, height,
    fillWidth: fraction > 0 ? Math.max(1, width * fraction) : 0
  });
}

function hash01(x, y, salt = 0) {
  let value = Math.imul(x + 0x9e3779b9, 0x85ebca6b)
    ^ Math.imul(y + 0xc2b2ae35, 0x27d4eb2f)
    ^ Math.imul(salt + 17, 0x165667b1);
  value ^= value >>> 15;
  value = Math.imul(value, 0x2c1b3c6d);
  value ^= value >>> 12;
  return (value >>> 0) / 0xffffffff;
}

function assertDependencies(stage, source) {
  if (!stage || !stage.PIXI || !stage.app || typeof stage.createSceneRoot !== "function"
    || typeof stage.onResize !== "function") {
    throw new TypeError("The Hunt field requires the Championship Pixi stage");
  }
  if (!source || typeof source.field?.getView !== "function" || typeof source.field?.tick !== "function"
    || typeof source.intents?.panCamera !== "function"
    || typeof source.intents?.selectWildAt !== "function"
    || typeof source.intents?.abortEnclosureStroke !== "function") {
    throw new TypeError("The Hunt field requires the VS2 presentation source");
  }
}

// Compare rendered tool states, never input attempts. A burst may contain
// dozens of particles, and the DOM can request multiple paints of one tick.
export function createHuntSoundObserver(play) {
  let previous = null;
  return tools => {
    if (!tools) { previous = null; return; }
    if (previous && tools.frame != null && tools.frame === previous.frame) return;
    const now = { frame: tools.frame, bait: 0, armed: 0, burst: false, trap: false, wire: 0, wireHits: 0, shot: 0, struck: false,
      rope: tools.rope?.wildId, loop: tools.closure?.serial, notice: tools.notice };
    for (const object of tools.objects ?? []) {
      switch (object.kind) {
        case 'MEAT': now.bait++; break;
        case 'BOMB': case 'MINE':
          // A finishing picture may still be visible under the effect.
          if ((object.state ?? 0) <= 4) now.armed++;
          break;
        case 'CAPTURE_TRAP': now.armed++; now.trap ||= object.triggered; break;
        case 'TOOL_BURST': case 'FLASH': now.burst = true; break;
        // A stretched wire counts down; a new one starts again from the top.
        case 'WIRE':
          if (object.state === 5) now.wire = Math.max(now.wire, object.remaining ?? 0);
          if (object.hit) now.wireHits++;
          break;
        // An impact counts down; the newest is the longest. Counting rounds would miss a shot the talent gave back.
        case 'SHOT_IMPACT':
          if (object.remaining > now.shot) { now.shot = object.remaining; now.struck = Boolean(object.hit); }
          else if (object.remaining === now.shot) now.struck ||= Boolean(object.hit);
          break;
      }
    }
    const last = previous;
    previous = now;
    if (!last) { play('hunt-prime'); return; }
    if (now.burst && !last.burst) play('detonate');
    else if (now.trap && !last.trap) play('trap');
    else if (now.armed > last.armed || now.wire > last.wire) play('arm');
    // On a slow screen a fast gun's next impact can stand just where the last one stood, so the ticks passed count.
    // One less than the frames: the field may be painted in the middle of a tick, before the impacts count down.
    const fired = now.shot > Math.max(0, last.shot - Math.max(0, now.frame - last.frame - 1 || 0));
    if (fired) play('shot');
    if (fired && now.struck || now.wireHits > last.wireHits) play('struck');
    if (now.bait > last.bait) play('bait');
    if (now.rope && now.rope !== last.rope) play('pull');
    // A drawn loop is thrown and tightens at once; whom it holds is known only when it is tight (caught: null).
    else if (now.loop != null && now.loop !== last.loop && tools.closure.caught !== 0) play('lasso');
    if (now.notice === 'BLOCKED_TERRAIN' && last.notice !== now.notice) play('blocked');
  };
}

/**
 * Mount the Hunt field scene.
 *
 * The caller owns DOM screen UI and has already attached the stage to a field
 * host. This module owns its own scene, its own pointer handlers and its own
 * ticker callback, and removes all three on dispose.
 */
export async function mountHuntFieldPixiPresentation({
  stage,
  source,
  fieldArt = null,
  feedbackArt = null,
  characterBundle = null,
  onActorFrame = null,
  threePilot = null, // existing shared Hunt Three presentation
  onFallback = () => {}
}) {
  assertDependencies(stage, source);
  const { PIXI, app } = stage;

  if (fieldArt !== null && (!fieldArt.displayObject || typeof fieldArt.update !== "function"
    || typeof fieldArt.dispose !== "function" || typeof fieldArt.getDiagnostics !== "function")) {
    throw new TypeError("The Hunt field art binding must be a loaded runtime map-art field");
  }

  const scene = stage.createSceneRoot("VS2 Hunt field");
  const unmarkScene = stage.markScene("cm-hunt-pixi-canvas");
  const backdrop = new PIXI.Graphics();
  const world = new PIXI.Container({ label: "hunt world" });
  const mapClip = new PIXI.Graphics();
  const productionArtLayer = new PIXI.Container({ label: "bounded production map art" });
  const terrainLayer = new PIXI.Container({ label: "modular terrain" });
  const objectLayer = new PIXI.Container({ label: "field objects", sortableChildren: true });
  const actorLayer = new PIXI.Container({ label: "actors" });
  // Dust kicked up by running partners (huntActorMotion.js); drawn under them.
  const dustGraphic = new PIXI.Graphics({ label: "hunt dust" });
  const dustPuffs = [];
  let threeActive = false;
  threePilot?.setFallbackRestore(() => {
    if (threeActive) fieldArt?.occluders?.attach(actorLayer);
    threeActive = false;
  });
  const strokeLayer = new PIXI.Container({ label: "enclosure stroke" });
  actorLayer.sortableChildren = true;
  const strokeGraphic = new PIXI.Graphics();
  const toolGraphic = new PIXI.Graphics();
  const tutorialGuide=new PIXI.Graphics();
  const nativeTools = new PIXI.Container({label:'native tool feedback'});
  const toolSprites=[],floorSprites=[];
  const flashGraphic = new PIXI.Graphics();
  // Screen-space, original-created capture feedback. The native hand controller
  // publishes the phase/counter; this layer only presents that existing clock.
  const captureLayer = new PIXI.Container({ label: "capture-to-memory-card VFX" });
  const captureTrail = new PIXI.Graphics();
  const captureNode = new PIXI.Container({ label: "capture light" });
  const captureHalo = new PIXI.Graphics()
    .circle(0, 0, 15).fill({ color: 0x6eeaf2, alpha: 0.14 })
    .circle(0, 0, 9).fill({ color: 0x8ff7f2, alpha: 0.24 });
  const captureRays = new PIXI.Graphics()
    .star(0, 0, 8, 14, 2.2).fill({ color: 0xbafff6, alpha: 0.72 })
    .star(0, 0, 4, 9, 1.5).fill({ color: 0xffffff, alpha: 0.9 });
  const captureCore = new PIXI.Graphics()
    .circle(0, 0, 5).fill(0xffffff)
    .circle(0, 0, 7).stroke({ color: 0x6eeaf2, alpha: 0.82, width: 1.5 });
  const captureArrival = new PIXI.Graphics()
    .roundRect(-14, -19, 28, 38, 4).stroke({ color: 0xa9fff4, alpha: 0.88, width: 2 })
    .moveTo(-19, -13).lineTo(-19, -20).lineTo(-12, -20)
    .moveTo(19, -13).lineTo(19, -20).lineTo(12, -20)
    .moveTo(-19, 13).lineTo(-19, 20).lineTo(-12, 20)
    .moveTo(19, 13).lineTo(19, 20).lineTo(12, 20)
    .stroke({ color: 0xffffff, alpha: 0.92, width: 2, cap: "round" });
  captureNode.addChild(captureHalo, captureRays, captureCore, captureArrival);
  captureLayer.addChild(captureTrail, captureNode);
  captureLayer.visible = false;
  // Technical tool feedback; native rules and geometry never read these glyphs.
  strokeLayer.addChild(toolGraphic);
  strokeLayer.addChild(nativeTools);
  strokeLayer.addChild(strokeGraphic);
  // The rope: drawing, cinch, bound coil, tether and snap (HUNT_ROPE_VFX_20261111).
  const ropeVfx = createHuntRopeVfx({ PIXI, layer: strokeLayer });
  // Wires: steel / magnetic / electric cables (HUNT_WIRE_VFX_20261111).
  const wireVfx = createHuntWireVfx({ PIXI, layer: strokeLayer });
  strokeLayer.addChild(tutorialGuide);
  if (fieldArt) productionArtLayer.addChild(fieldArt.displayObject);
  fieldArt?.occluders?.configureFoliageDither?.(app.renderer);
  fieldArt?.occluders?.attach(actorLayer);
  const factoryShutters = createHuntFactoryShutters({ PIXI, layer: actorLayer, spec: fieldArt?.factoryShutters, mapSprite: fieldArt?.displayObject });
  world.addChild(productionArtLayer, terrainLayer, objectLayer, dustGraphic, actorLayer, strokeLayer);
  scene.addChild(backdrop, world, mapClip, captureLayer, flashGraphic);

  const chunkCache = new Map();
  const liveChunks = new Set();
  const objectNodes = new Map();
  const wildNodes = new Map();
  let playerNode = null;
  let disposed = false;
  let lastGateId = null;
  let backdropWidth = 0;
  let backdropHeight = 0;
  let characterAssetFailures = 0;
  let captureVfxDiagnostics = Object.freeze({ visible: false, stage: "HIDDEN", wildId: null });
  if (characterBundle !== null && (typeof characterBundle.createActor !== "function"
    || typeof characterBundle.dispose !== "function" || typeof characterBundle.getDiagnostics !== "function")) {
    characterAssetFailures += 1;
    throw new TypeError("Hunt character art must be an injected runtime bundle");
  }

  function chunkKey(chunkX, chunkY) {
    return `${chunkX},${chunkY}`;
  }

  /**
   * Build one terrain chunk once and keep it.
   *
   * A chunk is 16x16 tiles. Re-drawing visible terrain every frame would be the
   * expensive way to render a field that does not change.
   */
  function buildChunk(view, bounds) {
    const graphic = new PIXI.Graphics();
    graphic.label = `chunk ${bounds.chunkX},${bounds.chunkY}`;
    const tile = view.tileSizePx;
    // One ground material across every chunk. Decorative marks are keyed from
    // global tile coordinates rather than chunk identity, so streaming never
    // exposes a 16x16 seam or logical grid.
    graphic
      .rect(bounds.leftPx, bounds.topPx, bounds.rightPx - bounds.leftPx, bounds.bottomPx - bounds.topPx)
      .fill(TERRAIN.ground);

    for (let tileY = bounds.startTileY; tileY < bounds.endTileYExclusive; tileY += 1) {
      for (let tileX = bounds.startTileX; tileX < bounds.endTileXExclusive; tileX += 1) {
        const blocked = view.isBlockedTile(tileX, tileY);
        const left = tileX * tile;
        const top = tileY * tile;
        if (!blocked) {
          const grain = hash01(tileX, tileY, 3);
          if (grain > 0.91) {
            const offsetX = 3 + hash01(tileX, tileY, 5) * (tile - 6);
            const offsetY = 3 + hash01(tileX, tileY, 7) * (tile - 6);
            graphic
              .ellipse(left + offsetX, top + offsetY, 2.6, 1.1)
              .fill({ color: TERRAIN.groundSignal, alpha: 0.34 });
          } else if (grain < 0.035) {
            const startX = left + 3 + hash01(tileX, tileY, 11) * 5;
            const startY = top + 5 + hash01(tileX, tileY, 13) * 6;
            graphic
              .moveTo(startX, startY)
              .lineTo(startX + 5, startY - 2)
              .stroke({ color: TERRAIN.groundSignal, alpha: 0.24, width: 1, cap: "round" });
          }
          continue;
        }
        // Edge to edge, no stroke: adjacent blocked tiles merge into one mass
        // instead of reading as a grid of cells.
        graphic.rect(left, top, tile, tile).fill(TERRAIN.blocked);
        if (hash01(tileX, tileY, 19) > 0.62) {
          graphic
            .circle(left + tile * 0.5, top + tile * 0.5, tile * 0.58)
            .fill({ color: TERRAIN.blockedLift, alpha: 0.42 });
        }

        // Only the OUTER silhouette is accented. Internal tile edges are never
        // stroked, so the collision grid remains hidden.
        if (!view.isBlockedTile(tileX, tileY - 1)) {
          graphic.moveTo(left, top).lineTo(left + tile, top).stroke({ color: TERRAIN.blockedEdge, alpha: 0.7, width: 1.5 });
        }
        if (!view.isBlockedTile(tileX + 1, tileY)) {
          graphic.moveTo(left + tile, top).lineTo(left + tile, top + tile).stroke({ color: TERRAIN.blockedEdge, alpha: 0.46, width: 1 });
        }
        if (!view.isBlockedTile(tileX, tileY + 1)) {
          graphic.moveTo(left, top + tile).lineTo(left + tile, top + tile).stroke({ color: 0x07161d, alpha: 0.72, width: 2 });
        }
      }
    }
    return graphic;
  }

  function syncTerrain(view) {
    const wanted = new Set();
    for (const bounds of view.visibleChunks) {
      const key = chunkKey(bounds.chunkX, bounds.chunkY);
      wanted.add(key);
      if (liveChunks.has(key)) continue;
      let graphic = chunkCache.get(key);
      if (!graphic) {
        graphic = buildChunk(view, bounds);
        chunkCache.set(key, graphic);
      }
      terrainLayer.addChild(graphic);
      liveChunks.add(key);
    }
    for (const key of [...liveChunks]) {
      if (wanted.has(key)) continue;
      const graphic = chunkCache.get(key);
      if (graphic?.parent) graphic.parent.removeChild(graphic);
      liveChunks.delete(key);
    }
  }

  /** Original-created temporary scenery. It owns no collision meaning. */
  function createObjectNode(entry) {
    const node = new PIXI.Container({ label: "original-created temporary field scenery" });
    const shadow = new PIXI.Graphics().ellipse(0, 3, 12, 4).fill({ color: 0x02070a, alpha: 0.42 });
    const base = new PIXI.Graphics()
      .ellipse(-3, -2, 8, 5).fill(TERRAIN.blockedLift)
      .ellipse(5, -1, 7, 4).fill(0x20373d)
      .ellipse(0, -6, 6, 8).fill(0x315158).stroke({ color: 0x172d34, width: 1 });
    const growth = new PIXI.Graphics()
      .moveTo(-5, -7).quadraticCurveTo(-10, -15, -4, -21).stroke({ color: TERRAIN.cyan, alpha: 0.72, width: 1.4, cap: "round" })
      .moveTo(1, -10).quadraticCurveTo(7, -18, 5, -25).stroke({ color: 0x4f8f91, alpha: 0.66, width: 1.2, cap: "round" })
      .circle(-4, -21, 2).fill({ color: TERRAIN.gold, alpha: 0.82 })
      .circle(5, -25, 1.8).fill({ color: TERRAIN.cyan, alpha: 0.72 });
    node.addChild(shadow, base, growth);
    node.position.set(entry.worldX, entry.worldY);
    node.zIndex = Math.round(entry.worldY);
    return node;
  }

  /** Original-created temporary creature marker. Not final creature art. */
  function createActorNode(tint, label, { player = false, speciesId = null } = {}) {
    const node = new PIXI.Container({ label });
    const shadow = new PIXI.Graphics().ellipse(0, 4, 11, 4).fill({ color: 0x02070a, alpha: 0.48 });
    const ring = new PIXI.Graphics()
      .ellipse(0, 3, 13, 6)
      .stroke({ color: player ? TERRAIN.gold : TERRAIN.cyan, alpha: player ? 0.72 : 0.16, width: 1.2 });
    const body = new PIXI.Graphics()
      .poly([-6, -13, -3, -21, 1, -14]).fill(tint).stroke({ color: 0x101820, width: 1 })
      .poly([2, -14, 6, -21, 8, -12]).fill(tint).stroke({ color: 0x101820, width: 1 })
      .ellipse(-1, -7, ACTOR_BODY_RADIUS, ACTOR_BODY_RADIUS - 1).fill(tint).stroke({ color: 0x101820, width: 1.4 })
      .circle(3, -14, 5).fill(tint).stroke({ color: 0x101820, width: 1.4 })
      .moveTo(-7, -7).quadraticCurveTo(-14, -11, -12, -2).stroke({ color: tint, width: 3, cap: "round" })
      .circle(5, -15, 1).fill(0x071016)
      .poly([-3, -9, 0, -12, 3, -9, 0, -6]).fill(player ? TERRAIN.gold : TERRAIN.cyan);
    node.addChild(shadow, ring, body);
    if (characterBundle) {
      const actor = characterBundle.createActor({ speciesId, side: "main", presentation: "hunt" });
      if (actor) {
        actor.sprite.scale.set(0.18);
        body.visible = false;
        node.addChild(actor.sprite);
        node.characterController = actor.controller;
        node.nativeFramePresenter = actor.nativeFramePresenter ?? null;
        node.characterSprite = actor.sprite;
        node.contactShadowArt = actor.contactShadowArt ?? null;
        node.lastCharacterX = null;
        node.lastCharacterY = null;
        node.restScale = actor.sprite.scale.x;
        node.motion = createHuntActorMotion();
      }
    }
    // Added last so it sits above the character sprite. The node itself is
    // mirrored to face the creature's heading, so the gauge cancels that flip
    // rather than being drawn backwards with it.
    const stamina = new PIXI.Graphics();
    stamina.visible = false;
    // Sweat over a bound partner, stars over a stunned or downed one.
    const moodFx = new PIXI.Graphics();
    node.addChild(stamina, moodFx);
    node.stamina = stamina;
    node.moodFx = moodFx;
    node.body = body;
    node.ring = ring;
    node.contactShadow = shadow;
    node.contactShadowKey = null;
    return node;
  }

  /** 2.5D fields: foliage in front of a visible creature fades so the hunt target stays readable. */
  function revealActorsBehindFoliage(view) {
    const occluders = fieldArt?.occluders;
    if (!occluders) return;
    const boxes = [];
    for (const wild of view.wildCreatures) {
      const node = wildNodes.get(wild.wildId);
      if (!node?.visible) continue;
      const sprite = node.characterSprite;
      boxes.push({ x: wild.worldX, y: wild.worldY, halfWidth: Math.max(18, (sprite?.width ?? 36) / 2),
        height: Math.max(40, (sprite?.height ?? 48) + (wild.worldZ ?? 0)),
        silhouette: occluders.usesActorAlpha ? describeHuntActorSilhouette(sprite, node) : null });
    }
    if (playerNode?.visible) boxes.push({ x: view.player.worldX, y: view.player.worldY, halfWidth: 24, height: 56 });
    occluders.revealActors(boxes);
  }

  function syncStamina(node, wild, tethered) {
    const gauge = huntStaminaGauge(wild, tethered);
    node.stamina.visible = gauge.visible;
    if (!gauge.visible) return;
    // Undo the parent's facing mirror so the gauge keeps its own direction.
    node.stamina.scale.x = node.scale.x < 0 ? -1 : 1;
    const key = `${gauge.x},${gauge.y},${gauge.width},${gauge.height},${gauge.fillWidth},${gauge.color}`;
    if (node.staminaKey === key) return;
    node.staminaKey = key;
    node.stamina.clear()
      .rect(gauge.x - 1, gauge.y - 1, gauge.width + 2, gauge.height + 2).fill({ color: STAMINA.edge, alpha: 0.85 })
      .rect(gauge.x, gauge.y, gauge.width, gauge.height).fill(STAMINA.track);
    if (gauge.fillWidth > 0) {
      node.stamina.rect(gauge.x, gauge.y, gauge.fillWidth, gauge.height).fill(gauge.color);
    }
  }

  function syncObjects(view) {
    if (lastGateId !== view.gateId) {
      // A different gate is a different world: drop every cached world node.
      for (const graphic of chunkCache.values()) graphic.destroy();
      chunkCache.clear();
      liveChunks.clear();
      terrainLayer.removeChildren();
      for (const node of objectNodes.values()) node.destroy();
      objectNodes.clear();
      objectLayer.removeChildren();
      lastGateId = view.gateId;
    }
    for (const entry of view.objects) {
      if (objectNodes.has(entry.objectId)) continue;
      const node = createObjectNode(entry);
      objectNodes.set(entry.objectId, node);
      objectLayer.addChild(node);
    }
  }

  /** The partner's motion layer: hop, struggle, lean, dust (huntActorMotion.js). */
  function syncMotion(node, wild, nativeFrame, placed, deltaMs, now) {
    const sprite = node.characterSprite;
    if (!sprite || !node.motion) return;
    if (!placed && Number.isFinite(node.restScale)) sprite.scale.set(node.restScale, node.restScale);
    const motion = stepHuntActorMotion(node.motion, { now, dt: deltaMs, worldX: wild.worldX, worldY: wild.worldY,
      textureKey: sprite.texture?.uid ?? nativeFrame?.cell ?? null, aiState: wild.aiState ?? null, bound: wild.bound === true,
      stunned: (wild.stunTicks ?? 0) > 0 || wild.state === "DOWN_ANIMATION", handReady: wild.state === "HAND_READY",
      reducedMotion: reducedFx() });
    sprite.position.set(motion.offsetX, motion.offsetY);
    sprite.scale.set(sprite.scale.x * motion.scaleX, sprite.scale.y * motion.scaleY);
    node.motionLean = motion.lean;
    // A reviewed walk or run keeps pace with the body (huntClipRate).
    node.nativeFramePresenter?.setTravelSpeed?.(node.motion.speed);
    node.motionShadowScale = motion.shadowScale;
    node.contactShadow.alpha = motion.shadowAlpha;
    node.motionState = motion.hop ? "HOP" : motion.struggle ? "STRUGGLE" : motion.running ? "RUN" : "NATIVE";
    // Feet that are off the ground (wingFlightArt.js) kick up no dust.
    if (motion.dust && sprite.visible && !(node.deepWater?.share > 0.3) && !(node.nativeFramePresenter?.getSnapshot?.()?.flightLift > 0)) {
      const back = node.motion.vx >= 0 ? -1 : 1;
      dustPuffs.push({ x: wild.worldX + back * 6, y: wild.worldY, vx: back * 14, age: 0 });
    }
    const fx = node.moodFx.clear();
    if (!motion.mood || !sprite.visible) return;
    // The drawn body's top (the texture's trim, not its padded canvas), a little above.
    const texture = sprite.texture, trimTop = texture?.trim?.y ?? 0;
    const top = sprite.y + (trimTop - sprite.anchor.y * (texture?.orig?.height ?? 0)) * Math.abs(sprite.scale.y) - 5;
    const t = now / 1000;
    if (motion.mood === "struggle") {
      for (const [side, phase] of [[-1, 0], [1, 0.5]]) {
        const lift = ((t * 1.6 + phase) % 1), x = side * (9 + lift * 4), y = top + 4 + lift * 6;
        fx.moveTo(x, y - 5).quadraticCurveTo(x + 3.5, y, x, y + 3).quadraticCurveTo(x - 3.5, y, x, y - 5)
          .fill({ color: 0x9fe6ff, alpha: 0.95 * (1 - lift * 0.6) }).stroke({ color: 0xffffff, width: 1, alpha: 0.9 * (1 - lift * 0.6) });
      }
    } else {
      const blink = wild.state === "HAND_READY" ? 0.55 + 0.45 * Math.sin(t * 9) : 1;
      for (let i = 0; i < 3; i++) {
        const a = t * 4 + i * Math.PI * 2 / 3;
        fx.star(Math.cos(a) * 11, top + Math.sin(a) * 3.5, 5, 3.6, 1.6).fill({ color: 0xffe066, alpha: blink })
          .stroke({ color: 0x8a5a00, width: 0.8, alpha: blink });
      }
    }
  }

  function syncDust(deltaMs) {
    stepHuntDust(dustPuffs, deltaMs);
    dustGraphic.clear();
    for (const puff of dustPuffs) {
      const k = puff.age / HUNT_ACTOR_MOTION.dustLifeMs;
      dustGraphic.ellipse(puff.x, puff.y, 2.5 + k * 4, 1.4 + k * 2).fill({ color: 0xe6dcc4, alpha: 0.38 * (1 - k) ** 2 });
    }
  }

  // Owner 2026-11-03: a roped or bound partner stays where it can be pulled:
  // never under the dock (bottom quarter), the HUD band or a side edge. The
  // camera eases after it through the same pan intent a drag uses.
  const FOLLOW_BOX = Object.freeze({ left: 0.12, right: 0.88, top: 0.2, bottom: 0.75, ease: 0.12, maxStep: 24 });
  function followHeldPartner(view) {
    if (view.tutorial || !view.transform || typeof source.intents.panCamera !== "function") return;
    const held = view.tools?.rope?.wildId ?? null;
    // A finger drawing a loop or dragging the map owns the view; a pull does not.
    if (!held && pointer.getOwner() !== null) return;
    const target = view.wildCreatures.find((wild) => wild.wildId === held) ?? view.wildCreatures.find((wild) => wild.bound);
    if (!target) return;
    const rect = view.viewRect ?? view.camera, scale = view.transform.scale;
    const width = view.transform.viewportWidth, height = view.transform.viewportHeight;
    const x = (view.viewportOffset?.x ?? 0) + (target.worldX - rect.left) * scale;
    const y = (view.viewportOffset?.y ?? 0) + (target.worldY - rect.top) * scale;
    const outside = (value, low, high) => value < low ? value - low : value > high ? value - high : 0;
    const dx = outside(x, width * FOLLOW_BOX.left, width * FOLLOW_BOX.right);
    const dy = outside(y, height * FOLLOW_BOX.top, height * FOLLOW_BOX.bottom);
    if (!dx && !dy || ![dx, dy].every(Number.isFinite)) return;
    const step = (d) => Math.sign(d) * Math.min(FOLLOW_BOX.maxStep, Math.abs(d) * FOLLOW_BOX.ease) / scale;
    source.intents.panCamera(step(dx), step(dy), width, height, view.panRequest);
  }

  function syncActors(view, deltaMs = 0) {
    const now = performance.now();
    if (!playerNode) {
      playerNode = createActorNode(0xe7c36f, "companion", { player: true });
      actorLayer.addChild(playerNode);
      playerNode.visible = false; // The original field pan has no walking avatar.
    }
    const playerMoved = playerNode.lastCharacterX !== null
      && (playerNode.lastCharacterX !== view.player.worldX || playerNode.lastCharacterY !== view.player.worldY);
    playerNode.characterController?.setAnimation(playerMoved ? "walk" : "idle", { restart: false });
    playerNode.position.set(view.player.worldX, view.player.worldY);
    playerNode.lastCharacterX = view.player.worldX;
    playerNode.lastCharacterY = view.player.worldY;
    playerNode.zIndex = Math.round(view.player.worldY);
    playerNode.scale.x = view.player.facing === "left" ? -1 : 1;

    const live = new Set(view.wildCreatures.map((wild) => wild.wildId));
    for (const [wildId, node] of wildNodes) {
      if (live.has(wildId)) continue;
      actorLayer.removeChild(node);
      node.destroy({ children: true });
      wildNodes.delete(wildId);
    }
    for (const wild of view.wildCreatures) {
      let node = wildNodes.get(wild.wildId);
      if (!node) {
        node = createActorNode(0x71879b, "wild creature", { speciesId: wild.speciesId });
        wildNodes.set(wild.wildId, node);
        actorLayer.addChild(node);
      }
      node.position.set(wild.worldX, wild.worldY - (wild.worldZ ?? 0));
      node.zIndex = Math.round(wild.worldY);
      // Shared cave passage (rebuilt review maps): fade into / out of the cave dark.
      node.alpha = wild.passageAlpha ?? 1;
      const nativeFrame = node.nativeFramePresenter?.apply(wild.nativeAnimation ?? null);
      const placed = node.characterSprite ? applyNativeCharacterCellGeometry(node.characterSprite,nativeFrame,2) : false;
      syncMotion(node, wild, nativeFrame, placed, deltaMs, now);
      // Wild instinct (AWAKENING_OVERDRIVE_20261109): an ancestral partner stands 1.15x as tall.
      const size = wild.instinct === "ANCESTOR" ? 1.15 : 1;
      // A partner turning round eases through edge-on instead of snapping (grounding/facingTurn.js).
      const facing = nativeFrame ? (nativeFrame.flipX ? -1 : 1) : (wild.facing === "left" ? -1 : 1);
      node.scale.x = stepFacingTurn(node.turn ??= {}, facing, now, { instant: reducedFx() || nativeFrame?.facingLocked === true }) * size;
      node.scale.y = (nativeFrame?.flipY ? -1 : 1) * size;
      drawInstinctAura(node, wild.instinct ?? null, now, wild.keenGrade ?? null);
      const contact = huntContactShadow(wild.speciesId, nativeFrame, wild.worldZ ?? 0, node.contactShadowArt);
      if (contact) {
        const key = JSON.stringify(contact.ellipses);
        if (node.contactShadowKey !== key) {
          const shadow = node.contactShadow.clear();
          for (const ellipse of contact.ellipses) {
            shadow.ellipse(ellipse.x, ellipse.y, ellipse.radiusX, ellipse.radiusY);
          }
          shadow.fill({ color: 0x02070a, alpha: 0.48 });
          node.contactShadowKey = key;
        }
      } else if (node.contactShadowKey !== null) {
        node.contactShadow.clear().ellipse(0, 4, 11, 4).fill({ color: 0x02070a, alpha: 0.48 });
        node.contactShadowKey = null;
      }
      node.threeContactEllipses = contact?.ellipses ?? [{x:0,y:4,radiusX:11,radiusY:4}];
      // The 3D scene uses a measured profile as is; without one it lays the footprint (HUNT_GROUNDING_20261110).
      node.threeContactMeasured = Boolean(contact);
      const ground = contact ?? huntShadowGroundTransform(nativeFrame, wild.worldZ ?? 0);
      node.contactShadow.y = ground.localY;
      node.contactShadow.scale.y = ground.scaleY;
      const tethered = view.selectedWildId === wild.wildId;
      // Rebuilt only when it changes: with 32 partners (HUNT_SPAWN_CLUSTERS_20261130) a per-frame Graphics rebuild of
      // every ring showed in the frame profile.
      if (node.ringTethered !== tethered) {
        node.ring.clear()
          .ellipse(0, 3, 13, 6)
          .stroke({ color: tethered ? TERRAIN.gold : TERRAIN.cyan, alpha: tethered ? 0.9 : 0.16, width: tethered ? 2 : 1.2 });
        node.ringTethered = tethered;
      }
      syncStamina(node, wild, tethered);
      // Deep water (huntThree/deepWaterLook.mjs): the 3D body sank, so what is drawn over its head goes down with it.
      const sink = node.deepWater?.sink ?? 0;
      node.stamina.y = sink; node.moodFx.y = sink;
    }
  }

  // A partner on screen goes into deep water: the quiet water sound the hot spring has, no more than one a second.
  let splashAt = -Infinity;
  function syncSplash(now) {
    for (const node of wildNodes.values()) {
      if (!node.deepWater?.entered) continue;
      node.deepWater.entered = false;
      if (now - splashAt < 1000) continue;
      splashAt = now;
      app.canvas?.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind: 'bathe' } }));
    }
  }

  // Wild instinct mark, 2D fallback (HUNT_INSTINCT_VFX_20261110). Owner 2026-11-10: not fancy -- the ground under
  // the feet glows in the tier's colour (veteran elite red-orange, ancestral violet), like the 3D scene's footprint.
  const INSTINCT_GLOW = { ELITE: 0xff2a10, ANCESTOR: 0x9a5cff };
  // 慧眼 (Batch B): a graded partner's ground glows gold (UR, S) or silver (A) the same way; an instinct's colour wins.
  const GRADE_GLOW = { UR: 0xffe066, S: 0xffb81c, A: 0xd9e3ee };
  function drawInstinctAura(node, instinct, now, keenGrade = null) {
    const color = INSTINCT_GLOW[instinct] ?? GRADE_GLOW[keenGrade];
    if (!color) { if (node.instinctAura) { node.instinctAura.destroy(); node.instinctAura = null; } return; }
    if (!node.instinctAura) {
      node.instinctAura = new PIXI.Graphics(); node.instinctAura.eventMode = "none"; node.instinctAura.label = "wild instinct";
      node.addChildAt(node.instinctAura, 0);
    }
    const g = node.instinctAura.clear(), sprite = node.characterSprite, tex = sprite?.texture;
    let x0 = -12, x1 = 12, y1 = 0;
    if (tex?.orig) {
      const r = tex.trim ?? { x: 0, y: 0, width: tex.orig.width, height: tex.orig.height };
      x0 = (r.x - sprite.anchor.x * tex.orig.width) * sprite.scale.x + sprite.x; x1 = x0 + r.width * sprite.scale.x;
      y1 = Math.max((r.y - sprite.anchor.y * tex.orig.height) * sprite.scale.y + sprite.y,
        (r.y + r.height - sprite.anchor.y * tex.orig.height) * sprite.scale.y + sprite.y);
      if (x1 < x0) [x0, x1] = [x1, x0];
    }
    const rx = Math.max((x1 - x0) * 0.42, 8), ry = Math.max(rx * 0.5, 3), cx = (x0 + x1) / 2, cy = Math.max(y1, 0) - ry * 0.35;
    for (const k of [1, 0.75, 0.5]) g.ellipse(cx, cy, rx * k, ry * k).fill({ color, alpha: 0.28 });
  }

  const reducedFx=()=>globalThis.document?.documentElement?.dataset.motion==='reduced';

  const observeTools = createHuntSoundObserver(kind => {
    app.canvas?.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind } }));
  });
  // A short wisp, bubble or glint identifies the three baits even at phone
  // scale. Share the existing stroke layer and paint clock, with no simulation
  // state or particle allocation. Keep the last bite quiet under a feeding actor.
  function drawBaitCue(o,now) {
    if(o.itemIndex<1||o.itemIndex>3||o.tier<1)return;
    const tick=Math.floor((now+o.x*13+o.y*7)/96)%16;
    if(tick>=7)return;
    const large=o.itemIndex===1;
    const x=Math.round(o.x)-(large?4:2),y=Math.round(o.y)-(large?33:23);
    const g=toolGraphic,fade=1-tick/8;
    if(large){
      const dx=tick<3?1:-1;
      g.rect(x+dx,y-tick,2,4).rect(x+5-dx,y+2-tick,1,3).fill({color:0xffedcd,alpha:.83*fade});
    }else if(o.itemIndex===2){
      g.rect(x-1,y-tick,3,3).fill({color:0x532d76,alpha:fade});
      g.rect(x,y-tick,2,2).fill({color:0xf1adff,alpha:fade});
      if(tick>2)g.rect(x+4,y+5-tick,2,2).fill({color:0xc693ed,alpha:fade});
    }else{
      const d=tick<2?2:3;
      g.rect(x-d,y,2*d+1,1).rect(x,y-d,1,2*d+1).fill({color:0xfffcaf,alpha:fade});
    }
  }
  function syncEnclosure(view) {
    observeTools(view.tools);
    let nativeCount=0;
    floorSprites.length=0;
    for(const sprite of toolSprites)sprite.visible=false;
    strokeGraphic.clear();
    toolGraphic.clear();flashGraphic.clear();
    const cueTime=reducedFx()?null:performance.now();
    if(view.tools){
      for(const o of (view.tools.objects??[]).flatMap(huntTrapLayers)){
        if(o.visible===false||o.kind==='WIRE')continue; // wires: huntWireVfx below
        const frame=feedbackArt?.getFrame(o);
        if(frame){
          const sprite=toolSprites[nativeCount]??new PIXI.Sprite(frame.texture);
          if(!toolSprites[nativeCount]){toolSprites.push(sprite);nativeTools.addChild(sprite);}
          // Meat and the traps' ground parts sort with the creatures (huntPlacedDepth).
          // Rope, cursor and other feedback retain the overlay layer.
          const depth=huntPlacedDepth(o),layer=depth===null?nativeTools:actorLayer;
          if(sprite.parent!==layer)layer.addChild(sprite);
          sprite.zIndex=Math.round(o.y)+(depth??0);
          nativeCount++;sprite.texture=frame.texture;sprite.anchor.set(frame.origin[0]/frame.width,frame.origin[1]/frame.height);
          sprite.scale.set(frame.displayScale??2);sprite.position.set(o.x,o.y);sprite.visible=true;
          // A Pixi-only overlay covers Three actors, even for the starter tiers.
          if(depth!==null && depth<=0)floorSprites.push(sprite);
          if(o.kind==='MEAT'&&cueTime!==null)drawBaitCue(o,cueTime);
          continue;
        }
        const g=toolGraphic,x=o.x,y=o.y;
        if(o.kind==='MEAT'){
          g.ellipse(x,y+2,12,4).fill({color:0x153b3d,alpha:.2});
          g.moveTo(x-9,y+4).lineTo(x+9,y-4).stroke({color:0xfff4d5,width:5});
          g.ellipse(x,y-2,7+o.tier,6+o.tier).fill([0xdc9162,0xdc9162,0xa684c5,0x7daecc][o.itemIndex]).stroke({color:0x6b4944,width:1});
        }else if(o.kind==='DECOY'){
          g.circle(x,y,10).fill({color:0xf3bb62,alpha:o.state===1?.5:1}).stroke({color:0x855b32,width:2});
          g.circle(x-4,y-2,2).circle(x+4,y-2,2).fill(0x40555e);
          g.moveTo(x-5,y+6).lineTo(x+5,y+6).stroke({color:0x40555e,width:2});
        }else if(o.kind==='LIGHT'){
          g.circle(x,y-9,18).fill({color:0xffec86,alpha:.18});
          g.roundRect(x-7,y-20,14,18,4).fill(0xfff29b).stroke({color:0x5294a8,width:2});
          g.moveTo(x,y-1).lineTo(x,y+9).stroke({color:0x528294,width:4});
        }else if(o.kind==='CAPTURE_TRAP'){
          g.ellipse(x,y,20,11).fill({color:0x79dcdb,alpha:.2}).stroke({color:0x6fc5d9,width:3});
          if(o.triggered)g.roundRect(x-18,y-27,36,34,6).stroke({color:0xffe58e,width:3});
        }else if(o.kind==='BOMB'||o.kind==='MINE'){
          if(o.state>4)continue; // No transition cells in the fallback drawing.
          g.ellipse(x,y,12,7).fill(o.kind==='MINE'?0x789aa3:0x708298).stroke({color:0xe9ddb0,width:2});
          g.circle(x,y-5,3).fill(o.state===4?0xff8568:0xfadd71);
        }else if(o.kind==='SHOT_IMPACT'||o.kind==='TOOL_BURST'){
          const r=o.kind==='SHOT_IMPACT'?12:o.sequence===3?24:10;
          g.star(x,y,6,r,r*.4).fill({color:0xffdd80,alpha:Math.min(1,o.remaining/8)});
          g.star(x,y,6,r*.55,r*.2).fill({color:0xfff8d3,alpha:Math.min(1,o.remaining/8)});
        // The flash-intensity preference scales only how bright it looks.
        }else if(o.kind==='FLASH')flashGraphic.rect(0,0,app.screen.width,app.screen.height).fill({color:0xffffe6,alpha:o.alpha*flashScale()});
      }
      wireVfx.update({objects:view.tools.objects??[],now:performance.now(),reduced:reducedFx()});
      ropeVfx.update({tools:view.tools,wilds:view.wildCreatures??[],now:performance.now(),reduced:reducedFx()});
      return;
    }
    ropeVfx.update({ tools: null, wilds: [], now: performance.now(), reduced: reducedFx() });
    wireVfx.update({ objects: [], now: performance.now(), reduced: reducedFx() });
    const points = view.enclosure?.points;
    if (!Array.isArray(points) || points.length === 0) return;
    strokeGraphic.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index += 1) {
      strokeGraphic.lineTo(points[index].x, points[index].y);
    }
    strokeGraphic.stroke({ color: TERRAIN.cyan, width: 3, cap: "round", join: "round", alpha: 0.92 });
  }

  function capturePathPoint(path, progress) {
    const inverse = 1 - progress;
    return {
      x: inverse * inverse * path.start.x
        + 2 * inverse * progress * path.control.x
        + progress * progress * path.end.x,
      y: inverse * inverse * path.start.y
        + 2 * inverse * progress * path.control.y
        + progress * progress * path.end.y
    };
  }

  // Measure once per capture. DOM boxes use CSS pixels, the path uses
  // Pixi screen coordinates, and the field may occupy only part of the page.
  let captureTarget = null;
  function measureCaptureTarget() {
    const { width, height } = app.screen;
    const canvas = app.canvas;
    const field = canvas?.closest?.(".cm-vs2-field");
    const bounds = field && canvas.getBoundingClientRect();
    const overlays = [];
    if (bounds?.width && bounds.height) {
      for (const element of field.querySelectorAll(".cm-hunt-tools, .cm-vs2-field__hint")) {
        const box = element.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        overlays.push({
          left: (box.left - bounds.left) * width / bounds.width,
          right: (box.right - bounds.left) * width / bounds.width,
          top: (box.top - bounds.top) * height / bounds.height,
          bottom: (box.bottom - bounds.top) * height / bounds.height
        });
      }
    }
    return captureStorageTarget(width, height, overlays);
  }

  function syncCaptureStorageVfx(view) {
    const effect = view.tools?.captureEffects?.[0] ?? null;
    if (!effect) {
      captureTarget = null;
      if (captureLayer.visible) captureTrail.clear();
      captureLayer.visible = false;
      captureVfxDiagnostics = Object.freeze({ visible: false, stage: "HIDDEN", wildId: null });
      return;
    }
    captureTrail.clear();

    const scale = view.transform.scale;
    const start = {
      x: (view.viewportOffset?.x ?? 0) + (effect.worldX - (view.viewRect ?? view.camera).left) * scale,
      y: (view.viewportOffset?.y ?? 0) + (effect.worldY - (effect.worldZ ?? 0) - (view.viewRect ?? view.camera).top) * scale
    };
    const target = captureTarget ??= measureCaptureTarget();
    const frame = captureStorageVfxFrame(effect, start, target);
    captureLayer.visible = frame.visible;
    captureNode.visible = frame.visible;
    if (!frame.visible) {
      captureVfxDiagnostics = Object.freeze({ visible: false, stage: frame.stage, wildId: effect.wildId });
      return;
    }

    captureNode.position.set(frame.x, frame.y);
    captureNode.scale.set(frame.scale);
    captureNode.alpha = frame.alpha;
    captureRays.rotation = (effect.counter ?? 0) * 0.075;
    captureHalo.scale.set(0.82 + Math.sin((effect.counter ?? 0) * 0.38) * 0.12);
    captureArrival.visible = frame.stage === "ARRIVAL";
    captureArrival.alpha = frame.arrival;
    captureCore.visible = frame.stage !== "ARRIVAL" || frame.progress < 0.72;

    if (frame.stage === "FLIGHT" && frame.path && frame.trail > 0) {
      const from = capturePathPoint(frame.path, Math.max(0, frame.progress - 0.2));
      const midpoint = capturePathPoint(frame.path, Math.max(0, frame.progress - 0.09));
      captureTrail
        .moveTo(from.x, from.y)
        .quadraticCurveTo(midpoint.x, midpoint.y, frame.x, frame.y)
        .stroke({ color: 0x74e8ed, alpha: 0.22 + frame.trail * 0.5, width: 4, cap: "round" })
        .moveTo(midpoint.x, midpoint.y)
        .lineTo(frame.x, frame.y)
        .stroke({ color: 0xeafffb, alpha: 0.62 + frame.trail * 0.32, width: 1.5, cap: "round" });
    }

    captureVfxDiagnostics = Object.freeze({
      visible: true,
      stage: frame.stage,
      wildId: effect.wildId,
      phase: effect.phase,
      counter: effect.counter,
      evidence: effect.timingAuthority,
      art: "ORIGINAL_CREATED_VECTOR"
    });
  }

  function render(deltaMs = 0) {
    if (disposed) return;
    const view = source.field.getView({
      viewportWidth: app.screen.width,
      viewportHeight: app.screen.height
    });
    if (!view) return;

    if (fieldArt) {
      const art = fieldArt.getDiagnostics();
      if (art.worldWidthPx !== view.worldWidthPx || art.worldHeightPx !== view.worldHeightPx) {
        throw new RangeError(`Hunt field art/world mismatch: ${art.fieldId}`);
      }
    }

    if (backdropWidth !== app.screen.width || backdropHeight !== app.screen.height) {
      backdropWidth = app.screen.width;
      backdropHeight = app.screen.height;
      backdrop
        .clear()
        .rect(0, 0, backdropWidth, backdropHeight).fill(TERRAIN.groundLow)
        .ellipse(backdropWidth * 0.2, backdropHeight * 0.12, backdropWidth * 0.7, backdropHeight * 0.38)
        .fill({ color: TERRAIN.cyan, alpha: 0.035 });
    }
    // A complete production composite already contains original terrain and
    // static object art. The procedural layers remain the honest fallback only;
    // drawing both would duplicate props and expose mismatched silhouettes.
    if (fieldArt) {
      terrainLayer.visible = false;
      objectLayer.visible = false;
    } else {
      terrainLayer.visible = true;
      objectLayer.visible = true;
      syncObjects(view);
      syncTerrain(view);
    }
    syncActors(view, deltaMs);
    syncDust(deltaMs);
    followHeldPartner(view);
    factoryShutters?.sync(view, deltaMs);
    revealActorsBehindFoliage(view);
    syncEnclosure(view);
    syncCaptureStorageVfx(view);
    tutorialGuide.clear();
    const guide=view.tutorial?.guide??view.tutorial?.pointer;
    if(guide)tutorialGuide.circle(guide.x,guide.y,24).stroke({color:0x65dbc4,width:3}).circle(guide.x,guide.y,5).fill({color:0xf4ffe5});
    // Crop the map intersection only; margins remain the existing neutral
    // backdrop and cannot expose out-of-map terrain, tools or actor pixels.
    mapClip.clear();
    if (view.viewRect) {
      const rect = view.visibleMapRect;
      if (rect) {
        const origin = view.toViewportPoint({ x: rect.left, y: rect.top });
        mapClip.rect(origin.x, origin.y, (rect.right - rect.left) * view.transform.scale,
          (rect.bottom - rect.top) * view.transform.scale).fill(0xffffff);
      }
      world.mask = mapClip;
    } else world.mask = null;
    mapClip.visible = !!view.viewRect;
    // The presentation window moves only the world container, never native focus.
    world.scale.set(view.transform.scale);
    world.position.set((view.viewportOffset?.x ?? 0) - (view.viewRect ?? view.camera).left * view.transform.scale, (view.viewportOffset?.y ?? 0) - (view.viewRect ?? view.camera).top * view.transform.scale);
    fieldArt?.occluders?.syncView(view.visibleMapRect ?? view.viewRect ?? {left:(view.viewRect ?? view.camera).left,top:(view.viewRect ?? view.camera).top,right:(view.viewRect ?? view.camera).left+app.screen.width/view.transform.scale,bottom:(view.viewRect ?? view.camera).top+app.screen.height/view.transform.scale});
    if (threePilot) {
      const active = threePilot.sync({view, wildNodes, floorSprites,
        backgroundNodes:[backdrop, productionArtLayer, terrainLayer, objectLayer], dust:{puffs:dustPuffs, graphic:dustGraphic}});
      if (active && !threeActive) fieldArt?.occluders?.detach();
      if (!active && threeActive) fieldArt?.occluders?.attach(actorLayer);
      threeActive = active;
      if (active) syncSplash(performance.now());
      // Observable renderer state for normal-flow gates: 3D must not fall back silently.
      if (app.canvas?.dataset && app.canvas.dataset.huntThree !== (active ? "active" : "fallback")) app.canvas.dataset.huntThree = active ? "active" : "fallback";
    }
    if(onActorFrame)onActorFrame(view.wildCreatures.map(wild=>({wildId:wild.wildId,speciesId:wild.speciesId,
      x:(view.viewportOffset?.x ?? 0)+(wild.worldX-(view.viewRect ?? view.camera).left)*view.transform.scale,y:(view.viewportOffset?.y ?? 0)+(wild.worldY-(view.viewRect ?? view.camera).top)*view.transform.scale,
      state:wild.state??null,bound:wild.bound??false,stunTicks:wild.stunTicks??0,worldX:wild.worldX,worldY:wild.worldY,moving:wild.moving===true,currentHp:wild.currentHp??null,maxHp:wild.maxHp??null})),view.tools);
  }

  const pointer = createHuntFieldPointer({
    getView: () => source.field.getView({ viewportWidth: app.screen.width, viewportHeight: app.screen.height }),
    intents: source.intents
  });
  // A page point in this canvas's own pixels, as a world point on the visible map.
  function deployPoint(clientX, clientY) {
    if (disposed || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
    const global = new PIXI.Point();
    app.renderer.events.mapPositionToPoint(global, clientX, clientY);
    const view = source.field.getView({ viewportWidth: app.screen.width, viewportHeight: app.screen.height });
    if (!view || global.x < 0 || global.y < 0 || global.x > app.screen.width || global.y > app.screen.height) return null;
    if (view.containsViewportPoint && !view.containsViewportPoint(global)) return null;
    return view.toWorldPoint(global);
  }
  const onPointerDown = (event) => pointer.down(event);
  const onPointerMove = (event) => pointer.move(event);
  const onPointerUp = (event) => pointer.up(event);
  const onPointerCancel = (event) => pointer.cancel(event);
  const cancelPointer = () => { pointer.cancel(); factoryShutters?.reset(); };
  const cancelHiddenPointer = () => { if (globalThis.document?.hidden) cancelPointer(); };
  globalThis.addEventListener?.("blur", cancelPointer);
  globalThis.document?.addEventListener("visibilitychange", cancelHiddenPointer);

  function advance(ticker) {
    if (disposed) return;
    source.field.tick(ticker.deltaMS);
    if (disposed) return;
    fieldArt?.update(ticker.deltaMS);
    render(ticker.deltaMS);
    playerNode?.characterController?.update(ticker);
    for (const node of wildNodes.values()) node.characterController?.update(ticker);
  }

  app.stage.on("pointerdown", onPointerDown);
  app.stage.on("globalpointermove", onPointerMove);
  app.stage.on("pointerup", onPointerUp);
  app.stage.on("pointerupoutside", onPointerUp);
  app.stage.on("pointercancel", onPointerCancel);
  app.ticker.add(advance);

  const unobserveResize = stage.onResize(() => { captureTarget = null; cancelPointer(); render(); });
  const unobserveContextLost = stage.onContextLost(() => {
    cancelPointer();
    onFallback("The 2D field context was lost. Screen controls remain available; reload to restore the field.");
  });

  const presentation = Object.freeze({
    render() {
      // The DOM shell may ask for a repaint after its own update. The ticker is
      // authoritative; this is an idempotent sync.
      render();
    },

    // Drag-to-deploy from the HUD dock (Owner 2026-10-28): a page point lands on
    // the field exactly as a tap there would -- the canvas rect mapping Pixi
    // uses, the visible map only, and the tool's own down/up intents.
    canDeployAt(clientX, clientY) { return deployPoint(clientX, clientY) !== null; },
    deployAt(clientX, clientY) {
      if (pointer.getOwner() !== null) return false;
      const point = deployPoint(clientX, clientY);
      if (!point) return false;
      const accepted = source.intents.toolPointerDown?.(point.x, point.y) ?? false;
      if (accepted) source.intents.toolPointerUp?.(point.x, point.y);
      return Boolean(accepted);
    },

    getDiagnostics() {
      const view = source.field.getView({ viewportWidth: app.screen.width, viewportHeight: app.screen.height });
      return Object.freeze({
        renderer: "PIXI_SCENE_ON_SHARED_STAGE",
        applicationCount: 1,
        ticker: "APPLICATION_OWNED",
        threeUsed: threeActive,
        threePilot: threePilot?.getDiagnostics() ?? null,
        gateId: view?.gateId ?? null,
        worldWidthPx: view?.worldWidthPx ?? null,
        worldHeightPx: view?.worldHeightPx ?? null,
        cachedChunks: chunkCache.size,
        visibleChunks: liveChunks.size,
        wildCount: wildNodes.size,
        camera: view?.camera ?? null,
        viewRect: view?.viewRect ?? view?.camera ?? null,
        visibleMapRect: view?.visibleMapRect ?? null,
        viewportOffset: view?.viewportOffset ?? { x: 0, y: 0 },
        transform: view?.transform ?? null,
        // Where the live actors are on this canvas, in its own pixels. The
        // native controller owns their positions and moves them every frame, so
        // they cannot be recomputed from the gate's spawn table by anything
        // outside the running field -- which is what left the VS3 capture gate
        // unable to point at a creature at all.
        // Same camera-and-scale placement the world container is given below,
        // written out rather than imported: this renderer consumes the published
        // view and its one pointer adapter, never the Hunt domain.
        wildScreenPositions: Object.freeze((view?.wildCreatures ?? []).map((wild) => Object.freeze({
          wildId: wild.wildId,
          x: (view.viewportOffset?.x ?? 0) + (wild.worldX - (view.viewRect ?? view.camera).left) * view.transform.scale,
          y: (view.viewportOffset?.y ?? 0) + (wild.worldY - (view.viewRect ?? view.camera).top) * view.transform.scale,
          state: wild.state ?? null, moving: wild.moving === true,
          currentHp: wild.currentHp ?? null, maxHp: wild.maxHp ?? null, instinct: wild.instinct ?? null
        }))),
        selectedWildId: view?.selectedWildId ?? null,
        captureAvailability: view?.captureAvailability ?? null,
        captureVfx: captureVfxDiagnostics,
        factoryShutters: factoryShutters?.getDiagnostics() ?? null,
        activePointerId: pointer.getOwner(),
        objectCount: objectNodes.size,
        characterAssetFailures,
        characterArt: characterBundle?.getDiagnostics() ?? null,
        actorMotion: [...wildNodes.entries()].map(([wildId, node]) => Object.freeze({ wildId,
          state: node.motionState ?? "NATIVE", textureKey: node.motion?.textureKey ?? null, lean: node.motionLean ?? 0 })),
        dustPuffs: dustPuffs.length,
        nativeCharacterFrames: [...wildNodes.entries()].flatMap(([wildId, node]) => {
          const frame = node.nativeFramePresenter?.getSnapshot();
          return frame ? [{ wildId, ...frame }] : [];
        }),
        viewport: Object.freeze({ width: app.screen.width, height: app.screen.height }),
        art: fieldArt?.getDiagnostics() ?? Object.freeze({
          assetId: TEMPORARY_ART_ID,
          role: "PROCEDURAL_FALLBACK"
        })
      });
    },

    setFeedbackArt(art) {
      if (feedbackArt && feedbackArt !== art) {
        void feedbackArt.dispose();
      }
      feedbackArt = art;
    },

    getFeedbackArt() {
      return feedbackArt;
    },

    dispose() { teardown(true); }
  });
  // Construction is transactional (memory audit 2026-11-17): a first frame that throws
  // (an art/world mismatch) used to leave this scene's per-frame callback on the shared
  // ticker -- throwing every frame, which stops Pixi's loop -- plus its stage handlers and
  // window listeners, and the whole field around them. The caller still owns the bundles
  // and the 3D map until mount succeeds, so a failed mount leaves those to it.
  try { render(); }
  catch (error) { teardown(false); throw error; }
  return presentation;

  function teardown(releaseOwned) {
    if (disposed) return;
    disposed = true;
    cancelPointer();
    globalThis.removeEventListener?.("blur", cancelPointer);
    globalThis.document?.removeEventListener("visibilitychange", cancelHiddenPointer);
    unmarkScene();
    unobserveResize();
    unobserveContextLost();
    if (releaseOwned) threePilot?.dispose();
    ropeVfx.destroy();
    wireVfx.destroy();
    app.ticker.remove(advance);
    app.stage.off("pointerdown", onPointerDown);
    app.stage.off("globalpointermove", onPointerMove);
    app.stage.off("pointerup", onPointerUp);
    app.stage.off("pointerupoutside", onPointerUp);
    app.stage.off("pointercancel", onPointerCancel);
    for (const graphic of chunkCache.values()) graphic.destroy();
    chunkCache.clear();
    liveChunks.clear();
    objectNodes.clear();
    wildNodes.clear();
    playerNode = null;
    if (fieldArt?.displayObject.parent === productionArtLayer) {
      productionArtLayer.removeChild(fieldArt.displayObject);
    }
    factoryShutters?.dispose();
    fieldArt?.occluders?.detach();
    if (scene.parent) scene.parent.removeChild(scene);
    scene.destroy({ children: true });
    if (releaseOwned) {
      void fieldArt?.dispose();
      void feedbackArt?.dispose();
      void characterBundle?.dispose();
    }
    characterBundle = null;
    // The Application belongs to the stage and outlives this scene.
  }
}
