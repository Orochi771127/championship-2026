// VS5 -- Auto Battle scene on the single Championship Pixi stage.
//
// The screen is a 9:16 portrait frame divided into the five bands
// docs/contracts/championship/battle-field-presentation.v1.json declares. The
// original is a two-screen portrait stack -- every ROM background witness comes
// in a _main / _sub pair -- so a phone held upright is the faithful shape, and
// the bands above and below the field are what the second screen carried.
//
// WHY THE FIELD BAND IS 0.375 TALL
// --------------------------------
// A full-width band 0.375 of a 9:16 frame tall is exactly 3:2. That is the
// host the VS5 contract sizes. Native arena pixels are 52x34 cells / 416x272
// (26:17), so licensed art is contain-fit into this host -- small letterbox,
// nearest, never stretched to 3:2.
//
// THE SCENE DRAWS THE FIELD AND ONLY THE FIELD
// --------------------------------------------
// Its host IS the field band -- the DOM sizes that element at 3:2 from the same
// contract -- so the canvas is filled edge to edge with the arena and nothing
// else. The clock, the two HUD rows and the result belong to the DOM view, which
// owns screen UI here exactly as it does for the Hunt field. An earlier revision
// of this file drew all five bands inside the field band, which put a second
// copy of the HUD inside the arena; battleFrameRect and battleBandRect are still
// exported because the DOM needs the same geometry, but the scene no longer uses
// them to lay itself out.
//
// WHAT THIS DRAWS, AND WHAT IT REFUSES TO
// ---------------------------------------
// Every bar here is a field the battle lane traced to a ROM read site. There is
// no accuracy meter, no floating number over a hit and no command menu: the
// original has none of the three, and VS5 is Auto Battle, so nothing on screen
// may imply the viewer chooses. The one thing drawn that the ROM does not decide
// is WHERE the six stand -- states 4 and 5 carry that geometry and are untraced
// -- so the stand markers come from the presentation source, which labels them
// PRODUCT_AUTHORED.
//
// ART
// ---
// Licensed arena pixels load from assets/production/battle/licensed-runtime-v1
// via main.js. The presentation contract still names no file path. When those
// pixels are present they replace the procedural plate. Eligible character
// identities replace stand markers using native pixel sizing; missing identity
// or sizing retains the marker. Bounded raw character sequences follow existing
// dispatch events; original movement and launch timing remain partial.
// When arena pixels are absent, the scene draws product-authored neutral technical
// art. Ten of the eleven arenas share one common ring and BATTLE_CYBERSPACE has
// none, so the fallback ring is drawn only when the frame says the arena has
// that layer.
//
// Words are not drawn here at all: the stage's declared API is Container and
// Graphics, and every label on this screen belongs to the DOM view. The one
// exception is the dynamic presentation (OWNER_APPROVED_ADAPTATION 2026-10-12,
// presentation/battleFx/): its impact words, move callout and overhead bars
// are part of the played picture, follow the camera, and are localized through
// uiText by the caller.

import {stepSignatureMove,signatureTint} from '../signatureMoveClip.js';
import contract from "../../../../docs/contracts/championship/battle-field-presentation.v1.json" with { type: "json" };
import { prefersReducedMotion, currentQualityTier, flashScale as currentFlashScale } from '../presentationPreferences.js';
import {battleFocusViewport,drawBattleDigitalCurtain,BATTLE_PRELUDE_ZOOM_SHARE} from '../battleFocusViewport.js';
import {createBattleEffectSprites} from '../battleEffectSprites.js';
import {createBattleStatusAilmentFx, multiplyTint} from '../battleFx/battleStatusAilmentFx.js';
import {createBm03GroundShadows} from '../bm03GroundShadows.js';
import {createBattleContactShadows,battleContactEllipse,drawBattleContactFallback} from './battleContactShadows.js';
import {createBattleCastShadows,battleArenaTint,battleIdleBreath} from './battleArenaLight.js';
import {stepFacingTurn} from '../grounding/facingTurn.js';
import {createBattleFxCamera,clampBattleCameraToMap,battleFxFreezePace,battleFxApproach,createBattleFxSteadyInsets,battleFxReferenceSubject} from '../battleFx/battleFxCamera.js';
import {createAutoMoveAtlas} from '../battleFx/autoMoveAtlas.js';
import {createBattleFxEventTracker} from '../battleFx/battleFxEvents.js';
import {createBattleFxLayer, battleFxStasisTint} from '../battleFx/battleFxLayer.js';
import {createRemadeEffectArt} from '../vfx/remadeEffectCells.js';
import {createBattleHitFeel} from '../battleFx/battleHitFeel.js';
import {createBattleBurstShell} from './battleBurstShell.js';
import {burstShowMarks,burstShowBeat} from '../../contracts/burstEvolutionTimeline.js';
import {createBurstEvolutionShow,burstShellRadius,burstShowCloseUp,burstShowFocus,burstShowKnock,burstShowPose,burstShowSwell,BURST_SHOW_Z} from './burstEvolutionShow.js';
import {GACHA_BLOODLINES} from '../../gacha/cyberGacha.js';
import {createStarBacklights,createStarSparks,positionStarLight} from '../starBattleLook.js';
import {createPixiGradeAura,gradeAuraId,gradeAuraLook} from '../gradeAura.js';

const PALETTE = Object.freeze({
  letterbox: 0x072f5e,
  ground: 0x123039,
  groundLow: 0x0d2530,
  ring: 0xd2ad5d,
  ringInner: 0x6fd0d8,
  engaged: 0xf0e0a8,
  teamZero: 0x6fd0d8,
  teamOne: 0xd88a6f,
  level: 0x8d8f9a
});

const TEMPORARY_ART_ID = "art:battle_field:vs5:procedural-neutral-arena";

function bandById(id) {
  const band = contract.bands.find((entry) => entry.id === id);
  if (!band) throw new TypeError(`The Battle field contract has no ${id} band`);
  return band;
}

/** Kept so a caller can ask what aspect this scene's host must be. */
export const BATTLE_FIELD_BAND = bandById("FIELD");
// Owner 2026-10-10: readability of the accepted original bodies on the full-field phone view.
// This presentation factor does not redefine native pixel density or simulation coordinates.
export const BATTLE_ORIGINAL_CHARACTER_DISPLAY_SCALE = contract.originalCharacterDisplay.scale;

function assertDependencies(stage, source) {
  if (!stage || !stage.PIXI || !stage.app || typeof stage.createSceneRoot !== "function"
    || typeof stage.onResize !== "function") {
    throw new TypeError("The Battle field requires the Championship Pixi stage");
  }
  if (!source || typeof source.getView !== "function" || typeof source.getFrame !== "function"
    || typeof source.tick !== "function") {
    throw new TypeError("The Battle field requires the VS5 battle presentation source");
  }
}

/**
 * The 9:16 frame inside a viewport of any shape.
 *
 * The screen is authored portrait, so a wider viewport gets pillarboxed rather
 * than stretched: the bands keep their proportions and the art keeps its aspect.
 */
export function battleFrameRect(viewportWidth, viewportHeight) {
  const target = contract.frame.referenceWidth / contract.frame.referenceHeight;
  const width = Math.min(viewportWidth, viewportHeight * target);
  const height = width / target;
  return Object.freeze({
    x: (viewportWidth - width) / 2,
    y: (viewportHeight - height) / 2,
    width,
    height
  });
}

/** A band's pixel rectangle inside that frame. */
export function battleBandRect(band, frame) {
  return Object.freeze({
    x: frame.x,
    y: frame.y + band.top * frame.height,
    width: frame.width,
    height: band.height * frame.height
  });
}

/**
 * Display-only separation (Owner 2026-11-03): fighters whose ground points
 * nearly coincide are drawn apart sideways, so a clinch of six reads as six
 * bodies instead of one heap. Each point is pushed by at most `maxShift`, so
 * native impact sparks still land on the drawn body; the stand positions the
 * battle owns are untouched. Returns slot -> offset x.
 */
export function battleSeparationOffsets(points, radius, maxShift = radius) {
  const offsets = new Map(points.map(p => [p.slot, 0]));
  if (!(radius > 0)) return offsets;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
      const a = points[i], b = points[j];
      const ax = a.x + offsets.get(a.slot), bx = b.x + offsets.get(b.slot);
      const dx = bx - ax, dy = (b.y - a.y) * 2.2, distance = Math.hypot(dx, dy);
      if (distance >= radius) continue;
      // Teammates spread fully; opponents only partly, so a melee exchange still touches.
      const share = (radius - distance) / 2 * (a.team === b.team ? 1 : 0.55);
      const side = dx !== 0 ? Math.sign(dx) : (a.slot < b.slot ? 1 : -1);
      offsets.set(a.slot, offsets.get(a.slot) - side * share);
      offsets.set(b.slot, offsets.get(b.slot) + side * share);
    }
  }
  // Scale the whole set, never clamp it: clamping would stack a pile again at the cap.
  const cap = Math.max(0, Math.min(radius, maxShift)), peak = Math.max(0, ...[...offsets.values()].map(Math.abs));
  if (peak > cap) for (const [slot, value] of offsets) offsets.set(slot, value * cap / peak);
  return offsets;
}

/** The drawn animation cell in the actor layer: wide wings, facing, squash and rotation included. */
function drawnBounds(sprite, texture, trim) {
  const angle = sprite.rotation ?? 0, cos = Math.cos(angle), sin = Math.sin(angle);
  const lx = trim.x - texture.orig.width * sprite.anchor.x - (sprite.pivot?.x ?? 0);
  const ly = trim.y - texture.orig.height * sprite.anchor.y - (sprite.pivot?.y ?? 0);
  const corners = [[lx, ly], [lx + trim.width, ly], [lx, ly + trim.height], [lx + trim.width, ly + trim.height]]
    .map(([px, py]) => ({x: sprite.x + px * sprite.scale.x * cos - py * sprite.scale.y * sin,
      y: sprite.y + px * sprite.scale.x * sin + py * sprite.scale.y * cos}));
  return {left: Math.min(...corners.map(p => p.x)), right: Math.max(...corners.map(p => p.x)),
    top: Math.min(...corners.map(p => p.y)), bottom: Math.max(...corners.map(p => p.y))};
}

function drawStandMarkers(graphic, rect, view, renderedSlots = new Set()) {
  for (const combatant of view.combatants) {
    if (!combatant.present || renderedSlots.has(combatant.slot)) continue;
    const x = rect.x + combatant.stand.x * rect.width;
    const y = rect.y + combatant.stand.y * rect.height;
    const size = rect.height * 0.08;
    const colour = combatant.team === 0 ? PALETTE.teamZero : PALETTE.teamOne;
    graphic.ellipse(x, y + size * 0.9, size * 1.1, size * 0.36).fill({ color: 0x000000, alpha: 0.32 });
    graphic.circle(x, y, size).fill({ color: colour, alpha: combatant.down ? 0.25 : 0.95 });
    if (combatant.engaged) {
      graphic.circle(x, y, size * 1.45).stroke({ color: PALETTE.engaged, alpha: 0.8, width: 2 });
    }
  }
}

/**
 * Procedural fallback: a ground plate, the common ring when the arena has one,
 * and a stand marker per combatant.
 */
function drawField(graphic, rect, frame, view, renderedSlots) {
  graphic.rect(rect.x, rect.y, rect.width, rect.height).fill(PALETTE.ground);

  const centreX = rect.x + rect.width / 2;
  const centreY = rect.y + rect.height * 0.56;
  const radiusX = rect.width * 0.44;
  const radiusY = rect.height * 0.34;

  graphic.ellipse(centreX, centreY, radiusX, radiusY).fill({ color: PALETTE.groundLow, alpha: 0.9 });

  // Ten of eleven arenas share field_bm00_00_common. BATTLE_CYBERSPACE does not,
  // and drawing a ring for it would contradict the table.
  if (frame.arena.hasCommonLayer) {
    graphic.ellipse(centreX, centreY, radiusX, radiusY)
      .stroke({ color: PALETTE.ring, alpha: 0.9, width: Math.max(2, rect.height * 0.02) });
    graphic.ellipse(centreX, centreY, radiusX * 0.97, radiusY * 0.95)
      .stroke({ color: PALETTE.ringInner, alpha: 0.45, width: 1 });
  } else {
    // A rectangular frame instead, which is what that arena's art carries.
    graphic
      .rect(centreX - radiusX, centreY - radiusY, radiusX * 2, radiusY * 2)
      .stroke({ color: PALETTE.ringInner, alpha: 0.8, width: Math.max(2, rect.height * 0.018) });
  }

  drawStandMarkers(graphic, rect, view, renderedSlots);
}

/**
 * Mount the Auto Battle scene.
 *
 * The caller owns DOM screen UI and has already attached the stage to a field
 * host. This module owns its own scene and its own ticker callback, and removes
 * both on dispose.
 */
/**
 * `dynamicFx` (OWNER_APPROVED_ADAPTATION 2026-10-12) adds the following camera,
 * skill and field interaction, words, callouts and overhead bars over the same
 * battle at original proportions; false keeps the earlier fixed full-field
 * view (with its 1.5x bodies) exactly. `fx` carries the look-ups the layer
 * needs from outside this scene: describeMove(slot, moveId), nameOfSlot(slot),
 * moveNameOf(moveId, look), text(zhHant), and onEvent(event) for the DOM
 * record band.
 */
export async function mountBattleFieldPixiPresentation({ stage, source, fieldArt = null, characterRoster = null, effectArt = null, autoAdvance = true,
  onView = null, dynamicFx = false, fx = null, localTeam = 0, responsiveLayout = false,
  reducedMotion = prefersReducedMotion(), juicy = false, safeInsets = null, impactAudio = null, getPlaybackSpeed = null, isHeld = null, onFault = null }) {
  assertDependencies(stage, source);
  responsiveLayout = responsiveLayout && dynamicFx;
  if (fieldArt !== null && (!fieldArt.displayObject || typeof fieldArt.update !== "function"
    || typeof fieldArt.dispose !== "function" || typeof fieldArt.getDiagnostics !== "function"
    || !fieldArt.field)) {
    throw new TypeError("The Battle field art binding must be a loaded runtime map-art field");
  }
  const { app } = stage;

  const scene = stage.createSceneRoot("championship-battle-field");
  const productionArtLayer = new stage.PIXI.Container({ label: "bounded production battle art" });
  const letterbox = new stage.PIXI.Graphics();
  const graphic = new stage.PIXI.Graphics();
  const actorLayer = new stage.PIXI.Container({ label: "battle character identities" });
  const world = new stage.PIXI.Container({label:'battle field camera'});
  const curtain = new stage.PIXI.Graphics();
  const clip = new stage.PIXI.Graphics();
  actorLayer.sortableChildren = true;
  const shadowLayer = new stage.PIXI.Container({label:"bounded BM03 ground shadows"});
  const castShadowLayer = new stage.PIXI.Container({label:"battle cast shadows"});
  const contactShadowLayer = new stage.PIXI.Container({label:"battle contact shadows"});
  // Dynamic presentation layers: ground dressing under the actors, glows and
  // particles over them (both in the camera's world), words and bars on screen.
  const fxBack = new stage.PIXI.Container({label:'battle fx ground'});
  const fxFront = new stage.PIXI.Container({label:'battle fx front'});
  const fxScreen = new stage.PIXI.Container({label:'battle fx screen'});
  world.addChild(productionArtLayer, graphic, fxBack, castShadowLayer, contactShadowLayer, shadowLayer, actorLayer, fxFront);
  scene.addChild(letterbox,world,fxScreen,curtain,clip);
  world.mask=clip;
  if (fieldArt) productionArtLayer.addChild(fieldArt.displayObject);
  // Owner 2026-11-04: the HUD-safe camera may pull back until the arena covers
  // only the window between the HUD rows, and the strips past its top and
  // bottom edges showed the bare letterbox as black bars. Mirrored, dimmed
  // copies of the arena art continue both edges there (the same texture, so
  // no new GPU memory).
  // An arena with its own scenery canvas (fieldArt.canvas) needs no mirrored copies: the canvas is there.
  if (fieldArt && !fieldArt.canvas) {
    const base = fieldArt.displayObject.texture ? fieldArt.displayObject : fieldArt.displayObject.children?.find(child => child.texture);
    const { worldWidthPx, worldHeightPx } = fieldArt.field;
    if (base?.texture?.width > 0) for (const y of [0, worldHeightPx * 2]) {
      const bleed = new stage.PIXI.Sprite(base.texture);
      bleed.label = "arena edge bleed"; bleed.eventMode = "none"; bleed.tint = 0xa8b2bc;
      bleed.width = worldWidthPx; bleed.height = worldHeightPx; bleed.scale.y = -Math.abs(bleed.scale.y);
      bleed.position.set(0, y);
      productionArtLayer.addChildAt(bleed, 0);
    }
  }
  // Optional art foreground (e.g. palm canopies) draws over the fighters.
  if (fieldArt?.foregroundObject) world.addChildAt(fieldArt.foregroundObject, world.getChildIndex(fxFront));
  // UNIQUE_PIXEL_MOVE_VFX_20261108: cells only the reference atlas has come back
  // remade in the kit's pixel style, played by the native pool where and when the old ones were.
  // Every look needs it: the loaded cells are geometry only (REFERENCE_ATLAS_UNPUBLISHED_20261217).
  const shownArt = effectArt ? createRemadeEffectArt({PIXI:stage.PIXI, base:effectArt}) : effectArt;
  // Hit feel (UNIQUE_PIXEL_MOVE_VFX_20261108): short screen-sized filters on the camera for heavy hits, criticals and signature releases.
  const hitFeel = dynamicFx ? createBattleHitFeel({PIXI:stage.PIXI, target:world, screen:() => lastViewport, quality:currentQualityTier(), reducedMotion}) : null;
  const fxLayer = dynamicFx ? createBattleFxLayer({PIXI:stage.PIXI, worldBack:fxBack, worldFront:fxFront, screen:fxScreen, hitFeel,
    quality:currentQualityTier(), reducedMotion, responsiveLayout, flashScale:currentFlashScale(),
    describeMove:fx?.describeMove, nameOfSlot:fx?.nameOfSlot, moveNameOf:fx?.moveNameOf, text:fx?.text, juicy,
    resolveMove:fx?.resolveMove, effectArt:shownArt, impactAudio}) : null;
  // Status ailments (STATUS_AILMENT_VFX_20261110): a loop round each fighter whose
  // negative-status slot is set, and a tint / glow on its own frame. Display only.
  const statusFx = fxLayer ? createBattleStatusAilmentFx({PIXI:stage.PIXI, layer:actorLayer, reducedMotion, quality:currentQualityTier()}) : null;
  // Loopback review only: ?statusFxQa=7,9,14 shows those codes on slots 0, 1, 2... (display only, the battle is untouched).
  const statusQa = statusFx && ['localhost', '127.0.0.1', '[::1]'].includes(globalThis.location?.hostname)
    ? (new URLSearchParams(String(globalThis.location?.search ?? '')).get('statusFxQa') ?? '').split(',').filter(Boolean).map(Number) : [];
  // Loopback review only: ?moveFxQa=193,194 replays those moves' release and contact, one every 2.6 s,
  // from the first local fighter onto the first opponent (BESPOKE_MOVE_VFX_PROGRAM_20261111). Display only.
  const moveQa = fxLayer && ['localhost', '127.0.0.1', '[::1]'].includes(globalThis.location?.hostname)
    ? (new URLSearchParams(String(globalThis.location?.search ?? '')).get('moveFxQa') ?? '').split(',').filter(Boolean).map(Number) : [];
  const moveQaState = {ms: -1200, index: -1, hit: false, from: null, to: null};
  function moveQaEvents(view, dtMs) {
    if (!moveQa.length || !view?.combatants) return [];
    const out = [];
    moveQaState.ms += dtMs;
    const live = view.combatants.filter(c => c?.present && !c.down);
    if (moveQaState.ms >= 0 && moveQaState.hit && moveQaState.ms < 2600) return out;
    if (moveQaState.ms >= 2600 || moveQaState.index < 0) {
      if (moveQaState.ms < 0) return out;
      moveQaState.ms = 0; moveQaState.index = (moveQaState.index + 1) % moveQa.length; moveQaState.hit = false;
      const from = live.find(c => c.team === localTeam) ?? live[0], to = live.find(c => c.team !== from?.team);
      if (!from || !to) return out;
      moveQaState.from = from.slot; moveQaState.to = to.slot;
      const moveId = moveQa[moveQaState.index];
      globalThis.__championshipMoveFxQa = {moveId, at: performance.now(), index: moveQaState.index};
      out.push(Object.freeze({type: 'LAUNCH', frame: view.animationFrame ?? 0, slot: from.slot, moveId}));
    } else if (!moveQaState.hit && moveQaState.ms >= 420) {
      moveQaState.hit = true;
      const moveId = moveQa[moveQaState.index], maxHp = Math.max(1, view.combatants[moveQaState.to]?.hp?.maximum ?? 1000);
      out.push(Object.freeze({type: 'HIT', frame: view.animationFrame ?? 0, slot: moveQaState.to, attackerSlot: moveQaState.from, moveId,
        damage: Math.round(maxHp * 0.18), hpBefore: maxHp, hpAfter: Math.round(maxHp * 0.82), maxHp, ratio: 0.18}));
    }
    return out;
  }
  // A reference cell that could not be remade retires; the FX layer's kit then draws it on its actor.
  const effectSprites = shownArt ? createBattleEffectSprites({PIXI:stage.PIXI, parent:actorLayer, art:shownArt, retireRom:Boolean(fxLayer)}) : null;
  // A failed FX probe starts from contain-fit art coordinates; the final
  // unconditional map clamp below still cover-fits even without a director.
  responsiveLayout = responsiveLayout && Boolean(fxLayer);
  const director = fxLayer ? createBattleFxCamera({reducedMotion, responsiveLayout, boundedMap:true, wideCover:true}) : null;
  // Burst evolution (OWNER_APPROVED_ADAPTATION 2026-11-02): the hex shell that wraps and bursts a partner.
  const burstShell = createBattleBurstShell({PIXI:stage.PIXI, layer:actorLayer, reducedMotion});
  const shellSlots = new Set();
  // The evolution close-up of the 3v3 arena, here too (Owner 2026-12-24: 「一般對戰的進化I跟II是不是也要用一樣的演出」).
  // The battle already waits for the whole of it (battleBurstHoldFrames); one fighter evolves at a time.
  const evolutionShow = createBurstEvolutionShow({PIXI:stage.PIXI, layer:actorLayer, reducedMotion});
  const evolutionPlaces = new Map(); // slot -> {form, x, middle, radius, near}
  let evolutionBodies = [], evolutionLayers = null;
  /** Everything drawn over the fighters goes out with the light and comes back with it. */
  function dimForEvolution(dark) {
    if (dark > 0 && !evolutionLayers) evolutionLayers = [...world.children.slice(world.getChildIndex(actorLayer) + 1), fxScreen].map(layer => ({layer, alpha:layer.alpha}));
    if (!evolutionLayers) return;
    for (const {layer, alpha} of evolutionLayers) if (!layer.destroyed) layer.alpha = alpha * (1 - dark);
    if (dark <= 0) evolutionLayers = null;
  }
  const smoothEvolution = t => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
  /** This fighter's place in the show: its frame, and how far it stands as the battle has it (1) or as the show has it (0). */
  function evolutionOf(combatant) {
    const burst = combatant.burst;
    if (burst?.phase !== 'WRAP' || !Number.isFinite(burst.wrapFrame)) return null;
    const options = {chained:burst.via !== null && burst.via !== undefined}, frame = burst.wrapFrame, marks = burstShowMarks(options);
    return {frame, options, marks, pose:burstShowPose(frame, options), beat:burstShowBeat(frame, options),
      own:1 - smoothEvolution(frame / 14) + smoothEvolution((frame - (marks.total - 20)) / 18)};
  }
  const makeAutoMoveAtlas = () => fxLayer ? createAutoMoveAtlas({PIXI:stage.PIXI, ground:fxBack, front:fxFront, reducedMotion, plainHits:juicy}) : null;
  let autoMoveAtlas = makeAutoMoveAtlas();
  let tracker = fxLayer ? createBattleFxEventTracker() : null;
  // One authored map only. The camera covers the viewport and stays within
  // the real arena throughout tracking, zoom and shake; no duplicated terrain.
  const slotInfos = new Map();
  let pendingDtMs = 0;
  let layoutDtMs = 0;
  // Grade aura clock (S gold / UR rainbow breathe and turn on it): slower in slow motion, stopped in a hit-stop.
  let gradeAuraMs = 0;
  const motionEvents = [];
  let lastStandProjection = null;
  let lastCamera = null;
  // HUD-aware camera (Owner 2026-11-03): the screen pixels the floating HUD
  // rows cover, read from the DOM view on each draw. Fighters stay between them.
  const readInsets = () => {
    if (typeof safeInsets !== 'function') return null;
    try { const value = safeInsets(); return value && (value.top > 0 || value.bottom > 0) ? value : null; } catch { return null; }
  };
  let lastInsets = null;
  const steadyInsets = createBattleFxSteadyInsets({reducedMotion});

  let groundShadows = null;
  try { groundShadows = await createBm03GroundShadows({PIXI:stage.PIXI,parent:shadowLayer,fieldArt}); }
  catch(error) { console.warn("CHAMPIONSHIP_BM03_SHADOW_FALLBACK",error.message); }
  // The footprint under every fighter (battleContactShadows.js); null without sprites or a canvas.
  const contactShadows = createBattleContactShadows({PIXI:stage.PIXI,parent:contactShadowLayer});
  // The arena's light on the fighters (battleArenaLight.js): the dynamic presentation only, so
  // ?battleFx=classic keeps the original look.
  const castShadows = fxLayer ? createBattleCastShadows({PIXI:stage.PIXI,parent:castShadowLayer}) : null;
  const arenaTint = fxLayer ? battleArenaTint(fieldArt?.field?.fieldId) : 0xffffff;

  let disposed = false;
  let disposal = null;
  let frames = 0;
  // Ticker callbacks that reached the battle (a hidden page and a disposed scene do not count). Read by the
  // stall row (Owner 2026-12-21) beside `frames`, the battle frames actually stepped.
  let advances = 0;
  let pendingFrames = 0;
  let resumeWithoutDelta = false;
  let lastTickerOpeningCue = null;
  const visibilityChanged=()=>{pendingFrames=0;resumeWithoutDelta=true;};
  // Nominal NDS VBlank cadence from the existing platform-clock receipt.
  // Consume the owning Pixi ticker; never create another scheduler.
  const nativeFrameMs = 1000 * 560190 / 33513982;
  let lastViewport = { width: 0, height: 0 };
  const actors = new Map();
  const starLights = createStarBacklights(stage.PIXI);
  let focusPlacement = null;
  let fieldPlacement = null;
  // The followed prelude zoom (1 = level) and the stand it closes on.
  let preludeZoom = 1, preludeAnchor = null;

  // Banks of live launches whose move name states another element: recolour
  // their cells (unifiedMoveVfxResolver cellHue / cellTint). Display only.
  function effectLooks(view) {
    if (!fx?.resolveMove) return null;
    let looks = null;
    for (const launch of view.nativeLifecycle?.active ?? []) {
      if (!Number.isInteger(launch?.ownerSlot) || !Number.isInteger(launch?.moveId)) continue;
      const vfx = fx.resolveMove(launch.ownerSlot, launch.moveId);
      if (!vfx || (!vfx.cellHue && vfx.cellTint === 0xffffff)) continue;
      looks ??= new Map();
      for (const cell of vfx.cells) if (cell.source === 'RECORD') looks.set(cell.bankId, {hue: vfx.cellHue, tint: vfx.cellTint});
    }
    return looks;
  }

  function layoutCharacters(rect, view) {
    const rendered = new Set();
    slotInfos.clear();
    motionEvents.length = 0;
    groundShadows?.begin(rect);
    contactShadows?.begin();
    castShadows?.begin();
    shellSlots.clear();
    evolutionBodies = [];
    // Arena source pixels and sprite packed pixels have different enlargements.
    // Never size a creature using its atlas dimensions or a fixed circle radius.
    const nativeWidth = fieldArt?.field.nativeWidthPx;
    const nativeScale = nativeWidth > 0 ? rect.width / nativeWidth : null;
    // Dynamic presentation: spread overlapping standing fighters, eased per slot.
    const spread = fxLayer && nativeScale && !reducedMotion ? battleSeparationOffsets(view.combatants
      .filter(c => c.present && !c.down && c.speciesId)
      .map(c => ({slot:c.slot, team:c.team, x:rect.x + c.stand.x * rect.width, y:rect.y + c.stand.y * rect.height})), 34 * nativeScale, 14 * nativeScale) : null;
    const ease = Math.min(1, layoutDtMs / 140);
    statusFx?.update(layoutDtMs);
    const statusShown = new Set();
    for (const combatant of view.combatants) {
      let entry = actors.get(combatant.slot);
      if (entry && (!combatant.present || entry.speciesId !== combatant.speciesId)) {
        actorLayer.removeChild(entry.actor.sprite);
        entry.actor.sprite.destroy();
        entry.flashSprite?.destroy();
        entry.statusGlow?.destroy();
        entry.starLight?.destroy();entry.starSparks?.destroy();entry.gradeAura?.destroy();
        statusFx?.retire(combatant.slot);
        actors.delete(combatant.slot);
        entry = null;
      }
      if (!combatant.present || !combatant.speciesId || !nativeScale) continue;
      if (!entry) {
        const actor = characterRoster?.createActor({ speciesId: combatant.speciesId, reducedMotion:false, presentation:'battle' });
        if (!actor) continue;
        entry = { actor, speciesId: combatant.speciesId };
        actors.set(combatant.slot, entry);
        actorLayer.addChild(actor.sprite);
      }
      const {sprite, nativeSizing} = entry.actor;
      const focus=view.specialPrelude?.slot===combatant.slot ? view.specialPrelude : null;
      // The battle's clock stands still while it holds; an evolving body goes on breathing by the show's own frames,
      // which stay added to its clock so that it never runs backwards.
      const evolution = evolutionOf(combatant);
      if (evolution) { entry.heldFrames = (entry.heldFrames ?? 0) + Math.max(0, evolution.frame - (entry.heldAt ?? evolution.frame)); entry.heldAt = evolution.frame; }
      else entry.heldAt = null;
      const heldFrames = entry.heldFrames ?? 0, animationFrame = (view.animationFrame ?? view.clock.frames) + heldFrames;
      const signature = stepSignatureMove(entry.signature ??= {}, {focus, frame:view.animationFrame ?? view.clock.frames, evolving:Boolean(evolution),
        sequenceId:combatant.nativeAnimation?.sequenceId ?? combatant.animationRequest?.sequenceId});
      if (signature) signature.tick = autoMoveAtlas?.specialTick(combatant.slot, signature.tick) ?? signature.tick; // it strikes when the damage comes
      let motion = null;
      if (evolution && evolution.pose.pose === 'win' && entry.winPose !== false) {
        motion = entry.actor.battleAnimator?.apply({battleFrame:animationFrame, sequenceId:33, sequenceRequestId:'evolution', specialPrelude:true}) ?? null;
        entry.winPose = Boolean(motion);
      }
      if (evolution) motion ??= entry.actor.battleAnimator?.apply({battleFrame:animationFrame, sequenceId:0, sequenceRequestId:'evolution'});
      else motion = entry.actor.battleAnimator?.apply({battleFrame:animationFrame,
        sequenceId:combatant.nativeAnimation?.sequenceId ?? focus?.sequence ?? combatant.animationRequest?.sequenceId,
        nativeSample:combatant.nativeAnimation??null,
        sequenceStartFrame:focus ? focus.startFrame+focus.sequenceStart+heldFrames : Number.isSafeInteger(combatant.animationRequest?.sequenceStartFrame) ? combatant.animationRequest.sequenceStartFrame+heldFrames : combatant.animationRequest?.sequenceStartFrame,
        sequenceInitialFrame:focus ? undefined : combatant.animationRequest?.sequenceInitialFrame,
        sequenceRequestId:focus ? null : combatant.animationRequest?.sequenceRequestId,
        nativeRequest:combatant.animationRequest?.nativeRequest===true,
        specialPrelude:Boolean(focus), signature:reducedMotion ? null : signature});
      if (motion?.geometry.blank) {
        sprite.visible=false;if(entry.flashSprite)entry.flashSprite.visible=false;if(entry.statusGlow)entry.statusGlow.visible=false;entry.gradeAura?.hide();if(entry.starLight)entry.starLight.visible=false;entry.starSparks?.sync(null);
        if(statusFx&&(statusQa[combatant.slot]||combatant.status?.code)){statusFx.hide(combatant.slot);statusShown.add(combatant.slot);}
        rendered.add(combatant.slot);continue;
      }
      const texture = sprite.texture;
      const packedScale = motion?.geometry.scale ?? nativeSizing?.packedPixelsPerNativePixel;
      const resolution = texture?.source?.resolution;
      // Owner 2026-10-12: the dynamic presentation keeps the original relative
      // size (no 1.5x); the camera brings fighters closer. Density-4 art keeps
      // its full resolution either way. The 1.5x remains in ?battleFx=classic.
      const displayScale = !fxLayer && nativeSizing?.evidence === "COMPLETED_ORIGINAL_DENSITY4_LOCAL_PLAY"
        ? BATTLE_ORIGINAL_CHARACTER_DISPLAY_SCALE : 1;
      const scale = nativeScale * resolution / packedScale * displayScale;
      sprite.visible = Boolean(scale > 0 && Number.isFinite(scale) && texture?.orig);
      if (!sprite.visible) continue;
      const trim = texture.trim ?? {x:0,y:0,width:texture.orig.width,height:texture.orig.height};
      // stand.facing is the ported native state: +1 faces right (0x6dc is 1
      // when the facing angle is within 90 degrees of +X). Main is authored
      // facing left, so a right-facing actor is drawn mirrored, as the Raising
      // field does with the original body flip bit. Drawing +1 unmirrored had
      // every battler facing away from its opponent (Owner report 2026-10-05).
      const mirror = -combatant.stand.facing;
      // Turning round eases through edge-on in the dynamic presentation (grounding/facingTurn.js).
      if (!fxLayer?.holdFor?.(combatant.slot)) entry.turnMs = (entry.turnMs ?? 0) + layoutDtMs * (director?.timeScale?.() ?? 1);
      const turn = fxLayer ? stepFacingTurn(entry.turn ??= {}, mirror, entry.turnMs ?? 0, {instant: reducedMotion}) : mirror;
      let center = trim.x + trim.width / 2 - texture.orig.width * sprite.anchor.x;
      let bottom = trim.y + trim.height - texture.orig.height * sprite.anchor.y;
      if (motion?.geometry) {
        const geometry=motion.geometry;
        sprite.anchor.x=geometry.origin[0]/geometry.sourceSize[0];
        sprite.anchor.y=geometry.origin[1]/geometry.sourceSize[1];
        // Retain one source origin across poses. Re-grounding each trimmed frame
        // would erase jumps and turn packing differences into visible jitter.
        if (Array.isArray(motion.baseBounds)) {
          center=(motion.baseBounds[0]+motion.baseBounds[2])/2*packedScale/resolution;
          bottom=motion.baseBounds[3]*packedScale/resolution;
        }
      }
      entry.spreadX = spread ? (entry.spreadX ?? 0) + ((spread.get(combatant.slot) ?? 0) - (entry.spreadX ?? 0)) * (layoutDtMs > 0 ? ease : 0) : 0;
      const standX = rect.x + combatant.stand.x * rect.width + entry.spreadX;
      const standY = rect.y + combatant.stand.y * rect.height;
      // Dynamic presentation only: a hit squash and knock about the ground
      // anchor. The stand position the simulation owns is unchanged.
      const hitDress = fxLayer?.actorFx(combatant.slot) ?? null, own = evolution?.own ?? 1;
      // A special of its own may carry the drawing away from there (over a grove, down beside the foe) and back.
      const carried = evolution ? null : hitDress?.carried ?? null;
      const x = standX + (carried?.offsetX ?? 0), y = standY + (carried?.offsetY ?? 0);
      const dress = evolution && hitDress ? {...hitDress, flash:0, squashX:1 + ((hitDress.squashX ?? 1) - 1) * own, squashY:1 + ((hitDress.squashY ?? 1) - 1) * own,
        offsetX:(hitDress.offsetX ?? 0) * own} : hitDress;
      // A fighter standing still breathes about its feet; not in the air, down, frozen or moving.
      const standingStill = fxLayer && !reducedMotion && !combatant.down && !(fxLayer.stasisFor?.(combatant.slot) > 0)
        && (combatant.nativeMotion?.heightNativePx ?? 0) <= 0.25
        && (!entry.lastStand || Math.hypot(rect.x + combatant.stand.x * rect.width - entry.lastStand.x, rect.y + combatant.stand.y * rect.height - entry.lastStand.y) < 0.3 * nativeScale);
      entry.breathMs = (entry.breathMs ?? 0) + (standingStill ? layoutDtMs : 0);
      const breath = standingStill ? battleIdleBreath(entry.breathMs, combatant.slot * 1.9) : null;
      const pop = evolution?.pose.pop ?? 1;
      const squashX = (dress?.squashX ?? 1) * (breath?.x ?? 1) * pop, squashY = (dress?.squashY ?? 1) * (breath?.y ?? 1) * pop;
      sprite.scale.set(scale * turn * squashX, scale * squashY);
      // Numeric rotation is written by the original reaction handler. This
      // projection changes no timing or physics and resets after its exit.
      sprite.rotation=Math.atan2(combatant.nativeMotion?.rotationSinQ12??0,
        combatant.nativeMotion?.rotationCosQ12??4096)*own;
      const lift=(combatant.nativeMotion?.heightNativePx ?? 0)*nativeScale*own + (carried?.lift ?? 0);
      // Opt-in arena hazards: a fall sinks the fighter into the opened water
      // before the simulation puts it ashore; ashore, it blinks while its grace
      // lasts. Read only from the published hazard snapshot.
      const fall=view.arenaHazards?.falls?.[combatant.slot];
      const sink=fall ? Math.min(1, fall.progress) : 0;
      const sinkDrop=sink*sink*10*nativeScale;
      sprite.position.set(x - center * scale * turn * squashX + (dress?.offsetX ?? 0),
        y - bottom * scale * squashY - lift + sinkDrop);
      // Juicy hit-stop: both fighters keep the frame they had at contact for
      // 60 ms. Only the drawing holds; the stand the battle owns moved on.
      const held = !evolution && fxLayer?.holdFor?.(combatant.slot) && entry.lastSprite ? (entry.frozen ??= entry.lastSprite) : (entry.frozen = null);
      if (held) {
        sprite.texture = held.texture; sprite.anchor.set(held.anchorX, held.anchorY);
        sprite.scale.set(held.scaleX, held.scaleY); sprite.position.set(held.x, held.y); sprite.rotation = held.rotation;
      }
      sprite.zIndex = evolution ? BURST_SHOW_Z + 4 : y;
      if (combatant.burst) {
        // The shell centres on the drawn body and draws just in front of its own fighter.
        const based = Array.isArray(motion?.baseBounds);
        const bodyH = Math.max(8, (based ? (motion.baseBounds[3] - motion.baseBounds[1]) * packedScale / resolution : trim.height) * scale);
        const bodyW = Math.max(8, (based ? (motion.baseBounds[2] - motion.baseBounds[0]) * packedScale / resolution : trim.width) * scale);
        const color = combatant.bloodline?.color ?? GACHA_BLOODLINES[combatant.burst?.bloodline]?.color ?? null;
        let shape = {x, y:y - lift - bodyH / 2, width:bodyW, height:bodyH, zIndex:y + 0.5, color}, shown = combatant.burst;
        if (evolution) {
          // One size per form, round the middle of its picture and wide enough for wings, horns and tail.
          const {frame, options, marks, beat} = evolution, box = drawnBounds(sprite, texture, trim);
          let place = evolutionPlaces.get(combatant.slot);
          if (!place) evolutionPlaces.set(combatant.slot, place = {form:null, near:null});
          if (place.form !== beat.form) {
            place.form = beat.form; place.x = (box.left + box.right) / 2 - x; place.middle = y - lift - (box.top + box.bottom) / 2;
            place.radius = burstShellRadius({width:box.right - box.left, height:box.bottom - box.top, least:Math.max(bodyW, bodyH) * 0.62});
          } else if (frame < marks.reveal) place.radius = Math.max(place.radius, burstShellRadius({width:box.right - box.left, height:box.bottom - box.top}));
          const radius = place.radius * burstShowSwell(frame, options), centre = {x:x + place.x, y:y - lift - place.middle};
          shape = {...centre, width:radius / 0.62, height:radius / 0.62, zIndex:BURST_SHOW_Z + 5, backZIndex:BURST_SHOW_Z + 3, color};
          shown = {...(beat.shell ?? {phase:'BURST', phaseFrame:frame - marks.reveal}), tier:combatant.burst.tier, overLimit:combatant.burst.overLimit};
          place.last = {...shape, radius};
          evolutionBodies.push({slot:combatant.slot, frame, options, ...centre, radius, color, place});
        } else {
          evolutionPlaces.delete(combatant.slot);
          // The plates have already flown off inside the show; the fight goes on without them.
          if (shown.phase === 'BURST') shown = {...shown, phaseFrame:shown.phaseFrame + 30};
        }
        const cue = burstShell.update(combatant.slot, {...shape, burst:shown});
        // The show has its own knocks (burstShowKnock): the director's would only be felt after it.
        if (cue === 'BURST') { if (!evolution) director?.shake?.(0.7); }
        // Tier-2 halo descent (BURST_TIER2_HALO_20261130): a rising chime per landed ring, a whoosh for the pillar.
        else if (cue) impactAudio?.playBurstHalo?.(cue.startsWith('RING:') ? Number(cue.slice(5)) : 'pillar');
        shellSlots.add(combatant.slot);
      }
      // Down remains a session fact; original effect/return-to-idle timing is separate.
      sprite.alpha = combatant.nativeMotion?.alpha ?? (combatant.down ? 0.35 : 1);
      if(fall)sprite.alpha*=1-0.85*sink;
      else if(view.arenaHazards?.grace?.[combatant.slot]>0&&!reducedMotion)sprite.alpha*=Math.floor(view.arenaHazards.frame/7)%2?0.45:1;
      const fxBrightness = evolution ? 1 : fxLayer?.brightnessFor(combatant.slot) ?? 1;
      // Time stopped for this fighter (a knockout freeze, a signature move it is not part of): it is held
      // in a cold tint and stays readable (never darker than 64 %), so it reads as frozen, not as switched off.
      const chill = evolution ? 0 : fxLayer?.stasisFor?.(combatant.slot) ?? 0;
      const litBrightness=Math.round((focus || evolution ? 255 : 255*(view.specialPrelude?.brightnessQ12 ?? 4096)/4096)*fxBrightness);
      const brightness=chill>0 ? Math.round(litBrightness+(Math.max(litBrightness,164)-litBrightness)*chill) : litBrightness;
      const ownDrawings=motion?.clipId?.startsWith?.('signature:')===true;
      const rawTint=combatant.nativeMotion?.tintRgb, nativeTint=ownDrawings&&rawTint!==undefined ? signatureTint(rawTint) : rawTint;
      sprite.tint=nativeTint === undefined ? brightness*0x010101
        : ((Math.round((nativeTint>>16&255)*brightness/255)<<16)
          |(Math.round((nativeTint>>8&255)*brightness/255)<<8)|Math.round((nativeTint&255)*brightness/255));
      if (chill > 0) sprite.tint = multiplyTint(sprite.tint, battleFxStasisTint(chill));
      if (arenaTint !== 0xffffff) sprite.tint = multiplyTint(sprite.tint, arenaTint);
      if (fxLayer) {
        // The brief hit flash: an additive white copy of the same frame.
        const glow = dress?.flash ?? 0;
        if (!entry.flashSprite && glow > 0) {
          entry.flashSprite = new stage.PIXI.Sprite(sprite.texture);
          entry.flashSprite.blendMode = 'add';
          actorLayer.addChild(entry.flashSprite);
        }
        if (entry.flashSprite) {
          const overlay = entry.flashSprite;
          overlay.visible = glow > 0.01 && sprite.visible;
          if (overlay.visible) {
            overlay.texture = sprite.texture;
            overlay.anchor.copyFrom(sprite.anchor);
            overlay.scale.copyFrom(sprite.scale);
            overlay.position.copyFrom(sprite.position);
            overlay.rotation = sprite.rotation;
            overlay.zIndex = sprite.zIndex + 0.01;
            // Juicy: white at the peak, then the move's element on the way out.
            overlay.tint = glow > 0.55 ? 0xffffff : (dress?.flashTint ?? 0xffffff);
            overlay.alpha = Math.min(1, glow) * sprite.alpha;
          }
        }
        // Local-space box the camera frames and the layer dresses.
        const hasBaseBounds = Array.isArray(motion?.baseBounds);
        const top = hasBaseBounds ? motion.baseBounds[1] * packedScale / resolution : trim.y - texture.orig.height * sprite.anchor.y;
        const bodyHeight = Math.max(8, (bottom - top) * scale);
        const bodyWidth = Math.max(8, (hasBaseBounds ? (motion.baseBounds[2] - motion.baseBounds[0]) * packedScale / resolution : trim.width) * scale);
        // Camera framing follows the actually drawn animation cell, including
        // wide wings, facing, squash and rotation; VFX keep native body geometry.
        const framingBounds=drawnBounds(sprite,texture,trim);
        slotInfos.set(combatant.slot, {slot:combatant.slot, standX, standY, acting:Boolean(signature), evolving:Boolean(evolution), x, drawnX:x+(dress?.offsetX ?? 0), y:y-lift, groundY:y, liftNative:(combatant.nativeMotion?.heightNativePx ?? 0),
          top:y-lift-bodyHeight, height:bodyHeight, width:bodyWidth,
          poseLift:ownDrawings ? Math.max(0,-(motion.offset?.[1]??0))*scale/resolution : 0,
          facing:combatant.stand.facing, team:combatant.team, down:combatant.down, engaged:combatant.engaged,framingBounds,
          left:x-bodyWidth/2, right:x+bodyWidth/2, bottom:y, spread:entry.spreadX});
        // Grade look (Owner 2026-12-01): an owned S partner's gold foil, a UR partner's prism foil, and a ring at its feet.
        // The look goes dark with the body: a film left bright over a darkened partner hid who it was.
        const lit=brightness/255;
        if(combatant.star===5 && !combatant.down && sprite.visible){
          if(!entry.starLight) entry.starLight=starLights.add(actorLayer,actorLayer.getChildIndex(sprite));
          if(!entry.starLight.visible || entry.starEntered==null) entry.starEntered=gradeAuraMs;
          entry.starLight.visible=true;entry.starLight.zIndex=sprite.zIndex-.02;
          positionStarLight(entry.starLight,x,y-lift-bodyHeight*.52,bodyWidth,bodyHeight,gradeAuraId(combatant.grade)==='UR',
            (gradeAuraMs-entry.starEntered)/1000,reducedMotion||currentQualityTier()==='saver');entry.starLight.alpha*=lit;
          (entry.starSparks??=createStarSparks(stage.PIXI,actorLayer)).sync({x,y:y-lift,width:bodyWidth,height:bodyHeight},gradeAuraMs/1000,
            {still:reducedMotion,few:currentQualityTier()==='saver',zIndex:sprite.zIndex+.02});
        } else if(entry.starLight) {entry.starLight.visible=false;entry.starSparks?.sync(null);}
        const auraLook = !combatant.down && sprite.visible ? gradeAuraLook(combatant.grade, gradeAuraMs, {reducedMotion}) : null;
        if (auraLook && !entry.gradeAura) entry.gradeAura = createPixiGradeAura(stage.PIXI, actorLayer, {label:'battle grade look', renderer:stage.app.renderer});
        entry.gradeAura?.sync(auraLook, sprite, {x, y, width:bodyWidth}, {zIndex:sprite.zIndex, alpha:sprite.alpha*lit, texel:2});
        // Status ailment: the loop round the body, then the body's own tint and glow.
        const statusCode = statusQa[combatant.slot] || (combatant.status?.code ?? 0);
        if (statusFx && statusCode && !held) {
          statusFx.place(combatant.slot, statusCode, {x, y:y-lift, top:y-lift-bodyHeight, width:bodyWidth, height:bodyHeight, zIndex:sprite.zIndex, unit:nativeScale},
            {visible:!combatant.down && sprite.visible, alpha:sprite.alpha});
          statusShown.add(combatant.slot);
        } else if (statusFx && statusCode && held) statusShown.add(combatant.slot);
        const statusBody = statusShown.has(combatant.slot) && !combatant.down ? statusFx.body(combatant.slot) : null;
        if (statusBody) sprite.tint = multiplyTint(sprite.tint, statusBody.tint);
        if (statusBody?.glow && !entry.statusGlow) {
          entry.statusGlow = new stage.PIXI.Sprite(sprite.texture);
          entry.statusGlow.blendMode = 'add'; entry.statusGlow.eventMode = 'none'; entry.statusGlow.label = 'battle status body glow';
          actorLayer.addChild(entry.statusGlow);
        }
        if (entry.statusGlow) {
          const glow = entry.statusGlow;
          glow.visible = Boolean(statusBody?.glow) && sprite.visible;
          if (glow.visible) {
            glow.texture = sprite.texture; glow.anchor.copyFrom(sprite.anchor); glow.scale.copyFrom(sprite.scale);
            glow.position.copyFrom(sprite.position); glow.rotation = sprite.rotation; glow.zIndex = sprite.zIndex + 0.005;
            glow.tint = statusBody.glow; glow.alpha = statusBody.glowAlpha * sprite.alpha;
          }
        }
      }
      if (fxLayer) {
        // Field interaction from the fighter's own native motion (never the
        // hit jitter): a landing when its height returns to the ground, run
        // dust while it moves fast on the ground, and an afterimage on a dash.
        const liftNative = combatant.nativeMotion?.heightNativePx ?? 0;
        const stand = {x:standX, y:standY}, previous = entry.lastStand, previousSprite = entry.lastSprite;
        entry.ghostMs = (entry.ghostMs ?? 0) + layoutDtMs;
        entry.stepMs = (entry.stepMs ?? 0) + layoutDtMs;
        if (previous && layoutDtMs > 0 && !combatant.down) {
          const dx = stand.x - previous.x;
          const speed = Math.hypot(dx, stand.y - previous.y) / layoutDtMs * 16.7 / Math.max(0.01, nativeScale);
          if ((entry.lastLift ?? 0) > 1.5 && liftNative <= 0.25) motionEvents.push({type:'LANDED', slot:combatant.slot});
          if (liftNative <= 0.25 && speed > 1.6 && entry.stepMs > 110) {
            entry.stepMs = 0;
            motionEvents.push({type:'STEP', slot:combatant.slot, direction:Math.sign(dx)});
          }
          if (previousSprite && speed > 3 && entry.ghostMs > 45 && !held) {
            entry.ghostMs = 0;
            fxLayer.ghost({...previousSprite, tint:fxLayer.ghostTint?.(combatant.slot) ?? (combatant.team === localTeam ? 0x7cc8ff : 0xffa070)});
          }
        }
        entry.lastStand = stand;
        entry.lastLift = liftNative;
        if (!held) entry.lastSprite = {texture:sprite.texture, anchorX:sprite.anchor.x, anchorY:sprite.anchor.y,
          scaleX:sprite.scale.x, scaleY:sprite.scale.y, x:sprite.x, y:sprite.y, rotation:sprite.rotation};
      }
      // Baked casts are keyed by the drawn horizontal scale sign (+1 = authored
      // pixels, unmirrored), so the shadow takes the sprite's mirror, not stand.facing.
      const grounded=groundShadows?.update({slot:combatant.slot,actor:entry.actor,motion,facing:mirror,
        rotation:sprite.rotation,x,y,nativeScale,heightNativePx:combatant.nativeMotion?.heightNativePx,alpha:sprite.alpha});
      if(!grounded){
        // Sized from the standing body, so the footprint holds still through a pose; it follows
        // the knock offset, shrinks under a lifted fighter and goes with one that sinks.
        const based=Array.isArray(motion?.baseBounds);
        const ellipse=battleContactEllipse({speciesId:combatant.speciesId,facing:mirror,nativeScale,lift,
          bodyWidth:(based ? (motion.baseBounds[2]-motion.baseBounds[0])*packedScale/resolution : trim.width)*scale,
          bodyHeight:(based ? (motion.baseBounds[3]-motion.baseBounds[1])*packedScale/resolution : trim.height)*scale});
        const shadowX=x+(dress?.offsetX ?? 0),shadowAlpha=sprite.alpha*(1-sink);
        if(ellipse&&!contactShadows?.place(combatant.slot,{x:shadowX,y,ellipse,alpha:shadowAlpha}))
          drawBattleContactFallback(graphic,shadowX,y,ellipse,shadowAlpha);
        // The cast shadow reads the frame as drawn (held, squashed, lifted) and lies along the sun.
        castShadows?.place(combatant.slot,{x:shadowX,y,sprite});
      }
      rendered.add(combatant.slot);
    }
    groundShadows?.end();
    contactShadows?.end();
    castShadows?.end();
    // A new form whose drawings are still on their way: the show stays where it was until they are here.
    for (const combatant of view.combatants) {
      const evolution = combatant.present && evolutionOf(combatant), place = evolution && evolutionPlaces.get(combatant.slot);
      if (!place?.last || evolutionBodies.some(body => body.slot === combatant.slot)) continue;
      const {frame, options, marks, beat} = evolution, {radius, ...shape} = place.last;
      burstShell.update(combatant.slot, {...shape, burst:{...(beat.shell ?? {phase:'BURST', phaseFrame:frame - marks.reveal}), tier:combatant.burst.tier}});
      shellSlots.add(combatant.slot);
      evolutionBodies.push({slot:combatant.slot, frame, options, x:shape.x, y:shape.y, radius, color:shape.color, place});
    }
    burstShell.retireExcept(shellSlots);
    statusFx?.retireExcept(statusShown);
    return rendered;
  }

  function layoutFieldArt() {
    if (!fieldArt) {
      productionArtLayer.visible = false;
      return null;
    }
    const { worldWidthPx, worldHeightPx } = fieldArt.field;
    // Keep particles, shadow anchors, native bodies and projectiles in one
    // stable presentation world while the existing camera handles rotation.
    if (responsiveLayout) {
      productionArtLayer.visible = true;
      productionArtLayer.scale.set(1);
      productionArtLayer.position.set(0, 0);
      return {x:0, y:0, width:worldWidthPx, height:worldHeightPx};
    }
    const fit = Math.min(app.screen.width / worldWidthPx, app.screen.height / worldHeightPx);
    productionArtLayer.visible = true;
    productionArtLayer.scale.set(fit);
    productionArtLayer.position.set(
      (app.screen.width - worldWidthPx * fit) / 2,
      (app.screen.height - worldHeightPx * fit) / 2
    );
    return {x:(app.screen.width-worldWidthPx*fit)/2, y:(app.screen.height-worldHeightPx*fit)/2,
      width:worldWidthPx*fit, height:worldHeightPx*fit};
  }

  // The view is rebuilt and frozen on every getView(); callers that already
  // hold the current one (nothing stepped since) pass it in.
  function redraw(view = source.getView()) {
    if (disposed) return;
    onView?.({...view,openingFxVisible:Boolean(fxLayer && fieldArt && view.opening?.cue)});
    const frame = source.getFrame();
    lastViewport = { width: app.screen.width, height: app.screen.height };
    const rect = { x: 0, y: 0, width: app.screen.width, height: app.screen.height };
    const dtMs = pendingDtMs;
    pendingDtMs = 0;
    layoutDtMs = dtMs;
    if (!fxLayer?.hitStopActive?.()) gradeAuraMs += dtMs * (director?.timeScale?.() ?? 1);

    letterbox.clear();
    graphic.clear();
    clip.clear().rect(0,0,rect.width,rect.height).fill(0xffffff);
    let artRect=rect;
    if (fieldArt) {
      // Unused viewport space is visibly outside the authored arena.
      letterbox.rect(rect.x, rect.y, rect.width, rect.height).fill(fxLayer ? 0x0a1419 : PALETTE.letterbox);
      artRect = layoutFieldArt();
      drawStandMarkers(graphic, artRect, view, layoutCharacters(artRect, view));
    } else {
      productionArtLayer.visible = false;
      drawField(graphic, rect, frame, view);
    }
    if (fieldArt?.foregroundObject) {
      fieldArt.foregroundObject.position.copyFrom(productionArtLayer.position);
      fieldArt.foregroundObject.scale.copyFrom(productionArtLayer.scale);
    }
    const nativeScale = artRect.width / (fieldArt?.field.nativeWidthPx ?? 416);
    // The scenery canvas round the play area, in the same local coordinates as artRect (null: none).
    const canvasScale = fieldArt?.canvas ? artRect.width / fieldArt.field.worldWidthPx : 0;
    const canvasRect = fieldArt?.canvas ? {x: artRect.x + fieldArt.canvas.x * canvasScale, y: artRect.y + fieldArt.canvas.y * canvasScale,
      width: fieldArt.canvas.width * canvasScale, height: fieldArt.canvas.height * canvasScale} : null;
    // Dynamic presentation: events from this view, then the camera for it.
    let camera = {zoom:1, x:0, y:0};
    let fxContext = null;
    // Steady insets: a signature move's banner makes the record row taller for a moment; the safe window does not follow that.
    const insets = fxLayer && fieldArt ? steadyInsets(readInsets(), dtMs, rect) : null;
    lastInsets = insets;
    if (fxLayer && fieldArt) {
      const events = [...tracker.consume(view), ...motionEvents, ...moveQaEvents(view, dtMs)];
      // An evolution holds the whole field: sparks, numbers and moves in flight wait with it.
      const fxDtMs = evolutionBodies.length ? 0 : dtMs;
      camera = director.update({dtMs, viewport:{width:rect.width, height:rect.height}, art:artRect,
        subjects:[...slotInfos.values()].map(s => battleFxReferenceSubject(s, nativeScale)), points:fxLayer.projectilePoints(), insets, prelude:Boolean(view.specialPrelude), canvas:canvasRect});
      autoMoveAtlas.update(view, artRect, nativeScale, fxDtMs, events, slotInfos, fxLayer.hitStopActive());
      fxContext = {autoMoveAtlas, artRect, canvasRect, nativeScale, localTeam, opening:view.opening, viewport:{width:rect.width, height:rect.height}, insets,
        slotInfo:slot => slotInfos.get(slot) ?? null,
        opponentsOf:slot => view.combatants.filter(c => c.present && !c.down && c.team !== view.combatants[slot]?.team).map(c => c.slot),
        camera:{...camera, director}};
      fxLayer.update(view, fxContext, fxDtMs, events);
      hitFeel?.update(fxDtMs);
      for (const event of events) fx?.onEvent?.(event);
    }
    // During a juicy hit-stop the move's own effect cells hold their frame too.
    if (!fxLayer?.hitStopActive?.()) effectSprites?.update((view.nativeLifecycle?.effectActors ?? []).filter(a => !autoMoveAtlas?.ownsActor(a.id)), artRect,
      nativeScale, view.specialPrelude?.brightnessQ12 ?? 4096, effectLooks(view));
    else effectSprites?.retireOwned(autoMoveAtlas.ownsActor);
    const focus=view.specialPrelude;
    const actor=focus ? view.combatants[focus.slot] : null;
    // The original prelude zoom composes over the camera in screen space.
    // Calm shot (Owner 2026-11-11): at BATTLE_PRELUDE_ZOOM_SHARE of its depth, and followed rather
    // than copied frame for frame. The original curve is a square root: a third of its depth lands in
    // the first frame, in and out, which on a phone is a jolt of the whole field. The scene follows
    // that curve with a 90 ms lag, around the caster's stand until the zoom has settled back.
    const preludeWanted=focus&&!reducedMotion ? 1+((focus.zoomQ12??4096)/4096-1)*BATTLE_PRELUDE_ZOOM_SHARE : 1;
    preludeZoom=fxLayer&&dtMs>0 ? preludeZoom+(preludeWanted-preludeZoom)*battleFxApproach(dtMs,90) : fxLayer ? preludeZoom : preludeWanted;
    if(preludeWanted===1&&Math.abs(preludeZoom-1)<0.002)preludeZoom=1;
    if(actor)preludeAnchor={x:artRect.x+actor.stand.x*artRect.width,y:artRect.y+actor.stand.y*artRect.height};
    else if(preludeZoom===1)preludeAnchor=null;
    const anchorLocalX=preludeAnchor?.x??artRect.x+.5*artRect.width, anchorLocalY=preludeAnchor?.y??artRect.y+.5*artRect.height;
    const prelude=battleFocusViewport({width:rect.width,height:rect.height,
      anchorX:camera.zoom*anchorLocalX+camera.x, anchorY:camera.zoom*anchorLocalY+camera.y,
      zoomQ12:preludeZoom*4096,reducedMotion});
    const composed=Object.freeze({zoom:prelude.zoom*camera.zoom, x:prelude.zoom*camera.x+prelude.x, y:prelude.zoom*camera.y+prelude.y,
      anchorX:prelude.anchorX, anchorY:prelude.anchorY});
    let transform=fieldArt ? clampBattleCameraToMap({viewport:rect,art:artRect,transform:composed,
      // The original special prelude keeps framing its own focus, as before the HUD-aware shot; the
      // director hands that box over already eased (clampBox), so the clamp never leaps.
      anchor:{x:anchorLocalX,y:anchorLocalY},box:camera.clampBox??(focus ? camera.focusBox ?? camera.framingBox : camera.framingBox)??null,insets,canvas:canvasRect}) : composed;
    let evolutionDark = 0, evolutionShot = null;
    if (evolutionBodies.length) {
      const body = evolutionBodies[0], {place} = body;
      if (!reducedMotion) {
        // The next form may be larger or smaller: the camera eases to its size instead of jumping at the flash.
        const ease = place.near ? 1 - Math.exp(-dtMs / 160) : 1, near = place.near ??= {radius:place.radius, y:body.y};
        near.radius += (place.radius - near.radius) * ease; near.y += (body.y - near.y) * ease;
        transform = burstShowCloseUp(transform, {width:rect.width, height:rect.height}, {x:body.x, y:near.y, radius:near.radius},
          evolutionShot = burstShowFocus(body.frame, body.options), {insets, knock:burstShowKnock(body.frame, body.options), cover:fieldArt ? {art:artRect, canvas:canvasRect} : null});
      }
      const unit = 1 / transform.zoom, over = 0.04;
      evolutionDark = evolutionShow.update({area:{x:(-transform.x - rect.width * over) * unit, y:(-transform.y - rect.height * over) * unit,
        width:rect.width * (1 + 2 * over) * unit, height:rect.height * (1 + 2 * over) * unit, unit}, bodies:evolutionBodies});
    } else evolutionShow.stop();
    dimForEvolution(evolutionDark);
    world.scale.set(transform.zoom);
    world.position.set(transform.x,transform.y);
    // WAVE_RUN_20261118: where a stand point sits on screen this frame (the drop layer lays its coins there).
    lastStandProjection = {art:{x:artRect.x,y:artRect.y,width:artRect.width,height:artRect.height},zoom:transform.zoom,x:transform.x,y:transform.y,
      viewport:{width:rect.width,height:rect.height}};
    // The hit-feel filter covers the screen through this frame's camera.
    hitFeel?.frame({zoom:transform.zoom,x:transform.x,y:transform.y});
    lastCamera = fxLayer ? {...camera, total:transform.zoom} : null;
    const backdrop=fxLayer?.brightnessFor(null) ?? 1;
    const brightness=Math.round(255*(focus?.brightnessQ12??4096)/4096*backdrop);
    letterbox.tint=brightness*0x010101;
    productionArtLayer.tint=brightness*0x010101;
    graphic.tint=brightness*0x010101;
    if (fxLayer && fxContext) fxLayer.updateScreen({viewport:{width:rect.width, height:rect.height}, view,
      ctx:{...fxContext, camera:{zoom:transform.zoom, x:transform.x, y:transform.y, director}}, dtMs:evolutionBodies.length ? 0 : dtMs});
    drawBattleDigitalCurtain(curtain,rect.width,rect.height,focus,reducedMotion);
    // hyperWrap: the dynamic layer draws the hyper ring around the caster in
    // depth (back half behind, front half in front), so the flat 3D copy stays off.
    focusPlacement=focus ? {...transform,nativeScale,
      width:rect.width,height:rect.height,reducedMotion,hyperWrap:Boolean(fxLayer?.hyperWrapActive?.())}:null;
    fieldPlacement={...transform,artRect:{...artRect},canvasRect:canvasRect ? {...canvasRect} : null,width:rect.width,height:rect.height,
      nativeScale,reducedMotion,insets:lastInsets ? {top:lastInsets.top, bottom:lastInsets.bottom} : null,
      // While somebody evolves the shot is that body's (Owner 2026-12-24), no longer the framing box's.
      evolution:evolutionShot === null ? null : {focus:evolutionShot, x:evolutionBodies[0].x, y:evolutionBodies[0].place.near.y, radius:evolutionBodies[0].place.near.radius}};
  }

  function advance(ticker) {
    if (disposed) return;
    if(globalThis.document?.hidden){pendingFrames=0;resumeWithoutDelta=true;return;}
    advances += 1;
    if(resumeWithoutDelta){resumeWithoutDelta=false;pendingFrames=0;redraw();return;}
    let current=source.getView();
    const openingCue=current.opening?.cue ?? null;
    if(openingCue && openingCue!==lastTickerOpeningCue){
      // Assets may become ready between callbacks. Present the first cue before
      // consuming any elapsed time from the task that loaded those assets.
      lastTickerOpeningCue=openingCue;pendingFrames=0;redraw();return;
    }
    // The battle stops itself: the source's session ends on a wipe or on the
    // clock passing 7200, and a stopped battle is still drawn.
    // ROOM_WATCH_20261224: a room battle stands still while the friend is away; the picture stays, no time is saved up.
    if (autoAdvance && !source.getFrame().outcome.ended && isHeld?.() !== true) {
      const elapsed=ticker?.deltaMS??nativeFrameMs;
      if(!Number.isFinite(elapsed)||elapsed<0)throw new TypeError('BATTLE_INVALID_FRAME_ELAPSED');
      // Slow motion (signature hit, final K.O.) paces the same frames more slowly; none is skipped.
      // The original's long knockout freeze plays its same frames faster (battleFxFreezePace); a hit-stop keeps its length.
      const playbackSpeed = typeof getPlaybackSpeed === 'function' ? Math.max(0.5, Math.min(2, Number(getPlaybackSpeed()) || 1)) : 1;
      pendingFrames += elapsed/nativeFrameMs*playbackSpeed*(director?.timeScale?.() ?? 1)*(fxLayer ? battleFxFreezePace(current,reducedMotion) : 1);
      while(pendingFrames+1e-9>=1 && !disposed && !source.getFrame().outcome.ended){
        pendingFrames=Math.max(0,pendingFrames-1);
        const beforeOpening=(current ?? source.getView()).opening;
        current=null;
        source.tick();
        frames += 1;
        if(beforeOpening?.armed && beforeOpening.phase!=='ACTIVE'){
          const afterOpening=source.getView().opening;
          // Never accumulate asset waits or skip a cue on a long foreground frame.
          if(beforeOpening.phase==='WAITING_ASSETS' || beforeOpening.phase!==afterOpening?.phase){pendingFrames=0;break;}
        }
      }
    }
    if(disposed)return;
    fieldArt?.update(ticker?.deltaMS ?? 0);
    const view=current ?? source.getView();
    // Ambient art reads the published view (positions, terrain state); read only.
    fieldArt?.observe?.(view);
    // Presentation time for the dynamic layer; it keeps animating through the
    // original hit pause, when the battle frame itself holds still.
    pendingDtMs += Math.min(100, Math.max(0, ticker?.deltaMS ?? nativeFrameMs));
    lastTickerOpeningCue=view.opening?.cue ?? null;
    try { redraw(view); } catch (err) { console.warn('BATTLE_REDRAW_FAULT', err); try { onFault?.('REDRAW', err); } catch { /* never stops the ticker */ } }
  }

  let unobserveResize=()=>{};
  // Inputs remain caller-owned until the first draw succeeds. The app already
  // releases them when this mount rejects; the scene only owns its new nodes.
  let ownsInputs=false;
  // Local verification only: ?battleFxDebug on a loopback host exposes this
  // scene's diagnostics to automated review captures.
  const debugHook = fxLayer && ['localhost', '127.0.0.1', '[::1]'].includes(globalThis.location?.hostname)
    && String(globalThis.location?.search ?? '').includes('battleFxDebug');
  let presentation = null;
  if (debugHook) globalThis.__championshipBattleDiagnostics = () => presentation?.getDiagnostics();
  // Same loopback-only switch: a read-only per-slot record of the published
  // battle view (state, notification, world point, target, timers), used to
  // measure stalls in normal play. It reads; it never steps or writes.
  if (debugHook) globalThis.__championshipBattleState = () => {
    const view = source.getView(), flow = view.nativeLifecycle?.normalFlow?.slots ?? [];
    const reactions = view.nativeLifecycle?.reactions?.combatants ?? [];
    return {clock: view.clock?.frames ?? null, animationFrame: view.animationFrame ?? null, ended: !!view.outcome?.ended,
      timing: view.nativeLifecycle?.timing ? {pause: view.nativeLifecycle.timing.pause, slowdown: view.nativeLifecycle.timing.slowdown} : null,
      prelude: view.specialPrelude ? 1 : 0, opening: view.opening?.phase ?? null,
      slots: view.combatants.map((c, i) => c?.present ? {slot: i, team: c.team, speciesId: c.speciesId, name: c.displayName,
        hp: c.hp.current, sp: c.resource.current, cooldown: c.cooldown, status: c.status.code, down: c.down, engaged: c.engaged,
        state: flow[i]?.state ?? null, target: flow[i]?.targetSlot ?? null, point: flow[i]?.point ?? null,
        launches: flow[i]?.launches ?? null, notification: reactions[i]?.notification ?? null, counter: reactions[i]?.counter ?? null,
        suspended: reactions[i]?.suspended ?? null} : null)};
  };

  presentation = Object.freeze({
    /** Exposed so a test can drive the scene without a ticker. */
    redraw:()=>redraw(),
    /** Two counters for the stall row: ticker callbacks that reached the battle, and battle frames stepped. */
    stallProbe:()=>({advances,ticks:frames}),
    advance,
    getFocusPlacement:()=>focusPlacement ? Object.freeze({...focusPlacement}) : null,
    getFieldPlacement:()=>fieldPlacement ? Object.freeze({...fieldPlacement,artRect:{...fieldPlacement.artRect}}) : null,
    /** Bounded 3D cues from the dynamic layer since the last call (VFX_FIVE_LAYER_20261101). */
    consumeVfxCues:()=>fxLayer?.consumeCues?.() ?? [],
    /** True while the dynamic layer draws a pixel hit burst at every contact (SPECIAL_HEX_DECLUTTER_20261111). */
    pixelHitsOwnSparks:()=>Boolean(fxLayer?.ownsHitSparks?.()),
    atlasOwnsImpact:id=>autoMoveAtlas?.ownsNativeImpact(id) === true,
    /** WAVE_RUN_20261118: a combatant's stand point ({x,y} in 0..1 of the arena) in canvas pixels this frame, or null. */
    projectStand(stand){
      const p=lastStandProjection;
      if(!p||!Number.isFinite(stand?.x)||!Number.isFinite(stand?.y))return null;
      return {x:p.zoom*(p.art.x+stand.x*p.art.width)+p.x,y:p.zoom*(p.art.y+stand.y*p.art.height)+p.y,viewport:p.viewport};
    },
    /** Single-entry wave run: reset per-wave actors/tracker in place without reloading the arena, VFX, or ticker. */
    resetWaveState(){
      if(disposed)return;
      for(const [slot,entry] of actors){
        actorLayer.removeChild(entry.actor.sprite);
        entry.actor.sprite.destroy();
        entry.flashSprite?.destroy();
        entry.statusGlow?.destroy();
        entry.starLight?.destroy();entry.starSparks?.destroy();entry.gradeAura?.destroy();
        statusFx?.retire(slot);
      }
      actors.clear();
      burstShell.retireExcept(new Set());
      evolutionShow.stop();evolutionPlaces.clear();
      statusFx?.retireExcept(new Set());
      if(fxLayer){
        tracker=createBattleFxEventTracker();
        autoMoveAtlas.dispose(true); // the same partners fight on
        autoMoveAtlas=makeAutoMoveAtlas();
      }
      pendingFrames=0;
      lastTickerOpeningCue=null;
      preludeZoom=1;
      preludeAnchor=null;
      redraw();
    },

    getDiagnostics() {
      return Object.freeze({
        scene: "VS5_BATTLE_FIELD",
        contractVersion: contract.id,
        frames,
        pendingFrames,
        specialPrelude:source.getView().specialPrelude ?? null,
        focusPlacement,
        arena: source.getFrame().arena.identifier,
        outcome: source.getFrame().outcome,
        viewport: Object.freeze({ ...lastViewport }),
        effectSprites:effectSprites?.getDiagnostics() ?? null,
        dynamicFx:fxLayer ? Object.freeze({...fxLayer.getDiagnostics(), moveAtlas:autoMoveAtlas.diagnostics(), camera:lastCamera,
          bodies:[...slotInfos.values()].map(b=>Object.freeze({slot:b.slot,x:Math.round(b.x),groundY:Math.round(b.groundY),top:Math.round(b.top),width:Math.round(b.width),down:Boolean(b.down),
            // The declared display separation; the body is otherwise on its stand.
            spread:Math.round((b.spread ?? 0)*100)/100})),
          director:director.getState(), insets:lastInsets, statusAilments:statusFx?.getDiagnostics() ?? null,
          world:fieldPlacement ? Object.freeze({zoom:fieldPlacement.zoom, x:fieldPlacement.x, y:fieldPlacement.y}) : null}) : null,
        groundShadows:groundShadows?.getDiagnostics() ?? null,
        contactShadows:contactShadows?.getDiagnostics() ?? null,
        castShadows:castShadows?.getDiagnostics() ?? null, arenaTint,
        characters: Object.freeze([...actors].map(([slot, entry]) => Object.freeze({
          slot, speciesId: entry.speciesId, entityId: entry.actor.entityId,
          rendered: entry.actor.sprite.visible,
          position: Object.freeze({x:entry.actor.sprite.x,y:entry.actor.sprite.y}),
          alpha:entry.actor.sprite.alpha,tint:entry.actor.sprite.tint,
          nativeSizing: entry.actor.nativeSizing,
          animation: entry.actor.battleAnimator?.getSnapshot() ?? null,
          animationBinding: entry.actor.battleAnimator ? 'RAW_REQUESTS_EXISTING_DISPATCH_TIMING_PARTIAL'
            : "STATIC_IDENTITY_BATTLE_ACTIONS_REQUIRE_TRACE"
        }))),
        art: fieldArt
          ? Object.freeze({
            assetId: fieldArt.assetId,
            role: "LICENSED_PIXEL_RUNTIME",
            promoted: true,
            fieldId: fieldArt.field.fieldId,
            diagnostics: fieldArt.getDiagnostics()
          })
          : Object.freeze({ assetId: TEMPORARY_ART_ID, role: "PROCEDURAL_FALLBACK", promoted: false })
      });
    },

    dispose() {
      if (disposed) return disposal;
      disposed = true;
      unobserveResize();
      globalThis.document?.removeEventListener?.('visibilitychange',visibilityChanged);
      app.ticker.remove(advance);
      if (fieldArt?.displayObject.parent === productionArtLayer) {
        productionArtLayer.removeChild(fieldArt.displayObject);
      }
      if (fieldArt?.foregroundObject?.parent === world) world.removeChild(fieldArt.foregroundObject);
      if (scene.parent) scene.parent.removeChild(scene);
      autoMoveAtlas?.dispose();
      effectSprites?.dispose();
      fxLayer?.dispose();
      statusFx?.dispose();
      if (shownArt !== effectArt) shownArt?.releaseRemade?.();
      hitFeel?.dispose();
      burstShell.dispose();
      evolutionShow.dispose();evolutionPlaces.clear();
      if (debugHook && globalThis.__championshipBattleDiagnostics) delete globalThis.__championshipBattleDiagnostics;
      if (debugHook && globalThis.__championshipBattleState) delete globalThis.__championshipBattleState;
      const shadowDisposal=groundShadows?.dispose();
      contactShadows?.dispose();
      castShadows?.dispose();
      for (const entry of actors.values()) { entry.starSparks?.destroy(); entry.gradeAura?.destroy(); }
      scene.destroy({ children: true });
      starLights.dispose();
      actors.clear();
      disposal=Promise.allSettled([...(ownsInputs
        ?[fieldArt?.dispose(),characterRoster?.dispose(),effectArt?.dispose()]:[]),shadowDisposal]);
      // The Application belongs to the stage and outlives this scene.
      return disposal;
    }
  });
  try {
    unobserveResize=stage.onResize(()=>redraw());
    globalThis.document?.addEventListener?.('visibilitychange',visibilityChanged);
    app.ticker.add(advance);
    redraw();
    ownsInputs=true;
  } catch(error) {
    try{await presentation.dispose();}catch{/* Preserve the original mount error. */}
    throw error;
  }
  return presentation;
}
