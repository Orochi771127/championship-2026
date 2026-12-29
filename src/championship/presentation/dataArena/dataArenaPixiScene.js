import { PILLARS } from '../../modes/dataArena/dataArenaReactions.js';
import { createCallLine } from "./dataArenaCallLine.js";
import { brawlerHitShake } from '../../modes/dataArena/dataArenaCombatFeel.js';
import { drawHoneycombGuardDome } from './dataArenaPbVfxPrimitives.js';
import { drawnShotSocket, projectSpeciesLaunchPoint, projectSpeciesSalvoMuzzles } from './dataArenaLaunchAnchors.js';
import { brawlHome, brawlLook, brawlPose, followAngle } from './dataArenaBrawl.js';
import { actionToFinish, holdsIdle, samplePbMoveChoreography, showsShooting, standingRelease } from './dataArenaMoveChoreography.js';
import { openMoveShows, resetMoveShows, showsOwnBody } from './dataArenaMoveVariants.js';
import { lampField, lampGesture, lampFrame, lampFlash, rescuePose, darkHit } from './dataArenaBossLamp.js';
import { spearField, spearGesture, farHit } from './dataArenaBossSpear.js';
// Data Arena -- the PixiJS scene on the one Championship stage.
//
// Layer contract (docs/reports/data-arena-2026-10-15):
//  * DOM owns the HUD, menus, touch controls and text; this scene owns only the
//    playable 2D field. No Three.js, no second Application, no ticker: the
//    screen calls render(dtMs) from its single callback on the shared
//    Application ticker, and dispose() removes every container, pooled sprite,
//    generated texture and character bundle this scene created.
//  * The scene reads the simulation's state and events; it writes nothing the
//    rules read. Coordinates: one world unit = one CSS px at zoom 1; the world
//    container carries the camera transform; the screen layer is unscaled.
//  * Budgets: particles 380 high / 120 low, shots capped by the rules (320),
//    per-cell fire/ice sprites pooled, everything outside the view culled.

import { firebirdPose, usesFirebird } from './dataArenaFirebird.js';
import { pb324MoveName } from '../../modes/dataArena/dataArenaPb324Catalog.js';
import { FIRE_BREATH, PB324_BODY_NEEDS, PB_GROUND_MOVE_IDS, pbMoveScriptTime } from '../../modes/dataArena/dataArenaPb324Catalog.js';
import { createArenaFlightView } from '../../modes/dataArena/dataArenaFlight.js';
import { wingedPartner } from '../../contracts/wingedPartners.js';
import { getLocale } from '../../text/locale.js';
import { canvasFonts } from '../../text/zhHans.js';
import { voltInkRays } from "./dataArenaVoltPixelArt.js";
import { DATA_ARENA_TERRAIN, DATA_ARENA_SCAN, DATA_ARENA_BEACON, DATA_ARENA_GRID_RULES, DATA_ARENA_STEP_SECONDS } from "../../modes/dataArena/dataArenaConfig.js";
import { mixColor } from "../battleFx/battleFxLayer.js";
import { oathField, oathGesture, shieldFront } from './dataArenaBossOath.js';
import { bossWarning, LAMP_RISE } from '../../modes/dataArena/dataArenaBossFight.js';
import { conquestGesture, fallRate } from './dataArenaBossConquest.js';
import { createBossArt } from './dataArenaBossArt.js';
import { bossPose, drawBossEdge, tideGesture, lavaGesture, breathAngle } from './dataArenaBossView.js';
import { ultimateGesture, createTierEdge } from './dataArenaBossUltimate.js';
import { createDataArenaCamera, relayPerformanceShot, GATEKEEPER_HEIGHT } from "./dataArenaCamera.js";
import { createDataArenaTextures } from "./dataArenaTextures.js";
import { DATA_ARENA_SEQUENCES } from "./dataArenaRoster.js";
import { createDataArenaCharacterAction, sampleDataArenaRelayAction, dataArenaRelaySlotPlacement } from './dataArenaCharacterAction.js';
import { mountDataArenaEnvironment, dataArenaEnvironmentFloorOffset } from "./dataArenaEnvironment.js";
import { mountDataArenaInteractionView } from "./dataArenaInteractionView.js";

import { createDataArenaRelayEffects } from './dataArenaRelayEffects.js';
import { createArenaMoveAtlas } from './dataArenaMoveAtlas.js';
import { createDataArenaElementFx } from './dataArenaElementFx.js';
import { createDataArenaPixelFxV2 } from './dataArenaPixelFxV2.js';
import { createPbPartLibrary } from './dataArenaPbPartLibrary.js';
import { createArenaSignatureShows, fieldedFighters, ownSpecialPlan } from './dataArenaSignatureShow.js';
import { isOwnSpecial } from '../../modes/dataArena/dataArenaSignature.js';
import { createStageFieldArt, drawStagePatches, drawStageThorns, stageGroundKey } from './dataArenaStagePatchArt.js';
import { renderVolumetricShieldWall3D } from './dataArenaVolumetricTerrain3D.js';
import { bakedPieceLook, paintBakedPieceFrames, loadMoveVfxPieceSprites } from '../vfx/moveVfxSetPieces.js';
import { reviewedDirection } from '../reviewedCharacterAnimation.js';
import { flashScale } from '../presentationPreferences.js';
import { pbActorBody, pbMoveBody, pbStandingAim } from './dataArenaPbMoveScripts.js';
import { reviewedReleasePoint, releaseOffset, reviewedIdleBreath, reviewedWinHop, reviewedMoveRate } from './dataArenaReviewedMotion.js';
import { DATA_ARENA_RELAY, RELAY_ACTION_PROFILES, relayKit, relaySequence, relayEffectStyle, relayAnimPlan,
  RELAY_SWAP_LAND_SECONDS } from '../../modes/dataArena/dataArenaRelay.js';
import { RELAY_ROSTER, relayPartner } from '../../modes/dataArena/dataArenaRelayRoster.js';
import { createBattleBurstShell } from '../vs5/battleBurstShell.js';
import { createBurstEvolutionShow, burstShowCloseUp, burstShowFocus, burstShowKnock, burstShowPose, burstShowSwell,
  burstShellRadius, BURST_SHOW_Z } from '../vs5/burstEvolutionShow.js';
import { burstShowBeat, burstShowMarks } from '../../contracts/burstEvolutionTimeline.js';
import { createBattleStatusAilmentFx, dataArenaStatusLook, multiplyTint } from '../battleFx/battleStatusAilmentFx.js';
import { GACHA_BLOODLINES } from '../../gacha/cyberGacha.js';
import { arenaText as t } from '../../text/dataArenaText.js';
import { createDataArenaOriginalMoveFx } from './dataArenaOriginalMoveFx.js';
import { switchBody } from './dataArenaSwitchShow.js';
import { STREAM_CLOCK } from './dataArenaReactionShow.js';
import {createStarBacklights,createStarSparks,positionStarLight,paintStarHealth} from '../starBattleLook.js';
import {lookAura} from '../../contracts/championshipContracts.js';
import {createPixiGradeAura,gradeAuraId,gradeAuraLook} from '../gradeAura.js';
const ARENA_BURST_SHATTER_SECONDS = 0.4;
const smoothstep = t => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/** Where a burst stands in its show: a held one follows the film, any other the fight's own clock. */
function burstShowOf(burst, now) {
  if (burst?.phase !== 'BURST' || burst.startedAt == null) return null;
  const held = burst.performanceAge != null;
  return { frame: (held ? burst.performanceAge : now - burst.startedAt) * 60, options: { chained: burst.via != null, held } };
}
function revealedBurstSpecies(burst, now) {
  const show = burstShowOf(burst, now), form = show && burstShowBeat(show.frame, show.options).form;
  const index = form === 'FORM' ? burst.form : form === 'VIA' ? burst.via : null;
  return index == null ? null : 'species-' + String(index).padStart(3, '0');
}

const T = DATA_ARENA_TERRAIN;
const TAU = Math.PI * 2;
// Script seconds since a move's blow: a long ending is told faster (`pbMoveScriptTime`), so it is over as the feet are freed.
const tailPaced = (state) => state.relayRules === 'pb' && !state.relay?.boss; // not against a gatekeeper
const sinceBlow = (stage, time) => (stage.pacedMove ? pbMoveScriptTime(stage.pacedMove, time - stage.endAt) : time - stage.endAt);


const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const PARTICLE_CAP = Object.freeze({ high: 380, low: 120 });
const ROLE_HEIGHT = Object.freeze({ PLAYER: 78, MATE: 112, BOSS: 196, RIVAL: 96, CHAMPION: 132 });
const BEAM_ELEVATION = 22;

// A piercing gear can overlap the collision radius for several frames. Keep the
// conduit and projectile on the confirmed chest point until the shot passes it.
export function gearContactPoint(point, contact) {
  if (!contact) return point;
  const along = (point.x - contact.x) * Math.cos(point.angle) + (point.y - contact.y) * Math.sin(point.angle);
  return along > 0 ? point : { ...point, x: contact.x, y: contact.y };
}

// The sweep touches the edge of the collision circle before it crosses the torso.
// Use simulation time so hit-stop holds the rotor still, then ease back onto the sweep.
export function stormBeamTip(beam, release) {
  let impact = null;
  return (tip) => {
    if (beam.clash) return tip;
    if (!impact && release?.stormContact) impact = { ...release.stormContact, time: beam.t };
    if (!impact) return tip;
    const u = Math.max(0, (beam.t - impact.time - 0.21) / 0.13);
    if (u >= 1) return tip;
    const blend = u * u * (3 - 2 * u);
    return { x: impact.x + (tip.x - impact.x) * blend, y: impact.y + (tip.y - impact.y) * blend };
  };
}
// Optical size by species, measured on alpha-trimmed facing-right frames.
// Applied once at view creation. The simulation and camera never read this table.
const RELAY_FIELD_BODY_SCALE = 0.90;
const RELAY_DISPLAY_SCALE = Object.freeze({
  'species-076': .90, 'species-132': .93, 'species-145': .90, 'species-154': .90,
  'species-165': .93, 'species-190': .88, 'species-196': .88, 'species-197': .90,
  'species-203': .90, 'species-206': .88, 'species-210': .82, 'species-214': .93, 'species-219': .88
});

const PARTNER_BEAM = Object.freeze({ "ember-lizard": 0x6ff7ff, "corona-cub": 0xffe066, "frost-drake": 0xa8f0ff });
const CROWD_TINT = Object.freeze({ PERFECT_DODGE: 0x7fe9ff, ELEMENT_CHAIN: 0xff9a3c, RESCUE: 0x8dffb0, BEACON: 0xffe066,
  CORE_OUT: 0x7fd0ff, MULTI_KILL: 0xff6ad5, BOSS_DOWN: 0xffffff, CHEER: 0xffd34d, VICTORY: 0xfff2a8, DEFEAT: 0x4a5a80 });

// One scale per body keeps authored canvas/pivot intact across poses and KO; the
// loader's per-role reference height (its down-facing walk) maps the body to roleHeight.
export function reviewedArenaGeometryScale(geometry,roleHeight,{partial=false,nativeScale=1}={}){
  return partial?nativeScale*4/(geometry?.scale??4):roleHeight/(geometry?.referenceHeight??64)/(geometry?.scale??4);
}
export function applyReviewedArenaPoseScale(sprite,sample,roleHeight,sink=0){
  const scale=reviewedArenaGeometryScale(sample?.geometry,roleHeight);
 sprite.scale.set(scale*(sample?.mirrorX?-1:1),scale*(1-sink*.5));
 return scale;
}

// The first camera kick can reveal a tiled border. Compile that shader and
// measure the two Pixi label styles before play, using the scene renderer.
// No fake contact events or changes to the game clock are needed.
export function prepareArenaContact({ PIXI, renderer, edgeTexture, makeText, numberLayer, recycle, bossCourt = false }) {
  const sample = new PIXI.Container();
  const target = PIXI.RenderTexture.create({ width: 1, height: 1 });
  try {
    if (edgeTexture) {
      sample.addChild(new PIXI.TilingSprite({ texture: edgeTexture, width: 2, height: 2 }));
    }
    if (bossCourt) {
      // A first basic attack can exceed Pixi's Graphics batch threshold.
      // Compile the standalone program in the same 1 × 1 loading pass.
      const contact = sample.addChild(new PIXI.Graphics());
      contact.context.batchMode = 'no-batch';
      contact.rect(0, 0, 1, 1).fill(0xffffff);
    }
    const digit = makeText(false, sample);
    const word = makeText(true, sample);
    digit.text = '0';
    word.text = 'Hit';
    renderer.render({ container: sample, target, clear: true });
    numberLayer.addChild(digit, word);
    recycle({ text: digit, word: false });
    recycle({ text: word, word: true });
  } finally {
    sample.destroy({ children: true, texture: false, textureSource: false });
    target.destroy(true);
  }
}

/** How far a move may press or pull the drawing of its fighter, as [width, height] shares of the drawing itself: a few percent.
 *  Its size (both ways alike) and the side it looks to stay as asked; a turn never goes thin like paper. */
export function actedShape(sx, sy, limit = 0.07) {
  const w = Math.max(0.01, Math.abs(sx)), h = Math.max(0.01, Math.abs(sy)), lean = Math.log(w / h);
  const size = Math.exp(Math.log(w * h) / 2 * Math.max(0, 1 - Math.abs(lean) / 0.3)), half = Math.exp(limit * Math.tanh(lean / limit) / 2);
  return [(sx < 0 ? -1 : 1) * size * half, (sy < 0 ? -1 : 1) * size / half];
}
/** Moves that come down on the foe with the whole body: both give way under it. Judged move by move, so a punch or a dance is not among them. */
export const BODY_PRESS_MOVES = new Set(['pb-023', 'pb-024', 'pb-027', 'pb-028', 'pb-105', 'pb-106', 'pb-130', 'pb-132', 'pb-135', 'pb-165', 'pb-231', 'pb-256']);
/** Moves that hammer the foe into the ground or throw it down: only the foe gives way. */
export const FOE_PRESS_MOVES = new Set(['pb-021', 'pb-041', 'pb-046', 'pb-118', 'pb-126', 'pb-156', 'pb-178', 'pb-212', 'pb-216', 'pb-220', 'pb-243', 'pb-259', 'pb-279', 'pb-321']);
/** 1 on the very frame a body comes down hard (the freeze at the blow holds it), then it springs back once past its own height and rests. */
export function landingPress(age) {
  return age < 0 || age > 0.3 ? 0 : Math.exp(-age * 11) * Math.cos(age * 19);
}

/** A body that has yet to give way: does it now ('land'), is it still up ('wait'), or has the moment passed ('gone')?
 *  `up`: a move or the blow itself still carries it. */
export function pressNow(due, { time, height, up = false }) {
  if (time > due.until) return 'gone';
  return due.now || (!up && height < 8) ? 'land' : 'wait';
}

export function mountDataArenaScene({ stage, sim, cast, bundles = new Map(), quality = "high", reducedMotion = false, shake = true, partnerId, environment = null, interactionArt = null, effectArt = null, landscapeRelay = false, gradeOf = () => null, starOf = () => 1, rivalLookOf = () => null, sound = null }) {
  // Construction is transactional: even a renderer failure before a scene is
  // returned must release this scene's resources, not the shared Application.
  const rollback = [];
  try {
  const PIXI = stage.PIXI;
  const starLights = createStarBacklights(PIXI);
  rollback.push(() => starLights.dispose());
  const generatedTextures = createDataArenaTextures(PIXI);
  if (!generatedTextures) throw new Error("DATA_ARENA_CANVAS_UNAVAILABLE");
  rollback.push(() => generatedTextures.destroy());
  const relayTextures = sim.getState?.()?.gameMode === 'RELAY' ? createDataArenaRelayEffects(PIXI) : null;
  if(relayTextures)rollback.push(()=>relayTextures.destroy());
  const textures = {...generatedTextures, ...relayTextures, destroy:()=>{generatedTextures.destroy();relayTextures?.destroy();}};
  if(interactionArt)for(const[key,id]of[["ice","ICE"],["iceCracked","ICE_CRACKED"],["iceMelt","ICE_MELT"]])textures[key]=interactionArt.textures.get(interactionArt.manifest.ice[id][interactionArt.tier].src);
  const grid = sim.grid;
  const MAP = grid.map;
  const cell = grid.cell, worldWidth = grid.cols * cell, worldHeight = grid.rows * cell;
  const rectsOf = (kind) => MAP.rects.filter((rect) => rect[4] === kind);
  const standRows = Math.max(0, ...rectsOf(T.STANDS).map(([, r0, , h]) => r0 + h));
  const harborLayout = Boolean(MAP.stage);
  const rich = quality !== "low";
  const root = stage.createSceneRoot("data arena");
  rollback.push(() => { root.parent?.removeChild(root); root.destroy({ children: true, texture: false, textureSource: false }); });
  const unmark = stage.markScene("cm-data-arena-canvas");
  rollback.push(unmark);
  const world = new PIXI.Container({ label: "arena world" });
  const screen = new PIXI.Container({ label: "arena screen overlay" });
  root.addChild(world, screen);
  // The harbor is authored as vector Graphics, then baked once into culled
  // render-texture chunks: drawing thousands of static primitives every frame
  // cost about 70% of a software-rendered frame. Low quality bakes at half
  // resolution. Chunks are re-baked after a WebGL context restore.
  const ground = new PIXI.Graphics(); ground.label = "arena ground source";
  rollback.push(() => ground.destroy());
  const groundChunks = new PIXI.Container({ label: "arena ground" });
  const water = new PIXI.Container({ label: "arena water" });
  const waterStrips = rectsOf(T.WATER).map(([c0, r0, w, h]) => {
    const strip = new PIXI.TilingSprite({ texture: textures.water, width: w * cell, height: h * cell });
    strip.position.set(c0 * cell, r0 * cell);
    water.addChild(strip);
    return strip;
  });
  const cellFx = new PIXI.Container({ label: "arena cell fx" });
  const bridge = new PIXI.Graphics(); bridge.label = "arena bridge";
  const groundVfx = new PIXI.Container({ label: "arena ground vfx" });
  const marks = new PIXI.Graphics(); marks.label = "arena telegraphs";
  // Where a rival's move is about to land. Painted, not added as light: light turned it white on water and yellow on
  // sand (2026-12-24), so the red area was gone on the bright fields.
  const dangerMarks = new PIXI.Graphics(); dangerMarks.label = "arena danger areas";
  const objects = new PIXI.Container({ label: "arena objects", sortableChildren: true });
  const shotGlow = new PIXI.Container({ label: "arena shot glow" });
  const shots = new PIXI.Container({ label: "arena shots" });
  const beams = new PIXI.Container({ label: "arena beams" });
  const particles = new PIXI.Container({ label: "arena particles" });
  const lights = new PIXI.Container({ label: "arena stand lights" });
  // A faint tactical grid over the floor art (drawn once, after the bake).
  const tactical = new PIXI.Graphics(); tactical.label = "arena tactical grid";
  // Arcade damage numbers (2026-10-28): pooled, arcing, thick outline; drawn
  // in the world so they ride the camera. Since 2026-11-01 heavy hits hold the
  // drawn fighters 55 ms (drawing only; the simulation and input keep running).
  const numberLayer = new PIXI.Container({ label: "arena damage numbers" });
  const conditionMarks = new PIXI.Graphics({ label: "arena condition symbols" });
  numberLayer.addChild(conditionMarks);
  // Refinement pass 2: the delayed ground zones' baked sigils, drawn just over the telegraph lines.
  const zoneSigils = new PIXI.Container(); zoneSigils.label = "arena zone sigils";
  // SURVIVAL (P4 prototype): the storm outside the safe circle, over the field and under the damage numbers.
  const storm = new PIXI.Graphics(); storm.label = "arena storm";
  // The way back: an arrow at the player's feet toward the circle's centre, shown near the edge or outside.
  const stormArrow = new PIXI.Graphics(); stormArrow.label = "arena storm arrow"; stormArrow.visible = false;
  world.addChild(groundChunks, tactical, water, cellFx, bridge, groundVfx, dangerMarks, marks, zoneSigils, objects, shotGlow, shots, beams, particles, lights, storm, stormArrow, numberLayer);
  const burstShell = createBattleBurstShell({ PIXI, layer: objects, reducedMotion });
  rollback.push(() => burstShell.dispose());
  // Status ailments (STATUS_AILMENT_VFX_20261110): the battle's pixel loops on a
  // rooted, burning or slowed fighter, plus its body tint and glow. Display only.
  const statusFx = typeof createBattleStatusAilmentFx === 'function'
    ? createBattleStatusAilmentFx({ PIXI, layer: objects, reducedMotion, quality: quality === 'low' ? 'saver' : 'balanced' }) : null;
  if (statusFx) rollback.push(() => statusFx.dispose());
  const statusShown = new Set();
  // A breath of fire pushes nobody: the struck body is seen burning while the breath is on it and a moment after.
  const scorchedUntil = new Map();
  // Loopback review only: ?statusFxQa=frozen,burning shows those looks on the player, then each rival (display only).
  const statusQa = statusFx && ['localhost', '127.0.0.1', '[::1]'].includes(globalThis.location?.hostname)
    ? (new URLSearchParams(String(globalThis.location?.search ?? '')).get('statusFxQa') ?? '').split(',') : [];
  /** One fighter's condition: the loop round its body, its tint, and an additive glow copy of its frame. */
  function drawArenaStatus(key, body, view, role, qaIndex = -1) {
    const look = statusFx && body && body.hp > 0 ? (statusQa[qaIndex] || dataArenaStatusLook(body) || (scorchedUntil.get(body.id) > state.time ? 'burning' : null)) : null;
    if (look) {
      const grain = view.roleHeight ?? ROLE_HEIGHT[role] ?? 80, feet = body.y - floorOffset(body.x, body.y) + view.stand.y - flightRise(body.id);
      // The box is the body as drawn (Owner 2026-12-12: no misplaced looks); the grain keeps the battle's ratio: one texel
      // is a fortieth of the role height over 0.35.
      // A gatekeeper is three partners tall: its ailment burns at the feet, at a partner's size, and leaves its colours alone.
      const height = body.zoneBoss ? 96 : view.drawnHeight?.() ?? grain;
      statusFx.place(key, look, { x: body.x + view.stand.x, y: feet, top: feet - height, width: height * 0.8, height, zIndex: body.y, unit: (body.zoneBoss ? 96 : grain) / 40 },
        { visible: view.container.visible !== false, alpha: view.sprite.alpha });
      statusShown.add(key);
    }
    const dress = look && !body.zoneBoss ? statusFx.body(key) : null;
    if (dress) view.sprite.tint = multiplyTint(view.sprite.tint, dress.tint);
    if (dress?.glow && !view.statusGlow) {
      view.statusGlow = new PIXI.Sprite(view.sprite.texture);
      view.statusGlow.blendMode = 'add'; view.statusGlow.eventMode = 'none'; view.statusGlow.label = 'arena status body glow';
      view.container.addChild(view.statusGlow);
    }
    if (view.statusGlow) {
      const glow = view.statusGlow, sprite = view.sprite;
      glow.visible = Boolean(dress?.glow) && sprite.visible !== false;
      if (glow.visible) {
        glow.texture = sprite.texture; glow.anchor.copyFrom(sprite.anchor); glow.scale.copyFrom(sprite.scale);
        glow.position.copyFrom(sprite.position); glow.rotation = sprite.rotation; glow.tint = dress.glow; glow.alpha = dress.glowAlpha * sprite.alpha;
      }
    }
  }
  /** Sound and camera for the shell's own beats, as in the auto battle (BURST_TIER2_HALO_20261130): the shell blowing
   *  open shakes the view; in a tier-2 chain each landing hoop chimes a step higher and the light pillar whooshes.
   *  Owner 2026-12-08: 「爆裂進化I跟II的特效都要完整呈現」. */
  function burstCue(cue, body) {
    if (!cue) return;
    const pan = clamp((body.x / Math.max(1, worldWidth)) * 2 - 1, -0.6, 0.6);
    if (cue === 'BURST') { camera.addTrauma(0.45); sound?.cue?.('burst', { pan }); return; }
    sound?.cue?.(cue === 'PILLAR' ? 'haloPillar' : `haloRing${Math.max(0, Math.min(4, Number(cue.slice(5)) | 0))}`, { pan });
    camera.addTrauma(cue === 'PILLAR' ? 0.3 : 0.12);
  }
  /** The shell for one fighter from its burst record (relay): wrap, crack, burst; a short shatter when it ends. */
  function drawArenaBurstShell(key, body, burst, role, view, stand = null) {
    // In the air it goes up with the body and is a little larger, for the open wings.
    const rise = flightRise(body.id), stands = view.roleHeight ?? ROLE_HEIGHT[role] ?? 80, height = stands * (1 + 0.2 * Math.min(1, rise / 20));
    const shape = stand ? { x: stand.x, y: stand.y, width: stand.radius / 0.62, height: stand.radius / 0.62, zIndex: BURST_SHOW_Z + 5, backZIndex: BURST_SHOW_Z + 3 }
      : { x: body.x, y: body.y - floorOffset(body.x, body.y) - stands * 0.5 - rise, width: height * 0.8, height, zIndex: body.y + 0.5 };
    shape.color = GACHA_BLOODLINES[burst?.bloodline]?.color ?? null;
    const show = burstShowOf(burst, state.time), beat = show && burstShowBeat(show.frame, show.options);
    if (beat?.shell) burstCue(burstShell.update(key, { ...shape, burst: { ...beat.shell, tier: burst.tier } }), body);
    else if (burst?.phase === 'WEAK' && state.time - (burst.until - 5) < ARENA_BURST_SHATTER_SECONDS) {
      burstShell.update(key, { ...shape, burst: { phase: 'WEAK', tier: burst.tier, phaseFrame: (state.time - (burst.until - 5)) * 60 } });
    } else burstShell.retire(key);
  }
  // The evolution close-up (Owner 2026-12-24). A gauge often fills on a hit in the middle of a rush, when the body is
  // *drawn* well ahead of where the rules have it: the shell then closed on bare ground and the partner went on beside it
  // (「動畫就留在原地，然後他的角色已經進化並且繼續跟我打了」). The show therefore starts from the drawn body and
  // keeps it there until it hands back. side -> { cue, x, y (feet), lift, form, radius, middle }
  let evolutionShow = null; // made once the ground stands, below
  rollback.push(() => evolutionShow?.dispose());
  const evolutionPlaces = new Map();
  let evolutionDark = 0, evolutionLayers = null;
  function openEvolutions(film) {
    const cues = film?.cues.filter(cue => cue.kind === 'EVOLVE') ?? [];
    for (const [side, place] of evolutionPlaces) if (!cues.includes(place.cue)) evolutionPlaces.delete(side);
    for (const cue of cues) {
      if (evolutionPlaces.has(cue.side)) continue;
      const actor = cue.side === 'player' ? playerView : shownRivals.get(String(state.rivals[0]?.id));
      if (!actor) continue;
      const box = actor.drawnBox(), y = actor.container.y + actor.stand.y;
      evolutionPlaces.set(cue.side, { cue, x: actor.container.x + actor.stand.x, y, lift: clamp(y - box.bottom, 0, 220), form: null,
        radius: burstShellRadius({ ...box, least: (actor.roleHeight ?? 80) * 0.62 }), middle: Math.max(20, box.height * 0.5), near: null });
      impactFlashTimer = 0;
    }
  }
  /** Stands one evolving body in its place, sizes the shell to it and returns what the show draws round it. */
  function poseEvolution(side, key, body, burst, role, view) {
    const place = evolutionPlaces.get(side), show = place && burstShowOf(burst, state.time);
    if (!show) { drawArenaBurstShell(key, body, burst, role, view); return null; }
    const { frame, options } = show, marks = burstShowMarks(options), form = burstShowBeat(frame, options).form;
    const back = smoothstep((frame - (marks.total - 20)) / 18);
    // A leap or a flight settles to the ground first; the fight picks it up again where its own clock stands.
    view.showEvolution({ ...burstShowPose(frame, options), x: place.x, y: place.y, back, lift: place.lift * (1 - smoothstep(frame / 14)) });
    const box = view.drawnBox();
    // One size per form, round the middle of its picture: a breathing cel must not make the shell pump.
    const lift = place.lift * (1 - smoothstep(frame / 14));
    if (place.form !== form) {
      place.form = form; place.middle = view.container.y - lift - (box.top + box.height * 0.5);
      place.radius = burstShellRadius({ ...box, least: (view.roleHeight ?? 80) * 0.62 });
    } else if (frame < marks.reveal) place.radius = Math.max(place.radius, burstShellRadius(box));
    const stand = { x: box.x, y: view.container.y - lift - place.middle, radius: place.radius * burstShowSwell(frame, options) };
    drawArenaBurstShell(key, body, burst, role, view, stand);
    return { slot: key, frame, options, ...stand, color: GACHA_BLOODLINES[burst.bloodline]?.color ?? null };
  }
  /** Everything drawn over the fighters goes out with the light and comes back with it. */
  function dimForEvolution(dark) {
    if (dark > 0 && !evolutionLayers) evolutionLayers = world.children.slice(world.getChildIndex(objects) + 1).map(layer => ({ layer, alpha: layer.alpha }));
    if (!evolutionLayers) return;
    for (const { layer, alpha } of evolutionLayers) if (!layer.destroyed) layer.alpha = alpha * (1 - dark);
    if (dark <= 0) evolutionLayers = null;
  }
  const state = sim.getState();
  const moveVfxParam = typeof URLSearchParams === 'function' ? new URLSearchParams(globalThis.location?.search ?? '').get('moveVfx') : null;
  // Pure patch-gg/pixelfx + 3D volumetric engine in V2 mode; legacy 5-layer element dressing + atlas stay available.
  const usePixelFxV2 = state.gameMode === 'RELAY' && state.moveSystem === 'v2' && moveVfxParam !== 'classic' && typeof createDataArenaPixelFxV2 === 'function';
  // Late-bound: the own-move layer (created below) tells PixelFX which bursts its original cells draw.
  const originalOwns = { fx: null };
  const elementFx = usePixelFxV2
    ? createDataArenaPixelFxV2({ PIXI, ground: groundVfx, front: particles, quality, reducedMotion, ownsBurst: (moveId) => Boolean(originalOwns.fx?.look(moveId)?.hit) })
    : (typeof createDataArenaElementFx === 'function' ? createDataArenaElementFx({ PIXI, ground: cellFx, front: particles, art: effectArt, quality, reducedMotion,
        // One-style move effects (MOVE_VFX_KIT_20261105); ?moveVfx=classic keeps the cells over vector heads.
        kit: moveVfxParam !== 'classic' }) : null);
  const usesCandidateShot = id => elementFx?.poisonReady?.(id) || elementFx?.fairyReady?.(id) || elementFx?.normalReady?.(id);
  // Every fielded kit's pixel atlases load before its first cast. A rival that arrives in a later
  // stage, a swapped-in partner or a burst form brings a new kit mid-match, so the render loop checks
  // again; a move whose atlas is still decoding draws its procedural art instead (audit 2026-12-10:
  // pb-005, pb-110 and pb-227 cast before their atlases were ready).
  const preparedKits = new WeakMap(), preparedForms = new WeakMap();
  // The whole match's moves first -- bench partners and their burst forms carry no kit until they come in, so the
  // per-body pass below never saw them (Owner 2026-12-14). The screen has loaded these packs already; this adopts them.
  if (elementFx?.prepareMoveParts) for (const id of sim.relayMoveIds?.() ?? []) elementFx.prepareMoveParts(id);
  function prepareFieldedKits() {
    if (!elementFx?.prepareMoveParts) return;
    for (const body of [state.player, ...(state.relay?.rivals ?? state.rivals ?? []), ...(state.relay?.team ?? [])]) {
      const kit = body?.kit;
      if (kit && preparedKits.get(body) !== kit) {
        preparedKits.set(body, kit);
        for (const id of [...(kit.moves ?? []), kit.ultimate]) if (id) elementFx.prepareMoveParts(id);
      }
      // A burst form can gain Flame Charge even when the lead's four moves omit it.
      const form = body?.burst?.form;
      if (!body || form == null || preparedForms.get(body) === form) continue;
      preparedForms.set(body, form);
      if (usesFirebird('pb-098',form)) {
        const partner = RELAY_ROSTER.find(entry => entry.speciesIndex === form);
        if (partner && relayKit(partner.id, [], 4).moves.includes('pb-098')) elementFx.prepareMoveParts('pb-098');
      }
    }
  }
  prepareFieldedKits();
  // The partners' own specials: the shows of the normal battle, on the 3v3's own floor (OWN_SPECIALS_20261226).
  const ownShows = state.gameMode === 'RELAY' && state.relayRules === 'pb' && typeof createArenaSignatureShows === 'function'
    ? createArenaSignatureShows({ parts: createPbPartLibrary(PIXI, groundVfx, particles, null, () => true), place: showPlace, reducedMotion }) : null;
  if (ownShows) rollback.push(() => ownShows.dispose());
  /** A fighter as a show sees it: the floor under its drawing (raised with a flying one) and its drawn size. */
  function showPlace(body) {
    const box = casterView(body.id)?.drawnBox?.();
    return box?.height > 0 ? { x: body.x, y: body.y - floorOffset(body.x, body.y) - flightRise(body.id), width: Math.min(box.width, box.height * 1.6), height: box.height } : null;
  }
  /** A show can carry its caster's drawing off (up into the sky, over to the foe); the fighter itself stays where it is. */
  function carryBody(actorView, body) {
    const by = ownShows?.body(body), { sprite, shadow } = actorView, was = shadow.carried;
    if (was && shadow.x === was.x && shadow.y === was.y) shadow.position.set(was.homeX, was.homeY); // not set anew this frame
    shadow.carried = null;
    if (!by) return;
    sprite.position.set(sprite.x + by.offsetX, sprite.y + by.offsetY - by.lift);
    sprite.scale.set(sprite.scale.x * by.squashX, sprite.scale.y * by.squashY);
    const homeX = shadow.x, homeY = shadow.y;
    shadow.position.set(homeX + by.offsetX, homeY + by.offsetY); // on the floor under it
    shadow.carried = { homeX, homeY, x: shadow.x, y: shadow.y };
  }
  const purePixelFx = Boolean(elementFx?.isPixelFxV2);
  // STAGE_MECHANICS_20261215: the mud or vines a Journey stage lays as its rule, under every other ground mark.
  // The still part is redrawn only when it changes (stageGroundKey); the few moving marks are redrawn each frame.
  const stagePatchMarks = new PIXI.Graphics();
  stagePatchMarks.label = 'stage rule ground';
  zoneSigils.addChild(stagePatchMarks);
  const stagePatchLife = new PIXI.Graphics();
  stagePatchLife.label = 'stage rule ground motion';
  zoneSigils.addChild(stagePatchLife);
  // World-space weather sits beneath telegraphs and fighters, including their vitals.
  function mountField() {
    const ground = new PIXI.Container(), front = new PIXI.Container(), sky = new PIXI.Container();
    ground.label = 'stage field'; front.label = 'stage contact'; sky.label = 'stage sky';
    zoneSigils.addChild(ground);
    particles.addChild(front);
    world.addChildAt(sky, world.getChildIndex(dangerMarks));
    return createStageFieldArt({ PIXI, ground, front, sky, reducedMotion, rich });
  }
  const field = state.gameMode === 'RELAY' && !MAP.bossCourt && typeof createStageFieldArt === 'function' ? mountField() : null;
  if (field) rollback.push(() => field.dispose());
  const bossEdge = MAP.bossCourt ? new PIXI.Graphics() : null;
  if (bossEdge) { bossEdge.label = 'gatekeeper warning edge'; world.addChildAt(bossEdge, world.getChildIndex(objects) + 1); }
  const bossArt = MAP.bossCourt ? createBossArt({ PIXI, ground:zoneSigils, objects, front:particles,
    field:MAP.battleFieldId, backdrop:groundChunks, rich, reducedMotion }) : null;
  if (bossArt) rollback.push(() => bossArt.dispose());
  let stageGroundDrawn = '';
  const toxicSpikeMarks = new PIXI.Graphics();
  toxicSpikeMarks.label = 'planted toxic spikes';
  zoneSigils.addChild(toxicSpikeMarks);
  const atlas = createArenaMoveAtlas({ PIXI, ground: zoneSigils, front: shots, reducedMotion });
  rollback.push(() => atlas.dispose());
  const atlasLunges = new Map();
  // Only the player's active directional barrier participates in barrierBlocks().
  let activeGuard = null;
  const guardRadii = new Map([
    ['barkGuard', 28], ['cinderGuard', 28], ['duskGuard', 28], ['glacierGuard', 28], ['ironGuard', 28],
    ['rockGuard', 28], ['stormGuard', 30], ['sunShield', 31], ['tideGuard', 30]
  ]);
  const warningOwners = new WeakMap();
  const kitShots = Boolean(elementFx?.drawsShots?.());
  if (elementFx) rollback.push(() => elementFx.dispose());
  // A partner's own original moves fly, land and hit with their own effect cells (ORIGINAL_MOVES_ARENA_20261126).
  const originalFx = purePixelFx && typeof createDataArenaOriginalMoveFx === 'function'
    ? createDataArenaOriginalMoveFx({ PIXI, layer: particles, art: effectArt, quality, reducedMotion }) : null;
  if (originalFx) rollback.push(() => originalFx.dispose());
  originalOwns.fx = originalFx;
  const lobFrom = { player: null, rival: null };

  const camera = createDataArenaCamera({ worldWidth, worldHeight, reducedMotion, shake, landscapeRelay, relayWide: landscapeRelay || state.gameMode === "RELAY" && state.relayRules === "pb", cover: Boolean(grid.map.battleFieldId), artBounds: environment?.manifest?.cameraArtBounds,
    stage: MAP.viewCols ? { width: MAP.viewCols * cell, height: MAP.viewRows * cell } : null, bleed: environment?.manifest?.bleed ?? null });
  let elapsed = 0;
  let ambientElapsed = 0;
  // Winged fighters in 3v3 are shown flying (WING_FLIGHT_20261223, dataArenaFlight.js). Display only: the fight never
  // reads it. The gatekeeper stages keep every fighter on the ground, where their warnings are drawn.
  const flightOn = state.gameMode === 'RELAY' && state.relayRules === 'pb' && !MAP.bossCourt;
  const FOOTED_MOVES = new Set(['LEAP_SLAM', 'GUARD_BREAK_SLAM', 'GRAB_SLAM', 'GROUND_SPIKES', 'BURROW_AMBUSH', 'SHOCKWAVE_RING']);
  const flightMoveKinds = new Map();
  function flightMoveKind(id) {
    if (!id) return null;
    if (!flightMoveKinds.has(id)) {
      const move = sim.moveInfo?.(id), shape = elementFx?.look?.(id)?.v2Archetype;
      flightMoveKinds.set(id, !move ? null : PB324_BODY_NEEDS[id] === 'W' ? 'WING' : PB_GROUND_MOVE_IDS.includes(id) || FOOTED_MOVES.has(shape) ? 'GROUND'
        : move.type === 'LUNGE' || (move.type === 'NOVA' && (move.damage ?? 0) > 0) ? 'NEAR' : 'FAR');
    }
    return flightMoveKinds.get(id);
  }
  const flights = flightOn ? { player: createArenaFlightView({ moveKind: flightMoveKind }), rival: createArenaFlightView({ moveKind: flightMoveKind }) } : null;
  const flightShown = { player: null, rival: null, rivalId: null };
  function updateFlight(side, body, actor, foe, held) {
    const now = flightOn && !reducedMotion ? flights[side].update(body, foe, { time: state.time, speciesId: actor.speciesId, ready: actor.canFly, hold: held,
      seat: side === 'player' ? state.relay?.active ?? 0 : body.id, byHand: side === 'player' && state.controlMode === 'MANUAL',
      fighting: state.tournament?.status === 'FIGHT' && body.hp > 0 }) : null;
    flightShown[side] = now;
    if (side === 'rival') flightShown.rivalId = body.id;
    if (now?.told) {
      // Wings push the dust away on the way up and again on touching down.
      if (now.told !== 'FALL') elementFx?.landDust?.({ x: body.x, y: body.y, radius: now.told === 'TAKEOFF' ? 30 : 24 });
      if (now.told !== 'FALL') sound?.cue?.('wing', { pan: clamp((body.x / Math.max(1, worldWidth)) * 2 - 1, -0.6, 0.6) });
    }
    return now;
  }
  const flightRise = (id) => (id === state.player.id ? flightShown.player : id === flightShown.rivalId ? flightShown.rival : null)?.z ?? 0;
  const sideRise = (side) => flightRise(side === 'rival' ? flightShown.rivalId : state.player.id);
  /** A shot flies the straight line from the height it left to the height of the fighter it is going to. */
  function shotRise(rise, shot) {
    const foe = shot.owner === 'player' ? state.rivals.find(r => r.active !== false && r.hp > 0) : state.player;
    if (foe) rise.to = flightRise(foe.id);
    const to = rise.to ?? 0;
    if (!rise.from && !to && !rise.share) return 0;
    // Its target went down: it keeps its line.
    if (foe) {
      const gone = Math.hypot(shot.x - rise.x, shot.y - rise.y), left = Math.hypot(foe.x - shot.x, foe.y - shot.y);
      rise.share = Math.max(rise.share, gone / Math.max(1, gone + left));
    }
    return rise.from + (to - rise.from) * rise.share;
  }
  let view = null;
  // Screen px the DOM HUD covers at the top and bottom (portrait touch pad); the camera frames the bodies between them.
  // A landscape 3v3 gets the keys themselves (`controls`) and the phone's cut-out (`safeArea`), in screen px.
  let hudInsets = null, controls=null, safeArea=null;
  const floorOffset=(x,y)=>(environment?dataArenaEnvironmentFloorOffset(grid,x,y,environment.manifest):0)
    +(interactionArt&&grid.surfaceAt(x,y).startsWith("ICE")?(interactionArt.manifest.ice.floorOffsetPx??2.94):0);

  // ------------------------------------------------------------------ static harbor
  const legacyGround=!environment||environment.manifest.scope==='REPRESENTATIVE_NORTH_AND_WATER';
  if (legacyGround) { drawGround(); drawBridge(); }
  const CHUNK = 1024, bakeScale = rich ? 1 : 0.5;
  const chunks = [];
  for (let cy = 0; legacyGround && cy < worldHeight; cy += CHUNK) for (let cx = 0; cx < worldWidth; cx += CHUNK) {
    const width = Math.min(CHUNK, worldWidth - cx), height = Math.min(CHUNK, worldHeight - cy);
    const texture = PIXI.RenderTexture.create({ width, height, resolution: bakeScale });
    rollback.push(() => texture.destroy(true));
    const sprite = new PIXI.Sprite(texture);
    sprite.position.set(cx, cy);
    groundChunks.addChild(sprite);
    chunks.push({ sprite, texture, x: cx, y: cy, width, height });
  }
  function bakeGround() {
    for (const chunk of chunks) {
      stage.app.renderer.render({ container: ground, target: chunk.texture, clear: true,
        transform: new PIXI.Matrix().translate(-chunk.x, -chunk.y) });
    }
  }
  bakeGround();
  const unsubscribeRestore = stage.onContextRestored?.(() => bakeGround()) ?? (() => {});
  rollback.push(unsubscribeRestore);
  evolutionShow = createBurstEvolutionShow({ PIXI, layer: objects, reducedMotion });
  // A wider hazard shot can see beyond the playable rectangle. Tile only the
  // outer border of the loaded field, shaded to distinguish it from walkable ground.
  const outskirts = [];
  if (landscapeRelay && !MAP.bossCourt && environment?.fieldTexture) {
    const base = environment.fieldTexture, frame = base.frame;
    const rimX = Math.max(1, Math.floor(frame.width / 32)), rimY = Math.max(1, Math.floor(frame.height / 32));
    for (const h of [-1,0,1]) for (const v of [-1,0,1]) {
      if (!h && !v) continue;
      const rect = new PIXI.Rectangle(frame.x + (h > 0 ? frame.width-rimX : 0),
        frame.y + (v > 0 ? frame.height-rimY : 0), h ? rimX : frame.width, v ? rimY : frame.height);
      const texture = new PIXI.Texture({ source: base.source, frame: rect });
      const strip = new PIXI.TilingSprite({ texture, width: worldWidth, height: worldHeight });
      strip.position.set(h * worldWidth, v * worldHeight);
      strip.tileScale.set(worldWidth / frame.width, worldHeight / frame.height);
      strip.tint = 0x88838b;
      groundChunks.addChild(strip);
      outskirts.push({strip,texture,h,v});
      rollback.push(() => texture.destroy(false));
    }
  }
  if (environment?.detach) rollback.push(() => environment.detach());
  // Shallow water splashes and rings where dry ground breaks (3v3 lagoon).
  const shallow = state.gameMode === 'RELAY' && grid.terrain.includes(DATA_ARENA_TERRAIN.SHALLOW) ? (x, y) => { const c = grid.cellOf(x), r = grid.cellOf(y); return grid.inBounds(c, r) && grid.terrain[grid.index(c, r)] === DATA_ARENA_TERRAIN.SHALLOW; } : null;
  const environmentView = environment ? mountDataArenaEnvironment({ PIXI, environment, ground: groundChunks, objects, water, bridge, suppressedPropIds:new Set(grid.props.map(p=>p.id)), reducedMotion, waterAt: shallow }) : null;
  if (environmentView?.dispose) rollback.push(() => environmentView.dispose());
  const interactionView=mountDataArenaInteractionView({PIXI,grid,art:interactionArt,objects,ground:groundChunks,useHarborPatches:Boolean(environment&&MAP.stage&&!environment.manifest.cleanGround),floorOffset,propArt:environment?.propArt});
  // Speed reference for footwork and dashes: a line every four cells and edge
  // ticks every cell. The legacy harbor ground already bakes its own grid.
  if (!legacyGround && !MAP.bossCourt) {
    const step = cell * 4;
    for (let x = step; x < worldWidth; x += step) tactical.moveTo(x, 0).lineTo(x, worldHeight);
    for (let y = step; y < worldHeight; y += step) tactical.moveTo(0, y).lineTo(worldWidth, y);
    tactical.stroke({ width: 2, color: 0x9ff6ff, alpha: 0.07 });
    for (let x = 0; x <= worldWidth; x += cell) {
      const tick = Math.round(x / cell) % 4 === 0 ? 18 : 8;
      tactical.moveTo(x, 0).lineTo(x, tick).moveTo(x, worldHeight).lineTo(x, worldHeight - tick);
    }
    for (let y = 0; y <= worldHeight; y += cell) {
      const tick = Math.round(y / cell) % 4 === 0 ? 18 : 8;
      tactical.moveTo(0, y).lineTo(tick, y).moveTo(worldWidth, y).lineTo(worldWidth - tick, y);
    }
    tactical.stroke({ width: 2, color: 0x9ff6ff, alpha: 0.3 });
  }
  function drawGround() {
    const g = ground;
    g.rect(0, 0, worldWidth, worldHeight).fill({ color: 0x141c2b });
    // North yard and south pier plating, with panel seams.
    g.rect(0, standRows * cell, worldWidth, worldHeight - standRows * cell).fill({ color: 0x1a2436 });
    if (harborLayout) g.rect(0, 32 * cell, worldWidth, 8 * cell).fill({ color: 0x1b2a33 });
    else g.rect(0, 11 * cell, worldWidth, worldHeight - 11 * cell).fill({ color: 0x1b2638 });
    for (let c = 0; c <= grid.cols; c++) g.moveTo(c * cell, standRows * cell).lineTo(c * cell, worldHeight).stroke({ width: c % 4 === 0 ? 2 : 1, color: 0x26334a, alpha: c % 4 === 0 ? 0.9 : 0.45 });
    for (let r = standRows; r <= grid.rows; r++) g.moveTo(0, r * cell).lineTo(worldWidth, r * cell).stroke({ width: r % 4 === 0 ? 2 : 1, color: 0x26334a, alpha: r % 4 === 0 ? 0.9 : 0.45 });
    // Neon guide lanes: stage to the docks and to each beacon.
    const lane = (x0, y0, x1, y1) => g.moveTo(x0, y0).lineTo(x1, y1).stroke({ width: 6, color: 0x2ad8ff, alpha: 0.16 });
    if (harborLayout) {
      lane(30.5 * cell, 21 * cell, 30.5 * cell, 27.6 * cell);
      lane(4 * cell, 12 * cell, 56 * cell, 12 * cell);
      for (const [c, r] of MAP.beacons) lane((c + 0.5) * cell, 32.4 * cell, (c + 0.5) * cell, (r + 0.5) * cell);
    } else {
      // Duel arena: a centre ring and the two start marks.
      g.circle(worldWidth / 2, worldHeight / 2, 5 * cell).stroke({ width: 4, color: 0x63e3ff, alpha: 0.18 });
      for (const [c, r] of [MAP.playerSpawn, MAP.rivalSpawn]) g.circle((c + 0.5) * cell, (r + 0.5) * cell, 46).stroke({ width: 4, color: 0xffd34d, alpha: 0.35 });
    }
    // Flammable yards: oil-slick data spills with hazard edging.
    for (const [c0, r0, w, h] of MAP.flammable) {
      g.rect(c0 * cell, r0 * cell, w * cell, h * cell).fill({ color: 0x2a1d22, alpha: 0.9 });
      for (let i = 0; i < w * h; i += 3) {
        const c = c0 + (i % w), r = r0 + Math.floor(i / w);
        if (!grid.flammable[grid.index(c, r)]) continue;
        g.ellipse((c + 0.5) * cell + ((i * 13) % 17) - 8, (r + 0.5) * cell, 24, 12).fill({ color: 0x3b1f3a, alpha: 0.75 });
      }
      for (let x = c0 * cell; x < (c0 + w) * cell; x += 32) {
        g.rect(x, r0 * cell - 6, 16, 6).fill({ color: 0xffa62b, alpha: 0.7 });
        g.rect(x, (r0 + h) * cell, 16, 6).fill({ color: 0xffa62b, alpha: 0.7 });
      }
    }
    // Banks along the tide channel.
    for (const [c0, r0, w, h] of [...rectsOf(T.WATER), ...rectsOf(T.BRIDGE)]) {
      const x0 = c0 * cell, width = w * cell;
      g.rect(x0, r0 * cell - 10, width, 10).fill({ color: 0x8aa3b8 });
      g.rect(x0, (r0 + h) * cell, width, 10).fill({ color: 0x6f8799 });
      for (let x = x0; x < x0 + width; x += 48) g.rect(x, r0 * cell - 10, 24, 4).fill({ color: 0xffd23f, alpha: 0.85 });
    }
    if (harborLayout) drawStage(g);
    // Containers and pylons: solid cells drawn with a lit top and a dark front.
    const palette = [0x2f8f9d, 0xd2673a, 0x5b6b86, 0x8e5bd6];
    let k = 0;
    for (const [c0, r0, w, h, kind] of MAP.rects) {
      if (kind !== T.SOLID) continue;
      const color = palette[k++ % palette.length];
      if(grid.propAtCell(grid.index(c0,r0)))continue;
      const x = c0 * cell, y = r0 * cell, width = w * cell, height = h * cell;
      g.rect(x + 6, y + height, width - 6, 14).fill({ color: 0x000000, alpha: 0.35 });
      g.rect(x, y, width, height).fill({ color: mixColor(color, 0x000000, 0.45) });
      g.rect(x + 3, y + 3, width - 6, height - 22).fill({ color });
      for (let sxp = x + 10; sxp < x + width - 6; sxp += 14) g.rect(sxp, y + 6, 4, height - 30).fill({ color: mixColor(color, 0xffffff, 0.25), alpha: 0.6 });
      g.rect(x, y, width, height).stroke({ width: 2, color: 0x0a0f18, alpha: 0.9 });
    }
    for (const [c, r] of MAP.pylons) {
      const x = c * cell, y = r * cell;
      g.rect(x + 8, y + 8, cell - 16, cell - 8).fill({ color: 0x2b3550 }).stroke({ width: 2, color: 0x0a0f18 });
      g.circle(x + cell / 2, y + 16, 10).fill({ color: 0xff3f6c, alpha: 0.9 });
    }
    // Stands: three tiers along the north edge, VIP boxes every 12 cells.
    for (let tier = 0; tier < standRows; tier++) {
      g.rect(0, tier * cell, worldWidth, cell).fill({ color: mixColor(0x1d2236, 0x3a4466, tier / standRows) });
      g.rect(0, tier * cell + cell - 6, worldWidth, 6).fill({ color: 0x0c1020 });
    }
    for (let c = 6; c < grid.cols; c += 12) g.rect(c * cell, cell * 0.2, 3 * cell, cell * (standRows - 1.4)).fill({ color: 0x2b1f44 }).stroke({ width: 3, color: 0xffd34d, alpha: 0.6 });
    g.rect(0, standRows * cell - 8, worldWidth, 8).fill({ color: 0x63e3ff, alpha: 0.55 });
    // Entry gates: arches at the yard edges.
    for (const [c, r] of MAP.gates) {
      g.circle((c + 0.5) * cell, (r + 0.5) * cell, 34).stroke({ width: 5, color: 0xff4fb1, alpha: 0.35 });
    }
    // Beacon pads.
    for (const [c, r] of MAP.beacons) {
      g.circle((c + 0.5) * cell, (r + 0.5) * cell, DATA_ARENA_BEACON.radius).fill({ color: 0x223a3a }).stroke({ width: 3, color: 0x5affc8, alpha: 0.4 });
    }
  }
  function drawStage(g) {
    // Central stage: raised disc with an original concentric data emblem.
    const s = MAP.stage, sx = (s.col + 0.5) * cell, sy = (s.row + 0.5) * cell, sr = s.radius * cell;
    g.ellipse(sx, sy + 18, sr + 6, sr + 2).fill({ color: 0x0b111c });
    g.circle(sx, sy, sr).fill({ color: 0x24324d });
    g.circle(sx, sy, sr).stroke({ width: 6, color: 0x63e3ff, alpha: 0.75 });
    g.circle(sx, sy, sr * 0.72).stroke({ width: 3, color: 0x63e3ff, alpha: 0.35 });
    g.circle(sx, sy, sr * 0.38).fill({ color: 0x1b2740 }).stroke({ width: 4, color: 0xff7ad9, alpha: 0.55 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      g.moveTo(sx + Math.cos(a) * sr * 0.42, sy + Math.sin(a) * sr * 0.42).lineTo(sx + Math.cos(a) * sr * 0.7, sy + Math.sin(a) * sr * 0.7)
        .stroke({ width: 2, color: 0x63e3ff, alpha: 0.4 });
    }
  }
  function drawBridge() {
    for (const [c0, r0, w, h] of rectsOf(T.BRIDGE)) {
      const x = c0 * cell, y = r0 * cell - 6, width = w * cell, height = h * cell + 12;
      bridge.rect(x - 6, y, width + 12, height).fill({ color: 0x3a4a60 });
      for (let i = 0; i * 30 < height; i++) bridge.rect(x - 6, y + i * 30, width + 12, 4).fill({ color: 0x5c7290 });
      bridge.rect(x - 8, y, 6, height).fill({ color: 0xffd23f });
      bridge.rect(x + width + 2, y, 6, height).fill({ color: 0xffd23f });
    }
  }
  let bridgeLift = -1;

  // ------------------------------------------------------------------ crowd
  const fans = [];
  const hasModeledCrowd=environment?.manifest.kind==='RELAY_BATTLE'||environment?.manifest.kind==='TOURNAMENT_STONE'||Boolean(environment?.manifest.crowdFrames);
  const fanCount = Math.round((rich ? 260 : 120) * Math.min(1, worldWidth / 3840 + 0.25) * (standRows / 3));
  for (let i = 0; !hasModeledCrowd&&i < fanCount; i++) {
    const tier = i % Math.max(1, standRows), x = ((i * 7919) % 1000) / 1000 * (worldWidth - 40) + 20;
    const sprite = new PIXI.Sprite(textures.fans[i % 4]);
    sprite.anchor.set(0.5, 1);
    sprite.scale.set(1.6 + tier * 0.15);
    const baseY = tier * cell + cell - 8;
    sprite.position.set(x, baseY);
    sprite.tint = 0xffffff;
    objects.addChild(sprite);
    sprite.zIndex = baseY - 400;
    fans.push({ sprite, x, baseY, phase: (i * 2.399) % TAU });
  }
  const standLights = [];
  for (let i = 0; !hasModeledCrowd&&i < 10; i++) {
    const cone = new PIXI.Sprite(textures.lightCone);
    cone.anchor.set(0.5, 0);
    cone.blendMode = "add";
    cone.alpha = 0.12;
    cone.position.set((i + 0.5) * worldWidth / 10, Math.max(1, standRows - 1) * cell);
    cone.scale.set(2.4, 2.2);
    cone.rotation = (i % 2 ? 1 : -1) * 0.12;
    lights.addChild(cone);
    standLights.push(cone);
  }
  const crowd = { kind: null, t: 0, originX: worldWidth / 2, tint: 0xffffff, strength: 0, mood: 0 };
  function crowdReact(kind, originX = worldWidth / 2, strength = 1) {
    crowd.kind = kind; crowd.t = 0; crowd.originX = originX; crowd.tint = CROWD_TINT[kind] ?? 0xffffff; crowd.strength = strength;
  }
  function updateCrowd(dt) {
    crowd.t += dt;
    const active = crowd.kind && crowd.t < (crowd.kind === "VICTORY" ? 9 : 2.4);
    const envelope = active ? Math.max(0, 1 - crowd.t / (crowd.kind === "VICTORY" ? 9 : 2.4)) : 0;
    const visibleTop = view ? view.centerY - view.halfH - 40 : 0;
    const standsVisible = visibleTop < standRows * cell;
    for (const fan of fans) {
      const sprite = fan.sprite;
      if (!standsVisible) { sprite.visible = false; continue; }
      sprite.visible = !view || (fan.x > view.centerX - view.halfW - 30 && fan.x < view.centerX + view.halfW + 30);
      if (!sprite.visible) continue;
      let y = fan.baseY + Math.sin(elapsed * 2.1 + fan.phase) * (reducedMotion ? 0 : 1.2);
      if (active && !reducedMotion) {
        const delay = Math.abs(fan.x - crowd.originX) / 1600;
        const local = crowd.t - delay;
        if (local > 0) {
          const jump = crowd.kind === "DEFEAT" ? -4 : Math.abs(Math.sin(local * (crowd.kind === "PERFECT_DODGE" ? 12 : 8) + fan.phase)) * 9 * crowd.strength;
          y -= jump * envelope;
        }
      }
      sprite.y = y;
      sprite.tint = active && crowd.t - Math.abs(fan.x - crowd.originX) / 1600 > 0 ? mixColor(0xffffff, crowd.tint, 0.55 * envelope) : (crowd.kind === "DEFEAT" ? 0x8090a8 : 0xffffff);
    }
    for (let i = 0; i < standLights.length; i++) {
      const cone = standLights[i];
      const pulse = active ? 0.18 + 0.32 * envelope * (0.6 + 0.4 * Math.sin(elapsed * 9 + i)) : 0.1 + 0.04 * Math.sin(elapsed * 0.8 + i);
      cone.alpha = rich ? pulse : pulse * 0.6;
      cone.tint = active ? crowd.tint : 0xbfe6ff;
      if (!reducedMotion) cone.rotation = (i % 2 ? 1 : -1) * (0.12 + (active ? 0.18 * Math.sin(elapsed * 3 + i) * envelope : 0.04 * Math.sin(elapsed * 0.5 + i)));
    }
  }

  // ------------------------------------------------------------------ actors
  const actionEvents = new Map();
  const hitTimes = new Map();
  const comboBeats = new Map();
  const gradeRenderer=stage.app?.renderer;
  const gradeAuras = new Set();
  function destroyGradeAuras() {
    for (const aura of gradeAuras) aura.destroy();
    gradeAuras.clear();
  }
  rollback.push(destroyGradeAuras);
  function createActorView(role, member, body) {
    const displayScale = body.zoneBoss ? GATEKEEPER_HEIGHT / ROLE_HEIGHT[role] : landscapeRelay ? RELAY_FIELD_BODY_SCALE * (RELAY_DISPLAY_SCALE[member?.speciesId] ?? 1) : 1;
    const roleHeight = ROLE_HEIGHT[role] * displayScale;
    const container = new PIXI.Container({ label: `arena ${role}` });
    objects.addChild(container);
    const shadow = new PIXI.Sprite(textures.shadow);
    shadow.anchor.set(0.5); shadow.alpha = 0.8;
    const bundle = member?.art ? bundles.get(member.speciesId) : null;
    let sprite, controller = null, scale = 1, sequence = null, reviewedArena=null, nativeScale = 1, partial = false, onReviewed = false, reviewedSample = null;
    let dashSample = null, lastPlayback = null;
    let dashRemainder = 0;
    let lastStrike = null; // Actual contact, including the final beat after the lunge has cleared.
    // The drawn torso (Owner 2026-12-12 「每一招的位置都正確…不會有錯位」): how far above the drawn feet the body's middle
    // sits (58% down its trimmed frame, as waistPoint), eased over frames so a swinging limb does not shake it. Moves
    // land here instead of a fixed 30 px, which struck tall bodies at the shins and small ones above the head.
    let torsoLift = null, drawnHeight = null, standingScale = null;
    // Where on the floor the drawn body stands, from where the rules have it: a move's staging carries the body to its
    // target, and some attack cells hold a whole step forward inside their canvas. Shadow, ring and health bar go along
    // (Owner 2026-12-20 「血條也要跟著角色，這樣才不會看起來好像消失」). A shake or a jab does not move them.
    const stand = { x: 0, y: 0 };
    let restMiddle = null; // the drawn middle of the body at rest, unmirrored: a long tail is not a step
    if (bundle) {
      const actor = bundle.createActor({ side: "main", animation: DATA_ARENA_SEQUENCES.STAND, reducedMotion: false });
      sprite = actor.sprite; controller = actor.controller;
      reviewedArena=actor.reviewedArena??null;
      // A partial reviewed Arena set (QA handoff of a few accepted directions) keeps the native
      // body for everything it does not cover, and draws its own frames at the native world size.
      partial = reviewedArena?.partial === true;
      const height = sprite.texture.frame?.height || sprite.texture.height || 64;
      nativeScale = roleHeight / height;
      scale = reviewedArena && !partial ? roleHeight/64/4 : nativeScale;
      sequence = DATA_ARENA_SEQUENCES.STAND;
    } else {
      sprite = new PIXI.Sprite(textures.fallback[role]);
      sprite.anchor.set(0.5, 0.9);
      scale = roleHeight / 96;
    }
    sprite.scale.set(scale);
    const actorPartnerId = member?.partnerId ?? RELAY_ROSTER.find(p => p.speciesId === member?.speciesId)?.id;
    const relayProfile = RELAY_ACTION_PROFILES[actorPartnerId];
    let attackAnimation = bundle?.runtime.sides.main.animations.find(a => a.id === DATA_ARENA_SEQUENCES.ATTACK);
    let currentPlacement = null;
    const action = createDataArenaCharacterAction({
      animation: bundle?.runtime.sides.main.animations.find(a => a.id === DATA_ARENA_SEQUENCES.ATTACK),
      tickRateHz: bundle?.runtime.timing?.tickRateHz ?? 60, reducedMotion
    });
    let actionRequest = null, actionElapsed = 0, motion = null;
    let showAction = null, showOffset = null; // the move whose show this body is acting out, and where that has put it
    // A hard knockback lifts the body in a short arc (2026-11-27 blind review: "a short knockback arc").
    let knockPeak = 0, knockStart = -1;
    let hurtSeen = 0, drawnAt = -9, jolt = { at: -9, far: 0 }, landedHardAt = -9;
    // The staged move this body is acting out (PB_MOVE_BY_MOVE_20261127).
    let stage = { id: null }, glide = { time: -1, x: Infinity, y: Infinity };
    shadow.scale.set((roleHeight / 64) * 0.9, (roleHeight / 64) * 0.75);
    // Pure arcade fighting-game white hit-flash overlay (PixiJS tint=0xffffff is normal color, NOT white!)
    const flashSprite = new PIXI.Sprite(sprite.texture);
    flashSprite.anchor.copyFrom(sprite.anchor);
    flashSprite.blendMode = "add";
    flashSprite.tint = 0xffffff;
    flashSprite.visible = false;
    let shell = null; // the edge of an armoured charge
    container.addChild(shadow, sprite, flashSprite);
    const edge=body.zoneBoss && createTierEdge(PIXI,container,sprite,state.relay.boss.tier,reducedMotion);
    if(edge) gradeAuras.add(edge);
    let wingSprite = null, wingMask = null;
    function syncSteelWing(strength, facing) {
      if (strength <= 0) {
        if (wingSprite) wingSprite.visible = false;
        return;
      }
      if (!wingSprite) {
        wingSprite = new PIXI.Sprite(sprite.texture);
        wingMask = new PIXI.Graphics();
        const grade = new PIXI.ColorMatrixFilter();
        grade.matrix = [0.40,0.72,0.16,0,0.03, 0.43,0.78,0.17,0,0.04, 0.47,0.82,0.19,0,0.06, 0,0,0,1,0];
        wingSprite.filters = [grade];
        container.addChildAt(wingSprite, container.getChildIndex(flashSprite));
        container.addChild(wingMask);
        wingSprite.mask = wingMask;
        wingSprite.once("destroyed", () => grade.destroy());
      }
      wingSprite.visible = true;
      wingSprite.texture = sprite.texture;
      wingSprite.anchor.copyFrom(sprite.anchor);
      wingSprite.alpha = strength * sprite.alpha;
      for (const part of [wingSprite, wingMask]) {
        part.position.copyFrom(sprite.position);
        part.scale.copyFrom(sprite.scale);
        part.rotation = sprite.rotation;
      }
      const tex = sprite.texture, trim = tex.trim ?? tex.orig;
      const cx = trim.x + trim.width * 0.5 - sprite.anchor.x * tex.orig.width;
      const top = trim.y - sprite.anchor.y * tex.orig.height;
      const rear = -Math.sign(facing * sprite.scale.x || 1) * trim.width;
      wingMask.clear().poly([cx-rear*0.13,top+trim.height*0.42, cx+rear*0.22,top+trim.height*0.12,
        cx+rear*0.49,top+trim.height*0.12, cx+rear*0.45,top+trim.height*0.48,
        cx+rear*0.07,top+trim.height*0.72, cx-rear*0.15,top+trim.height*0.65]).fill(0xffffff);
    }

    // Grade aura (Owner 2026-12-01): a faint glow behind the player's own S (gold) or UR (rainbow) partner.
    let auraGrade = null;
    // RIVAL_LOOK_20261224: another player's partner wears its own look; an AI rival has none to show.
    const rivalLook = role === 'PLAYER' ? null : rivalLookOf(body) ?? null;
    if (role === 'PLAYER') { try { auraGrade = gradeOf(member?.partnerId ?? partnerId) ?? null; } catch { auraGrade = null; } }
    else auraGrade = lookAura(rivalLook);
    const gradeAura = gradeAuraLook(auraGrade) ? createPixiGradeAura(PIXI, container, {label: 'arena grade look', renderer: gradeRenderer}) : null;
    // The ring goes under the body, the foil (an additive copy of the frame) over it.
    if (gradeAura) {
      gradeAuras.add(gradeAura);
      container.setChildIndex(gradeAura.ring, container.getChildIndex(sprite));
    }
    // A slim follow bar under a rival's feet; its named bar lives in the HUD strip (Owner 2026-11-02).
    const healthGfx = landscapeRelay || role === "PLAYER" || role === "MATE" ? null : new PIXI.Graphics();
    if (healthGfx) container.addChild(healthGfx);
    const fiveStar=(role==='PLAYER' ? starOf(body.partnerId??member?.partnerId??partnerId) : (rivalLook?.star??body.star??member?.star))===5;
    const light=fiveStar?starLights.add(container,container.getChildIndex(sprite)):null;
    const sparks=fiveStar?createStarSparks(PIXI,container):null;
    let starAge=0;
    let healthShown = -1, flightZ = 0, flightBob = 0;
    const ringGfx = role === "PLAYER" ? new PIXI.Graphics() : null;
    if (ringGfx) container.addChildAt(ringGfx, 1);
    return {
      destroy() {
        if (gradeAuras.delete(gradeAura)) gradeAura.destroy();
        if (gradeAuras.delete(edge)) edge.destroy();
        sparks?.destroy();
        container.destroy({ children: true });
      },
      fiveStar, role, roleHeight, speciesId: member?.speciesId, canFly: Boolean(reviewedArena?.canFly), container, sprite, flashSprite, shadow, ringGfx, healthGfx, scale, controller, hasArt: Boolean(bundle),
      warmFinish(renderer) {
        bundle?.warmArenaClips?.(renderer,body.zoneBoss
          ? ['hurt','melee','special','faint','ko','down']
          : ['move','idle','melee','ranged','win',...(flightOn&&wingedPartner(member?.speciesId)?['charge','special']:[])]);
        if(!body.zoneBoss && relayProfile?.basic) originalFx?.prewarm([relayProfile.basic]);
      },
      resetAction(){dashSample=null;dashRemainder=0;starAge=0;action.clear();reviewedArena?.reset();actionRequest=null;lastStrike=null;stage={id:null};},
      setHealth(share) {
        if (body.zoneBoss || !healthGfx) return;
        const shown = Math.round(Math.max(0, Math.min(1, share)) * 40) / 40;
        if (shown === healthShown) return;
        healthShown = shown;
        healthGfx.clear();
        // 3v3 trial (Owner 2026-11-30: the long rival bar at the top goes, the bar on the body carries the HP): a
        // larger ink-rimmed gauge under the feet, red with a light top edge.
        if (shown > 0 && state.relayRules === 'pb') healthGfx.roundRect(-36, 8, 72, 13, 6.5).fill({ color: 0x14141f, alpha: 0.94 })
          .roundRect(-33, 11, 66 * shown, 7, 3.5).fill(0xff4d5e).rect(-31, 11, Math.max(0, 62 * shown), 2).fill({ color: 0xffffff, alpha: 0.35 });
        else if (shown > 0) healthGfx.rect(-25, 10, 50, 7).fill({ color: 0x05060d, alpha: 0.78 }).rect(-24, 11, 48 * shown, 5).fill(0xff4a6a);
      },
      // Where this body's move is drawn leaving it: explicit authored release.point first, then per-species muzzle/weapon/mouth anchor, then generic reviewed chest fallback.
      releasePoint(angle,event=null){
        if(reviewedArena){
          const shoots=state.relayRules!=='pb'||showsShooting(event,{body,time:state.time,speciesId:member?.speciesId,stagedCue:event?.moveId?pbActorBody(event.moveId):null,reducedMotion,shown:reviewedSample?.action});
          const source=shoots?drawnShotSocket(reviewedArena,angle,event)??reviewedArena.castAttachment?.(event):null;
          if(source?.geometry && Array.isArray(source.release?.point)){
            const g=source.geometry,scale=reviewedArenaGeometryScale(g,roleHeight,{partial,nativeScale});
            return reviewedReleasePoint({x:container.position.x,y:container.position.y-flightZ-flightBob,angle,roleHeight:roleHeight,
              release:source.release,scaleX:scale*(source.mirrorX?-1:1),scaleY:scale,groundShift:g.groundShift??0,density:g.scale});
          }
          if(!(partial&&!onReviewed) && Array.isArray(motion?.release?.point)){
            const g=motion?.geometry;
            return reviewedReleasePoint({x:container.position.x+sprite.x,y:container.position.y+sprite.y,angle,roleHeight:roleHeight,
              release:motion?.release,scaleX:sprite.scale.x,scaleY:sprite.scale.y,groundShift:g?.groundShift??0,density:g?.scale??1});
          }
        }
        const direction = reviewedSample?.direction ?? motion?.direction ?? null;
        const pt = projectSpeciesLaunchPoint(member?.speciesId, { sprite, container, angle, event, direction, facing: body.facing });
        if (pt) return pt;
        if (reviewedArena && !(partial && !onReviewed)) {
          const g = motion?.geometry;
          return reviewedReleasePoint({ x: container.position.x + sprite.x, y: container.position.y + sprite.y, angle, roleHeight,
            release: motion?.release, scaleX: sprite.scale.x, scaleY: sprite.scale.y, groundShift: g?.groundShift ?? 0, density: g?.scale ?? 1 });
        }
        return null;
      },
      launchMuzzles(moveId=null){
        const direction = reviewedSample?.direction ?? motion?.direction ?? null;
        return projectSpeciesSalvoMuzzles(member?.speciesId, { sprite, container, moveId, direction, facing: body.facing });
      },
      /** The body as light: laid over the picture of this frame. */
      whiten(share) {
        flashSprite.visible = share > 0 && sprite.visible;
        if (!flashSprite.visible) return;
        flashSprite.texture = sprite.texture; flashSprite.anchor.copyFrom(sprite.anchor); flashSprite.position.copyFrom(sprite.position);
        flashSprite.scale.copyFrom(sprite.scale); flashSprite.rotation = sprite.rotation; flashSprite.alpha = share;
      },
      /** A golden edge round the body while its charge has armour. */
      armour(on, pulse = 0) {
        if (!on) { if (shell) shell.visible = false; return; }
        if (!shell) {
          shell = new PIXI.Container();
          for (let i = 0; i < 4; i++) { const part = new PIXI.Sprite(sprite.texture); part.blendMode = "add"; part.tint = 0xffc22e; shell.addChild(part); }
          container.addChildAt(shell, container.getChildIndex(sprite));
        }
        shell.visible = sprite.visible; shell.alpha = .75 + .25 * pulse;
        const wide = 3 + pulse;
        shell.children.forEach((part, i) => {
          part.texture = sprite.texture; part.anchor.copyFrom(sprite.anchor); part.scale.copyFrom(sprite.scale); part.rotation = sprite.rotation;
          part.position.set(sprite.x + [wide, -wide, 0, 0][i], sprite.y + [0, 0, wide, -wide][i]);
        });
      },
      setSequence(id, request = null) {
        if (!controller || (sequence === id && actionRequest === request)) return;
        try { controller.setAnimation(id); sequence = id; actionRequest = request; actionElapsed = 0; } catch { /* a missing raw sequence keeps the current pose */ }
      },
      update(dtMs, { x, y, facing, flash = 0, alpha = 1, lift = 0, seq = DATA_ARENA_SEQUENCES.STAND, sink = 0, flight = null }) {
        flightZ = flight?.z ?? 0;
        lift = Math.max(lift, flightZ + flightBob);
        // Between two steps of a slowed fight; a jump to another place is not drawn as a way.
        if (glide.time !== state.time) { const far = Math.hypot(x - glide.x, y - glide.y) > 70; glide = { time: state.time, x, y, px: far ? x : glide.x, py: far ? y : glide.y }; }
        const behind = state.relay?.clock?.behind ?? 0;
        if (behind > 0) { x += (glide.px - x) * behind; y += (glide.py - y) * behind; }
        const pin = contactHolds.get(body.id);
        if (pin && !body.zoneBoss) {
          const age = elapsed - pin.start;
          const u = clamp((age - pin.hold) / pin.release, 0, 1);
          const blend = u * u * (3 - 2 * u);
          x = pin.x + (x - pin.x) * blend;
          y = pin.y + (y - pin.y) * blend;
          if (u >= 1 || body.hp <= 0) contactHolds.delete(body.id);
        }
        container.position.set(x, y - floorOffset(x,y));
        container.zIndex = y;
        if(light){
          light.visible=!body.burrowed&&body.hp>0;
          positionStarLight(light,sprite.x,-lift-roleHeight*.48,roleHeight*.88,roleHeight,gradeAuraId(auraGrade)==='UR'||gradeAuraId(body.grade)==='UR',starAge,reducedMotion||!rich);
          starAge+=dtMs/1000;
          sparks.sync(light.visible?{x:sprite.x,y:-lift,width:roleHeight*.8,height:roleHeight}:null,starAge,{still:reducedMotion,few:!rich});
        }
        if (body.burrowed) {
          dashSample = null; dashRemainder = 0;
          sprite.visible = false;
          flashSprite.visible = false;
          if (wingSprite) wingSprite.visible = false;
          shadow.visible = false;
          if (healthGfx) healthGfx.visible = false;
          return;
        }
        sprite.visible = true;
        shadow.visible = true;
        if (healthGfx) healthGfx.visible = true;
        const syncFlash = (show, a = 0.9) => {
          flashSprite.visible = Boolean(show);
          if (!show) return;
          flashSprite.texture = sprite.texture;
          flashSprite.anchor.copyFrom(sprite.anchor);
          flashSprite.position.copyFrom(sprite.position);
          flashSprite.scale.copyFrom(sprite.scale);
          flashSprite.rotation = sprite.rotation;
          flashSprite.alpha = a;
        };
        // PB-Ranked Fighting-Game Hit-Stop: lock fighter pose while the struck defender violently buzzes & flashes solid white!
        if (hitStop > 0 && state.relayRules !== 'pb') {
          if (flash > 0 && !reducedMotion) {
            const buzz = Math.sin(elapsed * 210) * (hitStop > 0.08 ? 6.5 : 4.2);
            sprite.x = buzz;
            sprite.tint = 0xffffff;
            syncFlash(true, 0.94);
          } else {
            syncFlash(false);
          }
          return;
        }
        const event = actionEvents.get(body.id);
        const interrupted = event?.type === 'CAST_INTERRUPTED';
        if (interrupted && stage.id === event.actionId) stage = { id: null };
        if (body.hp <= 0) { action.clear(); actionEvents.delete(body.id); }
        else if (event && (event.type === 'CAST_RELEASE' || body.cast?.actionId === event.actionId)) action.observe(event);
        else if (event) { action.clear(); if (!interrupted) actionEvents.delete(body.id); }
        else action.clear();
        if(state.gameMode === 'RELAY')attackAnimation=bundle?.runtime.sides.main.animations.find(a=>a.id===relaySequence(actorPartnerId,body.action?.moveId));
        motion = interrupted || [DATA_ARENA_SEQUENCES.HIT, DATA_ARENA_SEQUENCES.DOWN, DATA_ARENA_SEQUENCES.WIN].includes(seq) ? null
          : state.gameMode === 'RELAY' ? sampleDataArenaRelayAction({ animation: attackAnimation, action: body.action, time: state.time,
              tickRateHz: bundle?.runtime.timing?.tickRateHz ?? 60, releaseSlot: relayProfile?.releaseSlot ?? 1, reducedMotion }) : action.sample(state.time);
        this.setSequence(motion?.sequenceId ?? seq, motion?.id ?? null);
        let pbChoreo = null;
        let nativeDraw = !reviewedArena;
        if(reviewedArena){
          // 3v3 trial: the move names its pose (melee / ranged / special) and a beam holds the firing key.
          if(event){
            // The fighter acts the move out with its own clips (Owner 2026-11-30: character animation plays together with move VFX):
            // staged moves take the reference-frame plan and may override clips via `pose: { windup, release, holdKey }`.
            const stagedCue=event.moveId?pbActorBody(event.moveId):null;
            const refPlan=event.moveId&&(stagedCue||state.relayRules==='pb')?ownSpecialPlan(event.moveId)??relayAnimPlan(event.moveId,event.type==='ULT_CAST'||event.ultimate===true):null;
            const plan=refPlan&&stagedCue?.pose?{...refPlan,...stagedCue.pose}:refPlan;
            // A charge loop only reads when the windup is long enough to see it (>= 0.2 s); shorter windups keep the clip's own lead-in.
            if (holdsIdle(event.moveId, stagedCue) && event.type !== 'CAST_INTERRUPTED') {
              reviewedArena.observe({type:'CAST_INTERRUPTED',actionId:event.actionId});
            } else reviewedArena.observe(plan?{...event,pose:standingRelease(event.moveId,plan.release),windupPose:(event.windup??0)>=0.2?plan.windup:null}:event);
          }
          // 3v3 trial: every landed strike of a claw combo swings again from the release key.
          const beat = comboBeats.get(body.id);
          if (beat && beat !== lastStrike) {
            reviewedArena.restrike?.(beat.t, beat.actionId);
            lastStrike = beat;
          }
          const recovery = stage.cue?.combo?.recoverAfter;
          if (recovery && beat?.final && beat.actionId === stage.id && !stage.recovered && state.time - beat.t >= recovery) {
            // Release the reviewed attack clip as the fighter pulls the fist back.
            reviewedArena.observe({ type: 'CAST_INTERRUPTED', actionId: beat.actionId });
            stage.recovered = true;
          }
          const boss = body.zoneBoss ? state.relay.boss : null;
          const tide = boss && MAP.battleFieldId==='field_zb02_01';
          const lava = boss && MAP.battleFieldId==='field_zb03_01';
          const oath = boss && MAP.battleFieldId===oathField;
          const spear = boss && MAP.battleFieldId===spearField;
          const lamp = boss && MAP.battleFieldId===lampField;
          const pose = boss && !lamp && !tide && !lava && !oath && !spear ? bossPose(reviewedArena,boss,state.time) : null;
          // A unit heading selects an octant without crossing playback's
          // 2 px/s walk threshold. Cast, explicit aim and motion still win.
          const other=boss ? state.player : state.rivals[0];
          const idle=MAP.bossCourt && other && (boss || body===state.player) &&
            !body.cast && !body.lunge && Math.hypot(body.vx??0,body.vy??0)<2;
          const aim = boss?.warning?.aim ?? (idle ? (!boss && aimGuide ? aimGuide.angle :
            Math.atan2(other.y-body.y,other.x-body.x)) : null);
          const vx=aim!=null?Math.cos(aim):body.vx??0,vy=aim!=null?Math.sin(aim):body.vy??0;
          const gestureAction = body.action;
          const turn = boss || aim!=null ? null : pbStandingAim(gestureAction,vx,vy);
          const clapInterval = gestureAction && pbMoveBody(gestureAction.moveId)?.clapInterval;
          let frontGesture = null;
          if (clapInterval && !interrupted) {
            const age = state.time - gestureAction.startedAt;
            if (age >= 0.075 && age < gestureAction.windup + 0.44) {
              const active = age < gestureAction.windup && age < 0.075 + 4 * clapInterval;
              const cycle = (age - 0.075) / clapInterval;
              frontGesture = {actionId:gestureAction.id, pose:active?'melee':'move',
                phase:active && !reducedMotion ? Math.sin(Math.PI * (cycle % 1)) ** 2 : 0};
            }
          }
          // Face the viewer, present the forelimb, then draw it back twice on the fighter's own frames.
          const beckon = stage.cue?.beckon;
          if (beckon && stage.endAt != null && !interrupted && !reducedMotion &&
              (!gestureAction || gestureAction.id === stage.id) && Math.hypot(vx, vy) < 1) {
            const age = sinceBlow(stage, state.time);
            const callsEnd = beckon.pointTime + beckon.cycle * beckon.calls;
            if (age >= 0 && age < callsEnd + beckon.settle) {
              const calling = age >= beckon.pointTime && age < callsEnd;
              const phase = calling ? (1 + Math.cos((age - beckon.pointTime) / beckon.cycle * TAU)) / 2
                : age < beckon.pointTime ? Math.min(1, age / 0.12) : 1 - (age - callsEnd) / beckon.settle;
              frontGesture = { actionId: stage.id, pose: 'melee', phase };
            }
          }
          if (body.lunge?.combo && stage.cue?.combo?.carryPose && !interrupted && !reducedMotion) {
            frontGesture = { actionId:stage.id, pose:'move', phase:.18, direction:reviewedDirection(Math.cos(stage.angle),Math.sin(stage.angle)) };
          }
          const aimGesture = stage.cue?.aimGesture;
          if (aimGesture && stage.endAt != null && !interrupted && !reducedMotion &&
              (!gestureAction || gestureAction.id === stage.id) && Math.hypot(vx, vy) < 1) {
            const age = sinceBlow(stage, state.time);
            if (age >= 0 && age < aimGesture.end) {
              const phase = age < aimGesture.holdUntil ? Math.min(age / aimGesture.reach, 1)
                : (aimGesture.end - age) / (aimGesture.end - aimGesture.holdUntil);
              frontGesture = { actionId: stage.id, pose: aimGesture.pose, phase: aimGesture.phase ?? phase,
                direction: aimGesture.direction ?? reviewedDirection(Math.cos(stage.angle), Math.sin(stage.angle)) };
            }
          }
          const conquest=lamp ? lampGesture(boss,body,state.time,reducedMotion)
            : spear ? spearGesture(boss,state.tournament?.status==='INTRO',state.time,aim??Math.atan2(vy,vx),reducedMotion)
            : oath ? oathGesture(boss,state.tournament?.status==='INTRO',reducedMotion)
            : boss && conquestGesture(boss,MAP.battleFieldId,state.tournament?.status==='INTRO',
            state.time,aim??Math.atan2(vy,vx),reducedMotion);
          const ending=boss?.action==='DOWN';
          const seconds=ending ? boss.age/fallRate : 0;
          const bow=ending && !lamp && !oath ? {
            angle:boss.face??Math.PI/2,
            pose:seconds<.36?'hurt':seconds<(spear?1.36:lava?1.32:tide?1.06:1.21)?(spear?'special':tide||lava?'melee':'special'):'faint',
            phase:seconds<.36?1:spear?.78-.58*clamp(seconds-.36,0,1):lava?.36:tide?.54:.57
          } : null;
          const sweep=bow || conquest || boss && ultimateGesture(boss,MAP.battleFieldId);
          if(sweep || tide || lava) {
            const gesture=sweep || (tide?tideGesture(boss,aim):lavaGesture(boss,aim??Math.atan2(vy,vx)));
            if(gesture) frontGesture={...gesture,actionId:boss.serial,
              direction:reviewedDirection(Math.cos(gesture.angle),Math.sin(gesture.angle))};
          }
          // The existing up-facing idle / walk keys give the partner
          // one breath looking towards the fallen boss, then settle.
          if(body===state.player && bossArt && state.relay.boss.action==='DOWN' && body.hp>0) {
            const fall=state.relay.boss;
            const breath=clamp((fall.age/fallRate-1.03)/.98,0,1);
            frontGesture={actionId:fall.serial,pose:'idle',direction:reviewedDirection(other.x-body.x,other.y-body.y),
              phase:reducedMotion ? 0 : Math.sin(Math.PI*breath)**2};
          }
          // 326-Move x 192-Partner Sprite-Action Choreography (Owner 2026-12-23):
          // Synchronizes every partner's 8-dir hand-drawn clips (charge/melee/ranged/special)
          // 1:1 with combat beats via frontGesture, matching the Chapter Boss polish without
          // overriding bosses or bespoke hand-authored gestures (clap/beckon/carry/aim).
          if (!boss && !frontGesture && !interrupted && state.gameMode === 'RELAY' && state.relayRules === 'pb'
              && body.hp > 0 && seq !== DATA_ARENA_SEQUENCES.HIT && seq !== DATA_ARENA_SEQUENCES.DOWN && seq !== DATA_ARENA_SEQUENCES.WIN
              && (showAction = actionToFinish(body, showAction, { speed: Math.hypot(vx, vy) }))) {
            pbChoreo = samplePbMoveChoreography({
              tailPaced: tailPaced(state),
              action: showAction,
              body,
              time: state.time,
              speciesId: member?.speciesId,
              stagedCue: pbActorBody(showAction.moveId),
              comboBeat: comboBeats.get(body.id) ?? null,
              reducedMotion
            });
            if (pbChoreo?.frontGesture) frontGesture = pbChoreo.frontGesture;
            if (!pbChoreo && !body.action) showAction = null;
          } else showAction = null;
          // A body that a move carries round its foe, past it or once about itself is drawn from the side it is seen from by now
          // (Owner 2026-12-29). The pose code below names that way each frame; the drawing follows it one frame later.
          const bodyTurn = !boss && !interrupted && !reducedMotion && Number.isFinite(stage.turn) && (!body.action || body.action.id === stage.id) ? stage.turn : null;
          stage.turn = null;
          // Hold the original hurt and kneeling cels before handing off to
          // the terminal faint clip. This is a playback input only.
          const playbackInput={frontGesture,turn:bodyTurn,flight:flight && flight.phase!=='GROUND' ? flight : null,time:state.time,hp:ending || boss?.action==='TRANSFORM'?1:seq===DATA_ARENA_SEQUENCES.DOWN?0:body.hp,
            vx:turn?.x??vx,vy:turn?.y??vy,facing,hit:!((sweep || tide || lava) && frontGesture) && seq===DATA_ARENA_SEQUENCES.HIT,
            completeMove:state.relayRules==='pb', hitTime:(sweep || tide || lava) && frontGesture ? null : hitTimes.get(body.id),
            sustainActionId:body.lunge?.actionId ?? (event?.type === 'CAST_RELEASE' &&
              state.projectiles.some(p => p.actionId === event.actionId && !p.dead) ? event.actionId : null),
              attack:!boss && seq===DATA_ARENA_SEQUENCES.ATTACK && !pbMoveBody(body.action?.moveId ?? event?.moveId)?.stationaryPose,castId:pose??body.cast?.actionId??null,sourceCastId:body.action?.id??null,angle:body.cast?.angle??null,
            moveRate:reviewedMoveRate(vx,vy),victory:seq===DATA_ARENA_SEQUENCES.WIN,
            hold:(state.relayRules==='pb'&&(Boolean(body.beam)||Boolean(inDuel(body.action?.id))))||Boolean(stage.cue?.pose?.holdKey&&stage.endAt!=null&&sinceBlow(stage, state.time)<stage.cue.pose.holdKey&&Math.hypot(vx,vy)<1)}; // a partner that walks off lets the pose go
          if (body.zoneBoss && standingScale==null) {
            const standing=reviewedArena.sample({...playbackInput,hp:1,frontGesture:{pose:'idle',phase:0,direction:reviewedDirection(0,1),actionId:-1}});
            if (standing && !standing.missing) {
              applyReviewedArenaPoseScale(sprite,standing,roleHeight,0);
              const h=(sprite.texture.trim??sprite.texture.orig).height*Math.abs(sprite.scale.y);
              if (h>0) standingScale=GATEKEEPER_HEIGHT/h;
            }
          }
          lastPlayback=playbackInput;
          let sample=reviewedArena.sample(playbackInput);
          if (idle && sample?.missing && !partial) {
            // A replacement-only atlas may have no native cells. Hold the
            // nearest available reviewed direction instead of a stale cast.
            for (const turn of [1,-1,2,-2,3,-3,4]) {
              const a=aim+turn*Math.PI/4;
              sample=reviewedArena.sample({...playbackInput,vx:Math.cos(a),vy:Math.sin(a)});
              if(sample?.geometry) break;
            }
          }
          reviewedSample=sample;
          stage.turned = bodyTurn !== null && Boolean(sample?.assetId) && ['FRONT_GESTURE', 'WINDUP', 'RELEASE'].includes(sample.phase)
            && sample.direction === reviewedDirection(Math.cos(bodyTurn), Math.sin(bodyTurn));
          if (flight) {
            // The body rises on the down-beat of its wings; the ring, the shadow and the fight stay where they are.
            const swing = sample?.beat == null ? 0 : -Math.cos(sample.beat * TAU) * (wingedPartner(member?.speciesId)?.style.bob ?? 0);
            const next = flightBob + (swing - flightBob) * Math.min(1, dtMs / 1000 * 18);
            if (flightZ > 0 && lift <= flightZ + Math.abs(flightBob) + .01) lift += next - flightBob;
            flightBob = next;
          } else flightBob = 0;
          if(partial&&!sample?.geometry){
            // Not covered by the partial set (missing clip or a native fallback): the native sequence, restarted cleanly.
            nativeDraw=true; scale=nativeScale;
            if(onReviewed){onReviewed=false;controller.resumeNative?.();sequence=null;this.setSequence(motion?.sequenceId ?? seq, motion?.id ?? null);}
          } else if(partial){
            // Covered: the reviewed frame at the native world size (native cells are density 4).
            onReviewed=true; motion=sample;
            scale=reviewedArenaGeometryScale(sample.geometry,roleHeight,{partial,nativeScale});
            sprite.scale.set(scale*(sample.mirrorX?-1:1),scale*(1-sink*.5));
          } else {
          motion=sample;
            scale=applyReviewedArenaPoseScale(sprite,sample,roleHeight,sink);
          // A standing body breathes on its held first walk frame (phase spread per body).
          if(!reducedMotion&&sample?.action==='move'&&Math.hypot(vx,vy)<2)sprite.scale.y*=reviewedIdleBreath(elapsed,(body.id??0)*0.37);
          }
        }
        if (nativeDraw && controller && motion) {
          const deltaMS = Math.max(0, motion.elapsedMs - actionElapsed);
          if (deltaMS > 0) controller.update({ deltaMS });
          actionElapsed = motion.elapsedMs;
        } else if (nativeDraw && controller && dtMs > 0) controller.update({ deltaMS: dtMs });
        // Art faces left; mirror for rightward facing.
        const snapshot=controller?.getSnapshot();
        const frame=bundle?.runtime.sides.main.animations.find(a=>a.id===sequence)?.frames[snapshot?.sourceFrameIndex ?? 0];
        // Reviewed artwork keeps its own canvas and pivot; relay slot packing applies to native cells only.
        currentPlacement=nativeDraw&&state.gameMode==='RELAY'&&bundle ? dataArenaRelaySlotPlacement(frame,bundle.runtime.geometry,bundle.runtime.artProfile) : null;
        if(currentPlacement)sprite.anchor.set(currentPlacement.anchor.x,currentPlacement.anchor.y);
        const cellScale=currentPlacement ? scale*(bundle.runtime.artProfile?.scale??1)/currentPlacement.packingScale : scale;
        if(nativeDraw)sprite.scale.set(cellScale * (facing > 0 ? -1 : 1), cellScale * (1 - sink * 0.5));
        // The spotlight is optical. Keep the authored frame size and facing while camera focus changes.
        if (body.zoneBoss) {
          // Measure the first standing cel only. Keep that scale throughout
          // the clip so an extended arm never makes the rest of the body shrink.
          const h = (sprite.texture.trim ?? sprite.texture.orig).height * Math.abs(sprite.scale.y);
          if (standingScale == null && h>0) standingScale = GATEKEEPER_HEIGHT/h;
          sprite.scale.x *= standingScale ?? 1;
          sprite.scale.y *= standingScale ?? 1;
        }
        const stageScaleX = sprite.scale.x, stageScaleY = sprite.scale.y;
        sprite.y = -lift + sink * 30;
        sprite.x = 0;
        if(!nativeDraw&&seq===DATA_ARENA_SEQUENCES.WIN&&!reducedMotion)sprite.y-=reviewedWinHop(elapsed);
        if(currentPlacement){sprite.x+=(facing>0?-1:1)*currentPlacement.offset[0]*cellScale;sprite.y+=currentPlacement.offset[1]*cellScale;}
        // A blow knocks the body once along its own way and it comes back (Owner 2026-12-29: fighters trembled for as long as they
        // were staggered). The blows after it in the same string knock less; the stagger itself is told by the drawn hurt pose.
        const hurtLeft = body.hurtTimer ?? 0;
        if (elapsed - drawnAt > 0.1) hurtSeen = hurtLeft; // just come into view: that blow was not seen on this one
        drawnAt = elapsed;
        if (hurtLeft > hurtSeen + 0.04) { jolt = { at: elapsed, far: elapsed - jolt.at < 0.45 ? 2.4 : 6 }; }
        hurtSeen = hurtLeft;
        const joltAge = elapsed - jolt.at;
        if (joltAge < 0.16 && !reducedMotion && !(body.zoneBoss && body.hp<=0)) {
          const knock = jolt.far * Math.exp(-joltAge * 20) * Math.cos(joltAge * 34);
          sprite.x += (body.hitDirX ?? -(facing || 1)) * knock;
          sprite.y += (body.hitDirY ?? 0) * knock * 0.6;
        }
        const knockSpeed = Math.hypot(body.kbx ?? 0, body.kby ?? 0);
        if (knockSpeed > 90 && !reducedMotion && frameCount % 2 === 0) {
          addSkidMark(x, y, body.kbx, body.kby);
        }
        if (knockSpeed > knockPeak + 60) { knockPeak = knockSpeed; knockStart = state.time; }
        else if (knockSpeed < 20) knockPeak = 0;
        const knockAge = state.time - knockStart;
        const knockHop = !reducedMotion && state.gameMode === 'RELAY' && knockPeak > 150 && knockAge >= 0 && knockAge < 0.3
          ? Math.sin(Math.PI * knockAge / 0.3) * Math.min(18, knockPeak * 0.05) : 0;
        sprite.y -= knockHop;
        // Wave 8.1 PB-Rank Character Sprite Motion Engine:
        // Drives ALL 8 PB Ranked sprite-body cues in true 360° / 8-direction vectors
        // (breathe, squash-stretch, tilt, jump/aerial Z-hop, dash/lunge thrust, afterimage, self-recoil, vanish)!
        if (!reducedMotion && !motion && Math.hypot(body.vx ?? 0, body.vy ?? 0) < 4) {
          // Subtle PB-Rank standing idle breathe: 1 + 0.022 * sin(t * 7.5)
          sprite.scale.y *= 1 + 0.022 * Math.sin(elapsed * 7.5 + (body.id ?? 0) * 0.7);
        }
        let actionTilt = 0;
        let actionHop = 0;
        let actionAlphaMult = 1;
        let scriptTint = null;
        let windupSheen = 0, silverWing = 0;
        // 2026-11-27 blind review: an authored source pose still moves its body (pull back, hurl,
        // chop); only its squash and lean are halved so the drawn pose keeps its shape.
        // A move staged one at a time (PB_MOVE_BY_MOVE_20261127) acts with its own body cues below instead.
        const staged = body.action?.moveId ? pbActorBody(body.action.moveId) : null;
        if (body._clones) for (const c of body._clones) c.visible = false;
        // A show that is broken off (struck, or walking off) leaves the body beside its place: it slides back, it does not jump.
        if (pbChoreo?.show && pbChoreo.motion) showOffset = { dx: pbChoreo.motion.dx, dy: pbChoreo.motion.dy - (pbChoreo.motion.lift ?? 0), time: state.time };
        else if (showOffset) {
          const q = clamp((state.time - showOffset.time) / 0.14, 0, 1), left = 1 - q * q * (3 - 2 * q);
          if (left <= 0 || reducedMotion || body.hp <= 0) showOffset = null; else { sprite.x += showOffset.dx * left; sprite.y += showOffset.dy * left; }
        }
        if (pbChoreo?.motion && !reducedMotion) {
          const cm = pbChoreo.motion;
          if (pbChoreo.show || (!staged?.skyDrop && !contactHolds.has(body.id))) {
            sprite.x += cm.dx;
            sprite.y += cm.dy;
            if (cm.lift) { actionHop += cm.lift; sprite.y -= cm.lift; } // below zero where the show stays lower than the arena's own leap
          }
          sprite.scale.x *= cm.scaleX;
          sprite.scale.y *= cm.scaleY;
          actionTilt += cm.tilt;
          actionAlphaMult *= cm.alpha ?? 1;
        }
        if (motion && !reducedMotion && !staged && !pbChoreo) {
          const authoredPose = Boolean(motion.preserveAuthoredPose);
          const poseGain = authoredPose ? 0.5 : 1;
          const a = body.action;
          const spec = a?.moveId ? elementFx?.look?.(a.moveId) : null;
          const pb = spec?.pb324 ?? null;
          const cues = pb?.motion?.cues ?? [];
          const pose = pb?.motion?.pose ?? "attack";
          const ang = body.cast?.angle ?? body.lunge?.angle ?? (facing > 0 ? 0 : Math.PI);
          const cosA = Math.cos(ang), sinA = Math.sin(ang);
          const dirSign = cosA >= 0 ? 1 : -1;
          // Every move sells its cast with the body (2026-11-26 blind review: "the caster never makes a firing pose").
          const hasTilt = true;
          const hasSquash = true;
          const hasJump = spec?.v2Archetype !== "GUARD_BREAK_SLAM" && (cues.includes("jump/aerial") || pose === "hop" || pose === "slam");
          const hasDash = cues.includes("dash/lunge") || spec?.melee || Boolean(body.lunge);
          const hasRecoil = cues.includes("self-recoil/impulse");
          const hasAfterimage = cues.includes("afterimage") || spec?.v2Archetype === "MULTI_DASH" || spec?.v2Archetype === "SHADOW_BACKSTAB" || spec?.v2Archetype === "GUARD_BREAK_SLAM";
          const hasVanish = cues.includes("vanish") || spec?.v2Archetype === "SHADOW_BACKSTAB";
          const baseThrust = relayProfile?.thrust ?? 8;
          const baseLift = relayProfile?.lift ?? 3;
          // A guard-breaking blow is an overhead chop: raise on the windup, drop on the contact.
          const chop = spec?.v2Archetype === "GUARD_BREAK_SLAM";
          const big = Boolean(a?.ultimate);
          if (a) {
            if (a.releasedAt === null) {
              const p = clamp(Math.max(a.anticipation ?? 0, (state.time - a.startedAt) / Math.max(0.01, a.windup)), 0, 1);
              const ease = p * p * (3 - 2 * p);
              // Windup anticipation: pull back opposite the aim, rise, lean back (an ultimate winds up deeper).
              const pull = (hasDash ? -10 : big ? -16 : -11) * ease;
              sprite.x += cosA * pull;
              sprite.y += sinA * pull * 0.55 - (baseLift + (chop ? 14 : big ? 6 : 2)) * ease;
              if (hasSquash) {
                sprite.scale.x *= 1 + (big ? 0.16 : 0.13) * ease * poseGain;
                sprite.scale.y *= 1 - (big ? 0.14 : 0.12) * ease * poseGain;
              }
              if (hasTilt) actionTilt = -dirSign * (chop ? 0.34 : big ? 0.24 : 0.17) * ease * poseGain;
              if (hasVanish && p > 0.45) actionAlphaMult = 0.35;
            } else {
              const p = clamp((state.time - a.releasedAt) / Math.max(0.01, a.recovery), 0, 1);
              const arc = Math.sin(Math.PI * p);
              const snap = Math.max(0, 1 - (state.time - a.releasedAt) / 0.14);
              // Release follow-through along true 360° / 8-direction vector!
              if (hasDash) {
                // The body already stands at arm's reach (simulation): the follow-through is a short lean in.
                const fwd = (body.lunge ? 22 + baseThrust * 0.72 : 6) * arc;
                sprite.x += cosA * fwd;
                sprite.y += sinA * fwd * 0.65;
                if (chop) sprite.y += 8 * snap;
              } else if (big) {
                // An ultimate is hurled with the whole body: a long forward thrust, then a slow settle.
                const tRel = state.time - a.releasedAt;
                const thrust = 26 * Math.exp(-tRel * 9) - 6 * arc;
                sprite.x += cosA * thrust;
                sprite.y += sinA * thrust * 0.5;
              } else if (hasRecoil) {
                const kick = -15 * arc;
                sprite.x += cosA * kick;
                sprite.y += sinA * kick * 0.55;
              } else if (spec?.v2Archetype === "STREAM_BEAM") {
                const tremor = -8 * arc + Math.sin(elapsed * 85) * 1.2 * (1 - p);
                sprite.x += cosA * tremor;
                sprite.y += sinA * tremor * 0.55;
              } else {
                // Throw / fire: a sharp forward snap on the release frame, then recoil and settle.
                const tRel = state.time - a.releasedAt;
                const thrust = 20 * Math.exp(-tRel * 16) - 9 * arc;
                sprite.x += cosA * thrust;
                sprite.y += sinA * thrust * 0.5;
              }
              if (hasJump) {
                const hopH = (pose === "slam" || spec?.v2Archetype === "LEAP_SLAM") ? 54 : (pose === "hop" ? 36 : 22);
                actionHop = Math.sin(Math.PI * p) * hopH;
                sprite.y -= actionHop;
              }
              if (hasSquash && snap > 0) {
                const verticalSnap = pose === "hop" || pose === "slam" || pose === "spin";
                sprite.scale.x *= 1 + (verticalSnap ? -0.18 : 0.24) * snap * poseGain;
                sprite.scale.y *= 1 + (verticalSnap ? 0.24 : -0.18) * snap * poseGain;
              }
              if (hasTilt) {
                // The chop pitches forward hard on the contact frame and eases back.
                actionTilt = poseGain * (chop ? dirSign * 0.5 * Math.max(snap, arc * 0.5)
                  : hasRecoil && !big ? (-dirSign * 0.28 * arc) : (dirSign * (pose === "spin" ? 0.44 : big ? 0.4 : 0.34) * arc));
              }
              if (hasAfterimage && p < 0.78 && frameCount % 2 === 0) {
                const fxTint = relayLook(a.moveId, body.team)?.tint ?? 0x6ff7ff;
                afterimage(container.position.x + sprite.x, container.position.y + sprite.y, facing, sprite, fxTint, 'add', body.zoneBoss ? null : { x: stageScaleX, y: stageScaleY });
              }
            }
          }
        }
        // Move-by-move body staging: windup pose, how the body crosses the gap (low, hidden, in an arc),
        // the held strike pose at the contact point, then the hop back. Drawn offsets only; the
        // simulation owns the real position (the body is drawn at its contact point until it lets go).
        // The stage outlives the action record, so a held pose and a hop back play to their end.
        const restY = sprite.y, restHop = actionHop;
        {
          const sa = interrupted ? null : body.action, cueNow = sa?.moveId ? pbActorBody(sa.moveId) : null;
          if (cueNow && stage.id !== sa.id) stage = { id: sa.id, cue: cueNow, acted: reducedMotion ? null : showsOwnBody(sa.moveId), angle: sa.angle ?? (facing > 0 ? 0 : Math.PI), startLeft: 0, dashTotal: 1, endAt: null, ax: body.x, ay: body.y, lift: 0, liftStart: 0, liftEnd: 0, offX: 0, alpha: 1, pacedMove: tailPaced(state) ? sa.moveId : null };
          // A move with shows of its own plays its body itself: the older cue stays out, or lets go when the cast closes.
          const cue = stage.acted === 'own' || (stage.acted && !sa) ? null : stage.cue;
          if (cue && !reducedMotion && state.gameMode === 'RELAY') {
            const live = Boolean(sa) && sa.id === stage.id;
            const sCos = Math.cos(stage.angle), sDir = sCos >= 0 ? 1 : -1;
            // Forward for a lean: the side its drawing looks to, none when it is seen from the front or the back.
            const forward = () => (stage.turned && Number.isFinite(stage.turn) ? clamp(1.6 * Math.cos(stage.turn), -1, 1) : null);
            const upright = cue.top && Boolean(reviewedArena) && !(partial && !onReviewed);
            const low = (amount) => { sprite.scale.y *= 1 - amount; sprite.scale.x *= 1 + amount * 0.5; };
            /** The drawing looks at the foe from where the move has put the body (`within` px of it). */
            const lookAtFoe = (within = Infinity) => {
              const foe = body.lunge?.combo?.target ?? (body === state.player ? (state.rivals ?? []).find((r) => r.active && r.hp > 0) : state.player);
              if (!foe) return;
              const dx = foe.x - body.x - stage.offX, dy = foe.y - body.y - stage.offY, far = Math.hypot(dx, dy);
              if (far > 18 && far < within) stage.turn = brawlLook(dx, dy);
            };
            const flatten = (amount) => { sprite.scale.y *= 1 - amount; sprite.scale.x *= 1 + amount * 0.95; };
            stage.camLift = 0; stage.offX = 0; stage.offY = 0; stage.alpha = 1;
            const sd = cue.skyDrop ?? null;
            if (live && sa.releasedAt === null) {
              const p = clamp(Math.max(sa.anticipation ?? 0, (state.time - sa.startedAt) / Math.max(0.01, sa.windup)), 0, 1), e = p * p * (3 - 2 * p), w = cue.windup ?? {};
              if (w.tint) scriptTint = w.tint;
              if (w.tintTo) scriptTint = mixColor(0xffffff, w.tintTo, e);
              if (w.silverWing) silverWing = e;
              if (w.sheen) windupSheen = w.sheen * (0.3 + 0.7 * Math.sin(p * Math.PI * 2) ** 2);
              if (w.shake) sprite.x += Math.sin(elapsed * 95) * Math.min(w.shake, 1.2) * e;
              if (w.yawCycles) { if (p < 1) stage.turn = stage.angle + sDir*p*TAU*w.yawCycles; if (!stage.turned && p < 1) sprite.scale.x *= Math.cos(p*TAU*w.yawCycles); }
              if (w.sway) { const sw = Math.sin(elapsed * TAU / (w.sway.every ?? 0.4)); actionTilt += sw * (w.sway.tilt ?? 0.15); sprite.x += sw * (w.sway.shift ?? 0); }
              if (sd) {
                const cf = sd.crouchFrac ?? 0.3;
                if (p < cf) {
                  const cp = p / Math.max(0.01, cf);
                  if (w.squash) flatten(w.squash * cp);
                  if (w.crouch) low(w.crouch * cp);
                } else {
                  const up = (p - cf) / Math.max(0.01, 1 - cf);
                  const upE = up * up;
                  stage.lift = (sd.maxLift ?? 460) * upE;
                  sprite.y -= stage.lift; actionHop += stage.lift;
                  sprite.scale.y *= 1 + (sd.stretch ?? 0.35) * up;
                  sprite.scale.x *= 1 - (sd.stretch ?? 0.35) * 0.5 * up;
                  if (sd.tint) scriptTint = sd.tint;
                  if (sd.fadeAt != null) {
                    stage.alpha = clamp((sd.maxLift - stage.lift) / (sd.maxLift - sd.fadeAt), 0, 1);
                    actionAlphaMult *= stage.alpha;
                  } else if (stage.lift > 350) { actionAlphaMult = 0; stage.alpha = 0; }
                }
              } else {
                if (cue.clapInterval) {
                  const age = state.time - sa.startedAt - 0.075;
                  if (age >= 0 && age < 4 * cue.clapInterval) {
                    const fold = Math.sin(Math.PI * (age / cue.clapInterval % 1)) ** 2;
                    flatten(0.10 * fold);
                    actionTilt += 0.045 * Math.cos(age / cue.clapInterval * Math.PI) * fold;
                  }
                }
                if (w.preloadSquash) flatten(w.preloadSquash * Math.sin(Math.PI * clamp(p / 0.65, 0, 1)));
                if (w.crouch) low(w.crouch * e);
                if (w.squash) flatten(w.squash * e);
                if (w.jump) {
                  const J = w.jump, cf = J.crouch ?? 0.25, hf = J.hang ?? 0.22;
                  if (p < cf) {
                    low(0.28 * (p / Math.max(0.01, cf)));
                  } else {
                    const jp = (p - cf) / Math.max(0.01, 1 - cf);
                    const upEnd = (1 - hf) * 0.55, downStart = upEnd + hf;
                    const k = jp < upEnd ? 1 - Math.pow(1 - jp / Math.max(0.01, upEnd), 2)
                      : jp < downStart ? 1
                      : 1 - Math.pow((jp - downStart) / Math.max(0.01, 1 - downStart), 2);
                    stage.lift = (J.height ?? 180) * Math.max(0, k);
                    sprite.y -= stage.lift; actionHop += stage.lift;
                    if (J.camLift) stage.camLift = J.camLift * Math.max(0, k);
                  }
                }
                if (w.pump) {
                  const wave = Math.sin(p * Math.PI * (w.pump.count ?? 2) * 2);
                  const swell = Math.max(0, wave) * (w.pump.amount ?? 0.2);
                  sprite.scale.x *= 1 + swell; sprite.scale.y *= 1 + swell * 0.85;
                }
                if (w.lean) actionTilt = -sDir * w.lean * e;
                if (w.flip) {
                  const turn = clamp((p - w.flip.start) / (w.flip.full - w.flip.start), 0, 1);
                  actionTilt += sDir * TAU * w.flip.turns * turn;
                }
                if (w.back) sprite.x -= sCos * w.back * e;
                if (w.hop) { stage.lift = w.hop * e; sprite.y -= stage.lift; actionHop += stage.lift; }
                if (w.camLift) stage.camLift = w.camLift * e;
                if (w.fadeOut) {
                  stage.alpha = clamp(1 - p / w.fadeOut, 0, 1);
                  actionAlphaMult *= stage.alpha;
                }
                const vStart = w.vanishStart ?? 0;
                if (w.vanish && p >= vStart && p < w.vanish) { actionAlphaMult = 0; stage.alpha = 0; }
                if (w.shiftX || w.shiftY) {
                  const sv = w.vanish ? (p < w.vanish ? 0 : clamp((p - w.vanish) / 0.12, 0, 1)) : e;
                  stage.offX = sCos * (w.shiftX ?? 0) * sv; stage.offY = (w.shiftY ?? 0) * sv;
                  sprite.x += stage.offX; sprite.y += stage.offY;
                }
              }
            } else if (live && body.lunge && body.lunge.actionId === stage.id) {
              const d = cue.dash ?? {};
              if (!stage.startLeft) {
                stage.startLeft = Math.max(1, body.lunge.left); stage.liftStart = stage.lift;
                // Height is spent over the distance to the body it will strike, so the blow lands as the body does.
                const foe = body === state.player ? (state.rivals ?? []).find((r) => r.active && r.hp > 0) : state.player;
                const gap = foe ? Math.hypot(foe.x - body.x, foe.y - body.y) - 56 : stage.startLeft;
                stage.dashTotal = clamp(gap, 30, stage.startLeft);
              }
              const pending = body.lunge.pending, rc = cue.ready;
              if (sd) {
                if (!pending) {
                  actionAlphaMult = 0; stage.alpha = 0; stage.lift = sd.maxLift ?? 460;
                } else {
                  const pr = clamp(1 - pending.timer / Math.max(0.01, pending.total), 0, 1);
                  const fallAt = sd.fallAt ?? 0.82;
                  if (pr < fallAt) {
                    actionAlphaMult = 0; stage.alpha = 0; stage.lift = sd.maxLift ?? 460;
                  } else {
                    const fk = (pr - fallAt) / Math.max(0.01, 1 - fallAt);
                    // The simulation stops at the edge of the defender. Close that visual
                    // gap during the dive, keeping the actual lunge and its target untouched.
                    if (sd.trackLanding && pending.target) {
                      const dx = clamp(pending.target.x - body.x, -52, 52);
                      const dy = clamp(pending.target.y - body.y, -52, 52);
                      stage.offX = dx;
                      stage.offY = dy;
                      sprite.x += dx; sprite.y += dy;
                    }
                    if (sd.tint) scriptTint = sd.tint;
                    if (sd.diveBack) {
                      const back = sCos * sd.diveBack * (1 - fk);
                      stage.offX -= back;
                      stage.lift = (sd.diveLift ?? 200) * (1 - fk);
                      sprite.x -= back; sprite.y -= stage.lift; actionHop += stage.lift;
                      actionTilt = sDir * (sd.diveTilt ?? 0.38);
                    } else {
                      stage.lift = (sd.dropHeight ?? 340) * (1 - fk);
                      sprite.y -= stage.lift; actionHop += stage.lift;
                      sprite.scale.y *= 1 + 0.28 * (1 - fk);
                      sprite.scale.x *= 1 - 0.14 * (1 - fk);
                    }
                  }
                }
              } else {
                const q = clamp((stage.startLeft - body.lunge.left) / stage.dashTotal, 0, 1);
                if (d.reach) {
                  stage.offX = sCos*d.reach*q; stage.offY = Math.sin(stage.angle)*d.reach*q;
                  sprite.x += stage.offX; sprite.y += stage.offY;
                }
                if (d.silverWing) silverWing = 1;
                if (d.tint) scriptTint = d.tint;
                if (d.hide && !pending && !body.lunge.combo) actionAlphaMult = 0;
                if (d.low && !pending) low(d.low);
                if (d.squash && !pending) flatten(d.squash);
                if (d.bellyFlop) {
                  const belly = clamp((q - 0.38) / 0.42, 0, 1);
                  actionTilt = sDir * (d.lean ?? 1.25) * belly;
                  if (belly > 0.2) flatten(0.22 * belly);
                } else if (d.lean) actionTilt = sDir * d.lean;
                if (d.flip && upright) stage.turn = stage.angle + sDir * TAU * d.flip * q;
                else if (d.flip) actionTilt = sDir * TAU * ((cue.windup?.flip?.turns ?? 0) + d.flip * q);
                // Height through the dash: the windup hop carried down, a leap arc, a downward swoop, or a dive from a height.
                const descent = d.landAt ? clamp(q / d.landAt, 0, 1) : q;
                stage.lift = stage.liftStart * (1 - descent) + (d.glide ?? 0) * descent + (d.arc ? Math.sin(Math.PI * q) * d.arc : 0) - (d.swoop ? Math.sin(Math.PI * q) * d.swoop : 0) + (d.dive ? d.dive * (1 - q) : 0)
                  + (d.bob ? Math.abs(Math.sin(Math.PI * d.bob.count * q)) * d.bob.height : 0);
                if (body.lunge.bank) {
                  const bank = body.lunge.bank;
                  const turn = clamp(bank.age/0.16,0,1);
                  actionTilt = sDir*(Math.sin(Math.PI*turn)*1.35 - 0.48*turn);
                  stage.lift = 25 + 26*Math.sin(Math.PI*turn);
                }
                if (d.curveY) {
                  stage.offY = Math.sin(Math.PI * q) * d.curveY; sprite.y += stage.offY;
                  if (!pending) stage.turn = Math.atan2(Math.sin(stage.angle) * stage.dashTotal + Math.PI * Math.cos(Math.PI * q) * d.curveY, sCos * stage.dashTotal); // along its curve
                }
                sprite.y -= stage.lift; actionHop += Math.max(0, stage.lift);
                if (d.afterimage !== undefined && !d.hide && !body.lunge.combo && frameCount % 2 === 0) afterimage(container.position.x + sprite.x, container.position.y + sprite.y, facing, sprite, d.afterimage, 'add', body.zoneBoss ? null : { x: stageScaleX, y: stageScaleY });
                // Standing at the target, winding the blow up.
                if (pending && rc) {
                  const pr = clamp(1 - pending.timer / Math.max(0.01, pending.total), 0, 1);
                  if (rc.lean) actionTilt = -sDir * rc.lean * Math.sin(Math.PI * Math.min(1, pr * 1.2));
                  if (rc.low) low(rc.low * pr);
                  if (rc.hop) { const h = Math.sin(Math.PI * pr) * rc.hop; sprite.y -= h; actionHop += h; }
                  if (rc.tint) scriptTint = rc.tint;
                  // Turn back toward target (tail blow) and optional pre-strike spin.
                  const tb = rc.turnBack ?? 0;
                  if (tb) { const half = clamp(pr / tb, 0, 1); stage.turn = stage.angle + sDir * Math.PI * half; if (!stage.turned) sprite.scale.x *= Math.cos(Math.PI * half); }
                  if (rc.spin) actionTilt = sDir * Math.PI * 2 * rc.spin * clamp((pr - tb) / Math.max(0.01, 1 - tb), 0, 1);
                }
              }
              // On the target, striking on a beat: the body jabs forward with every strike (or climbs/spins/crosses over).
              const combo = body.lunge.combo, cc = cue.combo;
              if (combo && cc) {
                const beat = body.lunge.comboHits?.[combo.i]?.dt ?? 0.15, ph = clamp(1 - combo.timer / Math.max(0.01, beat), 0, 1);
                // A foe beaten up into the air is followed there: both fight at one height, over their shadows on the ground.
                const beaten = combo.target, up = reducedMotion || beaten?.zoneBoss ? 0 : (beaten?.airZ ?? 0) * 0.9;
                stage.comboUp = (stage.comboUp ?? 0) + (up - (stage.comboUp ?? 0)) * Math.min(1, dtMs / 70);
                // A body that strikes unseen (only its blows are drawn) through the whole flurry.
                if (cc.hide) { actionAlphaMult = 0; stage.alpha = 0; }
                if (cc.lift) {
                  const L = cc.lift, tt = ph * beat;
                  const h = tt < L.up ? L.height * (1 - Math.pow(1 - tt / Math.max(0.01, L.up), 2))
                    : tt < L.up + L.hang ? L.height
                    : L.height * (1 - Math.pow((tt - L.up - L.hang) / Math.max(0.01, L.down), 2));
                  stage.lift = Math.max(0, h); sprite.y -= stage.lift; actionHop += stage.lift;
                  if (L.turns && tt >= (L.spinDelay ?? 0) && tt < L.up + L.hang) {
                    const st = (tt - (L.spinDelay ?? 0)) / Math.max(0.05, L.up + L.hang - (L.spinDelay ?? 0));
                    // It looks at the one it swings round: the drawing goes through all its sides.
                    stage.turn = Math.atan2(Math.sin(st * TAU * L.turns), sDir * Math.cos(st * TAU * L.turns));
                    if (!stage.turned) sprite.scale.x *= Math.cos(st * Math.PI * 2 * L.turns) >= 0 ? 1 : -1;
                  }
                } else if (cc.brawl && !reducedMotion) {
                  const foe = body.lunge.combo?.target ?? null;
                  const bx = foe ? foe.x - body.x : sCos * 60, by = foe ? foe.y - body.y : 0;
                  stage.brawlBase = followAngle(stage.brawlBase, bx, by);
                  const pose = brawlPose({ index: combo.i, count: body.lunge.comboHits?.length ?? 8, ph, beat,
                    bx, by, facing, base: stage.brawlBase, way: sCos >= 0 ? 1 : -1, lap: cc.brawl === 'half' ? 0.5 : 1 });
                  stage.turn = brawlLook(bx, by, pose.x, pose.y);
                  pose.lift += stage.comboUp;
                  stage.offX = pose.x; stage.offY = pose.y; stage.lift = pose.lift; stage.brawlEnd = { x: pose.x, y: pose.y, bx, by, angle: pose.angle, base: stage.brawlBase, half: cc.brawl === 'half', near: pose.near, scale: pose.scale };
                  sprite.x += pose.x; sprite.y += pose.y - pose.lift; actionHop += pose.lift;
                  sprite.scale.x *= (stage.turned ? 1 : pose.scaleX) * pose.scale; sprite.scale.y *= pose.scale; actionTilt = pose.tilt;
                  container.zIndex = body.y + pose.y; // behind the foe it is hidden by it, in front it covers it
                  if (pose.moving && state.time >= (stage.nextBrawlEcho ?? 0)) {
                    afterimage(container.x + sprite.x, container.y + sprite.y, facing, sprite, 0xffffff, "normal", body.zoneBoss ? null : { x: stageScaleX, y: stageScaleY });
                    stage.nextBrawlEcho = state.time + 0.028;
                  }
                } else if (cc.sideCut) {
                  const sweep = clamp((ph - 0.14) / 0.60, 0, 1);
                  const ease = sweep * sweep * (3 - 2 * sweep);
                  const outbound = combo.i % 2 === 1;
                  const travel = cc.sideCut * (outbound ? ease : 1 - ease);
                  stage.offX = sCos * travel;
                  stage.offY = Math.sin(stage.angle ?? 0) * travel;
                  sprite.x += stage.offX;
                  sprite.y += stage.offY;
                  // Through the foe it looks where it goes; on the far side it has turned round to it.
                  stage.turn = stage.angle + (outbound && sweep < 1 ? 0 : Math.PI);
                  if (!outbound && !stage.turned) sprite.scale.x *= -1;
                  actionTilt = (forward() ?? (outbound ? 1 : -1) * sDir) * 0.42;
                  if (!reducedMotion && sweep > 0 && sweep < 1 && state.time >= (stage.nextCutEcho ?? 0)) {
                    afterimage(container.x+sprite.x,container.y+sprite.y,facing,sprite,0xb5dd7a,"normal", body.zoneBoss ? null : { x: stageScaleX, y: stageScaleY });
                    stage.nextCutEcho = state.time+0.065;
                  }
                } else if (cc.cross) {
                  const over = cc.cross.over ?? 155, rise = cc.cross.rise ?? 76;
                  // 0..0.38: pop up-right over target; 0.38..0.68: land/bank on far right facing back; 0.68..1.0: slash right-to-left across target!
                  let fx, fy;
                  if (ph < 0.38) {
                    const u = ph / 0.38;
                    fx = over * 0.55 * u;
                    fy = rise * Math.sin(u * Math.PI * 0.5);
                  } else if (ph < 0.68) {
                    const u = (ph - 0.38) / 0.3;
                    fx = over * (0.55 + 0.45 * u);
                    fy = rise * Math.cos(u * Math.PI * 0.5);
                  } else {
                    const u = (ph - 0.68) / 0.32;
                    fx = over * (1 - u * 0.72);
                    fy = 18 * Math.sin(u * Math.PI);
                  }
                  stage.offX = sCos * fx;
                  stage.lift = fy;
                  sprite.x += stage.offX; sprite.y -= stage.lift; actionHop += stage.lift;
                  lookAtFoe();
                  if (ph >= 0.48 && ph < 0.98 && !stage.turned) sprite.scale.x *= -1;
                  actionTilt = (forward() ?? (ph < 0.52 ? 1 : -1) * sDir) * 0.45;
                } else if (cc.rollLoop) {
                  const rl = cc.rollLoop;
                  const back = (rl.back ?? 110) + (combo.i - 1) * (rl.step ?? 52);
                  const loopY = combo.i === 1 ? -56 : combo.i === 2 ? 70 : -84;
                  const curve = Math.sin(ph * Math.PI);
                  stage.offX = -sCos * back * curve;
                  stage.offY = loopY * curve;
                  stage.lift = 14 * Math.sin(ph * Math.PI);
                  sprite.x += stage.offX;
                  sprite.y += stage.offY - stage.lift;
                  actionHop += stage.lift;
                  low(0.26);
                  if (upright) stage.turn = stage.angle + sDir * TAU * 4 * ph; // a top turns upright, through all its sides
                  else actionTilt = sDir * (ph * Math.PI * 6 + combo.i * 1.7);
                } else if (cc.popupSpots) {
                  const spot = cc.popupSpots[Math.min(cc.popupSpots.length - 1, Math.max(0, combo.i - 1))];
                  if (ph < 0.22) {
                    actionAlphaMult = 0; stage.alpha = 0;
                  } else {
                    const emerge = clamp((ph - 0.22) / 0.18, 0, 1);
                    stage.offX = sCos * (spot.ox ?? 0);
                    stage.offY = spot.oy ?? 0;
                    sprite.x += stage.offX;
                    sprite.y += stage.offY + (1 - emerge) * 20;
                    lookAtFoe();
                    if (spot.flip && !stage.turned) sprite.scale.x *= -1;
                    if (ph < 0.72) actionTilt = -(forward() ?? (spot.flip ? -1 : 1) * sDir) * 0.22;
                    else actionTilt = (forward() ?? (spot.flip ? -1 : 1) * sDir) * 0.28;
                  }
                } else {
                  const jab = Math.sin(Math.PI * Math.min(1, ph * 1.6)) * (cc.jab ?? 10) * (combo.i % 2 ? 1 : 0.7);
                  stage.lift = stage.comboUp; sprite.y -= stage.lift; actionHop += stage.lift;
                  sprite.x += sCos * jab; if (cc.lean) actionTilt = sDir * cc.lean * (0.5 + 0.5 * Math.sin(Math.PI * ph)); if (cc.low) low(cc.low);
                }
              }
            } else if (stage.endAt === null && (stage.startLeft || !live || sa.releasedAt !== null)) {
              // The dash is over (or was too quick to see): hold the strike where the body now stands.
              stage.endAt = state.time; stage.liftEnd = stage.lift; stage.lift = 0; stage.ax = body.x; stage.ay = body.y;
            }
            // It braces in the pose it shoots with for as long as its stream is held (dataArenaReactions.js).
            if (stage.endAt !== null && inDuel(stage.id)) stage.endAt += Math.max(0, state.time - (stage.seen ?? state.time));
            stage.seen = state.time;
            if (stage.endAt !== null) {
              const t = sinceBlow(stage, state.time), st = cue.strike ?? {}, af = cue.after ?? {};
              const hold = st.hold ?? 0, hopTime = af.time ?? 0;
              // Out of a brawl the drawing runs back to its own feet instead of jumping there, however short the last pose is.
              const home = stage.brawlEnd ? brawlHome(stage.brawlEnd, t) : null;
              if (home) {
                sprite.x += home.x; sprite.y += home.y; container.zIndex = body.y + home.y;
                sprite.scale.x *= home.scale; sprite.scale.y *= home.scale;
                if (stage.brawlEnd.half) stage.turn = brawlLook(stage.brawlEnd.bx, stage.brawlEnd.by, home.x, home.y);
              }
              if (t < hold + hopTime) {
                if (st.hiddenFor) actionAlphaMult *= clamp((t-st.hiddenFor)/0.09,0,1);
                const k = t < hold ? 0 : clamp((t - hold) / Math.max(0.01, hopTime), 0, 1), ke = k * k * (3 - 2 * k);
                // Release sticky contact pin quickly if physics already rebounded/separated the caster!
                const sepShift = Math.hypot(stage.ax - body.x, stage.ay - body.y);
                const pinKeep = st.free ? 0 : sepShift > 26 && !af.hop ? Math.max(0, 1 - t / Math.max(0.08, Math.min(0.16, hold || 0.12))) : (1 - ke);
                sprite.x += (stage.ax - body.x) * pinKeep; sprite.y += (stage.ay - body.y) * pinKeep;
                const held = (st.lift ?? 0) * (1 - ke);
                if (held) { stage.lift = held; sprite.y -= held; actionHop += held; }
                if (st.emergeFromTarget) {
                  const distance = st.emergeFromTarget * Math.max(0, 1 - t / 0.22);
                  if (t < 0.16) actionAlphaMult *= clamp((t - 0.075) / 0.085, 0, 1);
                  sprite.x -= sCos * distance;
                  sprite.y -= Math.sin(stage.angle) * distance;
                }
                if (st.hoverTarget) {
                  const foe = body === state.player ? state.rivals.find(r => r.active && r.hp > 0) : state.player;
                  if (foe) {
                    const blend = Math.min(1, t / st.hoverTarget.travel) * (1 - ke);
                    const orbitTime = Math.min(t, st.hoverTarget.orbitUntil ?? t);
                    const orbit = (st.hoverTarget.orbit ?? 0) * Math.sin(orbitTime * Math.PI * 6);
                    stage.offX = (foe.x - body.x - sCos * 14 + orbit) * blend;
                    stage.offY = (foe.y - body.y - Math.sin(stage.angle) * 14) * blend;
                    stage.lift = st.hoverTarget.height * blend;
                    sprite.x += stage.offX;
                    sprite.y += stage.offY - stage.lift; actionHop += stage.lift;
                  }
                } else if (st.path) {
                  let px0 = st.path[0]?.ox ?? 0, py0 = st.path[0]?.oy ?? 0, hideNow = false;
                  for (let pi = 0; pi < st.path.length; pi++) {
                    const wp = st.path[pi], prev = st.path[pi - 1] ?? { t: 0, ox: px0, oy: py0 };
                    if (t <= wp.t) {
                      const u = clamp((t - prev.t) / Math.max(0.01, wp.t - prev.t), 0, 1);
                      if (wp.snap) {
                        px0 = u < 0.5 ? prev.ox : wp.ox;
                        py0 = u < 0.5 ? prev.oy : wp.oy;
                        hideNow = u < 0.5;
                      } else {
                        const ue = u * u * (3 - 2 * u);
                        px0 = prev.ox + (wp.ox - prev.ox) * ue;
                        py0 = prev.oy + (wp.oy - prev.oy) * ue;
                        hideNow = !!wp.hide;
                      }
                      break;
                    }
                    px0 = wp.ox; py0 = wp.oy; hideNow = !!wp.hide;
                  }
                  stage.offX = sCos * px0 * (1 - ke); stage.offY = py0 * (1 - ke);
                  sprite.x += stage.offX; sprite.y += stage.offY;
                  if (Math.abs(stage.offX) + Math.abs(stage.offY) > 24) lookAtFoe(260);
                  if (hideNow && t < hold) { actionAlphaMult = 0; stage.alpha = 0; }
                } else {
                  if (st.offX) { stage.offX = sCos * st.offX * (1 - ke); sprite.x += stage.offX; }
                  // A dash that reached ahead along its aim holds that lead up and down the field too.
                  const leadY = (st.offY ?? 0) + (cue.dash?.reach ? Math.sin(stage.angle) * (st.offX ?? 0) : 0);
                  if (leadY) { stage.offY = leadY * (1 - ke); sprite.y += stage.offY; }
                }
                if (t < hold) {
                  if (st.lean) actionTilt = (forward() ?? sDir) * st.lean;
                  if (st.low) low(st.low);
                  if (st.alpha) actionAlphaMult = st.alpha;
                  if (st.rise) {
                    const R = st.rise, u = t - (R.at ?? 0);
                    const hh = u < 0 ? 0 : u < R.up ? R.height * Math.sin((u / R.up) * Math.PI / 2) : u < R.up + R.hang ? R.height : u < R.up + R.hang + R.down ? R.height * Math.cos(((u - R.up - R.hang) / R.down) * Math.PI / 2) : 0;
                    sprite.y -= hh; actionHop += hh;
                  }
                  if (st.squash) flatten(st.squash * (st.relax ? clamp((hold-t)/st.relax,0,1) : 1));
                  if (st.sway) { const sw = Math.sin(t * TAU / (st.sway.every ?? 0.4)); actionTilt += sw * (st.sway.tilt ?? 0.15); sprite.x += sw * (st.sway.shift ?? 0); }
                  // A held beat (drumming): stretch up, then squash down, every `beat.every` seconds.
                  if (st.beat) {
                    const ph = (t % st.beat.every) / st.beat.every, amt = st.beat.amount ?? 0.2;
                    if (ph < 0.45) { const k = Math.sin((ph / 0.45) * Math.PI); sprite.scale.y *= 1 + amt * k; sprite.scale.x *= 1 - amt * 0.4 * k; }
                    else flatten(amt * Math.sin(((ph - 0.45) / 0.55) * Math.PI));
                  }
                  // Bounces straight up on the spot `hops.count` times through the hold (Splash).
                  if (st.hops) { const ph = (t / Math.max(0.01, hold)) * st.hops.count, k = ph % 1; const hh = Math.sin(Math.PI * k) * (st.hops.height ?? 60); sprite.y -= hh; actionHop += hh; if (k < 0.08 || k > 0.92) flatten(0.25); else actionTilt = Math.sin(ph * 9) * 0.3; }
                  // Copies of the body spread into a turning ring round it, then fold back in (Double Team).
                  if (st.clones && sprite.texture) {
                    const C = st.clones, n = C.count ?? 6, k = clamp(t / Math.max(0.01, hold), 0, 1);
                    const spread = k < 0.12 ? k / 0.12 : k > 0.86 ? (1 - k) / 0.14 : 1, R = (C.radius ?? 62) * spread;
                    body._clones ??= [];
                    for (let i = 0; i < n; i++) {
                      let cs = body._clones[i];
                      if (!cs) { cs = new PIXI.Sprite(sprite.texture); objects.addChild(cs); body._clones[i] = cs; }
                      cs.texture = sprite.texture; cs.anchor.copyFrom(sprite.anchor); const ang = (i / n) * Math.PI * 2 + t * (C.spin ?? 6), big = 1 + 0.13 * Math.sin(ang) * spread;
                      cs.scale.set(sprite.scale.x * big, sprite.scale.y * big); cs.zIndex = container.zIndex + Math.sin(ang) * 8;
                      cs.position.set(container.position.x + sprite.x + Math.cos(ang) * R, container.position.y + sprite.y + Math.sin(ang) * R * 0.45);
                      cs.alpha = 0.92; cs.tint = 0xffffff; cs.visible = true;
                    }
                  }
                  if (st.tint) scriptTint = st.tint;
                } else {
                  if (af.hop) { const h = Math.sin(Math.PI * k) * af.hop; sprite.y -= h; actionHop += h; }
                  if (af.spin && upright) { if (k > 0 && k < 1) stage.turn = stage.angle + sDir * TAU * af.spin * k; }
                  else if (af.spin) actionTilt = sDir * Math.PI * 2 * ((af.spinFrom ?? 0) + af.spin * k);
                  if (af.turnBack) {
                    const half = k < 0.8 ? 1 : 1 - (k - 0.8) / 0.2;
                    if (k < 1) stage.turn = stage.angle + sDir * Math.PI * half;
                    if (!stage.turned) sprite.scale.x *= k < 0.9 ? -1 : Math.cos(Math.PI * (1 - (k - 0.9) / 0.1));
                  }
                }
              }
              const settle = stage.liftEnd * Math.max(0, 1 - t / 0.07);
              if (settle > 0) { sprite.y -= settle; actionHop += settle; }
            }
            if (cue.axialTurnHz && (live || (stage.endAt !== null && sinceBlow(stage, state.time) < (cue.strike?.hold ?? 0)))) {
              const spun = (state.time - (stage.turnStart ??= state.time)) * TAU * cue.axialTurnHz, phase = stage.turned ? 1 : Math.cos(spun);
              stage.turn = stage.angle + spun;
              const prior = sprite.scale.x;
              sprite.scale.x *= (phase < 0 ? -1 : 1) * (0.92 + 0.08 * Math.abs(phase));
              const tex = sprite.texture, trim = tex.trim ?? tex.orig;
              const cx = trim.x + trim.width * 0.5 - sprite.anchor.x * tex.orig.width;
              sprite.x += cx * (prior - sprite.scale.x);
            }
            const bp = body.burstPulse;
            if (bp && state.time - bp.at < bp.dur) {
              const sw = Math.sin(Math.PI * clamp((state.time - bp.at) / Math.max(0.01, bp.dur), 0, 1));
              sprite.x += sCos * 12 * sw;
              sprite.y -= 10 * sw;
              actionHop += 10 * sw;
              actionTilt = sDir * (cue.strike?.lean ?? 0.28) * sw;
            }
          }
        }
        const carriedY = sprite.y - restY + actionHop - restHop;
        // A struck body acting out a staged reaction (tripped onto its side).
        let poseTilt = 0;
        const reaction = targetPoses.get(body.id);
        if (reaction && !reducedMotion) {
          if (state.time >= reaction.until) targetPoses.delete(body.id);
          else if (reaction.lift) {
            const t = state.time - reaction.from, L = reaction.lift;
            const h = t < L.up ? L.height * (1 - Math.pow(1 - t / L.up, 2)) : t < L.up + L.hang ? L.height : L.height * (1 - Math.pow((t - L.up - L.hang) / Math.max(0.01, L.down), 2));
            sprite.y -= Math.max(0, h); actionHop += Math.max(0, h);
            // Carried back over the caster's head while it is up (shiftX world px toward the caster).
            if (L.shiftX) sprite.x -= reaction.dir * L.shiftX * clamp(h / Math.max(1, L.height), 0, 1);
            if (L.orbit && !L.grip && t >= (L.orbit.delay ?? 0) && t < L.up + L.hang) {
              const ot = (t - (L.orbit.delay ?? 0)) / Math.max(0.05, L.up + L.hang - (L.orbit.delay ?? 0));
              const ang = ot * Math.PI * 2 * (L.orbit.turns ?? 2);
              // Swung round on a real circle: nearer is larger and in front of the thrower, farther is smaller and behind it.
              const depth = Math.sin(ang), big = 1 + 0.13 * depth;
              sprite.x += Math.cos(ang) * (L.orbit.radius ?? 26);
              sprite.y += depth * (L.orbit.radius ?? 26) * 0.45;
              sprite.scale.x *= big; sprite.scale.y *= big;
              container.zIndex = y + depth * 8;
              poseTilt = Math.sin(ang) * 0.85;
            }
            // A gatekeeper is not carried: its picture has to stay where its body and its warnings are.
            if (L.grip && reaction.casterId != null && !body.zoneBoss) {
              const hand = casterView(reaction.casterId)?.waistPoint();
              if (hand) {
                const own = this.waistPoint(), stretch = clamp(t/.10,0,1)*clamp((reaction.until-state.time)/L.down,0,1);
                const turn = clamp((t-L.up)/L.hang,0,1)*TAU*2;
                // Swung round the one that holds it, on a circle that lies on the ground: nearer is larger and in front.
                const depth = Math.sin(turn), big = 1 + 0.13 * depth * stretch;
                sprite.scale.x *= big; sprite.scale.y *= big;
                container.zIndex = (casterView(reaction.casterId).container?.zIndex ?? y) + (depth >= 0 ? 1 : -1);
                poseTilt = reaction.dir * 0.7 * Math.cos(turn) * stretch;
                sprite.x += (hand.waistX + reaction.dir*42*Math.cos(turn) - own.waistX)*stretch;
                sprite.y += (hand.waistY - 12 + 19*depth - own.waistY)*stretch;
              }
            }
          } else {
            const k = clamp((state.time - reaction.from) / 0.09, 0, 1) * clamp((reaction.until - state.time) / 0.12, 0, 1);
            poseTilt = reaction.dir * 1.35 * k; sprite.y -= 6 * k;
          }
        }
        // A move is acted by its drawings, not by pressing or pulling them (Owner 2026-12-29). Whatever the cues above ask for is
        // kept within a few percent; only a body that comes down hard gives way for a moment and springs back.
        if (!body.zoneBoss) {
          const [wide, tall] = actedShape(sprite.scale.x / stageScaleX, sprite.scale.y / stageScaleY);
          const press = reducedMotion || state.relay?.performance ? 0 : landingPress(state.time - landedHardAt);
          sprite.scale.x = stageScaleX * wide * (1 + 0.1 * press); sprite.scale.y = stageScaleY * tall * (1 - 0.15 * press);
        }
        if (flash > 0.02 && !reducedMotion) {
          const fRatio = clamp(flash / 0.18, 0, 1);
          // A blow hardly presses the body: the flash, the knock and the drawn hurt pose tell it. A gatekeeper keeps its own look.
          sprite.scale.x *= 1 + (body.zoneBoss ? 0.22 : 0.03) * fRatio;
          sprite.scale.y *= 1 - (body.zoneBoss ? 0.18 : 0.03) * fRatio;
          const kbDir = (body.kbx ?? 0) !== 0 ? Math.sign(body.kbx) : -(facing || 1);
          sprite.rotation = kbDir * 0.22 * fRatio;
        } else if (!((body.vortexHeld ?? 0) > 0)) {
          sprite.rotation = actionTilt;
        }
        if (state.relay?.performance?.cues.some(c => c.side === (body === state.player ? 'player' : 'rival'))
          || (landscapeRelay && body.action?.ultimate && body.cast?.ultimate)) {
          sprite.scale.set(stageScaleX, stageScaleY);
        }
        if (poseTilt) sprite.rotation = poseTilt;
        const axel = stage.cue?.axelCross && body.lunge?.move?.axelCross ? body.lunge : null;
        if (axel?.combo && !reducedMotion) {
          const combo = axel.combo;
          const airtime = axel.comboHits[combo.i].dt - 0.22;
          const progress = clamp(1 - combo.timer / airtime, 0, 1);
          const turn = stage.turned ? 1 : Math.cos(TAU * progress);
          stage.turn = stage.angle + TAU * progress * (body.facing < 0 ? -1 : 1);
          // Pivot on the planted foot. The pose returns to its full silhouette just before contact.
          if (reviewedSample && !stage.turned && ((reviewedSample.direction === "R" && body.facing < 0)
              || (reviewedSample.direction === "L" && body.facing > 0))) sprite.scale.x *= -1;
          sprite.scale.x *= (turn < 0 ? -1 : 1) * (0.92 + 0.08 * Math.abs(turn));
          sprite.rotation += body.facing * (combo.i === 2 ? 0.56 : 0.36) * Math.sin(TAU * progress);
        }
        // Some attack cells include a whole forward step inside their transparent canvas.
        // This ram has already travelled in the simulation. Place its visible feet on that spot.
        const planted = stage.cue?.plantFeet && (stage.endAt == null || sinceBlow(stage, state.time) < 1.25) && !reaction;
        if (planted) {
          const tex = sprite.texture, trim = tex.trim ?? tex.orig;
          const fx = (trim.x + trim.width*0.5 - sprite.anchor.x*tex.orig.width) * sprite.scale.x;
          const fy = (trim.y + trim.height - sprite.anchor.y*tex.orig.height) * sprite.scale.y;
          const c = Math.cos(sprite.rotation), s = Math.sin(sprite.rotation);
          sprite.x = -(fx*c - fy*s);
          sprite.y = -(fx*s + fy*c) - lift - knockHop;
          if (stage.cue.plantFeet === "leap") sprite.y -= actionHop;
        }
        {
          const tex = sprite.texture, trim = tex?.trim ?? tex?.orig;
          const acting = (motion?.actionId ?? motion?.id) != null || body.cast || body.lunge || body.beam || (body.playOut ?? 0) > 0;
          const side = Math.sign(sprite.scale.x) || 1;
          const middle = trim ? sprite.x + (trim.x + trim.width * 0.5 - sprite.anchor.x * tex.orig.width) * sprite.scale.x * Math.cos(sprite.rotation) : sprite.x;
          if (!acting || restMiddle == null) restMiddle = restMiddle == null ? middle * side : restMiddle + (middle * side - restMiddle) * 0.2;
          const dx = reducedMotion || body.zoneBoss ? 0 : middle - restMiddle * side; // a gatekeeper has its own director
          // Up and down the field a step inside the cell shows at its feet; sideways, raised feet are a jump.
          const stepY = trim && acting && Math.abs(Math.sin(stage.angle ?? 0)) > 0.7
            ? (trim.y + trim.height - sprite.anchor.y * tex.orig.height) * sprite.scale.y : 0;
          const dy = planted || reducedMotion || body.zoneBoss ? 0 : carriedY + stepY;
          const far = clamp((Math.hypot(dx, dy) - 12) / 24, 0, 1);
          stand.x = dx * far; stand.y = dy * far;
          shadow.position.set(stand.x, stand.y);
          ringGfx?.position.set(stand.x, stand.y);
        }
        if (axel) {
          const airborne = axel.axelLift ?? 0;
          sprite.y -= airborne;
          stage.lift = airborne;
          actionHop += airborne;
          if (!reducedMotion && (!axel.combo || airborne > 8) && state.time >= (stage.nextAxelEcho ?? 0)) {
            afterimage(container.x + sprite.x, container.y + sprite.y, body.facing, sprite, 0xdc4355, "normal");
            stage.nextAxelEcho = state.time + 0.042;
          }
        }
        if (body.thunderFallUntil > state.time && body.paralyze > 0 && !reaction) {
          const left = Math.min(body.thunderFallUntil - state.time, body.paralyze);
          const tilted = clamp((state.time - body.thunderFallUntil + 3.4) / 0.16, 0, 1) * clamp(left / 0.20, 0, 1);
          sprite.rotation += body.facing * 0.85 * tilted;
          sprite.y += 6 * tilted;
        }
        if (body.magnetRiseUntil > state.time) {
          const remaining = body.magnetRiseUntil - state.time;
          const liftTime = clamp((10 - remaining) / 0.36, 0, 1) * clamp(remaining / 0.28, 0, 1);
          const height = 21 * liftTime * liftTime * (3 - 2 * liftTime);
          sprite.y -= height;
          actionHop += height;
        }
        if ((body.coffinHiddenUntil ?? 0) > state.time) actionAlphaMult = 0;
        if ((body.confusedUntil ?? 0) > state.time) {
          const step = Math.floor((body.confusedUntil - state.time) / 0.16);
          sprite.rotation += Math.sin(step * 2.25) * 0.20;
          if (step % 3 === 1) sprite.scale.x *= -1;
        }
        if (scriptHops.has(body.id)) actionAlphaMult = 0;
        let firebirdShadow = 1;
        if (elementFx?.firebirdReady?.(body.action?.moveId, body.speciesId)) {
          const action = body.action;
          if (body.cast && action.releasedAt == null) {
            const pose = firebirdPose((state.time-action.startedAt)/Math.max(0.01,action.windup));
            const height = pose.lift * (reducedMotion ? 0.45 : 1);
            sprite.y -= height;
            actionHop += height;
            actionAlphaMult *= 1-pose.cover;
            firebirdShadow = 1-height/95;
          } else if (body.lunge) actionAlphaMult = 0;
        }
        shadow.scale.set(roleHeight/64*0.9*firebirdShadow,roleHeight/64*0.75*firebirdShadow);
        const solidRush = stage.cue?.dash?.solid && body.lunge && stage.id === body.action?.id;
        sprite.alpha = solidRush ? 1 : (pbChoreo?.show && body.leapSlam ? 1 : alpha) * actionAlphaMult; // a leaping body is seen, it does not blink
        if (body.zoneBoss) {
          if (state.relay.boss.upright) {
            const box=sprite.texture.trim??sprite.texture.orig;
            sprite.x=-(box.x+box.width*.5-sprite.anchor.x*sprite.texture.orig.width)*sprite.scale.x;
          }
          bossArt.pose(sprite, state.relay.boss, body);
        }
        if (wingSprite || silverWing) syncSteelWing(impactFlashTimer > 0 && flashPeak === 1 ? 0 : silverWing, facing);
        const blinkBright = hurtLeft > 0 && Math.floor(hurtLeft / 0.055) % 2 === 0;
        // Slowed (Owner 2026-12-01: the frozen-gauge icon read as nothing): the body itself turns frost blue.
        if ((body.soundShiverUntil ?? 0) > state.time && !reducedMotion) {
          const beat = Math.sin((body.soundShiverUntil - state.time) * TAU / 0.105);
          sprite.x += 2.6 * beat;
          windupSheen = Math.max(windupSheen, 0.64 * Math.max(0, beat));
        }
        const restTint = scriptTint ?? ((body.slow ?? 0) > 0 ? 0xbfe6ff : 0xffffff);
        const hitStopBuzz = hitStop > 0 && flash > 0 && !reducedMotion;
        if (hitStopBuzz) {
          sprite.x += Math.sin(elapsed * 210) * 3 * clamp(hitStop / 0.08, 0, 1);
        }
        sprite.tint = (hitStopBuzz || flash > 0.10 || blinkBright) ? 0xffffff : flash > 0 ? 0xff8a8a : restTint;
        const hurtFlash = hitStopBuzz || flash > 0.10 || blinkBright;
        syncFlash((hurtFlash || windupSheen > 0) && !reducedMotion,
          hitStopBuzz ? 0.94 : hurtFlash ? clamp(Math.max(flash - 0.09, blinkBright ? 0.065 : 0) * 10, 0.45, 0.92) : windupSheen);
        if (impactFlashTimer > 0 && impactStyle && rich && !reducedMotion) { if (impactStyle === 'black') syncFlash(true, 1); else sprite.tint = 0x000000; }
        if(body.zoneBoss && body.hp<=0) {
          const pulse=!reducedMotion && state.relay.boss.action==='TRANSFORM' ? lampFlash(state.relay.boss.age) : 0;
          syncFlash(pulse>0,pulse);
        }
        if(body.zoneBoss && state.relay.boss.submerged) {
          const b=state.relay.boss;
          // AW04 crosses the top edge on takeoff and re-entry. Its only
          // ground mark in between is the shadow at the locked destination.
          sprite.visible=MAP.battleFieldId===spearField && !reducedMotion && (b.age<.17*b.warning.windup || b.left<.18);
          if(MAP.battleFieldId===spearField) shadow.visible=false;
          syncFlash(false,0);
        }
        if(edge) edge.sync(state.time,body.hp>0);
        const totalLift = lift + actionHop + knockHop;
        // The heavy blow has landed: the body gives way as soon as it is down (a thrown one when it is dropped, not when it is seized).
        const due = pressDue.get(body.id);
        if (due != null) {
          const step = pressNow(due, { time: state.time, height: totalLift - flightZ, up: Boolean(body.air || (reaction?.lift && state.time < reaction.until - 0.04)) });
          if (step === 'land') landedHardAt = state.time;
          if (step !== 'wait') pressDue.delete(body.id);
        }
        const dash = body.lunge?.actionId ?? (body.dashTimer > 0 || body.state === 'DASH' ? 'dodge' : null);
        if (relayMode && !reducedMotion && dash !== null && !body.lunge?.combo && frameCount % 2 === 0 && sprite.alpha > 0.25 && !state.relay?.performance) {
          const ghostTint = dash === 'dodge'
            ? (body.team === 'player' ? 0x6ff7ff : 0xff9278)
            : (relayLook(body.lunge?.moveId, body.team)?.tint ?? 0x7fe9ff);
          afterimage(container.position.x + sprite.x, container.position.y + sprite.y, facing, sprite, ghostTint);
        }
        const grounded = totalLift < 3 && !body.air && sink === 0 && body.hp > 0 && actionAlphaMult > .1;
        if (relayMode && !reducedMotion && grounded && dash !== null && dtMs > 0) {
          if (dashSample?.id === dash) {
            const dx = x - dashSample.x, dy = y - dashSample.y, distance = Math.hypot(dx, dy);
            // Large snaps are teleports or substitutions. Only stamp the path actually run.
            if (distance > 0 && distance <= 96) {
              const gap = rich ? 17 : 27;
              for (let along = gap - dashRemainder; along <= distance; along += gap) {
                const fx = dashSample.x + dx * along / distance, fy = dashSample.y + dy * along / distance;
                const surface = grid.surfaceAt(fx, fy);
                if (surface === 'GROUND' || surface.startsWith('COOLED_ROCK') || surface.startsWith('ICE')) {
                  addSkidMark(fx, fy - floorOffset(fx, fy), dx, dy, true);
                }
              }
              dashRemainder = (dashRemainder + distance) % gap;
            } else if (distance > 96) dashRemainder = 0;
          } else dashRemainder = rich ? 12 : 22;
          dashSample = {id: dash, x, y};
        } else if (!grounded || dash === null) {
          dashSample = null; dashRemainder = 0;
        }
        shadow.alpha = actionAlphaMult <= 0.01 && firebirdShadow === 1 ? 0 : (0.75 - sink * 0.6) * (totalLift > 0 ? Math.max(flightZ > 0 ? 0.6 : 0.35, 1 - totalLift / 48) : 1);
        // Far below it: a smaller shadow, still where the fighter really stands.
        if (flightZ > 0 && firebirdShadow === 1) { const near = 1 - Math.min(0.3, flightZ / 130); shadow.scale.set(roleHeight / 64 * 0.9 * near, roleHeight / 64 * 0.75 * near); shadow.flown = true; }
        else if (shadow.flown) { shadow.flown = false; if (firebirdShadow === 1) shadow.scale.set(roleHeight / 64 * 0.9, roleHeight / 64 * 0.75); }
        if (body.zoneBoss && body.hp<=0 && sprite.alpha===0) shadow.visible=false;
        const tex = sprite.texture, orig = tex?.orig, trim = tex?.trim ?? orig;
        if (orig?.height > 0 && trim?.height > 0 && sprite.visible !== false) {
          const now = (sprite.anchor.y * orig.height - (trim.y + trim.height * 0.58)) * Math.abs(sprite.scale.y);
          if (now > 4) torsoLift = torsoLift == null ? now : torsoLift + (now - torsoLift) * 0.2;
          const tall = trim.height * Math.abs(sprite.scale.y);
          if (tall > 8) drawnHeight = drawnHeight == null ? tall : drawnHeight + (tall - drawnHeight) * 0.2;
        }
      },
      syncGradeAura() {
        if (!gradeAura) return;
        const look = sprite.visible && body.hp > 0 ? gradeAuraLook(auraGrade, elapsed * 1000, {reducedMotion}) : null;
        const bounds = sprite.getLocalBounds();
        const width = Math.abs((bounds.maxX - bounds.minX) * sprite.scale.x);
        gradeAura.sync(look, sprite, {x: sprite.x, y: 0, width}, {zIndex: 0, alpha: sprite.alpha, texel: 2});
      },
      stand,
      stageLift: () => stage.lift ?? 0,
      stageOffX: () => stage.offX ?? 0,
      stageOffY: () => stage.offY ?? 0,
      waistPoint() {
        const tex = sprite.texture, trim = tex.trim ?? tex.orig;
        const cx = (trim.x + trim.width * 0.5 - sprite.anchor.x * tex.orig.width) * sprite.scale.x;
        const cy = (trim.y + trim.height * 0.58 - sprite.anchor.y * tex.orig.height) * sprite.scale.y;
        const c = Math.cos(sprite.rotation), s = Math.sin(sprite.rotation);
        const waistX=container.x+sprite.x+cx*c-cy*s, waistY=container.y+sprite.y+cx*s+cy*c;
        if (!body.zoneBoss) return {waistX,waistY,halfWidth:trim.width*Math.abs(sprite.scale.x)*.5,
          topOffset:trim.height*Math.abs(sprite.scale.y)*.58};
        const breath=state.relay.boss.warning;
        if(breath?.shape==='FAN') {
          // Offset the jaw on the current MA34 cel, including the tail
          // in the width of the side views. The back view casts behind it.
          const a=Math.round(breathAngle(breath)*4/Math.PI)*Math.PI/4;
          const dx=Math.cos(a),dy=Math.sin(a);
          const x=waistX+(Math.abs(dx)>.38 ? Math.sign(dx)*Math.abs(sprite.scale.x)*trim.width*.40 : 0);
          const y=waistY+trim.height*Math.abs(sprite.scale.y)*(dy>.38 ? .02:dy<-.38?-.29:-.26);
          return {waistX,waistY,muzzle:{x,y}};
        }
        // AW13's grip is on the advancing edge of the *current* trimmed cel.
        // Mirror with the gesture, then apply the actual cast lean and scale.
        const dir=state.relay.boss.warning?.aim ?? state.relay.boss.impact?.aim ?? 0;
        const hx=Math.cos(dir)*trim.width*Math.abs(sprite.scale.x)*.385;
        const hy=(Math.sin(dir)*.17-.09)*trim.height*Math.abs(sprite.scale.y);
        return {waistX,waistY,handX:waistX+hx*c-hy*s,handY:waistY+hx*s+hy*c};
      },
      visualX: () => container.position.x + sprite.x,
      visualY: () => container.position.y + sprite.y - (torsoLift ?? 30 * displayScale),
      torsoLift: () => torsoLift,
      drawnHeight: () => drawnHeight,
      /** The picture as it stands now, in the layer's coordinates (transparent margins left out). */
      drawnBox() {
        const tex = sprite.texture, trim = tex.trim ?? tex.orig, sx = sprite.scale.x, sy = sprite.scale.y;
        const a = (trim.x - sprite.anchor.x * tex.orig.width) * sx, b = a + trim.width * sx;
        const top = container.y + sprite.y + (trim.y - sprite.anchor.y * tex.orig.height) * sy;
        return { x: container.x + sprite.x + (a + b) / 2, width: Math.abs(b - a), top, bottom: top + trim.height * sy, height: trim.height * Math.abs(sy) };
      },
      /** The evolution close-up: whatever the move was doing, the body stands calmly on its drawn place, facing the
       *  viewer. Runs after update(), which keeps the move's own state untouched, so the move goes on from its clock. */
      showEvolution({ x, y, back = 0, lift = 0, pose = 'idle', phase = 0, pop = 1 }) {
        const homeX = container.x + stand.x, homeY = container.y + stand.y;
        const act = (id, at) => reviewedArena?.sample({ ...lastPlayback, time: state.time + 10, hp: 1, vx: 0, vy: 0, flight: null, turn: null, hit: false,
          hitTime: null, victory: false, frontGesture: { pose: id, phase: at, direction: 'D', actionId: -1 } });
        if (reviewedArena && lastPlayback) {
          let still = act(pose, phase);
          if (pose !== 'idle' && still?.action !== pose) still = act('idle', phase);
          if (still?.geometry && !partial) applyReviewedArenaPoseScale(sprite, still, roleHeight, 0);
        }
        sprite.scale.x *= pop; sprite.scale.y *= pop;
        sprite.position.set(0, -lift); sprite.rotation = 0; sprite.alpha = 1; sprite.tint = 0xffffff; sprite.visible = true;
        shadow.visible = true; shadow.position.set(0, 0); shadow.alpha = 0.75;
        for (const part of [flashSprite, wingSprite, healthGfx, ringGfx]) if (part) part.visible = false;
        if (body._clones) for (const clone of body._clones) clone.visible = false;
        if (light) positionStarLight(light, 0, -lift - roleHeight * .48, roleHeight * .88, roleHeight, gradeAuraId(auraGrade) === 'UR' || gradeAuraId(body.grade) === 'UR', starAge, reducedMotion || !rich);
        container.position.set(x + (homeX - x) * back, y + (homeY - y) * back);
        container.zIndex = BURST_SHOW_Z + 4; container.alpha = 1; container.visible = true;
        stand.x = stand.y = 0;
      },
      stageAlpha: () => stage.alpha ?? 1,
      camLift: () => (stage.cue?.skyDrop ? 0 : Math.max(stage.lift ?? 0, stage.camLift ?? 0, flightZ)),
      diagnostics: () => ({ ...(MAP.bossCourt ? {celHeight:(sprite.texture.trim??sprite.texture.orig).height*Math.abs(sprite.scale.y)*view.zoom} : {}), displayScale, roleHeight, drawnHeight, sequenceId: sequence, frameIndex: controller?.getSnapshot().sourceFrameIndex ?? null,
        draw: { x: sprite.x, y: sprite.y, rotation: sprite.rotation, scaleX: sprite.scale.x, scaleY: sprite.scale.y, alpha: sprite.alpha, visible: sprite.visible },
        shown: { x: container.x, y: container.y, scale: container.scale.x, alpha: container.alpha, visible: container.visible },
        speciesId: member?.speciesId, facing8: body.facing8 ?? null, slotPreserved: Boolean(currentPlacement), anchor: currentPlacement?.anchor ?? null, actionId: motion?.actionId??motion?.id ?? null, phase: motion?.phase ?? null, moveId: motion?.moveId ?? null,
        reviewed:reviewedArena?{clipId:reviewedSample?.clipId??motion?.clipId,direction:reviewedSample?.direction??motion?.direction,assetId:reviewedSample?.assetId??motion?.assetId,terminal:(reviewedSample??motion)?.terminal??false,missing:reviewedSample?.missing??null,partial,native:partial&&!onReviewed}:null })
    };
  }
  const playerMember = cast.partners.find((member) => member.partnerId === partnerId) ?? cast.partners[0];
  let playerView = createActorView("PLAYER", playerMember, state.player);
  function casterView(id) {
    if (id === state.player.id) return playerView;
    if (id === state.mate?.id) return mateView;
    if (bossView && id === state.boss?.id) return bossView;
    return shownRivals.get(String(id)) ?? rivalViews.get(id) ?? null;
  }
  // Release point of a cast: a reviewed body's mouth or hand, else the default hand offset.
  const releaseOrigins = new Map();
  // Bodies drawn by their move script while they rebound (PB_MOVE_BY_MOVE_20261127): body id -> start time.
  const scriptHops = new Map();
  // Struck bodies acting out a staged reaction: body id -> {from, until, dir}.
  const targetPoses = new Map();
  // A short presentation hold keeps the collision readable while knockback resolves in the simulation.
  const contactHolds = new Map();
  function firstHeldContact(contact) {
    const cue = pbMoveBody(contact?.moveId)?.strike?.contactHold;
    if (!cue || reducedMotion || contact.actionId == null) return true;
    const previous = contactHolds.get(contact.casterId);
    if (previous?.actionId === contact.actionId) return false;
    const dx = Math.cos(contact.angle), dy = Math.sin(contact.angle);
    const pin = (id, offset, hold, release) => contactHolds.set(id, {
      x: contact.x + dx * offset, y: contact.y + dy * offset,
      actionId: contact.actionId, start: elapsed, hold, release
    });
    pin(contact.casterId, -15, cue.hold, cue.returnTime);
    pin(contact.targetId, 12, cue.burstAt, cue.recoilTime);
    return true;
  }
  function stageTargetReaction(moveId, bodyId, angle, contact) {
    const cue = pbMoveBody(moveId)?.target;
    // A reaction plays on the first strike, or (onFinal) on the last strike of a multi-hit blow.
    if (!cue || bodyId == null || (cue.onFinal ? !contact?.final : (contact?.hitIndex ?? 0) !== 0)) return;
    const dir = Math.cos(angle ?? 0) >= 0 ? 1 : -1;
    if (cue.lift) targetPoses.set(bodyId, { from: state.time, until: state.time + cue.lift.up + cue.lift.hang + cue.lift.down, dir, casterId:contact?.casterId, lift: cue.lift });
    else if (cue.topple) targetPoses.set(bodyId, { from: state.time, until: state.time + cue.topple, dir });
  }
  // A staged move can dim the whole scene through its charge (elapsed time it lasts until).
  let sceneDimUntil = 0, sceneDimTag = null, impactQueued = null; // sceneDimTag: the cast that owns the dim, if any
  function releaseAt(event) {
    const view = casterView(event.casterId);
    if (event.moveId === 'pb-004' && view) {
      const {waistX, waistY} = view.waistPoint();
      return {x: waistX + Math.cos(event.angle) * 13, y: waistY + Math.sin(event.angle) * 13, reviewed: true};
    }
    const point = view?.releasePoint(event.angle,event);
    return point ? { ...point, reviewed: true }
      : { x: event.x + Math.cos(event.angle) * 26, y: event.y - BEAM_ELEVATION + Math.sin(event.angle) * 26, reviewed: false };
  }
  const playerViews = new Map([[playerMember.partnerId, playerView]]);
  const mateView = createActorView("MATE", cast.mate, state.mate);
  let bossView = null;
  const rivalViews = new Map();
  const shownRivals = new Map(); // rival id -> the view drawn now: its burst form while it bursts
  function statusTint(body, base) {
    if (body.tauntFlashUntil > state.time) return 0xff6765;
    // With the status layer the body takes its look's tint in drawArenaStatus instead.
    if (statusFx) return base;
    if (body.root > 0) return 0xc8f4ff;
    if (body.slow > 0) return mixColor(base, 0x7fc8ff, 0.45);
    if (body.burn > 0) return mixColor(base, 0xff8a3c, 0.35); // a steady warm tint, no 12 Hz flicker (Owner 2026-12-12)
    return base;
  }

  // Enemy and object pools.
  const enemyViews = new Map(), enemyPool = [];
  function enemyView(enemy) {
    let entry = enemyViews.get(enemy.id);
    if (entry) return entry;
    const pooled = enemyPool.pop();
    if (pooled) { entry = pooled; entry.sprite.texture = textures[enemy.kind]; }
    else {
      const container = new PIXI.Container();
      const shadow = new PIXI.Sprite(textures.shadow); shadow.anchor.set(0.5); shadow.scale.set(0.8, 0.6);
      const sprite = new PIXI.Sprite(textures[enemy.kind]); sprite.anchor.set(0.5, 0.92);
      container.addChild(shadow, sprite);
      entry = { container, sprite, shadow };
    }
    entry.kind = enemy.kind;
    entry.seed = (enemy.id * 0.618) % 1;
    entry.container.visible = true;
    objects.addChild(entry.container);
    enemyViews.set(enemy.id, entry);
    return entry;
  }

  const podViews = state.pods.map((pod) => {
    const g = new PIXI.Graphics();
    g.ellipse(0, 0, 22, 10).fill({ color: 0x000000, alpha: 0.35 });
    g.roundRect(-16, -44, 32, 44, 10).fill({ color: 0x9fe8ff }).stroke({ width: 3, color: 0x1b5f80 });
    g.rect(-12, -36, 24, 8).fill({ color: 0xffffff, alpha: 0.75 });
    g.circle(0, -18, 6).fill({ color: 0x2ad8ff });
    g.position.set(pod.x, pod.y);
    objects.addChild(g);
    return g;
  });
  const coreViews = new Map();
  const beaconLights = state.beacons.map((beacon) => {
    const pillar = new PIXI.Sprite(textures.lightCone);
    pillar.anchor.set(0.5, 1); pillar.blendMode = "add"; pillar.alpha = 0; pillar.scale.set(1.6, -1.6);
    pillar.position.set(beacon.x, beacon.y - 300);
    pillar.tint = 0x5affc8;
    lights.addChild(pillar);
    return pillar;
  });

  // Shots.
  const shotViews = new Map(), shotPool = [];
  const SHOT_TEXTURE = { EMBER: "emberShot", ORB: "orb", SHARD: "shardShot", TIDE: "tide", RBOLT: "tide", WAVE: "wave", PBOLT: "bolt" };
  const SHOT_TINT = { EMBER: 0xff8a2a, ORB: 0xff5cd6, SHARD: 0x9a6bff, TIDE: 0x6fe8ff, RBOLT: 0x4fb8ff, WAVE: 0x7fe9ff, PBOLT: 0xffffff };
  const MOVE_TINT = { emberBolt: 0xff9a3c, sunSpear: 0xffe066, scatterLight: 0xfff0a0, iceShard: 0xbff0ff, dawnLance: 0xfff6c8 };
  function shotView(projectile) {
    let entry = shotViews.get(projectile.id);
    if (entry) return entry;
    entry = shotPool.pop();
    if (!entry) {
      const sprite = new PIXI.Sprite(textures.emberShot); sprite.anchor.set(0.5);
      const glow = new PIXI.Sprite(textures.glow); glow.anchor.set(0.5); glow.blendMode = "add";
      const shadow = new PIXI.Sprite(textures.shadow); shadow.anchor.set(0.5); shadow.scale.set(0.35, 0.3);
      entry = { sprite, glow, shadow };
    }
    const relayStyle = state.gameMode === 'RELAY' && projectile.moveId ? relayLook(projectile.moveId, projectile.owner) : null;
    // A broad water move keeps the harbour wave; a water shot is a droplet.
    const relayTexture = relayStyle?.style === 'water' && projectile.radius >= 28 ? 'wave' : relayStyle?.texture;
    entry.sprite.texture = textures[relayTexture ?? SHOT_TEXTURE[projectile.kind] ?? "tide"] ?? textures.relayCrystal;
    // The texture's core is drawn at the collision radius (wave: its half height).
    const coreRadius = relayStyle ? 18 : projectile.kind === "SHARD" ? 13 : projectile.kind === "ORB" ? 10 : projectile.kind === "WAVE" ? 22 : 9;
    entry.sprite.scale.set(projectile.radius / coreRadius);
    entry.sprite.blendMode = relayStyle || projectile.kind === "PBOLT" || projectile.kind === "EMBER" || projectile.kind === "TIDE" ? "add" : "normal";
    entry.sprite.anchor.set(!relayStyle && projectile.kind === "PBOLT" ? 32 / 48 : 0.5, 0.5);
    entry.sprite.tint = relayStyle?.tint ?? (projectile.kind === "PBOLT" ? MOVE_TINT[projectile.moveId] ?? 0xffffff : 0xffffff);
    entry.glow.tint = relayStyle?.tint ?? (projectile.kind === "PBOLT" ? MOVE_TINT[projectile.moveId] ?? 0xffffff : SHOT_TINT[projectile.kind] ?? 0xffffff);
    entry.glow.scale.set((projectile.radius * 4.2) / 64);
    entry.glow.visible = rich;
    entry.sprite.visible = entry.glow.visible = true;
    entry.glow.visible = rich;
    shots.addChild(entry.sprite); shotGlow.addChild(entry.glow); shotGlow.addChildAt(entry.shadow, 0);
    entry.origin = releaseOrigins.get(projectile.actionId) ?? null; entry.from = null;
    const rise = entry.rise = { x: projectile.x, y: projectile.y, from: flightRise(projectile.casterId), share: 0 };
    entry.atlasDrawn = !purePixelFx && atlas.ready(projectile.moveId, 'travel');
    entry.kitDrawn = false; entry.originalDrawn = false;
    if (projectile.thrownBack && purePixelFx) { entry.kitDrawn = true; entry.sprite.visible = entry.glow.visible = false; shotViews.set(projectile.id, entry); return entry; } // drawn by the mind that threw it
    // Resolve per-shot muzzle origin (alternates twin cannon barrels on burst shots like #212 冰砲狼 / #173 雙砲龍).
    const liveShotOrigin = casterView(projectile.casterId)?.releasePoint(
      Math.atan2(projectile.vy, projectile.vx),
      { moveId: projectile.moveId, moveType: projectile.kind, burstIndex: projectile.burstIndex ?? 0 }
    );
    const shotOrigin = liveShotOrigin ? { ...liveShotOrigin, born: elapsed } : entry.origin;
    let shotFrom = null;
    const useReleaseOrigin = (projectile.moveId === 'pb-263' && elementFx?.poisonReady?.(projectile.moveId))
      || elementFx?.fairyReady?.(projectile.moveId)
      || (projectile.moveId !== 'pb-079' && projectile.moveId !== 'pb-196' && elementFx?.normalReady?.(projectile.moveId));
    const followShot = () => {
      if (projectile.dead || projectile.held || projectile.seized || !state.projectiles.includes(projectile)) return null; // held: it is in the push of two streams
      const up = shotRise(rise, projectile);
      if (shotOrigin && !shotFrom) shotFrom = [shotOrigin.x - projectile.x, shotOrigin.y - (projectile.y - BEAM_ELEVATION - up)];
      const [ox, oy] = shotFrom ? releaseOffset(shotFrom, elapsed - shotOrigin.born, 0.16) : [0, 0];
      const now = shotAt(projectile);
      return { x: now.x + ox, y: now.y - BEAM_ELEVATION - up + oy, angle: Math.atan2(projectile.vy, projectile.vx) };
    };
    // The move's own flying cell (a lion head, a missile, a thrown spear) is the shot itself.
    if (!entry.atlasDrawn && state.gameMode === 'RELAY' && projectile.moveId && !usesCandidateShot(projectile.moveId) && originalFx?.hasShot(projectile.moveId)
      && originalFx.projectile({ follow: followShot, moveId: projectile.moveId, angle: Math.atan2(projectile.vy, projectile.vx) })) {
      entry.kitDrawn = true; entry.originalDrawn = true;
      entry.sprite.visible = entry.glow.visible = false;
    } else if (!entry.atlasDrawn && state.gameMode === 'RELAY' && projectile.moveId && elementFx?.projectile) {
      const ownerSpecies = projectile.owner === 'player' ? state.player.speciesId
        : (state.rivals.find(r => r.active && r.hp > 0) ?? state.rivals[0])?.speciesId ?? null;
      const airborneInsect = projectile.moveId === 'pb-030' || projectile.moveId === 'pb-253';
      const muzzle = airborneInsect ? casterView(projectile.casterId)?.waistPoint() : null;
      const launchLift = muzzle ? Math.max(0,projectile.y-12-rise.from-muzzle.waistY) : 26;
      const arc = projectile.moveId === "pb-311" || projectile.moveId === "pb-312";
      const palmShot = projectile.moveId === 'pb-013' || projectile.moveId === 'pb-107';
      const stoneShot = projectile.moveId === 'pb-009' || projectile.moveId === 'pb-210' || projectile.moveId === 'pb-235';
      const electricShot = projectile.moveId === 'pb-080' || projectile.moveId === 'pb-300';
      const gearShot = projectile.moveId === 'pb-293';
      const torsoShot = gearShot || palmShot || stoneShot || electricShot || projectile.moveId === 'pb-004' || projectile.moveId === 'pb-181';
      const aim = arc || torsoShot ? (projectile.owner === "player" ? state.rivals.find(r => r.active && r.hp > 0) : state.player) : null;
      // Keep the pressure ribbon and its head on the same line. A piercing
      // shot keeps its launch height after the target is lifted into the air.
      const lift = torsoShot && aim ? aim.y - struckAt(aim, aim.x, aim.y).y : BEAM_ELEVATION;
      let torsoFrom = null;
      const followTorso = () => {
        if (projectile.dead || projectile.seized || !state.projectiles.includes(projectile)) return null;
        if (shotOrigin && !torsoFrom) torsoFrom = [shotOrigin.x - projectile.x, shotOrigin.y - (projectile.y - lift)];
        const [ox, oy] = torsoFrom ? releaseOffset(torsoFrom, elapsed - shotOrigin.born, 0.14) : [0, 0];
        const now = shotAt(projectile);
        const point = { x: now.x + ox, y: now.y - lift + oy, angle: Math.atan2(projectile.vy, projectile.vx) };
        if (gearShot) {
          const hit = releasedActions.get(projectile.actionId)?.metalContact;
          if (hit) return gearContactPoint(point, hit);
        }
        const contact = (gearShot || electricShot || stoneShot || palmShot || projectile.moveId === 'pb-181') && aim && approachingTorso(projectile, aim);
        if (contact && contact.flight < 0.1) {
          const blend = 1 - contact.flight / 0.1;
          if (stoneShot) point.approach = blend;
          point.x += (contact.x - point.x) * blend;
          point.y += (contact.y - point.y) * blend;
        }
        if (stoneShot || electricShot) point.footY = projectile.y;
        if (electricShot) point.gold = projectile.gold;
        return point;
      };
      let defaultFrom = null;
      const followDefaultShot = () => {
        if (projectile.dead || projectile.seized || !state.projectiles.includes(projectile)) return null; // seized: the mind that holds it draws it (dataArenaAirShow.js)
        const up = shotRise(rise, projectile);
        if (shotOrigin && !defaultFrom) defaultFrom = [shotOrigin.x - projectile.x, shotOrigin.y - (projectile.y - 12 - up)];
        const [ox, oy] = defaultFrom ? releaseOffset(defaultFrom, elapsed - shotOrigin.born, 0.14) : [0, 0];
        const now = shotAt(projectile);
        return { x: now.x + ox, y: now.y - 12 - up + oy, launchLift, footY: now.y,
          waterArc: aim ? approachingTorso(projectile, aim) : null,
          gold: projectile.gold, actionId: projectile.actionId, casterId: projectile.casterId, burstIndex: projectile.burstIndex, angle: Math.atan2(projectile.vy, projectile.vx) };
      };
      entry.kitDrawn = elementFx.projectile({
        ...(PILLARS[projectile.moveId] && { meet: { now: () => metNow(projectile.actionId), hold: Infinity } }), // a row of stone goes when it is blown to pieces
        follow: torsoShot ? followTorso : useReleaseOrigin ? followShot : followDefaultShot,
        taken: () => metNow(projectile.actionId) === 'burnt', // another move has it: it comes down nowhere
        moveId: projectile.moveId,
        speciesId: ownerSpecies,
        casterId: projectile.casterId,
        angle: Math.atan2(projectile.vy, projectile.vx),
        size: Math.max(20, projectile.radius * 2.2),
      }) === true;
      // The kit draws this shot's head and trail; the vector head and its glow stand down.
      if (entry.kitDrawn) {
        entry.sprite.visible = entry.glow.visible = false;
        if (pbMoveBody(projectile.moveId)?.hideShotShadow) entry.shadow.visible = false;
      }
      // Combat Wave 4: Delegate STREAM_BEAM mouth/cannon/hand energy conduit cleanly to the PixelFX V2 kit.
      const look = elementFx.look?.(projectile.moveId);
      const shotConduit = projectile.moveId === 'pb-004' || projectile.moveId === 'pb-293';
      if ((shotConduit || (!pbMoveBody(projectile.moveId) && look?.v2Archetype === "STREAM_BEAM")) && typeof elementFx.beamStream === "function") {
        elementFx.beamStream({
          moveId: projectile.moveId,
          width: Math.max(10, Math.min(26, projectile.radius * 0.95)),
          followStart: (endPt) => {
            const shotCaster = state.rivals.find(r => r.id === projectile.casterId) ?? null;
            const ownerBody = projectile.owner === "player" ? state.player : (shotCaster ?? state.rivals.find(r => r.active && r.hp > 0) ?? state.rivals[0]);
            if (!ownerBody || ownerBody.hp <= 0) return shotOrigin ?? null;
            const tx = endPt?.x ?? projectile.x, ty = endPt?.y ?? (projectile.y - 12);
            const ang = Math.atan2(ty - (ownerBody.y - BEAM_ELEVATION), tx - ownerBody.x);
            return releaseAt({ casterId: ownerBody.id, moveId: projectile.moveId, burstIndex: projectile.burstIndex ?? 0, angle: shotConduit ? Math.atan2(projectile.vy, projectile.vx) : ang, x: ownerBody.x, y: ownerBody.y });
          },
          followEnd: torsoShot ? followTorso : followDefaultShot
        });
      }
    }
    shotViews.set(projectile.id, entry);
    return entry;
  }

  // Laser and scan beams.
  const beam = { glow: new PIXI.Sprite(textures.beamGlow), core: new PIXI.Sprite(textures.beamCore),
    muzzle: new PIXI.Sprite(textures.glow), impact: new PIXI.Sprite(textures.glow) };
  for (const part of Object.values(beam)) { part.blendMode = "add"; part.visible = false; beams.addChild(part); }
  beam.glow.anchor.set(0, 0.5); beam.core.anchor.set(0, 0.5); beam.muzzle.anchor.set(0.5); beam.impact.anchor.set(0.5);
  const scanBeams = [0, 1].map(() => {
    const glow = new PIXI.Sprite(textures.beamGlow), core = new PIXI.Sprite(textures.beamCore);
    for (const part of [glow, core]) { part.anchor.set(0, 0.5); part.blendMode = "add"; part.visible = false; beams.addChild(part); }
    glow.tint = 0xff2f5a; core.tint = 0xffd0da;
    return { glow, core };
  });
  const waves = [];

  // Cell effects keyed by grid cell.
  const fireSprites = new Map(), iceSprites = new Map(), decalSprites = new Map();
  const smokeAt=new Float32Array(grid.count);
  const cellPool = [];
  function acquireCellSprite(texture, blend = "normal") {
    const sprite = cellPool.pop() ?? new PIXI.Sprite(texture);
    sprite.texture = texture; sprite.blendMode = blend; sprite.visible = true; sprite.alpha = 1; sprite.tint = 0xffffff;
    sprite.anchor.set(0.5); sprite.rotation = 0; sprite.scale.set(1);
    cellFx.addChild(sprite);
    return sprite;
  }
  function releaseCellSprite(sprite) { sprite.visible = false; sprite.parent?.removeChild(sprite); cellPool.push(sprite); }
  function syncFireCell(i) {
    const burning = grid.fire[i] > 0;
    let flame = fireSprites.get(i);
    if (burning && !flame) {
      flame = acquireCellSprite(textures.flame[i % 2], "add");
      flame.anchor.set(0.5, 0.95);
      flame.position.set((i % grid.cols + 0.5) * cell, (Math.floor(i / grid.cols) + 0.85) * cell);
      fireSprites.set(i, flame);
    } else if (!burning && flame) { releaseCellSprite(flame); fireSprites.delete(i); }
  }
  function syncCells() {
    for (let i = 0; i < grid.count; i++) {
      syncFireCell(i);
      // The polar field's picture is the ice sheet itself; a tile per cell would cover it.
      const frozen = grid.ice[i] > 0 && !(environmentView?.paintsIce && grid.naturalIce[i]);
      let ice = iceSprites.get(i);
      if (frozen && !ice) {
        ice = acquireCellSprite(textures.ice);
        if(interactionArt){ice.anchor.set(...interactionArt.manifest.ice.anchor);ice.width=interactionArt.manifest.ice.worldSize[0];ice.height=interactionArt.manifest.ice.worldSize[1];}
        ice.position.set((i % grid.cols + 0.5) * cell, (Math.floor(i / grid.cols) + 0.5) * cell);
        if(environment?.manifest.projection?.waterSurfaceOffset)ice.y-=environment.manifest.projection.waterSurfaceOffset;
        iceSprites.set(i, ice);
      } else if (!frozen && ice) { releaseCellSprite(ice); iceSprites.delete(i); }
      if (ice) {
        const cracking = grid.ice[i] <= DATA_ARENA_GRID_RULES.iceWarnSeconds;
        ice.texture = cracking ? textures.iceCracked : textures.ice;
        ice.tint = cracking ? 0xbfe8ff : 0xffffff;
        ice.alpha = 1;
      }
      // Wave 9: Suppress muddy dark-brown rectangular ash/scorchWet tile blocks in purePixelFx mode (decalsGfx draws crisp cracks/speckles!)
      const decal = purePixelFx
        ? (grid.wet[i] > 0 ? "wet" : null)
        : (grid.scorch[i] > 0 ? (grid.wet[i] > 0 ? "scorchWet" : "ash") : grid.wet[i] > 0 ? "wet" : null);
      const existing = decalSprites.get(i);
      if (decal && (!existing || existing.kind !== decal)) {
        if (existing) releaseCellSprite(existing.sprite);
        const sprite = acquireCellSprite(textures[decal]);
        sprite.position.set((i % grid.cols + 0.5) * cell, (Math.floor(i / grid.cols) + 0.5) * cell);
        cellFx.setChildIndex(sprite, 0);
        decalSprites.set(i, { kind: decal, sprite });
      } else if (!decal && existing) { releaseCellSprite(existing.sprite); decalSprites.delete(i); }
      const active=decalSprites.get(i);if(active)active.sprite.alpha=grid.scorch[i]>0 ? .35+grid.scorch[i]/255*.5 : .8;
    }
  }

  // ------------------------------------------------------------------ particles
  const cap = PARTICLE_CAP[quality] ?? PARTICLE_CAP.high;
  const live = [], pool = [];
  let particlePeak = 0;
  function spawn({ x, y, vx = 0, vy = 0, life = 0.5, texture = textures.dot, tint = 0xffffff, scale = 1, scaleTo = null, gravity = 0,
    drag = 0, alpha = 1, add = true, rotation = 0, spin = 0, align = false }) {
    if (live.length >= cap) return null;
    if (reducedMotion) {vx=vy=gravity=spin=0;scale=scaleTo??scale;scaleTo=scale;life=Math.min(life,.35);}
    const sprite = pool.pop() ?? new PIXI.Sprite(texture);
    sprite.texture = texture; sprite.anchor.set(0.5); sprite.tint = tint; sprite.alpha = alpha; sprite.blendMode = add ? "add" : "normal";
    sprite.visible = true; sprite.rotation = rotation; sprite.scale.set(scale); sprite.position.set(x, y);
    particles.addChild(sprite);
    live.push({ sprite, x, y, vx, vy, life, age: 0, scale, scaleTo: scaleTo ?? scale, gravity, drag, alpha, spin, align });
    particlePeak = Math.max(particlePeak, live.length);
    return live[live.length - 1];
  }
  function burst(x, y, { count = 8, speed = 220, tint = 0xffffff, life = 0.45, texture = textures.spark, scale = 1.4, gravity = 0, spread = TAU, angle = 0, spin = 0 } = {}) {
    const n = rich ? count : Math.ceil(count / 2);
    for (let i = 0; i < n; i++) {
      const a = angle - spread / 2 + spread * ((i + 0.5) / n) + Math.sin(i * 12.9898 + elapsed) * 0.25;
      const v = speed * (0.55 + 0.45 * Math.abs(Math.sin(i * 78.233 + elapsed * 3)));
      spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.7 + 0.3 * ((i * 0.37) % 1)), texture, tint, scale, scaleTo: scale * 0.2,
        gravity, drag: 2.2, align: texture === textures.spark, spin: spin * (i % 2 ? 1 : -1) });
    }
  }
  function ring(x, y, radius, tint, life = 0.4, alpha = 0.9) {
    // Refinement pass 10: a baked energy ring once the pieces are in; the drawn ring before.
    if (typeof elementFx?.eventRing === 'function' && elementFx.eventRing({ x, y, radius, tint })) return;
    spawn({ x, y, texture: textures.ring, tint, scale: 0.1, scaleTo: radius / 58, life, alpha, add: true });
  }
  // Track one of the combat telemetry (Owner 2026-11-02): numbers and short
  // words ride beside the body that earned them, frameless with a hard dark
  // outline. Spawns at one spot within 200 ms step (±14, -18) so none overlap.
  const numbers = [], numberPool = [], wordPool = [];
  const recentSpawns = [];
  const WORD_TONES = Object.freeze({ miss: 0xc4c8cc, dodge: 0x9fe8ff, good: 0x8dffb0, warn: 0xffd6a0, chain: 0xffcf8a, crit: 0xffd34d, info: 0xeaf6ff, statUp: 0xff9a68, statSpeed: 0x78ccff, statDown: 0xff8682 });
  function stackOffset(x, y) {
    while (recentSpawns.length && elapsed - recentSpawns[0].at > 0.2) recentSpawns.shift();
    const near = recentSpawns.filter((spawn) => Math.hypot(spawn.x - x, spawn.y - y) < 56).length;
    recentSpawns.push({ x, y, at: elapsed });
    return near ? { x: (near % 2 ? 14 : -14) * Math.ceil(near / 2), y: -18 * near } : { x: 0, y: 0 };
  }
  function recycle(entry) {
    entry.text.visible = false; (entry.word ? wordPool : numberPool).push(entry.text);
    if (entry.ghost) { entry.ghost.visible = false; wordPool.push(entry.ghost); }
  }
  function makeText(word, layer = numberLayer) {
    const text = new PIXI.Text({ text: "", style: { fontFamily: canvasFonts('"Cyber Partner Rounded","Noto Sans TC","Arial Black",system-ui,sans-serif'), fontSize: word ? 22 : 26, fontWeight: "900",
      fontStyle: word ? "italic" : "normal", fill: 0xffffff, stroke: { color: 0x05060d, width: 5, join: "round" },
      dropShadow: { color: 0x000000, alpha: 0.45, blur: 0, distance: 2, angle: Math.PI / 2 } } });
    text.anchor.set(0.5);
    layer.addChild(text);
    return text;
  }
  if (landscapeRelay && state.relayRules === 'pb') {
    prepareArenaContact({
      PIXI, renderer: stage.app.renderer, edgeTexture: outskirts[0]?.texture,
      makeText, numberLayer, recycle, bossCourt: Boolean(bossArt)
    });
  }
  // 3v3 under the PB rules: words stand beside the clock, and a number pops out beside its body, on the side away from the other one.
  const callLine = landscapeRelay && state.relayRules === 'pb' && !bossArt ? createCallLine(t) : null;
  let callClock = 0; // the player's own time: it runs on at full speed while the fight is slowed
  const callNow = () => callClock;
  const foeNow = () => (state.rivals ?? []).find((r) => r.active && r.hp > 0) ?? state.rivals?.[0] ?? null;
  function sideNear(x, y) {
    const foe = foeNow();
    return foe && Math.hypot(foe.x - x, foe.y - y) < Math.hypot(state.player.x - x, state.player.y - y) ? 'rival' : 'player';
  }
  function besideBody(x, y) {
    const foe = foeNow(), other = sideNear(x, y) === 'rival' ? state.player : foe;
    return (other && other.x > x ? -1 : 1) * 44;
  }
  function damageNumber(x, y, amount, tint, key = null, blocked = false) {
    if (!(amount >= 1)) return;
    if (callLine) x += besideBody(x, y);
    y -= callLine ? 4 : 34;
    const rounded = Math.round(amount);
    // 3v3 trial: every hit of one attack on one body counts up a single number (PB style), however far the number
    // has floated or the body has been pushed; it re-pops over the body on each hit.
    const same = key ? numbers.find((n) => !n.word && n.blocked===blocked && n.key === key && n.age < 0.9) : null;
    if (same) {
      same.total += rounded; same.text.text = String(same.total); same.text.style.fill = tint;
      same.age = 0; same.bump = 0.14; same.x = x; same.y = y; same.vx = 0; same.vy = reducedMotion ? -24 : -135;
      return;
    }
    // PB-Rank Rapid Multi-Hit / Stream Damage Merging: merge hits within 48px & 0.62s into one bumped total!
    const recent = numbers.find((n) => !n.word && n.blocked===blocked && n.age < 0.62 && Math.hypot(n.x - x, n.y - y) < 48);
    if (recent) {
      recent.total = (recent.total ?? (Number(recent.text.text) || 0)) + rounded;
      recent.text.text = String(recent.total);
      recent.text.style.fill = tint;
      recent.age = 0;
      recent.bump = 0.14;
      recent.vy = reducedMotion ? -24 : -135;
      return;
    }
    if (numbers.length >= 10) recycle(numbers.shift());
    const text = numberPool.pop() ?? makeText(false);
    text.text = String(rounded); text.style.fill = tint; text.visible = true; text.alpha = 1;
    const offset = stackOffset(x, y), side = offset.x > 0 ? 1 : offset.x < 0 ? -1 : (numbers.length % 2 ? 1 : -1);
    numbers.push({ text, key, blocked, total: rounded, bump: 0.12, x: x + offset.x, y: y + offset.y, vx: reducedMotion ? 0 : side * 46, vy: reducedMotion ? -30 : -270, age: 0, life: 0.8, gravity: 720 });
  }
  /** A short word beside a body: a dodge is an icy italic with one trailing afterimage, gone in 450 ms. */
  // 3v3 trial: the screen shakes as much as the move itself does (its reference shake: 89 of 324 moves do not shake
  // at all, 41 shake hard). A move staged one at a time keeps its own reviewed feel; an own move keeps the type's shake.
  function ownShakeOf(moveId) {
    if (state.relayRules !== 'pb' || !moveId || pbMoveBody(moveId)) return null;
    const pb = elementFx?.look?.(moveId)?.pb324?.hitFeel ?? null;
    if (!pb || !(pb.shake > 0)) return null;
    return brawlerHitShake(pb.shake);
  }
  function moveTrauma(base, moveId) { const own = ownShakeOf(moveId); return own === null ? base : own; }
  // 3v3 trial: a move that follows its target is called out over the body it will follow (CAST.lockOn).
  function lockOnCallout(event) {
    if (!event.lockOn) return;
    const target = event.team === 'player' ? state.rivals[0] : state.player;
    if (target && !target.zoneBoss) floatText(target.x, target.y - 74, t(event.lockOn === 'homing' ? 'v2.arch.HOMING_ORB' : 'fct.lockOn'), 'warn');
  }
  function floatText(x, y, message, tone = "info", delay = 0, side = null) {
    if (!message || /HIT!$|^Clash!$|^Launch!$/.test(message)) return;
    if (callLine) {
      if (!/^[+−-]?\d+$/.test(message)) { callLine.say(side ?? sideNear(x, y + 70), message, tone, callNow()); return; }
      x += besideBody(x, y); y += 30;
    }
    // One word at a time over a body: the newest takes the place of the one shown before it. Words sent together or waiting for
    // their turn (attack up, then defense up) are one message and all stay. The combo counter already counts the hits.
    y -= 22;
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i];
      if (n.word && !n.opening && n.age > 0.05 && Math.abs(n.x - x) < 44 && Math.abs(n.y - y) < 96) { recycle(n); numbers.splice(i, 1); }
    }
    if (numbers.length >= 10) recycle(numbers.shift());
    const dodge = tone === "dodge";
    const text = wordPool.pop() ?? makeText(true);
    text.text = message; text.style.fill = WORD_TONES[tone] ?? WORD_TONES.info; text.visible = delay <= 0; text.alpha = 1;
    let ghost = null;
    if (dodge && !reducedMotion) { ghost = wordPool.pop() ?? makeText(true); ghost.text = message; ghost.style.fill = WORD_TONES.dodge; ghost.visible = delay <= 0; ghost.alpha = 0.35; }
    const offset = stackOffset(x, y);
    // Rises 24 px (dodge) or 30 px on a shallow arc, then fades.
    const opening=bossArt && message===t("relay.bossKneel");
    const life = opening ? 1.24 : dodge ? 0.45 : 0.75, rise = dodge ? 24 : 30;
    numbers.push({ text, ghost, opening, word: true, x: x + offset.x + (dodge ? 18 : 0), y: y + offset.y, vx: reducedMotion ? 0 : (dodge ? 30 : 0),
      vy: reducedMotion ? -rise / life : -2 * rise / life, gravity: reducedMotion ? 0 : 2 * rise / (life * life), age: -delay, life });
  }
  function updateNumbers(dt) {
    for (let i = numbers.length - 1; i >= 0; i--) {
      const n = numbers[i];
      const waiting = n.age < 0;
      n.age += dt;
      if (waiting) {
        if (n.age < 0) continue;
        n.text.visible = true;
        if (n.ghost) n.ghost.visible = true;
      }
      if (n.age >= n.life) { recycle(n); numbers.splice(i, 1); continue; }
      if (!reducedMotion) n.vy += n.gravity * dt;
      n.x += n.vx * dt; n.y += n.vy * dt;
      const t = n.age / n.life;
      if (n.bump > 0) n.bump = Math.max(0, n.bump - dt);
      n.text.position.set(n.x, n.y);
      const popScale = n.bump > 0 ? 1 + (n.bump / 0.14) * 0.55 : (n.age < 0.1 ? (n.word ? 1.3 - 3 * n.age : 1.7 - 7 * n.age) : 1);
      n.text.scale.set(n.opening ? 2 : n.blocked ? .75 : reducedMotion ? 1 : popScale);
      n.text.alpha = t > 0.7 ? (1 - t) / 0.3 : 1;
      if (n.ghost) { n.ghost.position.set(n.x - n.vx * 0.06, n.y - n.vy * 0.06); n.ghost.scale.copyFrom(n.text.scale); n.ghost.alpha = n.text.alpha * 0.35; }
    }
  }
  /** A contact: a saturated halo under a white-hot core (additive). */
  function contact(x, y, tint) {
    spawn({ x, y, texture: textures.glow, tint, scale: 0.9, scaleTo: 0.25, life: 0.16, alpha: 0.8 });
    spawn({ x, y, texture: textures.glow, tint: 0xffffff, scale: 0.4, scaleTo: 0.1, life: 0.12 });
  }
  function puff(x, y, tint, count = 4, size = 1.2) {
    // Pure PixelFX mode: never paint blurry cartoon smoke blobs over crisp 16-bit sprites!
    if (purePixelFx) return;
    for (let i = 0; i < (rich ? count : 2); i++) {
      spawn({ x: x + (i - count / 2) * 6, y, vx: (i - count / 2) * 18, vy: -50 - i * 10, texture: textures.soft, tint, scale: size * 0.5, scaleTo: size,
        life: 0.7, alpha: 0.55, add: false, drag: 1.5 });
    }
  }
  function updateParticles(dt) {
    for (let i = live.length - 1; i >= 0; i--) {
      const p = live[i];
      p.age += dt;
      if (p.age >= p.life) {
        p.sprite.visible = false; particles.removeChild(p.sprite); pool.push(p.sprite);
        live[i] = live[live.length - 1]; live.pop();
        continue;
      }
      const t = p.age / p.life;
      p.vx *= 1 - Math.min(1, p.drag * dt); p.vy *= 1 - Math.min(1, p.drag * dt);
      p.vy += p.gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.sprite.position.set(p.x, p.y);
      p.sprite.scale.set(p.scale + (p.scaleTo - p.scale) * t);
      p.sprite.alpha = p.alpha * (1 - t * t);
      if (p.align) p.sprite.rotation = Math.atan2(p.vy, p.vx);
      else if (p.spin) p.sprite.rotation += p.spin * dt;
    }
  }
  const ghosts = [];
  function afterimage(x, y, facing, sourceSprite = playerView.sprite, tint = 0x6ff7ff, blend = "add", own = null) {
    if (reducedMotion || !sourceSprite?.texture) return;
    if (!rich || ghosts.length > 10) return;
    const sprite = new PIXI.Sprite(sourceSprite.texture);
    sprite.anchor.copyFrom(sourceSprite.anchor);
    // It is left in the shape the fighter itself is shown in: made before that is settled, it is settled here.
    const [wide, tall] = own ? actedShape(sourceSprite.scale.x / own.x, sourceSprite.scale.y / own.y) : [1, 1];
    if (own) sprite.scale.set(own.x * wide, own.y * tall); else sprite.scale.copyFrom(sourceSprite.scale);
    sprite.rotation = sourceSprite.rotation ?? 0;
    sprite.position.set(x, y); sprite.tint = tint; sprite.alpha = 0.48; sprite.blendMode = blend;
    particles.addChild(sprite);
    ghosts.push({ sprite, life: 0.26, age: 0 });
  }

  // ------------------------------------------------------------------ relay looks (stage two, 2026-10-28)
  // Drawing only: hit-stop holds the fighters' drawn frames while the
  // simulation keeps stepping; charge orbs and impact bursts read events.
  const relayMode = state.gameMode === 'RELAY';
  const relayElementOf = (team) => team === 'player' ? relayPartner(state.player.formPartnerId ?? state.player.partnerId)?.element ?? null
    : RELAY_ROSTER.find(p => p.speciesId === (state.rivals.find(r => r.active && r.hp > 0) ?? state.rivals[0])?.speciesId)?.element ?? null;
  const relayLook = (moveId, team) => relayEffectStyle(moveId, relayElementOf(team === 'player' ? 'player' : 'rival'));
  const IMPACTS = {
    star: { count: 7, speed: 240, texture: 'spark' }, leaf: { count: 6, speed: 200, texture: 'relayLeaf', scale: 0.32, spin: 6 },
    puff: { count: 6, speed: 120, texture: 'glow', scale: 0.4 }, blast: { count: 12, speed: 320, texture: 'spark', ring: 54 },
    spark: { count: 8, speed: 300, texture: 'spark' }, ember: { count: 8, speed: 200, texture: 'spark', gravity: -160 },
    drop: { count: 8, speed: 220, texture: 'dot', gravity: 520 }, shard: { count: 7, speed: 260, texture: 'shard', gravity: 380 },
    rock: { count: 7, speed: 230, texture: 'relayRock', scale: 0.22, gravity: 560, spin: 5 }, ring: { count: 0, ring: 44 }
  };
  function relayImpact(x, y, fx) {
    const recipe = IMPACTS[fx.impact] ?? IMPACTS.star;
    if (recipe.count) burst(x, y, { count: recipe.count, speed: recipe.speed, tint: fx.tint, spin: recipe.spin ?? 0,
      texture: textures[recipe.texture] ?? textures.spark, scale: recipe.scale ?? 1.4, gravity: recipe.gravity ?? 0, life: 0.4 });
    if (recipe.ring) ring(x, y, recipe.ring, fx.tint, 0.3);
  }
  // Stage three: cover debris in the block's material and the timed arena zones.
  const COVER_CHIP = { STONE: 0xb7bec2, WOOD: 0xb07b48, BASALT: 0x5a4a4f, CORAL: 0xf2c7b8, ICE: 0xd6f3fb, SANDSTONE: 0xe0c08a, CRYSTAL: 0x8ff3ff, METAL: 0x9aa8b6 };
  const ZONE_TINT = { ECHO: 0xc79bff, BLOOM: 0x8be37a, VENT: 0xff8a3c, TIDE: 0x6fd8ff, UPDRAFT: 0xd8f0ff, RECHARGE: 0xffe066 };
  // PbRank Pure-Pixel Ground Skid Marks (1.45s), 3D Bouncing Pixel Debris (gravity -260, bounce 0.28x),
  // and Periodic Arena Energy Orbs (beam looks remain 100% owned by PixelFX kit).
  const skidMarks = [];
  const debris3D = [];
  const skidGfx = new PIXI.Graphics(); skidGfx.label = "pbRank skid marks";
  groundVfx.addChild(skidGfx);
  const debrisGfx = new PIXI.Graphics(); debrisGfx.label = "pbRank 3d pixel debris";
  particles.addChild(debrisGfx);
  const orbGfx = new PIXI.Graphics(); orbGfx.label = "pbRank arena energy orbs"; orbGfx.blendMode = "add";
  objects.addChild(orbGfx);

  function addSkidMark(x, y, vx, vy, dash = false) {
    if (reducedMotion) return;
    const len = Math.hypot(vx, vy) || 1;
    if (elementFx?.footDust?.({ x, y: y + 4, dx: vx / len, dy: vy / len, dash })) return;
    const lifetime = dash ? .42 : 1.45;
    skidMarks.push({ x, y: y + 4, dx: vx / len, dy: vy / len, life: lifetime, maxLife: lifetime, dash });
    if (skidMarks.length > 48) skidMarks.shift();
  }

  function spawnDebris3D(x, y, { count = 7, color = 0xc8c0b4, speed = 160 } = {}) {
    if (reducedMotion) return;
    const cap3d = rich ? 64 : 28;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const spd = speed * (0.45 + Math.random() * 0.85);
      debris3D.push({
        x, y, z: 8 + Math.random() * 18,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.72, vz: 95 + Math.random() * 145,
        color, size: 3 + Math.floor(Math.random() * 3), life: 0.75 + Math.random() * 0.45, maxLife: 1.2
      });
      if (debris3D.length > cap3d) debris3D.shift();
    }
  }

  function updatePbRankEffects(dt) {
    skidGfx.clear();
    for (let i = skidMarks.length - 1; i >= 0; i--) {
      const s = skidMarks[i];
      s.life -= dt;
      if (s.life <= 0) { skidMarks.splice(i, 1); continue; }
      const alpha = clamp(s.life / s.maxLife, 0, 1) * 0.42;
      const px = -s.dy * 5, py = s.dx * 5;
      if (s.dash) {
        const progress = 1 - s.life / s.maxLife;
        const dustAlpha = .82 * (1 - progress);
        const spread = 3 + 6 * progress, drift = 3 + 10 * progress;
        for (const side of [-1, 1]) {
          const x = Math.round(s.x - s.dx * drift - s.dy * spread * side);
          const y = Math.round(s.y - s.dy * drift + s.dx * spread * side - 13 * progress);
          const r = 3 + Math.round(Math.sin(progress * Math.PI) * 3);
          skidGfx.poly([x-r,y-1,x-1,y-r,x+r-1,y-r,x+r+1,y,x+r-1,y+3,x-r+1,y+3]).fill({ color: 0x877f75, alpha: dustAlpha });
          skidGfx.rect(x-r+1,y-r+1,r+1,r).fill({ color: 0xd2c6af, alpha: dustAlpha });
        }
      }
      skidGfx.moveTo(s.x + px - s.dx * 5, s.y + py - s.dy * 5).lineTo(s.x + px + s.dx * 5, s.y + py + s.dy * 5)
        .stroke({ color: 0x3b2f24, width: 2, alpha });
      skidGfx.moveTo(s.x - px - s.dx * 5, s.y - py - s.dy * 5).lineTo(s.x - px + s.dx * 5, s.y - py + s.dy * 5)
        .stroke({ color: 0x3b2f24, width: 2, alpha });
    }
    debrisGfx.clear();
    for (let i = debris3D.length - 1; i >= 0; i--) {
      const d = debris3D[i];
      d.life -= dt;
      if (d.life <= 0) { debris3D.splice(i, 1); continue; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      d.vz -= 260 * dt;
      if (d.z <= 0) {
        d.z = 0;
        d.vz = Math.abs(d.vz) * 0.28;
        d.vx *= 0.65; d.vy *= 0.65;
      }
      const alpha = clamp(d.life / 0.35, 0, 1);
      debrisGfx.rect(Math.round(d.x - d.size * 0.5), Math.round(d.y - 1), d.size, 2).fill({ color: 0x090d16, alpha: alpha * 0.35 });
      const py = Math.round(d.y - d.z);
      debrisGfx.rect(Math.round(d.x - d.size * 0.5), py - d.size, d.size, d.size).fill({ color: d.color, alpha }).stroke({ color: 0x161b26, width: 1, alpha });
    }
    orbGfx.clear();
    if (relayMode && state.energyOrbs?.length) {
      orbGfx.zIndex = 900;
      for (const orb of state.energyOrbs) {
        const bob = reducedMotion ? 0 : Math.sin(elapsed * 5 + orb.id) * 4;
        const pulse = 0.72 + 0.28 * Math.sin(elapsed * 7 + orb.id);
        const ox = orb.x, oy = orb.y - 14 + bob;
        orbGfx.ellipse(orb.x, orb.y + 4, 12, 5).fill({ color: 0x090d16, alpha: 0.35 });
        orbGfx.poly([ox, oy - 11, ox + 10, oy, ox, oy + 11, ox - 10, oy]).fill({ color: 0x38bdf8, alpha: 0.85 * pulse }).stroke({ color: 0xffe066, width: 2, alpha: 0.95 });
        orbGfx.poly([ox, oy - 5, ox + 5, oy, ox, oy + 5, ox - 5, oy]).fill({ color: 0xffffff, alpha: 0.95 });
      }
    }
  }

  function relayCoverHit(event, broken) {
    const tint = COVER_CHIP[event.material] ?? 0xffffff;
    spawnDebris3D(event.x, event.y, { count: broken ? 18 : 7, color: tint, speed: broken ? 220 : 135 });
    if (!purePixelFx) {
      burst(event.x, event.y - 22, { count: broken ? 16 : event.weak ? 8 : 4, speed: broken ? 240 : 140, tint, texture: textures.relayRock ?? textures.shard,
        scale: broken ? 0.3 : 0.2, gravity: 520, life: broken ? 0.8 : 0.45, spin: 6 });
      if (event.weak) ring(event.x, event.y - 20, 40, 0xffe066, 0.25);
    }
    // Refinement pass 2: the block's own baked chip / break burst over the rock particles.
    if (typeof elementFx?.prop === 'function') elementFx.prop({x: event.x, y: event.y, material: event.material, broken, weak: event.weak});
    if (broken) { camera.addTrauma(0.32); }
    else camera.addTrauma(event.weak ? 0.12 : 0.05);
  }
  // An arc that starts its own path: Graphics.arc() alone joins its first point to the
  // previous one (or the world origin), which drew long lines across the field (Owner 2026-11-05).
  const arcPath = (gfx, x, y, r, a0, a1) => gfx.moveTo(x + Math.cos(a0) * r, y + Math.sin(a0) * r).arc(x, y, r, a0, a1);
  const zoneGfx = new PIXI.Graphics(); zoneGfx.label = "arena relay zones"; zoneGfx.blendMode = "add";
  cellFx.addChild(zoneGfx);
  function drawArenaZones() {
    const arena = state.relay?.arena;
    zoneGfx.clear();
    if (!arena) return;
    for (const site of arena.fissures ?? []) {
      const { x, y } = site;
      zoneGfx.roundRect(x - cell, y - cell / 2, cell * 2, cell, 3).fill({ color: 0xff571c, alpha: .28 })
        .stroke({ color: 0xffb34f, width: 3 });
      zoneGfx.moveTo(x - 28,y + 5).lineTo(x - 12,y - 6).lineTo(x - 4,y + 4)
        .lineTo(x + 9,y - 8).lineTo(x + 28,y + 2).stroke({ color: 0xffe6a6, width: 4 });
      const ticks = Math.ceil(arena.remaining);
      for (let k = 0; k < ticks; k++) zoneGfx.rect(x - 12 + k * 9, y - 26, 6, 6).fill(0xffd268);
    }
    if (arena.kind && arena.phase !== 'DORMANT') {
      const tint = ZONE_TINT[arena.kind] ?? 0xffffff, active = arena.phase === 'ACTIVE';
      const pulse = reducedMotion ? 0.7 : 0.55 + 0.35 * Math.sin(elapsed * (active ? 5 : 9));
      // The lava field also uses VENT. Its plus/check marks are a missing-art fallback.
      const painted = field?.supports(arena.kind);
      const rival = state.rivals.find(r => r.active && r.hp > 0);
      for (const zone of arena.zones) {
        if (painted) {
          const progress = (body, team) => active && body && Math.hypot(body.x-zone.x,body.y-zone.y) <= zone.radius ? arena.channel?.[team] : 0;
          field.zone(arena.kind, zone, arena.phase, arena.claimed?.[0], progress(state.player,0), progress(rival,1), arena.remaining);
          continue;
        }
        if (grid.map.basaltPilot) {
          const spent = arena.claimed[0];
          const color = spent ? 0xa6b7b1 : active ? 0x68ffdb : 0xffd15a;
          zoneGfx.circle(zone.x, zone.y, zone.radius).stroke({ color, width: active ? 5 : 3, alpha: .8 });
          if (spent) zoneGfx.moveTo(zone.x-13,zone.y).lineTo(zone.x-3,zone.y+10).lineTo(zone.x+15,zone.y-12).stroke({color,width:5});
          else if (active) {
            zoneGfx.rect(zone.x-13,zone.y-3,26,6).fill(color);
            zoneGfx.rect(zone.x-3,zone.y-13,6,26).fill(color);
          }
          continue;
        }
        if (purePixelFx) {
          if (!zoneSigil(zone, tint, active ? 0.85 : 0.42)) {
            zoneGfx.circle(zone.x, zone.y, zone.radius).fill({ color: tint, alpha: active ? 0.1 + 0.04 * pulse : 0.05 }).stroke({ color: tint, width: active ? 2.5 : 1.5, alpha: active ? 0.82 : 0.48 });
          } else {
            zoneGfx.circle(zone.x, zone.y, zone.radius).stroke({ color: tint, width: active ? 2.5 : 1.5, alpha: active ? 0.72 + 0.16 * pulse : 0.45 });
          }
          continue;
        }
        if (active) {
          zoneGfx.circle(zone.x, zone.y, zone.radius).fill({ color: tint, alpha: 0.14 + 0.08 * pulse });
          zoneGfx.circle(zone.x, zone.y, zone.radius * 0.72).stroke({ color: 0xffffff, width: 1.8, alpha: 0.45 * pulse });
        }
        zoneGfx.circle(zone.x, zone.y, zone.radius).stroke({ color: tint, width: active ? 3.5 : 2, alpha: active ? 0.88 : pulse });
        for (let i = 0; i < 6; i++) {
          const a0 = elapsed * (active ? 1.4 : 0.7) + (i * TAU) / 6;
          arcPath(zoneGfx, zone.x, zone.y, zone.radius - 6, a0, a0 + 0.28).stroke({ color: 0xffffff, width: 2.5, alpha: active ? 0.75 : 0.4 });
        }
        if (!active) zoneGfx.circle(zone.x, zone.y, zone.radius * (1 - (arena.remaining % 1))).stroke({ color: tint, width: 1.5, alpha: 0.5 });
      }
      const pChan = arena.channel?.[0] ?? 0;
      if (!painted && active && pChan > 0) {
        const zone = arena.zones.find(z => Math.hypot(state.player.x - z.x, state.player.y - z.y) <= z.radius);
        if (zone) arcPath(zoneGfx, zone.x, zone.y, zone.radius + 8, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(pChan / 0.7, 0, 1)).stroke({ color: 0xffffff, width: 4.5, alpha: 0.95 });
      }
      const rChan = arena.channel?.[1] ?? 0;
      const activeRival = state.rivals?.find(r => r.active && r.hp > 0);
      if (!painted && active && rChan > 0 && activeRival) {
        const zone = arena.zones.find(z => Math.hypot(activeRival.x - z.x, activeRival.y - z.y) <= z.radius);
        if (zone) arcPath(zoneGfx, zone.x, zone.y, zone.radius + 12, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(rChan / 0.7, 0, 1)).stroke({ color: 0xff4a6a, width: 4, alpha: 0.9 });
      }
      if (!painted && !purePixelFx && active && !reducedMotion && rich && Math.floor(elapsed * 8) !== Math.floor((elapsed - 1 / 60) * 8))
        for (const zone of arena.zones) spawn({ x: zone.x + (Math.random() - 0.5) * zone.radius, y: zone.y + (Math.random() - 0.3) * zone.radius * 0.6, vy: -50, texture: textures.glow, tint, scale: 0.18, scaleTo: 0.05, life: 0.6, alpha: 0.7 });
    }
    const sc = arena.superCore;
    if (sc && sc.phase !== 'DORMANT') {
      const active = sc.phase === 'ACTIVE';
      const pulse = reducedMotion ? 0.8 : 0.6 + 0.35 * Math.sin(elapsed * 7);
      if (field?.zone('SUPER_CORE', sc, sc.phase, sc.claimed, sc.channel, 0, sc.remaining)) return;
      if (purePixelFx) {
        if (!zoneSigil(sc, 0xffe066, active ? 0.9 : 0.5)) {
          zoneGfx.circle(sc.x, sc.y, sc.radius).fill({ color: 0xffe066, alpha: active ? 0.14 : 0.06 }).stroke({ color: 0xffe066, width: active ? 3 : 2, alpha: active ? 0.92 : 0.6 });
        } else {
          zoneGfx.circle(sc.x, sc.y, sc.radius).stroke({ color: 0xffe066, width: active ? 3 : 2, alpha: active ? 0.8 + 0.15 * pulse : 0.55 });
        }
      } else {
        zoneGfx.circle(sc.x, sc.y, sc.radius).fill({ color: 0xffe066, alpha: active ? 0.18 + 0.08 * pulse : 0.08 });
        zoneGfx.circle(sc.x, sc.y, sc.radius).stroke({ color: 0xffe066, width: active ? 4 : 2.5, alpha: active ? 0.95 : 0.65 });
        zoneGfx.circle(sc.x, sc.y, sc.radius * 0.66).stroke({ color: 0x6ff7ff, width: 2.5, alpha: 0.8 * pulse });
        for (let i = 0; i < 8; i++) {
          const a0 = -elapsed * 1.8 + (i * TAU) / 8;
          arcPath(zoneGfx, sc.x, sc.y, sc.radius - 7, a0, a0 + 0.25).stroke({ color: 0xffffff, width: 3, alpha: 0.85 });
        }
      }
      const scChan = typeof sc.channel === "number" ? sc.channel : (sc.channel?.[0] ?? 0);
      if (scChan > 0) {
        arcPath(zoneGfx, sc.x, sc.y, sc.radius + 10, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(scChan / 0.65, 0, 1)).stroke({ color: 0xffffff, width: 5, alpha: 0.95 });
      }
    }
  }
  const pressDue = new Map(); // fighter -> it gives way now, or as soon as it touches down
  /** A listed move has struck, on its last blow: the foe gives way, and in a body slam the one that came down on it too. */
  function pressDown({ moveId, casterId, targetId, final = null }) {
    const slam = BODY_PRESS_MOVES.has(moveId);
    if ((!slam && !FOE_PRESS_MOVES.has(moveId)) || final === false) return;
    for (const [id, due] of pressDue) if (state.time > due.until) pressDue.delete(id); // of one that has left the field
    if (targetId != null) pressDue.set(targetId, { now: slam, until: state.time + 1.5 }); // under a body at once; a thrown one when it is dropped
    if (slam && casterId != null) pressDue.set(casterId, { now: false, until: state.time + 0.7 });
  }
  let hitStop = 0, statusTick = 0, frostTick = 0, frostPulse = 0, koSlowMo = 0, koSlowMoScale = 1, impactSilhouette = false, impactHiddenObjects = null;
  let impactFlashTimer = 0, impactFlashMax = 0.068, impactFocus = null, lastImpactAt = -10;
  // `style` ('white' | 'black') is a staged move's full-screen ink frame: one solid frame, no strobe, no cooldown.
  let impactStyle = null, impactAngle = 0, impactSide = null, impactMoveId = null;
  const hazardArt = {player: null, rival: null};
  const decoyArt = {player: -9, rival: -9}; // when a move last drew its own decoy there; without that picture the plain one is shown
  const decoyDrawn = side => elapsed - decoyArt[side] < 0.25;
  const hazardVisualDelayUntil = { player: 0, rival: 0 };
  // 閃光強度 柔和 (read once per match): the full-screen frame of a heavy blow keeps to its dark phase at a third of the
  // strength. No white frame, no flicker, and nothing on the field is hidden for it.
  const flashPeak = flashScale();
  const triggerImpactFrame = (wx, wy, sec = 0.085, style = null, meta = null) => {
    if (flashPeak < 1) style = null;
    if (reducedMotion || !rich || impactGfx.renderable === false || pbMoveBody(meta?.moveId)?.localImpact) return;
    if (!style && elapsed - lastImpactAt < 1.0) return; // PB-Rank 60f (1.0s) impact-frame cooldown prevents strobe spam
    impactStyle = style;
    impactMoveId = meta?.moveId ?? null;
    impactAngle = Number.isFinite(meta?.angle) ? meta.angle : 0;
    impactSide = meta?.side ?? null;
    lastImpactAt = elapsed;
    impactFlashTimer = Math.max(impactFlashTimer, sec);
    impactFlashMax = Math.max(sec, 0.068);
    impactFocus = { x: wx, y: wy };
  };
  // PB-Ranked Fighting-Game Hit-Feel Director: tiered freeze-frame hitstop + directional spark needles
  // + micro camera zoom-punch + high-contrast anime impact frame + arcade multi-hit combo popups!
  const hitStreak = { player: { count: 0, at: -10 }, rival: { count: 0, at: -10 } };
  const fightingHitSparks = (wx, wy, angle = 0, count = 5, heavy = false) => {
    // Wave 8.1 Single-Owner 1-Move-1-VFX: in purePixelFx mode, elementFx.hit() owns the exact procedural directional burst — zero legacy spark stacking!
    if (purePixelFx || reducedMotion || wx === null || wy === null) return;
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) * 0.5) * 0.28 + (Math.random() - 0.5) * 0.16;
      const a = angle + spread;
      const spd = (heavy ? 420 : 290) + Math.random() * 140;
      spawn({
        x: wx, y: wy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        texture: textures.spark, tint: i % 2 === 0 ? 0xffffff : (heavy ? 0xffe066 : 0xffb347),
        scale: heavy ? 1.25 : 0.85, scaleTo: 0.12, life: heavy ? 0.22 : 0.15, rotation: a, drag: 3.5
      });
    }
  };
  // Use the existing scene clock. Only confirmed, unguarded contacts stop
  // the court. The release, ground beats and dodges never own a second hold.
  function bossContact(heavy, shape) {
    if (reducedMotion) return;
    hitStop = Math.max(hitStop, ({ WINGS:.045, CANNONS:.055, SNUFF:.065 })[shape] ?? (heavy ? .065 : .049));
    camera.addTrauma(heavy ? .79 : .69);
  }
  const lastSingleImpact = new Map();
  const heavyHit = (amount, wx = null, wy = null, { angle = 0, guarded = false, side = null, critical = false, moveId = null, ultimate = false, hitIndex = null, final = null, gold = null, actionId = null, matchId = null } = {}) => {
    if (reducedMotion || !(amount >= 1)) return;
    // PB-Rank 8-System Hit-Feel Director: read exact per-move PB-324 hitFeel when available!
    const pbFeel = moveId ? elementFx?.look?.(moveId)?.pb324?.hitFeel ?? null : null;
    // PB timing, measured on its own previews 2026-11-26: a finisher holds ~0.2-0.4 s with the
    // whole field stopped (see getTimeScale), so a pool move's own hitstop is no longer cut at 0.16 s.
    const pbStop = pbFeel ? Math.min(0.37, pbFeel.hitstop / 60) : 0;
    const pbShake = pbFeel ? Math.min(0.65, pbFeel.shake * 0.36) : 0;
    const pbPunch = pbFeel ? (1 + Math.min(0.08, pbFeel.punch * 0.22)) : 1;
    // Hit-stop tiers (whole field frozen), PB medians: light 100 ms / medium 150 / heavy 220 / ultimate or critical 300.
    // The ink impact frame belongs to ultimates, criticals and moves marked impact only (PB: 10 of 324).
    const finisher = Boolean(ultimate) && !guarded && !pbMoveBody(moveId)?.weatherFinisher;
    // A scripted move that shows the ink impact frame in its reference shows it here too (on every hit, or
    // only on the first / last strike of a multi-hit blow).
    const frameCue = moveId ? pbMoveBody(moveId)?.impactFrame : null;
    if (frameCue === 'once' && !guarded && actionId != null) {
      const key = matchId + '/' + actionId;
      if (lastSingleImpact.get(side) === key) {
        camera.addTrauma(0.10);
        return;
      }
      lastSingleImpact.set(side, key);
    }
    const frameNow = frameCue === 'once' || frameCue === true ? hitIndex == null || final !== false : frameCue === 'final' ? final === true : frameCue === 'first' ? hitIndex === 0 : typeof frameCue === 'number' ? hitIndex === frameCue : false;
    // The full-screen black or white frame belongs to the big blows (Owner 2026-12-29: 「黑白閃光很密」): specials, criticals, 45
    // damage and up, the last blow of a combo. Small blows between two of them keep their stop, shake and white body flash.
    const frameGap = ultimate || critical || amount >= 45 ? 0 : final === true && hitIndex >= 1 ? 0.7 : 1.4;
    if (relayMode && !guarded && wx !== null && wy !== null && frameNow && elapsed - lastImpactAt >= frameGap) {
      const style = gold != null ? (gold ? 'black' : 'white') : pbMoveBody(moveId)?.impactStyle ?? 'white';
      triggerImpactFrame(wx, wy, 0.085, Array.isArray(style) ? style[0] : style, { angle, side, moveId });
      if (Array.isArray(style) && style[1]) impactQueued = { style: style[1], at: elapsed + 0.085, wx, wy, angle, side, moveId };
    }
    // The quick strikes of a multi-hit blow keep the fight moving: a small shake, no freeze.
    const ownShake = ownShakeOf(moveId);
    if (hitIndex != null && final === false && !(frameCue === 'first' && hitIndex === 0)) { camera.addTrauma(ownShake === null ? 0.1 : ownShake * 0.5); return; }
    const heavy = (amount >= 28 || Boolean(pbFeel?.impact)) && !guarded;
    const medium = amount >= 16 && !guarded;
    // A light kick or throw can fall below the damage threshold. Keep the quick
    // contacts moving and give only the confirmed last hit a short stop.
    const lightFinish = final === true && (moveId === 'pb-305' || moveId === 'pb-312');
    const light = (amount >= 6 || lightFinish) && !guarded;
    if (critical || finisher) {
      hitStop = Math.max(hitStop, Math.max(0.3, pbStop));
      camera.addTrauma(Math.max(ownShake ?? 0, brawlerHitShake(pbFeel?.shake, { critical, finisher })));
      camera.focusBoost(Math.max(1.055, pbPunch), 0.2);
      camera.impactPunch?.(Math.max(1.055, pbPunch), 0.20);
      if (relayMode && wx !== null && wy !== null) triggerImpactFrame(wx, wy, 0.1, null, { angle, side, moveId });
      fightingHitSparks(wx, wy, angle, 8, true);
    } else if (heavy) {
      hitStop = Math.max(hitStop, Math.max(0.22, pbStop));
      camera.addTrauma(Math.max(ownShake ?? 0, brawlerHitShake(pbFeel?.shake, { heavy: true })));
      camera.focusBoost(Math.max(1.045, pbPunch), 0.16);
      camera.impactPunch?.(Math.max(1.042, pbPunch), 0.16);
      if (relayMode && wx !== null && wy !== null && pbFeel?.impact) triggerImpactFrame(wx, wy, 0.075, null, { angle, side, moveId });
      fightingHitSparks(wx, wy, angle, 7, true);
    } else if (medium) {
      hitStop = Math.max(hitStop, Math.max(0.15, pbStop));
      camera.addTrauma(Math.max(ownShake ?? 0, brawlerHitShake(pbFeel?.shake, { medium: true })));
      camera.focusBoost(Math.max(1.024, pbPunch), 0.12);
      fightingHitSparks(wx, wy, angle, 5, false);
    } else if (light) {
      hitStop = Math.max(hitStop, Math.max(0.1, Math.min(pbStop, 0.15)));
      camera.addTrauma(Math.max(ownShake ?? 0, brawlerHitShake(pbFeel?.shake, { light: true })));
      fightingHitSparks(wx, wy, angle, 3, false);
    }
    if (relayMode && side && !guarded && wx !== null && wy !== null) {
      const st = hitStreak[side];
      st.count = (elapsed - st.at <= 1.85) ? st.count + 1 : 1;
      st.at = elapsed;
      if (st.count >= 2) floatText(wx + 36, wy - 76, `${st.count} HIT!`, st.count >= 4 ? "crit" : "dodge");
    }
  };
  const casterSpecies = (event) => event.team === 'player' || event.casterId === state.player.id ? state.player.speciesId
    : (state.rivals ?? []).find(r => r.id === event.casterId)?.speciesId ?? null;
  const lastRelease = { player: null, rival: null };
  // 3v3 trial: a hit is dressed as the move that made it (its contact names the attack), not as whatever the striker
  // released last - a missed power move used to turn the next small hit into a power-move freeze (review 2026-11-30).
  // Hits with no attack behind them (burns, weather, terrain) get the plain dressing.
  const releasedActions = new Map();
  // Moves that met another one in the air (rules: dataArenaReactions.js): an action is "held" while the two streams push,
  // then "over" if it lost, or "burnt". Its pictures end where the two met, not at the foe.
  const metActions = new Map();
  const endAction = (actionId, now, at = null) => { metActions.set(actionId, { now, at }); if (metActions.size > 24) metActions.delete(metActions.keys().next().value); };
  function duelHead(duel) {
    const rise = flightRise(duel.water.casterId) * (1 - duel.s) + flightRise(duel.fire.casterId) * duel.s, dx = duel.fire.o.x - duel.water.o.x, dy = duel.fire.o.y - duel.water.o.y, d = Math.hypot(dx, dy) || 1;
    return { x: duel.x, y: duel.y - BEAM_ELEVATION - rise, floor: duel.y, footY: duel.y, ax: dx / d, ay: dy / d, head: true };
  }
  const inDuel = (actionId) => { const { duel } = state; return duel && actionId != null && (duel.water.actionId === actionId || duel.fire.actionId === actionId) ? duel : null; };
  const metNow = (actionId) => (inDuel(actionId) ? 'held' : metActions.get(actionId)?.now ?? null);
  const metAt = (actionId) => { const duel = inDuel(actionId); return duel ? duelHead(duel) : metActions.get(actionId)?.at ?? null; };
  let lastHead = null;
  /** Wind, a gathered mind, thirsty wood (rules: dataArenaAirReactions.js). */
  function airBeat(event) {
    const at = { x: event.x, y: event.y - BEAM_ELEVATION, floor: event.y }, spot = { x: at.x, y: at.y, footY: at.floor };
    const shotNow = (id) => { const shot = state.projectiles.find((one) => one.id === id); return shot && { x: shot.x, y: shot.y - BEAM_ELEVATION }; };
    if (event.kind === 'BLOWN') { if (event.whole) endAction(event.actionId, 'burnt', spot); elementFx.reaction('blown', { ...event, ...at }); }
    else if (event.kind === 'SNUFFED') { if (event.stream) endAction(event.actionId, 'burnt', spot); elementFx.reaction('snuffed', { ...event, ...at, mouth: event.mouth && { x: event.mouth.x, y: event.mouth.y - BEAM_ELEVATION } }); }
    else if (event.kind === 'FANNED') elementFx.reaction('fanned', { ...at, basic: event.basic, ax: -event.dirX, ay: -event.dirY, follow: event.shotId == null ? null : () => shotNow(event.shotId) });
    else if (event.kind === 'SEIZED') elementFx.reaction('seized', { ...event, ...at, follow: () => shotNow(event.shotId) });
    else if (event.kind === 'RETURNED') { elementFx.reaction('returned', { ...event, ...at, follow: () => shotNow(event.shotId) }); if (!event.order) camera.addTrauma(0.14); }
    else if (event.kind === 'DROPPED') elementFx.reaction('dropped', at);
    else if (event.kind === 'DRINK') {
      endAction(event.water, 'burnt', spot);
      const carrier = event.log ? bodyCenter(casterBody({ casterId: event.casterId })) : null;
      elementFx.reaction('drink', { ...at, log: event.log, mouth: { x: event.mouth.x, y: event.mouth.y - BEAM_ELEVATION }, follow: event.log ? () => (casterBody({ casterId: event.casterId })?.lunge ? carrier() : null) : () => shotNow(event.shotId) });
      camera.addTrauma(0.12);
    }
  }
  const hitSource = (event, side) => {
    if (state.relayRules !== 'pb') return lastRelease[side];
    const id = event.contact?.actionId;
    return id != null ? releasedActions.get(id) ?? null : null;
  };
  function visualHitIndex(contact, release) {
    if (contact?.hitIndex != null || release.moveId !== 'pb-298' || contact?.targetId == null) return contact?.hitIndex ?? null;
    // Relay reports both punch contacts on the same action without a strike ordinal.
    const targets = release.punchTargets ??= new Set();
    const repeat = targets.has(contact.targetId);
    targets.add(contact.targetId);
    return repeat ? 1 : 0;
  }
  // The player's slot stays one body through a switch: what was aimed at the one called back stays on the spot it left.
  let playerSwitches = 0;
  const bodyCenter = (target, useWaist = false, gold = null) => {
    const read = readCenter(target, useWaist, gold);
    if (target !== state.player) return read;
    const met = playerSwitches;
    let last = null;
    return () => { if (met === playerSwitches || !last) last = read(); return last; };
  };
  const readCenter = (target, useWaist, gold) => () => {
    if (!target || target.hp <= 0) return null;
    const cv = casterView(target.id);
    const waist = useWaist && cv ? cv.waistPoint() : null;
    return { x: waist?.waistX ?? (cv ? cv.visualX() : target.x), y: waist?.waistY ?? (cv ? cv.visualY() : target.y - 30),
      moveId: target.cast?.moveId ?? target.lunge?.moveId, footY: target.y, coffinHeld: (target.coffinHeldUntil ?? 0) > state.time, coffinAction: target.coffinAction, confuseAction:target.confuseAction, confused:(target.confusedUntil ?? 0)>state.time, airZ: target.airZ ?? 0, struckAgo: state.time - (target.lastStruckAt ?? -Infinity), asleep: target.sleep > 0, tkHeld: Boolean(target.tkHeld), gold };
  };
  // Read the current bolt's remaining travel, without moving it or changing collision.
  // A water arc ends at the near edge of the hitbox, where the torso flash takes over.
  function waterFlight(shot, target) {
    if (!shot || !target) return null;
    const speed = Math.hypot(shot.vx, shot.vy);
    if (!speed) return null;
    const distance = Math.hypot(shot.x - target.x, shot.y - target.y);
    return Math.max(1 / 60, (distance - shot.radius - target.radius) / speed);
  }
  function approachingTorso(shot, target) {
    const flight = waterFlight(shot, target);
    if (!flight || target.hp <= 0) return null;
    const dx = target.x - shot.x, dy = target.y - shot.y;
    // Don't bend a miss into a hit. Only bridge the collision radius on the last few frames.
    if (dx * shot.vx + dy * shot.vy <= 0 ||
        Math.abs(dx * shot.vy - dy * shot.vx) > (shot.radius + target.radius) * Math.hypot(shot.vx, shot.vy)) return null;
    const at = struckAt(target, target.x, target.y);
    return { flight, x: at.x, y: at.y };
  }
  const bodyFoot = (target) => () => target && target.hp > 0 ? { x: target.x, y: target.y } : null;
  /** Where a blow lands on a body: its drawn torso and the floor it is drawn on (raised floors, ice), so a hit sits on
   *  the body whatever its size and wherever it stands. Falls back to the old 30 px above the sim feet. */
  const struckAt = (target, x, y) => {
    const cv = target ? casterView(target.id) : null;
    return { x: cv ? cv.visualX() : x, y: cv ? cv.visualY() : y - 30, groundY: y - floorOffset(x, y) };
  };
  const casterBody = (event) => event.team === 'player' || event.casterId === state.player.id ? state.player
    : (state.rivals ?? []).find(r => r.id === event.casterId) ?? null;
  openMoveShows((casterId) => { const body = casterBody({ casterId }); return body ? `${body === state.player ? 'own' : 'foe'}:${body.speciesId}` : null; }, (actionId) => state.shows?.get(actionId) ?? null);

  // ------------------------------------------------------------------ events -> presentation
  const elementTint = { BURN: 0xff7a2a, DROWN: 0x4fc3ff, STEAM: 0xeef7ff, FROST: 0xb8f0ff, CRYO_BRIDGE: 0xb8f0ff };
  const areaActions = new Map();
  let areaFrame = null;
  function activeAreaFrame() {
    if (!areaActions.size) return null;
    let bounds = null;
    function include(x, y, radius) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      bounds ??= { left: x, right: x, top: y, bottom: y };
      bounds.left = Math.min(bounds.left, x-radius); bounds.right = Math.max(bounds.right, x+radius);
      bounds.top = Math.min(bounds.top, y-radius); bounds.bottom = Math.max(bounds.bottom, y+radius);
    }
    for (const [id, shot] of areaActions) {
      const body = casterBody(shot.event);
      const objects = [state.zones, state.projectiles, state.shockwaves, state.groundSpikes, state.beams]
        .flatMap(items => items?.filter(o => o.actionId === id && !o.dead) ?? []);
      for (const patch of state.puddles) {
        if (!patch.done && patch.cameraActionIds?.includes(id)) objects.push(patch);
      }
      const acting = body?.action?.id === id && (body.cast || body.recovery > 0 || body.lunge || body.flurry
        || body.tkSlam || body.grabSlam || body.leapSlam || body.burrow || body.beam);
      if (!acting && !objects.length) { areaActions.delete(id); continue; }
      const g = shot.event.framing;
      if (g.kind === "CIRCLE") include(g.x,g.y,g.radius);
      else {
        include(g.x,g.y,0);
        include(g.x + Math.cos(g.angle)*g.length, g.y + Math.sin(g.angle)*g.length, g.extent);
      }
      for (const o of objects) include(o.x ?? o.startX, o.y ?? o.startY, o.radius ?? 0);
    }
    return bounds;
  }
  /** Which cast a drawn windup belongs to: the caster and its action. */
  const castTagOf = (event) => event?.casterId != null && event?.actionId != null ? `${event.casterId}:${event.actionId}` : null;
  const bodyOf = side => side === 'rival' ? (state.rivals ?? []).find(r => r.active && r.hp > 0) ?? state.rivals?.[0] : state.player;
  const paletteOf = body => elementFx?.look?.(body?.kit?.moves?.[0])?.paletteKey ?? 'light';
  function handleEvents(events) {
    for (const event of events) {
      if (landscapeRelay && event.framing) areaActions.set(event.actionId, { event });
      if (event.type === "WEAPON_BACK") elementFx?.recallWeapon?.({ ...event, speciesId: casterSpecies(event) });
      if (event.type === "CAST_INTERRUPTED") {
        areaActions.delete(event.actionId);
        // Owner 2026-12-12 「施放到一半結果衝刺然後結果招式還在放」: a cast cut short (a dash, a guard, a stun) stops drawing at
        // once; its windup, telegraph and screen dim do not play on where the body stood.
        elementFx?.cancel?.(castTagOf(event));
        // Only the cut cast's own dim ends; another fighter's darkening (its blow may be what cut this cast) plays on.
        if (sceneDimTag != null && sceneDimTag === castTagOf(event) && sceneDimUntil > elapsed) { sceneDimUntil = elapsed; sceneDimTag = null; }
      }
      if (!purePixelFx && (event.type === 'CAST' || event.type === 'ULT_CAST')) atlas.request(event.moveId);
        if (event.type === 'ROUND_INTRO') {atlas.clear(); activeGuard = null; atlasLunges.clear(); actionEvents.clear(); hitTimes.clear(); comboBeats.clear();playerView.resetAction();mateView.resetAction();bossView?.resetAction();for(const view of rivalViews.values())view.resetAction();}
      else if (['PLAYER_DOWN', 'PLAYER_RESPAWN'].includes(event.type)) actionEvents.delete(state.player.id);
      else if (['CAST', 'ULT_CAST', 'CAST_RELEASE', 'CAST_INTERRUPTED'].includes(event.type)) actionEvents.set(event.casterId, event);
      if (state.relayRules === 'pb') {
        if (event.type === 'RELAY_SWITCH' || event.type === 'PLAYER_RESPAWN') {
          scorchedUntil.clear(); // the partner that comes in was not in the fire
          hitTimes.delete(state.player.id);
          comboBeats.delete(state.player.id);
          pressDue.delete(state.player.id); // nor did it come down on anyone
        }
        const recipient = event.type === 'PLAYER_HIT' ? state.player.id
          : event.type === 'RIVAL_HIT' ? event.contact?.targetId ?? state.rivals[0]?.id : null;
        if (recipient != null) hitTimes.set(recipient, event.t);
        const contact = event.contact;
        if (event.type === 'MOVE_CONTACT' && contact?.meleeCombo) {
          comboBeats.set(contact.casterId, { t: event.t, actionId: contact.actionId, final: contact.final });
        }
      }
    }
    for (const event of events) {
      if (deferToLanding(event)) continue;
      if (ownShows && event.type !== 'MOVE_CONTACT') {
        const caster = event.casterId != null || event.type === 'ULT_CAST' ? casterBody(event) : null;
        const foe = caster === state.player ? state.rivals.find(r => r.active !== false && r.hp > 0) ?? null : state.player;
        if (ownShows.event(event, caster, foe)) {
          environmentView?.observe?.(event);
          if (event.type === 'ULT_CAST') { lockOnCallout(event); crowdReact("CHEER", event.x, 1.2); }
          if (event.type === 'ZONE_BURST') { camera.addTrauma(0.3); hitStop = Math.max(hitStop, reducedMotion ? 0 : 0.055); }
          if (event.type === 'CAST_RELEASE') {
            const release = lastRelease[event.team === 'player' ? 'player' : 'rival'] = { moveId: event.moveId, speciesId: casterSpecies(event), casterId: event.casterId, angle: event.angle ?? 0, ultimate: true };
            if (event.actionId != null) { releasedActions.set(event.actionId, release); if (releasedActions.size > 96) releasedActions.delete(releasedActions.keys().next().value); }
          }
          continue;
        }
      }
      environmentView?.observe?.(event);
      bossArt?.observe(event,state.time,state.relay?.boss);
      const confirmed = event.contact;
      if (confirmed && !event.guarded && ['RIVAL_HIT', 'PLAYER_HIT'].includes(event.type)) pressDown(confirmed);
      const atlasContact = !purePixelFx && confirmed && atlas.ready(confirmed.moveId, 'contact');
      if (event.type === 'MOVE_CONTACT' && atlasContact) {
        atlas.place(confirmed, confirmed.moveId, 'contact', confirmed.x, confirmed.y - BEAM_ELEVATION,
          confirmed.angle, 1, 0, false, true);
      }
      const atlasLunge = !purePixelFx && event.type === 'CAST_RELEASE' && event.moveType === 'LUNGE' && atlas.ready(event.moveId, 'travel');
      if (atlasLunge) atlasLunges.set(event.actionId, event.t);
      // Own original moves: launch cells, a lobbed thing onto its zone, the hit cells where it lands.
      let originalLobbed = false;
      if (originalFx && state.gameMode === 'RELAY' && event.moveId && !usesCandidateShot(event.moveId) && originalFx.look(event.moveId)) {
        const side = event.team === 'player' ? 'player' : 'rival';
        if (event.type === 'CAST' || event.type === 'ULT_CAST') originalFx.prewarm([event.moveId]);
        else if (event.type === 'CAST_RELEASE') {
          const at = releaseAt(event);
          originalFx.release({ x: at.x, y: at.y, angle: event.angle ?? 0, moveId: event.moveId });
          lobFrom[side] = { x: at.x, y: at.y, moveId: event.moveId };
        } else if (event.type === 'ZONE_PLACED' && !event.vortexLift && originalFx.hasLob(event.moveId)) {
          const from = lobFrom[side]?.moveId === event.moveId ? lobFrom[side] : casterBody(event) ?? { x: event.x, y: event.y - 120 };
          originalLobbed = originalFx.lob({ from, to: { x: event.x, y: event.y }, moveId: event.moveId, seconds: event.delay ?? 0.75 });
        } else if ((event.type === 'ZONE_BURST' || event.type === 'NOVA') && originalFx.isArea(event.moveId)) {
          originalFx.hit({ x: event.x, y: event.y - 18, angle: event.angle ?? 0, moveId: event.moveId });
        }
      }
      if (originalFx && state.gameMode === 'RELAY' && event.type === 'MOVE_CONTACT' && confirmed?.moveId && !usesCandidateShot(confirmed.moveId) && originalFx.look(confirmed.moveId) && !originalFx.isArea(confirmed.moveId)) {
        originalFx.hit({ x: confirmed.x, y: confirmed.y - BEAM_ELEVATION - flightRise(confirmed.targetId), angle: confirmed.angle ?? 0, moveId: confirmed.moveId });
      }
      if (elementFx) {
        const ghostMove = elementFx.usesGhostParts?.(event.moveId);
        // Ultimate hit-stop belongs to the existing action, independently of its ink renderer.
        if (!pbMoveBody(event.moveId) && ((event.type === 'ULT_CAST' && !event.performance) ||
            (event.type === 'CAST_RELEASE' && event.performance))) {
          hitStop = Math.max(hitStop, reducedMotion ? 0 : 0.055);
        }
        if ((event.type === 'CAST' || event.type === 'ULT_CAST') && (!event.performance || pbMoveBody(event.moveId)?.weatherFinisher) && pbMoveBody(event.moveId)?.dim) { sceneDimUntil = elapsed + (event.windup ?? 0) + pbMoveBody(event.moveId).dim; sceneDimTag = castTagOf(event); }
        const castTag = event.type === 'CAST' || event.type === 'ULT_CAST' ? castTagOf(event) : null;
        if ((event.type === 'CAST' || event.type === 'ULT_CAST') && (ghostMove || pbMoveBody(event.moveId) || showsOwnBody(event.moveId))) {
          const b = casterBody(event), cue = pbMoveBody(event.moveId);
          const castFoe = b === state.player ? ((state.rivals ?? []).find(r => r.active && r.hp > 0) ?? state.rivals?.[0]) : state.player;
          elementFx.cast({ tag: castTag, x: event.x, y: event.y - 30, speciesId: casterSpecies(event), casterId: event.casterId, moveId: event.moveId, windup: event.windup, angle: event.angle ?? 0,
            follow: () => { if (!b || b.hp <= 0) return null; const cv = casterView(b.id); return { ...(cv && (cue?.axialTurnHz || cue?.attachToSprite) ? cv.waistPoint() : {}), x: cv ? cv.visualX() : b.x, y: cv ? cv.visualY() : (b.y - 30), footY: b.y, gold: b.cast?.move?.gold, actionId: event.actionId, casterId: b.id }; }, foe: bodyCenter(castFoe) });
        } else if (event.type === 'ULT_CAST' && event.performance && elementFx.forgeWindup?.(event.moveId)) {
          const caster = casterBody(event);
          const enemy = caster === state.player ? (state.rivals ?? []).find(r => r.active && r.hp > 0) : state.player;
          elementFx.cast({tag:castTag, x:event.x, y:event.y-26, moveId:event.moveId, angle:event.angle ?? 0,
            windup:event.windup, follow:bodyCenter(caster), foe:bodyCenter(enemy)});
        } else if (event.type === 'ULT_CAST' && event.moveId === 'pb-276' && event.performance && purePixelFx) {
          const at=releaseAt(event);
          elementFx.cast({...at,tag:castTag,moveId:event.moveId,angle:event.angle??0,windup:event.windup});
        } else if (event.type === 'ULT_CAST' && event.moveId === 'pb-065' && event.performance && purePixelFx) {
          elementFx.cast({...releaseAt(event),tag:castTag,moveId:event.moveId,angle:event.angle??0,windup:event.windup});
        } else if ((event.type === 'CAST' || event.type === 'ULT_CAST') && elementFx.poisonReady?.(event.moveId)) {
          const b=casterBody(event);
          elementFx.cast({...releaseAt(event),tag:castTag,moveId:event.moveId,angle:event.angle??0,windup:event.windup,follow:bodyCenter(b,true)});
        } else if (event.type === 'CAST' && event.moveType !== 'LUNGE') {
          const at = releaseAt(event);
          elementFx.cast({tag: castTag, x: at.x, y: at.y, moveId: event.moveId, speciesId: casterSpecies(event), casterId: event.casterId, windup: event.windup,
            angle: event.angle, follow: event.moveId === 'pb-004' ? () => releaseAt(event) : undefined});
        }
        else if (!ghostMove && ((event.type === 'ULT_CAST' && !event.performance) ||
          (event.type === 'CAST_RELEASE' && event.performance && !pbMoveBody(event.moveId) && !showsOwnBody(event.moveId)))) {
          const rect = view ? { x: view.centerX - view.halfW, y: view.centerY - view.halfH, width: view.halfW * 2, height: view.halfH * 2 } : { x: 0, y: 0, width: worldWidth, height: worldHeight };
          const foeBody = event.team === 'player'
            ? ((state.rivals ?? []).find(r => r.active && r.hp > 0) ?? state.rivals?.[0])
            : state.player;
          const ultTarget = foeBody && foeBody.hp > 0 ? { x: foeBody.x, y: foeBody.y - 16 } : { x: event.x, y: event.y - 24 };
          const ultAng = Number.isFinite(event.angle) ? event.angle : Math.atan2(ultTarget.y - (event.y - 30), ultTarget.x - event.x);
          elementFx.ult({ moveId: event.moveId, speciesId: casterSpecies(event), casterId: event.casterId, rect, center: { x: event.x, y: event.y - 30 }, target: ultTarget, angle: ultAng, follow: event.moveId === "pb-123" ? () => {
            const owner=casterBody(event);
            return owner?.lunge?.actionId === event.actionId && !owner.lunge.hits?.size ? bodyCenter(owner,true)() : null;
          } : null });
        } else if (event.type === 'CAST_RELEASE') {
          const at = releaseAt(event);
          // A sustained move draws one release across the whole volley. Each projectile still owns its real contact.
          if (!atlasLunge && !(event.burstIndex > 0 && pbMoveBody(event.moveId)?.sustainVolley)) {
            const look = elementFx.look?.(event.moveId);
            if (!pbMoveBody(event.moveId) && (look?.surfRider || (event.moveType === 'LUNGE' && look?.v2Archetype === 'DRAG_WAVE'))) {
              const rider = casterBody(event);
              elementFx.surfWave?.({ follow: bodyFoot(rider), angle: event.angle ?? 0, moveId: event.moveId, durationSec: 0.65 });
            } else {
              const dasher = casterBody(event); let dashGrace = 3;
              const groundWave = (event.moveId === 'pb-190' || pbMoveBody(event.moveId)?.tracksGroundWave) ? state.shockwaves.find(w => w.actionId === event.actionId) : null;
              const hopBody = pbMoveBody(event.moveId);
              if (hopBody?.landingFlash) triggerImpactFrame(at.x, at.y, 0.085, hopBody.landingFlash, { angle: event.angle, moveId: event.moveId });
              const hopCue = !reducedMotion && showsOwnBody(event.moveId) === 'own' ? 0 : hopBody?.fireballHop ?? 0, hopAngle = event.angle ?? 0;
              // The foe's live position, for staged moves that draw something at it (reticles, links, arrows).
              const foeBody = dasher === state.player ? ((state.rivals ?? []).find(r => r.active && r.hp > 0) ?? state.rivals?.[0]) : state.player;
              const foe = bodyCenter(foeBody, Boolean(hopBody?.zoneFlight || event.moveId === 'pb-053'));
              const shot = (hopBody?.waterFlight || hopBody?.solarFlight) && state.projectiles.findLast(p => p.actionId === event.actionId && p.moveId === event.moveId);
              // The solar sweep crosses the body on arrival. A shot passing wide keeps its original aim.
              const flight = shot && (hopBody?.solarFlight
                ? foeBody && approachingTorso(shot, foeBody)?.flight
                : waterFlight(shot, foeBody));
              const free = flight ? () => { const at = foe(); return at && { ...at, flight }; } : foe;
              const aim = () => { const met = metAt(event.actionId); return met ? { ...met, ...(flight ? { flight } : {}) } : free(); };
              elementFx.release({ x: at.x, y: at.y, angle: event.angle ?? 0, moveId: event.moveId, speciesId: casterSpecies(event), casterId: event.casterId, melee: event.moveType === 'LUNGE',
                meet: { now: () => metNow(event.actionId), hold: Infinity, ...STREAM_CLOCK[event.moveId] },
                foe: hopBody?.solarFlight ? (now = false) => (now ? null : releasedActions.get(event.actionId)?.solarContact) ?? aim() : aim,
                zones: event.moveId === 'pb-060' ? state.zones.filter(z => z.actionId === event.actionId) : undefined,
                zone: (hopBody?.zoneFlight || ['pb-050','pb-071','pb-216'].includes(event.moveId))
                  ? state.zones.find(z => z.actionId === event.actionId && z.moveId === event.moveId) : null,
                beamHeld: state.relayRules === 'pb' && (state.beams ?? []).some((b) => b.actionId === event.actionId && !b.dead),
                follow: () => {
                  if (!dasher || dasher.hp <= 0) { scriptHops.delete(dasher?.id); return null; }
                  const cv = casterView(dasher.id);
                  if (hopBody?.skyDrop?.trackLanding) {
                    if (!dasher.lunge) return null;
                    const landing = dasher.lunge.pending?.target;
                    if (landing && cv?.stageAlpha?.() === 0) {
                      return { x: landing.x, y: cv.visualY(), footY: landing.y - floorOffset(landing.x, landing.y), alpha: 0 };
                    }
                  }
                  if (dasher.lunge || dashGrace-- > 0 || event.moveType !== 'LUNGE') return { ...(cv && (hopBody?.axialTurnHz || hopBody?.attachToSprite) ? cv.waistPoint() : {}), x: cv ? cv.visualX() : (dasher.x + (cv?.stageOffX?.() ?? 0)), y: cv ? cv.visualY() : (dasher.y + (cv?.stageOffY?.() ?? 0) - 30 - (cv?.stageLift?.() ?? 0)), footY: dasher.y + (cv?.stageOffY?.() ?? 0),
                    ...(hopBody?.solarFlight ? {actionId:event.actionId, casterId:dasher.id} : {}),
                    ...(event.moveId === 'pb-098' ? {firebirdDashing:Boolean(dasher.lunge)} : {}),
                    ...(event.moveId === 'pb-099' ? {wheelTravelling:Boolean(dasher.lunge)} : {}),
                    ...(hopBody?.axelCross ? {axelIndex:dasher.lunge?.combo?.i ?? 0, axelLeft:dasher.lunge?.combo?.timer ?? 0,
                      axelLift:dasher.lunge?.axelLift ?? 0, facing:dasher.facing,
                      axelAim: dasher.lunge?.combo?.cross, axelPending: Boolean(dasher.lunge?.pending)} : {}), ...(event.moveId === 'pb-053' ? {bondActive:dasher.fateBond?.actionId === event.actionId && dasher.fateBond.until >= state.time} : {}),
                    groundWave, braceActive: Boolean(dasher.metalBrace), braceHit: Boolean(dasher.metalBrace?.taken), alpha: cv?.stageAlpha?.() ?? 1 };
                  if (!hopCue) return null;
                  // The rebound: an arc up and a little back from where the dash ended.
                  if (!scriptHops.has(dasher.id)) scriptHops.set(dasher.id, state.time);
                  const k = (state.time - scriptHops.get(dasher.id)) / 0.34;
                  if (k >= 1 || k < 0) { scriptHops.delete(dasher.id); return null; }
                  const arcUp = Math.sin(Math.PI * k);
                  return { x: dasher.x - Math.cos(hopAngle) * 16 * arcUp, y: dasher.y - 30 - hopCue * arcUp, footY: dasher.y };
                } });
            }
          }
          // Wave 8.1 Single-Owner 1-Move-1-VFX: in purePixelFx mode, elementFx.release() owns the full move release (no redundant scorchTrench/coneStorm double-stacking!).
          if (!purePixelFx && relayMode && (event.moveType === 'LANCE' || event.moveType === 'WAVE')) {
            const len = event.moveType === 'LANCE' ? 420 : 320;
            const ang = event.angle ?? 0;
            elementFx.scorchTrench?.({ x1: at.x, y1: at.y + 18, x2: at.x + Math.cos(ang) * len, y2: at.y + 18 + Math.sin(ang) * len, moveId: event.moveId, speciesId: casterSpecies(event), casterId: event.casterId });
          } else if (!purePixelFx && relayMode && event.moveType === 'SPREAD') {
            elementFx.coneStorm?.({ x: at.x, y: at.y + 12, angle: event.angle ?? 0, spread: 0.62, range: 280, moveId: event.moveId, speciesId: casterSpecies(event), casterId: event.casterId });
          }
          lastRelease[event.team === 'player' ? 'player' : 'rival'] = { moveId: event.moveId, speciesId: casterSpecies(event), casterId: event.casterId, angle: event.angle ?? 0, ultimate: Boolean(event.ultimate) };
          if (event.actionId != null) { releasedActions.set(event.actionId, lastRelease[event.team === 'player' ? 'player' : 'rival']); if (releasedActions.size > 96) releasedActions.delete(releasedActions.keys().next().value); }
        } else if (event.type === 'ZONE_PLACED' && event.moveId === 'pb-318' && elementFx.forgeWindup?.(event.moveId)) {
          elementFx.vortex({moveId:event.moveId, x:event.x, y:event.y, radius:event.radius, durationSec:event.delay});
        } else if (event.type === 'ZONE_PLACED' && elementFx.normalReady?.(event.moveId)) {
          elementFx.normalEvent("placed",event);
        } else if (event.type === 'ZONE_PLACED' && !pbMoveBody(event.moveId)?.ownsZoneFx) {
          if (event.moveId === 'pb-299') {
            elementFx.release({x:event.x,y:event.y,moveId:event.moveId,
              foe:()=>({x:event.x,y:event.y,footY:event.y,delay:event.delay,radius:event.radius})});
          } else if (pbMoveBody(event.moveId)?.scriptedGround) {
            // The placed zone stays at its aim point even when its intended recipient walks away.
            if (!elementFx.darkEvent?.("place",event)) elementFx.release({ x: event.x, y: event.y, moveId: event.moveId, foe: () => ({ x: event.x, y: event.y, footY: event.y }) });
          } else if (event.vortexLift) {
            if (event.moveId === 'iceCage' || event.moveId === 'vineSnare') {
              elementFx.psychicCage?.({ x: event.x, y: event.y, moveId: event.moveId, mode: 'cage', durationSec: event.delay ?? 1.05, radius: event.radius ?? 118 });
            } else {
              elementFx.vortex?.({ x: event.x, y: event.y, angle: event.angle ?? 0, moveId: event.moveId, durationSec: event.delay ?? 1.05, radius: event.radius ?? 118 });
            }
          } else {
            // Delayed sky-drop / meteor / thunder pillar zone -> mount Move #7 3D Falling Meteor / Storm-Cloud Thunder!
            // 3v3 trial: the rocks land when the zone strikes (ZONE_BURST, `delay` after this event), not 0.3 s before it.
            // The drawn fall takes METEOR_FALL_LEAD, so the drop starts that much before the strike.
            elementFx.markMeteorSite?.({moveId:event.moveId, x:event.x, y:event.y, delay:event.delay ?? .6});
            const meteor = { x: event.x, y: event.y, moveId: event.moveId, durationSec: Math.max(0.75, (event.delay ?? 0.6) * 1.45), radius: event.radius ?? 108 };
            if (state.relayRules === 'pb' && !originalLobbed) later(Math.max(0, (event.delay ?? 0.6) - METEOR_FALL_LEAD), () => elementFx.meteorDrop?.(meteor));
            else if (!originalLobbed) elementFx.meteorDrop?.({ x: event.x, y: event.y, moveId: event.moveId, durationSec: Math.max(0.75, (event.delay ?? 0.6) * 1.45), radius: event.radius ?? 108 });
          }
        } else if (event.type === 'MOVE_RECOIL') {
          floatText(event.x, event.y-68, String(Math.round(event.amount)), "hit");
        } else if (event.type === 'MOVE_STATUS_CONTACT') {
          elementFx.hit({ moveId: event.moveId, x: event.x, y: event.y-24, groundY: event.y, angle: event.angle });
        } else if (event.type === 'SKILL_HIT') {
          if (purePixelFx) {
            if (event.moveId === 'pb-323' && elementFx.normalReady?.(event.moveId)) {
              // A zero-power bubble has no MOVE_CONTACT. The matching damage notification was
              // emitted in this projectile's collision block at the recipient's world position.
              let recipient = null;
              for (let i=events.indexOf(event)-1; i>=0 && events[i].t===event.t; i--) {
                const prior = events[i];
                if (prior.type === 'SKILL_HIT') break;
                if (prior.type === 'RIVAL_HIT' || prior.type === 'PLAYER_HIT') {
                  if (prior.amount === 0 && prior.cause === 'SKILL') recipient=prior;
                  break;
                }
              }
              const dx=event.x-(recipient?.x??event.x), dy=event.y-(recipient?.y??event.y);
              const offset=14/Math.max(14,Math.hypot(dx,dy));
              elementFx.normalEvent("hit",{ ...event,
                angle:recipient ? Math.atan2(-dy,-dx) : 0,
                x:recipient ? recipient.x+dx*offset : event.x,
                y:(recipient ? recipient.y+dy*offset : event.y)-22 });
            } else if (!(state.gameMode === 'RELAY' && pbMoveBody(event.moveId))) {
              const hitAng = Number.isFinite(event.angle) ? event.angle : Math.atan2(event.y - state.player.y, event.x - state.player.x);
                // This zero-power bolt reports the missile edge and the slowed body's feet separately.
                const frostContact = event.moveId === 'pb-249' && events.find(other =>
                  other.type === 'STATUS' && other.status === 'SLOW' && other.t === event.t
                  && Math.hypot(other.x-event.x,other.y-event.y) <= 45);
                elementFx.hit({ x: event.x, y: event.y - 14, groundY: event.y, angle: hitAng, moveId: event.moveId,
                  speciesId: state.player.speciesId, follow:frostContact ? () => frostContact : null });
            }
          } else if (!atlasContact && confirmed) {
            elementFx.hit({ x: event.x, y: event.y - 14, groundY: event.y, moveId: confirmed.moveId, speciesId: casterSpecies(confirmed), casterId: confirmed.casterId });
          }
        } else if (event.type === 'RIVAL_HIT' || event.type === 'PLAYER_HIT') {
          if (FIRE_BREATH.has(event.contact?.moveId)) scorchedUntil.set(event.contact.targetId, state.time + 0.7);
          if (purePixelFx) {
            const actorHit = hitSource(event, event.type === 'RIVAL_HIT' ? 'player' : 'rival');
            const hitBy = actorHit ?? (event.contact?.moveId === 'pb-123' && elementFx.poisonReady?.('pb-123') ? event.contact : null);
            const firstContact = hitBy && firstHeldContact(event.contact);
            if (event.type === 'RIVAL_HIT' && event.cause !== 'LASER' && firstContact) {
              // A lunge's contact point is not always the struck body's own position: fall back to the nearest live rival.
              const rival = (state.rivals ?? []).find(r => Math.hypot(r.x - event.x, r.y - event.y) < 2)
                ?? (state.rivals ?? []).filter(r => r.hp > 0 && Math.hypot(r.x - event.x, r.y - event.y) < 90).sort((a, b) => Math.hypot(a.x - event.x, a.y - event.y) - Math.hypot(b.x - event.x, b.y - event.y))[0];
              const followsAirborneHit = hitBy.moveId === 'pb-216' || hitBy.moveId === 'pb-037';
              const sparkTarget = followsAirborneHit ? state.rivals?.find(r => r.id === event.contact?.targetId) ?? rival : rival;
              const hitAng = Math.atan2(event.y - state.player.y, event.x - state.player.x);
              const struck = struckAt(sparkTarget, event.x, event.y);
              if (hitBy.moveId === 'pb-276' || hitBy.moveId === 'pb-293') hitBy.metalContact = { ...struck, targetId: event.contact?.targetId };
              if (hitBy.moveId === 'pb-140') hitBy.stormContact ??= struck;
              if (hitBy.moveId === 'pb-266') hitBy.solarContact = struck;
              elementFx.hit({ x: struck.x, y: struck.y, groundY: struck.groundY, ...hitBy, angle: hitAng, heavy: event.amount >= 22, follow: bodyCenter(sparkTarget, hitBy.moveId === 'pb-037' || hitBy.moveId === 'pb-305' || pbMoveBody(hitBy.moveId)?.contactAtWaist, event.contact?.gold), caster: bodyCenter(state.player, pbMoveBody(hitBy.moveId)?.contactAtWaist),
                gold: event.contact?.gold, hitIndex: visualHitIndex(event.contact, hitBy), final: event.contact?.final ?? null });
              if (actorHit) stageTargetReaction(actorHit.moveId, rival?.id, hitAng, event.contact);
            } else if (event.type === 'PLAYER_HIT' && firstContact) {
              const foe = (state.rivals ?? []).find(r => r.active && r.hp > 0) ?? state.rivals?.[0];
              const hitAng = foe ? Math.atan2(event.y - foe.y, event.x - foe.x) : (hitBy.angle ?? 0);
              const struck = struckAt(state.player, event.x, event.y);
              if (hitBy.moveId === 'pb-276' || hitBy.moveId === 'pb-293') hitBy.metalContact = { ...struck, targetId: event.contact?.targetId };
              if (hitBy.moveId === 'pb-140') hitBy.stormContact ??= struck;
              if (hitBy.moveId === 'pb-266') hitBy.solarContact = struck;
              elementFx.hit({ x: struck.x, y: struck.y, groundY: struck.groundY, ...hitBy, angle: hitAng, heavy: event.amount >= 22, follow: bodyCenter(state.player, hitBy.moveId === 'pb-037' || hitBy.moveId === 'pb-305' || pbMoveBody(hitBy.moveId)?.contactAtWaist, event.contact?.gold), caster: bodyCenter(foe, pbMoveBody(hitBy.moveId)?.contactAtWaist),
                gold: event.contact?.gold, hitIndex: visualHitIndex(event.contact, hitBy), final: event.contact?.final ?? null });
              if (actorHit) stageTargetReaction(actorHit.moveId, state.player.id, hitAng, event.contact);
            }
          } else if (confirmed && !atlasContact && event.cause !== 'SKILL') {
            elementFx.hit({ x: confirmed.x, y: confirmed.y - BEAM_ELEVATION - flightRise(confirmed.targetId), groundY: confirmed.y, moveId: confirmed.moveId, speciesId: casterSpecies(confirmed), casterId: confirmed.casterId, angle: confirmed.angle,
              hitIndex: confirmed.hitIndex ?? null, final: confirmed.final ?? null });
            stageTargetReaction(confirmed.moveId, confirmed.targetId, confirmed.angle, confirmed);
          }
        }
      }
      switch (event.type) {
        case "LASER_HIT": spawn({ x: event.x, y: event.y - BEAM_ELEVATION, texture: textures.glow, tint: 0xffffff, scale: 0.5, scaleTo: 0.2, life: 0.1 }); burst(event.x, event.y - BEAM_ELEVATION, { count: 3, speed: 260, tint: PARTNER_BEAM[partnerId] ?? 0x6ff7ff, life: 0.22 }); break;
        case "ENEMY_KILLED": {
          const tint = event.kind === "ember" ? 0xff8a2a : event.kind === "sentinel" ? 0xb18cff : 0xff5cd6;
          burst(event.x, event.y - 18, { count: 12, speed: 280, tint, texture: textures.shard, scale: 1.6, gravity: 380, life: 0.6 });
          ring(event.x, event.y, 46, tint, 0.3);
          break;
        }
        case "PLAYER_HIT": {
          if (bossArt && event.source === 'BOSS_AREA' && !event.guarded) {
            if (event.amount > 0) {
              damageNumber(event.x, event.y - 126, event.amount, 0xffb0a8);
              bossContact(state.relay.boss.impact?.shape === 'ALL',state.relay.boss.impact?.shape);
            }
            break;
          }
          const foe = (state.rivals ?? []).find(r => r.active && r.hp > 0) ?? state.rivals?.[0];
          const hitAng = foe ? Math.atan2(event.y - foe.y, event.x - foe.x) : 0;
          // 3v3 trial: being hit shakes as much as the move that hit (the heavy-hit tier below adds its own beat).
          camera.addTrauma(state.relayRules === 'pb' && ownShakeOf(hitSource(event, 'rival')?.moveId) !== null ? 0 : (event.guarded ? 0.14 : 0.34));
          if (!purePixelFx && !atlasContact) burst(event.x, event.y - 30, { count: event.guarded ? 4 : 8, speed: 200, tint: event.guarded ? 0xffd166 : 0xff4a4a });
          const trialKey = state.relayRules === 'pb' && event.contact?.actionId != null ? `P:${event.contact.actionId}` : null;
          damageNumber(event.x, event.y - 56 - sideRise('player'), event.amount, event.guarded ? 0xffe08a : 0xffb0a8, trialKey);
          // 3v3 trial: hits on the player read their place in a multi-hit attack too (one freeze per attack, as on rivals).
          const struckP = struckAt(state.player, event.x, event.y);
          heavyHit(event.amount, struckP.x, struckP.y, { angle: hitAng, guarded: event.guarded, side: "rival", moveId: hitSource(event, 'rival')?.moveId ?? null, ultimate: hitSource(event, 'rival')?.ultimate,
            ...(state.relayRules === 'pb' ? { matchId: event.matchId, actionId: event.contact?.actionId, gold: event.contact?.gold, hitIndex: event.contact?.hitIndex ?? null, final: event.contact?.final ?? null } : {}) });
          break;
        }
        case "GUARD_START": {
          const gAng = Number.isFinite(event.angle) ? event.angle : ((event.side === "rival" ? (state.rivals.find(r => r.active)?.facing ?? -1) : (state.player.facing ?? 1)) >= 0 ? Math.PI : 0);
          const gy = event.y - sideRise(event.side);
          if (purePixelFx) elementFx.guardBlock?.({ x: event.x, y: gy - 20, angle: gAng, parry: false });
          else ring(event.x, gy - 18, 48, 0xffbe3b, 0.28);
          break;
        }
        case "GUARD_BLOCK": {
          const gAng = Number.isFinite(event.angle) ? event.angle : ((event.side === "rival" ? (state.rivals.find(r => r.active)?.facing ?? -1) : (state.player.facing ?? 1)) >= 0 ? Math.PI : 0);
          const gy = event.y - sideRise(event.side);
          if (elementFx && event.moveId === 'pb-155') elementFx.hit({ x: event.x, y: gy - 24, groundY: event.y, angle: gAng, moveId: event.moveId });
          else if (purePixelFx) elementFx.guardBlock?.({ x: event.x, y: gy - 20, angle: gAng, parry: false });
          else { ring(event.x, gy - 20, 66, event.dome ? 0x7fe9ff : 0xffe066, 0.34); burst(event.x, gy - 22, { count: 12, speed: 280, tint: event.dome ? 0x7fe9ff : 0xffd166, life: 0.32 }); }
          floatText(event.x, gy - 68, t("fct.blocked"), "dodge");
          camera.addTrauma(0.16);
          break;
        }
        case "GUARD_PARRY": {
          const gAng = Number.isFinite(event.angle) ? event.angle : ((event.side === "rival" ? (state.rivals.find(r => r.active)?.facing ?? -1) : (state.player.facing ?? 1)) >= 0 ? Math.PI : 0);
          const gy = event.y - sideRise(event.side);
          if (purePixelFx) elementFx.guardBlock?.({ x: event.x, y: gy - 20, angle: gAng, parry: true });
          else { ring(event.x, gy - 20, 82, 0x7fe9ff, 0.38); ring(event.x, gy - 20, 56, 0xffe066, 0.28); burst(event.x, gy - 22, { count: 16, speed: 320, tint: 0x7fe9ff, life: 0.36 }); }
          if (!reducedMotion) { hitStop = Math.max(hitStop, 0.105); triggerImpactFrame(event.x, gy - 22, 0.068, null, { angle: gAng }); }
          floatText(event.x, gy - 78, t("fct.parry"), "crit");
          break;
        }
        case "GUARD_BROKEN":
          if (purePixelFx) elementFx.hit?.({ x: event.x, y: event.y - 22, groundY: event.y, moveId: "quakeSlam", heavy: true });
          else { ring(event.x, event.y - 20, 74, 0xff5a3c, 0.38); burst(event.x, event.y - 22, { count: 18, speed: 340, tint: 0xffb72b, texture: textures.shard, gravity: 380, life: 0.45 }); }
          if (!reducedMotion) { hitStop = Math.max(hitStop, 0.105); triggerImpactFrame(event.x, event.y - 22, 0.068); }
          spawnDebris3D(event.x, event.y, { count: 10, color: 0xffb72b, speed: 210 });
          floatText(event.x, event.y - 72, t("fct.guardBreak"), "crit");
          camera.addTrauma(0.38);
          camera.impactPunch?.(1.055, 0.22);
          break;
        case "COMBAT_FEEL_CALLOUT": {
          const isPunish = event.kind === "PUNISH" || event.kind === "PARRY_COUNTER";
          const tint = event.kind === "PARRY_COUNTER" ? 0x7fe9ff : isPunish ? 0xffb72b : 0xffe066;
          if (!reducedMotion) {
            hitStop = Math.max(hitStop, isPunish ? 0.115 : 0.095);
            triggerImpactFrame(event.x, event.y - 24, 0.072);
          }
          ring(event.x, event.y - 18, isPunish ? 76 : 64, tint, 0.34);
          camera.addTrauma(isPunish ? 0.46 : 0.36);
          camera.impactPunch?.(isPunish ? 1.065 : 1.05, 0.22);
          floatText(event.x, event.y - 84, t("fct.counter"), "crit", 0, event.side);
          break;
        }
        case "ENERGY_ORB_PICKUP":
          if (purePixelFx) elementFx?.heal?.({ x: event.x, y: event.y - 14 });
          else ring(event.x, event.y - 14, 54, 0x38bdf8, 0.35);
          floatText(event.x, event.y - 68, t("fct.energyOrb"), "dodge");
          break;
        case "GUARD_MISS": if (!purePixelFx) puff(event.x, event.y - 10, 0x9aa4b0, 2, 0.7); break;
        case "CONTACT_ATTACK_FELL":
          floatText(event.x, event.y - 99, t("fct.attackFell"), "dodge");
          break;
        case "RETURN_STRIKE_READY":
          floatText(event.x, event.y - 80, t("fct.counter"), "crit");
          break;
        case 'SLEEP_TALK_USED':
          elementFx?.normalEvent?.('burst', event);
          break;
        case 'SLEEP_TALK_CALLED':
          elementFx?.normalEvent?.('placed', {...event,delay:.45,radius:25});
          floatText(event.x, event.y - 82, pb324MoveName(event.moveId, getLocale()), 'info');
          break;
        case "AMBUSH_FAILED":
          floatText(event.x, event.y - 78, t("fct.ambushFailed"), "dodge");
          break;
        case "AMBUSH_LANDED":
          floatText(event.x, event.y - 85, t("fct.ambushed"), "crit");
          break;
        case "ENCORE_FAILED":
          floatText(event.x, event.y - (casterView(event.casterId)?.roleHeight ?? 76) - 26, t("fct.encoreFailed"), "miss");
          break;
        case "ENCORE_REPEAT":
          floatText(event.x, event.y - (casterView(event.casterId)?.roleHeight ?? 76) - 41,
            t("fct.encoreRepeat", { count: 3 - event.remaining }), "info");
          break;
        case "ENCORE_LOCKED":
          elementFx?.normalEvent?.('placed', {...event,radius:30,delay:.24});
          elementFx?.normalEvent?.('burst',event);
          floatText(event.x, event.y - (casterView(event.targetId)?.roleHeight ?? 76) - 41, t("fct.encoreLocked"), "statDown");
          break;
        case "TAUNTED":
          if (purePixelFx) elementFx.darkEvent?.("taunted",event);
          floatText(event.x, event.y - 104, t("fct.taunted"), "statDown");
          break;
        case "SPEED_FELL":
          floatText(event.x, event.y - 86, t("fct.speedFell"), "statDown");
          break;
        case "PB_REFRESH": {
          const cleared = event.cured.length > 0;
          if (cleared) {
            elementFx?.normalEvent?.('bloom',event);
            elementFx?.hit?.({x:event.x, y:event.y-30, groundY:event.y, moveId:event.moveId});
          }
          floatText(event.x,event.y-74,t(cleared ? 'fct.refreshCured' : 'fct.ambushFailed'),cleared ? 'heal' : 'dodge');
          break;
        }
        case "FATE_BOND_ARMED": {
          const linked = state.rivals.find(r=>r.id===event.targetId) ?? (state.player.id===event.targetId ? state.player : null);
          if (linked) elementFx?.ghostEvent?.('vortex', event.moveId, {x:linked.x,y:linked.y,radius:42,durationSec:.42});
          floatText(event.x,event.y-76,t("fct.fateBond"),"statDown");
          break;
        }
        case "FATE_BOND_FULFILLED":
          for (const [x,y] of [[event.x,event.y],[event.toX,event.toY]]) {
            elementFx?.ghostEvent?.('area',event.moveId,{x,y});
            elementFx.hit({moveId:event.moveId,x,y:y-27,groundY:y});
          }
          break;
        // PB_SUPPORT_EFFECTS_20261222: a move without damage says what it did (its picture is the STAT_BUFF one).
        case "SUPPORT_HEAL":
          if (event.amount > 0) floatText(event.x, event.y - 72, `+${event.amount}`, "good");
          break;
        case "SUPPORT_FAILED":
          floatText(event.x, event.y - 82, t(event.immune ? "fct.immune" : "fct.noEffect"), "miss");
          break;
        case "LOCK_ON":
          floatText(event.x, event.y - 82, t(event.holding ? "fct.lockHeld" : "fct.marked"), "statDown");
          break;
        case "HP_SHARED":
          if (event.change) floatText(event.x, event.y - 82, `${event.change > 0 ? "+" : ""}${event.change}`, event.change > 0 ? "good" : "statDown");
          break;
        case "WISH_LEFT":
          floatText(event.x, event.y - 82, t("fct.wishLeft"), "good");
          break;
        case "SPECTRAL_CONFUSED":
          if (purePixelFx) {
            elementFx.ghostEvent("vortex",event.moveId,{...event,radius:44,durationSec:.66});
            elementFx.ghostEvent("area",event.moveId,event);
          }
          floatText(event.x,event.y-82,t("fct.confused"),"statDown");
          break;
        case "COFFIN_SEIZED":
          if (purePixelFx) elementFx.ghostEvent("erupt",event.moveId,{...event,angle:event.angle ?? 0});
          sceneDimUntil = Math.max(sceneDimUntil,elapsed+3.18); sceneDimTag = null;
          floatText(event.x,event.y-76,t("fct.seized"),"statDown");
          break;
        case "AIR_PRESSURE_CRIT":
          floatText(event.x,event.y-82,t("fct.airCritical"),"crit");
          break;
        case "LUSTER_DEFENSE_FELL":
          floatText(event.x,event.y-82,t("fct.lusterDefenseFell"),"statDown");
          break;
        case "METAL_SOUND_CONTACT": {
          const source=casterBody(event);
          if (source && purePixelFx) elementFx.metalSoundContact?.({...event,angle:Math.atan2(event.y-source.y,event.x-source.x)});
          if (event.gain < 0) floatText(event.x,event.y-76,t("fct.specialDefenseFell"),"statDown");
          break;
        }
        case "STAT_BUFF":
          if (purePixelFx && event.moveId==="pb-047") elementFx.ghostEvent("area",event.moveId,{...event,radius:48});
          elementFx?.dragonEvent?.("gain",event);
          if (event.moveId === "pb-219") elementFx?.insectGain?.(event);
          if (['pb-110','pb-166','pb-195','pb-198','pb-254','pb-280'].includes(event.moveId)) {
            const rival = (state.rivals ?? []).find(r => r.active && r.hp > 0);
            const playerCast = event.side === 'player';
            elementFx?.normalEvent?.('bloom', { ...event, angle: (playerCast ? state.player : rival)?.facing < 0 ? Math.PI : 0, standing: event.moveId === 'pb-280' ? () => { decoyArt[event.side] = elapsed; return ((playerCast ? state.player : (state.rivals ?? []).find(r => r.active))?.decoy?.hp ?? 0) > 0; } : null,
              caster: bodyCenter(playerCast ? state.player : rival), foe: bodyCenter(playerCast ? rival : state.player) });
          } else elementFx?.normalEvent?.('bloom', event);
          if (!pbMoveBody(event.moveId) && !(purePixelFx && event.moveId === "pb-047")) {
            if (purePixelFx) elementFx.buff?.({ x: event.x, y: event.y - 16, paletteKey: "light", piece: "buff-atk" });
            else { ring(event.x, event.y, 92, 0xffe066, 0.46); ring(event.x, event.y - 12, 62, 0xffffff, 0.32); burst(event.x, event.y - 18, { count: 16, speed: 200, tint: 0xffe066, gravity: -220, life: 0.55 }); }
          }
          // Only when a stat really rose (a staged move with no stat change shows no rise text).
          if (event.moveId === "pb-047") {
            if (event.gain?.atk > 0) floatText(event.x,event.y-75,t("fct.attackRose"),"statUp");
            if (event.gain?.def > 0) floatText(event.x,event.y-75,t("fct.defenseRose"),"statUp",0.43);
            if (event.gain?.spd < 0) floatText(event.x,event.y-75,t("fct.speedFell"),"statDown",0.88);
            break;
          }
          if (event.moveId === "pb-251" && (event.gain?.atk || event.gain?.spd)) {
            if (event.gain.atk) floatText(event.x,event.y-125,t("fct.attackRose"),"statUp");
            if (event.gain.spd) floatText(event.x,event.y-73,t("fct.speedRoseSharply"),"statSpeed");
          } else if (event.moveId === "pb-005") {
            if (event.gain?.spd) floatText(event.x,event.y-74,t("fct.speedRoseSharply"),"statSpeed");
          } else if (event.moveId === "pb-034") {
            if (event.gain?.atk) floatText(event.x,event.y-82,t("fct.attackRose"),"statUp");
          } else if (event.moveId === "pb-178" && event.gain?.atk) floatText(event.x,event.y-82,t("fct.attackRose"),"statUp");
          else if (!event.gain || event.gain.atk || event.gain.spd) floatText(event.x, event.y - 74, t("fct.statBuff"), "dodge");
          if (event.gain?.specialAttack > 0) floatText(event.x,event.y-86,t("fct.specialAttackRoseSharply"),"statSpeed");
          if (event.gain?.specialAttack < 0) floatText(event.x,event.y-86,t("fct.specialAttackFellSharply"),"debuff");
          if (event.gain?.def > 0) floatText(event.x, event.y - 74, t("fct.defenseRose"), "dodge");
          break;
        case "MOVE_DRAIN": {
          if (event.amount <= 0 || !elementFx?.fairyReady?.(event.moveId)) break;
          const contact = events.find(e => e.type === "MOVE_CONTACT" && e.contact?.actionId === event.actionId)?.contact;
          if (!contact) break;
          const findBody = id => id === state.player.id ? state.player : state.rivals.find(r => r.id === id);
          const target = bodyCenter(findBody(contact.targetId), true);
          const source = bodyCenter(findBody(contact.casterId), true);
          elementFx.fairyEvent("drain", { ...event,
            from: () => target() ?? { x: contact.x, y: contact.y - BEAM_ELEVATION },
            to: () => source() ?? { x: event.x, y: event.y - BEAM_ELEVATION }
          });
          break;
        }
        case "TACTICAL_HEAL":
          if (event.amount > 0) elementFx?.fairyEvent?.("bloom", event);
          if (event.amount > 0) elementFx?.normalEvent?.("bloom", event);
          if (!pbMoveBody(event.moveId) && !elementFx?.normalReady?.(event.moveId)) {
            if (purePixelFx) elementFx.heal?.({ x: event.x, y: event.y - 14 });
            else { ring(event.x, event.y, 84, 0x5aff9c, 0.48); burst(event.x, event.y - 18, { count: 16, speed: 180, tint: 0x8dffb0, gravity: -180, life: 0.55 }); }
          }
          floatText(event.x, event.y - 72, `+${event.amount}`, "dodge");
          break;
        case "BEAM_START": {
          // 3v3 trial beams use the house pixel conduit (the same one the old stream shots drew), from the caster's
          // release point to the simulated tip; the plain sprite beam stays as the fallback when the kit cannot draw it.
          const beam = (state.beams ?? []).find((b) => b.id === event.beamId);
          if (beam && typeof elementFx?.beamStream === "function") {
            let beamRise = null;
            const alive = () => !beam.dead && (state.beams ?? []).includes(beam);
            const storm = beam.moveId === 'pb-140' ? stormBeamTip(beam, releasedActions.get(beam.actionId)) : null;
            const tip = () => {
              if (!alive() || !beam.o) return null;
              // The far end stays level with the caster, and meets a fighter in the air at its own height.
              const level = flightRise(beam.contact?.targetId ?? beam.casterId);
              beamRise = beamRise == null ? level : beamRise + (level - beamRise) * 0.2;
              if (beam.duel) return duelHead(beam.duel);
              const end = { x: beam.o.x + beam.dirX * beam.len, y: beam.o.y + beam.dirY * beam.len - BEAM_ELEVATION - beamRise };
              // Only the centre lance pins on a confirmed steel hit. Free travel
              // and beam clashes retain the simulation's endpoint.
              if (beam.moveId === 'pb-276' && beam.contact && !beam.clash) {
                const hit = releasedActions.get(beam.actionId)?.metalContact;
                if (hit && hit.targetId === beam.contact.targetId) {
                  const id = beam.contact.targetId;
                  const target = state.player.id === id ? state.player : state.rivals?.find(r => r.id === id);
                  return hitStop > 0 || !target ? hit : struckAt(target, target.x, target.y);
                }
              }
              return storm ? storm(end) : end;
            };
            beam.kitDrawn = elementFx.beamStream({ moveId: beam.moveId, meet: { now: () => { const now = metNow(beam.actionId); return alive() || now === 'burnt' ? now : null; }, hold: beam.duration - 0.1, at: () => beam.t }, width: Math.max(10, Math.min(26, beam.width * 0.8)), durationSec: beam.duration + 0.05,
              followStart: () => (alive() ? releaseAt({ casterId: beam.casterId, x: beam.caster.x, y: beam.caster.y, angle: beam.angle, moveId: beam.moveId }) : null),
              followEnd: tip }) !== false;
          }
          break;
        }
        case "AXEL_RESULT":
          if (event.missed) floatText(event.x,event.y-64,t("fct.axelMiss"),"info");
          floatText(event.x,event.y-108,t("fct.multiHitTimes",{count:event.count}),"info");
          break;
        case "MOVE_WHIFF":
          // Trial rules: a dash or lift that found nobody swings at the air - dust where it ended, a small "Miss".
          puff(event.x, event.y, 0xcfc6b4, event.ground ? 5 : 3, event.ground ? 1.1 : 0.8);
          floatText(event.x, event.y - 46, "Miss", "info");
          break;
        case "FLURRY_START":
          puff(event.x, event.y, 0xd8d0c0, 3, 0.85);
          break;
        case "ZONE_TRANSFORM":
          if (purePixelFx) {
            elementFx.vortex?.({ x: event.x, y: event.y, angle: 0, moveId: "vortex", durationSec: Math.max(0.45, event.delay ?? 0.6), radius: event.radius ?? 130, paletteKey: event.paletteKey ?? "ice" });
            elementFx.surfaceBurst?.({ x: event.x, y: event.y, radius: event.radius ?? 120, paletteKey: event.paletteKey ?? "ice", kind: event.kind });
          } else {
            ring(event.x, event.y, event.radius ?? 120, 0x8ef3ff, 0.45);
          }
          floatText(event.x, event.y - 84, t(`react.${event.kind}`), "crit");
          camera.addTrauma(0.32);
          break;
        case "WALL_SHATTER":
          if (purePixelFx) {
            elementFx.wallShatter?.({ x: event.x, y: event.y, angle: event.angle ?? 0, material: event.material });
          } else {
            burst(event.x, event.y - 16, { count: 16, speed: 320, tint: 0xdff6ff, texture: textures.shard, gravity: 320, life: 0.48 });
          }
          floatText(event.x, event.y - 72, t("react.WALL_SHATTER"), "crit");
          camera.addTrauma(0.36);
          break;
        case "WALL_REACT": {
          const wPal = event.kind === "CONDUCT" ? "thunder" : event.kind === "WOOD_BURN" ? "fire" : event.kind === "ROOT_CRACK" ? "nature" : "water";
          if (purePixelFx) elementFx.surfaceBurst?.({ x: event.x, y: event.y, radius: event.radius ?? 100, paletteKey: wPal, kind: event.kind });
          else ring(event.x, event.y, event.radius ?? 100, 0xffd166, 0.38);
          floatText(event.x, event.y - 76, t(`react.${event.kind}`), "crit");
          camera.addTrauma(0.26);
          break;
        }
        case "SURFACE_REACT":
          if (field?.observe(event, state)) {
            // The tracked patch supplies its own reaction. Keep the callout and the camera below.
          } else if (purePixelFx) {
            elementFx.surfaceBurst?.({ x: event.x, y: event.y, radius: event.radius ?? 110, paletteKey: event.paletteKey ?? "fire", kind: event.kind });
          } else {
            ring(event.x, event.y, event.radius ?? 110, 0xff7b2c, 0.42);
          }
          floatText(event.x, event.y - 78, t(`react.${event.kind}`), "crit");
          camera.addTrauma(event.kind === "POISON_IGNITE" || event.kind === "WILDFIRE_IGNITE" ? 0.38 : 0.24);
          break;
        case "STATUS_REACT":
          if (purePixelFx) {
            elementFx.surfaceBurst?.({ x: event.x, y: event.y - 18, radius: 74, paletteKey: event.paletteKey ?? "fire", kind: event.kind });
          } else {
            ring(event.x, event.y - 18, 68, 0xffe066, 0.34);
          }
          floatText(event.x, event.y - 82, t(`react.${event.kind}`), "crit");
          camera.addTrauma(0.24);
          break;
        case "TOXIC_SPIKES_SCATTERED":
          if (elementFx?.poisonReady?.(event.moveId)) {
            elementFx.poisonPlacement(event);
            const points=state.toxicSpikes[event.enemySide]?.points ?? [];
            for (const point of points) elementFx.groundSpike({...point,moveId:event.moveId});
          }
          floatText(event.x,event.y-76,t('fct.toxicSpikes'),'debuff');
          break;
        case "PB_POISON_FAILED":
          floatText(event.x,event.y-76,t('fct.ambushFailed'),'dodge');
          break;
        case "PB_POISON_TICK":
          damageNumber(event.x,event.y-65,event.amount,0xe5dce6);
          break;
        case "PARALYZE_TWITCH":
          if (purePixelFx && (event.moveId === "pb-299" || event.moveId === "pb-308")) elementFx.paralysisTwitch(event.x, event.y - 12, event.moveId);
          else if (purePixelFx) elementFx.surfaceBurst?.({ x: event.x, y: event.y - 18, radius: 44, paletteKey: "thunder", kind: "ELECTRO_CHARGE" });
          else ring(event.x, event.y - 18, 36, 0xffe066, 0.22);
          floatText(event.x, event.y - 68, t("status.PARALYZE"), "dodge");
          break;
        case "STATUS":
          if (event.status==="POISON") elementFx?.poisonStatus?.(event);
          // A burn says so once as it starts; a top-up on a burning body adds no label (Owner 2026-12-12 「只要閃一下」).
          if ((event.status === "SLEEP" || event.status === "ROOT" || event.status === "PARALYZE" || event.status === "POISON" || event.status === "BURN") && !(event.status === "BURN" && event.refresh)) {
            const label = event.severe ? t("fct.badlyPoisoned") : t(`status.${event.status === "ROOT" ? "FREEZE" : event.status}`);
            const suffix = event.status === "POISON" && (event.stacks ?? 1) > 1 ? ` ×${event.stacks}` : "";
            floatText(event.x, event.y - 66, `${label}${suffix}`, event.status === "SLEEP" || event.status === "ROOT" ? "crit" : "dodge");
          }
          break;
        case "FLURRY_HIT":
          if (purePixelFx) {
            elementFx.hit?.({ x: event.x, y: event.y - 22, groundY: event.y, moveId: event.moveId ?? "clawSweep", heavy: Boolean(event.final), angle: event.angle ?? 0 });
          } else {
            spawn({ x: event.x, y: event.y - 22, texture: textures.relaySlash ?? textures.spark, tint: event.final ? 0xffe066 : 0xffffff, scale: event.final ? 1.15 : 0.85, scaleTo: 0.25, life: 0.18, rotation: (event.angle ?? 0) + (event.hitIndex % 2 ? 0.6 : -0.6) });
            burst(event.x, event.y - 22, { count: event.final ? 14 : 6, speed: event.final ? 320 : 210, tint: event.final ? 0xff9a3c : 0xffe066, life: 0.26 });
          }
          if (event.final) { if (!purePixelFx) ring(event.x, event.y - 20, 68, 0xff9a3c, 0.3); camera.addTrauma(0.28); triggerImpactFrame(event.x, event.y - 22, 0.055); }
          break;
        case "COUNTER_UP":
          if (purePixelFx) elementFx.buff?.({ x: event.x, y: event.y - 16, paletteKey: "metal", piece: "buff-def" });
          else ring(event.x, event.y - 18, 56, 0xc79bff, 0.34);
          break;
        case "COUNTER_RIPOSTE":
          if (purePixelFx) elementFx.hit?.({ x: event.x, y: event.y - 22, groundY: event.y, moveId: "dawnLance", heavy: true });
          else { ring(event.x, event.y - 20, 108, 0xc79bff, 0.42); ring(event.x, event.y - 20, 74, 0xffe066, 0.3); burst(event.x, event.y - 22, { count: 22, speed: 360, tint: 0xc79bff, life: 0.45 }); }
          floatText(event.x, event.y - 76, t("fct.counter"), "crit", 0, event.side);
          camera.addTrauma(0.38);
          triggerImpactFrame(event.x, event.y - 22, 0.068);
          break;
        case "BACKSTAB_VANISH":
          if (purePixelFx) elementFx?.ghostEvent?.("vanish", event.moveId ?? event.artId, event);
          afterimage(event.x, event.y, 1);
          if (!purePixelFx) puff(event.x, event.y - 14, 0x5c3a8a, 5, 1.2);
          break;
        case "BACKSTAB_HIT":
          if (purePixelFx) {
            if (!elementFx.ghostEvent?.("backstab", event.moveId ?? event.artId, event)) elementFx.hit?.({ x: event.x, y: event.y - 22, groundY: event.y, moveId: event.moveId ?? "shadeStep", heavy: true, angle: event.angle ?? 0 });
          } else { spawn({ x: event.x, y: event.y - 22, texture: textures.relaySlash ?? textures.spark, tint: 0xc79bff, scale: 1.2, scaleTo: 0.2, life: 0.22, rotation: event.angle ?? 0 }); burst(event.x, event.y - 22, { count: 16, speed: 310, tint: 0xc79bff, life: 0.36 }); }
          floatText(event.x, event.y - 74, t("fct.backstab"), "crit");
          camera.addTrauma(0.26);
          break;
        case "LEAP_START":
          puff(event.x, event.y, 0xd8d0c0, 4, 1.0);
          break;
        case "LEAP_SLAM_HIT":
          elementFx?.craterShockwave?.({ x: event.x, y: event.y, moveId: event.moveId ?? "brutalCharge", radius: 132 });
          floatText(event.x, event.y - 72, t("fct.leapSlam"), "crit");
          camera.addTrauma(0.46);
          camera.focusBoost(1.048, 0.18);
          triggerImpactFrame(event.x, event.y - 14, 0.068);
          break;
        case "GROUND_WAVE_LAND":
          if (!reducedMotion && !pbMoveBody(event.moveId)?.tracksGroundWave) triggerImpactFrame(event.x,event.y-15,0.068,'white',{angle:event.angle});
          break;
        case "SHOCKWAVE_START":
          elementFx?.craterShockwave?.({ x: event.x, y: event.y, moveId: event.moveId ?? "quakeSlam", radius: event.maxRadius ?? 180 });
          if (event.moveId === "arcField") {
            elementFx?.psychicCage?.({ x: event.x, y: event.y, moveId: "arcField", mode: "cage", durationSec: 0.72, radius: 120 });
          }
          floatText(event.x, event.y - 68, t("fct.shockwave"), "dodge");
          camera.addTrauma(moveTrauma(0.32, event.moveId));
          camera.focusBoost(1.032, 0.15);
          break;
        case "GRAB_LIFT":
          if (purePixelFx && event.moveId === "pb-191") {
            const owner = event.side === "player" ? state.player : state.rivals.find(r => r.grabSlam?.moveId === event.moveId);
            elementFx?.ghostEvent?.("lift", event.moveId, {follow:bodyCenter(owner?.grabSlam?.target)});
            break;
          }
          elementFx?.normalEvent?.("lift", event);
          elementFx?.release?.({ x: event.x, y: event.y - 24, angle: 0, moveId: event.moveId ?? "impactNova", melee: true });
          break;
        case "GRAB_SLAM_HIT":
          elementFx?.normalEvent?.("slam", event);
          elementFx?.craterShockwave?.({ x: event.x, y: event.y, moveId: event.moveId ?? "impactNova", radius: 128 });
          floatText(event.x, event.y - 74, t("fct.grabSlam"), "crit");
          camera.addTrauma(moveTrauma(0.46, event.moveId));
          camera.focusBoost(1.048, 0.18);
          triggerImpactFrame(event.x, event.y - 14, 0.068);
          break;
        case 'ABSOLUTE_COLD_IMMUNE':
          floatText(event.x,event.y-74,t('fct.coldImmune'),'dodge');
          break;
        case 'STEEL_BEAM_RECOIL':
          floatText(event.x,event.y-74,t('fct.steelRecoil',{amount:Math.ceil(event.amount)}),'statDown');
          break;
        case "TK_LIFT": {
          const victim = event.side === "player" ? (state.rivals ?? []).find(r => r.active && r.hp > 0) : state.player;
          if (event.moveId === 'pb-046' && victim) {
            elementFx?.normalEvent?.('lift',event);
            const angle = Math.atan2(event.y-event.fromY,event.x-event.fromX);
            elementFx.release({moveId:event.moveId,x:event.x,y:event.y,angle,
              follow:()=>victim.hp > 0 ? {x:victim.x,y:victim.y-24-(victim.airZ??0),gripLift:true} : null});
            break;
          }
          elementFx?.psychicCage?.({ x: event.x, y: event.y, follow: event.moveId === "pb-216" ? bodyCenter(victim) : bodyFoot(victim), moveId: event.moveId ?? "nightPulse", mode: "telekinesis", durationSec: 0.65, radius: 105 });
          break;
        }
        case "TK_SLAM_HIT":
          if (event.moveId === 'pb-046') {
            elementFx?.normalEvent?.('slam',event);
            camera.addTrauma(moveTrauma(0.36,event.moveId));
            break;
          }
          elementFx?.craterShockwave?.({ x: event.x, y: event.y, moveId: event.moveId ?? "nightPulse", radius: 132 });
          floatText(event.x, event.y - 76, t("fct.tkSlam"), "crit");
          camera.addTrauma(moveTrauma(0.45, event.moveId));
          camera.focusBoost(1.048, 0.18);
          triggerImpactFrame(event.x, event.y - 14, 0.068);
          break;
        case "BURROW_START": {
          const digger = casterBody(event);
          elementFx?.burrowMound?.({ follow: bodyFoot(digger), angle: event.angle ?? 0, moveId: event.moveId ?? "own-63", durationSec: event.duration ?? 0.56 });
          if (!purePixelFx || event.moveId !== "pb-248") puff(event.x, event.y, 0xc29b68, 5, 1.25);
          camera.addTrauma(moveTrauma(0.16, event.moveId));
          break;
        }
        case "BURROW_ERUPT":
          elementFx?.groundSpike?.({ x: event.x, y: event.y, angle: event.angle ?? 0, moveId: event.moveId ?? "own-63", durationSec: 0.72, scale: 1.72 });
          if (!purePixelFx || event.moveId !== "pb-248") puff(event.x, event.y, 0xd4b07e, 6, 1.45);
          camera.addTrauma(moveTrauma(0.45, event.moveId));
          camera.focusBoost(1.048, 0.18);
          triggerImpactFrame(event.x, event.y - 16, 0.068);
          break;
        case "GROUND_SPIKE_ERUPT":
          elementFx?.groundSpike?.({ x: event.x, y: event.y, angle: event.angle ?? 0, moveId: event.moveId ?? "shardVolley", durationSec: 0.65, scale: 1.48 });
          camera.addTrauma(moveTrauma(0.14, event.moveId));
          break;
        case "HAZARD_PLACED": {
          const placedMoveId = event.moveId ?? (event.side === "player" ? state.player?.action?.moveId : (state.rivals ?? []).find(r => r.active)?.action?.moveId);
          if (event.enemySide) hazardArt[event.enemySide] = placedMoveId;
          if (placedMoveId === 'pb-198') elementFx?.normalEvent?.('placed', {...event, moveId:placedMoveId});
          if (placedMoveId === "pb-303" && elementFx?.poisonPlacement?.({...event,moveId:placedMoveId})) break;
          if (placedMoveId && pbMoveBody(placedMoveId)) {
            if (event.enemySide) hazardVisualDelayUntil[event.enemySide] = elapsed + 2.0;
            break;
          }
          ring(event.x, event.y, 64, 0xd8a6ff, 0.38);
          burst(event.x, event.y - 10, { count: 12, speed: 180, tint: 0xd5b18a, texture: textures.shard, gravity: 380, life: 0.45 });
          break;
        }
        case "HAZARD_TRIGGERED":
          if (state.relay?.mechanic?.kind === 'ENTRY_HAZARD' && field?.observe(event, state)) {
            // Snare the incoming fighter at the damage event.
          } else if (hazardArt[event.side] === "pb-269" && elementFx?.spikeEntry) {
            elementFx.spikeEntry(event.x, event.y, event.layers);
          } else {
            ring(event.x, event.y, 66, 0xff5a3c, 0.36);
            burst(event.x, event.y - 16, { count: 14, speed: 240, tint: 0xff8a3c, texture: textures.shard, gravity: 380, life: 0.42 });
          }
          damageNumber(event.x, event.y - 60, event.amount, 0xff9a7a);
          break;
        case "HAZARD_CLEARED":
          if (!(state.relay?.mechanic?.kind === 'ENTRY_HAZARD' && field?.ready()) && !pbMoveBody(event.moveId)) ring(event.x, event.y, 82, 0x7fe9ff, 0.4);
          floatText(event.x, event.y - 70, t("fct.hazardClear"), "dodge");
          break;
        case "DECOY_SPAWN":
          decoyArt[event.side] = purePixelFx && event.moveId ? elapsed : -9;
          if (!decoyDrawn(event.side)) {
            ring(event.x, event.y - 14, 58, 0x6ff7ff, 0.36);
            burst(event.x, event.y - 18, { count: 12, speed: 180, tint: 0x6ff7ff, life: 0.36 });
          }
          floatText(event.x, event.y - 68, t("fct.decoy"), "dodge");
          break;
        case "DECOY_HIT":
          burst(event.x, event.y - 20, { count: 8, speed: 220, tint: 0x6ff7ff, life: 0.28 });
          break;
        case "DECOY_BREAK":
          if (!decoyDrawn(event.side)) {
            ring(event.x, event.y - 18, 66, 0x7fe9ff, 0.35);
            burst(event.x, event.y - 20, { count: 16, speed: 280, tint: 0x7fe9ff, texture: textures.shard, gravity: 340, life: 0.45 });
          }
          floatText(event.x, event.y - 70, t("fct.decoyBreak"), "crit");
          break;
        case "WEATHER_START": {
          const wTint = event.kind === "SUN" ? 0xffe066 : event.kind === "RAIN" ? 0x6fd8ff : event.kind === "HAIL" ? 0xd8f6ff : 0xe0b56b;
          if(!field?.ready() && !['pb-125','pb-221','pb-240'].includes(event.moveId))ring(event.x, event.y, 150, wTint, 0.55);
          floatText(event.x, event.y - 82, t(`weather.${event.kind}`), "dodge");
          break;
        }
        case "WEATHER_CHIP":
          burst(event.x, event.y - 24, { count: 5, speed: 150, tint: event.kind === "HAIL" ? 0xd8f6ff : 0xe0b56b, life: 0.28 });
          damageNumber(event.x, event.y - 54, event.amount, 0xe2e8f0);
          break;
        case "APPROACH_START":
          puff(event.x, event.y, 0xc8bfae, 3, 0.9);
          break;
        case "REACTION": {
          if (!purePixelFx) { if (event.kind !== 'DUEL_START') puff(event.x, event.y - 14, event.kind === 'LEAF_BURN' ? 0x5a504c : 0xeef7ff, 5, 1.4); break; }
          if (event.kind === 'DUEL_START') {
            elementFx.reaction('duel', { melt: event.melt, sun: event.sun, head: () => { const { duel } = state; if (duel?.id !== event.duelId) return null; return (lastHead = duelHead(duel)); } });
            camera.addTrauma(0.12);
          } else if (event.kind === 'DUEL_END') {
            const at = lastHead ?? { x: event.x, y: event.y - BEAM_ELEVATION, floor: event.y, ax: 1, ay: 0 }; lastHead = null;
            for (const side of ['water', 'fire']) if (event.winner !== side) endAction(event[side], 'over', { x: at.x, y: at.y, footY: at.floor });
            elementFx.reaction('over', { ...at, winner: event.winner, melt: event.melt, sun: event.sun });
            camera.addTrauma(event.winner ? 0.24 : 0.3);
          } else if (event.kind === 'STEAM') elementFx.reaction(event.melt ? 'melt' : 'steam', { x: event.x, y: event.y - BEAM_ELEVATION, floor: event.y, size: event.size });
          else if (event.kind === 'CONDUCT') {
            // The thrown bolt ends where it went into the water; what comes out at the other end is the lightning.
            const at = { x: event.x, y: event.y - BEAM_ELEVATION - flightRise(event.waterCaster), footY: event.y }, holder = casterBody({ casterId: event.waterCaster });
            if (!(state.beams ?? []).some((beam) => beam.actionId === event.actionId)) endAction(event.actionId, 'over', at);
            const mouth = bodyCenter(holder), ux = Math.cos(event.angle), uy = Math.sin(event.angle);
            elementFx.reaction('conduct', { x: at.x, y: at.y, seconds: event.seconds, to: () => { const now = mouth(); return now && { x: now.x - ux * 14, y: now.y - uy * 14 }; } });
          } else if (event.kind === 'NUMB') {
            if (event.water != null) endAction(event.water, 'over');
            elementFx.reaction('numb', { follow: bodyCenter(casterBody({ casterId: event.targetId })), seconds: event.seconds });
          }
          else if (event.kind === 'FREEZE') {
            // The water is ice now: its own picture goes, and so does the ray that was spent on it.
            const at = { x: event.x, y: event.y - BEAM_ELEVATION - flightRise(event.waterCaster), footY: event.y }, mouth = bodyCenter(casterBody({ casterId: event.waterCaster }))();
            endAction(event.water, 'burnt', at);
            if (event.actionId != null && !(state.beams ?? []).some((beam) => beam.actionId === event.actionId)) endAction(event.actionId, 'over', at);
            const ux = Math.cos(event.angle), uy = Math.sin(event.angle);
            elementFx.reaction('freeze', { x: at.x, y: at.y, floor: event.y, to: mouth ? { x: mouth.x - ux * 16, y: mouth.y - uy * 16 } : { x: at.x + ux * event.along, y: at.y + uy * event.along }, seconds: event.seconds, stand: event.stand });
            camera.addTrauma(0.16);
          }
          else if (event.kind === 'FROZEN') {
            if (!event.swept) endAction(event.actionId, 'burnt', { x: event.x, y: event.y - BEAM_ELEVATION, footY: event.y });
            elementFx.reaction('frozen', { ...event, y: event.y - BEAM_ELEVATION, floor: event.y });
          }
          else if (event.kind === 'CHARGED') {
            if (!(state.beams ?? []).some((beam) => beam.actionId === event.bolt)) endAction(event.bolt, 'burnt'); // it is in the steel now
            elementFx.reaction('charged', { radius: event.radius, long: event.moveId === 'pb-239' ? 130 : 0, follow: () => { const shot = state.projectiles.find((one) => one.id === event.shotId && !one.dead); return shot ? { x: shot.x, y: shot.y - BEAM_ELEVATION - 10, vx: shot.vx, vy: shot.vy } : null; } });
          }
          else if (event.kind === 'GROUNDED') {
            // The bolt ends at the face of the stone. A held beam already stops there by itself.
            const at = { x: event.x, y: event.y - BEAM_ELEVATION, footY: event.y };
            if (!event.basic && !event.from && !(state.beams ?? []).some((beam) => beam.actionId === event.actionId)) endAction(event.actionId, 'over', at);
            elementFx.reaction('grounded', { ...at, floor: event.y, angle: event.angle, basic: event.basic, held: event.held, from: event.from ? bodyCenter(casterBody({ casterId: event.from })) : null });
            if (!event.held && !event.basic) camera.addTrauma(0.14);
          }
          else if (event.kind === 'SHATTER') {
            if (!event.ring) endAction(event.rockAction, 'burnt', { x: event.x, y: event.y - BEAM_ELEVATION, footY: event.y }); // its stones are in pieces: the old picture goes
            elementFx.reaction('shatter', { ...event, y: event.y - BEAM_ELEVATION, floor: event.y });
            camera.addTrauma(0.34);
          }
          else if (event.kind === 'LEAF_BURN') {
            if (event.whole) endAction(event.actionId, 'burnt', { x: event.x, y: event.y - BEAM_ELEVATION, footY: event.y });
            elementFx.reaction('burn', { ...event, y: event.y - BEAM_ELEVATION - 10, floor: event.y });
          }
          else airBeat(event);
          break;
        }
        case "CLASH":
          if (event.kind === 'STEAM_CLASH' && purePixelFx) break; // the steam says it (CANCEL below)
          elementFx?.clash?.({ x: event.x, y: event.y - 16, tint: 0xffe97a });
          if (!purePixelFx) {
            ring(event.x, event.y - 16, 62, 0xfff0a0, 0.34);
            burst(event.x, event.y - 16, { count: 16, speed: 340, tint: 0xffe066, life: 0.36 });
          }
          floatText(event.x, event.y - 54, "Clash!", "crit");
          camera.addTrauma(0.28);
          if (event.kind === 'PAYBACK_CLASH') impactQueued = { at: elapsed + 0.18, wx: event.x, wy: event.y - 18, style: 'black', angle: 0 };
          if (event.kind === "LUNGE_CLASH" || event.kind === "HEAVY_CLASH") triggerImpactFrame(event.x, event.y - 16, 0.055);
          break;
        case "TEMP_PROP_SPAWN":
          if (event.owner === 'arena-vent') {
            puff(event.x + cell / 2, event.y - 8, 0x96849a, 4, .7);
            break;
          }
          if (purePixelFx) {
            const pk = event.material === "ICE" ? "ice" : event.material === "WOOD" ? "nature" : event.material === "BASALT" ? "fire" : event.material === "CRYSTAL" ? (event.element === "shadow" ? "dark" : event.element === "water" ? "water" : "light") : "earth";
            elementFx?.buff?.({ x: event.x, y: event.y - 12, paletteKey: pk, piece: "buff-def" });
          } else {
            ring(event.x, event.y, 44, event.material === "ICE" ? 0xb8f0ff : event.material === "CRYSTAL" ? 0x6ff7ff : event.material === "WOOD" ? 0x7be88a : event.material === "BASALT" ? 0xff7a3c : 0xd8c39e, 0.32);
            burst(event.x, event.y - 14, { count: 10, speed: 190, tint: event.material === "ICE" ? 0xd8f6ff : 0xc2b092, texture: textures.shard, gravity: 380, life: 0.45 });
          }
          camera.addTrauma(0.14);
          break;
        case "BASALT_CHIP":
          burst(event.x,event.y,{count:6,speed:105,tint:0x827188,texture:textures.shard,gravity:320,life:.3});
          break;
        case "TEMP_PROP_EXPIRE":
          puff(event.x, event.y - 10, event.material === "ICE" ? 0xd8f6ff : 0xb7bec2, 4, 1.1);
          break;
        // STAGE_MECHANICS_20261215: a Journey stage's ground rule pushes up through the field where it is laid or grows back.
        case 'RELAY_INTRO':
          if(bossArt && !reducedMotion) camera.addTrauma(.42);
          break;
        case 'RELAY_END':
          if(bossArt && event.winner==='player') {
            hitStop=.18;
            koSlowMo=0;
          }
          break;
        case "BOSS_BEAT":
          if(event.beat==='LOCK' || event.beat==='EXPEL') bossContact(true);
          if(event.beat==='KNEEL') {
            if (MAP.battleFieldId!==lampField) floatText(event.x+252,event.y-112,t('relay.bossKneel'),'crit');
            if(!reducedMotion) camera.addTrauma(.32);
          }
          if (event.beat==='PHASE' && !reducedMotion) camera.addTrauma(.48);
          if (event.shape==='ALL' && event.beat==='LAND' && !reducedMotion &&
              !events.some(e=>e.type==='PLAYER_HIT' && e.source==='BOSS_AREA' && !e.guarded)) camera.addTrauma(.58);
          break;
        case "STAGE_MECHANIC": {
          if (field?.ready()) break;
          if (event.phase !== "LAY" && event.phase !== "REGROW") break;
          if (event.kind === "ENTRY_HAZARD") break; // the hedge itself is the mark (drawStageThorns)
          const mud = event.patch === "MUD_PATCH";
          ring(event.x, event.y, event.radius ?? 72, mud ? 0xb98a5a : 0x6fd36b, 0.42);
          burst(event.x, event.y - 8, { count: mud ? 10 : 14, speed: mud ? 150 : 210, tint: mud ? 0x8a6239 : 0x58b84f, texture: textures.shard, gravity: 420, life: 0.5 });
          puff(event.x, event.y, mud ? 0xa8845e : 0x9be08f, 3, 1.0);
          break;
        }
        case "SUDDEN_DEATH":
          ring(state.player.x, state.player.y, 180, 0xff3b5c, 0.55);
          camera.addTrauma(0.32);
          floatText(state.player.x, state.player.y - 84, t("relay.suddenDeathShort"), "crit");
          break;
        case "MATE_HIT": burst(event.x, event.y - 40, { count: 4, speed: 160, tint: 0x9fe8ff }); break;
        case "PERFECT_DODGE": if (bossArt) break; ring(event.x, event.y - 20, 70, 0x7fe9ff, 0.35); burst(event.x, event.y - 20, { count: 10, speed: 320, tint: 0x7fe9ff }); break;
        case "DASH": {
          // The event says where, not who: a second rush can be the rival's.
          const off = (body) => body ? Math.hypot(event.x - body.x, event.y - body.y) : Infinity;
          const side = off(state.rivals[0]) < off(state.player) ? 'rival' : 'player', up = sideRise(side);
          afterimage(event.x, event.y - up, event.dirX);
          // In the air its feet leave no dust.
          if (up > 6) break;
          if (purePixelFx && elementFx.dashSmoke) {
            elementFx.dashSmoke({ x: event.x, y: event.y, dirX: event.dirX ?? 1, dirY: event.dirY ?? 0, follow: () => { const body = (side === 'rival' && state.rivals[0]) || state.player; return { x: body.x, y: body.y, footY: body.y }; } });
          } else {
            puff(event.x, event.y, 0xa89580, 3, 0.9);
          }
          break;
        }
        case "FIRE_BURNT_OUT": syncFireCell(event.cell); break;
        case "FIRE_IGNITE": syncFireCell(event.cell); if (event.source !== "SPREAD") burst(event.x, event.y, { count: 6, speed: 160, tint: 0xff9a3c, gravity: -120 }); break;
        case "FIRE_OUT": syncFireCell(event.cell); puff(event.x, event.y, 0xe8f4ff, 3, 1.4); break;
        case "ICE_FORM": burst(event.x, event.y, { count: 3, speed: 70, tint: 0xd8f6ff, texture: textures.shard, life:.3 }); break;
        case "ICE_CRACK_WARN": burst(event.x, event.y, { count: 2, speed: 80, tint: 0xffffff, texture: textures.shard, life: 0.3 }); break;
        case "ICE_MELT": ring(event.x, event.y, 30, 0x7fd8ff, 0.4, 0.6);spawn({x:event.x,y:event.y,texture:textures.iceMelt,scale:1,scaleTo:.8,life:.35,alpha:.7,add:false});break;
        case "ICE_MELT_HIT": puff(event.x,event.y,0xc6edf5,2,.6);break;
        case "PROP_HIT": if (relayMode && event.material !== 'TIMBER') { relayCoverHit(event, false); break; }
          if(typeof elementFx?.prop==='function')elementFx.prop({x:event.x,y:event.y,material:'TIMBER',broken:false});
          burst(event.x,event.y-22,{count:3,speed:100,tint:event.cause==="FIRE"?0x8b6948:0xffffff,texture:textures.timberChip,life:.35,gravity:180});break;
        case "PROP_DESTROYED": if (relayMode && event.material !== 'TIMBER') { relayCoverHit(event, true); break; }
          if(typeof elementFx?.prop==='function')elementFx.prop({x:event.x,y:event.y,material:'TIMBER',broken:true});
          burst(event.x,event.y-20,{count:rich?14:7,speed:180,tint:event.charred?0x504033:0xffffff,texture:textures.timberChip,life:.7,gravity:220});puff(event.x,event.y-15,event.charred?0x6a645d:0xa88c64,3,.9);break;
        case "FELL_IN_WATER": ring(event.x, event.y, 60, 0x9fe8ff, 0.5); burst(event.x, event.y, { count: 12, speed: 220, tint: 0xbff4ff, gravity: 500, life: 0.55 }); camera.addTrauma(0.2); break;
        case "RECOVERED": ring(event.x, event.y, 50, 0x7fffd4, 0.4); burst(event.x, event.y - 30, { count: 10, speed: 160, tint: 0x7fffd4, gravity: -100 }); break;
        case "SURGE": waves.push({ age: 0 }); break;
        case "SURGE_SPLASH": ring(event.x, event.y, event.radius, 0x7fe9ff, 0.5); burst(event.x, event.y, { count: 14, speed: 260, tint: 0xbff4ff, gravity: 420, life: 0.6 }); break;
        case "POD_BURST": ring(event.x, event.y, 120, 0xd8f6ff, 0.45); burst(event.x, event.y - 20, { count: 16, speed: 300, tint: 0xd8f6ff, texture: textures.shard, scale: 1.8 }); camera.addTrauma(0.15); break;
        case "CANCEL": {
          // Stage four clashes: steam where water or frost meets fire, sparks where shots meet.
          if (event.rule === 'STEAM_CLASH' && purePixelFx) { elementFx.reaction(event.melt ? 'melt' : 'steam', { x: event.x, y: event.y - BEAM_ELEVATION, floor: event.y, size: 1 }); break; }
          if (event.rule === 'STEAM_CLASH') { puff(event.x, event.y - 12, 0xeef7ff, 5, 1.4); ring(event.x, event.y - 12, 34, 0xeef7ff, 0.3); break; }
          if (['WAVE_SWALLOWS_SHOT', 'HEAVY_SHOT_WINS', 'SHOTS_TRADE'].includes(event.rule)) {
            burst(event.x, event.y - 12, { count: event.rule === 'SHOTS_TRADE' ? 10 : 6, speed: 260, tint: 0xffffff, life: 0.3 });
            ring(event.x, event.y - 12, 26, 0xffffff, 0.2); camera.addTrauma(0.08); break;
          }
          const tint = event.rule === "WATER_QUENCHES_EMBER" ? 0xeef7ff : event.rule === "LASER_BREAKS_SHARD" ? 0xc9a8ff : 0xff9be8;
          if (event.rule === "WATER_QUENCHES_EMBER") puff(event.x, event.y - 12, tint, 3, 0.9);
          else burst(event.x, event.y - 12, { count: event.rule === "LASER_BREAKS_SHARD" ? 10 : 5, speed: 200, tint, texture: textures.shard });
          break;
        }
        case "SHARD_BLOCK": burst(event.x, event.y - 12, { count: 3, speed: 240, tint: 0xd9c4ff, life: 0.18 }); break;
        case "SHOT_BLOCKED": burst(event.x, event.y, { count: 3, speed: 120, tint: 0xffe2b0, life: 0.2 }); break;
        case "WALL_SLAM":
          ring(event.x, event.y, 70, event.target === "player" ? 0xff4a4a : 0xffd34d, 0.4);
          burst(event.x, event.y - 20, { count: 14, speed: 300, tint: 0xd8d0c0, texture: textures.shard, scale: 1.4, gravity: 420, life: 0.5 });
          camera.addTrauma(event.target === "player" ? 0.5 : 0.35);
          if (event.target === "rival") crowdReact("CHEER", event.x, 1);
          break;
        case "SLAM": ring(event.x, event.y, event.radius, 0xff5a3c, 0.45); puff(event.x, event.y, 0xa89580, 6, 2); camera.addTrauma(0.55); break;
        case "BOSS_SPAWN": ring(event.x, event.y, 220, 0xa58bff, 0.9); camera.addTrauma(0.3); break;
        case "BOSS_READY": ring(event.x, event.y, 260, 0xff5c8a, 0.6); camera.addTrauma(0.45); break;
        case "BOSS_ENRAGE": ring(event.x, event.y, 200, 0xff3b3b, 0.5); break;
        case "BOSS_DOWN":
          for (let i = 0; i < 4; i++) ring(event.x, event.y - 60, 120 + i * 80, i % 2 ? 0xffffff : 0xa58bff, 0.5 + i * 0.15);
          burst(event.x, event.y - 60, { count: 40, speed: 420, tint: 0xd8c8ff, texture: textures.shard, scale: 2.2, gravity: 300, life: 1.1 });
          camera.addTrauma(0.8); crowdReact("BOSS_DOWN", event.x, 1.5); break;
        case "BEACON_CAPTURED": ring(event.x, event.y, 140, 0x5affc8, 0.6); burst(event.x, event.y - 40, { count: 16, speed: 240, tint: 0x5affc8, gravity: -160 }); break;
        case "CORE_OUT": ring(event.x, event.y, 120, 0x9fe8ff, 0.6); puff(event.x, event.y, 0xffffff, 6, 2.2); break;
        case "ELEMENT_CHAIN": burst(event.x, event.y - 20, { count: 6, speed: 180, tint: elementTint[event.kind] ?? 0xffffff, gravity: -80 }); break;
        case "CROWD": crowdReact(event.source, event.x, event.source === "BOSS_DOWN" ? 1.5 : 1); break;
        case "CHEER": crowdReact("CHEER", state.player.x, 1.4); confetti(); break;
        case "PICKUP": spawn({ x: event.x, y: event.y - 10, texture: textures.glow, tint: 0x5ff3ff, scale: 0.35, scaleTo: 0.05, life: 0.2 }); break;
        case "PLAYER_DOWN":
          if(state.relay?.boss?.tier==='APEX') {
            if(!reducedMotion) {
              // The lethal area strike already started the contact hold.
              if (!hitStop) bossContact(true);
              burst(event.x,event.y-45,{count:20,speed:470,tint:0xbfefff,texture:textures.shard,
                gravity:790,angle:-Math.PI/2,spread:3.7,scale:3.5,spin:8,life:.48});
            }
            break;
          }
          camera.addTrauma(0.6); burst(event.x, event.y - 30, { count: 16, speed: 240, tint: 0xff6a6a, texture: textures.shard }); break;
        case "PLAYER_RESPAWN": ring(event.x, event.y, 80, 0x7fffd4, 0.6); break;
        case "MATE_DOWN": ring(event.x, event.y, 70, 0xff6a6a, 0.5); break;
        case "MATE_REVIVED": ring(event.x, event.y, 90, 0x8dffb0, 0.6); burst(event.x, event.y - 40, { count: 12, speed: 200, tint: 0x8dffb0, gravity: -120 }); break;
        case "MOUNTED": ring(event.x, event.y, 70, 0x7fe9ff, 0.35); break;
        case "OVERHEAT": puff(state.player.x, state.player.y - 40, 0xdddddd, 6, 1.2); break;
        case "BRIDGE_LIFTED": bridgeLift = 0; camera.addTrauma(0.25); break;
        case "CAST": lockOnCallout(event); if(state.gameMode==='RELAY'&&!kitShots){const fx=relayLook(event.moveId,event.team);spawn({x:event.x,y:event.y-BEAM_ELEVATION,texture:textures.ring,tint:fx.tint,scale:.7,scaleTo:.12,life:event.windup,alpha:.65});
            // Charge orb at the hand: grows through the windup, so the release reads before it lands.
            if(event.moveType!=='LUNGE'&&!elementFx){const at=releaseAt(event);spawn({x:at.x,y:at.y,texture:textures.glow,tint:fx.tint,scale:.12,scaleTo:.5,life:Math.max(.12,event.windup),alpha:.9});}}break;
        case "CAST_RELEASE": {
          if (atlasLunge) break;
          if(state.gameMode==='RELAY') {
            const fx=relayLook(event.moveId,event.team),{x,y,reviewed}=releaseAt(event);
            // Shots of a reviewed body are drawn leaving its mouth or hand, then settle on their path.
            if(reviewed)releaseOrigins.set(event.actionId,{x,y,born:elapsed});
            if(kitShots)break;
            spawn({x,y,texture:event.moveType==='LUNGE'?textures.relaySlash:textures.glow,tint:fx.tint,scale:event.moveType==='LUNGE'?.7:.6,scaleTo:.15,life:.19,rotation:event.angle});
            burst(x,y,{count:5,speed:150,angle:event.angle,spread:1.2,tint:fx.tint,texture:fx.texture==='relayCrystal'?textures.shard:textures.spark,life:.22});
          } else if(event.team==='player')spawn({x:event.x+Math.cos(event.angle)*26,y:event.y-BEAM_ELEVATION+Math.sin(event.angle)*26,texture:textures.glow,tint:0x6ff7ff,scale:.45,scaleTo:.1,life:.14});break;
        }
        case "ULT_CAST": lockOnCallout(event); camera.addTrauma(0.25); camera.focusBoost?.(1.22, 0.5); crowdReact("CHEER", event.x, 1.2);
          if (!purePixelFx) {
            ring(event.x, event.y, 160, event.team === "player" ? 0xffe066 : 0xff3b5c, 0.5);
            spawn({ x: event.x, y: event.y, texture: textures.ring, tint: event.team === "player" ? 0x5ff3ff : 0xb18cff, scale: 1.6, scaleTo: 0.15, life: 0.42, alpha: 0.9 });
          }
          break;
        case "RELAY_TAG_BURST": {
          // 3v3 trial: the rival (an AI player) has the same tag-in shockwave, drawn from its own fighter.
          const tagger = event.side === 'rival' ? (state.rivals ?? []).find((r) => r.active && r.hp > 0) ?? state.rivals?.[0] : state.player;
          const tagView = event.side === 'rival' ? rivalViews.get(tagger?.id) : playerView;
          const fx = relayLook(tagger?.kit?.moves?.[0] ?? 'waterShot', event.side === 'rival' ? 'rival' : 'player');
          const tint = event.perfect ? 0xffe066 : fx.tint;
          // A filmed send-in has its own landing burst; the dash trail and hit spark would bury the newcomer.
          const sentIn = event.sentIn === true, away = Boolean(tagger?.recall?.arriving);
          if (away && purePixelFx) elementFx.switchBeat('wave', { ...event, paletteKey: paletteOf(tagger) });
          if (tagView?.sprite && !sentIn && !away) {
            afterimage(event.x - (tagger.facing || 1) * 44, event.y, tagger.facing, tagView.sprite, tint);
            afterimage(event.x - (tagger.facing || 1) * 22, event.y, tagger.facing, tagView.sprite, tint);
          }
          if (!purePixelFx) {
            for (let i = 0; i < 3; i++) ring(event.x, event.y - 12, (event.radius ?? 135) * (0.55 + i * 0.22), tint, 0.36 + i * 0.08);
            burst(event.x, event.y - 16, { count: event.perfect ? 22 : 14, speed: event.perfect ? 340 : 250, tint, life: 0.48 });
          }
          if (!sentIn && !away) elementFx?.hit({ x: event.x, y: event.y - 20, groundY: event.y, moveId: tagger?.kit?.moves?.[0] ?? 'waterShot', speciesId: tagger?.speciesId, heavy: true });
          camera.focusBoost?.(event.perfect ? 1.22 : 1.14, 0.38);
          camera.addTrauma(event.perfect ? 0.42 : 0.25);
          hitStop = Math.max(hitStop, reducedMotion ? 0 : event.perfect ? 0.075 : 0.045);
          // In a send-in close-up the screen's switch caption already sits there; two labels would overlap.
          // One line for a perfect switch: the screen's own caption already says so, with the TP it gives.
          if (!sentIn && !(away && event.perfect)) floatText(event.x, event.y - 64, event.perfect ? t("relay.perfectSwitchShort") : t("relay.tagShockwave"), "crit", 0, event.side === 'rival' ? 'rival' : 'player');
          break;
        }
        case "RELAY_RECALL":
          if (purePixelFx) elementFx.switchBeat('recall', { ...event, paletteKey: paletteOf(bodyOf(event.side)) });
          break;
        case "RELAY_ARRIVE":
          if (event.side === 'player') playerSwitches++;
          if (!purePixelFx) break;
          elementFx.switchBeat('flight', { ...event, paletteKey: paletteOf(bodyOf(event.side)) });
          elementFx.sendIn?.({ ...event.to, paletteKey: paletteOf(bodyOf(event.side)), life: event.seconds + 0.35, landAt: event.seconds });
          break;
        case "RELAY_LANDED":
          camera.addTrauma(0.24);
          if (!purePixelFx) ring(event.x, event.y - 10, 70, 0xffffff, 0.4);
          break;
        case "SWITCH_DODGE":
          if (!bodyOf(event.side)?.recall?.perfect) floatText(event.x, event.y - 78, t("fct.dodge"), "dodge", 0, event.side);
          break;
        case "ARMOUR_HELD":
          if (purePixelFx) elementFx.switchBeat('held', event);
          break;
        case "CHARGE_BREAK":
          if (purePixelFx) elementFx.switchBeat('broken', { ...event, paletteKey: elementFx.look?.(event.moveId)?.paletteKey ?? 'light' });
          else ring(event.x, event.y - 20, 70, 0xffd84a, 0.3);
          camera.addTrauma(0.3);
          if (!reducedMotion) hitStop = Math.max(hitStop, 0.09);
          floatText(event.x, event.y - 88, t("fct.chargeBreak"), "crit", 0, event.side);
          break;
        case "RELAY_PERFECT_SWITCH":
          if (!purePixelFx) ring(event.x, event.y - 24, 96, 0xffe066, 0.4);
          if (!purePixelFx) floatText(event.x, event.y - 84, "+25 TP", "dodge");
          break;
        case "TRI_LINK_RUSH": {
          const coreClaim = state.relay?.arena?.superCore?.claimed &&
            field?.pickup({ kind:'SUPER_CORE', x:event.originX, y:event.originY, team:0 }, state);
          camera.focusBoost?.(1.25, 0.55);
          camera.addTrauma(0.55);
          hitStop = Math.max(hitStop, reducedMotion ? 0 : 0.085);
          if (!coreClaim && !purePixelFx) {
            for (let i = 0; i < 4; i++) ring(event.x, event.y - 20, 110 + i * 55, [0xffe066, 0x6ff7ff, 0xff6ad5, 0x8dffb0][i % 4], 0.45 + i * 0.1);
            burst(event.x, event.y - 24, { count: 32, speed: 380, tint: 0xffe066, texture: textures.shard, scale: 1.8, life: 0.7 });
          }
          if (!coreClaim && elementFx) {
            const rect = view ? { x: view.centerX - view.halfW, y: view.centerY - view.halfH, width: view.halfW * 2, height: view.halfH * 2 } : { x: 0, y: 0, width: worldWidth, height: worldHeight };
            elementFx.ult({ moveId: state.player.kit?.ultimate ?? 'coreNova', speciesId: state.player.speciesId, rect, center: { x: event.x, y: event.y - 24 } });
          }
          floatText(event.x, event.y - 72, t("relay.triLinkShort"), "crit");
          break;
        }
        case "SUPER_CORE_WARNING":
        case "SUPER_CORE_ACTIVE":
          if (field?.supports("SUPER_CORE") || purePixelFx && elementFx.arenaZone?.({ x: event.x, y: event.y, kind: "SUPER_CORE", phase: event.type === "SUPER_CORE_WARNING" ? "WARNING" : "ACTIVE", radius: event.radius ?? 76 })) {
            if (event.type === "SUPER_CORE_ACTIVE") floatText(event.x, event.y - 54, t("arena.SUPER_CORE.short"), "crit");
            break;
          }
          ring(event.x, event.y, (event.radius ?? 68) * 1.35, 0xffe066, 0.5);
          if (event.type === "SUPER_CORE_ACTIVE") floatText(event.x, event.y - 54, t("arena.SUPER_CORE.short"), "crit");
          break;
        case "RIVAL_KO": {
          if(bossArt) break;
          const isFinalKo = relayMode ? (state.relay?.enemiesRemaining ?? 0) <= 1 || state.rivals.every((r) => r.hp <= 0) : true;
          camera.focusBoost?.(isFinalKo ? 1.26 : 1.22, isFinalKo ? 0.55 : 0.48);
          camera.addTrauma(isFinalKo ? 0.58 : 0.5);
          hitStop = Math.max(hitStop, reducedMotion ? 0 : (isFinalKo ? 0.095 : 0.08));
          if (!reducedMotion) {
            koSlowMo = Math.max(koSlowMo, isFinalKo ? 0.44 : 0.22);
            koSlowMoScale = isFinalKo ? 0.26 : 0.42;
          }
          triggerImpactFrame(event.x, event.y - 24, isFinalKo ? 0.085 : 0.072);
          for (let i = 0; i < 3; i++) ring(event.x, event.y - 20, 75 + i * 40, i % 2 ? 0xffffff : 0xffd34d, 0.42 + i * 0.1);
          burst(event.x, event.y - 24, { count: 24, speed: 340, tint: 0xffd34d, texture: textures.shard, scale: 1.7, gravity: 280, life: 0.75 });
          floatText(event.x, event.y - 66, t("relay.ko"), "crit");
          break;
        }
        case "EVOLUTION_WAVE":
          ring(event.x, event.y, event.radius, 0xffe59c, 0.27);
          break;
        case "BURST":
          if (state.relay?.performance) break; // The existing shell runs on its own performance clock.
          camera.focusBoost?.(1.22, 0.48);
          hitStop = Math.max(hitStop, reducedMotion ? 0 : 0.065);
          triggerImpactFrame(event.x, event.y - 24, 0.062);
          ring(event.x, event.y - 24, 130, 0xffe066, 0.48);
          burst(event.x, event.y - 24, { count: 22, speed: 320, tint: 0xffe066, life: 0.55 });
          break;
        case "NOVA":
          if (elementFx?.normalReady?.(event.moveId)) {
            elementFx.normalEvent("burst",event);
            camera.addTrauma(pbMoveBody(event.moveId) ? 0.45 : 0.5);
            break;
          }
          if (pbMoveBody(event.moveId)) { camera.addTrauma(0.45); break; }
          if (!purePixelFx && atlas.place(event, event.moveId, 'burst', event.x, event.y, 0, event.radius, 0, true, true)) {
            camera.addTrauma(0.5); break;
          }
          if (kitShots && state.gameMode === 'RELAY' && elementFx.area({ x: event.x, y: event.y - 20, radius: event.radius, moveId: event.moveId, speciesId: casterSpecies(event), casterId: event.casterId })) { camera.addTrauma(0.5); break; }
          for (let i = 0; i < 3; i++) ring(event.x, event.y, event.radius * (0.6 + i * 0.25), state.gameMode==='RELAY'?relayLook(event.moveId,event.team).tint:event.effect === "ROOT" ? 0xc8f4ff : event.effect === "SLOW" ? 0x5fd8c8 : 0xff8a3c, 0.4 + i * 0.12);
          burst(event.x, event.y - 20, { count: 24, speed: 380, tint: state.gameMode==='RELAY'?relayLook(event.moveId,event.team).tint:event.effect === "ROOT" ? 0xd8f6ff : 0xffb070, texture: textures.shard, scale: 1.8, gravity: 200, life: 0.7 }); camera.addTrauma(0.5);
          if (state.gameMode === 'RELAY') relayImpact(event.x, event.y - 20, relayLook(event.moveId, event.team)); break;
        case "SALVO_LAUNCH": {
          const salvoCaster = casterView(event.casterId);
          const muzzles = salvoCaster?.launchMuzzles?.(event.moveId) ?? null;
          elementFx?.radialSalvo(muzzles ? { ...event, muzzles } : event);
          break;
        }
        case "ZONE_PLACED":
          elementFx?.fairyEvent?.("placed",event);
          break;
        case "ZONE_BURST":
          if (event.moveId === 'pb-318' && elementFx?.forgeWindup?.(event.moveId)) {
            elementFx.area({moveId:event.moveId, x:event.x, y:event.y, radius:event.radius});
            break;
          }
          if (event.moveId === "pb-325" || event.moveId === "pb-326") break;
          if (event.moveId === 'pb-295' && purePixelFx && elementFx.area({x:event.x,y:event.y,radius:event.radius,moveId:event.moveId})) break;
          if (purePixelFx && elementFx.darkEvent?.("burst",event)) break;
          if (event.moveId === "pb-060") elementFx?.dragonEvent?.("burst",event);
          elementFx?.fairyEvent?.("burst", event);
          if (elementFx?.normalReady?.(event.moveId)) {
            elementFx.normalEvent("burst",event);
            if (!pbMoveBody(event.moveId)?.ownsZoneFx) camera.addTrauma(0.18);
            break;
          }
          if (pbMoveBody(event.moveId)?.scriptedGround || pbMoveBody(event.moveId)?.ownsZoneFx) break;
          if (!purePixelFx && atlas.place(event, event.moveId, 'burst', event.x, event.y,
          0, event.radius, 0, true, true)) { camera.addTrauma(0.18); break; }
          if (kitShots && state.gameMode === 'RELAY' && elementFx.area({ x: event.x, y: event.y, radius: event.radius, moveId: event.moveId, speciesId: casterSpecies(event), casterId: event.casterId })) { camera.addTrauma(0.18); break; }
          ring(event.x, event.y, event.radius, event.team === "player" ? 0x6ff7ff : 0xff5a3c, 0.35);
          burst(event.x, event.y, { count: 12, speed: 260, tint: state.gameMode==='RELAY'?relayLook(event.moveId,event.team).tint:event.effect === "ROOT" ? 0xd8f6ff : event.effect === "IGNITE" ? 0xff9a3c : 0xbff4ff, gravity: 260, life: 0.5 }); camera.addTrauma(0.18);
          if (state.gameMode === 'RELAY') relayImpact(event.x, event.y, relayLook(event.moveId, event.team)); break;
        case "CAST_TELEGRAPH":
          if (purePixelFx && !(event.team === "player" && pbMoveBody(event.moveId))) {
            elementFx.telegraph?.({ tag: castTagOf(event), x: event.x, y: event.y, angle: event.angle ?? 0, shape: event.shape, radius: event.radius, range: event.range, team: event.team, moveId: event.moveId });
          }
          break;
        // 3v3 trial move chains: a link lands with a short freeze and a ring at the caster; a launch rings the feet;
        // a landing raises a dust ring where the body comes down.
        case "CHAIN":
          if (!reducedMotion) hitStop = Math.max(hitStop, 0.06);
          camera.addTrauma(0.14 + 0.06 * Math.min(3, event.count ?? 2));
          ring(event.x, event.y - 20, 46 + 10 * (event.count ?? 2), 0xffcf8a, 0.35);
          break;
        case "AIR_LAUNCH":
          // A launch reads as one: a ring at the feet, a word over the body and a short freeze.
          if (!elementFx?.landDust?.({ x: event.x, y: event.y, radius: 30 })) ring(event.x, event.y, 40, 0xeaf6ff, 0.3);
          floatText(event.x, event.y - 92, "Launch!", "crit");
          if (!reducedMotion) hitStop = Math.max(hitStop, 0.06);
          camera.addTrauma(0.18);
          break;
        case "AIR_LAND": if (!elementFx?.landDust?.({ x: event.x, y: event.y, radius: 44 })) ring(event.x, event.y, 54, 0xd8c8a0, 0.35); camera.addTrauma(0.1); break;
        case "DEPLOY_SHIELD":
          if (purePixelFx) {
            elementFx.deployShield?.({ x: event.x, y: event.y, team: event.team });
          }
          break;
        case "ABILITY_PROC": {
          const abPal = event.abilityId === "WATER_ABSORB" ? "water"
            : event.abilityId === "VOLT_ABSORB" ? "thunder"
              : event.abilityId === "FLASH_FIRE" ? "fire"
                : event.abilityId === "REGENERATOR" ? "nature"
                  : event.abilityId === "STURDY" ? "earth"
                    : event.abilityId === "SPEED_BOOST" ? "dark" : "light";
          if (purePixelFx) {
            if (event.abilityId === "WATER_ABSORB" || event.abilityId === "REGENERATOR") {
              elementFx.heal?.({ x: event.x, y: event.y - 14 });
            } else {
              elementFx.buff?.({ x: event.x, y: event.y - 16, paletteKey: abPal, piece: event.abilityId === "STURDY" ? "buff-def" : "buff-atk" });
            }
          }
          floatText(event.x, event.y - 78, t("ability.proc", { name: t(`ability.${event.abilityId}`) }), "crit");
          break;
        }
        case "BARRIER_UP":
          if (purePixelFx) {
            if (event.moveId !== 'pb-155') elementFx.buff?.({ x: event.x, y: event.y - 16, paletteKey: elementFx.look?.(event.moveId)?.paletteKey ?? "light", piece: "buff-def" });
            break;
          }
          if (elementFx && event.moveId === 'pb-155') break;
          if (event.casterId === state.player.id) {
            activeGuard = atlas.ready(event.moveId, 'active') ? event : null;
            if (activeGuard) break;
          }
          ring(event.x, event.y - 16, 70, 0xffe066, 0.3); break;
        case "ARENA_WARNING":
          if (field?.supports(event.kind)) break;
          for (const zone of event.zones) {
            if (purePixelFx && elementFx.arenaZone?.({ x: zone.x, y: zone.y, kind: event.kind, phase: "WARNING", radius: zone.radius })) continue;
            ring(zone.x, zone.y, zone.radius, ZONE_TINT[event.kind] ?? 0xffffff, 0.5);
          }
          break;
        case "ARENA_ACTIVE":
          if (field?.supports(event.kind)) break;
          for (const zone of state.relay?.arena?.zones ?? []) {
            if (purePixelFx && elementFx.arenaZone?.({ x: zone.x, y: zone.y, kind: event.kind, phase: "ACTIVE", radius: zone.radius })) continue;
            ring(zone.x, zone.y, zone.radius * 1.3, ZONE_TINT[event.kind] ?? 0xffffff, 0.45);
            if (!purePixelFx) burst(zone.x, zone.y, { count: 10, speed: 160, tint: ZONE_TINT[event.kind] ?? 0xffffff, life: 0.5 });
          }
          break;
        case "ARENA_CLAIM":
          if (!field?.pickup(event,state) && !(purePixelFx && elementFx.arenaZone?.({ x: event.x, y: event.y, kind: event.kind, phase: "CLAIM", radius: 74 }))) {
            ring(event.x, event.y, 80, ZONE_TINT[event.kind] ?? 0xffffff, 0.4);
            if (!purePixelFx) burst(event.x, event.y - 20, { count: 14, speed: 240, tint: ZONE_TINT[event.kind] ?? 0xffffff, life: 0.55 });
          }
          if (event.team === 0) crowdReact("CHEER", event.x, 0.8);
          break;
        case "ARENA_PRESSURE": if (!grid.map.basaltPilot) camera.addTrauma(0.3); break;
        case "EFFECTIVE": if (!purePixelFx) { ring(event.x, event.y - 30, event.mult > 1 ? 52 : 40, event.mult > 1 ? 0xffd34d : 0x9aa4b0, 0.32);
          if (event.mult > 1) burst(event.x, event.y - 34, { count: 6, speed: 200, tint: 0xffd34d, life: 0.35 }); } break;
        case "STATUS_CLEARED":
          if (purePixelFx) { elementFx.buff?.({ x: event.x, y: event.y - 16, paletteKey: "light", piece: "cleanse" }); break; }
          burst(event.x, event.y - 24, { count: 8, speed: 180, tint: 0xd8f6ff, texture: textures.shard, gravity: 300, life: 0.45 }); puff(event.x, event.y - 10, 0xeef7ff, 3, 1); break;
        case "BLINK":
          if (purePixelFx) {
            afterimage(event.fromX, event.fromY, event.x - event.fromX);
            elementFx.release?.({ x: event.x, y: event.y - 18, angle: event.angle ?? 0, moveId: event.moveId ?? "shadeStep", melee: true });
            break;
          }
          if (atlas.ready(event.moveId, 'origin') && atlas.ready(event.moveId, 'arrival')) {
            if (Math.hypot(event.x - event.fromX, event.y - event.fromY) > 0) {
              atlas.place({}, event.moveId, 'origin', event.fromX, event.fromY - BEAM_ELEVATION, event.angle, 1, 0, false, true);
            }
            atlas.place(event, event.moveId, 'arrival', event.x, event.y - BEAM_ELEVATION, event.angle, 1, 0, false, true);
            break;
          }
          afterimage(event.fromX, event.fromY, event.x - event.fromX); burst(event.x, event.y - 20, { count: 10, speed: 200, tint: 0xd8f6ff, texture: textures.shard }); break;
        case "RIVAL_HIT": {
          if(state.relay?.boss?.rescue) break;
          const hitAng = Math.atan2(event.y - state.player.y, event.x - state.player.x);
          if (!purePixelFx && !atlasContact && event.cause !== "LASER" && !(kitShots && relayMode)) { burst(event.x, event.y - 30, { count: 5, speed: 220, tint: 0xffd0d0 }); contact(event.x, event.y - 30, 0xffb070); }
          const blocked = MAP.battleFieldId===lampField ? event.dark ?? darkHit(state.relay.boss,state.player)
            : MAP.battleFieldId===spearField ? farHit(state.relay.boss,event,state.player)
            : MAP.battleFieldId===oathField && shieldFront(state.relay.boss,event,state.player);
          damageNumber(event.x, event.y - 56 - sideRise('rival'), event.amount, blocked ? 0xadb5bf : event.guarded ? 0xffe08a : 0xffffff,
            state.relayRules === 'pb' && event.contact?.actionId != null ? `R:${event.contact.actionId}` : null,blocked);
          if (bossArt) {
            // Review of PR 573: one hold per blow, so the quick strikes of a beam, combo or pulse keep moving; and a chip
            // on a boss in mid-move (it plays the guarded clink outside the lamp and oath fields) gets a light shake only.
            const armored = MAP.battleFieldId !== lampField && MAP.battleFieldId !== oathField && state.relay?.boss?.action !== 'REST';
            if (!blocked && !event.guarded && event.amount > 0 && event.contact) {
              if (armored || event.contact.final === false) { if (!reducedMotion) camera.addTrauma(.12); }
              else bossContact(false);
            }
            break;
          }
          const struckR = struckAt((state.rivals ?? []).find(r => r.id === event.contact?.targetId) ?? (state.rivals ?? []).find(r => Math.hypot(r.x - event.x, r.y - event.y) < 2), event.x, event.y);
          heavyHit(event.amount, struckR.x, struckR.y, { angle: hitAng, guarded: event.guarded, side: "player", moveId: hitSource(event, 'player')?.moveId ?? null, ultimate: hitSource(event, 'player')?.ultimate,
            matchId: event.matchId, actionId: event.contact?.actionId, gold: event.contact?.gold, hitIndex: event.contact?.hitIndex ?? null, final: event.contact?.final ?? null });
          break;
        }
        case "RIVAL_DODGE": puff(event.x, event.y, 0xa89580, 3, 0.9); break;
        case "RIVAL_SPLASH": if (!purePixelFx) ring(event.x, event.y, 50, 0x9fe8ff, 0.4); break;
        case "SKILL_HIT": if (!purePixelFx && (atlasContact || (!confirmed && atlas.supports(event.moveId)))) break;
          if (kitShots && state.gameMode === 'RELAY') break;
          spawn({ x: event.x, y: event.y - 14, texture: textures.glow, tint: state.gameMode==='RELAY'?relayLook(event.moveId,'player').tint:MOVE_TINT[event.moveId] ?? 0xffffff, scale: 0.6, scaleTo: 0.15, life: 0.14 });
          if (state.gameMode === 'RELAY') { relayImpact(event.x, event.y - 14, relayLook(event.moveId, 'player')); } break;
        case "STATUS": if (!purePixelFx) burst(event.x, event.y - 30, { count: 4, speed: 120, tint: event.status === "ROOT" ? 0xd8f6ff : event.status === "SLOW" ? 0x7fc8ff : 0xff9a3c, life: 0.35 }); break;
        case "ROUND_WON": crowdReact("VICTORY", event.x ?? worldWidth / 2, 1.4); confetti(); camera.addTrauma(0.3); break;
        case "ROUND_LOST": crowdReact("DEFEAT", worldWidth / 2, 1); break;
        case "RESULT": crowdReact(event.outcome === "VICTORY" ? "VICTORY" : "DEFEAT", worldWidth / 2, 1.6); if (event.outcome === "VICTORY") confetti(); break;
        default: break;
      }
    }
  }
  function confetti() {
    if (!view) return;
    const colors = [0xffd34d, 0x7fe9ff, 0xff7ad9, 0x8dffb0];
    for (let i = 0; i < (rich ? 60 : 20); i++) {
      const x = view.centerX - view.halfW + ((i * 97) % 100) / 100 * view.halfW * 2;
      spawn({ x, y: view.centerY - view.halfH - 10, vx: Math.sin(i) * 60, vy: 120 + (i % 7) * 30, texture: textures.dot, tint: colors[i % 4],
        scale: 2.5, life: 2.4, gravity: 40, add: false, spin: 6 });
    }
  }

  // ------------------------------------------------------------------ indicators (screen space)
  const impactGfx = new PIXI.Graphics();
  impactGfx.label = "arena anime impact frame";
  impactGfx.visible = false;
  const whiteSilFilter = typeof PIXI.ColorMatrixFilter === "function" ? (() => {
    const f = new PIXI.ColorMatrixFilter();
    f.matrix = [0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0];
    return f;
  })() : null;
  const goldSilFilter = typeof PIXI.ColorMatrixFilter === "function" ? (() => {
    const f = new PIXI.ColorMatrixFilter();
    f.matrix = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0.88, 0, 0, 0, 0, 0.52, 0, 0, 0, 1, 0];
    return f;
  })() : null;
  function applyInkSilhouette(view, mode) {
    if (!view) return;
    if (mode === 'white' || mode === 'attacker-white') {
      view.sprite.tint = mode === 'attacker-white' ? 0xffe28a : 0xffffff;
      const silF = mode === 'attacker-white' ? (goldSilFilter ?? whiteSilFilter) : whiteSilFilter;
      if (silF) { view.sprite.filters = [silF]; if (view.flashSprite) view.flashSprite.visible = false; }
      else if (view.flashSprite) { view.flashSprite.visible = true; view.flashSprite.alpha = 1; }
      if (view.shadow) view.shadow.visible = false;
      if (view.ringGfx) view.ringGfx.visible = false;
      if (view.healthGfx) view.healthGfx.visible = false;
    } else if (mode === 'black' || mode === 'attacker-black') {
      if (view.sprite.filters) view.sprite.filters = null;
      view.sprite.tint = mode === 'attacker-black' ? 0x3b4860 : 0x000000;
      if (view.flashSprite) view.flashSprite.visible = false;
      if (view.shadow) view.shadow.visible = false;
      if (view.ringGfx) view.ringGfx.visible = false;
      if (view.healthGfx) view.healthGfx.visible = false;
    } else {
      if (view.sprite.filters) view.sprite.filters = null;
      if (view.shadow) view.shadow.visible = true;
      if (view.ringGfx) view.ringGfx.visible = true;
      if (view.healthGfx) view.healthGfx.visible = true;
    }
  }
  const weatherGfx = new PIXI.Graphics();
  weatherGfx.label = "arena weather overlay";
  weatherGfx.visible = false;
  screen.addChild(weatherGfx);
  // The impact frame lies over the floor and under the fighters (PB timing 2026-11-26): the
  // struck body flashes white on top of the ink-and-ray frame instead of vanishing under it.
  world.addChildAt(impactGfx, world.getChildIndex(objects));
  function drawWeatherOverlay(viewport) {
    const kind = relayMode ? state.weather?.kind : null;
    if (!kind) { weatherGfx.visible = false; return; }
    weatherGfx.visible = true;
    weatherGfx.clear();
    const W = viewport.width, H = viewport.height;
    const pixelSky = field?.weather(kind, viewport, view);
    if (kind === "SUN") {
      weatherGfx.rect(0, 0, W, H).fill({ color: 0xffd166, alpha: 0.08 });
      if (!pixelSky && !reducedMotion) {
        for (let i = 0; i < 5; i++) {
          const x0 = ((i * 290 + elapsed * 24) % (W + 240)) - 120;
          weatherGfx.poly([x0, 0, x0 + 68, 0, x0 - 110, H, x0 - 178, H]).fill({ color: 0xfff3b0, alpha: 0.06 });
        }
      }
    } else if (kind === "RAIN") {
      weatherGfx.rect(0, 0, W, H).fill({ color: 0x1e3a8a, alpha: 0.1 });
      if (!pixelSky && !reducedMotion) {
        const drops = rich ? 36 : 16;
        for (let i = 0; i < drops; i++) {
          const rx = ((i * 97 + elapsed * 260) % (W + 80)) - 40;
          const ry = ((i * 131 + elapsed * 680) % (H + 80)) - 40;
          weatherGfx.moveTo(rx, ry).lineTo(rx - 8, ry + 22).stroke({ color: 0x93c5fd, width: 1.5, alpha: 0.45 });
        }
      }
    } else if (kind === "SAND") {
      weatherGfx.rect(0, 0, W, H).fill({ color: 0xb45309, alpha: 0.1 });
      if (!pixelSky && !reducedMotion) {
        const streaks = rich ? 26 : 12;
        for (let i = 0; i < streaks; i++) {
          const sx = ((i * 127 + elapsed * 520) % (W + 140)) - 70;
          const sy = (i * 73) % H;
          weatherGfx.moveTo(sx, sy).lineTo(sx + 48, sy + 6).stroke({ color: 0xfde68a, width: 2, alpha: 0.32 });
        }
      }
    } else if (kind === "HAIL") {
      const thrown = state.weather.moveId === 'pb-125';
      weatherGfx.rect(0, 0, W, H).fill({ color: thrown ? 0x162746 : 0x38bdf8, alpha: thrown ? 0.20 : 0.08 });
      if (!pixelSky && !reducedMotion) {
        const flakes = thrown ? (rich ? 36 : 18) : (rich ? 28 : 12);
        for (let i = 0; i < flakes; i++) {
          const hx = ((i * 113 - elapsed * 140) % W + W) % W;
          const hy = ((i * 89 + elapsed * 420) % H);
          if (thrown) {
            const unit = i % 4 === 0 ? 2 : 1;
            const x = Math.round(hx / unit) * unit, y = Math.round(hy / unit) * unit;
            weatherGfx.rect(x + 2*unit, y - 7*unit, unit, 2*unit).fill({color:0xb6e7ee, alpha:0.32});
            weatherGfx.rect(x + unit, y - 4*unit, unit, 2*unit).fill({color:0x8bcde3, alpha:0.54});
            weatherGfx.rect(x - unit, y - 2*unit, 3*unit, 4*unit)
              .rect(x - 2*unit, y - unit, 5*unit, 2*unit).fill({color:0x425d88, alpha:0.85});
            weatherGfx.rect(x - unit, y - unit, 3*unit, 2*unit).fill({color:0x75c9e6, alpha:0.93});
            weatherGfx.rect(x - unit, y - 2*unit, 2*unit, unit).fill({color:0xe8fff9, alpha:0.96});
            continue;
          }
          weatherGfx.poly([hx, hy - 5, hx + 4, hy, hx, hy + 5, hx - 4, hy]).fill({ color: 0xe0f2fe, alpha: 0.7 });
        }
      }
    }
  }
  // Move #3: Hand-Sculpted 3D Organic PixelFX Elemental Shield Walls (ZERO flat grey CSS/Canvas boxes!)
  // Cached cleanly by (material|element|dir8|damageTier) as nearest-sampled pixel sprites!
  const wallTexCache = new Map();
  function getOrganicWallTexture(material, element, dir8, damageTier) {
    const key = `${material}|${element ?? ""}|${dir8}|${damageTier}`;
    if (wallTexCache.has(key)) return wallTexCache.get(key);
    const canvas = globalThis.document?.createElement?.("canvas");
    const ctx = canvas?.getContext?.("2d");
    if (!canvas || !ctx) return null;
    canvas.width = 112;
    canvas.height = 104;
    const angle = (dir8 / 8) * Math.PI * 2;
    renderVolumetricShieldWall3D(ctx, { width: 112, height: 104, material, element, angle, rise: 1, damageTier });
    const tex = PIXI.Texture.from(canvas);
    if (tex?.source) tex.source.scaleMode = "nearest";
    wallTexCache.set(key, tex);
    return tex;
  }
  const tempPillarViews = new Map();
  function drawTempPillars() {
    const activeIds = new Set();
    for (const prop of grid.props) {
      if (!prop.temporary || prop.destroyed) continue;
      activeIds.add(prop.id);
      let entry = tempPillarViews.get(prop.id);
      if (!entry) {
        const container = new PIXI.Container();
        container.label = `temp-pillar-${prop.id}`;
        const sprite = new PIXI.Sprite();
        sprite.anchor.set(0.5, 0.74);
        const hpGfx = new PIXI.Graphics();
        container.addChild(sprite, hpGfx);
        objects.addChild(container);
        entry = { container, sprite, hpGfx, texKey: null };
        tempPillarViews.set(prop.id, entry);
      }
      const x = prop.col * cell, y = prop.row * cell, w = prop.width * cell, h = prop.height * cell;
      const cx = x + w * 0.5, cy = y + h * 0.78;
      if (prop.basaltShelf) {
        entry.sprite.visible = false;
        entry.container.position.set(x, y);
        entry.container.zIndex = y + h;
        const g = entry.hpGfx;
        g.clear();
        const top = prop.width > 1 ? -12 : -7;
        g.poly([1,5, w-7,2, w-1,9, w-1,h-5, w-9,h, 3,h-3]).fill(0x282337).stroke({color:0x201b2a,width:2});
        g.poly([1,5, 8,top+2, w-13,top, w-1,4, w-8,12, 9,14]).fill(0x807188).stroke({color:0x352d45,width:2});
        g.moveTo(10,15).lineTo(12,h-4).moveTo(w-9,12).lineTo(w-11,h-1).stroke({color:0x514357,width:3});
        if (prop.hits || prop.ttl < 3) g.moveTo(w*.48,top+2).lineTo(w*.39,6).lineTo(w*.56,12)
          .lineTo(w*.47,h-3).stroke({color:0xff9652,width:3});
        continue;
      }
      const maxTtl = prop.maxTtl ?? 12;
      const rise = Math.min(1, (maxTtl - (prop.ttl ?? 0)) * 7);
      const hpShare = clamp(prop.hp / Math.max(1, prop.maxHp), 0, 1);
      const damageTier = hpShare < 0.38 ? 2 : hpShare < 0.74 ? 1 : 0;
      const rawAngle = Number.isFinite(prop.angle) ? prop.angle : 0;
      const dir8 = ((Math.round((rawAngle / (Math.PI * 2)) * 8) % 8) + 8) % 8;
      const key = `${prop.material}|${prop.element ?? ""}|${dir8}|${damageTier}`;
      if (entry.texKey !== key) {
        const tex = getOrganicWallTexture(prop.material, prop.element, dir8, damageTier);
        if (tex) entry.sprite.texture = tex;
        entry.texKey = key;
      }
      const baseScale = Math.max(1.15, (w / 54) * 1.18);
      entry.container.position.set(Math.round(cx), Math.round(cy));
      entry.sprite.scale.set(baseScale, baseScale * Math.max(0.18, rise));
      entry.hpGfx.clear();
      if (hpShare < 0.96) {
        const bw = Math.max(44, w * 0.85);
        entry.hpGfx.roundRect(-bw * 0.5, -72, bw, 5, 2).fill({ color: 0x0f172a, alpha: 0.85 });
        entry.hpGfx.roundRect(-bw * 0.5 + 1, -71, (bw - 2) * hpShare, 3, 1.5).fill({ color: hpShare > 0.4 ? 0x6ff7ff : 0xff7a5c });
      }
      entry.container.alpha = (prop.ttl ?? maxTtl) < 2 ? 0.5 + 0.4 * Math.sin(elapsed * 18) : 1;
      entry.container.zIndex = y + h;
    }
    for (const [id, entry] of tempPillarViews) {
      if (activeIds.has(id)) continue;
      entry.container.destroy({ children: true });
      tempPillarViews.delete(id);
    }
  }
  function drawImpactFrame(viewport) {
    if (impactQueued && elapsed >= impactQueued.at) { const q = impactQueued; impactQueued = null; triggerImpactFrame(q.wx, q.wy, 0.085, q.style, { angle: q.angle, side: q.side, moveId: q.moveId }); }
    // Under 柔和 a running dim stays: the weaker frame in its place would light the field up for a moment.
    if (((impactFlashTimer <= 0 || flashPeak < 1) && elapsed < sceneDimUntil) && !reducedMotion && rich) {
      // The scene dims behind the fighters while a staged move charges.
      impactGfx.visible = true; impactGfx.alpha = 1; impactGfx.clear();
      const z = view?.zoom || 1; impactGfx.scale.set(1 / z); impactGfx.position.set(-(view?.x ?? 0) / z, -(view?.y ?? 0) / z);
      impactGfx.rect(0, 0, viewport.width, viewport.height).fill({ color: 0x07080f, alpha: 0.46 * clamp((sceneDimUntil - elapsed) / 0.15, 0, 1) });
      return;
    }
    if (impactFlashTimer <= 0 || reducedMotion || !rich) { impactGfx.visible = false; return; }
    if (impactStyle) {
      const keep = new Set([playerView.container, ...[...rivalViews.values()].map((v) => v.container)]);
      if (!impactHiddenObjects) impactHiddenObjects = new Set();
      for (const ch of objects.children) if (!keep.has(ch) && ch.visible) { ch.visible = false; impactHiddenObjects.add(ch); }
    }
    impactGfx.visible = true;
    impactGfx.alpha = flashPeak;
    impactGfx.clear();
    // Drawn in screen pixels from inside the world: undo the camera transform.
    const zoom = view?.zoom || 1;
    impactGfx.scale.set(1 / zoom); impactGfx.position.set(-(view?.x ?? 0) / zoom, -(view?.y ?? 0) / zoom);
    const t = clamp(impactFlashTimer / Math.max(0.01, impactFlashMax), 0, 1);
    const fx = impactFocus ? worldToScreen(impactFocus.x, impactFocus.y) : { x: viewport.width * 0.5, y: viewport.height * 0.5 };
    // PB-Rank 46-Wedge High-Contrast Anime Impact Frame: alternating ink (#0d0c12) & off-white (#f6f1e6) strobe!
    const darkPhase = flashPeak < 1 || (impactStyle ? impactStyle === 'black' : Math.floor(impactFlashTimer * 45) % 2 === 0);
    const bgCol = darkPhase ? 0x0d0c12 : 0xf6f1e6;
    const wedgeCol = darkPhase ? 0xf6f1e6 : 0x0d0c12;
    const solid = impactStyle ? 1 / Math.max(0.01, t) : 1;
    impactGfx.rect(0, 0, viewport.width, viewport.height).fill({ color: bgCol, alpha: Math.min(1, 0.88 * t * solid + (impactStyle ? 0.12 : 0)) });
    if (impactMoveId && pbMoveBody(impactMoveId)) {
      voltInkRays(impactGfx,fx,viewport,darkPhase,wedgeCol,zoom);
      return;
    }
    const diag = Math.max(1600, Math.hypot(viewport.width, viewport.height));
    const wedges = 46;
    for (let i = 0; i < wedges; i++) {
      const a = (i / wedges) * TAU + (darkPhase ? 0.06 : 0);
      const r0 = 86 + ((i * 37) % 130);
      const halfAng = (0.012 + ((i * 19) % 10) * 0.0014);
      const p0x = fx.x + Math.cos(a) * r0, p0y = fx.y + Math.sin(a) * r0;
      const p1x = fx.x + Math.cos(a - halfAng) * diag, p1y = fx.y + Math.sin(a - halfAng) * diag;
      const p2x = fx.x + Math.cos(a + halfAng) * diag, p2y = fx.y + Math.sin(a + halfAng) * diag;
      if (typeof impactGfx.poly === "function") {
        impactGfx.poly([p0x, p0y, p1x, p1y, p2x, p2y]).fill({ color: wedgeCol, alpha: impactStyle ? 0.95 : 0.86 * t });
      } else {
        impactGfx.moveTo(p0x, p0y).lineTo(p1x, p1y).stroke({ color: wedgeCol, width: 2.5, alpha: 0.86 * t });
      }
    }
    if (impactStyle && impactFocus) {
      const seamAng = impactAngle + Math.PI * 0.5;
      const sc = Math.cos(seamAng), ss = Math.sin(seamAng);
      const seamCol = darkPhase ? 0x0d0c12 : 0xf6f1e6;
      impactGfx.moveTo(fx.x - sc * 46, fx.y - ss * 46).lineTo(fx.x + sc * 46, fx.y + ss * 46).stroke({ color: seamCol, width: 6, alpha: 0.95 });
    }
  }
  const arrows = [];
  function arrowAt(i) {
    let sprite = arrows[i];
    if (!sprite) { sprite = new PIXI.Sprite(textures.arrow); sprite.anchor.set(0.5); screen.addChild(sprite); arrows[i] = sprite; }
    sprite.visible = true;
    return sprite;
  }

  // ------------------------------------------------------------------ per frame
  let fpsWindow = [], frameCount = 0;
  // The two tracks live on the unscaled screen layer. Only the attachment follows the world camera.
  const vitals = landscapeRelay ? ['player', 'rival'].map(side => {
    const graphic = new PIXI.Graphics({ label: `relay overhead ${side}` });
    graphic.eventMode = 'none';
    screen.addChild(graphic);
    return { side, graphic, actor: null, rect: null };
  }) : [];
  function placeVitals(slot, actor, body, viewport, seconds) {
    const s = actor?.sprite;
    slot.rect = null;
    if (!s?.visible || !actor.container.visible || !body || body.hp <= 0 || body.active === false) {
      slot.actor = null;
      return;
    }
    const tex = s.texture, trim = tex.trim ?? tex.orig;
    const left = trim.x - s.anchor.x * tex.orig.width;
    const top = trim.y - s.anchor.y * tex.orig.height;
    const right = left + trim.width, bottom = top + trim.height;
    const matrix = s.getGlobalTransform();
    const head = Math.min(matrix.d * top, matrix.d * bottom) + Math.min(matrix.b * left, matrix.b * right) + matrix.ty;
    // The bar stays over the drawn body; a cell that steps forward slides it there instead of throwing it.
    const step = 1 - Math.exp(-seconds * 36), stand = actor.stand ?? { x: 0, y: 0 };
    if (slot.actor !== actor) { slot.standX = stand.x; slot.standY = stand.y; }
    slot.standX += (stand.x - slot.standX) * step; slot.standY += (stand.y - slot.standY) * step;
    const foot = worldToScreen(actor.container.x + slot.standX, actor.container.y + slot.standY);
    const lift = Math.max(0, (foot.y - head) / view.zoom);
    const hp = clamp(body.hp / body.maxHp, 0, 1), tp = clamp(body.energy / DATA_ARENA_RELAY.tpMax, 0, 1);
    if (slot.actor !== actor) {
      slot.revealLift = null;
      slot.lift = lift;
      slot.trail = hp;
      slot.hp = hp;
      slot.hold = 0;
      slot.actor = actor;
    }
    // Allow a high pose to clear the face immediately, but do not bob with every lowering animation cel.
    slot.lift = Math.max(lift, slot.lift + (lift - slot.lift) * (1 - Math.exp(-seconds * 9)));
    if (hp < slot.hp) slot.hold = .16;
    slot.hold = Math.max(0, slot.hold - seconds);
    slot.trail = Math.max(hp, slot.trail - (slot.hold > 0 ? 0 : seconds * 1.8));
    slot.hp = hp;
    // A paused close-up may leave the other fighter completely offscreen.
    // Cull its nameplate with the visible cel; keep tracking the health trail during the shot.
    const screenBottom = matrix.ty + Math.max(matrix.d * top, matrix.d * bottom) + Math.max(matrix.b * left, matrix.b * right);
    const screenLeft = matrix.tx + Math.min(matrix.a * left, matrix.a * right) + Math.min(matrix.c * top, matrix.c * bottom);
    const screenRight = matrix.tx + Math.max(matrix.a * left, matrix.a * right) + Math.max(matrix.c * top, matrix.c * bottom);
    if (head >= viewport.height || screenBottom <= 0 || screenLeft >= viewport.width || screenRight <= 0) return;
    slot.rect = { id: body.id, x: clamp(Math.round(foot.x - 21), 2, viewport.width - 44),
      y: clamp(Math.round(foot.y - slot.lift * view.zoom - 12), 2, viewport.height - 12),
      width: 42, height: 9, hp, tp, fiveStar:actor.fiveStar, bodyX: (screenLeft + screenRight) / 2 };
  }
  function drawVitals(viewport) {
    if (evolutionDark > 0.1 || impactFlashTimer > 0 && impactStyle) {
      for (const slot of vitals) slot.graphic.visible = false;
      return;
    }
    const [ally, foe] = vitals;
    if (!ally) return;
    const a = ally.rect, b = foe.rect;
    if (a && b && Math.abs(a.x - b.x) < a.width + 2 && Math.abs(a.y - b.y) < a.height + 2) {
      // Keep both over their owners. Split horizontally, including when both are against one edge.
      const first = a.x <= b.x ? a : b, last = first === a ? b : a;
      first.x = clamp(Math.round((first.x + last.x - a.width - 2) / 2), 2, viewport.width - 2*a.width - 4);
      last.x = first.x + a.width + 2;
    }
    for (const slot of vitals) {
      const r = slot.rect, g = slot.graphic;
      g.visible = Boolean(r);
      if (!r) continue;
      g.position.set(r.x, r.y);
      const hp = Math.round(40*r.hp), trail = Math.round(40*slot.trail), tp = Math.round(40*r.tp);
      const phase=slot.actor.fiveStar && !reducedMotion && rich?Math.floor(elapsed*6):0;
      const key = Number(slot.actor.fiveStar)+"/"+phase+"/"+ hp + '/' + trail + '/' + tp + '/' + (r.hp < .3);
      if (slot.paint === key) continue;
      slot.paint = key;
      g.clear().roundRect(0, 0, 42, 9, 2).fill(0x172034);
      if (trail) g.rect(1, 1, trail, 4).fill(0xffdfb5);
      if (hp) g.rect(1, 1, hp, 4).fill(r.hp < .3 ? 0xff884d : slot === ally ? 0x72ec9b : 0xff6876);
      if(slot.actor.fiveStar) paintStarHealth(g,1,1,40,hp,4,elapsed,reducedMotion||!rich,r.hp<.3);
      if (tp) g.rect(1, 6, tp, 2).fill(0x67d7ff);
    }
  }

  /** While the fight is slowed everything is drawn on its way between two steps; the rules stay in steps. */
  function shotAt(projectile) {
    const behind = (state.relay?.clock?.behind ?? 0) * DATA_ARENA_STEP_SECONDS;
    return behind > 0 ? { x: projectile.x - projectile.vx * behind, y: projectile.y - projectile.vy * behind } : projectile;
  }
  function relayDeployment(view, body) {
    if (!relayMode || state.relayRules !== 'pb') return;
    const opening = state.tournament?.status === 'INTRO';
    if (bossArt && body===state.player) view.container.visible=true;
    if (bossArt && opening) {
      bossArt.deploy(view,body,state.time);
      return;
    }
    const film = state.relay?.performance;
    const side = body === state.player ? 'player' : 'rival';
    const swap = film?.cues.find(c => c.kind === 'SWAP' && c.side === side);
    // A send-in: the body forms inside the light column and is whole on the landing beat.
    if (body.recall && !swap) {
      const ahead = (state.relay?.clock?.share ?? 0) * DATA_ARENA_STEP_SECONDS;
      const shown = switchBody(body.recall, state.time + ahead);
      view.container.scale.set(shown.scaleX, shown.scaleY);
      view.container.alpha = shown.alpha;
      view.whiten(shown.light);
      return;
    }
    const progress = swap ? (film.elapsed - 0.2) / (RELAY_SWAP_LAND_SECONDS - 0.2)
      : opening ? state.time / 0.25 : body.deployedAt != null ? (state.time - body.deployedAt) / 0.25 : 1;
    const t = clamp(progress, 0, 1);
    view.container.scale.set(0.35 + 0.65*t);
    view.container.alpha = swap ? t : 0.2 + 0.8*t;
  }
  // Send-in film beats (Owner 2026-12-08 「換隻的特效都要完整呈現…換隻的時候，新換的那一支要從一開始的位置出現」):
  // a light column comes down on the newcomer's own end as the film starts and the body forms inside it; on the landing
  // beat the column bursts, and the tag-in shockwave, shield and perfect-switch flash (held until then) burst with it.
  const DEFERRED_AT_LANDING = new Set(['RELAY_TAG_BURST', 'RELAY_PERFECT_SWITCH', 'DEPLOY_SHIELD']);
  const sendIns = new Map();
  const landingQueue = [];
  const swapCueFor = (film, side) => film?.cues.find(c => c.kind === 'SWAP' && c.side === side) ?? null;
  const panOf = x => clamp((x / Math.max(1, worldWidth)) * 2 - 1, -0.6, 0.6);
  function deferToLanding(event) {
    if (!DEFERRED_AT_LANDING.has(event.type)) return false;
    const film = state.relay?.performance;
    const cue = swapCueFor(film, event.side ?? event.team ?? 'player');
    if (!cue || film.elapsed >= RELAY_SWAP_LAND_SECONDS) return false;
    landingQueue.push({ cue, event });
    return true;
  }
  function stepSendIns(film) {
    for (const cue of film?.cues ?? []) {
      if (cue.kind !== 'SWAP' || sendIns.has(cue)) continue;
      sendIns.set(cue, { landed: false });
      const body = cue.side === 'player' ? state.player : state.rivals.find(r => r.active && r.hp > 0) ?? state.rivals[0];
      const paletteKey = elementFx?.look?.(body?.kit?.moves?.[0])?.paletteKey ?? 'light';
      if (!(purePixelFx && elementFx.sendIn?.({ x: cue.x, y: cue.y, paletteKey, life: cue.duration, landAt: RELAY_SWAP_LAND_SECONDS }))) {
        ring(cue.x, cue.y, 64, 0xffffff, 0.5);
      }
      sound?.cue?.('surge', { pan: panOf(cue.x) });
    }
    for (const [cue, entry] of sendIns) {
      const live = Boolean(film?.cues.includes(cue));
      if (!entry.landed && (!live || film.elapsed >= RELAY_SWAP_LAND_SECONDS)) {
        entry.landed = true;
        camera.addTrauma(0.32);
        sound?.cue?.('capture', { pan: panOf(cue.x) });
        if (!purePixelFx) {
          for (let i = 0; i < 2; i++) ring(cue.x, cue.y - 10, 70 + i * 40, 0xffffff, 0.4 + i * 0.1);
          burst(cue.x, cue.y - 30, { count: 16, speed: 280, tint: 0xffffff, life: 0.5 });
        }
      }
      if (!live) sendIns.delete(cue);
    }
    const ready = landingQueue.filter(item => !film?.cues.includes(item.cue) || film.elapsed >= RELAY_SWAP_LAND_SECONDS);
    if (!ready.length) return;
    for (const item of ready) landingQueue.splice(landingQueue.indexOf(item), 1);
    for (const { event } of ready) if (event.type === 'RELAY_TAG_BURST') sound?.move?.({ archetype: 'SHOCKWAVE_RING', element: 'light' });
    // They burst where the newcomer was set down.
    handleEvents(ready.map(item => ({ ...item.event, x: item.cue.x, y: item.cue.y, sentIn: true })));
  }
  function render(dtMs, ambientPaused = false) {
    if (disposed) return;
    // One paused clock for particles, ice/fire, bridge lift, actors and scenery.
    // The authoritative simulation is paused by the screen as before.
    const observedFrameMs=dtMs;
    const film = state.relay?.performance;
    const performanceMs = ambientPaused ? 0 : dtMs;
    // Camera trauma decays on the display clock even as the contact cel holds.
    if (bossArt && hitStop > 0 && state.relay.boss.action !== 'DOWN') dtMs=0;
    // A switch and every move that is being shown slow the fight (relay.clock): everything in the picture keeps its pace with it.
    const slowed = film ? 1 : state.relay?.clock?.now ?? 1;
    // A send-in film holds the fight but its own light column (and any smoke already in the air) keeps playing.
    const swapOnly = Boolean(film?.cues.length) && film.cues.every(c => c.kind === 'SWAP');
    const fxDt = Math.min(0.1, (film ? (swapOnly ? performanceMs : 0) : ambientPaused ? 0 : dtMs * slowed) / 1000);
    stepSendIns(film);
    prepareFieldedKits();
    if (film) dtMs = 0;
    if(ambientPaused)dtMs=0;
    callClock += dtMs / 1000;
    dtMs *= slowed;
    const realDt = Math.min(0.1, observedFrameMs / 1000);
    if (koSlowMo > 0) {
      koSlowMo = Math.max(0, koSlowMo - realDt);
      if (koSlowMo <= 0) koSlowMoScale = 1;
    }
    const timeScale = koSlowMo > 0 ? koSlowMoScale : 1;
    const dt = Math.min(0.1, (dtMs * timeScale) / 1000);
    atlas.beginFrame();
    field?.begin(hitStop > 0 ? 0 : dt, state.relay?.mechanic?.kind);
    elapsed += dt; frameCount++;
    if (!ambientPaused) ambientElapsed += dt;
    if(!ambientPaused)fpsWindow.push(observedFrameMs); if (fpsWindow.length > 120) fpsWindow.shift();
    // 3v3 trial: one freeze lasts at most 0.13 s, the reference's impact frames (0.10-0.13 s measured); ours ran
    // 0.15-0.37 s, about 8 % of a match frozen (review 2026-11-30).
    if (state.relay?.boss?.action!=='DOWN' && state.relayRules === 'pb' && hitStop > 0.13) hitStop = 0.13;
    if (hitStop > 0 && !(bossArt && ambientPaused)) hitStop = Math.max(0, hitStop - realDt);
    if (impactFlashTimer > 0) impactFlashTimer = Math.max(0, impactFlashTimer - realDt);
    if (relayMode) {
      if (!reducedMotion && frameCount % 6 === 0) {
        if (state.player.approach) puff(state.player.x, state.player.y + 4, 0xc8bfae, 2, 0.75);
        for (const r of state.rivals) if (r.active && r.approach) puff(r.x, r.y + 4, 0xc8bfae, 2, 0.75);
      }
    }
    originalFx?.update(dt * 1000);
    statusFx?.update(dt * 1000);
    // Slowed: a ring of frost mist hugs the feet and a few snow motes drift down round the body (with the blue body
    // tint above, it replaces the frozen-gauge status icon).
    if (relayMode && dt > 0 && (frostTick += dt) >= 0.12) {
      frostTick = 0; frostPulse = (frostPulse + 1) % 4;
      for (const body of [state.player, ...state.rivals.filter(r => r.active && r.hp > 0)]) {
        if (!((body.slow ?? 0) > 0) || (body.root ?? 0) > 0) continue;
        if (!reducedMotion && elementFx?.chillMist?.({ x: body.x, y: body.y })) continue;
        if (frostPulse === 0) ring(body.x, body.y + 2, 34, 0xbff0ff, 0.5, 0.75); // a cold ring pulses at the feet
        if (reducedMotion) continue;
        for (let k = 0; k < 2; k++) {
          const a = Math.random() * Math.PI * 2;
          spawn({ x: body.x + Math.cos(a) * 26, y: body.y + Math.sin(a) * 10, vx: -Math.cos(a) * 12, vy: -6, texture: textures.glow, tint: 0xe2f7ff, scale: 0.5, scaleTo: 0.16, life: 0.6, alpha: 0.75 });
        }
        spawn({ x: body.x + (Math.random() - 0.5) * 36, y: body.y - 48 - Math.random() * 18, vy: 30, texture: textures.spark, tint: 0xffffff, scale: 0.9, scaleTo: 0.25, life: 0.6, alpha: 0.9 });
      }
    }
    if (relayMode && !statusFx && dt > 0 && (statusTick += dt) >= 0.14) {
      statusTick = 0;
      // Status reads on the body: burn embers rise, a root rings the feet, slow trails mist.
      for (const body of [state.player, ...state.rivals.filter(r => r.active && r.hp > 0)]) {
        if (body.burn > 0) spawn({ x: body.x + (Math.random() - 0.5) * 22, y: body.y - 24, vy: -70, texture: textures.spark, tint: 0xff8a3c, scale: 1.2, scaleTo: 0.4, life: 0.4 });
        if (body.root > 0) ring(body.x, body.y, 28, 0xc8f4ff, 0.22, 0.6);
      }
    }
    const viewport = { width: stage.screen.width, height: stage.screen.height };
    const player = state.player, mate = state.mate, boss = state.boss;
    const riding = player.state === "RIDING" || player.state === "MOUNTING";
    const focus = riding ? mate : player;
    const threat = Math.min(1, state.enemies.filter((enemy) => Math.hypot(enemy.x - focus.x, enemy.y - focus.y) < 520).length / 14)
      + (boss && boss.state !== "DOWN" ? 0.5 : 0);
    const stageCamLift = Math.max(playerView.camLift?.() ?? 0, ...[...rivalViews.values()].filter((v) => v.container.visible).map((v) => v.camLift?.() ?? 0));
    areaFrame = activeAreaFrame();
    openEvolutions(film);
    const shot = relayPerformanceShot(film), closeUp = shot?.cue.kind === 'EVOLVE' ? evolutionPlaces.get(shot.cue.side) : null;
    const performanceFocus = closeUp ? { ...shot, x: closeUp.x, y: closeUp.y } : shot;
    // Retain the measured silhouettes at reveal until each actor is replaced. Ordinary action
    // poses do not steer the wide camera. placeVitals supplies the trimmed cel height in world units.
    const evolving = film?.cues.some(cue => cue.kind === 'EVOLVE');
    let visibleHeadY = Infinity;
    for (const slot of vitals) {
      if (!slot.actor?.container.visible) continue;
      if (evolving) slot.revealLift = slot.lift;
      if (slot.revealLift != null) visibleHeadY = Math.min(visibleHeadY, slot.actor.container.y - slot.revealLift);
    }
    view = camera.update({ bossCourt:MAP.bossCourt, boxes:controls, safe:safeArea, rise:{ own: flightRise(player.id), foe: sideRise('rival') }, elapsed:state.time, encounter:state.relay?.boss, dtMs: Math.min(100, performanceMs), viewport, performanceFocus, areaFrame, visibleHeadY, target: focus, velocity: { x: focus.vx, y: focus.vy },
      aim: state.laser.firing ? { x: state.laser.x1, y: state.laser.y1 } : null, threat,
      opponent: MAP.bossCourt ? state.rivals[0] : state.rivals.find((rival) => rival.active !== false && rival.hp > 0) ?? null, spectator: spectatorCamera, lift: stageCamLift, insets: hudInsets,
      overview: state.gameMode === "RELAY" && state.tournament?.status === "INTRO" });
    const rescue=state.relay?.boss?.rescue ? rescuePose(state.relay.boss,reducedMotion) : null;
    if(rescue || state.relay?.boss?.action==='TRANSFORM') view=lampFrame(view,viewport,state.relay.boss,reducedMotion);
    if (evolutionPlaces.size && !reducedMotion) {
      // One evolving body fills the frame; two at once share it.
      let k = 0, lead = null, left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
      for (const [side, place] of evolutionPlaces) {
        const show = burstShowOf(side === 'player' ? state.relay.team?.[state.relay.active]?.burst : state.rivals[0]?.burst, state.time);
        if (!show) continue;
        // The next form may be larger or smaller: the camera eases to its size instead of jumping at the flash.
        const ease = place.near ? 1 - Math.exp(-performanceMs / 160) : 1, near = place.near ??= { radius: place.radius, middle: place.middle };
        near.radius += (place.radius - near.radius) * ease; near.middle += (place.middle - near.middle) * ease;
        const focusOn = burstShowFocus(show.frame, show.options);
        if (!lead || focusOn > k) { k = focusOn; lead = show; }
        left = Math.min(left, place.x - near.radius); right = Math.max(right, place.x + near.radius);
        top = Math.min(top, place.y - near.middle - near.radius); bottom = Math.max(bottom, place.y - near.middle + near.radius);
      }
      if (lead) view = burstShowCloseUp(view, viewport, { x: (left + right) / 2, y: (top + bottom) / 2,
        radius: evolutionPlaces.size > 1 ? Math.max((bottom - top) / 2, (right - left) * 0.3) : (bottom - top) / 2 }, k,
        { insets: hudInsets, knock: shake ? burstShowKnock(lead.frame, lead.options) : null });
    }
    world.scale.set(view.zoom); world.position.set(view.x, view.y);
    for (const { strip,h,v } of outskirts) {
      strip.visible = (!h || (h < 0 ? view.x > 0 : view.x + worldWidth * view.zoom < viewport.width))
        && (!v || (v < 0 ? view.y > 0 : view.y + worldHeight * view.zoom < viewport.height));
    }
    const left = view.centerX - view.halfW - 80, right = view.centerX + view.halfW + 80;
    const top = view.centerY - view.halfH - 120, bottom = view.centerY + view.halfH + 80;
    const inView = (x, y) => x > left && x < right && y > top && y < bottom;

    for (const chunk of chunks) chunk.sprite.visible = chunk.x < right && chunk.x + chunk.width > left && chunk.y < bottom && chunk.y + chunk.height > top;
    for (const strip of waterStrips) {
      if (environment) break;
      strip.tilePosition.x = reducedMotion ? 0 : elapsed * 28;
      strip.tilePosition.y = reducedMotion ? 0 : Math.sin(elapsed * 0.8) * 6;
    }
    environmentView?.update({ elapsed: ambientElapsed, reducedMotion, left, right, top, bottom, low: !rich, focus,reaction:crowd,
      arena: relayMode ? state : null, rise: flightRise });
    interactionView.update({left,right,top,bottom,elapsed});
    sigilSeen.clear();
    if (relayMode) drawArenaZones();
    if (bridgeLift >= 0) {
      bridgeLift += dt;
      bridge.alpha = Math.max(0, 1 - bridgeLift / 1.2);
      bridge.y = -bridgeLift * 40;
      if (bridge.alpha <= 0) bridge.visible = false;
    }

    // Cells: fire flicker and ice states.
    // Keep cell visual-state synchronization bounded in both quality modes.
    // Low quality must not double the full-grid scan rate.
    if (frameCount % 2 === 0) syncCells();
    for (const [i, flame] of fireSprites) {
      const prop=grid.propAtCell(i),floorY=(Math.floor(i/grid.cols)+.5)*cell;
      // Sort burning timber with its actual cover. A floor-only layer hides
      // every flame behind the crate; foreground actors still draw above it.
      const raised=prop&&!prop.destroyed;
      const flameLayer=raised?objects:cellFx;
      if(flame.parent!==flameLayer)flameLayer.addChild(flame);
      if(raised)flame.zIndex=(prop.row+prop.height)*cell+.02;
      flame.y=(Math.floor(i/grid.cols)+.85)*cell-floorOffset(flame.x,floorY)-(prop&&!prop.destroyed?42:0);
      const x = flame.x, y = flame.y;
      flame.visible = inView(x, y);
      if (!flame.visible) continue;
      const left = grid.fire[i];
      const fade = Math.min(1, left / 3);
      flame.texture=textures.flame[reducedMotion?0:Math.floor(elapsed*(rich?8:4)+i)%textures.flame.length];
      flame.scale.set(reducedMotion?1:0.95 + 0.08 * Math.sin(elapsed * 11 + i), (reducedMotion?0.95:0.85 + 0.2 * Math.sin(elapsed * 13 + i * 1.7)) * (0.5 + 0.5 * fade));
      flame.alpha = 0.6 + 0.4 * fade;
      if(dt>0&&!reducedMotion&&elapsed>=smokeAt[i]&&live.length<cap*.7){
        smokeAt[i]=elapsed+(rich?1.9:3.8)+(i%5)*.12;
        spawn({x,y:y-26,vx:4,vy:-13,texture:textures.soft,tint:0x77716a,scale:.35,scaleTo:.8,life:1.3,alpha:.18,add:false});
      }
    }

    // Actors. Keep a view per selected team member; shared texture ownership stays
    // with the bundle scope and all views are destroyed with this scene.
    // Burst evolution: once the shell has closed, the form's view stands in for the bursting 成熟期.
    const playerBurst = state.gameMode === 'RELAY' ? state.relay?.team?.[state.relay.active]?.burst ?? null : null;
    // A tier-2 chain shows its tier-1 form between the two flashes.
    const shownForm = state.player.burstPartnerId && revealedBurstSpecies(playerBurst, state.time);
    const wantedPartnerId = shownForm ? 'relay-' + shownForm : null;
    const shownPartnerId = wantedPartnerId && cast.partners.some(m => m.partnerId === wantedPartnerId) ? wantedPartnerId : state.player.partnerId;
    if (state.gameMode === 'RELAY' && shownPartnerId !== partnerId) {
      playerView.container.visible = false;
      partnerId = shownPartnerId;
      if (!playerViews.has(partnerId)) playerViews.set(partnerId, createActorView('PLAYER', cast.partners.find(m => m.partnerId === partnerId), state.player));
      playerView = playerViews.get(partnerId);
      playerView.resetAction();
      playerView.container.visible = true;
      actionEvents.delete(state.player.id);
    }
    // Actors. A relay ends on a short KO pause, not the victory pose: the side
    // still standing celebrates through it.
    const relayWinner = state.gameMode === 'RELAY' && state.tournament?.status === 'KO' ? state.tournament.winner : null;
    const playerSeq = rescue ? (rescue.lift>5 ? DATA_ARENA_SEQUENCES.HIT : DATA_ARENA_SEQUENCES.STAND)
      : player.state === "DOWNED" || player.state === "DEFEATED" ? DATA_ARENA_SEQUENCES.DOWN
      : bossArt && state.relay.boss.action==='DOWN' ? DATA_ARENA_SEQUENCES.STAND
      : player.hitFlash > 0 ? DATA_ARENA_SEQUENCES.HIT
      : state.mode === "VICTORY_POSE" || state.result?.outcome === "VICTORY" || relayWinner === 'player' ? DATA_ARENA_SEQUENCES.WIN
      : state.laser.firing || player.cast || player.lunge || player.recovery > 0 ? DATA_ARENA_SEQUENCES.ATTACK
      : Math.hypot(player.vx, player.vy) > 30 ? DATA_ARENA_SEQUENCES.WALK : DATA_ARENA_SEQUENCES.STAND;
    // No shield blink while a film holds the clock: it would freeze half-faded over the whole close-up.
    const blink = !reducedMotion && player.invulnerable > 0 && !player.recall && player.state !== "DASH" && !isOwnSpecial(player.cast?.moveId) && !film?.cues.some(c => c.side === "player") && Math.floor(elapsed * 14) % 2 === 0;
    const sink = player.state === "FALLING" ? clamp(player.stateTime / 0.7, 0, 1) : 0;
    const rivalNow = state.rivals.find((rival) => rival.active !== false && rival.hp > 0) ?? null;
    const playerFlight = updateFlight('player', player, playerView, rivalNow, Boolean(rescue || riding));
    playerView.update(film?.cues.some(c => c.side === "player") ? performanceMs : dtMs, { flight: playerFlight, x: rescue?.x ?? player.x, y: rescue?.y ?? (riding ? mate.y - 2 : player.y), facing: rescue ? 1 : player.facing, flash: player.hitFlash,
      alpha: blink ? 0.35 : 1, lift: rescue?.lift ?? (riding ? 44 : (player.airZ ?? 0)), seq: playerSeq, sink });
    carryBody(playerView, player);
    if(rescue) {
      // Frame the smallest partners at the same readable height as the rest.
      const sprite=playerView.sprite, tex=sprite.texture, box=tex.trim??tex.orig;
      const k=reducedMotion?1:clamp((state.relay.boss.age-.55)/.7,0,1);
      const scale=1+(clamp(122/Math.max(1,box.height*sprite.scale.y),.65,6)-1)*k;
      sprite.scale.x*=scale;
      sprite.scale.y*=scale;
      sprite.rotation=.18*rescue.struggle;
      sprite.x=-k*(box.x+box.width*.5-sprite.anchor.x*tex.orig.width)*sprite.scale.x;
      sprite.y=-rescue.lift-k*(box.y+box.height-sprite.anchor.y*tex.orig.height)*sprite.scale.y;
    }
    else relayDeployment(playerView, player);
    playerView.armour(Boolean(player.cast?.armour), reducedMotion ? 0 : .5 + .5 * Math.sin(elapsed * 9));
    if (landscapeRelay) {
      placeVitals(vitals[0], playerView, rescue ? null : player, viewport, realDt);
      vitals[1].rect = null;
    }
    if ((player.vortexHeld ?? 0) > 0) playerView.sprite.rotation = Math.sin(elapsed * 22) * 0.45;
    if (riding) playerView.container.zIndex = mate.y + 1;
    if (playerView.ringGfx) {
      const g = playerView.ringGfx;
      g.clear();
      if (state.gameMode === 'RELAY') {
        const angle = Math.PI / 2 - (player.facing8 ?? 2) * Math.PI / 4;
        const ax = Math.cos(angle) * 42, ay = Math.sin(angle) * 23;
        g.moveTo(ax, ay).lineTo(ax - Math.cos(angle - .6) * 12, ay - Math.sin(angle - .6) * 12)
          .moveTo(ax, ay).lineTo(ax - Math.cos(angle + .6) * 12, ay - Math.sin(angle + .6) * 12).stroke({width: 3, color: 0xa5edff});
      }
      g.ellipse(0, 0, 28, 12).stroke({ width: 2, color: PARTNER_BEAM[partnerId] ?? 0x6ff7ff, alpha: 0.75 });
      // Dash pips under the player.
      const max = sim.stats.dashCharges;
      for (let i = 0; i < max; i++) g.circle((i - (max - 1) / 2) * 12, 18, 4).fill({ color: i < player.dashCharges ? 0x7fe9ff : 0x334455 });
      g.visible = !rescue && !riding && player.state !== "FALLING";
    }
    const evolvingBodies = [];
    if (state.gameMode === 'RELAY') evolvingBodies.push(poseEvolution('player', 'player', player, playerBurst, 'PLAYER', playerView));
    const mateSeq = mate.state === "DOWNED" ? DATA_ARENA_SEQUENCES.DOWN : mate.hitFlash > 0 ? DATA_ARENA_SEQUENCES.HIT
      : mate.surgeAim ? DATA_ARENA_SEQUENCES.ATTACK : Math.hypot(mate.vx, mate.vy) > 30 ? DATA_ARENA_SEQUENCES.WALK : DATA_ARENA_SEQUENCES.STAND;
    mateView.update(dtMs, { x: mate.x, y: mate.y, facing: mate.facing, flash: mate.hitFlash, alpha: mate.state === "DOWNED" ? 0.7 : 1,
      seq: mateSeq, sink: mate.swimming ? 0.35 : 0 });
    if (boss && !bossView) bossView = createActorView("BOSS", cast.boss, boss);
    if (bossView) {
      const entering = boss.state === "ENTRANCE";
      const seq = boss.state === "DOWN" ? DATA_ARENA_SEQUENCES.DOWN : boss.hitFlash > 0 ? DATA_ARENA_SEQUENCES.HIT
        : boss.pattern && boss.pattern !== "summon" ? DATA_ARENA_SEQUENCES.ATTACK : Math.hypot(boss.vx, boss.vy) > 20 ? DATA_ARENA_SEQUENCES.WALK : DATA_ARENA_SEQUENCES.STAND;
      bossView.update(dtMs, { x: boss.x, y: boss.y, facing: boss.facing, flash: boss.hitFlash,
        alpha: entering ? clamp(boss.stateTime / 2.6, 0, 1) : boss.state === "DOWN" ? 0.85 : 1,
        lift: entering ? (1 - clamp(boss.stateTime / 2.6, 0, 1)) * 260 : 0, seq });
      bossView.setHealth(boss.state === "DOWN" || entering ? 0 : boss.hp / boss.maxHp);
      bossView.sprite.tint = boss.hitFlash > 0 ? 0xffb0b0 : boss.enraged ? mixColor(0xffffff, 0xff6060, 0.35 + 0.15 * Math.sin(elapsed * 8)) : 0xffffff;
    }

    // Rivals (tournament).
    for (const rival of state.rivals) {
      // Burst evolution: a bursting rival is drawn as its form once the shell has closed.
      const rb = state.gameMode === 'RELAY' ? rival.burst ?? null : null;
      const shownForm = rival.zoneBoss && state.relay.boss.upright ? 'species-230'
          : rival.burstSpeciesId && revealedBurstSpecies(rb, state.time);
      const formMember = shownForm ? cast.partners.find((entry) => entry.speciesId === shownForm) : null;
      const viewKey = formMember ? `${rival.id}:${shownForm}` : rival.id;
      let actorView = rivalViews.get(viewKey);
      if (!actorView) {
        // A Journey zone stage brings its own rivals (Owner 2026-11-10): they are not in the arena's rival
        // list, so they are drawn as the roster partner of their species.
        const rosterMember = cast.partners?.find((entry) => entry.speciesId === rival.speciesId);
        const member = formMember ? { ...formMember, role: 'RIVAL' }
          : cast.rivals?.find((entry) => entry.rivalId === rival.definitionId) ?? (rosterMember ? { ...rosterMember, role: 'RIVAL' } : null);
        actorView = createActorView(member?.role ?? "RIVAL", member, rival);
        rivalViews.set(viewKey, actorView);
      }
      shownRivals.set(String(rival.id), actorView);
      for (const [key, view] of rivalViews) if (String(key).split(':')[0] === String(rival.id)) view.container.visible = key === viewKey;
      const seq = rival.hp <= 0 ? DATA_ARENA_SEQUENCES.DOWN : rival.hitFlash > 0 ? DATA_ARENA_SEQUENCES.HIT
        : relayWinner === 'rival' ? DATA_ARENA_SEQUENCES.WIN
        : rival.zoneBoss && (state.relay.boss.action==='LAND' || state.relay.boss.warning && state.relay.boss.left<.44) ? DATA_ARENA_SEQUENCES.ATTACK
        : rival.cast || rival.lunge || rival.recovery > 0 ? DATA_ARENA_SEQUENCES.ATTACK : Math.hypot(rival.vx, rival.vy) > 30 || rival.dashTimer > 0 ? DATA_ARENA_SEQUENCES.WALK : DATA_ARENA_SEQUENCES.STAND;
      if (rival.zoneBoss) bossArt.restore(actorView.sprite);
      const rivalFlight = rival === state.rivals[0] ? updateFlight('rival', rival, actorView, player, Boolean(rescue || rival.zoneBoss)) : null;
      actorView.update(film?.cues.some(c => c.side === "rival") ? performanceMs : dtMs, { flight: rivalFlight, x: rescue?.bx ?? rival.x, y: rescue?.by ?? rival.y, facing: rescue ? -1 : rival.facing, flash: rival.zoneBoss && rival.hp<=0 ? 0 : rival.hitFlash, alpha: rival.invulnerable > 0 && !isOwnSpecial(rival.cast?.moveId) && !film?.cues.some(c => c.side === "rival") ? 0.55 : 1, lift: rival.airZ ?? 0, seq });
      carryBody(actorView, rival);
      relayDeployment(actorView, rival);
      actorView.armour(Boolean(rival.cast?.armour), reducedMotion ? 0 : .5 + .5 * Math.sin(elapsed * 9));
      if (!rescue && rival.zoneBoss && rival.hp>0 && state.player.hp>0 && Math.abs(state.player.x-rival.x)<GATEKEEPER_HEIGHT*.41 &&
          state.player.y<rival.y && state.player.y>rival.y-GATEKEEPER_HEIGHT) actorView.container.alpha=.64;
      if (landscapeRelay && !rival.zoneBoss && rival.active !== false && rival.hp > 0) placeVitals(vitals[1], actorView, rival, viewport, realDt);
      if ((rival.vortexHeld ?? 0) > 0) actorView.sprite.rotation = Math.sin(elapsed * 22) * 0.45;
      actorView.sprite.tint = statusTint(rival, rival.hitFlash > 0 && !(rival.zoneBoss && (reducedMotion || rival.hp<=0)) ? 0xff9a9a : 0xffffff);
      if(rival.zoneBoss && !reducedMotion && state.relay.boss.action==='TRANSFORM') {
        const t=state.relay.boss.age;
        if(t>=LAMP_RISE.pulses[0]-.12 && t<LAMP_RISE.panel) actorView.sprite.tint=0x394671;
      }
      if (state.gameMode === 'RELAY' && !(rival.zoneBoss && state.relay.boss.submerged) && !(impactFlashTimer > 0 && impactStyle)) drawArenaStatus(`rival:${rival.id}`, rival, actorView, actorView.role ?? 'RIVAL', state.rivals.indexOf(rival) + 1);
      actorView.setHealth(rival.active === false ? 0 : rival.hp / rival.maxHp);
      if (rb) evolvingBodies.push(poseEvolution(rival === state.rivals[0] ? 'rival' : null, `rival:${rival.id}`, rival, rb, 'RIVAL', actorView));
    }
    evolutionDark = evolutionShow.update({ area: { x: view.centerX - view.halfW * 1.04, y: view.centerY - view.halfH * 1.04, width: view.halfW * 2.08, height: view.halfH * 2.08, unit: 1 / view.zoom },
      bodies: evolvingBodies.filter(Boolean) });
    dimForEvolution(evolutionDark);
    for (const [id, view] of rivalViews) if (!state.rivals.some((rival) => String(rival.id) === String(id).split(':')[0])) { view.destroy(); rivalViews.delete(id); shownRivals.delete(String(id).split(':')[0]); burstShell.retire(`rival:${String(id).split(':')[0]}`); }
    if (!(state.mate.state === "ABSENT")) mateView.container.visible = true; else mateView.container.visible = false;
    // The impact frame's silhouette must not outlive the frame (the player's tint builds on its last value).
    if (impactSilhouette && !(impactFlashTimer > 0)) {
      playerView.sprite.tint = 0xffffff;
      applyInkSilhouette(playerView, null);
      for (const view of rivalViews.values()) applyInkSilhouette(view, null);
      if (impactHiddenObjects) { for (const ch of impactHiddenObjects) if (!ch.destroyed) ch.visible = true; impactHiddenObjects = null; }
      particles.visible = shots.visible = shotGlow.visible = beams.visible = groundVfx.visible = dangerMarks.visible = marks.visible = zoneSigils.visible = cellFx.visible = numberLayer.visible = true;
      impactSilhouette = false;
    }
    playerView.sprite.tint = statusTint(state.player, playerView.sprite.tint);
    if (impactFlashTimer > 0 && !reducedMotion && rich && flashPeak === 1) {
      impactSilhouette = true;
      const baseInk = impactStyle === 'black' ? 'white' : 'black';
      const atkInk = impactStyle ? baseInk : 'attacker-black';
      const playerIsAtk = impactSide === 'player';
      applyInkSilhouette(playerView, playerIsAtk ? atkInk : baseInk);
      for (const view of rivalViews.values()) if (view.container.visible) applyInkSilhouette(view, playerIsAtk ? baseInk : atkInk);
      // Visual silhouette separation seam: prevent overlapping fighters from fusing into one blob!
      const liveRival = (state.rivals ?? []).find((r) => r.active && r.hp > 0);
      const rView = liveRival ? [...rivalViews.values()].find((v) => v.container.visible) : null;
      if (liveRival && rView && Math.hypot(liveRival.x - state.player.x, liveRival.y - state.player.y) < 62) {
        const sx = Math.cos(impactAngle), sy = Math.sin(impactAngle);
        const shift = playerIsAtk ? 1 : -1;
        playerView.sprite.x -= sx * 10 * shift;
        playerView.sprite.y -= sy * 6 * shift;
        rView.sprite.x += sx * 12 * shift;
        rView.sprite.y += sy * 6 * shift;
      }
      if (impactStyle) particles.visible = shots.visible = shotGlow.visible = beams.visible = groundVfx.visible = dangerMarks.visible = marks.visible = zoneSigils.visible = cellFx.visible = numberLayer.visible = false;
    }
    // The player's foil follows the final rendered pose, including hit-stop,
    // vortex rotation and the separation applied to overlapping impact silhouettes.
    playerView.syncGradeAura();
    for (const view of rivalViews.values()) if (view.container.visible) view.syncGradeAura();
    if (state.gameMode === 'RELAY' && !(impactFlashTimer > 0 && impactStyle)) drawArenaStatus('player', state.player, playerView, 'PLAYER', 0);
    statusFx?.retireExcept(statusShown); statusShown.clear();
    // Run elementFx AFTER actor views update so follow() / visualX / visualY have zero 1-frame lag!
    elementFx?.update(fxDt * 1000);
    ownShows?.field(fieldedFighters(state));
    ownShows?.update(hitStop > 0 || film ? 0 : dt, film);

    // Enemies.
    const seen = new Set();
    for (const enemy of state.enemies) {
      seen.add(enemy.id);
      const entry = enemyView(enemy);
      const visible = inView(enemy.x, enemy.y);
      entry.container.visible = visible;
      if (!visible) continue;
      const bob = reducedMotion ? 0 : Math.sin(elapsed * 6 + entry.seed * TAU) * 3;
      entry.container.position.set(enemy.x, enemy.y - floorOffset(enemy.x,enemy.y));
      entry.container.zIndex = enemy.y;
      const appear = 1 - enemy.spawnFx / 0.4;
      const windup = enemy.windup > 0 ? 1 + 0.15 * Math.sin(elapsed * 30) : 1;
      entry.sprite.scale.set((enemy.facing > 0 ? 1 : -1) * appear * windup, appear * windup);
      entry.sprite.y = bob - (enemy.kind === "ember" ? 6 : 0);
      entry.sprite.tint = enemy.hitFlash > 0 ? 0xffffff : 0xffffff;
      entry.sprite.alpha = enemy.hitFlash > 0 ? 0.6 : 1;
      if (enemy.kind === "noise" && rich && !reducedMotion) entry.sprite.x = Math.sin(elapsed * 31 + entry.seed * 40) > 0.92 ? 3 : 0;
    }
    for (const [id, entry] of enemyViews) {
      if (seen.has(id)) continue;
      entry.container.visible = false; objects.removeChild(entry.container); enemyPool.push(entry); enemyViews.delete(id);
    }

    // Pods, cores, beacons.
    state.pods.forEach((pod, i) => {
      const g = podViews[i];
      g.visible = inView(pod.x, pod.y);
      g.zIndex = pod.y;
      g.alpha = pod.respawn > 0 ? 0.18 : 1;
      g.scale.set(pod.respawn > 0 ? 0.8 : 1 + 0.03 * Math.sin(elapsed * 4 + i));
    });
    for (const core of state.cores) {
      let entry = coreViews.get(core.id);
      if (!entry) {
        const glow = new PIXI.Sprite(textures.glow); glow.anchor.set(0.5); glow.blendMode = "add"; glow.tint = 0xff6a1a;
        const flame = new PIXI.Sprite(textures.flame[0]); flame.anchor.set(0.5, 0.95); flame.blendMode = "add"; flame.scale.set(1.6);
        const container = new PIXI.Container(); container.addChild(glow, flame); container.position.set(core.x, core.y); objects.addChild(container);
        entry = { container, glow, flame }; coreViews.set(core.id, entry);
      }
      entry.container.zIndex = core.y;
      entry.container.alpha = core.out ? Math.max(0, entry.container.alpha - dt) : 1;
      entry.glow.scale.set(3 + Math.sin(elapsed * 5) * 0.4);
      entry.flame.scale.y = reducedMotion?1.6:1.6 + Math.sin(elapsed * 9) * 0.25;
    }
    state.beacons.forEach((beacon, i) => {
      beaconLights[i].alpha = beacon.captured ? 0.35 + 0.1 * Math.sin(elapsed * 3 + i) : beacon.active ? 0.08 + 0.06 * Math.sin(elapsed * 5) : 0;
    });

    // Pickups as pooled particles-like sprites (cheap, short-lived).
    drawPickups();

    // Shots.
    const liveShots = new Set();
    for (const projectile of state.projectiles) {
      liveShots.add(projectile.id);
      const entry = shotView(projectile);
      const visible = inView(projectile.x, projectile.y);
      const up = shotRise(entry.rise, projectile);
      const atlasShot = visible && entry.atlasDrawn && atlas.place(projectile, projectile.moveId, 'travel',
        projectile.x, projectile.y - 12 - up, Math.atan2(projectile.vy, projectile.vx), projectile.radius / 10, projectile.life * 1000, false);
      entry.sprite.visible = visible && !entry.kitDrawn && !atlasShot; entry.glow.visible = visible && rich && !entry.kitDrawn && !atlasShot; entry.shadow.visible = visible && !(entry.kitDrawn && pbMoveBody(projectile.moveId)?.hideShotShadow);
      if (!visible) continue;
      const lift = (projectile.kind === "TIDE" ? 18 : 12) + up;
      if (entry.origin) { entry.from = [entry.origin.x - projectile.x, entry.origin.y - (projectile.y - lift)]; entry.fromBorn = entry.origin.born; entry.origin = null; }
      const [ox, oy] = releaseOffset(entry.from, elapsed - entry.fromBorn);
      const now = shotAt(projectile);
      entry.sprite.position.set(now.x + ox, now.y - lift + oy);
      entry.glow.position.set(now.x + ox, now.y - lift + oy);
      entry.shadow.position.set(now.x + ox, now.y);
      if (projectile.kind === "SHARD") entry.sprite.alpha = 0.55 + 0.45 * clamp(projectile.hp / 26, 0, 1);
      else entry.sprite.alpha = 1;
      if (projectile.kind !== "ORB") entry.sprite.rotation = Math.atan2(projectile.vy, projectile.vx);
      else entry.sprite.rotation = elapsed * 4;
    }
    for (const [id, origin] of releaseOrigins) if (elapsed - origin.born >= 0.5) releaseOrigins.delete(id);
    for (const [id, entry] of shotViews) {
      if (liveShots.has(id)) continue;
      entry.sprite.visible = entry.glow.visible = entry.shadow.visible = false;
      shots.removeChild(entry.sprite); shotGlow.removeChild(entry.glow); shotGlow.removeChild(entry.shadow);
      shotPool.push(entry); shotViews.delete(id);
    }

    drawBeams();
    const liveLunges = new Set();
    for (const body of [player, ...state.rivals]) {
      const lunge = body.lunge;
      if (!lunge || !atlasLunges.has(lunge.actionId)) continue;
      liveLunges.add(lunge.actionId);
      const angle = Math.atan2(lunge.dirY, lunge.dirX);
      const point = releaseAt({ casterId: body.id, x: body.x, y: body.y, angle, moveId: lunge.moveId });
      atlas.place(lunge, lunge.moveId, 'travel', point.x, point.y, angle, 1, (state.time - atlasLunges.get(lunge.actionId)) * 1000, false);
    }
    for (const id of atlasLunges.keys()) if (!liveLunges.has(id)) atlasLunges.delete(id);
    drawTempPillars();
    drawMarks();
    field?.drawReactions();
    drawStorm();
    atlas.endFrame(dt * 1000);
    updateParticles(fxDt);
    updatePbRankEffects(dt);
    if (!(impactFlashTimer > 0 && impactStyle)) updateNumbers(dt);
    for (let i = ghosts.length - 1; i >= 0; i--) {
      const ghost = ghosts[i];
      ghost.age += dt; ghost.sprite.alpha = 0.5 * (1 - ghost.age / ghost.life);
      if (ghost.age >= ghost.life) { ghost.sprite.destroy(); ghosts.splice(i, 1); }
    }
    updateCrowd(dt);
    drawVitals(viewport);
    updateIndicators(viewport);
    drawWeatherOverlay(viewport);
    drawImpactFrame(viewport);
  }

  const pickupSprites = [];
  function drawPickups() {
    let i = 0;
    for (const pickup of state.pickups) {
      let sprite = pickupSprites[i];
      if (!sprite) { sprite = new PIXI.Sprite(textures.pickup); sprite.anchor.set(0.5); objects.addChild(sprite); pickupSprites[i] = sprite; }
      sprite.visible = true;
      sprite.position.set(pickup.x, pickup.y - 10 - (reducedMotion ? 0 : Math.abs(Math.sin(elapsed * 5 + pickup.id)) * 5));
      sprite.zIndex = pickup.y;
      i++;
    }
    for (; i < pickupSprites.length; i++) pickupSprites[i].visible = false;
  }

  function placeBeam(glow, core, x0, y0, x1, y1, width, tint, coreTint = 0xffffff) {
    const length = Math.hypot(x1 - x0, y1 - y0), angle = Math.atan2(y1 - y0, x1 - x0);
    for (const part of [glow, core]) { part.visible = length > 1; part.position.set(x0, y0); part.rotation = angle; }
    glow.scale.set(length / 4, (width * 3.4) / 64); glow.tint = tint; glow.alpha = rich ? 0.85 : 0.6;
    core.scale.set(length / 4, (width * 1.3) / 32); core.tint = coreTint;
  }

  // RELAY_3V3_PB_TRIAL_20261130: sustained relay beams (trial rules). Drawn from the caster's own release point (mouth
  // or hand) to the simulated tip, at the same height above the floor, so the beam leaves the body where the pose fires
  // it. Contact flickers a hot spot on the body; a clash shows one white knot where the two beams push.
  const RELAY_BEAM_TINT = { FIRE: [0xff7a2a, 0xffe7b0], ICE: [0x7fd8ff, 0xf2fdff], WATER: [0x4fa8ff, 0xe4f5ff], THUNDER: [0xffd23a, 0xfffbe0],
    WOOD: [0x6fdc5a, 0xeaffd8], SUN: [0xffc44a, 0xfff6d0], MOON: [0xa47cff, 0xf0e6ff], METAL: [0xc9d2e4, 0xffffff], EARTH: [0xd09a5a, 0xfff0d8], WIND: [0x9fe8cf, 0xf4fffa] };
  const relayBeamViews = new Map();
  // Trial presentation timing on the scene clock (no timers): run `fn` after `seconds` of drawn time.
  const METEOR_FALL_LEAD = 0.4;
  const laterQueue = [];
  function later(seconds, fn) { laterQueue.push({ at: elapsed + seconds, fn }); }
  function runLater() {
    for (let i = laterQueue.length - 1; i >= 0; i--) if (elapsed >= laterQueue[i].at) { const { fn } = laterQueue[i]; laterQueue.splice(i, 1); fn(); }
  }
  function relayBeamView(id) {
    let view = relayBeamViews.get(id);
    if (view) return view;
    view = { glow: new PIXI.Sprite(textures.beamGlow), core: new PIXI.Sprite(textures.beamCore), muzzle: new PIXI.Sprite(textures.glow), tip: new PIXI.Sprite(textures.glow) };
    view.glow.anchor.set(0, 0.5); view.core.anchor.set(0, 0.5); view.muzzle.anchor.set(0.5); view.tip.anchor.set(0.5);
    for (const part of Object.values(view)) { part.blendMode = "add"; part.visible = false; beams.addChild(part); }
    relayBeamViews.set(id, view);
    return view;
  }
  function drawRelayBeams() {
    const live = new Set();
    for (const b of state.beams ?? []) {
      if (b.dead || !b.o) continue;
      live.add(b.id);
      const view = relayBeamView(b.id);
      if (b.kitDrawn) { for (const part of Object.values(view)) part.visible = false; continue; }
      const element = sim.moveInfo?.(b.moveId)?.pb324?.element ?? "FIRE";
      const [tint, coreTint] = RELAY_BEAM_TINT[element] ?? RELAY_BEAM_TINT.FIRE;
      const body = b.caster;
      const from = releaseAt({ casterId: b.casterId, x: body.x, y: body.y, angle: b.angle, moveId: b.moveId });
      const rise = clamp(body.y - from.y, 8, 70);
      const tx = b.o.x + b.dirX * b.len, ty = b.o.y + b.dirY * b.len - rise;
      // Grows in over 60 ms and thins out over the last 120 ms; a light flicker, none in reduced motion.
      const left = b.duration - b.t, fade = clamp(left / 0.12, 0, 1) * clamp(b.t / 0.06, 0, 1);
      const width = b.width * 0.62 * (0.35 + 0.65 * fade) * (reducedMotion ? 1 : 1 + 0.1 * Math.sin(elapsed * 46 + b.id));
      placeBeam(view.glow, view.core, from.x, from.y, tx, ty, width, tint, coreTint);
      view.glow.alpha *= 0.55 + 0.45 * fade;
      view.muzzle.visible = true; view.muzzle.position.set(from.x, from.y); view.muzzle.tint = coreTint; view.muzzle.scale.set(0.55 + 0.1 * fade);
      view.tip.visible = Boolean(b.contact || b.clash);
      if (view.tip.visible) {
        view.tip.position.set(tx, ty);
        view.tip.tint = b.clash ? 0xffffff : coreTint;
        view.tip.scale.set((b.clash ? 1.05 : 0.7) + (reducedMotion ? 0 : 0.12 * Math.sin(elapsed * 52)));
        if (b.clash && rich && !reducedMotion && frameCount % 2 === 0) burst(tx, ty, { count: 2, speed: 260, tint, life: 0.22 });
      }
    }
    for (const [id, view] of relayBeamViews) {
      if (live.has(id)) continue;
      for (const part of Object.values(view)) { beams.removeChild(part); part.destroy(); }
      relayBeamViews.delete(id);
    }
  }

  function drawBeams() {
    runLater();
    drawRelayBeams();
    const laser = state.laser;
    if (laser.firing) {
      const heat = clamp(laser.heat / sim.stats.heatCapacity, 0, 1);
      const base = PARTNER_BEAM[partnerId] ?? 0x6ff7ff;
      const tint = heat < 0.6 ? base : mixColor(base, 0xff5a2a, (heat - 0.6) / 0.4);
      const width = sim.stats.laserWidth * (1 + (reducedMotion ? 0 : 0.12 * Math.sin(elapsed * 40)));
      placeBeam(beam.glow, beam.core, laser.x0, laser.y0 - BEAM_ELEVATION, laser.x1, laser.y1 - BEAM_ELEVATION, width, tint);
      beam.muzzle.visible = true; beam.muzzle.position.set(laser.x0, laser.y0 - BEAM_ELEVATION); beam.muzzle.tint = tint; beam.muzzle.scale.set(0.7);
      beam.impact.visible = true; beam.impact.position.set(laser.x1, laser.y1 - BEAM_ELEVATION);
      beam.impact.tint = laser.endKind === "SHARD" ? 0xd9c4ff : laser.endKind === "TARGET" ? 0xffffff : tint;
      beam.impact.scale.set(laser.endKind === "RANGE" ? 0.3 : 0.75 + 0.15 * Math.sin(elapsed * 50));
    } else for (const part of Object.values(beam)) part.visible = false;
    state.scans.forEach((scan, i) => {
      const parts = scanBeams[i];
      if (!parts) return;
      if (scan.telegraph > 0) { parts.glow.visible = parts.core.visible = false; return; }
      const reach = scan.reach ?? DATA_ARENA_SCAN.length;
      placeBeam(parts.glow, parts.core, scan.x, scan.y - 10, scan.x + Math.cos(scan.angle) * reach, scan.y - 10 + Math.sin(scan.angle) * reach,
        DATA_ARENA_SCAN.width, 0xff2f5a, 0xffd0da);
    });
    for (let i = state.scans.length; i < scanBeams.length; i++) scanBeams[i].glow.visible = scanBeams[i].core.visible = false;
    // Surge waves follow the simulation's live wave fronts.
    let w = 0;
    for (const wave of state.surges) {
      let sprite = waves[w]?.sprite;
      if (!sprite) { sprite = new PIXI.Sprite(textures.wave); sprite.anchor.set(0.7, 0.5); sprite.blendMode = rich ? "add" : "normal"; beams.addChild(sprite); waves[w] = { sprite, age: 0 }; }
      sprite.visible = true;
      sprite.position.set(wave.x, wave.y - 10);
      sprite.rotation = Math.atan2(wave.dy, wave.dx);
      sprite.scale.set(1.3, wave.width / 48);
      if (rich && frameCount % 3 === 0) spawn({ x: wave.x, y: wave.y, vx: -wave.dx * 60, vy: -40, texture: textures.soft, tint: 0xd8f6ff, scale: 0.4, scaleTo: 0.9, life: 0.5, alpha: 0.5, add: false });
      w++;
    }
    for (; w < waves.length; w++) if (waves[w]?.sprite) waves[w].sprite.visible = false;
  }

  // Owner 2026-11-04: the player's own relay moves draw no range circles or arrays (the game judges the hit), only the
  // short direction chevrons; while a thumb points a move, one guide shows its direction and where it lands. Rival
  // warnings stay.
  let aimGuide = null;
  const DANGER_RED = 0xff1c3c, DANGER_RIM = 0xff5a72, DANGER_EDGE = 0x3a0612;
  function drawAimGuide(g) {
    const body = state.player.state === "RIDING" && state.mate ? state.mate : state.player;
    if (!aimGuide || !body) return;
    if (aimGuide.angle === null) { g.circle(body.x, body.y, aimGuide.radius).stroke({ width: 3, color: 0x6ff7ff, alpha: 0.8 }); return; }
    const c = Math.cos(aimGuide.angle), s = Math.sin(aimGuide.angle), ex = body.x + c * aimGuide.length, ey = body.y + s * aimGuide.length;
    g.moveTo(body.x + c * 26, body.y + s * 26).lineTo(ex, ey).stroke({ width: 8, color: 0x6ff7ff, alpha: 0.28 });
    g.moveTo(body.x + c * 26, body.y + s * 26).lineTo(ex, ey).stroke({ width: 2.5, color: 0xffffff, alpha: 0.85 });
    if (aimGuide.radius > 0) g.circle(ex, ey, aimGuide.radius).fill({ color: 0x6ff7ff, alpha: 0.12 }).stroke({ width: 2.5, color: 0x6ff7ff, alpha: 0.85 });
    else g.poly([ex + c * 16, ey + s * 16, ex - s * 10, ey + c * 10, ex + s * 10, ey - c * 10]).fill({ color: 0xffffff, alpha: 0.9 });
  }
  // Zone sigils: one sheet per colour (colour and light frames), one pair of sprites per live zone.
  const sigilSheets = new Map(), sigilSprites = new Map(), sigilSeen = new Set();
  if (typeof loadMoveVfxPieceSprites === 'function') loadMoveVfxPieceSprites();
  function sigilSheet(color) {
    if (sigilSheets.has(color)) return sigilSheets.get(color);
    if (typeof bakedPieceLook !== 'function' || !bakedPieceLook('zone-sigil')) return null;
    const dark = ((((color >> 16) & 255) * 0.45) << 16) | ((((color >> 8) & 255) * 0.45) << 8) | ((color & 255) * 0.45);
    // the zone's own colour, its core only a little lighter: white lines vanish on the pale zone fill
    const lift = c => Math.min(255, Math.round(c + (255 - c) * 0.3));
    const core = (lift((color >> 16) & 255) << 16) | (lift((color >> 8) & 255) << 8) | lift(color & 255);
    const palette = { core, main: color, edge: dark };
    const paint = glow => { const sheet = paintBakedPieceFrames('zone-sigil', palette, { glow }); if (!sheet) return null;
      return { ...sheet, textures: sheet.frames.map(c => { const t = PIXI.Texture.from(c); t.source.scaleMode = glow ? 'linear' : 'nearest'; return t; }) }; };
    // Paint the body once: a second paint(false) made a full extra set of frames nothing used or released.
    const body = paint(false);
    const value = body ? { body, light: paint(true) } : null;
    sigilSheets.set(color, value);
    return value;
  }
  function zoneSigil(zone, color, p) {
    const sheet = sigilSheet(color);
    if (!sheet) return false;
    let pair = sigilSprites.get(zone);
    if (!pair) {
      pair = { body: new PIXI.Sprite(sheet.body.textures[0]), light: sheet.light ? new PIXI.Sprite(sheet.light.textures[0]) : null };
      pair.body.anchor.set(sheet.body.ox / sheet.body.w, sheet.body.oy / sheet.body.h);
      if (pair.light) { pair.light.anchor.set(sheet.light.ox / sheet.light.w, sheet.light.oy / sheet.light.h); pair.light.blendMode = 'add'; zoneSigils.addChild(pair.light); }
      zoneSigils.addChild(pair.body); sigilSprites.set(zone, pair);
    }
    const n = sheet.body.textures.length, index = Math.min(n - 1, Math.floor(p * (n - 1)));
    const k = zone.radius * 1.7 / sheet.body.w;
    pair.body.texture = sheet.body.textures[index]; pair.body.scale.set(k); pair.body.position.set(zone.x, zone.y);
    if (pair.light) { pair.light.texture = sheet.light.textures[Math.min(sheet.light.textures.length - 1, index)]; pair.light.scale.set(k * 2); pair.light.position.set(zone.x, zone.y); pair.light.alpha = 0.8; }
    sigilSeen.add(zone);
    return true;
  }
  let stormDrawn = null, stormArrowDrawn = false;
  /** The storm: a violet veil outside the safe circle and a bright rim on its edge (redrawn only when the circle moves). */
  function drawStorm() {
    const circle = state.survival?.circle;
    const player = state.player;
    if (circle && player) {
      // Drawn on first use: modes without a storm never build it.
      if (!stormArrowDrawn) {
        stormArrow.poly([0, -15, 31, 0, 0, 15, 7, 0]).fill({ color: 0xe6b3ff, alpha: 0.95 }).stroke({ width: 3, color: 0x4a1677, alpha: 0.9 });
        stormArrowDrawn = true;
      }
      const dx = circle.cx - player.x, dy = circle.cy - player.y, d = Math.hypot(dx, dy);
      stormArrow.visible = d > circle.radius * 0.75 && d > 1;
      if (stormArrow.visible) { stormArrow.position.set(player.x + dx / d * 72, player.y + dy / d * 72); stormArrow.rotation = Math.atan2(dy, dx); }
    } else stormArrow.visible = false;
    if (!circle) { if (stormDrawn) { storm.clear(); stormDrawn = null; } return; }
    // Redrawn in 2 px radius steps: the veil is a full-map path, so a closing circle rebuilds it at most every other pixel.
    const key = `${Math.round(circle.cx)}|${Math.round(circle.cy)}|${Math.round(circle.radius / 2) * 2}`;
    if (key === stormDrawn) return;
    stormDrawn = key;
    const radius = Math.max(1, circle.radius), pad = 400;
    storm.clear();
    storm.rect(-pad, -pad, worldWidth + pad * 2, worldHeight + pad * 2).fill({ color: 0x4a1677, alpha: 0.34 });
    storm.circle(circle.cx, circle.cy, radius).cut();
    storm.circle(circle.cx, circle.cy, radius).stroke({ width: 6, color: 0xd27bff, alpha: 0.9 });
    storm.circle(circle.cx, circle.cy, radius + 10).stroke({ width: 14, color: 0x9b3fe0, alpha: 0.25 });
  }
  function drawMarks() {
    const stageKind = state.relay?.mechanic?.kind;
    if (state.relay?.boss) {
      stagePatchLife.clear();
      bossEdge.clear();
      if(state.mode==="ENDED") { bossArt.retire(); return; }
      if(MAP.battleFieldId!==lampField && MAP.battleFieldId!==oathField && MAP.battleFieldId!==spearField && state.relay.boss.warning?.shape!=="ALL") drawBossEdge(bossEdge,state.relay.boss,state.rivals[0],GATEKEEPER_HEIGHT);
      bossArt.draw(state.relay.boss,state.rivals[0],state.player,state.time,shownRivals.get(String(state.rivals[0].id))?.waistPoint(),
        state.tournament?.status==='INTRO',playerView.waistPoint(),view);
    }
    if (field?.ready() && (stageKind === 'PATCHES' || stageKind === 'ENTRY_HAZARD')) {
      if (stageGroundDrawn) { stagePatchMarks.clear(); stagePatchLife.clear(); stageGroundDrawn = ''; }
      if (stageKind === 'PATCHES') field.patches(state);
      else {
        const gate = spawn => spawn && ({ x: (spawn[0]+.5)*cell, y: (spawn[1]+.5)*cell });
        field.thorns({ player:gate(MAP.playerSpawn), rival:gate(MAP.rivalSpawn ?? MAP.bossSpawn) },
          state.hazards, { x:worldWidth/2, y:worldHeight/2 });
      }
    } else if (stageKind === 'PATCHES' || stageKind === 'ENTRY_HAZARD') {
      const thorns = stageKind === 'ENTRY_HAZARD', clock = reducedMotion ? 0 : elapsed;
      const cell = grid.map.cell, gate = (spawn) => spawn ? { x: (spawn[0] + 0.5) * cell, y: (spawn[1] + 0.5) * cell } : null;
      const paint = (gfx, layer) => thorns
        ? drawStageThorns(gfx, { player: gate(grid.map.playerSpawn), rival: gate(grid.map.rivalSpawn ?? grid.map.bossSpawn) }, state.hazards, { x: worldWidth / 2, y: worldHeight / 2 }, clock, layer)
        : drawStagePatches(gfx, state.puddles, clock, layer);
      const groundKey = thorns ? stageGroundKey(null, state.hazards) : stageGroundKey(state.puddles);
      if (groundKey !== stageGroundDrawn) { stageGroundDrawn = groundKey; stagePatchMarks.clear(); paint(stagePatchMarks, 'ground'); }
      stagePatchLife.clear();
      paint(stagePatchLife, 'life');
    }
    toxicSpikeMarks.clear();
    conditionMarks.clear();
    const g = marks;
    g.blendMode = "add";
    g.clear();
    dangerMarks.clear();
    drawAimGuide(g);
    // Telegraphs: dual-layer additive energy arrays with rotating rune ticks.
    for (const t of state.telegraphs) {
      const p = clamp(t.t / t.duration, 0, 1);
      const mine = t.team === "player";
      if (mine && relayMode && ((t.moveId && pbMoveBody(t.moveId)) || (state.player.cast?.moveId && pbMoveBody(state.player.cast.moveId)))) continue;
      if (mine && relayMode && t.kind !== "LINE" && t.kind !== "CONE") continue; // relay: own direction chevrons only, no circles
      if ((t.kind === "LINE" || t.kind === "CONE") && mine) {
        // Own aim: short chevrons near the feet instead of a line across the field (Owner 2026-11-05).
        const rays = t.kind === "CONE" ? Array.from({ length: t.count }, (_, i) => t.angle - t.spread / 2 + (t.spread * i) / Math.max(1, t.count - 1)) : [t.angle];
        const reach = Math.min(t.length, 96);
        for (const a of rays) {
          const ca = Math.cos(a), sa = Math.sin(a);
          for (let k = 0; k < 3; k++) {
            const d = 30 + reach * (k + 1) / 3 - 18, w = 9 - k, alpha = (0.75 - k * 0.2) * (0.5 + 0.5 * p);
            const cx = t.x + ca * d, cy = t.y + sa * d;
            g.moveTo(cx - ca * w - sa * w, cy - sa * w + ca * w).lineTo(cx, cy).lineTo(cx - ca * w + sa * w, cy - sa * w - ca * w)
              .stroke({ width: 3, color: 0x6ff7ff, alpha, cap: 'round', join: 'round' });
          }
        }
      } else if (t.kind === "CIRCLE" && mine) {
        if (purePixelFx) continue;
        const fxColor = t.moveId ? relayLook(t.moveId, 'player').tint : 0x6ff7ff;
        g.circle(t.x, t.y, t.radius).stroke({ width: 3, color: fxColor, alpha: 0.85 });
        g.circle(t.x, t.y, t.radius * Math.max(0.18, p)).fill({ color: fxColor, alpha: 0.16 }).stroke({ width: 1.8, color: 0xffffff, alpha: 0.55 });
        for (let i = 0; i < 6; i++) {
          const a0 = elapsed * 2.2 + (i * TAU) / 6;
          arcPath(g, t.x, t.y, t.radius - 5, a0, a0 + 0.3).stroke({ width: 2.2, color: 0xffffff, alpha: 0.65 });
        }
      } else if (t.kind === "LINE") {
        const ex = t.x + Math.cos(t.angle) * t.length, ey = t.y + Math.sin(t.angle) * t.length;
        // LoL / Hades danger lane: dark edge + bright rim + sweeping inner fill + final release beat flash.
        const nx = -Math.sin(t.angle) * (t.width / 2 + 4), ny = Math.cos(t.angle) * (t.width / 2 + 4);
        const snap = p >= 0.85;
        const lane = (x, y) => [t.x + nx, t.y + ny, x + nx, y + ny, x - nx, y - ny, t.x - nx, t.y - ny];
        dangerMarks.poly(lane(ex, ey)).fill({ color: DANGER_RED, alpha: 0.32 }).stroke({ width: 5, color: DANGER_EDGE, alpha: 0.55 });
        const fx = t.x + Math.cos(t.angle) * t.length * p, fy = t.y + Math.sin(t.angle) * t.length * p;
        dangerMarks.poly(lane(fx, fy)).fill({ color: snap ? 0xff5a1e : DANGER_RED, alpha: snap ? 0.6 : 0.42 });
        dangerMarks.poly(lane(ex, ey)).stroke({ width: snap ? 2.8 : 2.2, color: snap ? 0xfff0c2 : DANGER_RIM });
      } else if (t.kind === "CONE") {
        // Filled warning fan with crisp outer rim + advancing inner sweep for readable sidestepping.
        const a0 = t.angle - t.spread / 2 - 0.06, a1 = t.angle + t.spread / 2 + 0.06;
        const snap = p >= 0.85;
        const fan = (r) => dangerMarks.moveTo(t.x, t.y).arc(t.x, t.y, r, a0, a1).lineTo(t.x, t.y);
        fan(t.length).fill({ color: DANGER_RED, alpha: 0.32 }).stroke({ width: 5, color: DANGER_EDGE, alpha: 0.55 });
        fan(t.length * (0.28 + 0.72 * p)).fill({ color: snap ? 0xff5a1e : DANGER_RED, alpha: snap ? 0.6 : 0.42 });
        fan(t.length).stroke({ width: snap ? 2.8 : 2.2, color: snap ? 0xfff0c2 : DANGER_RIM });
      } else if (t.kind === "RING") {
        for (let i = 0; i < t.count; i++) {
          const a = (i / t.count) * TAU;
          const gap = t.gaps.some((ga) => Math.abs(((a - ga + Math.PI) % TAU + TAU) % TAU - Math.PI) < 1e-6);
          dangerMarks.circle(t.x + Math.cos(a) * (t.radius * (0.6 + 0.4 * p)), t.y + Math.sin(a) * (t.radius * (0.6 + 0.4 * p)), gap ? 5 : 7)
            .fill({ color: gap ? 0x6dffb3 : 0xff5cd6, alpha: gap ? 0.9 : 0.4 + 0.5 * p });
        }
      } else if (t.kind === "CIRCLE") {
        // Enemy AoE / NOVA / ZONE cast telegraph: stays clean and unobtrusive even in purePixelFx so
        // players always get a readable dodge/parry window before heavy ground impacts land.
        const color = t.danger ? DANGER_RED : 0xff8a1f;
        const snap = p >= 0.85;
        dangerMarks.circle(t.x, t.y, t.radius)
          .fill({ color, alpha: 0.28 }).stroke({ width: 5, color: DANGER_EDGE, alpha: 0.55 });
        dangerMarks.circle(t.x, t.y, t.radius * Math.max(0.18, p))
          .fill({ color, alpha: snap ? 0.46 : 0.36 }).stroke({ width: 1.5, color: 0xffd0d8, alpha: 0.75 });
        dangerMarks.circle(t.x, t.y, t.radius).stroke({ width: snap ? 2.8 : 2.2, color: snap ? 0xfff0c2 : t.danger ? DANGER_RIM : 0xffb45a });
        if (!purePixelFx) {
          for (let i = 0; i < 6; i++) {
            const a0 = -elapsed * 2.2 + (i * TAU) / 6;
            arcPath(dangerMarks, t.x, t.y, t.radius - 5, a0, a0 + 0.28).stroke({ width: 2.2, color: 0xffd0d8, alpha: 0.65 });
          }
        }
      }
    }
    // Ground surface pools: 100% pure patch-gg/pixelfx baked pixel sprites (ZERO cartoon vector circles!)
    if (purePixelFx) {
      elementFx.syncPuddles?.(state.puddles ?? [], field?.owns);
    }
    // Delayed zones: additive glowing magic arrays with rotating rune borders instead of flat grey concentric rings.
    const ZONE_COLOR = { IGNITE: 0xff5a1f, ROOT: 0x22e568, SLOW: 0x1ca3ff, NONE: 0xff3b5c };
    for (const zone of state.zones) {
      if (zone.move?.windCone || zone.move?.venomCast) continue;
      const p = clamp(zone.t / zone.delay, 0, 1);
      // Choose once per placed zone. A sheet finishing mid-warning cannot stack with older sparks.
      if (!warningOwners.has(zone)) warningOwners.set(zone, !purePixelFx && atlas.ready(zone.moveId, 'warning'));
      if (warningOwners.get(zone) && atlas.place(zone, zone.moveId, 'warning', zone.x, zone.y, 0,
        zone.radius, p, true)) continue;
      const zMoveId = zone.moveId ?? zone.move?.id;
      const moveTint = zMoveId ? relayLook(zMoveId, zone.team).tint : null;
      const color = ZONE_COLOR[zone.move?.effect] ?? moveTint ?? (zone.team === "player" ? 0x1ca3ff : 0xff3b5c);
      if (purePixelFx) {
        // Wave 9.1: Zero giant wireframe circles over Hero VFX — draw only 4 subtle ground corner-arc brackets!
        const r = Math.min(110, zone.radius * 0.82);
        for (let seg = 0; seg < 4; seg++) {
          const a0 = seg * (Math.PI * 0.5) + 0.30;
          const a1 = a0 + 0.44;
          const steps = 4;
          g.moveTo(zone.x + Math.cos(a0) * r, zone.y + 4 + Math.sin(a0) * r * 0.58);
          for (let st = 1; st <= steps; st++) {
            const aa = a0 + (a1 - a0) * (st / steps);
            g.lineTo(zone.x + Math.cos(aa) * r, zone.y + 4 + Math.sin(aa) * r * 0.58);
          }
          g.stroke({ width: 1.8, color, alpha: 0.36 + 0.16 * p, cap: 'round' });
        }
        continue;
      }
      g.circle(zone.x, zone.y, zone.radius).fill({ color, alpha: 0.22 }).stroke({ width: zone.team === "player" ? 4 : 4.5, color, alpha: 0.95 });
      g.circle(zone.x, zone.y, zone.radius * Math.max(0.22, p)).fill({ color, alpha: 0.28 }).stroke({ width: 2.2, color: 0xffffff, alpha: 0.78 });
      const pts = [];
      for (let i = 0; i < 6; i++) {
        const a0 = elapsed * (zone.team === "player" ? 2.4 : -2.4) + (i * TAU) / 6;
        arcPath(g, zone.x, zone.y, zone.radius - 6, a0, a0 + 0.32).stroke({ width: 3, color, alpha: 0.9 });
        pts.push(zone.x + Math.cos(a0) * (zone.radius * 0.72), zone.y + Math.sin(a0) * (zone.radius * 0.72));
      }
      // Refinement pass 2 (Owner: 「地板的六芒星那些也可以重做嗎」): once the baked pieces are in, the zone's
      // sigil is a pixelfx one that draws itself in as the zone charges; the drawn hexagram is the fallback.
      if (!zoneSigil(zone, color, p) && pts.length === 12) {
        g.poly([pts[0], pts[1], pts[4], pts[5], pts[8], pts[9]]).stroke({ width: 1.8, color, alpha: 0.75 });
        g.poly([pts[2], pts[3], pts[6], pts[7], pts[10], pts[11]]).stroke({ width: 1.8, color: 0xffffff, alpha: 0.55 });
      }
      if (!reducedMotion && rich && frameCount % 5 === 0) {
        const a = Math.random() * TAU, r = Math.random() * zone.radius * 0.85;
        spawn({ x: zone.x + Math.cos(a) * r, y: zone.y + Math.sin(a) * r, vy: -48, texture: textures.spark, tint: color, scale: 0.7, scaleTo: 0.15, life: 0.45, alpha: 0.85 });
      }
    }
    for (const [zone, pair] of sigilSprites) if (!sigilSeen.has(zone)) { pair.body.destroy(); pair.light?.destroy(); sigilSprites.delete(zone); }
    const self = state.player;
    if (self.barrier <= 0) activeGuard = null;
    const paintedGuard = !purePixelFx && activeGuard && atlas.place(activeGuard, activeGuard.moveId, 'active',
      self.x, self.y - 16, self.barrierAngle, self.barrierRadius / guardRadii.get(activeGuard.moveId),
      (state.time - activeGuard.t) * 1000, false);
    const drawHexDome = (cx, cy, rad) => {
      const pts = [];
      for (let s = 0; s < 6; s++) {
        const ang = elapsed * 1.4 + (s / 6) * TAU;
        pts.push(cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
      }
      g.poly(pts).fill({ color: 0x7fe9ff, alpha: 0.18 }).stroke({ color: 0xe6fbff, width: 2.6, alpha: 0.88 });
    };
    if (!bossArt && self.barrier > 0 && !paintedGuard && !(elementFx && self.contactShield)) {
      if (relayMode) {
        const domeX = self.x + playerView.stand.x, domeY = self.y + playerView.stand.y - 24 - flightRise(self.id);
        if (purePixelFx) drawHexDome(domeX, domeY, 42);
        else {
          g.circle(domeX, domeY, 46).fill({ color: 0x7fe9ff, alpha: 0.22 }).stroke({ color: 0xe6fbff, width: 3.5, alpha: 0.92 });
          g.circle(domeX, domeY, 38).stroke({ color: 0x5ce1ff, width: 2, alpha: 0.65 });
        }
      } else {
        const half = (self.barrierArc ?? 2) / 2;
        arcPath(g, self.x, self.y - 16, self.barrierRadius ?? 64, self.barrierAngle - half, self.barrierAngle + half).stroke({ width: 7, color: 0xffe066, alpha: 0.85 });
      }
    }
    // Rivals' 360-degree Protect Dome & Counter Riposte stance + Stat-stage aura + Entry Hazards
    if (relayMode) {
      for (const owner of [self, ...state.rivals.filter((r) => r.active && r.hp > 0)]) {
        // Marks on a fighter go where its drawn body went, as its ring and health bar do.
        const { x: aside, y: ahead } = casterView(owner.id)?.stand ?? { x: 0, y: 0 };
        const body = aside || ahead ? Object.create(owner, { x: { value: owner.x + aside }, y: { value: owner.y + ahead } }) : owner;
        // Shields and marks over the head go up with a fighter in the air; what lies at its feet stays on the ground.
        const rise = flightRise(owner.id);
        if (owner !== self && body.barrier > 0 && !(elementFx && body.contactShield)) {
          if (purePixelFx) drawHexDome(body.x, body.y - 24 - rise, 42);
          else g.circle(body.x, body.y - 24 - rise, 46).fill({ color: 0x7fe9ff, alpha: 0.22 }).stroke({ color: 0xe6fbff, width: 3.5, alpha: 0.92 });
        }
        // Counter Riposte Stance: rotating violet-gold counter blade diamond
        if ((body.counterTimer ?? 0) > 0) {
          const cx = body.x, cy = body.y - 26 - rise, r = 44;
          const pts = [];
          for (let i = 0; i < 4; i++) {
            const a = elapsed * 4.5 + (i * Math.PI) / 2;
            pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
          }
          g.poly(pts).fill({ color: 0xc79bff, alpha: 0.2 }).stroke({ color: 0xffe066, width: 3, alpha: 0.95 });
        }
        const veil = state.auroraVeilUntil?.[owner === self ? 'player' : 'rival'] - state.time;
        if (veil > 0) {
          const y = body.y - floorOffset(body.x, body.y);
          const colors = [0xe087ff, 0x61dbff, 0x8ef685];
          for (let i=0;i<3;i++) {
            const pts = [];
            for (let j=0;j<=12;j++) {
              const a = elapsed*1.7 + (i+j/12)*Math.PI*2/3;
              pts.push(body.x+Math.cos(a)*47, y+Math.sin(a)*14+3);
            }
            conditionMarks.poly(pts,false).stroke({color:colors[(i+Math.floor(elapsed*2))%3],width:4,alpha:Math.min(0.96,veil*2)});
          }
        }
        const frozenFor = Math.min(body.root ?? 0, (body.frostPrismUntil ?? 0) - state.time);
        if (frozenFor > 0) {
          const x=body.x, y=body.y-floorOffset(body.x,body.y), height=casterView(body.id)?.roleHeight ?? 70;
          const alpha=Math.min(1,frozenFor*5);
          if(state.time-body.frostPrismAt<(body.frostBubbleSeconds ?? 1.4)) {
            conditionMarks.ellipse(x,y-height*0.48,34,height*0.55).fill({color:0xb8eaff,alpha:0.20}).stroke({color:0xe4fbff,width:2.4,alpha});
          } else {
            conditionMarks.poly([x-29,y-5,x-26,y-height*0.92,x+3,y-height-18,x+28,y-height*0.91,x+32,y-5,x+3,y+4])
              .fill({color:0x83cef2,alpha:0.32*alpha}).stroke({color:0xc7f3ff,width:2,alpha});
            if(body.frostPrismFacets) {
              conditionMarks.poly([x-32,y-4,x-28,y-height*0.86,x+4,y-height-18,x-5,y+4])
                .fill({color:0x81c9ef,alpha:0.64*alpha});
              conditionMarks.poly([x-5,y+4,x+4,y-height-18,x+34,y-height*0.78,x+34,y-5])
                .fill({color:0x377db5,alpha:0.69*alpha});
              conditionMarks.poly([x-28,y-height*0.86,x+4,y-height-18,x+1,y-height*0.52])
                .fill({color:0xe1faff,alpha:0.86*alpha});
            }
            conditionMarks.moveTo(x+3,y-height-18).lineTo(x+7,y-height*0.70).lineTo(x+3,y+4)
              .stroke({color:0xe9fcff,width:2,alpha});
          }
        }
        if (body.encoreLock?.turns > 0) {
          const x = Math.round(body.x), y = Math.round(body.y - floorOffset(body.x,body.y) - (casterView(body.id)?.roleHeight ?? 76) - 15 - rise);
          // A clockwise repeat arrow and one light for each compulsory performance.
          conditionMarks.rect(x-8,y-7,13,3).rect(x+4,y-4,3,6).rect(x-7,y+2,14,3)
            .rect(x-9,y,3,3).rect(x-7,y-2,3,3).fill(0xffda6e);
          for (let i=0; i<body.encoreLock.turns; i++) conditionMarks.rect(x-7+i*6,y+8,4,3).fill(0xfff5c9);
        }
        if (body.tauntTurns > 0) {
          const g = conditionMarks;
          const x = body.x + 36, y = body.y - floorOffset(body.x, body.y) - (casterView(body.id)?.roleHeight ?? 76) - 24 - rise;
          const size = 15 + 4 * Math.sin(elapsed * 8);
          for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
            for (const [width, color] of [[10, 0x652031], [7, 0xffeddd], [5, 0xe32e43]]) {
              g.moveTo(x + dx * size, y + dy * 2)
                .quadraticCurveTo(x + dx * 2, y + dy * 2, x + dx * 2, y + dy * size)
                .stroke({ width, color });
            }
          }
        }
        const muteLeft = body.silencedUntil - state.time;
        if (muteLeft > 0 && muteLeft < 1.12) {
          const x = body.x + 20, y = body.y - (casterView(body.id)?.roleHeight ?? 76) - 7 - rise;
          const alpha = Math.min(1, muteLeft / 0.16);
          g.poly([x-12,y-4,x-7,y-4,x+1,y-10,x+1,y+10,x-7,y+4,x-12,y+4])
            .fill({color:0xf7f0ec,alpha}).stroke({color:0x513c4e,width:2,alpha});
          g.moveTo(x+4,y-6).lineTo(x+13,y+6).moveTo(x+13,y-6).lineTo(x+4,y+6)
            .stroke({color:0xd83441,width:3,alpha});
        }
        if (body.pbVenom && body.poison > 0) {
          const top = body.y - (casterView(body.id)?.roleHeight ?? 62) - rise;
          for (let j=0; j<2; j++) {
            const t = ((state.time-body.pbVenom.since)*1.7+j*0.5)%1;
            const x = Math.round(body.x + (j?6:-4) + 4*Math.sin(t*5));
            const y = Math.round(top+9-t*20);
            const alpha = Math.sin(Math.PI*t);
            g.rect(x-3,y-2,6,4).fill({color:0xa944c8,alpha});
            g.rect(x-1,y-3,3,2).fill({color:0xeea4ff,alpha});
          }
        }
        if (body.specialAttackStage > 0) {
          const top = body.y - (casterView(body.id)?.roleHeight ?? 76) - rise;
          const pulse = Math.sin(elapsed * 7) * 2;
          g.poly([body.x-7,top+3,body.x-8,top-7,body.x-3,top-3,body.x+1,top-15-pulse,
            body.x+4,top-5,body.x+9,top-9,body.x+6,top+2]).fill({color:0x68267c,alpha:0.88});
        }
        // Active Buff Aura ring at feet when atkStage or spdStage > 0
        if ((body.atkStage ?? 0) > 0 || (body.spdStage ?? 0) > 0) {
          const pulse = 0.5 + 0.3 * Math.sin(elapsed * 7);
          g.ellipse(body.x, body.y + 4, 32, 14).stroke({ color: body.gearAura ? 0x60b8f7 : 0xffe066, width: 2.5, alpha: 0.55 + 0.25 * pulse });
        }
        // Telekinetic levitation psychic aura around suspended target
        if ((body.tkHeld ?? 0) > 0 && (body.airZ ?? 0) > 4) {
          const ay = body.y - body.airZ - 20;
          g.circle(body.x, ay, 34).fill({ color: 0xc084fc, alpha: 0.16 }).stroke({ color: 0xe879f9, width: 2.5, alpha: 0.92 });
          g.ellipse(body.x, body.y + 2, 26, 10).stroke({ color: 0xc084fc, width: 2, alpha: 0.72 });
        }
        // Data Decoy Hologram standing slightly ahead of the fighter with its own mini HP sliver
        if (body.decoy && body.decoy.hp > 0) {
          const dx = body.x + (body.facing >= 0 ? 34 : -34), dy = body.y - 20;
          const hpShare = clamp(body.decoy.hp / Math.max(1, body.decoy.maxHp), 0, 1);
          const drawn = decoyDrawn(body === state.player ? "player" : "rival");
          if (!drawn) g.ellipse(dx, dy + 22, 18, 7).fill({ color: 0x38bdf8, alpha: 0.3 });
          if (!drawn) g.circle(dx, dy, 18).fill({ color: 0x6ff7ff, alpha: 0.26 }).stroke({ color: 0xe0f2fe, width: 2.5, alpha: 0.92 });
          g.roundRect(dx - 16, dy - 28, 32, 5, 2).fill({ color: 0x0f172a, alpha: 0.8 });
          g.roundRect(dx - 15, dy - 27, 30 * hpShare, 3, 1.5).fill({ color: 0x38bdf8, alpha: 0.95 });
        }
      }
      // Entry Hazard Crystal Spikes on each side's own end (which end is the player's changes per match).
      const drawHazardSide = (side, layers) => {
        if (!(layers > 0) || elapsed < (hazardVisualDelayUntil[side] ?? 0)) return;
        // A stage's own thorn rows are drawn as a hedge at each side's way in (drawStageThorns); a move's spikes keep their art.
        if (state.relay?.mechanic?.kind === "ENTRY_HAZARD" && !hazardArt[side]) return;
        const playerEast = (grid.map.playerSpawn?.[0] ?? 0) >= (grid.map.rivalSpawn?.[0] ?? grid.map.bossSpawn?.[0] ?? 0);
        const baseX = (side === "player") === playerEast ? worldWidth * 0.74 : worldWidth * 0.26;
        const baseY = worldHeight * 0.5;
        const count = layers * 4;
        for (let i = 0; i < count; i++) {
          const sx = baseX + Math.cos(i * 1.9) * 65, sy = baseY + Math.sin(i * 2.3) * 95;
          const darkFace = side === "player" ? 0x9e2a24 : 0x56288a;
          const brightFace = side === "player" ? 0xff7a66 : 0xd0a8ff;
          g.ellipse?.(sx, sy + 5, 8, 3.5).fill({ color: 0x090b14, alpha: 0.35 });
          g.poly([sx, sy - 11, sx + 8, sy + 4, sx, sy + 6]).fill({ color: darkFace, alpha: 0.92 });
          g.poly([sx, sy - 11, sx, sy + 6, sx - 8, sy + 4]).fill({ color: brightFace, alpha: 0.94 });
          g.circle(sx - 2, sy - 5, 1.6).fill({ color: 0xffffff, alpha: 0.9 });
        }
      };
      for (const field of Object.values(state.toxicSpikes ?? {})) {
        if (!field) continue;
        for (const [i, point] of field.points.entries()) {
          const elapsed = state.time-field.since;
          const settle = clamp((elapsed-i%4*0.025)/0.12,0,1);
          const x=point.x, y=point.y-Math.round((1-settle)*7);
          const top=y-9-(i%3)*2;
          toxicSpikeMarks.poly([x-9,y+3,x-5,y,x-3,top+5,x+1,top,x+3,y-2,x+7,y-6,x+5,y,x+9,y+3,x,y+5]).fill(0x422445);
          toxicSpikeMarks.poly([x-6,y+2,x-2,y-2,x+1,top+2,x+1,y,x+5,y-2,x+2,y+3]).fill(i%3?0xa34cb9:0x8b399e);
          toxicSpikeMarks.rect(x,top+3,2,3).fill(0xd28cda);
          if (elapsed-i%4*0.025<0.11 && settle>0) toxicSpikeMarks.rect(x,top,2,2).fill(0xf8c9ff);
        }
      }
      drawHazardSide("player", state.hazards?.player ?? 0);
      drawHazardSide("rival", state.hazards?.rival ?? 0);
      // Expanding ground shockwaves (purePixelFx already draws volumetric HERO_SHOCKWAVE clouds + 3D spires — zero double wireframe rings!)
      if (!purePixelFx) {
        for (const sw of state.shockwaves ?? []) {
          const p = clamp(sw.t / Math.max(0.01, sw.duration), 0, 1);
          const tint = sw.moveId ? relayLook(sw.moveId, sw.team).tint : 0xffe066;
          g.circle(sw.x, sw.y, sw.radius).stroke({ color: tint, width: Math.max(2, 6 * (1 - p)), alpha: (1 - p) * 0.92 });
          g.circle(sw.x, sw.y, Math.max(8, sw.radius - 10)).stroke({ color: 0xffffff, width: 1.5, alpha: (1 - p) * 0.55 });
        }
      }
      // Owner 2026-12-08: 「把那個兩個訓練師小人也都拿掉」. No tamer figures stand at the field's
      // left and right edges any more, and with them go their cheering arm and the hex wall in front.
    }
    // Precision 0.5 s Guard: PB-Rank hexagonal honeycomb semi-circle shield in front of guarding fighters (incl. Boss fights!).
    for (const body of [self, ...state.rivals.filter((r) => r.active && r.hp > 0)]) {
      if (!((body.guardTimer ?? 0) > 0)) continue;
      const frac = clamp(body.guardTimer / 0.5, 0, 1);
      const cx = body.x, cy = body.y - 24 - flightRise(body.id);
      const foe = body === self ? (state.rivals.find((r) => r.active && r.hp > 0) ?? state.boss) : self;
      const faceDir = foe && Math.abs(foe.x - body.x) > 4 ? (foe.x >= body.x ? 1 : -1) : ((body.facing ?? 1) >= 0 ? 1 : -1);
      drawHoneycombGuardDome(g, cx, cy, 46, faceDir, 0.95, { parry: Boolean(body.guardBlocked), timerFrac: frac, time: state.time ?? 0 });
    }
    if (!statusFx) for (const body of [self, ...state.rivals]) if (body.root > 0) g.ellipse(body.x, body.y, 30, 12).stroke({ width: 4, color: 0xc8f4ff, alpha: 0.9 });
    for (const scan of state.scans) {
      if (scan.telegraph <= 0) continue;
      const p = 1 - scan.telegraph / DATA_ARENA_SCAN.telegraph;
      const ex = scan.x + Math.cos(scan.angle) * DATA_ARENA_SCAN.length, ey = scan.y + Math.sin(scan.angle) * DATA_ARENA_SCAN.length;
      g.moveTo(scan.x, scan.y).lineTo(ex, ey).stroke({ width: 2 + p * 6, color: 0xff2f5a, alpha: 0.35 + 0.4 * p });
      const arc = scan.angle + scan.spin * 0.45;
      arcPath(g, scan.x, scan.y, 220, Math.min(scan.angle, arc), Math.max(scan.angle, arc)).stroke({ width: 4, color: 0xffd0da, alpha: 0.7 });
    }
    // Beacons: capture progress ring.
    for (const beacon of state.beacons) {
      if (!beacon.active) continue;
      if (beacon.captured) { g.circle(beacon.x, beacon.y, DATA_ARENA_BEACON.radius).stroke({ width: 6, color: 0x5affc8, alpha: 0.9 }); continue; }
      g.circle(beacon.x, beacon.y, DATA_ARENA_BEACON.radius).stroke({ width: 4, color: 0x5affc8, alpha: 0.35 + 0.25 * Math.sin(elapsed * 4) });
      if (beacon.progress > 0) arcPath(g, beacon.x, beacon.y, DATA_ARENA_BEACON.radius - 8, -Math.PI / 2, -Math.PI / 2 + beacon.progress * TAU).stroke({ width: 10, color: 0x5affc8, alpha: 0.95 });
      g.circle(beacon.x, beacon.y, 18).fill({ color: 0x5affc8, alpha: 0.6 + 0.3 * Math.sin(elapsed * 6) });
    }
    // Mate revive ring and ride reach hint.
    const mate = state.mate, player = state.player;
    if (mate.state === "DOWNED") {
      g.circle(mate.x, mate.y, 86).stroke({ width: 3, color: 0x8dffb0, alpha: 0.6 });
      if (mate.reviveProgress > 0) arcPath(g, mate.x, mate.y, 78, -Math.PI / 2, -Math.PI / 2 + mate.reviveProgress * TAU).stroke({ width: 8, color: 0x8dffb0 });
    } else if (player.state === "NORMAL" && mate.state === "FOLLOW" && Math.hypot(player.x - mate.x, player.y - mate.y) < 120) {
      g.ellipse(mate.x, mate.y, 44, 18).stroke({ width: 3, color: 0x7fe9ff, alpha: 0.4 + 0.3 * Math.sin(elapsed * 6) });
    }
    if (mate.surgeAim) {
      g.moveTo(mate.x, mate.y).lineTo(mate.surgeAim.x, mate.surgeAim.y).stroke({ width: 4, color: 0x7fe9ff, alpha: 0.6 });
      g.circle(mate.surgeAim.x, mate.surgeAim.y, 40).stroke({ width: 3, color: 0x7fe9ff, alpha: 0.8 });
    }
  }

  function updateIndicators(viewport) {
    if (state.relay?.boss?.rescue || evolutionDark > 0.1) {
      for (const arrow of arrows) arrow.visible = false;
      return;
    }
    let n = 0;
    const margin = 34;
    const minX = margin, maxX = Math.max(minX + 10, viewport.width - margin);
    const minY = margin + 46, maxY = Math.max(minY + 10, viewport.height - margin - 90);
    const cx = viewport.width / 2, cy = viewport.height / 2;
    const pointTo = (x, y, tint, size = 1) => {
      const sx = view.x + x * view.zoom, sy = view.y + y * view.zoom;
      if (sx > minX && sx < maxX && sy > minY && sy < maxY) return;
      const dx = sx - cx, dy = sy - cy;
      const angle = Math.atan2(dy, dx);
      // Ray-box intersection against safe HUD viewport edges so the directional arrow points accurately along the true bearing!
      const tx = Math.abs(dx) > 1e-4 ? (dx > 0 ? (maxX - cx) / dx : (minX - cx) / dx) : Infinity;
      const ty = Math.abs(dy) > 1e-4 ? (dy > 0 ? (maxY - cy) / dy : (minY - cy) / dy) : Infinity;
      const tHit = Math.min(tx, ty, 1);
      const ex = clamp(cx + dx * tHit, minX, maxX), ey = clamp(cy + dy * tHit, minY, maxY);
      const arrow = arrowAt(n++);
      arrow.position.set(ex, ey); arrow.rotation = angle; arrow.tint = tint; arrow.scale.set(size * (0.9 + 0.12 * Math.sin(elapsed * 7)));
    };
    for (const beacon of state.beacons) if (beacon.active && !beacon.captured) pointTo(beacon.x, beacon.y, 0x5affc8);
    for (const core of state.cores) if (!core.out) pointTo(core.x, core.y, 0xff8a2a);
    if (state.boss && state.boss.state !== "DOWN") pointTo(state.boss.x, state.boss.y, 0xff4a6a, 1.3);
    for (const rival of state.rivals) if (rival.active !== false && rival.hp > 0) pointTo(rival.x, rival.y, 0xff4a6a, 1.25);
    for (const orb of state.energyOrbs ?? []) pointTo(orb.x, orb.y, 0xffe066, 0.92);
    const arena = state.relay?.arena;
    if (arena?.phase === "ACTIVE" && !arena.claimed?.[0]) {
      const zTint = ZONE_TINT[arena.kind] ?? 0x6ff7ff;
      for (const zone of arena.zones ?? []) pointTo(zone.x, zone.y, zTint, 0.95);
    }
    if (arena?.superCore?.phase === "ACTIVE" && !arena.superCore.claimed) {
      pointTo(arena.superCore.x, arena.superCore.y, 0xffe066, 1.18);
    }
    if (state.mate.state === "DOWNED") pointTo(state.mate.x, state.mate.y, 0x8dffb0);
    for (; n < arrows.length; n++) arrows[n].visible = false;
  }

  function worldToScreen(x, y) {
    if (!view) return { x: 0, y: 0 };
    return { x: view.x + x * view.zoom, y: view.y + y * view.zoom };
  }
  function screenToWorld(x, y) {
    if (!view) return { x, y };
    return { x: (x - view.x) / view.zoom, y: (y - view.y) / view.zoom };
  }

  let disposed = false;
  let spectatorCamera = false;
  return Object.freeze({
    render,
    handleEvents,
    worldToScreen,
    screenToWorld,
    setControls(boxes, safe = null) { controls=boxes; safeArea=safe; },
    warmBoss(spec) {
      // Render on the existing stage, under LOADING. Upload the hill, actors,
      // PB atlas pages and both graphics passes without stepping the battle.
      render(0,true);
      const renderer=stage.app.renderer;
      const tree=state.rivals[0],partner=state.player;
      const move=spec.moves[spec.phases[0].strings[0][0]];
      const w={...bossWarning(move,tree,partner),windup:move.windup};
      if(w.span) w.windup=w.span;
      bossArt.warmPages();
      playerView.warmFinish(renderer);
      rivalViews.get(tree.id)?.warmFinish(renderer);
      const sprite=playerView.sprite, prior=sprite.filters;
      try {
        if(whiteSilFilter) sprite.filters=[whiteSilFilter];
        renderer.render({container:stage.app.stage});
      } finally { sprite.filters=prior; }
      const samples=[{warning:w,left:.16},{impact:{...w,age:.14}}];
      if(w.shape==='FEET') {
        const first=w.parts[0];
        samples[0]={warning:{...w,clock:first.at-.16},left:w.span-first.at+.16};
        samples[1]={impact:{...w,parts:w.parts.map(p=>({...p,done:true})),clock:w.span,part:1,age:.14}};
      }
      const sweep=Object.values(spec.moves).find(m=>m.shape==='ALL');
      if(sweep) {
        const area={...bossWarning(sweep,tree,partner),windup:sweep.windup};
        samples.push({warning:area,left:.12},{impact:{...area,age:.24}});
      }
      samples.push({action:'DOWN',age:.11},{action:'DOWN',age:.66});
      for (const sample of samples) {
        stagePatchLife.clear();
        bossArt.draw({...sample,phase:1},tree,partner,0,null);
        renderer.render({container:stage.app.stage});
      }
      render(0,true);
      renderer.render({container:stage.app.stage});
    },
    fighterScreenBounds({ includeVitals = false } = {}) {
      const bounds = [];
      if (includeVitals) for (const { rect } of vitals) {
        if (rect) bounds.push({ minX: rect.x, maxX: rect.x+rect.width, minY: rect.y, maxY: rect.y+rect.height });
      }
      for (const actor of [playerView, ...rivalViews.values()]) {
        if (actor.container.visible && actor.sprite.visible && actor.sprite.alpha > 0) {
          bounds.push(actor.sprite.getBounds());
        }
      }
      return bounds;
    },
    floatText,
    /** The word a side has beside the clock now; undefined where words still stand over the fighters. */
    callWord: (side) => callLine ? callLine.read(side, callNow()) : undefined,
    damageNumber,
    setShake(enabled) { camera.setShake(enabled); },
    setAimGuide(guide) { aimGuide = guide; },
    setSpectator(enabled) { spectatorCamera = Boolean(enabled); },
    /** { top, bottom, left, right } in screen px, or null for the default framing. */
    setHudInsets(insets) { hudInsets = insets && (insets.top > 0 || insets.bottom > 0 || insets.left > 0 || insets.right > 0)
      ? Object.freeze({ top: Number(insets.top) || 0, bottom: Number(insets.bottom) || 0, left: Number(insets.left) || 0, right: Number(insets.right) || 0 }) : null; },
    /** Loopback review only (3v3 trial filming): hide every effect layer so poses, contact and knockback can be judged
     *  on their own. Floor, warnings, bodies, lights and numbers stay. */
    setEffectsVisible(on) {
      // The ink-frame cleanup changes visibility during a cast. Keep the QA mask
      // independent so the remainder of a body-only take stays free of effects.
      const visible = Boolean(on);
      for (const layer of [cellFx, groundVfx, dangerMarks, marks, zoneSigils, shotGlow, shots, beams, particles, impactGfx, numberLayer]) {
        layer.renderable = visible;
      }
      if (!visible) impactFlashTimer = 0;
      return visible;
    },
    // Hit-stop stops the whole field (PB timing): the simulation waits while the struck body
    // flashes and the hit effects keep playing on the real clock.
    getTimeScale() {
      if(state.relay?.boss?.action==='DOWN') return hitStop>0 ? 0 : fallRate;
      if(state.relay?.boss?.action==='TRANSFORM') return 1;
      if (state.relay?.performance) return 1;
      return hitStop > 0 && relayMode && !reducedMotion ? 0 : koSlowMo > 0 ? koSlowMoScale : 1;
    },
    retireBoss() { bossEdge.clear(); bossArt?.retire(); },
    getDiagnostics() {
      const sorted = [...fpsWindow].sort((a, b) => a - b);
      const trauma = camera.getTrauma?.() ?? null;
      return { trauma, bossArt:bossArt?.diagnostics(), overheadVitals: vitals.filter(s => s.rect).map(s => ({ side: s.side, ...s.rect })),
        renderer: "CHAMPIONSHIP_SINGLE_PIXI_STAGE", scene: "DATA_ARENA", quality, reducedMotion, hasCreatureArt: playerView.hasArt,
        environment: environmentView?.diagnostics() ?? null,
        storm: state.survival ? { drawn: stormDrawn, arrow: stormArrow.visible } : null,
        koSlowMo,
        spectatorCamera,
        moveAtlas: { ...atlas.diagnostics(),
          shotLayerConflicts: [...shotViews.values()].filter(v => v.atlasDrawn && (v.sprite.visible || v.glow.visible || v.kitDrawn)).length,
          warningLayerConflicts: state.zones.filter(z => warningOwners.get(z) && sigilSprites.has(z)).length },
        fireCells: [...fireSprites.keys()], interactions:interactionView.diagnostics(),elementFx:elementFx?.getDiagnostics() ?? null,originalFx:originalFx?.getDiagnostics() ?? null,hitStop,effectsElapsed:elapsed, flight: { player: flightShown.player, rival: flightShown.rival }, playerAnimation: playerView.diagnostics(),
        rivalAnimations: [...rivalViews.values()].map(view => view.diagnostics()),
        particleAgeTotal:live.reduce((n,p)=>n+p.age,0),scorchSprites:[...decalSprites.values()].filter(d=>d.kind!=="wet").length,
        fireMotion:[...fireSprites].slice(0,8).map(([cell,s])=>({cell,x:s.scale.x,y:s.scale.y,frame:textures.flame.indexOf(s.texture)})),
        playerDrawIndex: objects.children.indexOf(playerView.container),
        particles: live.length, particlePeak, particleCap: cap, fireSprites: fireSprites.size, iceSprites: iceSprites.size,
        groundChunks: chunks.length, groundBakeScale: bakeScale, enemyViews: enemyViews.size, shotViews: shotViews.size, pooledShots: shotPool.length, fans: fans.length,
        frameMsMedian: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null,
        frameMsP95: sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : null,
        ...(MAP.bossCourt ? {safe:view?.safe} : {}), zoom: view?.zoom ?? null, areaFrame, camera: view ? { x: view.centerX, y: view.centerY } : null
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      unmark();
      unsubscribeRestore();
      root.parent?.removeChild(root);
      // Character sprites come from their bundles; destroy display objects only,
      // the bundles' textures are released by their owner (the screen).
      environment?.detach?.();
      for (const {texture} of outskirts) texture.destroy(false);
      // The effect owners bake their own textures (Texture.from(canvas) keeps each canvas and
      // its GPU texture in Pixi's global cache until destroyed): release them on every leave,
      // not only when construction rolls back, or each match leaves hundreds behind.
      for (const release of [() => environmentView?.dispose?.(), () => field?.dispose(), () => atlas.dispose(), () => bossArt?.dispose(), () => elementFx?.dispose(), () => originalFx?.dispose(), () => ownShows?.dispose(), () => statusFx?.dispose(), () => burstShell.dispose()]) {
        try { release(); } catch (error) { console.error("DATA_ARENA_SCENE_CLEANUP_FAILED", error); }
      }
      destroyGradeAuras();
      root.destroy({ children: true, texture: false, textureSource: false });
      starLights.dispose();
      resetMoveShows(); // it asks this scene who sits where
      for (const sprite of [...pool, ...cellPool]) if (!sprite.destroyed) sprite.destroy();
      for (const entry of [...shotPool, ...enemyPool]) for (const part of Object.values(entry)) if (part?.destroy && !part.destroyed) part.destroy();
      for (const chunk of chunks) chunk.texture.destroy(true);
      for (const value of sigilSheets.values()) for (const sheet of [value?.body, value?.light]) for (const texture of sheet?.textures ?? []) texture.destroy(true);
      sigilSheets.clear(); sigilSprites.clear();
      for (const tex of wallTexCache.values()) tex?.destroy?.(true);
      wallTexCache.clear();
      ground.destroy();
      textures.destroy();
      live.length = 0; pool.length = 0; cellPool.length = 0; fans.length = 0; skidMarks.length = 0; debris3D.length = 0;
    }
  });
  } catch (error) {
    for (const release of rollback.reverse()) {
      try { release(); } catch (cleanupError) { console.error("DATA_ARENA_SCENE_CLEANUP_FAILED", cleanupError); }
    }
    throw error;
  }
}
