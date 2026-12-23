import {nativeActorRecord,nativeShadowPoint} from './nativeActorAdapter.mjs';
import {createActorTextureCache} from './actorTextureCache.mjs';
import {abortable,createResourceDisposer,shaderFailureGuard,leaseHM02Renderer} from './lifecycle.mjs';
import {projectionForManifest,viewportClip} from './projection.mjs';
import {hm02PilotAllowed} from './hm02Projection.mjs';
import {loadExternalMapAssets,validateExternalManifest} from './externalMapAssets.mjs';
import {withSharedUnpackState} from './sharedGLState.mjs';
import {fetchVerified} from '../../verifiedFetch.js';
import {installSharedPass} from './sharedPass.mjs';
import {createHuntFeet,installFlatGroundDepthCandidate} from './supportDepth.mjs';
import {loadAuthoredMapAssets,configureAuthoredLighting} from './authoredMapAssets.mjs';
import {hd2dLook,applyHd2dLighting,createHd2dPost} from './hd2dLook.mjs';
import {huntActorFootprint} from './actorFootprint.mjs';
import {huntActorLight,huntRimDirection,createHuntActorLightUniforms,installHuntActorLight} from './actorLight.mjs';
import {createHuntGroundContact,huntGroundKind,huntWaterTint} from './groundContact.mjs';
import {createDeepWaterLook} from './deepWaterLook.mjs';
import {huntDeepWaterForMap} from '../../../hunt/huntDeepWater.js';
import {createSunShade,easeShade,SUN_SHADE} from '../../grounding/sunShade.js';
import {HUNT_ACTOR_MOTION} from '../huntActorMotion.js';
import {createHuntAmbientLife,createHuntVents} from './ambientLife.mjs';
import {huntSkyLook} from './huntWeatherLook.mjs';
import {createHuntWeatherAir,HUNT_WEATHER_SWEEPS} from './huntWeatherAir.mjs';
import {PART_PX} from './partInstances.mjs';
import {createHuntDrainFlow} from './drainFlow.mjs';
import {createHuntLiquidFlow} from './liquidFlow.mjs';
import {createHuntShadowWindow,shownWorldRect} from './shadowWindow.mjs';
import {releaseGeometryCopiesOnUpload} from './geometryRelease.mjs';
import {createBatchedActorLayer} from './batchedActorLayer.mjs';
import {huntWildGlow,HUNT_ACTOR_SHADOW,huntContactEnvelope,huntSoftContactVertices,huntCastShadowReach,huntCastShadowVertices,createHuntCastShadowMaterial} from './actorShadows.mjs';

// Caller provides a hash-verified manifest and an explicit appearance approval,
// authored actor support resolver and already-owned Pixi nodes. No gameplay API.
export async function createHuntThreeMap({THREE,GLTFLoader,DRACOLoader,dracoDecoderPath,baseUrl,fieldArt,stage,enabled=false,reviewHarness=false,appearanceApproved=false,fieldId,manifest,resolveSupport,sceneExtension=null,sky=null,onThunder=null,signal,onFallback=()=>{}}) {
  const {app}=stage;
  reviewHarness=reviewHarness===true && ['localhost','127.0.0.1','[::1]'].includes(globalThis.location?.hostname);
  const baked=manifest?.schema==='HUNT_THREE_MAP.v1';
  const authored=manifest?.schema==='HUNT_AUTHORED_MAP.v1';
  if(baked){
    if(!enabled||!(manifest.qaApproved===true||reviewHarness||appearanceApproved===true)||app.renderer?.gl?.getContextAttributes?.().stencil!==true||typeof app.renderer.resetState!=='function')return null;
    try{validateExternalManifest(manifest,fieldId);}catch(error){onFallback(error);return null;}
  }else if(authored){
    if(!enabled||!appearanceApproved||!manifest.fields?.includes(fieldId)||app.renderer?.gl?.getContextAttributes?.().stencil!==true||typeof app.renderer.resetState!=='function')return null;
  }else if(!hm02PilotAllowed({enabled,fieldId,manifest,renderer:app.renderer,reviewHarness}))return null;
  if (THREE.REVISION!=='185' || stage.PIXI.VERSION!=='8.19.0' || (!baked&&!authored&&typeof resolveSupport!=='function')) return null;
  const map=projectionForManifest(manifest), scene=new THREE.Scene();
  let renderer=null, rendererLease=null, shaderGuard=null, sunShade=null, sunShadeTried=false;
  // Run dust in the map's own space, so trees and rocks in front cover it (grounding batch 4).
  const dustMeshes=[];let dustTexture=null;
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,0.01,1000);
  const ambient=new THREE.HemisphereLight(0xfff4dd,0x66543b,1.6);
  const sun=new THREE.DirectionalLight(0xffe3b0,2.2);sun.position.set(-30,65,40);
  scene.add(ambient,sun);
  if(authored)configureAuthoredLighting({manifest,scene,ambient,sun,night:fieldId.endsWith('_02')});
  // HD-2D (Owner 2026-10-27): every map with a look in hd2dLook.mjs; baked maps take the post pass only.
  // HUNT_WEATHER_20261223: `sky` = the hunt's hour and weather; without one the map keeps its plain row.
  const night=String(fieldId).endsWith('_02'),look=authored||baked?huntSkyLook(hd2dLook(manifest.map,fieldId),{mapKey:manifest.map,weather:sky?.weather??null,sunQ12:sky?.sunQ12??null,night}):null;let hd2d=null;
  // Partners take the same map light (actorLight.mjs, Owner 2026-11-25).
  const actorLight=look?huntActorLight(look.partners??look,{mapKey:manifest.map,night:fieldId.endsWith('_02')}):null;
  const actorLightUniforms=actorLight?createHuntActorLightUniforms(THREE,actorLight,{kc:map.k*map.c,waterTint:huntWaterTint(manifest.map,manifest.kit?.liquid)}):null;
  // Partners touch the ground they stand on: water, ice, grass, sand/snow (groundContact.mjs, Owner 2026-11-25).
  const feet=createHuntFeet(THREE,map,manifest);scene.add(feet);           // whatever touches the ground hangs in here (supportDepth.mjs)
  const groundContact=createHuntGroundContact({THREE,scene:feet,map,mapKey:manifest.map,liquid:manifest.kit?.liquid});
  // Deep water: swimmers, or null on a map without (deepWaterLook.mjs, HUNT_DEEP_WATER_20261223).
  const deepLook=createDeepWaterLook(huntDeepWaterForMap(manifest.map),{elevationSin:map.s});
  // Ambient life in the map's own space: snow, fireflies, pollen, embers, dust (ambientLife.mjs).
  // One step to the right or down in the picture, on the ground.
  const screenWay=(dx,dy)=>{const a=map.ground(0,0),b=map.ground(dx,dy),l=Math.hypot(b[0]-a[0],b[2]-a[2]);return [(b[0]-a[0])/l,0,(b[2]-a[2])/l];},wayRight=screenWay(1,0),wayDown=screenWay(0,1);
  const weatherAir=createHuntWeatherAir({THREE,scene,weather:sky?.weather??null,unit:PART_PX/map.k,groundHeight:manifest.flatSupport?.height??0,night,onThunder});
  const ambientLife=createHuntAmbientLife({THREE,scene,mapKey:manifest.map??'hm02',fieldId,groundHeight:manifest.flatSupport?.height??0,off:HUNT_WEATHER_SWEEPS.has(sky?.weather)});
  const ventSmoke=createHuntVents({THREE,scene,vents:manifest.kit?.vents??[],at:(x,y,h)=>{const foot=map.ground(x,y,0);return [foot[0],h*PART_PX/map.k,foot[2]];},unit:PART_PX/map.k,night:fieldId.endsWith('_02')});
  const drainFlow=createHuntDrainFlow({THREE,scene,map,mapKey:manifest.map??'hm02',look:manifest.kit?.liquid?.sewage});   // in the colours of the map's own sewage
  let active=true, view=null, pass=null, extension=null, gltf=null, prototypeGltf=null, sizeKey='', restoreFallback=null, external=null, frameIndex=0, suspended=false, liquidFlow=null, geometryRelease=null, kit=null, shadowWindow=null;
  const controller=new AbortController(), resourceDisposer=createResourceDisposer(), batches=new Set(),cleanupErrors=[];
  const cleanup=(label,callback)=>{try{callback();}catch(error){cleanupErrors.push(`${label}: ${error?.message??error}`);}};
  const onAbort=()=>dispose();
  signal?.addEventListener('abort',onAbort,{once:true});
  let offLost=null;
  const actors=new Map(),hidden=new Map(),floorProps=[];
  // HUNT_SPAWN_CLUSTERS_20261130: up to 32 wild partners. Partners the player is not touching are drawn as one quad
  // each in the shared batched layer (one draw call per atlas page, one for all their ground shadows); the partner
  // being roped, bound, carried or selected, the elite and ancestral ones (their footprint glow) and partners in
  // water (waterline tint) keep the full per-actor path below with its rope, ring and ground contact.
  let wildBatch=null;
  const textures=createActorTextureCache({create:cropTexture,...manifest.actorTextureBudget});
  const hide=(node)=>{if(node&&!hidden.has(node)){hidden.set(node,node.renderable);node.renderable=false;}};
  const restore=()=>{for(const [n,v]of hidden)if(!n.destroyed)n.renderable=v;hidden.clear();};
  function releaseExternal(){
    if(!external)return;resourceDisposer.gltf(external.gltf);
    for(const material of external.materialOwners)resourceDisposer.once(material);
    for(const texture of external.textures)resourceDisposer.texture(texture);
    external.textures.length=0;
  }
  function dispose(){
    if(!active)return;active=false;
    cleanup('abort',()=>controller.abort(new DOMException('Pilot disposed','AbortError')));
    cleanup('abort listener',()=>signal?.removeEventListener('abort',onAbort));
    cleanup('shared pass',()=>pass?.dispose());cleanup('borrowed nodes',restore);cleanup('scene extension',()=>extension?.dispose?.());
    cleanup('context listener',()=>offLost?.());
    for(const a of actors.values())for(const owned of [a.geometry,a.material,a.userData.shadow?.geometry,a.userData.shadow?.material,a.userData.cast?.geometry,a.userData.cast?.material,a.userData.core?.geometry,a.userData.core?.material])resourceDisposer.once(owned);
    for(const mesh of floorProps){scene.remove(mesh);resourceDisposer.once(mesh.geometry);resourceDisposer.once(mesh.material);}
    floorProps.length=0;
    actors.clear();cleanup('wild batch',()=>wildBatch?.dispose());wildBatch=null;cleanup('ground contact',()=>groundContact.dispose());cleanup('vent smoke',()=>ventSmoke.dispose());cleanup('weather',()=>weatherAir.dispose());cleanup('sun shade',()=>sunShade?.dispose());cleanup('scene kit',()=>kit?.dispose());cleanup('tree wind',()=>external?.treeWind?.dispose());cleanup('shadow window',()=>shadowWindow?.dispose());cleanup('dust',()=>{for(const m of dustMeshes.splice(0)){scene.remove(m);m.geometry.dispose();m.material.dispose();}if(dustTexture){const c=dustTexture.image;dustTexture.dispose();if(c&&typeof c.getContext==='function'){c.width=0;c.height=0;}dustTexture=null;}});cleanup('ambient life',()=>ambientLife.dispose());cleanup('drain flow',()=>drainFlow.dispose());cleanup('liquid flow',()=>liquidFlow?.dispose());cleanup('actor textures',()=>textures.dispose());
    for(const batch of batches)resourceDisposer.once(batch);batches.clear();
    cleanup('scene',()=>resourceDisposer.gltf(gltf));cleanup('prototypes',()=>resourceDisposer.gltf(prototypeGltf));cleanup('external assets',releaseExternal);
    cleanup('authored shadow',()=>sun.shadow.dispose());
    cleanup('hd2d post',()=>hd2d?.dispose());
    cleanup('renderer lease',()=>rendererLease?.release());
    // Notifications run after mandatory ownership cleanup, and cannot strand it.
    cleanup('fallback restore',()=>restoreFallback?.());
  }
  const fail=(error)=>{const notify=active&&!signal?.aborted;dispose();if(notify)cleanup('fallback notification',()=>onFallback(error));};
  offLost=stage.onContextLost(()=>fail(new Error('HM02_CONTEXT_LOST_USE_2D')));
  function cropTexture(texture){
    const image=texture.source?.resource,frame=texture.frame,res=texture.source?.resolution??1;
    // Reviewed sets drawn facing the other way load as groupD8 12 (mirrored about the pivot).
    if(!image||(texture.rotate&&texture.rotate!==12))throw new Error('HM02_UNSUPPORTED_SPRITE_SOURCE');
    const canvas=document.createElement('canvas');canvas.width=Math.round(frame.width*res);canvas.height=Math.round(frame.height*res);
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('HM02_CPU_TEXTURE_CANVAS_UNAVAILABLE');
    if(texture.rotate===12){ctx.translate(canvas.width,0);ctx.scale(-1,1);}
    ctx.drawImage(image,frame.x*res,frame.y*res,frame.width*res,frame.height*res,0,0,canvas.width,canvas.height);
    const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.minFilter=THREE.NearestFilter;t.magFilter=THREE.NearestFilter;t.generateMipmaps=false;
    return t;
  }
  try {
    signal?.throwIfAborted();
    async function verifiedBytes(asset){
      controller.signal.throwIfAborted();
      if(!asset?.url||!asset.sha256)throw new Error('HM02_ASSET_IDENTITY_REQUIRED');
      const {response:r,body:b,hash}=await abortable(fetchVerified(options=>fetch(asset.url,{signal:controller.signal,...options}),asset.sha256,{as:'arrayBuffer',signal:controller.signal}),controller.signal);
      if(!r.ok)throw new Error('HM02_ASSET_FETCH_FAILED');
      if(hash!==asset.sha256)throw new Error('HM02_ASSET_HASH_MISMATCH');
      if(asset.bytes!==undefined&&b.byteLength!==asset.bytes)throw new Error('HM02_ASSET_BYTE_BUDGET_MISMATCH');return b;
    }
    if(baked||authored){
      external=await (authored?loadAuthoredMapAssets:loadExternalMapAssets)({THREE,GLTFLoader,DRACOLoader,dracoDecoderPath,manifest,fieldId,baseUrl,signal:controller.signal,disposer:resourceDisposer});
      if(!active||controller.signal.aborted){external.kit?.dispose();external.treeWind?.dispose();releaseExternal();controller.signal.throwIfAborted();throw new Error('HUNT_DISPOSED_DURING_ASSET_HANDOFF');}
      gltf=external.gltf;resolveSupport=external.resolveSupport;kit=external.kit??null;scene.add(gltf.scene);
      // Lakes, the sea, swamp, sewage, ice water and lava flow (liquidFlow.mjs).
      liquidFlow=createHuntLiquidFlow({THREE,root:gltf.scene,map,mapKey:manifest.map,fieldId,surfaces:manifest.lavaPhase?[{material:manifest.lavaPhase.material,style:'lava'}]:[],looks:manifest.kit?.liquid,depth:kit?.depth});
      if(look&&authored)applyHd2dLighting({THREE,scene,root:gltf.scene,ambient,sun,look});
    }else{
    const manager=new THREE.LoadingManager();manager.setURLModifier(url=>{if(url.startsWith('blob:'))return url;throw new Error('HM02_EXTERNAL_GLTF_RESOURCE_FORBIDDEN');});
    async function parse(asset){
      const bytes=await verifiedBytes(asset);controller.signal.throwIfAborted();
      return abortable(new GLTFLoader(manager).parseAsync(bytes,''),controller.signal,resourceDisposer.gltf);
    }
    gltf=await parse(manifest.glb);
    if(!active||controller.signal.aborted){resourceDisposer.gltf(gltf);controller.signal.throwIfAborted();throw new Error('HM02_DISPOSED_DURING_PARSE_HANDOFF');}
    scene.add(gltf.scene);
    liquidFlow=createHuntLiquidFlow({THREE,root:gltf.scene,map,mapKey:manifest.map??'hm02',fieldId});
    prototypeGltf=await parse(manifest.treePrototypes);
    if(!active||controller.signal.aborted){resourceDisposer.gltf(prototypeGltf);controller.signal.throwIfAborted();throw new Error('HM02_DISPOSED_DURING_PARSE_HANDOFF');}
    const placements=JSON.parse(new TextDecoder().decode(await verifiedBytes(manifest.treeInstances)));
    controller.signal.throwIfAborted();
    if(placements.coordinateSpace!=='glTF_Y_UP'||placements.instances.length!==37)throw new Error('HM02_TREE_CONTRACT_MISMATCH');
    for(const prototype of placements.prototypes){
      const root=prototypeGltf.scene.getObjectByName(prototype.nodeName);
      if(!root)throw new Error('HM02_TREE_PROTOTYPE_MISSING');
      const records=placements.instances.filter(i=>i.prototype===prototype.id);
      root.updateWorldMatrix(true,true);
      const inverseRoot=new THREE.Matrix4().copy(root.matrixWorld).invert();
      root.traverse(mesh=>{if(!mesh.isMesh)return;
        const batch=new THREE.InstancedMesh(mesh.geometry,mesh.material,records.length);batches.add(batch);
        const relative=new THREE.Matrix4().multiplyMatrices(inverseRoot,mesh.matrixWorld);
        records.forEach((r,i)=>{
          if(!r.position?.every(Number.isFinite)||!r.scale?.every(n=>Number.isFinite(n)&&n>0))throw new Error('HM02_INVALID_TREE_TRANSFORM');
          const matrix=new THREE.Matrix4().compose(new THREE.Vector3(...r.position),new THREE.Quaternion(),new THREE.Vector3(...r.scale));
          batch.setMatrixAt(i,matrix.multiply(relative));
        });batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();scene.add(batch);
      });
    }

    }

    // The map's vertex arrays leave JS as each one reaches the GPU (geometryRelease.mjs).
    geometryRelease=releaseGeometryCopiesOnUpload([gltf?.scene,...batches]);
    // All await boundaries are complete before touching the shared GL state.
    controller.signal.throwIfAborted();
    try {
      rendererLease=leaseHM02Renderer({THREE,app,onInvalidate:fail});renderer=rendererLease.renderer;
      renderer.shadowMap.enabled=authored;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
      renderer.autoClear=true;renderer.setClearColor(external?.field.clearColor??0x0a222a,1);renderer.outputColorSpace=THREE.SRGBColorSpace;
      shaderGuard=shaderFailureGuard(renderer);
      if(external){
        withSharedUnpackState(app.renderer.gl,()=>{
          const gl=app.renderer.gl;
          for(let i=0;i<8&&gl.getError()!==gl.NO_ERROR;i++);  // start from a clean error flag
          for(const texture of external.textures)renderer.initTexture(texture);
          // The compact one-channel mask upload must be clean; otherwise take the RGBA path again.
          if(external.stats?.maskFormat==='R8'&&gl.getError()!==gl.NO_ERROR)for(const texture of external.useRgbaMasks())renderer.initTexture(texture);
        });
        // Uploaded means Three holds a GL texture at this texture's current version.
        external.releaseDecodedFrames?.(texture=>{const held=renderer.properties.get(texture);return Boolean(held.__webglTexture)&&held.__version===texture.version;});
      }
      if(look)hd2d=createHd2dPost({THREE,renderer,look});
      // Shade under props (grounding/sunShade.js): authored maps only, the ones that cast live shadows.
      if(authored)sunShade=createSunShade({THREE,renderer,scene,objects:[gltf.scene,...batches],
        toSun:sun.position.clone().sub(sun.target.position)});
      // The scenery and the sun stand still: its shadow map is drawn when it can have changed (shadowWindow.mjs).
      if(authored)shadowWindow=createHuntShadowWindow({sun,map,follow:Boolean(kit)});
    } finally {app.renderer.resetState();}
    // Export is already Y-up; never double-rotate or rescale.
    pass=installSharedPass({app,threeRenderer:renderer,onFailure:fail,draw(){
      if(suspended||!view||globalThis.document?.hidden)return false;
      const {center,halfWidth,halfHeight}=map.viewport(view,app.screen.width,app.screen.height);
      camera.left=-halfWidth;camera.right=halfWidth;camera.top=halfHeight;camera.bottom=-halfHeight;
      camera.position.set(...center.map((v,i)=>v+500*map.eye[i]));camera.up.set(...map.up);camera.lookAt(...center);camera.updateProjectionMatrix();
      const now=globalThis.performance?.now?.()??Date.now();drainFlow.update({now});liquidFlow?.update({now});ventSmoke.update({now});external?.treeWind?.update({now});const extended=extension?.update?.({now,view,camera})===true;
      ambientLife.update({now,center,halfWidth,halfHeight,pixelRatio:(view.transform?.scale??1)*app.renderer.resolution});
      weatherAir.update({now,center,halfWidth,halfHeight,pixel:2*halfWidth/app.screen.width,right:wayRight,forward:wayDown});hd2d?.setFlash(weatherAir.flash);
      if(actorLightUniforms){camera.updateMatrixWorld();const rim=huntRimDirection(camera,sun.position.toArray(),sun.target.position.toArray());actorLightUniforms.hmActorRimDir.value.set(rim[0],rim[1]);}
      const nextSize=`${app.screen.width}:${app.screen.height}:${app.renderer.resolution}`;
      if(sizeKey!==nextSize){renderer.setPixelRatio(app.renderer.resolution);renderer.setSize(app.screen.width,app.screen.height,false);sizeKey=nextSize;}
      // Clear the complete shared canvas, but clip Three scenery/actors to the
      // same map intersection as the existing Pixi world mask.
      if(external){const phase=fieldArt?.getDiagnostics?.().frameIndex;external.selectPhase(phase);frameIndex=phase;}
      const clip=viewportClip(view,app.screen.width,app.screen.height);
      // Pixi owns the GL clear colour between frames; set the map's own before clearing,
      // or empty map areas (HM11 pits) clear to transparent and show the page through.
      renderer.setClearColor(look?.clearColor??external?.field.clearColor??0x0a222a,1);
      const rect=shownWorldRect(view,app.screen.width,app.screen.height);
      if(sunShade&&!sunShadeTried){sunShadeTried=true;kit?.showAll();try{sunShade.build();}catch(error){console.warn('CHAMPIONSHIP_HUNT_SUN_SHADE',error?.message??error);}}
      const changed=(kit?.update({now,rect})??false)||extended;shadowWindow?.update({now,rect,changed,moving:kit?.wind.moving??false});
      if(hd2d?.enabled()){shaderGuard.draw(()=>hd2d.render(scene,camera,clip));return;}
      hd2d?.release();
      renderer.setScissorTest(false);renderer.clear();renderer.setScissor(clip.x,clip.y,clip.width,clip.height);
      renderer.setScissorTest(true);renderer.autoClear=false;
      try{shaderGuard.draw(()=>renderer.render(scene,camera));}finally{renderer.autoClear=true;}
    }});
    // A caller may add its own objects to this scene (the world map mode's bodies, 2026-11-30).
    // The hunt passes none, so nothing here runs for it; whatever is added is the caller's to dispose.
    if(typeof sceneExtension==='function')extension=sceneExtension({THREE,GLTFLoader,DRACOLoader,dracoDecoderPath,scene,feet,map,sun,manifest,fieldId,actorLightUniforms,clearGround:kit?.clear??null});
    if(extension?.castsShadows)shadowWindow?.everyFrame();
  } catch(error){fail(error);return null;}
  // Dust puffs (huntActorMotion.js records: world x/y, age) as soft decals on the ground under
  // the nearest partner's support height; the Pixi layer is hidden while this one draws them.
  function syncDust(puffs,records){
    if(!dustTexture){
      const canvas=globalThis.document?.createElement?.('canvas');const ctx=canvas?.getContext?.('2d');
      if(!ctx)return;
      canvas.width=canvas.height=32;const g=ctx.createRadialGradient(16,16,0,16,16,16);
      g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.6,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=g;ctx.fillRect(0,0,32,32);dustTexture=new THREE.CanvasTexture(canvas);dustTexture.colorSpace=THREE.SRGBColorSpace;
    }
    const life=HUNT_ACTOR_MOTION.dustLifeMs,tint=actorLight?.color??[1,1,1],shown=Math.min(puffs.length,40);
    for(let i=0;i<shown;i++){
      const puff=puffs[i];let mesh=dustMeshes[i];
      if(!mesh){
        const geometry=new THREE.BufferGeometry();geometry.setIndex([0,1,2,0,2,3]);
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(12),3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,0,0,1,0,1,1],2));
        mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:dustTexture,color:0xe6dcc4,transparent:true,depthTest:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
          polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4}));
        mesh.renderOrder=-0.5;mesh.frustumCulled=false;dustMeshes.push(mesh);feet.add(mesh);
      }
      let height=manifest.flatSupport?.height??0,best=Infinity;
      for(const {wild,support} of records){const d=Math.hypot(wild.worldX-puff.x,wild.worldY-puff.y);if(d<best){best=d;height=support.groundHeight;}}
      const k=Math.min(1,puff.age/life),rx=2.5+k*4,ry=1.4+k*2;
      writeAttributes(mesh,{position:[[map.ground(puff.x-rx,puff.y-ry,height+.003),map.ground(puff.x-rx,puff.y+ry,height+.003),
        map.ground(puff.x+rx,puff.y+ry,height+.003),map.ground(puff.x+rx,puff.y-ry,height+.003)].flat(),3]});
      mesh.material.color.setRGB(0.902*tint[0],0.863*tint[1],0.769*tint[2]);
      mesh.material.opacity=0.38*(1-k)**2;mesh.visible=true;
    }
    for(let i=shown;i<dustMeshes.length;i++)dustMeshes[i].visible=false;
  }
  // Pixi overlays the *whole* Three pass. A negative Pixi zIndex alone
  // cannot put a solid tray beneath a wild partner drawn by that pass.
  // Project just the floor pieces on the same support as the partners.
  // The rising cage, rim, feedback and controls stay on their native layers.
  function syncFloorProps(sprites,next){
    let count=0;
    for(const sprite of sprites){
      const {x,y,width,height,anchor,texture}=sprite;
      const wild={worldX:x,worldY:y};
      const node={scale:{x:1,y:1},characterSprite:{x:0,y:0,anchor,texture,scale:sprite.scale}};
      const support=resolveSupport({wild,node,view:next});
      if(!support?.verifiedSourceId||!Number.isFinite(support.groundHeight))continue;
      hide(sprite);
      if(support.offscreen)continue;
      let mesh=floorProps[count++];
      if(!mesh){
        const geometry=new THREE.BufferGeometry();
        geometry.setIndex([0,1,2,0,2,3]);
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(12),3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,0,0,1,0,1,1],2));
        // Tools validly placed under a tree or beside a ledge must stay readable.
        // Draw after opaque scenery but before the transparent partner pass.
        // Leave scene depth intact for the partner and its own occluders.
        const material=new THREE.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,
          side:THREE.DoubleSide,forceSinglePass:true});
        mesh=new THREE.Mesh(geometry,material);
        mesh.renderOrder=-3;
        floorProps.push(mesh);
        scene.add(mesh);
      }
      // Cancel the projected height shift so the front and rear share a pivot.
      const h=(support.sampleHeight??support.groundHeight)+.04;
      const left=x-anchor.x*width,top=y-anchor.y*height-(map.screen(map.ground(x,y,h))[1]-y);
      const right=left+width,bottom=top+height;
      writeAttributes(mesh,{position:[[map.ground(left,top,h),map.ground(left,bottom,h),
        map.ground(right,bottom,h),map.ground(right,top,h)].flat(),3]});
      mesh.material.map=textures.get(texture);
      mesh.visible=true;
    }
    for(let i=count;i<floorProps.length;i++){
      floorProps[i].visible=false;
      floorProps[i].material.map=null;
    }
  }
  function hideActor(actor){
    actor.visible=false;actor.material.map=null;if(actor.userData.shadow)actor.userData.shadow.visible=false;if(actor.userData.core)actor.userData.core.visible=false;
    if(actor.userData.cast){actor.userData.cast.visible=false;actor.userData.cast.material.map=null;}
    const aura=actor.userData.instinct;if(aura)for(const o of [aura.halo,aura.sigil,aura.sparks])o.visible=false;
  }
  // A partner the player is not interacting with, on dry ground, with no instinct glow, and drawable from its atlas page.
  function batchable({wild,node,sprite},next,touched){
    if(touched.has(wild.wildId)||wild.bound||huntWildGlow(wild))return false;
    if(!sprite?.visible||!node?.visible)return false;
    const t=sprite.texture;if(!t?.frame||!t.source?.resource||(t.rotate&&t.rotate!==12))return false;
    return huntGroundKind(next.terrainAt?.(wild.worldX,wild.worldY),manifest.map,wild.worldX,wild.worldY,manifest.kit?.wade)!=='water';   // who wades is drawn on its own, with the waterline
  }
  function drawBatched({wild,node,sprite,frame,support,quad,opacity}){
    const lean=Number.isFinite(node.motionLean)?node.motionLean:0;
    const footprint=huntActorFootprint({speciesId:wild.speciesId,sequenceId:frame?.sequenceId,quad,elevationSin:map.s??Math.sin(52*Math.PI/180),worldZ:wild.worldZ??0});
    const motionScale=Number.isFinite(node.motionShadowScale)&&node.motionShadowScale>0?node.motionShadowScale:1;
    const fade=(node.alpha??wild.passageAlpha??1)*(node.contactShadow?.alpha??1);
    const base={worldX:wild.worldX,worldZ:wild.worldZ??0,groundHeight:support.groundHeight};
    // The same two ground layers as the full path: the feathered contact on the measured footprint, then the dark
    // core where the feet meet the ground. (The sun-cast silhouette stays on the full path only.)
    if(node.contactShadow?.visible!==false){
      const fx=footprint?.x??0,fy=footprint?.y??4,frx=footprint?.radiusX??11,fry=footprint?.radiusY??4,alpha=footprint?.alpha??1;
      wildBatch.add({...base,worldX:wild.worldX+fx,worldY:wild.worldY+fy,shadow:{radiusX:frx*HUNT_ACTOR_SHADOW.contactFeather*motionScale,
        radiusY:fry*HUNT_ACTOR_SHADOW.contactFeather*motionScale,color:0x02070a,alpha:HUNT_ACTOR_SHADOW.contactOpacity*fade*alpha}});
      if(footprint){
        const feet=Math.max(...quad.map(q=>q[1]),0),cx=frx*HUNT_ACTOR_SHADOW.coreScaleX*motionScale,cy=fry*HUNT_ACTOR_SHADOW.coreScaleY*motionScale;
        wildBatch.add({...base,worldX:wild.worldX+fx,worldY:wild.worldY+feet-cy*0.55,shadow:{radiusX:cx,radiusY:cy,color:0x02070a,alpha:HUNT_ACTOR_SHADOW.coreOpacity*fade*alpha}});
      }
    }
    wildBatch.add({...base,texture:sprite.texture,quad:quad.map(([dx,dy])=>[dx-dy*lean,dy]),worldY:wild.worldY,alpha:opacity,color:sprite.tint??0xffffff});
  }
  // Same-length rewrites update in place; a new length gets a new buffer.
  function writeAttributes(mesh,attributes){
    for(const [name,[values,size]] of Object.entries(attributes)){
      const current=mesh.geometry.attributes[name];
      if(current?.array.length===values.length){current.array.set(values);current.needsUpdate=true;}
      else mesh.geometry.setAttribute(name,new THREE.Float32BufferAttribute(values,size));
    }
    mesh.geometry.computeBoundingSphere();
  }
  return Object.freeze({
    setFallbackRestore(callback){restoreFallback=callback;},
    sync({view:next,wildNodes,backgroundNodes=[],dust=null,floorSprites=[]}) {
      if(!active)return false;
      try {
        restore();
        if(suspended)return false;
        // Validate every actor before hiding any existing fallback art.
        const records=next.wildCreatures.map(wild=>{
          const record=nativeActorRecord(wild,wildNodes.get(wild.wildId),{required:true});
          const support=record.hidden?{verifiedSourceId:'HIDDEN_NO_GROUND_PROOF_NEEDED',groundHeight:manifest.flatSupport?.height??0,offscreen:true}
            :resolveSupport({...record,view:next});
          if(!support?.verifiedSourceId||!Number.isFinite(support.groundHeight))throw new Error('HM02_VERIFIED_ACTOR_SUPPORT_MISSING');
          return {...record,support};
        });
        const touched=new Set([next.selectedWildId,next.tools?.rope?.wildId].filter(Boolean));
        for(const r of records)r.batched=!r.support.offscreen&&batchable(r,next,touched);
        const current=records.filter(r=>!r.support.offscreen&&!r.batched).map(r=>r.sprite.texture);
        for(const sprite of floorSprites)current.push(sprite.texture);
        textures.beginFrame(current);
        syncFloorProps(floorSprites,next);
        view=next;const live=new Set();
        // Grass gives way under every partner that can be seen, all alike; one that hides leaves no trace.
        kit?.wind.setPassers(records.filter(r=>!r.support.offscreen&&!r.hidden).map(({wild})=>{const p=map.ground(wild.worldX,wild.worldY,0);return [p[0],p[2]];}));
        // Prints in the sand of everybody whose feet are on the ground, all alike.
        if(kit?.sand){for(const r of records)if(!r.support.offscreen&&!r.hidden&&!((r.wild.worldZ??0)>1)&&Math.max(r.quad[0][1],r.quad[1][1],r.quad[2][1],r.quad[3][1])>-3)kit.sand.walk(r.wild.wildId,r.wild.worldX,r.wild.worldY,Math.abs(r.quad[2][0]-r.quad[0][0]));kit.sand.settle();}
        if(!wildBatch&&records.some(r=>r.batched))wildBatch=createBatchedActorLayer({THREE,scene:feet,lift:feet.position.y,map,light:actorLightUniforms,capacity:40});
        wildBatch?.begin();
        for(const r of [...records].filter(r=>r.batched).sort((a,b)=>a.wild.worldY-b.wild.worldY))drawBatched(r);
        wildBatch?.end();
        for(const {wild,node,sprite,frame,support,quad,opacity,batched} of records){
          live.add(wild.wildId);let actor=actors.get(wild.wildId);if(deepLook)node.deepWater=null;
          if(support.offscreen||batched){if(actor)hideActor(actor);groundContact.hide(wild.wildId);hide(sprite);hide(node.body);hide(node.contactShadow);hide(node.instinctAura);if(batched&&next.selectedWildId!==wild.wildId)hide(node.ring);continue;}
          if(!actor){const geometry=new THREE.BufferGeometry();geometry.setIndex([0,1,2,0,2,3]);geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(12),3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,0,0,1,0,1,1],2));
            const material=new THREE.MeshBasicMaterial({alphaTest:0,transparent:true,depthTest:true,depthWrite:true,side:THREE.DoubleSide,forceSinglePass:true});installFlatGroundDepthCandidate(material,{THREE,groundHeight:support.groundHeight+feet.position.y,eyeDirection:map.eye});if(actorLightUniforms&&deepLook)material.userData.hmWaterTint={value:actorLightUniforms.hmActorWaterTint.value.clone()};if(actorLightUniforms)installHuntActorLight(material,actorLightUniforms);
            actor=new THREE.Mesh(geometry,material);actor.userData.supportHeight=support.groundHeight;actors.set(wild.wildId,actor);feet.add(actor);}
          const t=sprite.texture,p=actor.geometry.attributes.position;
          // A fleeing partner leans into its run (the Pixi node cannot skew, so the lean is applied here).
          const lean=Number.isFinite(node.motionLean)?node.motionLean:0,points=[];
          // In deep water the drawing sinks; the overlays (gauge, mood) and the splash read the same state from the node.
          const deep=deepLook?.step(wild.wildId,wild.speciesId,wild.worldX,wild.worldY,Math.max(0,-Math.min(quad[0][1],quad[1][1])),globalThis.performance?.now?.()??Date.now())??null,sink=deep?.sink??0,dry=deep?.dry??1;
          if(deepLook)node.deepWater=deep;
          quad.forEach(([dx,dy],i)=>{const v=map.actorVertex({worldX:wild.worldX,worldY:wild.worldY,worldZ:wild.worldZ??0,supportOffsetY:0,groundHeight:support.groundHeight},dx-dy*lean,dy+sink);points.push(v);p.setXYZ(i,...v);});
          if(actor.userData.supportHeight!==support.groundHeight){installFlatGroundDepthCandidate(actor.material,{THREE,groundHeight:support.groundHeight+feet.position.y,eyeDirection:map.eye});if(actorLightUniforms)installHuntActorLight(actor.material,actorLightUniforms);actor.userData.supportHeight=support.groundHeight;}
          p.needsUpdate=true;actor.geometry.computeBoundingSphere();if(!actor.material.map)actor.material.needsUpdate=true;actor.material.map=textures.get(t);actor.material.opacity=opacity;actor.material.color.set(sprite.tint??0xffffff);actor.visible=sprite.visible&&node.visible&&!support.offscreen;
          const ellipses=node.threeContactEllipses;
          if(!Array.isArray(ellipses))throw new Error('HM02_EXISTING_SHADOW_BINDING_REQUIRED');
          // HD-2D shadows (Owner 2026-11-03), both under the partner and before
          // transparent actors, keeping the opaque foreground depth test.
          // Layer 1: a feathered contact shadow around the measured soles.
          let shadow=actor.userData.shadow;
          if(!shadow){shadow=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:0x02070a,vertexColors:true,transparent:true,opacity:HUNT_ACTOR_SHADOW.contactOpacity,depthTest:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-3}));
            shadow.renderOrder=-1;actor.userData.shadow=shadow;feet.add(shadow);}
          // Grounding (HUNT_GROUNDING_20261110): the body stands behind its nearest foot, so the contact
          // shadow and any aura sit on the measured footprint, not on the foot point. The five pixel-measured
          // sole profiles keep their own ellipses.
          const footprint=huntActorFootprint({speciesId:wild.speciesId,sequenceId:frame?.sequenceId,quad,elevationSin:map.s??Math.sin(52*Math.PI/180),worldZ:wild.worldZ??0});
          const motionScale=Number.isFinite(node.motionShadowScale)&&node.motionShadowScale>0?node.motionShadowScale:1;
          const measured=node.threeContactMeasured===true||!footprint;
          const envelope=measured?huntContactEnvelope(ellipses,node.motionShadowScale)
            :{x:footprint.x,y:footprint.y,radiusX:footprint.radiusX*HUNT_ACTOR_SHADOW.contactFeather*motionScale,radiusY:footprint.radiusY*HUNT_ACTOR_SHADOW.contactFeather*motionScale};
          if(!envelope)throw new Error('HM02_EXISTING_SHADOW_BINDING_REQUIRED');
          const soft=huntSoftContactVertices(envelope,measured?(x,y)=>map.ground(...nativeShadowPoint(wild,node,x,y),support.groundHeight+.002)
            :(x,y)=>map.ground(wild.worldX+x,wild.worldY+y,support.groundHeight+.002));
          writeAttributes(shadow,{position:[soft.positions,3],color:[soft.colors,4]});
          const fade=(node.alpha??wild.passageAlpha??1)*(node.contactShadow.alpha??1);
          shadow.visible=actor.visible&&node.contactShadow.visible!==false;
          // Layer 1b: the dark core where the feet meet the ground (HUNT_GROUNDING_20261110).
          let core=actor.userData.core;
          if(!core){core=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({color:0x02070a,vertexColors:true,transparent:true,opacity:HUNT_ACTOR_SHADOW.coreOpacity,depthTest:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4}));
            core.renderOrder=-0.9;actor.userData.core=core;feet.add(core);}
          if(footprint&&!measured){
            const feet=Math.max(...quad.map(q=>q[1]),0),cx=footprint.radiusX*HUNT_ACTOR_SHADOW.coreScaleX*motionScale,cy=footprint.radiusY*HUNT_ACTOR_SHADOW.coreScaleY*motionScale;
            const tight=huntSoftContactVertices({x:footprint.x,y:feet-cy*0.55,radiusX:cx,radiusY:cy},(x,y)=>map.ground(wild.worldX+x,wild.worldY+y,support.groundHeight+.0025));
            writeAttributes(core,{position:[tight.positions,3],color:[tight.colors,4]});
            core.visible=shadow.visible;core.material.opacity=HUNT_ACTOR_SHADOW.coreOpacity*fade*footprint.alpha*dry;
          }else core.visible=false;shadow.material.opacity=HUNT_ACTOR_SHADOW.contactOpacity*fade*(measured?1:footprint.alpha)*dry;
          // Wild instinct (Owner 2026-11-10, HUNT_INSTINCT_VFX_20261110): no outline, sigil or sparks -- the
          // footprint itself glows in the tier's colour (veteran elite red-orange, ancestral violet).
          const glow=huntWildGlow(wild);
          shadow.material.color.setHex(glow?glow.color:0x02070a);
          // Its colour says what the partner is, so over deep water it dims but never goes out.
          if(glow){shadow.material.opacity=glow.opacity*fade*(measured?1:footprint.alpha)*(deep?.glow??1);core.visible=false;}
          // Layer 2: the current frame cast along the map's sun, like its props.
          let cast=actor.userData.cast;
          if(!cast){const geometry=new THREE.BufferGeometry();geometry.setIndex([0,1,2,0,2,3]);geometry.setAttribute('uv',new THREE.Float32BufferAttribute([0,1,0,0,1,0,1,1],2));
            cast=new THREE.Mesh(geometry,createHuntCastShadowMaterial(THREE));cast.renderOrder=-2;actor.userData.cast=cast;feet.add(cast);}
          writeAttributes(cast,{position:[huntCastShadowVertices(points,map.ground(wild.worldX,wild.worldY,support.groundHeight),support.groundHeight,huntCastShadowReach(sun)),3]});
          if(!cast.material.map)cast.material.needsUpdate=true;cast.material.map=actor.material.map;
          cast.material.opacity=(fieldId.endsWith('_02')?HUNT_ACTOR_SHADOW.castNightOpacity:HUNT_ACTOR_SHADOW.castOpacity)*fade*dry;
          cast.visible=shadow.visible&&dry>.1;
          // In a prop's shade the partner darkens too, eased in and out.
          if(sunShade?.ready&&actor.material.userData.hmShade){
            const [gx,gy,gz]=map.ground(wild.worldX,wild.worldY,support.groundHeight+.02),clock=globalThis.performance?.now?.()??Date.now();
            const target=(wild.worldZ??0)>1?0:sunShade.shadeAt({x:gx,y:gy,z:gz});
            actor.userData.shade=easeShade(actor.userData.shade??target,target,clock-(actor.userData.shadeClock??clock));actor.userData.shadeClock=clock;
            actor.material.userData.hmShade.value=actor.userData.shade*SUN_SHADE.darken;
          }
          groundContact.update(wild.wildId,{wild,deep,ownPrints:Boolean(kit?.sand),kind:huntGroundKind(next.terrainAt?.(wild.worldX,wild.worldY),manifest.map,wild.worldX,wild.worldY,manifest.kit?.wade),actor,quad,footprint,groundHeight:support.groundHeight,visible:actor.visible,fade,now:globalThis.performance?.now?.()??Date.now()});
          hide(sprite);hide(node.body);hide(node.contactShadow);hide(node.instinctAura);
          // The idle 2D ring floats over the 3D scene ahead of the feet and frames the partner like a sticker;
          // the 3D ground layers replace it. The gold ring of a tethered partner stays (HUNT_GROUNDING_20261110).
          if(next.selectedWildId!==wild.wildId)hide(node.ring);
        }
        for(const [id,a]of actors)if(!live.has(id)){groundContact.remove(id);deepLook?.remove(id);feet.remove(a);for(const layer of [a.userData.shadow,a.userData.core,a.userData.cast])if(layer){feet.remove(layer);layer.geometry.dispose();layer.material.dispose();}a.geometry.dispose();a.material.dispose();actors.delete(id);}
        for(const n of backgroundNodes)hide(n);
        if(dust?.graphic&&Array.isArray(dust.puffs)){hide(dust.graphic);syncDust(dust.puffs,records);}
        // Keep native UI/rings/stamina/tools and pointer mapping on existing Pixi.
        if(!baked&&!authored){const night=fieldId.endsWith('_02');ambient.intensity=night?.55:1.6;sun.intensity=night?.65:2.2;sun.color.set(night?0x9eb8ff:0xffe3b0);}
        return true;
      }catch(error){fail(error);return false;}
    },
    setReviewSuspended(value){
      if(!reviewHarness)throw new Error('HUNT_REVIEW_ONLY');suspended=Boolean(value);
      if(suspended){restore();restoreFallback?.();}
    },
    getDiagnostics(){return {active,kit:kit?.diagnostics()??null,shadow:shadowWindow?.diagnostics()??null,wildBatch:wildBatch?.diagnostics()??null,groundContact:groundContact.diagnostics(),deepWater:deepLook?.diagnostics()??null,ambient:ambientLife.diagnostics(),vents:ventSmoke.diagnostics(),drainFlow:drainFlow.diagnostics(),water:liquidFlow?.diagnostics()??null,geometry:geometryRelease?.diagnostics()??null,threeUsed:active&&!suspended&&view!==null,renderer:'THREE_SHARED_PIXI_WEBGL2_HUNT_UNIFIED',map:manifest.map??'hm02',fieldId,canvasCount:1,contextCount:1,actorCount:actors.size,actorTextureCount:textures.getDiagnostics().entries,actorTextures:textures.getDiagnostics(),assetVersion:manifest.assetVersion??null,treeSelection:manifest.treeSelection??null,horizontalRotationEnabled:false,hd2d:hd2d?.getDiagnostics()??null,projectionElevationDegrees:manifest.projection.elevationDegrees,residentFrameTextures:external?.textures.length??0,frameIndex,externalAssets:external?.stats??null,fallback2DRetained:true,fallback2DReleaseApproved:false,qaApproved:false,three:renderer?.info,measuredMobilePerformance:false,cleanupErrors:[...cleanupErrors,...resourceDisposer.getErrors()],sharedPass:pass?.getDiagnostics()??null};},
    dispose
  });
}
