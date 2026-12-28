// Existing bounded Three.js overlay for licensed battle VFX on the VS5 field.
//
// The battle field stays Pixi. This canvas sits on top, takes no pointer
// events, and advances only from the Championship Pixi ticker. Framing is a
// product-authored preview: the original camera is untraced.

import * as THREE from "../../../../node_modules/three/build/three.module.js";
import { GLTFLoader } from "../../../../node_modules/three/examples/jsm/loaders/GLTFLoader.js";
import { disposeThreeRenderer } from "../threeRendererRelease.js";
import {
  createLicensedVfxRuntime,
  loadLicensedVfxRuntimeManifest
} from "../vfx/licensedVfxRuntimeBundle.js";
import { BATTLE_IMPACT_FAMILIES } from '../../battle/battleImpactEffects.js';
import { cappedPixelRatio, currentQuality, flashScale } from '../presentationPreferences.js';
import { prepareBattleVfxGpu } from './prepareBattleVfxGpu.js';

const CAMERA_POLICY = "PRODUCT_AUTHORED_PREVIEW_FRAMING";

function fail(reason) {
  throw new TypeError(`CHAMPIONSHIP_BATTLE_VFX_OVERLAY_${reason}`);
}

function frameObject(object) {
  // Fit the converted model into a small preview volume. This is not a claim
  // about the original DS camera or world scale.
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  object.scale.setScalar(1.8 / maxDim);
  box.setFromObject(object);
  const center = box.getCenter(new THREE.Vector3());
  object.position.sub(center);
}

/**
 * Placement of a signature move's weather plane over the whole overlay (Owner 2026-12-08:
 * 「招式釋放的時候會有不明的陰影」). Each weather model is one flat 256 x 192 plane with its origin at
 * the top-left corner. Hung by that corner on the arena centre and sized to the arena's width, it
 * covered only the part of the field right of and below the centre, and its straight edges read as
 * a shadow on the rest; on a tall phone screen it could not reach the top or the bottom at all. It
 * now covers the viewport: centred on it and scaled until both sides reach past the edges.
 * `viewport` is the overlay size in px (orthographic camera centred on 0,0); `box` the plane's
 * size and centre in its own units. Returns the container's uniform scale and position.
 */
export function battleWeatherCover(viewport, box, bleed = 1.06) {
  const width = Math.max(1, viewport?.width ?? 0), height = Math.max(1, viewport?.height ?? 0);
  const sx = Math.max(0.001, box?.size?.x ?? 0), sy = Math.max(0.001, box?.size?.y ?? 0);
  const scale = Math.max(width / sx, height / sy) * bleed;
  return {scale, x: -(box?.center?.x ?? 0) * scale, y: -(box?.center?.y ?? 0) * scale};
}

// Leave a readable tail after the signature cut-in. Sample the existing
// spark material track past its blank frames 60–89, without an extra clock.
export function weatherCueDuration(system) {
  return system === 'common-spark' || system === 'common-sandstome' ? 2100 : 1500;
}

// The light-up plane sits in front of the entire lineup. Preserve the rune
// and the source animation, but let the field show through its bright centre.
export function lightUpOpacity(age, duration, intensity) {
  const t = Math.max(0, Math.min(1, age / 140, (duration - age) / 400));
  return 0.26 * Math.max(0, Math.min(1, intensity)) * t * t * (3 - 2 * t);
}

export async function mountBattleVfxThreeOverlay({
  host,
  stage,
  systemId,
  source = null,
  getFocusPlacement = () => null,
  getFieldPlacement = () => null,
  fetchImpl = globalThis.fetch,
  recordDiagnostic = () => {},
  isActive = () => true,
  getCues = () => [],
  // SPECIAL_HEX_DECLUTTER_20261111 (Owner chose plan B): while the 2D layer's pixel hit bursts mark every contact
  // in the move's element colour, the two hit-spark families (fixed cyan hex shards) are not drawn over them.
  // Since 2026-12-28 neither are the two impact families: their fixed yellow star, up to half a screen wide on a heavy
  // hit, lay over the move and also flashed where a blow missed. Without the pixel bursts all four are drawn as before.
  // The native pools, their timing and the ground-impact family are unchanged.
  pixelHitsOwnSparks = () => false,
  atlasOwnsImpact = () => false
}) {
  if (!host || typeof host.appendChild !== "function") fail("HOST_REQUIRED");
  if (!stage?.app?.ticker || typeof stage.onResize !== "function") fail("PIXI_STAGE_TICKER_REQUIRED");
  const live = source !== null;
  if (!live && (typeof systemId !== "string" || systemId.trim() === "")) fail("SYSTEM_ID_REQUIRED");

  const manifest = await loadLicensedVfxRuntimeManifest({ fetchImpl });
  const runtime = createLicensedVfxRuntime({
    manifest,
    loader: new GLTFLoader()
  });
  const resolvedId = runtime.resolveSystemId(live ? 'hypereffect' : systemId);
  if (!resolvedId) fail(`UNKNOWN_SYSTEM:${systemId}`);

  // Antialiasing follows the quality tier when the overlay mounts (next battle).
  const renderer = new THREE.WebGLRenderer({ antialias: currentQuality().threeAntialias, alpha: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(cappedPixelRatio(currentQuality().threePixelRatioCap));
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.className = "cm-vs5-vfx-overlay";
  renderer.domElement.dataset.renderer = "THREE_BOUNDED_VFX_OVERLAY";
  renderer.domElement.dataset.camera = live ? 'MOBILE_FOCUS_PLACEMENT_ORIGINAL_ZOOM' : CAMERA_POLICY;
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);
  function destroyRenderer() {
    disposeThreeRenderer(renderer);
    renderer.domElement.remove();
  }

  const scene = new THREE.Scene();
  const camera = live ? new THREE.OrthographicCamera(-1,1,1,-1,.1,2000) : new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.set(0, live ? 0 : 1.1, live ? 1000 : 4.2);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x1a2430, 1.15));

  let instance;
  try {
    instance = await runtime.load(resolvedId, { loop: true, channel: live ? 'hyper-core' : "preview" });
  } catch (error) {
    await runtime.unloadAll();destroyRenderer();throw error;
  }
  if (!instance) {
    destroyRenderer();
    fail("LOAD_CANCELLED");
  }
  const group = new THREE.Group();
  group.add(instance.object3d);
  let ring = null;
  try {
    if (live) {
      // OVL19 0211B03C + 0211B0E8 load this pair; 0211B54C gates both from
      // the same prelude zoom. Neither is guessed from damage/critical flags.
      ring = await runtime.load('battle-hypereffect_ring',{loop:true,channel:'hyper-ring'});
      if (!ring) fail('RING_LOAD_CANCELLED');
      group.add(ring.object3d);
    }
  } catch (error) {
    await runtime.unloadAll();destroyRenderer();throw error;
  }
  const model = new THREE.Group();model.add(group);
  if (!live) frameObject(group);
  scene.add(model);

  // All five native families have 16 independent slots; warm them before play.
  const impacts=[];
  try {
    if(live){const loaded=await Promise.allSettled(BATTLE_IMPACT_FAMILIES.flatMap((family,type)=>
      Array.from({length:16},async(_,slot)=>{
        const fx=await runtime.load(family.systemId,{loop:false,channel:`impact-${type}-${slot}`});
        if(!fx)fail('IMPACT_LOAD_CANCELLED');
        const container=new THREE.Group();container.add(fx.object3d);container.visible=false;scene.add(container);
        impacts.push({type,slot,fx,container});
      })));
      const failure=loaded.find(result=>result.status==='rejected');if(failure)throw failure.reason;
    }
  }catch(error){await runtime.unloadAll();destroyRenderer();throw error;}

  // Cue systems (VFX_FIVE_LAYER_20261101): support buffs, critical hits and
  // signature-move weather, loaded on first use and reused. Presentation only:
  // a cue comes from the dynamic layer's events, never from damage guesses.
  const cueSystems = new Map(); // systemId -> {fx, container, until, loop, span, ready}
  const CUE_COMPANION = Object.freeze({'common-snowstome': 'common-snow', 'common-rain': 'common-mist'});
  const BUFF_MS = 1100, IMPACT_MAX_MS = 1500;
  const HIT_SPARK_TYPES = new Set([0, 1, 2, 3]); // hitspark_small, hitspark_big, s_impact_s, s_impact_b (BATTLE_IMPACT_FAMILIES order)
  function cueSystem(systemId) {
    if (!runtime.resolveSystemId(systemId)) return null;
    let entry = cueSystems.get(systemId);
    if (entry) return entry;
    const weather = systemId.startsWith('common-');
    entry = {fx: null, container: new THREE.Group(), until: 0, age: 0, loop: weather, span: 1, box: null, ready: false, point: null, weather};
    entry.container.visible = false;
    scene.add(entry.container);
    cueSystems.set(systemId, entry);
    runtime.load(systemId, {loop: weather, channel: `cue-${systemId.replace(/[^a-z0-9-]/g, '-')}`.slice(0, 32)}).then(fx => {
      if (!fx || disposed) return;
      entry.fx = fx;
      // Weather spans the whole field: its small source textures read as haze
      // with linear filtering instead of magnified blocks.
      if (systemId === 'common-spark') entry.sparkMaterials = new Set();
      if (systemId === 'common-lightup') entry.lightMaterials = new Map();
      if (weather) fx.object3d.traverse(node => {
        for (const material of [node.material].flat().filter(Boolean)) {
          entry.sparkMaterials?.add(material);
          entry.lightMaterials?.set(material, material.opacity);
          if (!material.map) continue;
          material.map.magFilter = THREE.LinearFilter; material.map.minFilter = THREE.LinearFilter; material.map.needsUpdate = true;
        }
      });
      entry.container.add(fx.object3d);
      const box = new THREE.Box3().setFromObject(fx.object3d), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
      entry.span = Math.max(size.x, size.y, 0.001);
      entry.box = {size: {x: size.x, y: size.y}, center: {x: centre.x, y: centre.y}};
      entry.ready = true;
    }).catch(error => { entry.failed = String(error?.message ?? error); });
    return entry;
  }
  function playCue(cue) {
    const systems = [cue.system, CUE_COMPANION[cue.system]].filter(Boolean);
    for (const systemId of systems) {
      const entry = cueSystem(systemId);
      if (!entry) continue;
      entry.until = entry.weather ? weatherCueDuration(systemId) : BUFF_MS;
      entry.age = 0;
      entry.point = {x: cue.x, y: cue.y};
      entry.cue = cue.type;
      if (entry.fx) entry.fx.sampleNativeFrame(0);
    }
  }

  let disposed = false;
  // Nothing visible and already cleared: skip the Three render (it would walk
  // every pooled impact group and clear the canvas again each frame).
  let cleared = false;
  let firstVisibleRender=false;
  const recordFirstRender=(phase,error)=>{try{recordDiagnostic('LOAD',{area:'battle',stage:'first-vfx-render',phase,...(error?{error}:{})});}catch{}};
  const lastData = { focus: null, impacts: null, cues: null };
  const setData = (key, value) => { if (lastData[key] !== value) { lastData[key] = value; renderer.domElement.dataset[key] = value; } };

  function resize() {
    if (disposed) return;
    const bounds = host.getBoundingClientRect();
    const width = Math.max(1, Math.round(bounds.width));
    const height = Math.max(1, Math.round(bounds.height));
    renderer.setPixelRatio(cappedPixelRatio(currentQuality().threePixelRatioCap));
    renderer.setSize(width, height, false);
    if (live) {camera.left=-width/2;camera.right=width/2;camera.top=height/2;camera.bottom=-height/2;}
    else camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  let wasHidden = false;
  function advance(ticker) {
    if (disposed) return;
    if (globalThis.document?.hidden) {
      wasHidden = true;
      return;
    }
    const effectiveDeltaMS = wasHidden ? 0 : Math.min(50, Math.max(0, ticker?.deltaMS ?? 0));
    wasHidden = false;
    const view = live ? source.getView() : null;
    let visibleImpacts = 0, handedSparks = 0;
    if (live) {
      const focus = view.specialPrelude;
      const placement = getFocusPlacement();
      // The dynamic layer wraps the hyper ring round the caster in depth
      // (Owner 2026-11-03); a flat copy here would lie over the body.
      model.visible = Boolean(focus?.hyperVisible && placement && !placement.hyperWrap);
      if (model.visible) {
        const frame = placement.reducedMotion ? 0 : Math.max(0,focus.frame-1);
        instance.sampleNativeFrame(frame);ring.sampleNativeFrame(frame);
        // Preserve converted model units: the core spans ~468 units while the
        // ring spans ~29. Normalizing the pair to a preview box shrinks the ring
        // to a dot. Both use the arena's native pixel scale and the same zoom.
        const scale=placement.nativeScale*placement.zoom;
        model.scale.setScalar(scale);
        ring.object3d.position.y=12; // 0211B850/854: ring centred 12 source units up
        model.position.set(placement.anchorX-placement.width/2,
          placement.height/2-placement.anchorY,0);
      }
      setData('focus', JSON.stringify(focus ? {slot:focus.slot,frame:focus.frame,
        phase:focus.phase,zoomQ12:focus.zoomQ12,visible:model.visible} : null));
      const field=getFieldPlacement(),active=view.impactEffects??[];
      for(const item of impacts){
        const effect=active.find(e=>e.type===item.type&&e.slot===item.slot);
        // An impact sprite never outlives IMPACT_MAX_MS on screen, even if its
        // record lingers in the published view (Owner 2026-11-03: orphan bar).
        if(!effect||item.effectId!==effect.id){item.effectId=effect?.id??null;item.shownMs=0;}
        else item.shownMs=(item.shownMs??0)+effectiveDeltaMS;
        item.container.visible=Boolean(effect&&field&&item.shownMs<IMPACT_MAX_MS)&&!atlasOwnsImpact(effect?.contactId??effect?.origin)&&!(HIT_SPARK_TYPES.has(item.type)&&pixelHitsOwnSparks());
        if(effect&&!item.container.visible&&HIT_SPARK_TYPES.has(item.type))handedSparks++;
        if(!item.container.visible)continue;
        visibleImpacts++;
        item.fx.sampleNativeFrame(field.reducedMotion?0:effect.frame);
        // Native copied-sprite projection and offsets, using the same phone
        // viewport transform as Pixi. Depth is retained across all five pools.
        const x=field.artRect.x+effect.point.x/4096/416*field.artRect.width;
        const y=field.artRect.y+(effect.point.y-effect.point.z)/4096/272*field.artRect.height;
        item.container.position.set(x*field.zoom+field.x-field.width/2,
          field.height/2-(y*field.zoom+field.y),effect.nativeCopy?effect.depthQ12/4096:1);
        item.container.scale.setScalar(field.nativeScale*field.zoom);
      }
      for (const cue of getCues() ?? []) playCue(cue);
      for (const [systemId, entry] of cueSystems) {
        entry.age += effectiveDeltaMS;
        const live = Boolean(entry.ready && field && entry.age < entry.until && !field.reducedMotion);
        entry.container.visible = live;
        if (!live) continue;
        visibleImpacts++;
        if (systemId === 'common-spark') {
          // Frames 105–209 overlap two moving traces. The leading 90
          // frames otherwise finish in a blank interval under the banner.
          entry.fx.sampleNativeFrame(105 + Math.floor(entry.age / 20));
          // The track sets full-alpha panels opaque. Keep actors legible,
          // including on the second arc after the banner has cleared.
          const fade = Math.min(1, (entry.until - entry.age) / 260);
          // The texture is almost entirely clear. Boost only its sparse
          // emissive texels, never the rectangular opaque carrier.
          const opacity = 2.8 * flashScale() * fade;
          for (const material of entry.sparkMaterials) {
            material.transparent = true;
            material.depthWrite = false;
            material.blending = THREE.AdditiveBlending;
            material.opacity *= opacity;
          }
        } else if (entry.lightMaterials) {
          // Start each sample with the unattenuated track, even on held frames
          // where the animation does not write a new opacity.
          for (const [material, opacity] of entry.lightMaterials) material.opacity = opacity;
          entry.fx.update(effectiveDeltaMS);
          const strength = lightUpOpacity(entry.age, entry.until, flashScale());
          for (const material of entry.lightMaterials.keys()) {
            entry.lightMaterials.set(material, material.opacity);
            material.opacity *= strength;
          }
        } else entry.fx.update(effectiveDeltaMS);
        if (entry.weather) {
          // Weather covers the whole view, edge to edge (battleWeatherCover): no edge of its plane is ever on screen.
          const cover = battleWeatherCover(field, entry.box);
          // A small crosswind within the 6% overscan keeps the dust moving
          // even on low-contrast terrain, without exposing the plane edge.
          const drift = systemId === 'common-sandstome' ? field.width * 0.05 * (entry.age / entry.until - 0.5) : 0;
          entry.container.position.set(cover.x + drift, cover.y, 2);
          entry.container.scale.setScalar(cover.scale);
        } else {
          entry.container.position.set(entry.point.x * field.zoom + field.x - field.width / 2, field.height / 2 - (entry.point.y * field.zoom + field.y), 2);
          entry.container.scale.setScalar(field.nativeScale * field.zoom);
        }
      }
      setData('cues', JSON.stringify([...cueSystems].map(([id, e]) => ({id, ready: e.ready, visible: e.container.visible, cue: e.cue ?? null}))));
      setData('impacts', JSON.stringify({active:active.length,
        visible:visibleImpacts,handedToPixelHits:handedSparks,
        instances:active.map(e=>({id:e.id,type:e.type,slot:e.slot,frame:e.frame,systemId:e.systemId}))}));
    } else instance.update(effectiveDeltaMS);
    // Original one-frame hit flash, adapted to the unified phone battlefield.
    // Reduced motion suppresses presentation flashing without changing hits.
    // The flash-intensity preference makes it a translucent white instead.
    if(live&&view.nativeLifecycle?.flash?.active&&!getFieldPlacement()?.reducedMotion){
      renderer.setClearColor(0xffffff,flashScale());renderer.clear();cleared=false;
    }else if(live&&!model.visible&&visibleImpacts===0){
      if(!cleared){renderer.setClearColor(0x000000,0);renderer.clear();cleared=true;}
    }else{
      renderer.setClearColor(0x000000,0);
      const observe=live&&!firstVisibleRender;
      if(observe){firstVisibleRender=true;recordFirstRender('start');}
      try{renderer.render(scene, camera);if(observe)recordFirstRender('done');}
      catch(error){if(observe)recordFirstRender('error',error);throw error;}
      cleared=false;
    }
  }

  resize();
  if(live){
    try{await prepareBattleVfxGpu({renderer,scene,camera,groups:[model,...impacts.map(item=>item.container)],record:recordDiagnostic,isActive});}
    catch(error){await runtime.unloadAll();destroyRenderer();throw error;}
  } else {
    try { renderer.compile?.(scene, camera); } catch {}
  }
  // A phone can rotate during yielded preparation; refresh before exposure.
  resize();
  const unobserveResize = stage.onResize(resize);
  // Field simulation/layout (default 0) precedes this overlay on the SAME tick.
  stage.app.ticker.add(advance, undefined, -10);
  advance({deltaMS:0});

  return Object.freeze({
    redraw:()=>advance({deltaMS:0}),
    getDiagnostics() {
      return Object.freeze({
        renderer: "THREE_BOUNDED_VFX_OVERLAY",
        camera: live ? 'MOBILE_FOCUS_PLACEMENT_ORIGINAL_ZOOM' : CAMERA_POLICY,
        ticker: "APPLICATION_OWNED",
        threeUsed: true,
        systemId: resolvedId,
        requestedSystemId: systemId,
        impacts:{capacity:impacts.length,visible:impacts.filter(e=>e.container.visible).length,
          capped:impacts.filter(e=>e.effectId!==null&&e.effectId!==undefined&&e.shownMs>=IMPACT_MAX_MS).length},
        hyperVisible:model.visible,
        cues:[...cueSystems].map(([id,e])=>({id,ready:e.ready,visible:e.container.visible,failed:e.failed??null})),
        vfx: instance.getDiagnostics()
      });
    },
    async dispose() {
      if (disposed) return;
      disposed = true;
      unobserveResize();
      stage.app.ticker.remove(advance);
      scene.remove(model);
      await instance.dispose();
      await runtime.unloadAll();
      destroyRenderer();
      // The wave run still knows this battle's stage until the next one, and with it this overlay: without the 80 effects
      // that is nothing, with them it was 9 MB on the ranch (memory check 2026-12-27).
      impacts.length = 0; cueSystems.clear(); model.clear(); scene.clear();
    }
  });
}
