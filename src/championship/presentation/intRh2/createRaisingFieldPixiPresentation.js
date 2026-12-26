import { EMOTE_ICONS, drawRanchPixels, drawRanchCrest, drawRanchCount, anchorPartnerSignal } from './ranchPixelIndicators.js';
import {createCareImageTextureScope} from './careImageTextureScope.js';
import {createRaisingAppearanceFrames} from './raisingAppearanceFrame.js';
import { getReviewedRaisingContactShadow } from './raisingContactShadow.js';
import { getRaisingFootprintShadow } from './raisingFootprintShadow.js';
import { stepFacingTurn, ranchTravelFlip } from '../grounding/facingTurn.js';
import {createPixiAssetScope} from '../pixiCharacterRuntimeBundle.js';
import {isOriginalRuntimeLocation} from '../originalRuntimeLocation.js';
import publicCare from '../../../../assets/production/public-runtime/raising-care.v1.json' with {type:'json'};
import ranchFood from '../../../data/championship/ranch-food-cells.v1.json' with {type:'json'};
import {careGroundEllipse,drawCareGroundShadow} from './raisingCareGround.js';
import {foodPicture,foodContact,drawPantryFly,drawBite,drawSweepDust,drawCareSuccess,removedWaste,sweepIntoPan,dropScale} from './ranchCareMotion.js';
// INT-RH2 Raising field -- a scene on the single Championship Pixi stage.
//
// VS1 created its own Application here. VS2 needs a second playable field, and
// the product is allowed exactly one Pixi bootstrap, so the Application moved to
// championshipPixiStage.js and this module became a scene on it. The rendered
// result is unchanged; what changed is who owns the canvas.
//
// The scene may hold transient pointer and animation state, but never cage
// assignment, save data, gameplay values, routing, or another runtime store.

import { isNativeRanchLayout } from "../../cage/ranchExpansion.js";
import { getRaisingNativePixelScale, getRaisingNativeActorGeometry, raisingOriginalBodyScale, raisingOriginalBodyOffset, getRaisingEggContactShadow } from "./raisingNativeSizing.js";
import { applyNativeCharacterCellGeometry } from '../nativeHuntCharacterAction.js';
import {loadEvolutionGlyphArt, createEvolutionGlyphBand} from '../evolutionGlyphArt.js';
import {EVOLUTION_TEXT_ROWS, EVOLUTION_WRITING_COLOR, evolutionWritingY} from '../../text/evolutionPresentationText.js';
import { BATTLE_CHARACTER_PROFILES } from "../../../data/championship/battleCharacterProfiles.js";
import { createNativeCharacterAnimationTimeline } from "../characterAnimationTimeline.js";
import { prefersReducedMotion, uiZoom as pageZoom } from '../presentationPreferences.js';
import { uiText } from '../../text/uiText.js';
import {bindRaisingZoomInput} from './raisingZoomInput.js';
import {createBattleBurstShell,BATTLE_BURST_SHELL_CLOSED_FRAME} from '../vs5/battleBurstShell.js';
import { getCageDefinitionByModuleId } from '../../cage/productCageCatalog.js';
import {RANCH_CAGE_PROP_ROUTINE,ranchCagePropTapSound} from '../../raising/ranchCagePropUse.js';
import {COCOON_RULES} from '../../contracts/productAwakeningOverdrive.js';
import {BATTLE_BURST_WRAP_FRAMES,BATTLE_BURST_CHAIN_FRAMES} from '../../battle/battleBurst.js';
import {zoomRaisingCamera} from './raisingFieldViewport.js';
import { initialRaisingReferenceViewport, sampleRaisingReferenceViewport, desktopRaisingViewportWidth, centerRaisingNativeY, raisingFieldViewport, resizeRaisingCamera, raisingRegionBounds, raisingNativeToScreen, raisingScreenToNative, wrapRaisingCamera, raisingCarryEdgeScroll, raisingFoldBand } from "./raisingFieldViewport.js";

const DRAG_THRESHOLD_PX = 6;

function assertDependencies(stage, source) {
  if (!stage || !stage.PIXI || !stage.app || typeof stage.createSceneRoot !== "function"
    || typeof stage.onResize !== "function" || typeof stage.attach !== "function") {
    throw new TypeError("INT-RH2 requires the Championship Pixi stage");
  }
  if (!source || typeof source.getFrame !== "function" || typeof source.subscribe !== "function"
    || typeof source.intents?.selectCreature !== "function"
    || typeof source.intents?.relocateCreature !== "function") {
    throw new TypeError("INT-RH2 requires the Raising presentation source");
  }
}

function fallbackCreature(PIXI) {
  const graphic = new PIXI.Graphics()
    .ellipse(0, -10, 34, 26).fill(0x72809c).stroke({ color: 0x252d43, width: 3 })
    .circle(22, -30, 17).fill(0x72809c).stroke({ color: 0x252d43, width: 3 })
    .poly([11, -42, 18, -61, 28, -40]).fill(0xdce4ef).stroke({ color: 0x252d43, width: 2 })
    .circle(27, -32, 3).fill(0x101727);
  graphic.label = "original-created neutral resident fallback";
  return graphic;
}

async function parseGridSheet(PIXI, spec, cachePrefix) {
  const texture = await PIXI.Assets.load(spec.sheet);
  const width = Number(texture.source?.width ?? texture.width);
  const height = Number(texture.source?.height ?? texture.height);
  const frameWidth = width / spec.columns;
  const frameHeight = height / spec.rows;
  if (!Number.isInteger(frameWidth) || !Number.isInteger(frameHeight)) {
    throw new Error(`CHAMPIONSHIP_SPRITESHEET_GRID_INVALID: ${spec.sheet}`);
  }
  const frames = {};
  const animation = [];
  for (let index = 0; index < spec.frames; index += 1) {
    const name = `frame-${String(index).padStart(2, "0")}`;
    frames[name] = {
      frame: {
        x: (index % spec.columns) * frameWidth,
        y: Math.floor(index / spec.columns) * frameHeight,
        w: frameWidth,
        h: frameHeight
      },
      sourceSize: { w: frameWidth, h: frameHeight },
      spriteSourceSize: { x: 0, y: 0, w: frameWidth, h: frameHeight },
      anchor: { x: 0.5, y: 1 }
    };
    animation.push(name);
  }
  const sheet = new PIXI.Spritesheet({
    texture,
    data: {
      frames,
      animations: { sequence: animation },
      meta: { image: spec.sheet, size: { w: width, h: height }, scale: "1" }
    },
    cachePrefix
  });
  await sheet.parse();
  return { sheet, textures: sheet.animations.sequence };
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

/**
 * Mount the Raising field scene onto the single Championship Pixi stage.
 *
 * The caller owns DOM screen UI and has already attached the stage to a field
 * host inside it. This module owns only its own scene and returns a small
 * presentation port.
 */
export async function mountRaisingFieldPixiPresentation({
  stage,
  source,
  responsiveLayout = false,
  getLayoutSample = () => null,
  getClearBand = () => null,
  onFallback = () => {},
  fieldArt = null,
  characterBundle = null,
  feedbackArt = null,
  signal = null,
  getSelectedTool = () => null,
  // FIRST_EGG_20261222: whether the goal line is counting taps on the egg right now.
  isHatchGoal = () => false,
  onTrainingFrame = () => {},
  // AUTO_CARE_3D_20261103: each running machine's countdown tag and recent machine events, in screen px.
  onCageBadgeFrame = () => {},
  onActorFrame = null,
  onResidentAssetState = () => {},
  // Locked expansion bays (2026-10-12): where they show on screen, and a tap
  // on them. Both are presentation hooks; the caller owns the DOM and dialog.
  onExpansionPreview = null,
  onExpansionPreviewOpen = null,
  reducedMotion = prefersReducedMotion()
}) {
  assertDependencies(stage, source);
  const { app } = stage;
  const lifetime = new AbortController();
  const abort = () => lifetime.abort(signal?.reason);
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) abort();
  const PIXI = createPixiAssetScope(stage.PIXI, globalThis.location?.href, { signal: lifetime.signal });
  const careImageTextures=createCareImageTextureScope(stage.PIXI,{signal:lifetime.signal});
  if (fieldArt !== null && (!fieldArt.displayObject || typeof fieldArt.update !== "function"
    || typeof fieldArt.dispose !== "function" || typeof fieldArt.getDiagnostics !== "function")) {
    throw new TypeError("The Raising field art binding must be a loaded runtime map-art field");
  }

  // Care pixels communicate tool placement. Finish this required load before
  // attaching a scene; cancellation can never leave a half-mounted scene root.
  let careArt;
  try {
    careArt = fieldArt?.field?.presentationMode === 'NATIVE_RANCH' ? await loadCareArt() : new Map();
    lifetime.signal.throwIfAborted();
  } catch (error) {
    lifetime.abort(error); signal?.removeEventListener('abort', abort); throw error;
  }
  let disposed = false;
  const scene = stage.createSceneRoot("INT-RH2 Raising field");
  const unmarkScene = stage.markScene("cm-raising-pixi-canvas");
  const backgroundLayer = new PIXI.Container({ label: "background" });
  const productionArtLayer = new PIXI.Container({ label: "bounded production cage art" });
  const terrainLayer = new PIXI.Container({ label: "terrain" });
  const propLayer = new PIXI.Container({ label: "props" });
  const actorLayer = new PIXI.Container({ label: "actors" });
  const foregroundLayer = new PIXI.Container({ label: "foreground occlusion" });
  const fxLayer = new PIXI.Container({ label: "fx and lighting" });
  actorLayer.sortableChildren = true;
  scene.addChild(backgroundLayer, productionArtLayer, terrainLayer, propLayer, actorLayer, foregroundLayer, fxLayer);
  if (fieldArt) productionArtLayer.addChild(fieldArt.displayObject);
  fieldArt?.foreground?.attach(actorLayer);

  const backdrop = new PIXI.Graphics();
  backgroundLayer.addChild(backdrop);
  const cageGraphics = new Map();
  const actors = new Map();
  // Story theater (OWNER_APPROVED_ADAPTATION 2026-10-28): presentation-only
  // puppets over the native actor frame. A puppet overrides the drawn sequence,
  // facing and a position offset while a cutscene plays; the simulation frame
  // underneath is untouched and the clock is paused by the caller.
  const storyPuppets = new Map();
  const appearanceFrames=createRaisingAppearanceFrames(BATTLE_CHARACTER_PROFILES);
  const STORY_PUPPET_SEQUENCES = Object.freeze({ idle: 0, walk: 2, attack: 7, hit: 26, hop: 0, face: 0, sleep: 13 });
  const NATIVE_TICK_MS = 560190 / 33513982 * 1000;
  function actorFrameFor(creatureId) {
    const resident=source.getFrame().residents.find(r=>r.creatureId===creatureId);
    const native = appearanceFrames.read(creatureId,source.getActorFrame?.(creatureId),resident,actors.get(creatureId));
    const puppet = storyPuppets.get(creatureId);
    if (!puppet || !native) return native;
    const snap = puppet.timeline?.getSnapshot() ?? null;
    const offset = puppet.offsetQ12;
    return {
      ...native,
      ...(snap ? { sequenceId: snap.sequenceId, frameIndex: snap.frameIndex, cell: snap.cell, texture: snap.texture, elapsedQ12: snap.elapsedQ12, active: snap.active, playMode: snap.playMode, nativeFrame: snap.frameIndex } : {}),
      flipBits: puppet.flipBits ?? native.flipBits,
      positionQ12: native.positionQ12 ? [native.positionQ12[0] + offset[0], native.positionQ12[1] + offset[1], (native.positionQ12[2] ?? 0) + offset[2]] : native.positionQ12,
      state: 1, feedback: null, statusFeedback: null, recoveryStars: null, treatment: null, training: null, visitingPassage: null
    };
  }
  function stepStoryPuppets(deltaMS) {
    if (!storyPuppets.size) return;
    const ticks = Math.max(0, Math.min(8, deltaMS / NATIVE_TICK_MS));
    for (const puppet of storyPuppets.values()) {
      puppet.elapsed += deltaMS;
      if (puppet.timeline && !reducedMotion) puppet.timeline.advanceNative(Math.round(ticks * 4096));
      if (puppet.move) {
        const t = puppet.move.duration > 0 ? Math.min(1, puppet.elapsed / puppet.move.duration) : 1;
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        puppet.offsetQ12[0] = Math.round(puppet.move.fromX + (puppet.move.toX - puppet.move.fromX) * ease);
        if (t >= 1) { puppet.move = null; if (puppet.after) { puppet.after(); } }
      }
      if (puppet.hop) {
        const t = Math.min(1, puppet.elapsed / puppet.hop.duration);
        puppet.offsetQ12[2] = reducedMotion ? 0 : Math.round(Math.sin(Math.PI * Math.min(1, (t * puppet.hop.count) % 1)) * puppet.hop.height * 4096);
        if (t >= 1) { puppet.hop = null; puppet.offsetQ12[2] = 0; }
      }
    }
  }
  function puppetTimeline(entry, action) {
    const profile = BATTLE_CHARACTER_PROFILES[entry.entityId];
    const wanted = STORY_PUPPET_SEQUENCES[action] ?? 0;
    const sequence = profile?.sequences.find(s => s.id === wanted) ?? profile?.sequences.find(s => s.id === 0) ?? null;
    if (!sequence) return null;
    try { return createNativeCharacterAnimationTimeline({ ...sequence, frames: sequence.frames.map(f => ({ ...f, texture: `cell:${f.cell}` })) }); }
    catch { return null; }
  }
  const foodGraphics = new Map();
  const wasteGraphics = new Map();
  let wasteSampled = false;
  const evolutionGlow=new PIXI.Graphics();evolutionGlow.eventMode='none';fxLayer.addChild(evolutionGlow);
  const emoteLayer=new PIXI.Container({label:'partner emotes'});emoteLayer.eventMode='none';fxLayer.addChild(emoteLayer);
  // Awakening raising (OWNER_APPROVED_ADAPTATION 2026-11-02): a partner close to learning a form wears a hex crest
  // over its head (lit from 80 %, flashing when ready). Tapping a ready partner or its crest plays the first
  // awakening here: the battle's hex shell wraps it and blows open, and the learned form stands in its place
  // (through its tier-1 form for a tier-2 form); the DOM shell then shows the learned card (cm-awakening).
  // Tactile cocoon (AWAKENING_OVERDRIVE_20261109): the closed shell waits for the player's three taps (the DOM key
  // sends cm-cocoon-tap; each crack is announced as cm-cocoon), and finishes by itself after 4 s without a tap.
  const crestLayer=new PIXI.Container({label:'awakening crests'});crestLayer.eventMode='passive';fxLayer.addChild(crestLayer);
  const awakeningShell=createBattleBurstShell({PIXI:stage.PIXI,layer:fxLayer,backLayer:actorLayer,reducedMotion});
  const crests=new Map(),ceremonies=new Map();
  const awakeningSpecies=index=>`championship:creature:species-${String(index).padStart(3,'0')}`;
  // While its ceremony runs, a partner keeps the 成熟期 (then its tier-1 form) on screen until the form is revealed.
  function shownResident(resident){
    const c=ceremonies.get(resident.creatureId);
    if(!c||c.revealed)return resident;
    const speciesId=c.showVia&&c.via?c.via:c.held;
    return speciesId===resident.speciesId?resident:{...resident,speciesId};
  }
  function startAwakening(creatureId){
    if(ceremonies.has(creatureId)||typeof source.intents.awaken!=='function')return false;
    const resident=source.getFrame().residents.find(r=>r.creatureId===creatureId);
    if(!resident?.awakening?.ready)return false;
    const ceremony={frame:0,held:resident.speciesId,pending:true,revealed:false,showVia:false,cocoon:null};
    ceremonies.set(creatureId,ceremony);
    const result=source.intents.awaken(creatureId);
    if(!result?.ok){ceremonies.delete(creatureId);sync(source.getFrame(),{force:true});return false;}
    const via=Number.isInteger(result.via)?awakeningSpecies(result.via):null;
    Object.assign(ceremony,{pending:false,form:awakeningSpecies(result.form),via,tier:result.tier,color:result.bloodline?.color??null,
      wrapFrames:BATTLE_BURST_WRAP_FRAMES+(via?BATTLE_BURST_CHAIN_FRAMES:0),result});
    // The forms' art loads while the shell closes, so the reveal draws at once.
    for(const id of [via,ceremony.form].filter(Boolean))Promise.resolve(characterBundle?.ensureSpecies?.(id)).catch(()=>{});
    return true;
  }
  function drawAwakeningCrests(covered){
    const now=performance.now(),live=new Set();
    for(const resident of source.getFrame().residents){
      const sign=resident.awakening,entry=actors.get(resident.creatureId);
      if(!sign?.glow||!entry||covered||!entry.root.visible||ceremonies.has(resident.creatureId))continue;
      live.add(resident.creatureId);
      let g=crests.get(resident.creatureId);
      if(!g){
        const id=resident.creatureId;
        g=new PIXI.Graphics();g.label='awakening crest';g.eventMode='static';g.cursor='pointer';g.hitArea=new PIXI.Circle(0,0,22);
        g.on('pointertap',event=>{event.stopPropagation();startAwakening(id);});crestLayer.addChild(g);crests.set(id,g);
      }
      const visible=entry.visibleGeometry,up=(entry.visualLift??0)+(entry.hopLift??0),head=entry.root.toGlobal({x:visible?visible.x+visible.width/2:0,y:(visible?visible.y:-90)-up});
      const ready = sign.ready;
      const local = crestLayer.toLocal(head);
      g.position.set(local.x, local.y - (ready ? 16 : 12));
      const progress = ready ? 'ready' : sign.percent;
      if (g.crestProgress !== progress) {
        g.crestProgress = progress;
        g.clear();
        drawRanchCrest(g, ready, sign.percent);
      }
      g.alpha = ready && !reducedMotion && !prefersReducedMotion() ? .88 + .12*Math.sin(now/110) : 1;
    }
    for(const [id,g] of crests)if(!live.has(id)){g.destroy();crests.delete(id);}
  }
  const cocoonEvent=(id,c,state)=>app.canvas?.dispatchEvent(new CustomEvent('cm-cocoon',{bubbles:true,
    detail:{state,creatureId:id,crack:c.cocoon?.crack??0,taps:COCOON_RULES.taps,tier:c.tier,color:c.color,form:c.result?.form??null}}));
  function crackCocoon(id,c,auto=false){
    const cocoon=c?.cocoon;if(!cocoon||cocoon.crack>=COCOON_RULES.taps)return false;
    cocoon.crack+=1;cocoon.frame=0;cocoon.at=performance.now();cocoon.auto=cocoon.auto||auto;
    if(cocoon.crack>=COCOON_RULES.taps){c.frame=BATTLE_BURST_WRAP_FRAMES-9;cocoonEvent(id,c,'SHATTER');}
    else cocoonEvent(id,c,'CRACK');
    return true;
  }
  /** One tap on the cocoon key: cracks the oldest waiting cocoon. */
  function tapCocoon(){for(const [id,c] of ceremonies)if(c.cocoon&&c.cocoon.crack<COCOON_RULES.taps)return crackCocoon(id,c);return false;}
  const onCocoonTap=()=>{tapCocoon();};
  app.canvas?.addEventListener('cm-cocoon-tap',onCocoonTap);
  function stepAwakeningCeremonies(){
    for(const [id,c] of ceremonies){
      if(c.pending)continue;
      // The shell closes, then holds as a cocoon until it is cracked open.
      if(!c.cocoon&&c.frame>=BATTLE_BURST_SHELL_CLOSED_FRAME){c.cocoon={crack:0,frame:0,at:performance.now(),auto:false};cocoonEvent(id,c,'OPEN');}
      const cocoon=c.cocoon;
      if(cocoon&&cocoon.crack<COCOON_RULES.taps){
        cocoon.frame+=1;
        const idle=performance.now()-cocoon.at;
        if(idle>=(cocoon.auto?COCOON_RULES.autoStepMs:COCOON_RULES.idleAutoMs))crackCocoon(id,c,true);
      } else c.frame+=1;
      if(c.via&&!c.showVia&&c.frame>=BATTLE_BURST_WRAP_FRAMES-9){c.showVia=true;sync(source.getFrame(),{force:true});}
      if(!c.revealed&&c.frame>=c.wrapFrames){
        c.revealed=true;sync(source.getFrame(),{force:true});
        app.canvas?.dispatchEvent(new CustomEvent('cm-awakening',{bubbles:true,detail:{...c.result}}));
      }
      const entry=actors.get(id),visible=entry?.visibleGeometry,up=(entry?.visualLift??0)+(entry?.hopLift??0);
      if(entry){
        const a=fxLayer.toLocal(entry.root.toGlobal({x:visible?visible.x:-30,y:(visible?visible.y:-90)-up}));
        const b=fxLayer.toLocal(entry.root.toGlobal({x:visible?visible.x+visible.width:30,y:(visible?visible.y+visible.height:0)-up}));
        const burst=cocoon&&cocoon.crack<COCOON_RULES.taps?{phase:'COCOON',tier:c.tier,crack:cocoon.crack,crackFrame:cocoon.frame}
          :c.frame<c.wrapFrames?{phase:'WRAP',tier:c.tier,wrapFrame:c.frame,wrapFrames:c.wrapFrames}
          :{phase:'BURST',tier:c.tier,phaseFrame:c.frame-c.wrapFrames};
        // The far half of the tier-2 rings sits just behind the partner (actorLayer shares fxLayer's coordinates).
        awakeningShell.update(id,{x:(a.x+b.x)/2,y:(a.y+b.y)/2,width:Math.abs(b.x-a.x),height:Math.abs(b.y-a.y),zIndex:1e6,backZIndex:entry.root.zIndex-0.5,burst,color:c.color});
      }
      if(c.frame>c.wrapFrames+40){awakeningShell.retire(id);ceremonies.delete(id);}
    }
  }
  let partnerEventSeq=null;
  const evolutionBackdrop=new PIXI.Graphics();evolutionBackdrop.eventMode='none';scene.addChildAt(evolutionBackdrop,4);
  const evolutionWriting=new PIXI.Container();evolutionWriting.eventMode='none';scene.addChildAt(evolutionWriting,5);
  const evolutionWords=EVOLUTION_TEXT_ROWS.map(({text,row})=>{
    const word=new PIXI.Text({text,style:{
      fontFamily:'Tahoma, "Noto Sans Thai", Thonburi, "Yu Gothic", "Hiragino Sans", "Noto Sans JP", sans-serif',
      fontSize:16+(row%3)*4,fontWeight:'bold',fill:EVOLUTION_WRITING_COLOR
    }});
    word.eventMode='none';evolutionWriting.addChild(word);return word;
  });
  let evolutionGlyphArt = null, evolutionGlyphBand = null, evolutionGlyphLoad = null;
  function ensureEvolutionGlyphs() {
    if (evolutionGlyphLoad) return;
    // First evolution only: no glyph pixels are fetched at boot or Home entry.
    evolutionGlyphLoad = loadEvolutionGlyphArt(PIXI).then(art => {
      if (disposed || lifetime.signal.aborted) { void art.dispose(); return; }
      evolutionGlyphArt = art;
      evolutionGlyphBand = createEvolutionGlyphBand(PIXI, art);
      evolutionWriting.addChild(evolutionGlyphBand.container);
    }).catch(error => { if (!disposed && !lifetime.signal.aborted) onFallback(error); });
  }
  // Reuse this presenter's existing authored vector ring/particles and the
  // original glyph band. Private reference decorations are not a public input.
  const silhouette=new PIXI.ColorMatrixFilter();silhouette.matrix=[0,0,0,0,1,0,0,0,0,1,0,0,0,0,1,0,0,0,1,0];
  let evolutionCamera=null;
  // Only the held broom uses the shared UI sheet. Food and droppings have
  // separate field-only cells, all anchored at the native floor point.
  async function loadCareArt() {
    const art=new Map();
    const local=isOriginalRuntimeLocation();
    if(!local)return art;
    await Promise.all([...publicCare.cells.filter(c=>c.role==='broom'),...ranchFood.cells,...ranchFood.scenery].map(async cell=>art.set(`${cell.role}-${cell.pose}`,{
      texture:await careImageTextures.load(new URL('../../../../'+cell.src,import.meta.url).href),
      width:cell.nativeWidth,height:cell.nativeHeight,
      anchorX:cell.nativeAnchorX/cell.nativeWidth,anchorY:cell.nativeAnchorY/cell.nativeHeight})));
    return art;
  }
  const toolPreview = careArt.size ? new PIXI.Container() : null;
  // One reusable visual handoff. The removed record is never kept in the scene.
  const swept = toolPreview && new PIXI.Sprite();
  const broom = toolPreview && new PIXI.Sprite();
  if(toolPreview){
    toolPreview.eventMode='none';toolPreview.visible=false;
    toolPreview.label='Clean broom and dustpan';
    toolPreview.addChild(swept,broom);
    fxLayer.addChild(toolPreview);
  }
  // All accents share the scene lifespan and clamp of the existing ticker.
  const careFx=new PIXI.Graphics();
  careFx.eventMode='none';careFx.label='Care accents';
  fxLayer.addChild(careFx);
  // Retain the original two-phase clock for the sweep, waste and spoilage.
  const NATIVE_POSE_MS=18*560190/33513982*1000;
  const placeCare=(sprite,art)=>{sprite.texture=art.texture;sprite.anchor.set(art.anchorX,art.anchorY);};
  let pointerPreview=null,cleanFeedback=null,careElapsed=0;
  const carePose=()=>reducedMotion?0:Math.floor(careElapsed/NATIVE_POSE_MS)%2;
  const sheets = new Set();
  let latestFrame = null;
  let latestRevision = -1, latestLooks = '';
  let drag = null;
  let cameraX = 0;
  // Screen-pixel vertical translation. A fitting board has signed bounded
  // travel; a
  // folded ring (expansion annex below the board) scrolls over both bands.
  let cameraY = 0;
  let zoom = 1;
  // Every placement on this scene reads the frame through this one view, so
  // the vertical scroll moves art, residents, shadows and input together.
  let raisingReference = null;
  const view = Object.freeze({
    get width() { return app.screen.width; },
    get height() { return app.screen.height; },
    get desktopRaising() { return globalThis.document?.body?.hasAttribute('data-desktop-raising')??false; },
    get scrollY() { return cameraY; },
    get zoom() { return zoom; },
    get referenceViewport() { return raisingReference?.reference; }
  });
  // The shared stage updates app.screen BEFORE notifying scenes. Keep plain
  // dimensions from the previous useful layout; retaining `view` itself would
  // retain its live getters and lose the pre-rotation world focal point.
  let cameraViewport = null;
  const scrollMinY = () => (fieldArt?.field ? raisingFieldViewport(fieldArt.field, view).scrollMinY ?? 0 : 0);
  const scrollMaxY = () => (fieldArt?.field ? raisingFieldViewport(fieldArt.field, view).scrollMaxY ?? 0 : 0);
  // World x of a native x within its band: a folded ring (expansion prototype)
  // shows its annex as a second band, and the shared camera is band-local.
  const bandWorldX = (field, nativeX) => field?.fold ? raisingFoldBand(field, nativeX * field.nativePixelWorldScale).x
    : nativeX * field.nativePixelWorldScale;
  let cameraDrag = null;
  let tutorialViewKey=null,tutorialCameraOffset=0;
  const tutorialTargets=new PIXI.Graphics();tutorialTargets.eventMode="none";scene.addChild(tutorialTargets);
  if (fieldArt?.field?.presentationMode === 'NATIVE_RANCH') {
    // Ranch art is layered above the backdrop. Ground input belongs to the
    // scene so a decorative tile cannot swallow a tap or a camera swipe.
    scene.eventMode = 'static';
    backdrop.cursor = 'grab';
    scene.on('pointerdown', event => {
      if(source.getLifecycleFrame?.()?.day||source.getLifecycleFrame?.()?.evolution)return;
      if (drag || zoomInput?.isActive()) return;
      event.stopPropagation();
      cameraDrag = {pointerId:event.pointerId,startX:event.global.x,startY:event.global.y,origin:cameraX,originY:cameraY,tool:getSelectedTool(),moved:false,tutorialCheckpoint:source.getFrame().tutorial?.checkpoint??null};
      pointerPreview={x:event.global.x,y:event.global.y,touch:event.pointerType==='touch',held:true};
      backdrop.cursor = 'grabbing';
    });
  }
  let assetFailures = 0;
  if (characterBundle !== null && (typeof characterBundle.createActor !== "function"
    || typeof characterBundle.dispose !== "function" || typeof characterBundle.getDiagnostics !== "function")) {
    throw new TypeError("INT-RH2 character art must be an injected runtime bundle");
  }

  function cageBounds(cage) {
    const fit = raisingFieldViewport(fieldArt?.field, view, 12, cameraX);
    // Native ranch startup keeps the existing resident interaction lanes in
    // Waiting Room. It does not infer training-module membership or collision.
    const room = fieldArt?.field?.residentViewport;
    const scaleY = fit.scaleY ?? fit.scale;
    const bounds = room ? {x:fit.x+room.x*fit.scale, y:fit.y+room.y*scaleY,
      width:room.width*fit.scale,height:room.height*scaleY} : fit;
    return raisingRegionBounds(cage.region, bounds);
  }

  // Fit one licensed field into the Pixi host. The two habitat regions stay
  // product-authored drop targets on top; they are not original ranch slots.
  function layoutFieldArt() {
    if (!fieldArt) {
      productionArtLayer.visible = false;
      return;
    }
    const bounds = raisingFieldViewport(fieldArt.field, view, 12, cameraX);
    productionArtLayer.visible = true;
    productionArtLayer.scale.set(bounds.scale);
    productionArtLayer.position.set(bounds.x, bounds.y);
    fieldArt.foreground?.syncViewport(bounds);
    syncExpansionPreview(bounds);
  }

  // The on-screen part of the locked expansion bays, for the caller's call to
  // action. The band repeats with the ring, so the copy nearest the middle of
  // the frame is the one reported. Reported only when it changes.
  let expansionPreviewKey = null;
  function expansionPreviewRect(bounds) {
    const preview = fieldArt?.field?.expansionPreview;
    if (!preview || !(bounds?.scale > 0)) return null;
    const scale = bounds.scale, scaleY = bounds.scaleY ?? scale, wrap = fieldArt.field.wrapWidthPx;
    let left = bounds.x;
    if (wrap > 0) left += Math.round((app.screen.width / 2 - (left + preview.widthPx * scale / 2)) / (wrap * scale)) * wrap * scale;
    const rect = { left, right: left + preview.widthPx * scale,
      top: bounds.y + (preview.bandOffsetPx - preview.capPx) * scaleY,
      bottom: bounds.y + (preview.bandOffsetPx + preview.contentHeightPx) * scaleY };
    const visible = { left: Math.max(0, rect.left), right: Math.min(app.screen.width, rect.right),
      top: Math.max(0, rect.top), bottom: Math.min(app.screen.height, rect.bottom) };
    // A band as long as the ring tiles seamlessly with its repeats: what shows
    // is all of them together, not the one copy nearest the middle.
    if (wrap > 0 && preview.widthPx >= wrap) for (const shift of [-wrap * scale, wrap * scale]) {
      const from = Math.max(0, rect.left + shift), to = Math.min(app.screen.width, rect.right + shift);
      if (to > from) { visible.left = Math.min(visible.left, from); visible.right = Math.max(visible.right, to); }
    }
    return visible.right - visible.left > 0 && visible.bottom - visible.top > 0 ? { band: rect, visible } : null;
  }
  function syncExpansionPreview(bounds) {
    if (typeof onExpansionPreview !== 'function') return;
    const rect = expansionPreviewRect(bounds);
    const key = rect ? [rect.visible.left, rect.visible.top, rect.visible.right, rect.visible.bottom, rect.band.top].map(Math.round).join(',') : '';
    if (key === expansionPreviewKey) return;
    expansionPreviewKey = key;
    onExpansionPreview(rect);
  }

  function drawField(frame) {
    // Owner direction 2026-09-12 returns the interface to the original's
    // language, and the space around the ranch belongs to that language rather
    // than to a pale filler. The stage is transparent (backgroundAlpha 0), so
    // painting nothing here lets the framed hex ground behind the canvas read
    // through, and the ranch reads as a platform in the digital world -- which
    // is what it is -- instead of a plate dropped on a blank sheet.
    // This is presentation paint only; cage geometry and actor transforms stay
    // separate.
    backdrop.clear();
    if (!fieldArt) {
      // Art missing is the one case that still needs its own ground, and it
      // takes the same deep blue rather than a light one.
      backdrop
        .rect(0, 0, app.screen.width, app.screen.height).fill(0x0b3bbe)
        .circle(app.screen.width * 0.22, app.screen.height * 0.12, app.screen.width * 0.46)
        .fill({ color: 0x18d5ff, alpha: 0.18 });
    }
    layoutFieldArt();

    const liveCages = new Set(frame.cages.map((cage) => cage.cageId));
    for (const [cageId, graphic] of cageGraphics) {
      if (liveCages.has(cageId)) continue;
      terrainLayer.removeChild(graphic);
      graphic.destroy();
      cageGraphics.delete(cageId);
    }
    frame.cages.forEach((cage, index) => {
      let graphic = cageGraphics.get(cage.cageId);
      if (!graphic) {
        graphic = new PIXI.Graphics();
        graphic.label = cage.name;
        terrainLayer.addChild(graphic);
        cageGraphics.set(cage.cageId, graphic);
      }
      // These regions belong to the legacy interaction prototype, not Cage
      // artwork. Keep them out of the loaded ranch's visible presentation.
      graphic.clear();
      graphic.visible = !fieldArt;
      if (fieldArt) return;
      const bounds = cageBounds(cage);
      const radius = Math.min(28, bounds.height * 0.16);
      const color = index % 2 === 0 ? 0x2a7181 : 0x35694f;
      graphic.roundRect(bounds.x, bounds.y, bounds.width, bounds.height, radius)
        .fill({ color, alpha: 0.32 }).stroke({ color: 0x9ad9d2, width: 1.5, alpha: 0.34 });
    });
  }

  // Owner 2026-09-16: the habitat fills the screen now, so fewer cages fit
  // across it and the ranch's left edge is often bare ground. Open on a
  // resident, once, so the player lands on somebody rather than on a fence.
  let cameraStarted = false;
  function startCameraOnResident(frame) {
    if (cameraStarted || fieldArt?.field?.presentationMode !== 'NATIVE_RANCH') return;
    if (responsiveLayout && (view.width <= 24 || view.height <= 24)) return;
    const unit = fieldArt.field.nativePixelWorldScale;
    const fit = raisingFieldViewport(fieldArt.field, view, 12, cameraX);
    if (!(unit > 0) || !(fit.scale > 0)) return;
    const nativeX = frame.residents
      .map((resident) => source.getActorFrame?.(resident.creatureId)?.positionQ12?.[0])
      .find((value) => Number.isFinite(value));
    if (!Number.isFinite(nativeX)) return;
    cameraStarted = true;
    // Owner 2026-10-12: a ranch with rows below its board (the annex, or the
    // expansion's locked rows) opens with the board right under the HUD, not
    // below an empty band. The headroom is still there: a drag down shows it,
    // and a tap on a resident brings its whole body into view.
    if (fieldArt.field.fold || fieldArt.field.expansionPreview) {
      cameraY = 0;
      cameraY = clamp(-raisingFieldViewport(fieldArt.field, view, 12, cameraX).y, 0, scrollMaxY());
    }
    if(fieldArt.field.productGrid){
      const nativeY=frame.residents.map(resident=>source.getActorFrame?.(resident.creatureId)?.positionQ12)
        .find(position=>Number.isFinite(position?.[0]))?.[1];
      // Fitting boards previously had zero vertical travel at entry. Keep
      // that framing; signed travel starts only with player interaction.
      if(Number.isFinite(nativeY))cameraY=fit.scrollMinY<0?0:centerRaisingNativeY(fieldArt.field,view,nativeY/4096,cameraX);
    }
    const target = bandWorldX(fieldArt.field, nativeX / 4096) - (app.screen.width - 24) / fit.scale / 2;
    cameraX = fieldArt.field.wrapWidthPx
      ? wrapRaisingCamera(target, fieldArt.field.wrapWidthPx)
      : Math.max(0, target);
  }

  function actorPoint(resident) {
    const native=actorFrameFor(resident.creatureId);
    if(native?.positionQ12&&isNativeRanchLayout(latestFrame?.ranch?.layoutVersion)) {
      const point=raisingNativeToScreen(native.positionQ12,fieldArt?.field,view,cameraX);if(point)return point;
    }
    const cage = latestFrame?.cages.find((entry) => entry.cageId === resident.cageId);
    if (!cage) return { x: app.screen.width / 2, y: app.screen.height / 2 };
    const bounds = cageBounds(cage);
    return {
      x: bounds.x + bounds.width * resident.lane.x,
      y: bounds.y + bounds.height * resident.lane.y
    };
  }

  const fieldSound = kind => app.canvas?.dispatchEvent(new CustomEvent('cm-fx', { bubbles: true, detail: { kind } }));

  fieldSound('ranch-prime');

  /** A tap on a cage's furniture pushes it, and a free partner of that cage comes to use it (CAGE_PROPS_20261222). */
  function tapCageProp(point) {
    const native = raisingScreenToNative(point, fieldArt?.field, view, cameraX), hit = native && fieldArt?.threeScene?.tapCageProp?.(native);
    if (!hit) return;
    fieldSound(ranchCagePropTapSound(getCageDefinitionByModuleId(hit.moduleId)?.cageDefinitionIndex, hit.prop, hit.motion)); source.intents.callToCageProp?.(hit.instanceId, hit.prop);
  }

  /** A finger beside a partner's body, but on a piece of furniture: the small partner's wide touch area gives way (CAGE_USE_TRAINS_20261223). */
  function meansCageProp(entry, point) {
    const body = entry.visibleGeometry, at = body && entry.root.toLocal(point);
    const top = body && body.y - (entry.nativeFramePresenter?.getSnapshot()?.flightLift ?? 0); // where a flying one is seen
    if (!body || (at.x >= body.x && at.x <= body.x + body.width && at.y >= top && at.y <= top + body.height)) return false;
    const native = raisingScreenToNative(point, fieldArt?.field, view, cameraX);
    return Boolean(native && fieldArt?.threeScene?.tapCageProp?.(native, true));
  }

  function finishDrag(event) {
    if (cameraDrag && (event.pointerId === undefined || cameraDrag.pointerId === event.pointerId)) {
      const completed=cameraDrag;
      cameraDrag = null;
      backdrop.cursor = 'grab';
      if(!completed.moved&&event.type==='pointerup'&&(!completed.tool||completed.tool==='hand')&&freePlay(source.getFrame()))
        tapCageProp(event.global??{x:completed.startX,y:completed.startY});
      if(!completed.moved&&event.type!=="pointercancel"&&event.type!=="pointerupoutside"&&["feed","protein","clean"].includes(completed.tool)) {
        const point=screenToNativeGround(event.global??{x:completed.startX,y:completed.startY});
        if(point){if(completed.tool==='clean') {
          const before=!reducedMotion && toolPreview ? source.getWasteFrame?.() : null;
          const cleaned=source.intents.cleanFood?.({...point,checkpoint:completed.tutorialCheckpoint});
          if (cleaned) fieldSound('sweep');
          // Tool feedback is transient presentation; removal stays app-owned.
          const gone=cleaned && before?.length ? removedWaste(before,source.getWasteFrame()) : null;
          cleanFeedback={point:gone ?? point,elapsed:0,cleaned,wastePose:gone ? carePose() : null};
        } else {
          const placed = source.intents.placeFood?.({...point,protein:completed.tool==='protein',checkpoint:completed.tutorialCheckpoint});
          if (placed?.ok) fieldSound(completed.tool === 'protein' ? 'protein' : 'feed');
        }}
      }
      // Owner 2026-09-16: the readout now floats over the habitat, so tapping
      // bare ground with a tool that places nothing puts it away again.
      else if(!completed.moved&&event.type!=="pointercancel"&&event.type!=="pointerupoutside"
        &&source.getFrame().selection?.creatureId!=null) source.intents.selectCreature(null);
      // A plain tap on the locked expansion bays opens what they are for.
      else if(!completed.moved&&event.type!=="pointercancel"&&event.type!=="pointerupoutside"&&!completed.tool
        &&completed.tutorialCheckpoint===null&&typeof onExpansionPreviewOpen==='function') {
        const rect=expansionPreviewRect(raisingFieldViewport(fieldArt?.field,view,12,cameraX)),at=event.global??{x:completed.startX,y:completed.startY};
        if(rect&&at.x>=rect.visible.left&&at.x<=rect.visible.right&&at.y>=rect.visible.top&&at.y<=rect.visible.bottom)onExpansionPreviewOpen();
      }
      if(pointerPreview)pointerPreview.held=false;
      if(event.type==='pointercancel'||event.type==='pointerupoutside'){pointerPreview=null;cleanFeedback=null;}
    }
    if (!drag || (event.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
    const completed = drag;
    drag = null;
    completed.entry.root.cursor = "grab";
    if(!completed.moved&&event.type!=='pointercancel'&&event.type!=='pointerupoutside'){revealResident(completed.creatureId);
      // A ready partner awakens on a tap instead of reacting to it.
      if((!completed.tool||completed.tool==='hand')&&!startAwakening(completed.creatureId))source.intents.touchPartner?.(completed.creatureId);}
    if(completed.nativeHand){source.intents.endHand?.(completed.creatureId,{cancelled:event.type==='pointercancel'||event.type==='pointerupoutside',checkpoint:completed.tutorialCheckpoint});
      sync(source.getFrame(),{force:true});return;}
    if(completed.carried){source.intents.releaseCarry?.(completed.creatureId);sync(source.getFrame(),{force:true});return;}
    const point = event.global ?? completed.lastPoint;
    const nativeFrame=source.getActorFrame?.(completed.creatureId)?.nativeFrame;
    if(!completed.moved&&event.type!=='pointercancel'&&event.type!=='pointerupoutside'
      &&['medicine','woundMedicine'].includes(completed.tool)) {
      const treatment = source.intents.treatResident?.(completed.creatureId,completed.tool==='woundMedicine'?0:1,completed.tutorialCheckpoint);
      if (treatment?.applied) fieldSound(treatment.success === false ? 'care-failed'
        : completed.tool === 'woundMedicine' ? 'bandage' : 'treatment');
    }
    // OVL18 0210C4FC: release before ten native frames selects request 7E.
    // A cancelled pointer never becomes a tool action. FIRST_EGG_20261222: with no tool held a tap on an egg counts too
    // (a new player has none in hand and could only wait), and a finger that rests longer than ten frames still counts.
    if (!completed.moved && event.type !== "pointercancel" && event.type !== "pointerupoutside"
        && (completed.tool === "hand" ? Number.isInteger(nativeFrame) && nativeFrame-completed.nativeFrame < 10
          : !completed.tool && completed.freePlay)
        && source.intents.touchEgg?.(completed.creatureId,completed.tutorialCheckpoint)) fieldSound('egg-tap');
    if (completed.moved && point && event.type!=="pointercancel" && event.type!=="pointerupoutside") {
      if(isNativeRanchLayout(latestFrame?.ranch?.layoutVersion)) {
        const nativePoint=screenToNativeGround(point);
        // Native short touches do not teleport a resident. Adult relocation
        // completes through the held/flight owner after the ten-frame gate.
        if(completed.tool==='hand'&&nativePoint&&source.getActorFrame?.(completed.creatureId)?.speciesIndex<8)
          source.intents.relocateToGround?.(completed.creatureId,nativePoint);
        sync(source.getFrame(),{force:true});return;
      }
      const target = latestFrame?.cages.find((cage) => {
        const bounds = cageBounds(cage);
        return point.x >= bounds.x && point.x <= bounds.x + bounds.width
          && point.y >= bounds.y && point.y <= bounds.y + bounds.height;
      });
      if (target && target.cageId !== completed.originCageId) {
        source.intents.relocateCreature(completed.creatureId, target.cageId);
        return;
      }
    }
    sync(source.getFrame(), { force: true });
  }

  // The guided session is over, declined or never offered (its record stays in the frame as `finished`).
  const freePlay = frame => !frame?.tutorial || frame.tutorial.finished === true;

  function attachActorInput(entry, creatureId) {
    entry.root.eventMode = "static";
    entry.root.cursor = "grab";
    entry.root.hitArea = new PIXI.Rectangle(-62, -124, 124, 132);
    entry.root.on("pointerdown", (event) => {
      if (disposed||drag||cameraDrag||zoomInput?.isActive()) return;
      if(source.getLifecycleFrame?.()?.day||source.getLifecycleFrame?.()?.evolution)return;
      // Left to the scene below, which answers a tap on furniture.
      if(!getSelectedTool()&&freePlay(source.getFrame())&&meansCageProp(entry,event.global))return;
      event.stopPropagation();
      // The camera lesson precedes carry: a swipe beginning on the resident
      // must still reach the camera owner while native carry is gated off.
      const cameraLesson=source.getFrame().tutorial?.action==='camera'&&getSelectedTool()==='hand';
      if((cameraLesson||["feed","protein","clean"].includes(getSelectedTool()))&&fieldArt?.field?.presentationMode==='NATIVE_RANCH') {
        cameraDrag={pointerId:event.pointerId,startX:event.global.x,startY:event.global.y,origin:cameraX,originY:cameraY,tool:getSelectedTool(),moved:false,tutorialCheckpoint:source.getFrame().tutorial?.checkpoint??null};
        pointerPreview={x:event.global.x,y:event.global.y,touch:event.pointerType==='touch',held:true};
        return;
      }
      // FIRST_EGG_20261222: while the goal is to hatch the egg, a bare tap is for hatching. Its card would cover the
      // goal line that counts the taps, so it stays down. Any later egg opens its card as before.
      if (getSelectedTool() || !freePlay(source.getFrame()) || !isHatchGoal()) source.intents.selectCreature(creatureId);
      drag = {
        creatureId,
        entry,
        tool: getSelectedTool(),
        nativeFrame: source.getActorFrame?.(creatureId)?.nativeFrame,
        tutorialCheckpoint: source.getFrame().tutorial?.checkpoint??null,
        freePlay: freePlay(source.getFrame()),
        pointerId: event.pointerId,
        originCageId: source.getFrame().residents.find((resident) => resident.creatureId === creatureId)?.cageId ?? null,
        startPoint: { x: event.global.x, y: event.global.y },
        lastPoint: { x: event.global.x, y: event.global.y },
        moved: false
      };
      if(drag.tool==='hand'&&isNativeRanchLayout(latestFrame?.ranch?.layoutVersion)){
        const point=screenToNativeGround(event.global);
        if(point)drag.nativeHand=source.intents.beginHand?.(creatureId,{...point,cameraX:cameraX/fieldArt.field.nativePixelWorldScale,checkpoint:drag.tutorialCheckpoint})??false;
      }
      entry.root.cursor = "grabbing";
    });
  }

  function createActor(resident, heldPose = null) {
    const root = new PIXI.Container({ label: resident.displayName });
    const shadow = new PIXI.Graphics().ellipse(0, 3, 42, 12).fill({ color: 0x02070a, alpha: 0.38 });
    // The pick is the interface's one living colour (mint, 2026-09-29), drawn as
    // a lit spot on the floor rather than the old gold ring.
    const selection = new PIXI.Graphics().ellipse(0, 0, 54, 17).fill({ color: 0x56e3c2, alpha: 0.12 }).stroke({ color: 0x56e3c2, width: 3, alpha: 0.9 });
    // A canonical species must never appear to hatch into a fabricated animal
    // while its atlas loads (or fails). DOM status owns loading/error feedback.
    const canonicalSpecies=/^(championship:creature:)?species-\d{3}$/.test(resident.speciesId);
    const fallback = heldPose?.sprite ?? (canonicalSpecies ? new PIXI.Container({label:'resident art pending'}) : fallbackCreature(PIXI));
    selection.visible = resident.selected;
    root.addChild(shadow, selection, fallback);
    actorLayer.addChild(root);
    const entry = {
      root,
      speciesId: resident.speciesId,
      entityId: null,
      assetState: 'loading',
      shadow,
      selection,
      fallback,
      heldScale: heldPose?.scale,
      sprite: null,
      characterController: null,
      characterReactionActive: false,
      idleTextures: null,
      reactionTextures: null,
      lastReactionRevision: -1,
      loadToken: 0
    };
    if (characterBundle) {
      const actor = characterBundle.createActor({
        speciesId: resident.speciesId,
        side: "main",
        presentation: "raising",
        reducedMotion: false // Native poses communicate eating, movement and injury.
      });
      if (actor) {
        actor.sprite.scale.set(120 / 352);
        root.removeChild(fallback);
        fallback.destroy();
        entry.fallback = null;
        entry.sprite = actor.sprite;
        entry.entityId = actor.entityId;
        entry.assetState = 'ready';
        entry.nativeSizing = actor.nativeSizing ?? null;
        entry.characterController = actor.controller;
        entry.nativeFramePresenter = actor.nativeFramePresenter;
        entry.contactShadowArt = actor.contactShadowArt ?? null;
        root.addChildAt(actor.sprite, 2);
      }
    }
    actors.set(resident.creatureId, entry);
    entry.shadow.visible=Boolean(entry.sprite)||!canonicalSpecies;
    reportResidentAssets();
    attachActorInput(entry, resident.creatureId);
    if (!entry.sprite) void loadActorTextures(entry, resident);
    return entry;
  }

  async function loadActorTextures(entry, resident) {
    if (entry.sprite) return;
    const token = ++entry.loadToken;
    entry.assetState='loading';entry.assetError=null;reportResidentAssets();
    try {
      if (characterBundle?.ensureSpecies) {
        // A resident that arrives after mount (hatch, Continue) streams from the sequence it is
        // playing now -- read as the mount's collectRaisingInitialSequences reads it.
        const ready = await characterBundle.ensureSpecies(resident.speciesId,{sequenceIds:[source.getActorFrame?.(resident.creatureId)?.sequenceId]});
        if (disposed || token !== entry.loadToken) return;
        const actor = ready && characterBundle.createActor({speciesId:resident.speciesId,side:"main",presentation:"raising",reducedMotion:false});
        if (actor) {
          entry.root.removeChild(entry.fallback);entry.fallback.destroy();entry.fallback=null;
          entry.sprite=actor.sprite;entry.nativeSizing=actor.nativeSizing;
          entry.entityId=actor.entityId;entry.assetState='ready';entry.shadow.visible=true;
          entry.nativeFramePresenter=actor.nativeFramePresenter;entry.characterController=actor.controller;
          entry.contactShadowArt=actor.contactShadowArt??null;
          entry.root.addChildAt(actor.sprite,2);reportResidentAssets();sync(source.getFrame(),{force:true});return;
        }
      }
      if (!resident.sprite?.idle?.sheet || !resident.sprite?.reaction?.sheet) throw new Error(`RESIDENT_ART_UNAVAILABLE:${resident.speciesId}`);
      const key = resident.speciesId.replace(/^championship:creature:/, "");
      const [idle, reaction] = await Promise.all([
        parseGridSheet(PIXI, resident.sprite.idle, `int-rh2:${key}:idle:`),
        parseGridSheet(PIXI, resident.sprite.reaction, `int-rh2:${key}:reaction:`)
      ]);
      if (disposed || token !== entry.loadToken) {
        idle.sheet.destroy(false);
        reaction.sheet.destroy(false);
        return;
      }
      sheets.add(idle.sheet);
      sheets.add(reaction.sheet);
      entry.idleTextures = idle.textures;
      entry.reactionTextures = reaction.textures;
      const sprite = new PIXI.AnimatedSprite({
        textures: idle.textures,
        autoUpdate: false,
        autoPlay: !reducedMotion,
        loop: true,
        anchor: { x: 0.5, y: 1 }
      });
      sprite.animationSpeed = resident.sprite.idle.fps / 60;
      sprite.width = 120;
      sprite.height = 120;
      entry.root.removeChild(entry.fallback);
      entry.fallback.destroy();
      entry.fallback = null;
      entry.root.addChildAt(sprite, 2);
      entry.sprite = sprite;
      entry.assetState='ready';entry.shadow.visible=true;reportResidentAssets();
      if (resident.intent === "care-reaction") playReaction(entry, resident, latestRevision);
    } catch (error) {
      if(disposed||token!==entry.loadToken)return;
      assetFailures += 1;
      if (entry.heldScale != null && entry.fallback) entry.fallback.visible=false;
      entry.assetState='error';entry.assetError=error.message;reportResidentAssets();
      onFallback(`CHAMPIONSHIP_RESIDENT_ART_FAILED ${resident.speciesId}: ${error.message} ${JSON.stringify(characterBundle?.getDiagnostics?.().failures??[])}`);
    }
  }

  function reportResidentAssets(){
    onResidentAssetState([...actors].map(([creatureId,e])=>({creatureId,speciesId:e.speciesId,entityId:e.entityId,state:e.evolutionAssetState==='error'?'error':e.assetState==='error'?'error':e.evolutionAssetState==='loading'?'loading':e.assetState,hasVisibleSprite:Boolean(e.sprite),loadKind:['loading','error'].includes(e.evolutionAssetState)?'evolution':e.pendingAnimation!=null&&e.sprite?'animation':'appearance',error:e.evolutionAssetError??e.assetError??null})));
  }

  // Native animation tables and their frame clocks stay authoritative. A page
  // that has not arrived pauses the existing scene-ready clock gate; the last
  // verified frame remains visible until the exact requested sequence is ready.
  function residentFrameReady(entry,frame,{retry=false}={}){
    const presenter=entry.nativeFramePresenter;
    if(!presenter?.isFrameReady)return true;
    if(presenter.isFrameReady(frame)){
      if(entry.pendingAnimation!=null){entry.animationLoadToken=(entry.animationLoadToken??0)+1;
        entry.pendingAnimation=null;entry.pendingAnimationFrame=null;entry.assetState='ready';entry.assetError=null;reportResidentAssets();}
      return true;
    }
    const sequence=frame.sequenceId;
    entry.pendingAnimationFrame=frame;
    if(!retry&&entry.pendingAnimation===sequence)return false;
    const token=(entry.animationLoadToken??0)+1;entry.animationLoadToken=token;
    entry.pendingAnimation=sequence;entry.assetState='loading';entry.assetError=null;reportResidentAssets();
    void presenter.ensureFrame(frame).then(()=>{
      if(disposed||entry.root.destroyed||entry.animationLoadToken!==token)return;
      entry.pendingAnimation=null;entry.pendingAnimationFrame=null;entry.assetState='ready';entry.assetError=null;
      reportResidentAssets();sync(source.getFrame(),{force:true});
    },error=>{
      if(disposed||entry.root.destroyed||entry.animationLoadToken!==token)return;
      entry.assetState='error';entry.assetError=error.message;reportResidentAssets();
      onFallback(`CHAMPIONSHIP_RESIDENT_ANIMATION_FAILED ${entry.speciesId}: ${error.message}`);
    });
    return false;
  }

  // The canvas CSS rect only changes with the viewport; reading it per actor
  // per frame forced a full layout whenever the HUD had touched the DOM.
  let canvasRect=null,canvasRectKey='';
  function canvasCssRect(){
    const key=`${app.screen.width}x${app.screen.height}:${globalThis.innerWidth}x${globalThis.innerHeight}`;
    if(!canvasRect||key!==canvasRectKey){canvasRectKey=key;canvasRect=app.canvas.getBoundingClientRect?.()??null;}
    return canvasRect;
  }
  function actorGeometry(entry,frameGeometry=entry.nativeFramePresenter?.getSnapshot()?.geometry,flipX=false){
    const nativeScale=getRaisingNativePixelScale(fieldArt?.field,view);
    const sizing=frameGeometry?.scale?{...entry.nativeSizing,packedPixelsPerNativePixel:frameGeometry.scale}:entry.nativeSizing;
    const displayOffset=raisingOriginalBodyOffset(entry.entityId,entry.nativeSizing);
    // A fixed offset identifies only the eight normalized original eggs.
    // Read the rendered canvas rect so orientation-only CSS scaling is covered.
    const rect=displayOffset?canvasCssRect():null;
    const hitAreaCssScale=rect?{x:rect.width/app.screen.width,y:rect.height/app.screen.height}:null;
    const geometry=getRaisingNativeActorGeometry(entry.sprite,sizing,nativeScale,{frameGeometry,flipX,displayScale:raisingOriginalBodyScale(entry.entityId,entry.nativeSizing),displayOffset,hitAreaCssScale});
    if(geometry){
      geometry.contactShadow=getRaisingEggContactShadow(entry.entityId,entry.nativeSizing,flipX);
      geometry.reviewedContactShadow=getReviewedRaisingContactShadow(entry.speciesId,
        entry.nativeFramePresenter?.getSnapshot(),entry.contactShadowArt,entry.visualLift??0,flipX);
      // A jump or a tap hop lifts the body, not its shadow: it stays on the ground, smaller and lighter.
      geometry.footprintShadow=getRaisingFootprintShadow(entry.speciesId,
        entry.nativeFramePresenter?.getSnapshot()?.sequenceId,geometry.visible,flipX,(entry.visualLift??0)+(entry.hopLift??0));
    }
    return geometry;
  }

  function decorateActor(entry,geometry){
    const {visible,hitArea}=geometry,center=visible.x+visible.width/2,bottom=visible.y+visible.height;
    const contact=geometry.contactShadow??geometry.footprintShadow??{x:center,y:bottom+1,radiusX:visible.width*.42,radiusY:Math.max(1,visible.width*.13)};
    entry.groundShadowEllipses=geometry.reviewedContactShadow??[contact];
    entry.shadow.clear();
    // Soft contact (shadow audit 2026-10-30): nested passes darken the core and fade the rim,
    // the flat-Pixi match of the 3D shader's falloff (ranchGroundShadows.js).
    for(const k of [1,.8,.62]){
      for(const ellipse of entry.groundShadowEllipses)entry.shadow.ellipse(ellipse.x,ellipse.y,ellipse.radiusX*k,ellipse.radiusY*k);
      entry.shadow.fill({color:0x02070a,alpha:.11*(entry.groundShadowEllipses[0].alpha??1)});
    }
    // Lock-on ring (Owner 2026-10-28): a ground decal on the contact shadow's
    // centre and perspective, under the body (shadow < ring < sprite). The 3D
    // ranch draws it in its own depth buffer instead (ranchSelectionRing.js).
    const rx=contact.radiusX*1.15,ry=Math.max(2,rx*contact.radiusY/Math.max(1,contact.radiusX));
    entry.selection.clear()
      .ellipse(contact.x,contact.y,rx+5,ry+2).fill({color:0x56e3c2,alpha:.14})
      .ellipse(contact.x,contact.y,rx,ry).stroke({color:0x2fd6b4,width:3,alpha:.95})
      .ellipse(contact.x,contact.y,rx,ry).stroke({color:0xffffff,width:1,alpha:.9})
      .ellipse(contact.x,contact.y,rx*.72,ry*.72).stroke({color:0x56e3c2,width:1,alpha:.7});
    // A flying partner is touched where it is seen, and still at its feet.
    const flown=entry.nativeFramePresenter?.getSnapshot()?.flightLift??0;
    entry.root.hitArea=new PIXI.Rectangle(hitArea.x,hitArea.y-flown,hitArea.width,hitArea.height+flown);
    entry.visibleGeometry=visible;
  }

  function playReaction(entry, resident, revision) {
    if (entry.characterController) {
      if (entry.lastReactionRevision === revision) return;
      entry.lastReactionRevision = revision;
      entry.characterReactionActive = true;
      entry.characterController.setAnimation("happy");
      return;
    }
    if (!entry.sprite || !entry.reactionTextures || entry.lastReactionRevision === revision) return;
    entry.lastReactionRevision = revision;
    entry.sprite.textures = entry.reactionTextures;
    entry.sprite.loop = false;
    entry.sprite.animationSpeed = resident.sprite.reaction.fps / 60;
    entry.sprite.onComplete = () => {
      if (disposed || !entry.sprite || !entry.idleTextures) return;
      entry.sprite.onComplete = null;
      entry.sprite.textures = entry.idleTextures;
      entry.sprite.loop = true;
      entry.sprite.animationSpeed = resident.sprite.idle.fps / 60;
      if (reducedMotion) entry.sprite.gotoAndStop(0);
      else entry.sprite.gotoAndPlay(0);
    };
    if (reducedMotion) entry.sprite.gotoAndStop(Math.min(1, entry.reactionTextures.length - 1));
    else entry.sprite.gotoAndPlay(0);
  }

  function sync(frame, { force = false } = {}) {
    // A ranch look (awakening appearance, its ceremony display ending) changes what a partner shows without moving
    // the save revision, so the shown species are compared too (Owner 2026-11-09: the look switch did nothing).
    const looks = (frame?.residents ?? []).map((resident) => `${resident.creatureId}:${resident.speciesId}`).join('|');
    if (disposed || !frame || (!force && frame.revision === latestRevision && looks === latestLooks)) return;
    latestLooks = looks;
    // Completing the tutorial restores the owned resident on this same scene.
    // Reuse the normal entry camera instead of leaving the egg off-screen at
    // the demonstration's last training cage.
    if (latestFrame?.tutorial && !latestFrame.tutorial.finished && frame.tutorial?.finished) {
      cameraStarted = false; cameraFocus = null;
    }
    latestFrame = frame;
    latestRevision = frame.revision;
    startCameraOnResident(frame);
    drawField(frame);
    const live = new Set(frame.residents.map((resident) => resident.creatureId));
    for (const [creatureId, entry] of actors) {
      if (live.has(creatureId)) continue;
      entry.loadToken += 1;
      actorLayer.removeChild(entry.root);
      entry.root.destroy({ children: true });
      entry.emote?.destroy({ children: true });entry.sleepZ?.destroy({ children: true });entry.collapseBeacon?.destroy({ children: true });
      actors.delete(creatureId);
      reportResidentAssets();
    }
    for (const frameResident of frame.residents) {
      const resident = shownResident(frameResident);
      const previous = actors.get(resident.creatureId);
      let heldPose = null;
      if (previous && previous.speciesId !== resident.speciesId) {
        const species = id => Number(/species-(\d+)$/.exec(id)?.[1]);
        const from = species(previous.speciesId), to = species(resident.speciesId);
        if (from < 8 && to >= 8) fieldSound('hatch');
        // Hatching and learned appearances can outpace a cold atlas. Retain
        // only this partner's last verified sprite until its replacement loads.
        // Evolution owns its own reveal and must never flash the previous form.
        if (from >= 0 && to >= 8 && !previous.evolutionActive && previous.root.visible) {
          const sprite = previous.nativeFramePresenter ? previous.sprite
            : previous.heldScale != null ? previous.fallback : null;
          if (sprite?.visible) {
            heldPose = {sprite, scale:previous.root.scale.y};
            previous.root.removeChild(sprite);
          }
        }
        previous.loadToken++;
        if (drag?.creatureId === resident.creatureId) drag=null;
        actorLayer.removeChild(previous.root);previous.root.destroy({children:true});
        // Owner 2026-11-03: the Zs and bubble live on the emote layer, so a hatch or evolution left the old
        // form's Zs behind, frozen on screen while the field scrolled.
        previous.emote?.destroy({children:true});previous.sleepZ?.destroy({children:true});previous.collapseBeacon?.destroy({children:true});
        actors.delete(resident.creatureId);
      }
      const entry = actors.get(resident.creatureId) ?? createActor(resident, heldPose);
      entry.selection.visible = resident.selected;
      entry.root.zIndex = Math.round(resident.lane.y * 1000);
      if (drag?.creatureId !== resident.creatureId||drag?.carried) {
        const point = actorPoint(resident);
        entry.root.position.set(point.x, point.y);
      }
      const nativeScale = getRaisingNativePixelScale(fieldArt?.field, view);
      const actorFrame=actorFrameFor(resident.creatureId);
      if(entry.nativeFramePresenter&&actorFrame&&entry.speciesId===`championship:creature:species-${String(actorFrame.speciesIndex).padStart(3,'0')}`
        &&residentFrameReady(entry,actorFrame)){
        applyNativeCharacterCellGeometry(entry.sprite,entry.nativeFramePresenter.apply(actorFrame));
      }
      // A facing-locked clip (front-facing handoff art) is never mirrored by facing.
      const flipX=Boolean(entry.nativeFramePresenter&&ranchTravelFlip(entry.travel??={},actorFrame))&&!entry.nativeFramePresenter?.getSnapshot()?.facingLocked;
      const geometry = actorGeometry(entry,undefined,flipX);
      const holdingPose = entry.fallback && entry.heldScale != null;
      const scale = geometry ? nativeScale : holdingPose ? entry.heldScale : clamp(Math.min(app.screen.width / 390, app.screen.height / 620), 0.78, 1.18);
      const facing = resident.facing === "left" ? -1 : 1;
      if (geometry) {
        entry.sprite.scale.set(geometry.spriteScale*raisingTurn(entry,flipX),geometry.spriteScale);
        entry.visualLift=entry.nativeFramePresenter?(actorFrame?.positionQ12?.[2]??0)/4096+(entry.propMount?.[2]??0)+(entry.nativeFramePresenter.getSnapshot()?.flightLift??0):0;
        entry.sprite.x=geometry.offset.x;entry.sprite.y=geometry.offset.y-entry.visualLift;
        decorateActor(entry,geometry);
      }
      entry.nativeScale = geometry ? nativeScale : null;
      entry.root.scale.set(scale * (entry.nativeFramePresenter||holdingPose?1:facing), scale);
      entry.restScale=scale;
      if (resident.intent === "care-reaction") playReaction(entry, resident, frame.revision);
    }
  }

  function moveDrag(event) {
    pointerPreview={x:event.global.x,y:event.global.y,touch:event.pointerType==='touch',held:Boolean(cameraDrag||drag)};
    if (cameraDrag?.pointerId === event.pointerId) {
      cameraDrag.moved ||= Math.hypot(event.global.x-cameraDrag.startX,event.global.y-cameraDrag.startY)>=DRAG_THRESHOLD_PX;
      if(!cameraDrag.moved)return;
      const fit = raisingFieldViewport(fieldArt.field, view);
      const maxX = Math.max(0, fieldArt.field.worldWidthPx-(app.screen.width-24)/fit.scale);
      const next=cameraDrag.origin-(event.global.x-cameraDrag.startX)/fit.scale;
      cameraX = fieldArt.field.wrapWidthPx ? wrapRaisingCamera(next,fieldArt.field.wrapWidthPx) : clamp(next, 0, maxX);
      // Both axes share the viewport transform. Fitting boards also have
      // bounded vertical travel without changing camera rotation or scale.
      cameraY = clamp((cameraDrag.originY ?? 0) + event.global.y - cameraDrag.startY, fit.scrollMinY ?? 0, fit.scrollMaxY ?? 0);
      source.intents.panTutorial?.({x:cameraX/fieldArt.field.nativePixelWorldScale-tutorialCameraOffset,tool:cameraDrag.tool,checkpoint:cameraDrag.tutorialCheckpoint});
      sync(latestFrame, {force:true});
      return;
    }
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag.lastPoint = { x: event.global.x, y: event.global.y };
    if(drag.nativeHand){const point=screenToNativeGround(event.global);
      const local=drag.entry.root.toLocal(event.global);
      if(point)source.intents.updateHand?.(drag.creatureId,{...point,cameraX:cameraX/fieldArt.field.nativePixelWorldScale,
        inside:drag.entry.root.hitArea?.contains(local.x,local.y)??true,checkpoint:drag.tutorialCheckpoint});}
    if (!drag.moved) {
      drag.moved = Math.hypot(event.global.x - drag.startPoint.x, event.global.y - drag.startPoint.y) >= DRAG_THRESHOLD_PX;
    }
    if(drag.carried){const point=screenToNativeGround(event.global);
      if(point)source.intents.updateCarry?.(drag.creatureId,{...point,cameraX:cameraX/fieldArt.field.nativePixelWorldScale});}
    else if(drag.moved&&!isNativeRanchLayout(latestFrame?.ranch?.layoutVersion))drag.entry.root.position.set(event.global.x,event.global.y);
  }

  function samplePortraitReference() {
    if (!responsiveLayout || disposed || !raisingReference) return;
    const layout=getLayoutSample();
    const next=sampleRaisingReferenceViewport(raisingReference,view,{
      portrait:layout?.portrait===true,ready:layout?.ready===true
    });
    if(next===raisingReference)return;
    const changed=next.reference!==raisingReference.reference;
    raisingReference=next;
    if(changed){cancelInput('viewport-resize');resize();}
  }

  // Reframe the existing scene after the shared stage resized its renderer.
  // No actor reload, selection intent, scene, application or clock is created.
  function resize() {
    canvasRect = null;
    if (disposed) return;
    if (!responsiveLayout) {
    if(fieldArt?.field?.presentationMode==='NATIVE_RANCH')scene.hitArea=new PIXI.Rectangle(0,0,app.screen.width,app.screen.height);
    // A taller frame may need less scroll, or none.
    cameraY = clamp(cameraY, scrollMinY(), scrollMaxY());
    // Desktop starts with the existing main cages in view. Locked lower rows
    // keep their place and their scroll range; a shorter height must not carry
    // the phone's numeric offset into a newly clipped main row.
    if(view.desktopRaising&&fieldArt?.field){
      const fit=raisingFieldViewport(fieldArt.field,view,12,cameraX);
      cameraY=clamp(cameraY+Math.max(0,-fit.y),scrollMinY(),scrollMaxY());
    }
    sync(source.getFrame(), { force: true });
      return;
    }
    // A resize can happen while the ticker is suspended. Do not combine a
    // pre-rotation portrait sample with the first post-rotation frame.
    if(raisingReference?.pending)raisingReference={...raisingReference,pending:null};
    if(fieldArt?.field?.presentationMode==='NATIVE_RANCH')scene.hitArea=new PIXI.Rectangle(0,0,app.screen.width,app.screen.height);
    if(!raisingReference)raisingReference={reference:initialRaisingReferenceViewport({
      // The window in the page's own pixels (the desktop interface zoom enlarges each one).
      width:(globalThis.window?.innerWidth??view.width)/pageZoom(),height:(globalThis.window?.innerHeight??view.height)/pageZoom()
    }),measured:false,pending:null};
    const nextViewport = { width: view.width, height: view.height, desktopRaising: view.desktopRaising,
      referenceViewport:raisingReference.reference, zoom };
    // An attaching/hidden host can briefly collapse to the renderer's 1px
    // minimum. Do not turn that intermediate size into a camera movement.
    if (nextViewport.width <= 24 || nextViewport.height <= 24) return;
    const changed = cameraViewport && (cameraViewport.width !== nextViewport.width
      || cameraViewport.height !== nextViewport.height || cameraViewport.desktopRaising !== nextViewport.desktopRaising
      || cameraViewport.referenceViewport?.width !== nextViewport.referenceViewport.width
      || cameraViewport.referenceViewport?.height !== nextViewport.referenceViewport.height);
    if (changed && fieldArt?.field) {
      const before = { cameraX, cameraY };
      const next = resizeRaisingCamera(fieldArt.field, cameraViewport, nextViewport, before);
      // A card-requested camera pan keeps its destination in the new frame.
      // Restart only its remaining presentation easing, not a gameplay timer.
      if (cameraFocus) {
        const target = resizeRaisingCamera(fieldArt.field, cameraViewport, nextViewport, {
          cameraX: cameraFocus.from + cameraFocus.distance,
          cameraY: (cameraFocus.fromY ?? cameraY) + (cameraFocus.distanceY ?? 0)
        });
        let distance = target.cameraX - next.cameraX;
        const wrap = fieldArt.field.wrapWidthPx;
        if (wrap > 0) distance = wrapRaisingCamera(distance + wrap / 2, wrap) - wrap / 2;
        cameraFocus = { from: next.cameraX, distance, fromY: next.cameraY,
          distanceY: target.cameraY - next.cameraY, elapsed: 0,
          duration: Math.max(1, cameraFocus.duration - cameraFocus.elapsed) };
      }
      // Evolution's native phase clock still owns its pan. Rebase its end
      // point and recover a start that meets the already-rendered progress.
      if (evolutionCamera) {
        const target = resizeRaisingCamera(fieldArt.field, cameraViewport, nextViewport,
          { cameraX: evolutionCamera.target, cameraY }).cameraX;
        const travel = evolutionCamera.target - evolutionCamera.start;
        const progress = travel ? clamp((cameraX - evolutionCamera.start) / travel, 0, 1) : 1;
        evolutionCamera = { ...evolutionCamera, target,
          start: progress < 1 ? (next.cameraX - target * progress) / (1 - progress) : next.cameraX };
      }
      cameraX = next.cameraX;
      cameraY = next.cameraY;
      // Camera teaching compares movement against this presentation offset.
      // Reframing must not count the width change as a player camera gesture.
      if (source.getFrame().tutorial && !source.getFrame().tutorial.finished && fieldArt.field.nativePixelWorldScale > 0) {
        tutorialCameraOffset += (cameraX - before.cameraX) / fieldArt.field.nativePixelWorldScale;
      }
    }
    // Only initial entry aligns the main cages under the HUD. Later rotations
    // retain the player's current world focus, including the lower annex.
    if (!cameraViewport && view.desktopRaising && fieldArt?.field) {
      const fit=raisingFieldViewport(fieldArt.field,view,12,cameraX);
      cameraY=clamp(cameraY+Math.max(0,-fit.y),scrollMinY(),scrollMaxY());
    }
    cameraY = clamp(cameraY, scrollMinY(), scrollMaxY());
    cameraViewport = nextViewport;
    const cap=desktopRaisingViewportWidth(fieldArt?.field,12,raisingReference.reference);
    if(cap!==null)app.canvas?.parentElement?.style?.setProperty('--cm-ranch-unique-width',`${cap}px`);
    sync(source.getFrame(), { force: true });
  }

  // A requested pan to a resident (from the resident card). It eases the camera
  // and gives way at once to any drag, so input coordinates only ever move
  // under the player's own finger.
  let cameraFocus = null;
  function stepCameraFocus(deltaMs) {
    if (!cameraFocus || !fieldArt?.field) return;
    if (drag || cameraDrag || zoomInput?.isActive()) { cameraFocus = null; return; }
    cameraFocus.elapsed += Math.min(50, Math.max(0, deltaMs));
    const t = Math.min(1, cameraFocus.elapsed / cameraFocus.duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const next = cameraFocus.from + cameraFocus.distance * eased;
    cameraX = fieldArt.field.wrapWidthPx ? wrapRaisingCamera(next, fieldArt.field.wrapWidthPx) : Math.max(0, next);
    cameraY = clamp((cameraFocus.fromY ?? cameraY) + (cameraFocus.distanceY ?? 0) * eased, scrollMinY(), scrollMaxY());
    layoutFieldArt();
    if (t >= 1) cameraFocus = null;
  }

  // Screen y of a resident's drawn body top: the trimmed frame the shadow and
  // hit area are built from, lifted by any hop -- not the padded texture box.
  function drawnBodyTop(entry) {
    if (!entry || entry.root.destroyed) return null;
    const geometry = entry.sprite && !entry.sprite.destroyed && entry.nativeScale ? actorGeometry(entry) : null;
    if (!geometry) return entry.root.getBounds().y;
    return entry.root.toGlobal(new PIXI.Point(0, geometry.visible.y - (entry.visualLift ?? 0))).y;
  }

  // On a frame that scrolls vertically, how far to lower (or raise) the board
  // so a resident's whole drawn body and its feet are in view. Zero elsewhere.
  function verticalRevealDistance(creatureId) {
    const entry = actors.get(creatureId);
    const max = scrollMaxY();
    if (!entry || entry.root.destroyed || !(max > 0)) return 0;
    const top = drawnBodyTop(entry), feet = entry.root.y, margin = 4;
    const delta = top < margin ? margin - top : feet > app.screen.height - 12 ? app.screen.height - 12 - feet : 0;
    return clamp(cameraY + delta, scrollMinY(), max) - cameraY;
  }

  // A tap on a resident brings the rest of it into view once the finger is up,
  // so the board never moves under a drag.
  function revealResident(creatureId) {
    const distanceY = verticalRevealDistance(creatureId);
    if (Math.abs(distanceY) < 0.5) return;
    if (reducedMotion) { cameraY += distanceY; layoutFieldArt(); return; }
    cameraFocus = { from: cameraX, distance: 0, fromY: cameraY, distanceY, elapsed: 0, duration: 260 };
  }

  // TUTORIAL_TOUCH_20261211 (Owner 「修 1–3 項」): the carry lesson's drop target. A pulsing pad with a
  // bouncing marker where it can be seen; an arrow on the screen edge where it cannot. The clear part of
  // the screen is the band the DOM reports its chrome leaves free (getClearBand), in viewport pixels.
  let tutorialSafe=null,tutorialSafeAt=-Infinity,tutorialPulse=0;
  function tutorialSafeArea(){
    const now=globalThis.performance?.now?.()??Date.now();
    if(tutorialSafe&&now-tutorialSafeAt<250)return tutorialSafe;
    tutorialSafeAt=now;
    const w=app.screen.width,h=app.screen.height,band=getClearBand(),rect=app.canvas.getBoundingClientRect?.();
    let top=16,bottom=h-16;
    if(band&&rect&&rect.height>0&&Number.isFinite(band.top)&&Number.isFinite(band.bottom)){
      const sy=h/rect.height;
      top=Math.max(top,(band.top-rect.top)*sy+16);bottom=Math.min(bottom,(band.bottom-rect.top)*sy-16);
    }
    if(bottom-top<96){top=16;bottom=h-16;}
    return tutorialSafe={left:32,right:w-32,top,bottom};
  }
  function tutorialPadOffset(p,safe,inset=0){
    const left=safe.left-inset,right=safe.right+inset;
    return {x:p.x<left?p.x-left:p.x>right?p.x-right:0,
      y:p.y-22<safe.top?p.y-22-safe.top:p.y>safe.bottom?p.y-safe.bottom:0};
  }
  function tutorialCarryGlide(deltaMS){
    const tutorial=source.getFrame().tutorial,target=tutorial?.targets?.[0];
    if(!target||tutorial.finished||tutorial.action!=="carry"||!drag?.tutorialCheckpoint||drag.glideDone)return null;
    const p=raisingNativeToScreen([target[0]*4096,target[1]*4096,0],fieldArt.field,view,cameraX);
    if(!p)return null;
    const off=tutorialPadOffset(p,tutorialSafeArea()),distance=Math.hypot(off.x,off.y);
    if(distance<1)return null;
    const step=reducedMotion||prefersReducedMotion()?distance:Math.min(distance,Math.max(260,distance*5)*Math.min(50,Math.max(0,deltaMS))/1000);
    return {x:off.x/distance*step,y:off.y/distance*step};
  }
  // Moves the camera under a stationary carry, as the edge scroll does, and keeps the partner under the
  // finger. The world's edge can stop it short; the edge arrow still points the way.
  function glideCarryCamera(delta){
    const fit=raisingFieldViewport(fieldArt.field,view,12,cameraX);
    const next=cameraX+delta.x/fit.scale,maxX=Math.max(0,fieldArt.field.worldWidthPx-(app.screen.width-24)/fit.scale);
    const nextX=fieldArt.field.wrapWidthPx?wrapRaisingCamera(next,fieldArt.field.wrapWidthPx):clamp(next,0,maxX);
    const nextY=clamp(cameraY-delta.y,fit.scrollMinY??0,fit.scrollMaxY??0);
    if(Math.abs(nextX-cameraX)<0.01&&Math.abs(nextY-cameraY)<0.01){drag.glideDone=true;return;}
    cameraX=nextX;cameraY=nextY;
    layoutFieldArt();
    const point=screenToNativeGround(drag.lastPoint);
    if(point){
      const pointer={...point,cameraX:cameraX/fieldArt.field.nativePixelWorldScale,inside:true,checkpoint:drag.tutorialCheckpoint};
      if(drag.nativeHand)source.intents.updateHand?.(drag.creatureId,pointer);
      source.intents.updateCarry?.(drag.creatureId,pointer);
    }
  }
  function drawTutorialDropPad(p,deltaMS){
    const still=reducedMotion||prefersReducedMotion(),held=Boolean(drag?.carried);
    tutorialPulse=(tutorialPulse+Math.min(100,Math.max(0,deltaMS))/1000)%1;
    const safe=tutorialSafeArea(),off=tutorialPadOffset(p,safe,24),g=tutorialTargets;
    const teal=0x65dbc4,gold=0xffd23f,ink=0x14141f;
    if(off.x||off.y){
      // Off screen: an arrow on the clear area's edge, pointing at the pad.
      const x=Math.min(safe.right-14,Math.max(safe.left+14,p.x)),y=Math.min(safe.bottom-14,Math.max(safe.top+14,p.y));
      const a=Math.atan2(p.y-y,p.x-x),nudge=still?0:4*Math.sin(tutorialPulse*Math.PI*2),c=Math.cos(a),s=Math.sin(a);
      const tip=[x+c*(14+nudge),y+s*(14+nudge)],l=[x+c*(nudge-8)-s*12,y+s*(nudge-8)+c*12],r=[x+c*(nudge-8)+s*12,y+s*(nudge-8)-c*12];
      g.poly([...tip,...l,...r]).fill({color:gold}).stroke({color:ink,width:3,alignment:1});
      return;
    }
    const rx=held?30:26,ry=rx*0.5;
    g.ellipse(p.x,p.y,rx,ry).fill({color:teal,alpha:held?0.38:0.24}).stroke({color:teal,width:3,alpha:0.95});
    if(!still){const k=tutorialPulse;g.ellipse(p.x,p.y,rx+16*k,ry+8*k).stroke({color:teal,width:2,alpha:0.7*(1-k)});}
    // A bouncing marker over the pad: put it here.
    const bob=still?0:-5*Math.abs(Math.sin(tutorialPulse*Math.PI*2)),top=p.y-ry-40+bob;
    g.poly([p.x-14,top,p.x+14,top,p.x,top+20]).fill({color:gold}).stroke({color:ink,width:3,alignment:1});
  }

  function updateAnimations(ticker) {
    samplePortraitReference();
    const tutorial=source.getFrame().tutorial;
    const viewKey=tutorial&&!tutorial.finished?tutorial.checkpoint.stage+":"+tutorial.checkpoint.message+":"+tutorial.viewRevision:null;
    if(viewKey!==tutorialViewKey){
      tutorialViewKey=viewKey;
      if(viewKey&&fieldArt?.field?.nativePixelWorldScale){
        const resident=source.getFrame().residents[0],native=resident?source.getActorFrame?.(resident.creatureId):null;
        const pixelScale=getRaisingNativePixelScale(fieldArt.field,view);
        const xs=[native?.positionQ12?.[0]/4096,...(tutorial.targets??[]).map(p=>p[0])].filter(Number.isFinite);
        // Preserve native predicates while framing their targets in the much
        // narrower phone viewport. Carry keeps the resident visible; the
        // existing edge-scroll gesture reaches destinations outside the view.
        // This runs once per step, often before the phone layout settles (a later resize keeps the centre),
        // so carry centres on the partner leaning toward the pad; the carry glide brings the pad in.
        const residentX=native?.positionQ12?.[0]/4096,padX=tutorial.targets?.[0]?.[0];
        const lean=Number.isFinite(padX)&&Number.isFinite(residentX)&&padX<residentX?-30:30;
        const center=tutorial.action==="carry"?residentX+lean:xs.length?(Math.min(...xs)+Math.max(...xs))/2:128;
        const viewNative=Math.max(0,center-(app.screen.width-24)/pixelScale/2);
        tutorialCameraOffset=viewNative-tutorial.cameraX;
        cameraX=viewNative*fieldArt.field.nativePixelWorldScale;cameraFocus=null;
        // The hex world is taller than one screen: frame the lesson's rows too,
        // or its egg and targets sit above the view on an empty field.
        if(fieldArt.field.productGrid){
          const ys=[native?.positionQ12?.[1]/4096,...(tutorial.targets??[]).map(p=>p[1])].filter(Number.isFinite);
          const fit=raisingFieldViewport(fieldArt.field,view,12,cameraX);
          if(ys.length&&!(fit.scrollMinY<0))cameraY=centerRaisingNativeY(fieldArt.field,view,(Math.min(...ys)+Math.max(...ys))/2,cameraX);
        }
        layoutFieldArt();
      }
    }
    tutorialTargets.clear();
    if(tutorial&&!tutorial.finished&&!tutorial.dialogue&&!tutorial.pendingSave){
      for(const target of tutorial.targets??[]){
        const p=raisingNativeToScreen([target[0]*4096,target[1]*4096,0],fieldArt?.field,view,cameraX);
        if(!p)continue;
        if(tutorial.action==="carry")drawTutorialDropPad(p,ticker.deltaMS);
        else tutorialTargets.circle(p.x,p.y,14).stroke({color:0x65dbc4,width:3});
      }
    }
    stepCameraFocus(ticker.deltaMS);
    const appearanceResidents=source.getFrame().residents;
    appearanceFrames.retain(appearanceResidents.map(r=>r.creatureId));
    stepStoryPuppets(ticker.deltaMS);
    if(drag?.nativeHand)drag.carried=source.getActorFrame?.(drag.creatureId)?.state===6;
    // TUTORIAL_TOUCH_20261211: in the carry lesson, picking the partner up glides the camera until the
    // drop pad is in the clear band of the screen; the partner stays under the finger meanwhile.
    if(drag?.carried&&drag.lastPoint&&fieldArt?.field?.presentationMode==='NATIVE_RANCH'){
      const glide=tutorialCarryGlide(ticker.deltaMS);
      if(glide)glideCarryCamera(glide);
    }
    if(drag?.carried&&fieldArt?.field?.presentationMode==='NATIVE_RANCH'){
      const fit=raisingFieldViewport(fieldArt.field,view,12,cameraX);
      const delta=raisingCarryEdgeScroll(drag.lastPoint,view,ticker.deltaMS);
      if(delta.x||delta.y){
        // DOM controls own their hits even if a touch still has canvas capture.
        const rect=app.canvas.getBoundingClientRect();
        const hit=globalThis.document?.elementFromPoint?.(
          rect.left+drag.lastPoint.x*rect.width/view.width,
          rect.top+drag.lastPoint.y*rect.height/view.height);
        if(!hit||hit===app.canvas){
          const next=cameraX+delta.x/fit.scale,maxX=Math.max(0,fieldArt.field.worldWidthPx-(app.screen.width-24)/fit.scale);
          const nextX=fieldArt.field.wrapWidthPx?wrapRaisingCamera(next,fieldArt.field.wrapWidthPx):clamp(next,0,maxX);
          const nextY=clamp(cameraY-delta.y,fit.scrollMinY??0,fit.scrollMaxY??0);
          if(nextX!==cameraX||nextY!==cameraY){
            cameraX=nextX;cameraY=nextY;
            layoutFieldArt();
            // Reproject the stationary pointer AFTER both camera axes move,
            // so the carried actor and its eventual drop stay under the hand.
            const point=screenToNativeGround(drag.lastPoint);
            if(point){
              const pointer={...point,cameraX:cameraX/fieldArt.field.nativePixelWorldScale,inside:true,checkpoint:drag.tutorialCheckpoint};
              if(drag.nativeHand)source.intents.updateHand?.(drag.creatureId,pointer);
              source.intents.updateCarry?.(drag.creatureId,pointer);
            }
          }
        }
      }
    }
    fieldArt?.update(ticker.deltaMS);
    careElapsed+=Math.min(100,Math.max(0,ticker.deltaMS));
    careFx.clear();
    const lifecycle=source.getLifecycleFrame?.()?.evolution;
    const activeFrame=lifecycle?source.getActorFrame?.(lifecycle.instanceId)?.evolution:null;
    const covered=!!activeFrame&&activeFrame.phase>=1;
    drawFood(covered);
    drawWaste();
    drawCareTool(ticker.deltaMS);
    evolutionGlow.clear();
    evolutionBackdrop.clear();evolutionWriting.visible=covered&&activeFrame.target>=0&&activeFrame.phase>=2;
    if(covered){
      evolutionBackdrop.rect(0,0,app.screen.width,app.screen.height).fill(evolutionWriting.visible?0x08163f:0x000000);
      if(evolutionWriting.visible){
        ensureEvolutionGlyphs();
        evolutionGlyphBand?.update({width:app.screen.width,height:app.screen.height,
          totalFrames:activeFrame.totalFrames,reducedMotion:reducedMotion||prefersReducedMotion()});
        for(let i=0;i<5;i++)evolutionBackdrop.rect(0,i*app.screen.height/5,app.screen.width,app.screen.height/15).fill(i%2?0x0c205b:0x102b77);
        evolutionWords.forEach((word,index)=>{const i=EVOLUTION_TEXT_ROWS[index].row;word.x=((i*113+activeFrame.totalFrames*(i%2?1:-1))%(app.screen.width+220)+app.screen.width+220)%(app.screen.width+220)-150;word.y=evolutionWritingY(i,app.screen.height);});
      }
    }
    careFx.visible=!covered;
    for(const g of foodGraphics.values())g.visible=!covered;for(const g of wasteGraphics.values())g.visible=g.careShadow.visible=!covered;
    const trainingLabels=[],propUses=[];
    const autoCare=fieldArt?.threeScene ? source.getAutoCareFrame?.() ?? null : null;
    // A riding partner is drawn above its normal ground-level sprite.
    const passengerLift=scale=>Math.max(18,10*scale);
    readPartnerLife(covered);
    drawAwakeningCrests(covered);stepAwakeningCeremonies();
    for (const [creatureId, entry] of actors) {
      entry.root.visible=!covered||creatureId===lifecycle?.instanceId;
      const native=actorFrameFor(creatureId);
      if (!covered && native?.state === 8 && !entry.stroking) fieldSound('stroke');
      entry.stroking = native?.state === 8;
      if (native) {
        const sleeping = native.state === 4 && native.speciesIndex >= 8;
        if (!covered && sleeping && entry.sleeping === false) fieldSound('sleep');
        entry.sleeping = sleeping;
        const collapsed = (native.state === 18 || native.state === 19) && native.speciesIndex >= 8;
        if (!covered && collapsed && entry.collapsed !== true) fieldSound('collapse-alert');
        entry.collapsed = collapsed;
        const working = native.training?.phase === 0 && native.training.lanes.some(lane =>
          lane.stage >= 2 && lane.command && lane.command.outcome !== 'BLOCKED');
        if (!covered && working && entry.working === false) fieldSound('training');
        entry.working = working;
        // CAGE_PROPS_20261222: a partner at its cage's furniture. The scene moves the prop; the ear gets the same beat.
        const use = native.propUse;
        if (use) {
          propUses.push({ id: creatureId, instanceId: native.cageInstanceId, ...use });
          // Only a blow the player can see is heard: not off the screen, not behind the story or its map.
          const at = entry.root.position, inView = at.x > 0 && at.x < app.screen.width && at.y > 0 && at.y < app.screen.height;
          if (!covered && inView && entry.propHits != null && use.hits > entry.propHits
            && !globalThis.document?.querySelector?.('.cm-vn:not([hidden]), .cm-story-map:not([hidden])')) fieldSound(RANCH_CAGE_PROP_ROUTINE[use.kind].sound);
          // The act is drawn from its first frame: its sheet streams in while the partner still walks there.
          if (entry.propHits == null) void entry.nativeFramePresenter?.ensureFrame?.({ sequenceId: RANCH_CAGE_PROP_ROUTINE[use.kind].sequence })?.catch?.(() => {});
        }
        entry.propHits = use ? use.hits : null;
        // Up on the belt, into the saddle and down again: the drawing glides there, the partner stays on its spot.
        // On a run or a jump the routine itself says where, frame by frame.
        const mount = use?.mount, glide = use?.exact || reducedMotion || prefersReducedMotion() ? 1 : 1 - Math.exp(-Math.min(100, ticker.deltaMS) / 75);
        if (mount?.some(v => v !== 0) || entry.propMount) {
          entry.propMount ??= [0, 0, 0];
          entry.propMount.forEach((v, i) => { entry.propMount[i] = v + ((mount?.[i] ?? 0) - v) * glide; });
          if (!mount?.some(v => v !== 0) && entry.propMount.every(v => Math.abs(v) < .05)) entry.propMount = null;
          // Lying or sitting, not riding: only then does the thing under it count as its floor (ranchThreeScene.js).
          if (use?.on) entry.propSeat = RANCH_CAGE_PROP_ROUTINE[use.kind].rest === true;
        }
      }
      drawNativeFeedback(entry,native,covered,'feedback');
      // On failure the condition persists. Its bubble can cover the entire
      // result glyph, so yield that space until the native reaction ends.
      const failedTreatment=native?.treatment?.success===false;
      drawNativeFeedback(entry,native,covered||failedTreatment,'statusFeedback');
      // OVL18 02110FB0: native stars in the recovery cages, same effect bank as the icons.
      drawNativeFeedback(entry,native,covered,'recoveryStars');
      drawTreatment(entry,native?.treatment,covered);
      drawPassageVisit(entry,native?.visitingPassage,covered);
      if(!covered&&native?.training?.phase===0&&native.positionQ12){
        const point=raisingNativeToScreen(native.positionQ12,fieldArt?.field,view,cameraX),scale=getRaisingNativePixelScale(fieldArt?.field,view);
        if(point)native.training.lanes.forEach((lane,index)=>{if(lane.stage>=2&&lane.command&&lane.command.outcome!=='BLOCKED')
          trainingLabels.push({creatureId,id:`${creatureId}:${index}`,command:lane.command,x:point.x,y:point.y-(22+lane.rise/4096)*scale,alpha:Math.max(0,lane.alpha/31),scale});});
      }
      if(native?.positionQ12&&fieldArt?.field?.presentationMode==='NATIVE_RANCH'&&(drag?.creatureId!==creatureId||drag?.carried||drag?.nativeHand)) {
        // A blow at the bag is drawn a step closer; the partner itself stays on its spot.
        const away=entry.propMount,lean=reducedMotion||prefersReducedMotion()?0:native.propUse?.lean??0;
        const standing=lean||away?[native.positionQ12[0]+(lean+(away?.[0]??0))*4096,native.positionQ12[1]+(away?.[1]??0)*4096,native.positionQ12[2]??0]:native.positionQ12;
        const point=raisingNativeToScreen(standing,fieldArt.field,view,cameraX);
        // A folded ring orders by screen row, so the second band draws in front.
        entry.root.position.set(point.x,point.y);entry.root.zIndex=native.state===6?100000:fieldArt?.field?.fold?Math.round(point.y):Math.round(native.positionQ12[1]/4096);
        // Up on a machine it is drawn over a wall tile; floor and light stay those of the spot it stands on.
        alignThreeGround(entry.root,point,native.positionQ12);
        entry.root.threeOnMachine=Boolean(away);
        entry.root.threeSeatLift=away&&entry.propSeat?away[2]:0;
        entry.shadow?.scale.set(native.state===6?3277/4096:1);
      }
      if (entry.nativeFramePresenter) {
        const frame=actorFrameFor(creatureId);
        // Profile changes may precede asynchronous texture loading. Never
        // apply one species' frame index to another species' atlas.
        if (frame && `championship:creature:species-${String(frame.speciesIndex).padStart(3,"0")}`===entry.speciesId&&residentFrameReady(entry,frame))
          {entry.nativeFramePresenter.setGrounded?.(Boolean(entry.propMount||native?.propUse||autoCare?.cleaners?.some(bot=>bot.rider===creatureId)));
          const visualFrame=entry.nativeFramePresenter.apply(frame);if(entry.sprite){
            if(entry.nativeScale!==null)applyNativeCharacterCellGeometry(entry.sprite,visualFrame);
            // A winged partner flies part of its way (wingFlightArt.js): the body goes up, the shadow stays.
            entry.visualLift=(frame.positionQ12?.[2]??0)/4096+(entry.propMount?.[2]??0)+(visualFrame?.flightLift??0);
            const flip=ranchTravelFlip(entry.travel??={},frame)&&!visualFrame?.facingLocked;
            const geometry=entry.nativeScale!==null?actorGeometry(entry,visualFrame?.geometry,flip):null;
            if(geometry){entry.sprite.scale.set(geometry.spriteScale);entry.baseSpriteScale=geometry.spriteScale;entry.sprite.x=geometry.offset.x;decorateActor(entry,geometry);}
            if(entry.nativeScale!==null)entry.root.scale.x=Math.abs(entry.root.scale.x);
            entry.sprite.y=(geometry?.offset.y??0)-entry.visualLift;
            // Main is authored facing left; the original body bit mirrors it.
            entry.sprite.scale.x=Math.abs(entry.sprite.scale.x)*raisingTurn(entry,flip,visualFrame?.facingLocked===true);
          }}
      } else if (entry.characterController) {
        const snapshot = entry.characterController.update(ticker);
        if (entry.characterReactionActive && snapshot.cycle >= 1) {
          entry.characterReactionActive = false;
          entry.characterController.setAnimation("idle");
        }
      } else if (entry.sprite?.playing) {
        entry.sprite.update(ticker);
      }
      drawEvolution(entry,native);
      const riding=autoCare?.cleaners?.some(bot=>bot.rider===creatureId);
      drawPartnerEmote(entry,covered,riding?passengerLift(entry.nativeScale):0);
      drawSleepZzz(entry,native,covered);
      drawCollapseBeacon(entry,native,covered,ticker.deltaMS);
    }
    const cageBadges=[],automationEvents=[];
    if(!covered&&fieldArt?.field){
      const nativeScale=getRaisingNativePixelScale(fieldArt.field,view),lift=fieldArt.field.view?.screenLift??16*Math.cos(52*Math.PI/180);
      const groundLift=(q12)=>fieldArt.threeScene?(fieldArt.threeScene.groundHeight(q12[0]/4096,q12[1]/4096)??0)*lift*nativeScale:0;
      // One small countdown per running machine, floating just over it (never a banner over the cage).
      for(const tag of source.getCageAutomation?.()??[]){
        if(!tag.positionQ12)continue;
        const point=raisingNativeToScreen(tag.positionQ12,fieldArt.field,view,cameraX);
        if(!point)continue;
        const floorY=point.y-groundLift(tag.positionQ12);
        let y=floorY-tag.lift*nativeScale;
        if(tag.kind==='CLEAN' && autoCare?.cleaners?.some(bot=>bot.key===tag.id && bot.rider)){
          // The usual countdown sits directly on the passenger. Clear both
          // the rider and its emote, or tuck the label below near the top HUD.
          const above=y-Math.max(58,30*nativeScale)-passengerLift(nativeScale);
          y=above>=80 ? above : floorY+Math.max(36,17*nativeScale);
        }
        cageBadges.push({...tag,x:point.x,y});
      }
      for(const event of source.getAutomationEvents?.()??[]){
        const point=event.positionQ12?raisingNativeToScreen(event.positionQ12,fieldArt.field,view,cameraX):null;
        if(point)automationEvents.push({serial:event.serial,kind:event.kind,x:point.x,y:point.y-groundLift(event.positionQ12),
          bits:event.bits??0,affection:event.affection??0,meat:event.meat??0,machine:event.machine??null,instanceId:event.instanceId??null});
      }
    }
    const space=covered?null:layoutPartnerIndicators(trainingLabels.length>0,cageBadges);
    onTrainingFrame(trainingLabels,space);
    if(!covered&&fieldArt?.field)reactToMachines(source.getAutomationEvents?.()??[]);
    careNotices=onCageBadgeFrame(cageBadges,automationEvents,space);
    if(fieldArt?.threeScene){
      const rendered=fieldArt.threeScene.render({
        bounds:raisingFieldViewport(fieldArt.field,view,12,cameraX),
        actors,food:foodGraphics,waste:wasteGraphics,covered,deltaMS:ticker.deltaMS,
        autoCare,propUses
      });
      productionArtLayer.visible=!rendered;
      backgroundLayer.visible=!rendered;
    }
    if(onActorFrame){
      // Developer-only readout. Screen pixels per native pixel, so a browser
      // check can size a gesture in the original's native units at any zoom.
      const fit=fieldArt?.field?raisingFieldViewport(fieldArt.field,view,12,cameraX):null;
      const nativeScreenPixels=fit&&fieldArt.field.nativePixelWorldScale>0?fit.scale*fieldArt.field.nativePixelWorldScale:null;
      // TUTORIAL_TOUCH_20261211: the lesson's drop pads on this canvas, so a touch check can aim at them.
      const lesson=source.getFrame().tutorial;
      const tutorialPads=lesson&&!lesson.finished&&lesson.action==="carry"&&fieldArt?.field?(lesson.targets??[]).map(t=>raisingNativeToScreen([t[0]*4096,t[1]*4096,0],fieldArt.field,view,cameraX)).filter(Boolean).map(p=>({x:p.x,y:p.y})):null;
      onActorFrame([...actors].map(([creatureId,entry])=>{
        const area=entry.root.hitArea,point=entry.root.toGlobal(new PIXI.Point(area.x+area.width/2,area.y+area.height/2));
        const native=source.getActorFrame?.(creatureId);
        // Where the drawn body starts and the feet stand, against the board's
        // top edge and the vertical scroll, so a check can tell a clipped body.
        const bodyTop=drawnBodyTop(entry);
        return {creatureId,x:point.x,y:point.y,state:native?.state,speciesIndex:native?.speciesIndex,nativeFrame:native?.nativeFrame,sequenceId:native?.sequenceId,nativeScreenPixels,
          bodyTop,footY:entry.root.y,nativeY:native?.positionQ12?native.positionQ12[1]/4096:null,
          boardTop:fit?.y??null,scrollY:fit?.scrollY??0,scrollMinY:fit?.scrollMinY??0,scrollMaxY:fit?.scrollMaxY??0,
          nativePositionQ12:native?.positionQ12,
          tutorialPads,
          groundScreen:native?.positionQ12?raisingNativeToScreen([native.positionQ12[0],native.positionQ12[1],0],fieldArt?.field,view,cameraX):null};
      }));
    }
  }

  function drawNativeFeedback(entry,native,covered,kind){
    const feedback=native?.[kind],cell=feedbackArt?.getCell(feedback?.cell),key=kind+'Sprite';
    if(!cell||covered||!native.positionQ12){if(entry[key])entry[key].visible=false;return;}
    if(!entry[key]){entry[key]=new PIXI.Sprite();entry[key].eventMode='none';entry.root.addChild(entry[key]);}
    const sprite=entry[key];
    sprite.visible=true;sprite.texture=cell.texture;
    sprite.overhead=feedback.sequenceId===6;
    sprite.anchor.set(cell.origin[0]/cell.width,cell.origin[1]/cell.height);
    sprite.scale.set(1/(cell.pixelsPerNativePixel??1));
    const p=raisingNativeToScreen(feedback.positionQ12,fieldArt?.field,view,cameraX);
    const body=raisingNativeToScreen(native.positionQ12,fieldArt?.field,view,cameraX);
    const scale=entry.restScale??1,groundY=fieldArt?.field?.view?.groundScaleY??1;
    // Feedback rides upright with the body: undo the view pitch's ground scale.
    sprite.position.set((p.x-body.x)/scale,(p.y-body.y)/groundY/scale-feedback.positionQ12[2]/4096);
  }

  function screenToNativeGround(point){
    const native=raisingScreenToNative(point,fieldArt?.field,view,cameraX);
    return native&&fieldArt?.threeScene?fieldArt.threeScene.pickGroundNative(native,(x,y)=>source.getGroundSupport?.(x,y)??null):native;
  }

  function alignThreeGround(root,point,positionQ12){
    root.threeGroundAdmission=null;root.threeSupportOwner=null;root.threeGroundContact=null;
    if(!fieldArt?.threeScene||!point)return;
    root.threeGroundAdmission=source.getGroundSupport?.(positionQ12[0]/4096,positionQ12[1]/4096)??null;
    root.threeGroundContact=fieldArt.threeScene.groundContact?.(positionQ12[0]/4096,positionQ12[1]/4096,root.threeGroundAdmission)??null;
    const height=root.threeGroundContact?.height??fieldArt.threeScene.groundHeight(positionQ12[0]/4096,positionQ12[1]/4096,root.threeGroundAdmission);
    root.threeGroundScreen=point;root.threeGroundHeight=height;
    root.y=point.y-height*(fieldArt.field.view?.screenLift??16*Math.cos(52*Math.PI/180))*getRaisingNativePixelScale(fieldArt.field,view);
  }

  function drawWaste(){
    const waste=source.getWasteFrame?.()??[],live=new Set(waste.map(w=>w.slot));
    for(const [slot,g] of wasteGraphics)if(!live.has(slot)){g.careShadow.destroy();g.destroy();wasteGraphics.delete(slot);}
    const scale=getRaisingNativePixelScale(fieldArt?.field,view);
    if(!careArt.size||!(scale>0))return;
    const key=`waste-${carePose()}`,art=careArt.get(key),ellipse=careGroundEllipse(key);
    const canLand=wasteSampled && !reducedMotion;
    wasteSampled=true;
    for(const item of waste){let g=wasteGraphics.get(item.slot);
      if(!g){g=new PIXI.Sprite();g.eventMode='none';g.label='Waste';
        if(canLand && !item.sweep)g.arrivedAt=careElapsed;
        // Its contact shadow is a sibling drawn just under it (raisingCareGround.js): the sprite itself stays the 3D scene's root.
        g.careShadow=new PIXI.Graphics();g.careShadow.eventMode='none';g.careShadow.label='Waste contact shadow';
        actorLayer.addChild(g.careShadow,g);wasteGraphics.set(item.slot,g);}
      placeCare(g,art);// Owner 2026-10-10: 60% visual candidate; native cleanup hit area stays unchanged.
      const sweep=!reducedMotion&&item.sweep;
      const pull=sweep?sweep.progress**2:0;
      const size=1-.89*pull;
      g.width=art.width*scale*0.6*size;g.height=art.height*scale*0.6*size;
      if(g.arrivedAt!=null){
        const age=careElapsed-g.arrivedAt;
        if(sweep || reducedMotion || age>=260)g.arrivedAt=null;
        else {
          const stretch=dropScale(age);
          g.width*=stretch.x;g.height*=stretch.y;
        }
      }
      if(g.groundKey!==key){g.groundKey=key;g.groundShadowEllipses=ellipse?[ellipse]:null;drawCareGroundShadow(g.careShadow,ellipse);}
      const q=item.positionQ12;
      const at=sweep?[q[0]+(sweep.x*4096-q[0])*pull,q[1]+(sweep.y*4096-q[1])*pull,0]:q;
      const point=raisingNativeToScreen(at,fieldArt?.field,view,cameraX);
      if(point){g.position.set(point.x,point.y);g.zIndex=fieldArt?.field?.fold?Math.round(point.y):Math.round(at[1]/4096);alignThreeGround(g,point,at);
        g.careShadow.position.copyFrom(g.position);g.careShadow.scale.set(scale*0.6);g.careShadow.zIndex=g.zIndex-.5;
        if(sweep)g.careShadow.scale.set(scale*.6*size);}}
  }

  // Evolution uses the same streamed atlas contract as residents. Readiness
  // must precede apply(), including phase 0 when the target is still invisible.
  function evolutionLoadFailed(entry,token,error){
    if(disposed||entry.root.destroyed||entry.evolutionLoadToken!==token)return;
    entry.evolutionAssetState='error';entry.evolutionAssetError=error.message;reportResidentAssets();
    onFallback(`CHAMPIONSHIP_EVOLUTION_ART_FAILED ${entry.evolutionTarget}: ${error.message}`);
  }
  function loadEvolutionTarget(entry,e){
    const token=(entry.evolutionLoadToken??0)+1;entry.evolutionLoadToken=token;
    entry.evolutionSprite?.destroy();entry.evolutionSprite=null;entry.evolutionPresenter=null;
    entry.evolutionTarget=e.target;entry.evolutionPendingFrame=e.targetFrame;
    entry.evolutionAssetState='loading';entry.evolutionAssetError=null;reportResidentAssets();
    const active=()=>!disposed&&!entry.root.destroyed&&entry.evolutionActive&&entry.evolutionLoadToken===token;
    void (async()=>{
      let visual=null,attached=false;
      try{
        const speciesId=`championship:creature:species-${String(e.target).padStart(3,'0')}`;
        // The target streams with the sequence it is shown in (39), not its whole runtime.
        const ready=await characterBundle?.ensureSpecies?.(speciesId,{sequenceIds:e.targetFrame?[e.targetFrame.sequenceId]:[]});
        if(!active())return;
        if(!ready)throw Error(`RESIDENT_ART_UNAVAILABLE:${speciesId}`);
        visual=characterBundle.createActor({speciesId,side:'main',presentation:'raising',reducedMotion:false});
        if(!visual)throw Error(`RESIDENT_ART_UNAVAILABLE:${speciesId}`);
        if(e.targetFrame&&visual.nativeFramePresenter?.ensureFrame)await visual.nativeFramePresenter.ensureFrame(e.targetFrame);
        if(!active())return;
        entry.evolutionSprite?.destroy();
        entry.evolutionSprite=visual.sprite;entry.evolutionPresenter=visual.nativeFramePresenter;
        entry.evolutionSizing=visual.nativeSizing;entry.evolutionEntity=visual.entityId;
        const geometry=getRaisingNativeActorGeometry(visual.sprite,visual.nativeSizing,getRaisingNativePixelScale(fieldArt?.field,view));
        visual.sprite.scale.set(geometry?.spriteScale??120/352);entry.root.addChildAt(visual.sprite,2);attached=true;
        entry.evolutionPendingFrame=null;entry.evolutionAssetState='ready';reportResidentAssets();
      }catch(error){evolutionLoadFailed(entry,token,error);}
      finally{if(visual&&!attached)visual.sprite.destroy();}
    })();
  }
  function evolutionFrameReady(entry,frame,{retry=false}={}){
    const presenter=entry.evolutionPresenter;
    if(!presenter?.isFrameReady)return true;
    if(presenter.isFrameReady(frame)){
      if(entry.evolutionPendingFrame){entry.evolutionLoadToken=(entry.evolutionLoadToken??0)+1;
        entry.evolutionPendingFrame=null;entry.evolutionAssetState='ready';entry.evolutionAssetError=null;reportResidentAssets();}
      return true;
    }
    if(!retry&&entry.evolutionPendingFrame?.sequenceId===frame.sequenceId)return false;
    const token=(entry.evolutionLoadToken??0)+1;entry.evolutionLoadToken=token;
    entry.evolutionPendingFrame=frame;entry.evolutionAssetState='loading';entry.evolutionAssetError=null;reportResidentAssets();
    void Promise.resolve().then(()=>presenter.ensureFrame(frame)).then(()=>{
      if(disposed||entry.root.destroyed||entry.evolutionLoadToken!==token)return;
      entry.evolutionPendingFrame=null;entry.evolutionAssetState='ready';reportResidentAssets();
    },error=>evolutionLoadFailed(entry,token,error));
    return false;
  }

  function drawEvolution(entry,native){
    const e=native?.evolution;
    if(!e){if(entry.evolutionActive){entry.evolutionLoadToken=(entry.evolutionLoadToken??0)+1;
      entry.evolutionAssetState=null;entry.evolutionAssetError=null;entry.evolutionPendingFrame=null;reportResidentAssets();}
      if(entry.evolutionSprite){entry.evolutionSprite.destroy();entry.evolutionSprite=null;entry.evolutionPresenter=null;}
      if(entry.evolutionActive){if(entry.sprite){entry.sprite.visible=true;entry.sprite.filters=null;}entry.root.scale.set(entry.restScale??1);entry.evolutionActive=false;entry.evolutionTarget=null;}
      if(!source.getLifecycleFrame?.()?.evolution)evolutionCamera=null;return;}
    entry.evolutionActive=true;
    if(!evolutionCamera||evolutionCamera.id!==source.getLifecycleFrame?.()?.evolution?.instanceId){
      const fit=raisingFieldViewport(fieldArt.field,view);const max=Math.max(0,fieldArt.field.worldWidthPx-(app.screen.width-24)/fit.scale);
      evolutionCamera={id:source.getLifecycleFrame?.()?.evolution?.instanceId,start:cameraX,
        target:clamp(bandWorldX(fieldArt.field,native.positionQ12[0]/4096)-(app.screen.width-24)/fit.scale/2,0,max)};}
    if(e.phase===0){cameraX=evolutionCamera.start+(evolutionCamera.target-evolutionCamera.start)*e.elapsed/15;layoutFieldArt();}
    if(e.target>=0&&entry.evolutionTarget!==e.target)loadEvolutionTarget(entry,e);
    const enlarge=e.phase===0?0:e.phase===1?Math.min(19,e.elapsed)/19:e.phase===7?Math.max(0,1-e.elapsed/30):1;
    const point=raisingNativeToScreen(native.positionQ12,fieldArt.field,view,cameraX);
    entry.root.position.set(point.x,point.y+(app.screen.height/2-point.y)*enlarge);
    entry.root.scale.set((entry.restScale??1)*(1+19*204/4096*enlarge));
    if(entry.sprite){entry.sprite.visible=e.target<0?!e.reveal:!e.reveal||!entry.evolutionSprite;entry.sprite.filters=e.phase>=2&&e.phase<=4?[silhouette]:null;}
    if(entry.evolutionSprite){entry.evolutionSprite.visible=e.reveal;
      entry.evolutionSprite.filters=e.phase<=4?[silhouette]:null;
      if(e.targetFrame&&evolutionFrameReady(entry,e.targetFrame)){const frame=entry.evolutionPresenter?.apply(e.targetFrame);
        if(entry.nativeScale!==null&&e.reveal){
          applyNativeCharacterCellGeometry(entry.evolutionSprite,frame);
          const geometry=getRaisingNativeActorGeometry(entry.evolutionSprite,entry.evolutionSizing,entry.nativeScale,{frameGeometry:frame?.geometry,displayScale:raisingOriginalBodyScale(entry.evolutionEntity,entry.evolutionSizing),displayOffset:raisingOriginalBodyOffset(entry.evolutionEntity,entry.evolutionSizing)});
          if(geometry){entry.evolutionSprite.scale.set(geometry.spriteScale);entry.evolutionSprite.position.set(geometry.offset.x,geometry.offset.y);}
        }}}
    const center={x:entry.root.x,y:entry.root.y-24*(entry.restScale??1)};
    if(e.phase>0&&e.phase<7){
      const radius=34*(entry.restScale??1);
      if(e.phase>=2&&e.target>=0)evolutionGlow.ellipse(center.x,entry.root.y,radius*1.5,radius/3).stroke({color:0x005ace,width:4,alpha:0.8});
      if(e.phase>=3)for(let i=0;i<28;i++){
        const phase=(i*17+e.elapsed*4)%120,angle=i*2.3999;
        const x=center.x+Math.cos(angle)*radius*(phase/120),y=entry.root.y-phase*(entry.restScale??1);
        evolutionGlow.rect(x,y,2,4).fill({color:e.target<0?0xffffff:e.phase<=4?0x48fa6b:0x00baff,alpha:1-phase/130});
      }
      if(!reducedMotion&&(e.phase===4||e.phase===5))evolutionGlow.rect(0,0,app.screen.width,app.screen.height).fill({color:0xffffff,alpha:e.phase===4?Math.min(1,e.elapsed/4):Math.max(0,1-e.elapsed/8)});
    }
  }

  function drawTreatment(entry,treatment,covered) {
    if(!entry.treatmentGlyph){entry.treatmentGlyph=new PIXI.Graphics();entry.treatmentGlyph.eventMode='none';entry.root.addChild(entry.treatmentGlyph);}
    const g = entry.treatmentGlyph;
    g.visible = Boolean(treatment) && !covered;
    if (!g.visible) return;
    // A successful treatment first shows which item was used and then
    // the existing confirmation. A failed attempt retains its own glyph.
    if(treatment.success&&!reducedMotion&&treatment.elapsed<33){
      entry.treatmentSuccess=null;
      g.clear();
      drawCareSuccess(g,treatment.kind===0,treatment.elapsed/33);
    } else if (entry.treatmentSuccess !== treatment.success) {
      entry.treatmentSuccess = treatment.success;
      g.clear();
      drawRanchPixels(g, EMOTE_ICONS[treatment.success ? 'treated' : 'failed'], 2, -9, -9);
    }
    g.position.set(0, -(entry.nativeSizing?.height ?? 28) - 8);
    g.alpha = reducedMotion ? 1 : 1 - (treatment.frame % 4) * 0.1;
  }

  // Owner 2026-10-27: a partner heading to look at a newly opened passage
  // shows a small pixel "!" bubble.
  // Partner life (Owner 2026-10-28): a tapped partner squashes, hops and shows
  // its mood; partners who meet show 🎵 (friends) or ⚡ (rivals) together; a
  // find shows a gift. Pixel icons are drawn here, so no emoji font is needed.
  const MOOD_FACES={
    love:['faceHeartEyes','faceKiss','faceBlush','heart'],
    happy:['faceGrin','faceLaugh','faceWink','faceTongueWink','faceTongueSquint','faceSmile','note'],
    energetic:['faceStarEyes','faceGrin','faceTongueSquint','faceLaugh','sparkle'],
    calm:['faceSmile','faceBlush','faceWink'],
    hungry:['faceYum','faceDrool','meat'],
    sleepy:['faceYawn','faceSleepy','zzz'],
    unwell:['faceSweat','faceTeary','faceTearSmile'],
    gloomy:['faceTearSmile','faceSweat','faceTeary']
  };
  const moodFace=(mood,seq=0)=>{const faces=MOOD_FACES[mood]??MOOD_FACES.calm;return faces[Math.abs(seq|0)%faces.length];};
  function createEmote(icon,label=null){
    const rows = EMOTE_ICONS[icon] ?? EMOTE_ICONS.smile;
    const px = icon === 'zzz' || icon === 'anger' ? 2 : 3;
    const w = Math.max(...rows.map(row => row.length)) * px, h = rows.length * px, pad = 6;
    const bubble=new PIXI.Container({label:'partner emote '+icon});bubble.eventMode='none';
    const box=new PIXI.Graphics(),bw=w+pad*2,bh=h+pad*2;
    // Pixel-stepped corners and a two-pixel tail, the bubble's anchor at the tail tip.
    box.rect(-bw/2+2,-bh-6,bw-4,bh).rect(-bw/2,-bh-4,bw,bh-4).fill({color:0x2a1e3f})
      .rect(-bw/2+4,-bh-4,bw-8,bh-4).rect(-bw/2+2,-bh-2,bw-4,bh-8).fill({color:0xffffff})
      .rect(-4,-6,8,2).rect(-2,-4,4,2).rect(-1,-2,2,2).fill({color:0x2a1e3f}).rect(-2,-6,4,2).fill({color:0xffffff});
    const art=new PIXI.Graphics();
    drawRanchPixels(art, rows, px);
    art.pivot.set(w/2, h/2);
    art.position.set(0, -bh-6+pad+h/2);
    if (icon === 'anger') bubble.pulse = art;
    bubble.addChild(box,art);bubble.art=art;
    if (label) {
      const count = new PIXI.Graphics();
      drawRanchCount(count, label);
      count.position.set(Math.round(bw/2)-2, -bh+2);
      bubble.addChild(count);
    }
    return bubble;
  }
  function showPartnerEmote(entry,icon,{ms=1700,label=null}={}){
    if(!entry)return;
    entry.emote?.destroy({children:true});
    entry.emote=createEmote(icon,label);entry.emoteStart=performance.now();entry.emoteMs=ms;emoteLayer.addChild(entry.emote);
  }
  // AUTO_CARE_3D_20261103: partners react to the machines -- a heart for the meat that just landed, a "?"
  // at a passing robot, a happy note when a baby hops on for a ride. Presentation only, no RNG.
  let machineEventSerial=null;
  function reactToMachines(events){
    const newest=events.reduce((max,event)=>Math.max(max,event.serial),0);
    if(machineEventSerial===null){machineEventSerial=newest;return;}
    for(const event of events){
      if(event.serial<=machineEventSerial)continue;
      const entry=event.instanceId?actors.get(event.instanceId):null;
      if(!entry)continue;
      if(event.kind==='FEED'){if(!reducedMotion&&!prefersReducedMotion())entry.hopStart=performance.now();showPartnerEmote(entry,'heart',{ms:1600});}
      else if(event.kind==='CURIOUS')showPartnerEmote(entry,'question',{ms:1500});
      else if(event.kind==='RIDE')showPartnerEmote(entry,'note',{ms:1800});
    }
    machineEventSerial=Math.max(machineEventSerial,newest);
  }
  function readPartnerLife(covered){
    const life=source.getPartnerLife?.();if(!life)return;
    const events=life.events??[];
    if(partnerEventSeq===null){partnerEventSeq=events.at(-1)?.seq??0;return;}
    for(const event of events){
      if(event.seq<=partnerEventSeq)continue;
      partnerEventSeq=event.seq;if(covered)continue;
      if(event.kind==='tap'){const entry=actors.get(event.partnerId);if(!entry)continue;
        if(!reducedMotion&&!prefersReducedMotion())entry.hopStart=performance.now();
        showPartnerEmote(entry,moodFace(event.mood,event.seq),{label:event.gained?'+'+event.gained:null});}
      // Night disturbance (2026-11-02): a partner woken from its sleep is cross.
      else if(event.kind==='disturbed')showPartnerEmote(actors.get(event.partnerId),event.seq%2?'faceDevil':'anger',{ms:1900});
      else if(event.kind==='greeting'){const icon=event.relation==='rival'?(event.seq%2?'faceDevil':'bolt'):(event.seq%2?'faceGrin':'note');
        for(const id of [event.a,event.b])showPartnerEmote(actors.get(id),icon,{ms:1800});}
      else if(event.kind==='find'){
        for(const id of [event.entry?.partnerId,event.entry?.partnerB].filter(Boolean))showPartnerEmote(actors.get(id),'gift',{ms:1500,label:'×'+(event.entry?.quantity??1)});
        announcePartnerFind(event);}
      if(event.kind==='tap')app.canvas?.dispatchEvent(new CustomEvent('cm-fx',{bubbles:true,detail:{kind:'toggle'}}));
    }
  }
  // The DOM shell flies the item from here to its tool key (main.js).
  function announcePartnerFind(event){
    const canvas=app.canvas;if(!canvas?.isConnected)return;
    const entry=actors.get(event.entry?.partnerId),visible=entry?.visibleGeometry,rect=canvas.getBoundingClientRect();
    const head=entry?entry.root.toGlobal({x:visible?visible.x+visible.width/2:0,y:visible?visible.y:-60}):{x:app.screen.width/2,y:app.screen.height*.6};
    const sx=rect.width/Math.max(1,app.screen.width),sy=rect.height/Math.max(1,app.screen.height);
    canvas.dispatchEvent(new CustomEvent('cm-partner-find',{bubbles:true,detail:{x:rect.left+head.x*sx,y:rect.top+head.y*sy,find:event}}));
  }
  // A partner turning round eases through edge-on (grounding/facingTurn.js); -1 .. 1.
  function raisingTurn(entry,flip,locked=false){
    return stepFacingTurn(entry.turn??={},flip?-1:1,performance.now(),{instant:locked||reducedMotion||prefersReducedMotion()});
  }

  // Resolve overhead space only after all bodies and feedback have this
  // tick's geometry. The card opens on selection, before the next HUD poll.
  let indicatorArea=null,careNotices=null;
  function layoutPartnerIndicators(training,badges){
    let any=training||badges.length>0;
    for(const e of actors.values()){
      if(e.emote||e.sleepZ?.visible||e.collapseBeacon?.visible||e.treatmentGlyph?.visible||e.statusFeedbackSprite?.visible||(e.feedbackSprite?.visible&&e.feedbackSprite.overhead)){any=true;break;}
    }
    if(!any)return;
    const {width,height}=app.screen;
    const selected=latestFrame?.selection?.creatureId,now=performance.now();
    if(!indicatorArea||indicatorArea.selected!==selected||indicatorArea.width!==width||
        indicatorArea.height!==height||now-indicatorArea.at>=250){
      const rect=canvasCssRect(),band=getClearBand();
      const sy=height/(rect?.height||height);
      // On wide screens the companion card sits beside the field. Only
      // exclude its own rectangle, not the entire row across the board.
      const card=selected&&rect?.width?band?.companion:null;
      const sx=width/(rect?.width||width);
      const side=card&&card.width<rect.width*.75
        ? {x:(card.left-rect.left)*sx,y:(card.top-rect.top)*sy,width:card.width*sx,height:card.height*sy}:null;
      const header=selected&&band&&!side?Math.max(60,band.top):60;
      const top=Math.max(2,(header-(rect?.top??0))*sy+2);
      const bottom=band&&rect&&band.bottom>rect.top+72/sy?Math.min(height-2,(band.bottom-rect.top)*sy-2):height-2;
      indicatorArea={width,height,side,selected,at:now,left:2,right:width-2,top:bottom-top>72?top:2,bottom};
    }
    const occupied=indicatorArea.side?[indicatorArea.side]:[];
    // Training labels can avoid earlier notices. Actor signals ignore both.
    if(careNotices?.length)occupied.push(...careNotices);
    // The clock is anchored to a moving machine. Reserve its label and
    // pointer at the largest text size without measuring DOM every frame.
    for(const tag of badges)occupied.push({x:tag.x-40,y:tag.y-24,width:80,height:32});
    const bodies=training?new Map():null;
    for(const [key,e] of actors){
      const visible=e.visibleGeometry;
      if(!e.root.visible||!visible)continue;
      const a=e.root.toGlobal({x:visible.x,y:visible.y-(e.visualLift??0)-(e.hopLift??0)});
      const b=e.root.toGlobal({x:visible.x+visible.width,y:visible.y+visible.height-(e.visualLift??0)});
      const onScreen=b.x>=0&&a.x<=width&&b.y>=0&&a.y<=height;
      const body={x:a.x,y:a.y,width:b.x-a.x,height:b.y-a.y};
      if(onScreen){bodies?.set(key,body);occupied.push(body);}
      // Keep the crest's tap target and contact effects in place.
      const effect=e.feedbackSprite;
      for(const mark of [crests.get(key),e.recoveryStarsSprite,effect?.overhead?null:effect]){
        if(onScreen&&mark?.visible)occupied.push(mark.getBounds());
      }
      // An owner keeps the same anchor even during crossings or a camera pan.
      // Only multiple signals on this one partner stack, in a fixed order.
      let bottom=a.y-4-(e.rideLift??0);
      for(const node of [e.statusFeedbackSprite,e.emote,effect?.overhead?effect:null,e.treatmentGlyph]){
        if(!node?.visible||node.destroyed)continue;
        const bounds=node.getBounds(),origin=node.getGlobalPosition();
        // Reserve the full spring envelope. A count extends to the right of
        // the bubble, but the pointer at the local origin stays on centre.
        const emote=node===e.emote,scale=emote?1.1/node.scale.x:1;
        const inset=node===e.statusFeedbackSprite?Math.floor(bounds.width/12):0;
        const box={x:origin.x+(bounds.x-origin.x)*scale+inset,y:origin.y+(bounds.y-origin.y)*scale+inset,
          width:bounds.width*scale-2*inset,height:bounds.height*scale-2*inset};
        const placed=anchorPartnerSignal(body,box,bottom,emote?origin:null);
        bottom=placed.y-2;
        if(onScreen)occupied.push(placed);
        const local=node.parent.toLocal({x:origin.x+placed.x-box.x,y:origin.y+placed.y-box.y});
        node.position.set(local.x,local.y);
      }
      // The little Zs already animate relative to the sleeper's face.
      if(onScreen&&e.sleepZ?.visible)occupied.push(e.sleepZ.getBounds());
      if(onScreen&&e.collapseBeacon?.visible)occupied.push(e.collapseBeacon.getBounds());
    }
    return {area:indicatorArea,bodies,occupied};
  }

  function drawPartnerEmote(entry,covered,rideLift){
    const now=performance.now();
    // Squash-and-stretch hop on the native sprite (the 3D billboard follows it).
    if(entry.hopStart&&entry.sprite&&entry.baseSpriteScale){
      const t=(now-entry.hopStart)/420;
      if(t>=1||covered){entry.hopStart=null;entry.hopLift=0;}
      else{const wave=Math.sin(t*Math.PI*2)*(1-t);
        // Multiplies what is drawn, so a hop during a turn keeps the turn.
        entry.sprite.scale.set(entry.sprite.scale.x*(1+.16*wave),entry.baseSpriteScale*(1-.14*wave));
        entry.hopLift=Math.sin(Math.min(1,t*1.25)*Math.PI)*10;
        entry.sprite.y-=entry.hopLift;}
    }
    entry.rideLift=rideLift;
    const bubble=entry.emote;if(!bubble)return;
    const age=now-entry.emoteStart;
    if(covered||!entry.root.visible||age>entry.emoteMs||bubble.destroyed){bubble.destroy({children:true});entry.emote=null;return;}
    const visible=entry.visibleGeometry;
    const head=entry.root.toGlobal({x:visible?visible.x+visible.width/2:0,y:visible?visible.y:-90});
    const local=emoteLayer.toLocal(head);bubble.position.set(local.x,local.y-4-rideLift);
    // Spring pop with a small overshoot, then a fade over the last 300 ms.
    const k=Math.min(1,age/260),back=1.70158;
    bubble.scale.set(Math.max(.01,1+(back+1)*(k-1)**3+back*(k-1)**2));
    bubble.alpha=Math.max(0,Math.min(1,(entry.emoteMs-age)/300));
    // An angry vein throbs (0.9 <-> 1.15) for as long as it shows.
    if(bubble.pulse&&!bubble.pulse.destroyed)bubble.pulse.scale.set(reducedMotion||prefersReducedMotion()?1:1.025+.125*Math.sin(age/95));
  }
  // A sleeping partner (native state 4) breathes out Zs that drift up and right, small to large,
  // without a bubble; any reaction bubble takes the head while it shows. An egg (species 0-7) never does.
  function drawSleepZzz(entry,native,covered){
    const asleep=native?.state===4&&native.speciesIndex>=8&&!covered&&entry.root.visible&&!entry.emote&&!native?.evolution;
    if(!asleep){if(entry.sleepZ){entry.sleepZ.visible=false;}return;}
    if(!entry.sleepZ||entry.sleepZ.destroyed){
      entry.sleepZ=new PIXI.Container({label:'partner sleep zzz'});entry.sleepZ.eventMode='none';
      for (const px of [1, 1.5, 2]) {
        const z = new PIXI.Graphics();
        drawRanchPixels(z, EMOTE_ICONS.sleepZ, px, -3*px, -4*px);
        entry.sleepZ.addChild(z);
      }
      emoteLayer.addChild(entry.sleepZ);entry.sleepStart=performance.now();
    }
    const bubble=entry.sleepZ;bubble.visible=true;
    const visible=entry.visibleGeometry;
    const head=entry.root.toGlobal({x:visible?visible.x+visible.width*.62:8,y:visible?visible.y+visible.height*.18:-40});
    const local=emoteLayer.toLocal(head);bubble.position.set(local.x,local.y);
    const still=reducedMotion||prefersReducedMotion(),t=(performance.now()-entry.sleepStart)/2400;
    bubble.children.forEach((z,i)=>{
      const phase=still?0.35+i*.22:((t+i/3)%1),ease=1-(1-phase)**2;
      z.position.set(4+i*7+ease*10,-4-i*9-ease*16);
      z.alpha=still?1:Math.min(1,phase*4)*Math.min(1,(1-phase)*3);
      z.scale.set(.75+ease*.4);
    });
  }
  // Batch 1 (2026-12-27): collapsed partner (native state 18 or stabilized state 19) shows a pulsing
  // SOS beacon badge on emoteLayer and a subtle distress tremor (disabled under reduced motion).
  function drawCollapseBeacon(entry, native, covered, deltaMS) {
    const collapsed = (native?.state === 18 || native?.state === 19) && native.speciesIndex >= 8 && !covered && entry.root.visible && !native?.evolution;
    if (!collapsed) {
      if (entry.collapseBeacon) entry.collapseBeacon.visible = false;
      entry.collapsePhase = 0;
      return;
    }
    const paused = native.state === 19;
    if (!entry.collapseBeacon || entry.collapseBeacon.destroyed) {
      const box = new PIXI.Container({ label: 'partner collapse beacon' });
      box.eventMode = 'none';
      const ring = new PIXI.Graphics();
      const badge = new PIXI.Graphics();
      box.addChild(ring, badge);
      box._ring = ring;
      box._badge = badge;
      box._paused = null;
      emoteLayer.addChild(box);
      entry.collapseBeacon = box;
      entry.collapsePhase = 0;
    }
    const box = entry.collapseBeacon;
    box.visible = true;
    const still = reducedMotion || prefersReducedMotion();
    const dt = Math.min(100, Math.max(0, Number(deltaMS) || 16.67));
    entry.collapsePhase = still ? 0.5 : ((entry.collapsePhase ?? 0) + dt / 900) % 1;
    const pulse = still ? 0.5 : 0.5 - 0.5 * Math.cos(entry.collapsePhase * Math.PI * 2);
    if (box._paused !== paused) {
      box._paused = paused;
      const fill = paused ? 0x1fc7a8 : 0xff3b52;
      const rim = paused ? 0x0b4c42 : 0x261224;
      box._badge.clear()
        .circle(0, 0, 11).fill(fill).stroke({ color: rim, width: 2.5 })
        .roundRect(-2, -6.5, 4, 7.5, 1.5).fill(0xffffff)
        .circle(0, 4.5, 2).fill(0xffffff);
    }
    const ringColor = paused ? 0x45f0cf : 0xff4c61;
    box._ring.clear().circle(0, 0, 12 + pulse * 9).stroke({ color: ringColor, width: 2.5, alpha: still ? 0.55 : (1 - pulse) * 0.85 });
    const visible = entry.visibleGeometry;
    const head = entry.root.toGlobal({ x: visible ? visible.x + visible.width * 0.5 : 0, y: visible ? visible.y - 14 : -48 });
    const local = emoteLayer.toLocal(head);
    const bob = still ? 0 : Math.sin(entry.collapsePhase * Math.PI * 2) * 3;
    box.position.set(local.x, local.y + bob);
    if (!still && !paused && entry.sprite && !entry.sprite.destroyed) {
      entry.sprite.x += Math.sin(entry.collapsePhase * Math.PI * 10) * 1.1;
    }
  }
  function drawPassageVisit(entry,visiting,covered) {
    if (!entry.visitGlyph) {
      if (!visiting) return;
      entry.visitGlyph = new PIXI.Graphics();
      entry.visitGlyph.eventMode = 'none';
      drawRanchPixels(entry.visitGlyph, EMOTE_ICONS.passage, 2, -7, -10);
      entry.root.addChild(entry.visitGlyph);
    }
    entry.visitGlyph.visible = Boolean(visiting) && !covered;
    if (!entry.visitGlyph.visible) { entry.visitPhase = 0; return; }
    entry.visitPhase = (entry.visitPhase ?? 0) + 1;
    const bob = reducedMotion ? 0 : Math.round(Math.sin(entry.visitPhase / 9) * 2);
    entry.visitGlyph.y = -(entry.nativeSizing?.height ?? 28) - 20 + bob;
  }

  function drawFood(covered) {
    if(!careArt.size)return;
    const foods=source.getFoodFrame?.()??[],live=new Set(foods.map(f=>f.slot));
    for(const [slot,g] of foodGraphics)if(!live.has(slot)){g.destroy({children:true});foodGraphics.delete(slot);}
    const fit=raisingFieldViewport(fieldArt?.field,view,12,cameraX);
    const scale=(fieldArt?.field?.nativePixelWorldScale??1)*fit.scale;
    for(const food of foods) {
      let g=foodGraphics.get(food.slot);
      if(!g){
        g=new PIXI.Container();g.eventMode='none';g.label=['Bone-in meat','Protein capsule','Celebration platter','Birthday cake'][food.kind??(food.protein?1:0)];
        g.addChild(new PIXI.Graphics());// contact shadow, drawn for the picture shown (raisingCareGround.js)
        const sprite=new PIXI.Sprite();sprite.anchor.set(0.5,0.85);g.addChild(sprite);
        actorLayer.addChild(g);foodGraphics.set(food.slot,g);
      }
      const kind=food.kind??(food.protein?1:0),spoiled=food.freshness<=0;
      const art=careArt.get(foodPicture(kind,food.quarter,spoiled,carePose()));
      const sprite=g.children[1];placeCare(sprite,art);
      // Trigger only on an observed landing or bite. Loading an old portion,
      // changing freshness and reusing an empty slot are not bites.
      const landed=g.lastLift>0 && food.heightQ12===0;
      const bite=!spoiled && !food.heightQ12 && !g.lastLift &&
        kind===g.lastKind && food.remaining<g.lastRemaining;
      if(landed||bite){g.pressAt=careElapsed;g.pressAmount=landed ? .115 : .062;}
      if (bite) {
        g.biteAt = careElapsed;
        if (!covered) fieldSound(kind === 1 ? 'crunch' : 'bite');
      }
      if(spoiled || food.heightQ12 || kind!==g.lastKind || food.remaining>g.lastRemaining)g.biteAt=null;
      g.lastLift=food.heightQ12;g.lastKind=kind;g.lastRemaining=food.remaining;
      const t=(careElapsed-(g.pressAt??-1000))/260;
      const press=!reducedMotion&&!spoiled&&t<1?Math.sin(t*Math.PI*2)*(1-t)*g.pressAmount:0;
      sprite.width=art.width*(1+press*.52);sprite.height=art.height*(1-press);
      sprite.y=-food.heightQ12/4096;
      const air=Math.min(1,Math.max(0,-sprite.y/16));
      sprite.rotation=!reducedMotion&&kind===1?-.26*air:0;
      // A 32-unit plate can hide a small eater approaching the rear seats
      // at ±16. Keep its footprint constant across bites and spoilage.
      const servingScale=kind===2||kind===3?scale*.75:scale;
      const groundKey=foodContact(kind,food.quarter);
      if(g.groundKey!==groundKey){g.groundKey=groundKey;const ellipse=careGroundEllipse(groundKey);
        g.groundShadowEllipses=ellipse?[ellipse]:null;drawCareGroundShadow(g.children[0],ellipse);}
      const point=raisingNativeToScreen(food.positionQ12,fieldArt?.field,view,cameraX);
      if(point){g.position.set(point.x,point.y);g.scale.set(servingScale);g.zIndex=fieldArt?.field?.fold?Math.round(point.y):Math.round(food.positionQ12[1]/4096);alignThreeGround(g,point,food.positionQ12);
        if(!reducedMotion){
          if(spoiled)drawPantryFly(careFx,g,kind,food.quarter,food.slot,careElapsed,servingScale);
          else if(g.biteAt!=null)drawBite(careFx,g,kind,food.quarter,careElapsed-g.biteAt,servingScale);
        }
      }
    }
  }

  function drawCareTool(deltaMS) {
    if(!toolPreview)return;
    const tool=getSelectedTool();
    if(tool!=='clean')cleanFeedback=null;
    if(cleanFeedback){cleanFeedback.elapsed+=Math.min(100,Math.max(0,deltaMS));if(cleanFeedback.elapsed>=610)cleanFeedback=null;}
    const point=cleanFeedback?raisingNativeToScreen([cleanFeedback.point.x*4096,cleanFeedback.point.y*4096,0],fieldArt?.field,view,cameraX):pointerPreview;
    const inside=point&&point.x>=0&&point.y>=0&&point.x<=app.screen.width&&point.y<=app.screen.height;
    toolPreview.visible=tool==='clean'&&Boolean(inside&&(cleanFeedback||!pointerPreview?.touch||pointerPreview?.held));
    if(!toolPreview.visible)return;
    const scale=getRaisingNativePixelScale(fieldArt?.field,view);
    toolPreview.position.set(point.x,point.y);
    const art=careArt.get(`broom-${carePose()}`);placeCare(broom,art);
    broom.width=art.width*scale;broom.height=art.height*scale;
    const progress=!reducedMotion&&cleanFeedback?cleanFeedback.elapsed/610:0;
    const reach=Math.sin(progress*Math.PI*2)*(1-progress);
    broom.rotation=-.29*reach;
    broom.position.set(reach*scale*6,-Math.abs(reach)*scale*2);
    const transfer=!reducedMotion && cleanFeedback?.wastePose!=null ? sweepIntoPan(progress) : null;
    swept.visible=!!transfer;
    if(transfer){
      const drop=careArt.get(`waste-${cleanFeedback.wastePose}`);
      placeCare(swept,drop);
      swept.position.set(transfer.x*scale,transfer.y*scale);
      swept.width=drop.width*scale*.6*transfer.size;
      swept.height=drop.height*scale*.6*transfer.size;
    }
    if(cleanFeedback?.cleaned && progress>0)drawSweepDust(careFx,point.x,point.y,scale,progress);
  }

  app.stage.on("globalpointermove", moveDrag);
  app.stage.on("pointerup", finishDrag);
  app.stage.on("pointerupoutside", finishDrag);
  app.stage.on("pointercancel", finishDrag);
  // Pixi's boundary does not map native pointercancel. Release this scene's
  // held gesture when the browser/OS cancels a touch, through the same owner.
  const cancelNativePointer=event=>finishDrag({type:'pointercancel',pointerId:event.pointerId});
  app.canvas.addEventListener('pointercancel',cancelNativePointer);
  app.canvas.addEventListener('lostpointercapture',cancelNativePointer);
  const leaveCarryPointer=event=>{if(drag?.pointerId===event.pointerId)drag.lastPoint=null;};
  app.canvas.addEventListener('pointerleave',leaveCarryPointer);
  app.ticker.add(updateAnimations);

  const unsubscribe = source.subscribe(sync);
  const canZoom=()=>!disposed&&fieldArt?.field?.presentationMode==='NATIVE_RANCH'
    &&!source.getLifecycleFrame?.()?.day&&!source.getLifecycleFrame?.()?.evolution
    &&!(source.getFrame().tutorial&&!source.getFrame().tutorial.finished);
  // Owner 2026-11-01: no on-screen zoom button; pinch on phones, the wheel on desktop.
  const setZoom=(next,point)=>{
    if(!canZoom()||zoom===next)return;
    const camera=zoomRaisingCamera(fieldArt.field,view,next,point,{cameraX,cameraY});
    const beforeX=cameraX;
    zoom=next;cameraX=camera.cameraX;cameraY=camera.cameraY;cameraFocus=null;
    tutorialCameraOffset+=(cameraX-beforeX)/fieldArt.field.nativePixelWorldScale;
    if(cameraViewport)cameraViewport={...cameraViewport,zoom};
    sync(source.getFrame(),{force:true});
  };
  const zoomInput=fieldArt?.field?.presentationMode==='NATIVE_RANCH'
    ?bindRaisingZoomInput({canvas:app.canvas,getViewport:()=>app.screen,getLevel:()=>zoom,setLevel:setZoom,
      cancelGesture:()=>cancelInput('viewport-resize'),enabled:canZoom}):null;
  function cancelInput(reason = null){
    if (!responsiveLayout) {
    const options={cancelled:true,checkpoint:drag?.tutorialCheckpoint,
      ...(reason==='viewport-resize'?{reason}:{})};
    if(drag?.nativeHand)source.intents.endHand?.(drag.creatureId,options);
    else if(drag?.carried)source.intents.releaseCarry?.(drag.creatureId,options);
    if(drag)drag.entry.root.cursor='grab';
    drag=null;cameraDrag=null;pointerPreview=null;cleanFeedback=null;backdrop.cursor='grab';
      return;
    }
    // Blur/hidden/context loss may suspend the existing ticker between samples.
    if(raisingReference?.pending)raisingReference={...raisingReference,pending:null};
    const cancelled = drag;
    drag=null;cameraDrag=null;
    pointerPreview=null;cleanFeedback=null;
    backdrop.cursor='grab';
    if(toolPreview)toolPreview.visible=false;
    if(cancelled&&!cancelled.entry.root.destroyed)cancelled.entry.root.cursor='grab';
    // Clear transient owners before an intent publishes synchronously. This
    // cannot interpret an old pointer-up as a drop/tool action in the newly
    // laid-out field. Only stage resize requests the domain's origin rollback;
    // blur, visibility, context loss and teardown retain their prior semantics.
    const options = { cancelled:true, checkpoint:cancelled?.tutorialCheckpoint };
    if(reason==='viewport-resize')options.reason=reason;
    if(cancelled?.nativeHand)source.intents.endHand?.(cancelled.creatureId,options);
    else if(cancelled?.carried)source.intents.releaseCarry?.(cancelled.creatureId,options);
  }
  const cancelHiddenInput=()=>{if(globalThis.document?.hidden){zoomInput?.reset();cancelInput();}};
  globalThis.addEventListener?.('blur',cancelInput);
  globalThis.document?.addEventListener('visibilitychange',cancelHiddenInput);
  const unobserveResize = stage.onResize(()=>{zoomInput?.reset();cancelInput('viewport-resize');resize();});
  const unobserveContextLost = stage.onContextLost(() => {
    zoomInput?.reset();
    cancelInput();
    onFallback("The 2D field context was lost. DOM screen controls remain available; reload to restore the field.");
  });
  resize();

  return Object.freeze({
    // Core actors can change after mount (Continue, tutorial completion, hatch).
    // Feed their readiness into the existing clock guard; that driver discards
    // loading time and starts a fresh elapsed baseline when the pixels arrive.
    get isPlayable() {
      return !disposed && !lifetime.signal.aborted && source.getFrame().residents.every(resident => {
        const entry = actors.get(resident.creatureId);
        if (!(entry?.speciesId === resident.speciesId && entry.assetState === 'ready' && !['loading','error'].includes(entry.evolutionAssetState))) return false;
        // The clock callback runs before the scene's draw callback. Inspect the
        // current native frame, not only loading flags set by a previous draw.
        // This getter stays read-only; the still-running scene ticker starts
        // the existing async loads while the simulation gate discards elapsed.
        const frame=actorFrameFor(resident.creatureId),e=frame?.evolution;
        if(frame&&entry.nativeFramePresenter?.isFrameReady&&!entry.nativeFramePresenter.isFrameReady(frame))return false;
        if(!e||e.choicePending||e.target<0)return true;
        if(entry.evolutionTarget!==e.target||!entry.evolutionSprite||!entry.evolutionPresenter||entry.evolutionAssetState!=='ready')return false;
        return !e.targetFrame||!entry.evolutionPresenter.isFrameReady||entry.evolutionPresenter.isFrameReady(e.targetFrame);
      });
    },
    // The P1R DOM shell calls render(frame) after its own DOM repaint. The
    // source subscription remains authoritative; this method is an idempotent
    // presentation sync only and skips an already-consumed revision.
    render(frame) {
      sync(frame);
    },

    setFeedbackArt(art) {
      if (disposed) { void art?.dispose(); return; }
      void feedbackArt?.dispose(); feedbackArt = art;
    },

    retryResidentAssets(){
      if(disposed||!characterBundle?.ensureSpecies)return false;
      let retried=0;
      for(const rawResident of source.getFrame().residents){
        const resident=shownResident(rawResident);
        const entry=actors.get(resident.creatureId);
        if(entry?.evolutionAssetState==='error'){
          const evolution=source.getActorFrame?.(resident.creatureId)?.evolution;
          if(evolution&&entry.evolutionPresenter&&entry.evolutionPendingFrame){evolutionFrameReady(entry,entry.evolutionPendingFrame,{retry:true});retried++;}
          else if(evolution){loadEvolutionTarget(entry,evolution);retried++;}
        }
        if(entry?.assetState==='error'){
          const frame=entry.pendingAnimationFrame??actorFrameFor(resident.creatureId);
          if(entry.sprite&&entry.nativeFramePresenter&&frame){residentFrameReady(entry,frame,{retry:true});retried++;}
          else if(!entry.sprite){void loadActorTextures(entry,resident);retried++;}
        }
      }
      return retried>0;
    },

    /** Story theater puppet (presentation only). `action` picks a native
     * sequence by role; `facing` flips the body; `moveX` walks the drawn body
     * that many native pixels over `moveMs`; `hop` bounces it. Returns false
     * when the resident is not drawn. clearStoryPuppet() restores the frame. */
    setStoryPuppet(creatureId, { action = 'idle', facing = null, moveX = 0, moveMs = 0, hop = null, onArrive = null } = {}) {
      const entry = actors.get(creatureId);
      if (disposed || !entry || entry.root.destroyed) return false;
      const previous = storyPuppets.get(creatureId);
      const native = source.getActorFrame?.(creatureId);
      const puppet = {
        offsetQ12: previous ? [...previous.offsetQ12] : [0, 0, 0], elapsed: 0,
        timeline: puppetTimeline(entry, action),
        flipBits: facing === null ? (previous?.flipBits ?? native?.flipBits ?? 0) : (facing === 'right' ? 1 : 0),
        move: moveX ? { fromX: previous?.offsetQ12[0] ?? 0, toX: (previous?.offsetQ12[0] ?? 0) + Math.round(moveX * 4096), duration: Math.max(1, moveMs) } : null,
        hop: hop ? { duration: Math.max(1, hop.ms ?? 600), count: hop.count ?? 1, height: hop.height ?? 10 } : null,
        after: typeof onArrive === 'function' ? onArrive : null
      };
      storyPuppets.set(creatureId, puppet);
      sync(source.getFrame(), { force: true });
      return true;
    },
    clearStoryPuppet(creatureId = null) {
      if (creatureId === null) storyPuppets.clear(); else storyPuppets.delete(creatureId);
      if (!disposed) sync(source.getFrame(), { force: true });
    },

    /** A resident's on-screen box, relative to the field host, so interface
     * cards can keep out of its way. Null while it is not drawn. */
    actorScreenRect(creatureId) {
      const entry = actors.get(creatureId);
      const area = entry?.root?.hitArea;
      if (!area || entry.root.destroyed || !entry.root.visible) return null;
      const a = entry.root.toGlobal(new PIXI.Point(area.x, area.y));
      const b = entry.root.toGlobal(new PIXI.Point(area.x + area.width, area.y + area.height));
      return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(b.x - a.x), height: Math.abs(b.y - a.y) };
    },

    /** Ease the camera so a resident is in the middle of the view. Ignored
     * while the player is dragging; the wrapped board takes the short way. */
    /** Where a partner's awakening crest is on the page (CSS px), or null (loopback QA taps it). */
    awakeningCrestPoint(creatureId) {
      const crest = crests.get(creatureId), canvas = app.canvas;
      if (!crest || crest.destroyed || !canvas?.isConnected) return null;
      const point = crest.getGlobalPosition(), rect = canvas.getBoundingClientRect();
      return { x: rect.left + point.x * rect.width / Math.max(1, app.screen.width), y: rect.top + point.y * rect.height / Math.max(1, app.screen.height) };
    },

    // `center` (RANCH_PARTNER_POINTER_20261212): also bring it to the middle of the height. The default only
    // lifts a body the top or bottom edge cuts, which leaves a partner behind the dock where it was.
    focusResident(creatureId, { reducedMotion = false, center = false } = {}) {
      const field = fieldArt?.field;
      const native = source.getActorFrame?.(creatureId);
      if (!field || field.presentationMode !== 'NATIVE_RANCH' || !native?.positionQ12 || drag || cameraDrag) return false;
      const fit = raisingFieldViewport(field, view, 12, cameraX);
      let target = bandWorldX(field, native.positionQ12[0] / 4096) - (app.screen.width - 24) / fit.scale / 2;
      let distance;
      if (field.wrapWidthPx) {
        target = wrapRaisingCamera(target, field.wrapWidthPx);
        distance = target - cameraX;
        if (distance > field.wrapWidthPx / 2) distance -= field.wrapWidthPx;
        if (distance < -field.wrapWidthPx / 2) distance += field.wrapWidthPx;
      } else {
        const maxX = Math.max(0, field.worldWidthPx - (app.screen.width - 24) / fit.scale);
        distance = clamp(target, 0, maxX) - cameraX;
      }
      const distanceY = center
        ? clamp(centerRaisingNativeY(field, view, native.positionQ12[1] / 4096, cameraX), scrollMinY(), scrollMaxY()) - cameraY
        : verticalRevealDistance(creatureId);
      if (Math.abs(distance) < 0.5 && Math.abs(distanceY) < 0.5) return true;
      if (reducedMotion) { cameraX = field.wrapWidthPx ? wrapRaisingCamera(cameraX + distance, field.wrapWidthPx) : cameraX + distance; cameraY += distanceY; layoutFieldArt(); return true; }
      cameraFocus = { from: cameraX, distance, fromY: cameraY, distanceY, elapsed: 0, duration: 380 };
      return true;
    },

    getDiagnostics() {
      return Object.freeze({
        renderer: "PIXI_SCENE_ON_SHARED_STAGE",
        applicationCount: 1,
        ticker: "APPLICATION_OWNED",
        threeUsed: false,
        frameRevision: latestRevision,
        residentCount: actors.size,
        residentAssets:[...actors].map(([creatureId,e])=>({creatureId,speciesId:e.speciesId,entityId:e.entityId,state:e.evolutionAssetState==='error'?'error':e.assetState==='error'?'error':e.evolutionAssetState==='loading'?'loading':e.assetState,hasVisibleSprite:Boolean(e.sprite),loadKind:['loading','error'].includes(e.evolutionAssetState)?'evolution':e.pendingAnimation!=null&&e.sprite?'animation':'appearance',error:e.evolutionAssetError??e.assetError??null,visible:e.visibleGeometry??null})),
        foodCount:foodGraphics.size,
        wasteCount:wasteGraphics.size,
        careArt:'RANCH_FIELD_PORTIONS',
        // Spoiled food, waste and the sweep share one clock so a QA run can
        // read the pose instead of comparing pixels. 0 while reduced motion.
        carePose:carePose(),
        careTextureCount:careArt.size,
        evolutionArt:'AUTHORED_VECTOR',
        evolutionActors:[...actors].filter(([,e])=>e.evolutionActive).map(([id,e])=>({id,
          target:e.evolutionTarget,visible:e.evolutionSprite?.visible??false,
          position:[e.root.x,e.root.y],scale:[e.evolutionSprite?.scale.x??null,e.evolutionSprite?.scale.y??null],
          targetFrame:e.evolutionPresenter?.getSnapshot()??null})),
        cleanToolVisible:toolPreview?.visible??false,
        nativeSizing: [...actors].map(([creatureId, entry]) => ({ creatureId,
          status: entry.nativeScale === null ? "UNVERIFIED_LEGACY_FALLBACK" : "SHARED_NATIVE_PIXEL_SCALE",
          screenPixelsPerNativePixel: entry.nativeScale,
          packedPixelsPerNativePixel: entry.nativeSizing?.packedPixelsPerNativePixel ?? null })),
        assetFailures,
        cameraX,
        cameraY,
        zoom,
        cameraViewport: cameraViewport ? Object.freeze({ ...cameraViewport }) : null,
        characterArt: characterBundle?.getDiagnostics() ?? null,
        art: fieldArt?.getDiagnostics() ?? null,
        viewport: Object.freeze({ width: app.screen.width, height: app.screen.height })
      });
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      app.canvas?.removeEventListener('cm-cocoon-tap',onCocoonTap);
      for(const [id,c] of ceremonies)if(c.cocoon&&c.cocoon.crack<COCOON_RULES.taps)cocoonEvent(id,c,'CLOSED');
      awakeningShell.dispose();for(const g of crests.values())g.destroy();crests.clear();ceremonies.clear();appearanceFrames.clear();
      lifetime.abort(); signal?.removeEventListener('abort', abort);
      cancelInput();
      zoomInput?.dispose();
      globalThis.removeEventListener?.('blur',cancelInput);
      globalThis.document?.removeEventListener('visibilitychange',cancelHiddenInput);
      cameraDrag = null;
      unsubscribe();
      unmarkScene();
      unobserveResize();
      unobserveContextLost();
      app.ticker.remove(updateAnimations);
      app.stage.off("globalpointermove", moveDrag);
      app.stage.off("pointerup", finishDrag);
      app.stage.off("pointerupoutside", finishDrag);
      app.stage.off("pointercancel", finishDrag);
      app.canvas.removeEventListener('pointercancel',cancelNativePointer);
      app.canvas.removeEventListener('lostpointercapture',cancelNativePointer);
      app.canvas.removeEventListener('pointerleave',leaveCarryPointer);
      for (const entry of actors.values()) entry.loadToken += 1;
      if (scene.parent) scene.parent.removeChild(scene);
      scene.destroy({ children: true });
      actors.clear();
      foodGraphics.clear();
      wasteGraphics.clear();
      silhouette.destroy();
      for (const sheet of sheets) sheet.destroy(false);
      sheets.clear();
      if (fieldArt?.displayObject.parent === productionArtLayer) {
        productionArtLayer.removeChild(fieldArt.displayObject);
      }
      void fieldArt?.dispose();
      fieldArt = null;
      void characterBundle?.dispose();
      void feedbackArt?.dispose();
      void evolutionGlyphArt?.dispose();
      characterBundle = null;
      // The Application belongs to the stage and outlives this scene.
      latestFrame = null;
    }
  });
}

