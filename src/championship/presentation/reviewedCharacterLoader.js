import {createPixiAssetScope} from './pixiCharacterRuntimeBundle.js';
import {retryingFetch} from './assetRetry.js';
import {reviewedNumericClip,sampleReviewedCharacterClip,createReviewedArenaPlayback,reviewedHuntMotionClip,huntClipRate} from './reviewedCharacterAnimation.js';
import {reviewedCharacterSelection,reviewedCharacterSelections,reviewedGeneralDisplayScale} from './reviewedSelection.js';
import {reviewedDocumentRef,handoffOnlyArenaEntry} from './animationHandoff.js';
import {characterAssetUrl,characterRelativeAssetUrl} from './characterAssetDelivery.js';
import { fetchVerified } from './verifiedFetch.js';
import { createArenaFlightArt, createFieldFlight } from './wingFlightArt.js';
import { prefersReducedMotion } from './presentationPreferences.js';
import { signatureMoveClip, signatureClipTicks } from './signatureMoveClip.js';
import { signatureAnimationOf } from './signatureAnimations.js';

export {reviewedCharacterSelection,reviewedCharacterSelections};
// The original atlas pages of these species are retired; only timing/geometry remain.
export const reviewedReplacesOriginal=(speciesId,href)=>reviewedCharacterSelection(speciesId,href)?.replacesOriginal===true;
export function reviewedSpeciesForEntity(config,bindings,baseUrl){
  const ids=[...new Set(bindings.filter(b=>b.entityId===config.entityId)
    .map(b=>reviewedCharacterSelection(b.speciesId,baseUrl)?.speciesId).filter(Boolean))];
  if(ids.length>1)throw Error('REVIEWED_ENTITY_CANONICAL_IDENTITY_CONFLICT');
  return ids[0]??config.speciesId;
}
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
const defaultFetch=(...args)=>retryingFetch(...args);

/** Constrained mobile / saver devices cap parallel atlas decodes to avoid WebGL OOM. */
export function reviewedDecodeConcurrency(assetCount,{constrained=null}={}){
  const isConstrained=constrained!==null?Boolean(constrained):(
    globalThis.document?.documentElement?.dataset?.quality==='saver'
    ||globalThis.navigator?.connection?.saveData===true
    ||(Number(globalThis.navigator?.deviceMemory)>0&&Number(globalThis.navigator?.deviceMemory)<=4)
    ||globalThis.matchMedia?.('(pointer: coarse)')?.matches===true
  );
  return Math.max(1,Math.min(isConstrained?2:4,assetCount));
}

export async function attachReviewedCharacterAnimation({bundle,PIXI,speciesId,baseUrl,signal,usage='all',requiredNumeric=null,fetchImpl=defaultFetch}) {
  const entry=reviewedCharacterSelection(speciesId,baseUrl)??(usage==='arena'?await handoffOnlyArenaEntry(speciesId,baseUrl,fetchImpl):null);
  if(!entry)return bundle;
  // The QA handoff switch (animationHandoff.js) may pick the entry's alternative manifest.
  const ref=await reviewedDocumentRef(entry,baseUrl,fetchImpl),url=characterAssetUrl(ref.path,baseUrl);
  let document;
  try{
    const {response,body:text,hash}=await fetchVerified(options=>fetchImpl(url,{signal,...options}),ref.sha256,{signal});
    if(!response.ok)throw Error('REVIEWED_ANIMATION_HTTP_'+response.status);
    if(hash!==ref.sha256)throw Error('REVIEWED_ANIMATION_HASH');
    document=JSON.parse(text);
    // The public manifest lists frames as [{id,...}]; the runtime reads them by id.
    if(Array.isArray(document.frames))document={...document,frames:Object.fromEntries(document.frames.map(({id,...f})=>[id,f]))};
    if(document.schemaVersion!==1||document.speciesId!==entry.speciesId||document.displayCode!==entry.displayCode
      ||!['REVIEWED_CHARACTER_ANIMATION_LOCAL','REVIEWED_CHARACTER_ANIMATION_PUBLIC'].includes(document.kind))throw Error('REVIEWED_ANIMATION_IDENTITY');
  }catch(error){await bundle.dispose();throw error;}
  if(requiredNumeric&&!reviewedNumericClip(document,requiredNumeric.side,requiredNumeric.id))return bundle;
  const scope=createPixiAssetScope(PIXI,baseUrl,{signal});
  const images=new Map(),imageLoadKeys=new Map(),blobUrls=new Set(),textures=new Map(),geometry=new Map();
  // Special-move drawings have a file of their own, fetched once the partner fights (loadSignature below): no other screen pays for them.
  const signatureRef=usage==='general'?signatureAnimationOf(entry.speciesId):null;
  const needed=new Set(usage==='all'?Object.keys(document.frames):document.clips.filter(c=>usage==='arena'?c.mode==='arena':c.mode!=='arena')
    .flatMap(c=>[...c.frames.map(f=>f.assetId),...(c.neutralReturn?[c.neutralReturn.assetId]:[])]));
  // A partial delivery (only one of the two sets) keeps the native body for the mode it lacks.
  if(!needed.size)return bundle;
  // web-v2 packs each mode on its own pages; a frame shared with Arena carries
  // an Arena page placement so one mode never downloads the other's pages.
  const frameEntries=Object.entries(document.frames).filter(([key])=>needed.has(key))
    .map(([key,f])=>[key,usage==='arena'&&f.arena?{...f,...f.arena}:f]);
  let disposed=false,disposal=null;
  const dispose=()=>disposal??=(async()=>{
    disposed=true;
    for(const texture of textures.values())texture.destroy(false);
    textures.clear();
    await Promise.allSettled([...imageLoadKeys.values()].map(key=>scope.Assets.unload(key)));
    for(const blobUrl of blobUrls){try{URL.revokeObjectURL(blobUrl);}catch{/* ignore */}}
    blobUrls.clear();imageLoadKeys.clear();images.clear();await bundle.dispose();
  })();
  const loadPages=async entries=>{
    const assets=[...new Map(entries.map(([,f])=>[f.image,f])).values()].filter(f=>!images.has(characterRelativeAssetUrl(f.image,ref.path,baseUrl)));
    const useBlobDecode=typeof globalThis.document!=='undefined'&&typeof Blob==='function'&&typeof URL?.createObjectURL==='function';
    let next=0;
    const workers=reviewedDecodeConcurrency(assets.length);
    const results=await Promise.allSettled(Array.from({length:workers},async()=>{
      while(next<assets.length){
        signal?.throwIfAborted();const frame=assets[next++];
        if(!/^(images|web-atlas-v1|web-atlas-v2)\/[a-f0-9]{64}\.(png|webp)$/.test(frame.image))throw Error('REVIEWED_IMAGE_PATH');
        const imageUrl=characterRelativeAssetUrl(frame.image,ref.path,baseUrl);
        // Check immutable reviewed bytes once, then decode those verified bytes directly
        // via an object URL in the browser so mobile never downloads every atlas page twice.
        const result=await fetchImpl(imageUrl,{signal});if(!result.ok)throw Error('REVIEWED_IMAGE_HTTP_'+result.status);
        const bytes=await result.arrayBuffer();
        if(await digest(bytes)!==frame.sha256)throw Error('REVIEWED_IMAGE_HASH');
        signal?.throwIfAborted();
        if(useBlobDecode){
          const mime=frame.image.endsWith('.webp')?'image/webp':'image/png';
          const blobUrl=URL.createObjectURL(new Blob([bytes],{type:mime}));
          blobUrls.add(blobUrl);
          imageLoadKeys.set(imageUrl,blobUrl);
          images.set(imageUrl,await scope.Assets.load({src:blobUrl,parser:'texture'}));
        }else{
          imageLoadKeys.set(imageUrl,imageUrl);
          images.set(imageUrl,await scope.Assets.load(imageUrl));
        }
        signal?.throwIfAborted();
      }
    }));
    const failed=results.find(result=>result.status==='rejected');if(failed)throw failed.reason;
  };
  try {
    await loadPages(frameEntries);
    // Presenters mirror reviewed art on the native flipBits, so General art must face
    // the way the native cells do. A set drawn facing the other way is selected with
    // generalMirror: its General frames load mirrored about the pivot (texture UVs,
    // trim, origin and bounds), leaving the reviewed pixels and manifest unchanged.
    // generalMirrorFrames lists single frames drawn facing opposite to the rest of
    // their set (by-eye review 2026-10-29); each is mirrored relative to the set.
    const mirrorFrames=new Set(usage==='general'?entry.generalMirrorFrames??[]:[]);
    // An exact-base, loopback candidate can have a different authored facing
    // from its retired predecessor. Public selection keeps its own policy.
    const generalMirror=ref.handoff&&typeof ref.generalMirror==='boolean'?ref.generalMirror:entry.generalMirror;
    const mirrorOf=key=>usage==='general'&&(generalMirror===true)!==mirrorFrames.has(key);
    // Stage body size on General screens: generalDisplayScale (selection) draws a set
    // larger or smaller in native units by changing its effective density only.
    const displayScale=usage==='general'?reviewedGeneralDisplayScale(entry):1;
    const saverQuality=globalThis.document?.documentElement?.dataset?.quality==='saver';
    const addFrames=entries=>{for(const [key,f] of entries){
      const image=images.get(characterRelativeAssetUrl(f.image,ref.path,baseUrl)),size=f.sourceSize;
      if(!size?.every(v=>Number.isFinite(v)&&v>0)||!f.origin?.every(Number.isFinite)||!(f.density>0))throw Error('REVIEWED_FRAME_GEOMETRY');
      const density=f.density/displayScale;
      const crop=f.frame??[0,0,...size],stored=f.trim??[0,0,...size],mirrorGeneral=mirrorOf(key);
      const trim=mirrorGeneral?[size[0]-stored[0]-stored[2],stored[1],stored[2],stored[3]]:stored;
      const origin=mirrorGeneral?[size[0]-f.origin[0],f.origin[1]]:f.origin;
      const source=image.source;
      if(crop[0]<0||crop[1]<0||crop[0]+crop[2]>source.pixelWidth||crop[1]+crop[3]>source.pixelHeight)throw Error('REVIEWED_FRAME_OUTSIDE_IMAGE');
      // Pixel art keeps hard texels. Painted handoff art (sampling 'smooth', 2026-11-01) is drawn smaller than
      // its texels on low-resolution renderers; nearest dropped texels there, so it is filtered through mipmaps.
      // Under saver quality, keep linear filtering without allocating extra mipmap chains (+33% GPU memory).
      if(f.sampling==='smooth'){source.scaleMode='linear';if(!saverQuality)source.autoGenerateMipmaps=true;}
      else if(!source.autoGenerateMipmaps)source.scaleMode='nearest';
      const texture=new PIXI.Texture({source,frame:new PIXI.Rectangle(...crop),orig:new PIXI.Rectangle(0,0,...size),
        trim:f.trim||mirrorGeneral?new PIXI.Rectangle(...trim):undefined,...(mirrorGeneral?{rotate:12}:{})});// 12 = groupD8.MIRROR_HORIZONTAL
      textures.set(key,texture);
      geometry.set(key,{scale:density,origin,sourceSize:size,blank:false,mirrored:mirrorGeneral,
        nativeBounds:[(trim[0]-origin[0])/density,(trim[1]-origin[1])/density,
          (trim[0]+trim[2]-origin[0])/density,(trim[1]+trim[3]-origin[1])/density]});
    }};
    addFrames(frameEntries);
    // The battle starts without waiting for this; until the page is there, or if it never comes, the usual motion plays.
    let signatureLoad=null;
    const loadSignature=()=>signatureLoad??=(async()=>{
      const {response,body:own,hash}=await fetchVerified(options=>fetchImpl(characterAssetUrl(signatureRef.path,baseUrl),{signal,...options}),signatureRef.sha256,{signal});
      if(!response.ok||hash!==signatureRef.sha256||disposed)return;
      const {frames,clips}=JSON.parse(own),entries=frames.map(({id,...f})=>[id,f]);
      await loadPages(entries);
      if(!disposed){Object.assign(document.frames,Object.fromEntries(entries));addFrames(entries);document.clips.push(...clips);return;}
      // The battle was left while the page was still on its way.
      await Promise.allSettled([...imageLoadKeys.values()].map(key=>scope.Assets.unload(key)));
      for(const blobUrl of blobUrls)URL.revokeObjectURL(blobUrl);
      blobUrls.clear();imageLoadKeys.clear();images.clear();
    })().catch(()=>{});
    // Data Arena sizes a body to its role height from one constant reference, as native
    // art is sized from its standing frame: the median height of the facing-down walk.
    if(usage==='arena'){
      const walk=document.clips.find(c=>c.mode==='arena'&&c.direction==='D'&&['move','walk'].includes(c.action))
        ??document.clips.find(c=>c.mode==='arena'&&['move','walk'].includes(c.action));
      const heights=(walk?.frames??[]).map(f=>geometry.get(f.assetId)?.nativeBounds).filter(Boolean).map(b=>b[3]-b[1]).sort((a,b)=>a-b);
      const authoredReference=document.arenaSourcePlayback?.referenceHeight;
      // A uniform web raster derivative retains the calibrated world reference;
      // antialiasing at its crop edge must not resize the entire character.
      const referenceHeight=Number.isFinite(authoredReference)&&authoredReference>0&&authoredReference<=4096
        ?authoredReference:heights.length?heights[heights.length>>1]:64;
      for(const g of geometry.values())g.referenceHeight=referenceHeight;
      // arenaGroundFromWalk (selection): a set whose Arena pivots sit inside the body
      // gets one ground correction per direction (median feet of that direction's
      // walk), applied to every action in the direction so relative motion is kept.
      if(entry.arenaGroundFromWalk===true){
        const moved=new Set();
        for(const dir of new Set(document.clips.filter(c=>c.mode==='arena').map(c=>c.direction))){
          // A clip without a heading (the static KO) grounds its own contact instead of a walk's.
          const reference=dir==null?document.clips.find(c=>c.mode==='arena'&&c.direction==null)
            :document.clips.find(c=>c.mode==='arena'&&c.direction===dir&&['move','walk'].includes(c.action));
          const feet=(reference?.frames??[])
            .map(f=>geometry.get(f.assetId)?.nativeBounds?.[3]).filter(Number.isFinite).sort((a,b)=>a-b);
          const shift=feet.length?feet[feet.length>>1]:0;
          if(!(shift>0))continue;
          for(const c of document.clips)if(c.mode==='arena'&&c.direction===dir)for(const f of c.frames){
            const g=geometry.get(f.assetId);if(!g||moved.has(f.assetId))continue;moved.add(f.assetId);
            g.origin=[g.origin[0],g.origin[1]+shift*g.scale];g.nativeBounds=[g.nativeBounds[0],g.nativeBounds[1]-shift,g.nativeBounds[2],g.nativeBounds[3]-shift];
            g.groundShift=shift;
          }
        }
      }
    }
    // Upload only the shared pages touched by the requested actions. No
    // sampling, animation state changes or ownership transfer to the scene.
    function warmArenaClips(renderer,actions) {
      if(usage!=='arena' || disposed || !renderer.texture?.initSource) return;
      const pages=new Set();
      for(const clip of document.clips) {
        if(clip.mode!=='arena' || !actions.includes(clip.action.split('-')[0])) continue; // 'melee' takes its blows ('melee-kick' ...) along
        for(const frame of clip.frames) {
          const source=textures.get(frame.assetId)?.source;
          if(source) pages.add(source);
        }
      }
      for(const source of pages) renderer.texture.initSource(source);
    }
    return Object.freeze({...bundle,reviewedAnimation:document,warmArenaClips,createActor(options={}){
      if(disposed)throw Error('REVIEWED_ANIMATION_DISPOSED');
      // A legacy entity can back more than one original species. The selected
      // artwork belongs to its canonical identity, never every entity alias.
      if(options.speciesId&&options.speciesId.replace(/^championship:creature:/,'')!==entry.speciesId)return bundle.createActor(options);
      const actor=bundle.createActor(options),sprite=actor.sprite;
      const baselineAnchor={x:sprite.anchor.x,y:sprite.anchor.y};
      const side=options.side??'main',baseline=bundle.runtime.sides[side]?.animations??[];
      const source=new Map(baseline.map(a=>[a.id,a]));
      let current=null;
      // Chibi-pixel sets (2026-11-26) draw the original's colour-effect frames (red flash, black/white
      // silhouette, grey petrify) in normal colours on the locked palette; the step's `effect` is applied here
      // and removed again on the next frame without one, restoring the sprite's own tint and filters.
      let effectState=null;
      const setEffect=kind=>{
        kind=kind??null;
        if((effectState?.kind??null)===kind)return;
        if(effectState){
          sprite.tint=effectState.tint;
          if(effectState.filter){const rest=(sprite.filters??[]).filter(f=>f!==effectState.filter);sprite.filters=rest.length?rest:null;}
          effectState=null;
        }
        if(!kind)return;
        const state={kind,tint:sprite.tint,filter:null};
        if(kind==='flashRed')sprite.tint=0xff5a4a;
        else if(kind==='silhouetteBlack')sprite.tint=0x14141c;
        else if((kind==='silhouetteWhite'||kind==='grey')&&typeof PIXI.ColorMatrixFilter==='function'){
          const filter=new PIXI.ColorMatrixFilter();
          if(kind==='grey')filter.desaturate();else filter.matrix=[0,0,0,0,1,0,0,0,0,1,0,0,0,0,1,0,0,0,1,0];
          state.filter=filter;sprite.filters=[...(sprite.filters??[]),filter];
        }
        effectState=state;
      };
      const restoreBaselineAnchor=()=>{sprite.anchor.set(baselineAnchor.x,baselineAnchor.y);setEffect(null);};
      const apply=(sample)=>{
        if(!sample||!textures.has(sample.assetId)){setEffect(null);return null;}
        setEffect(sample.effect);
        const placement=geometry.get(sample.assetId),raw=sample.offset??[0,0],offset=placement.mirrored?[-raw[0],raw[1]]:raw;
        const adjusted={...placement,origin:placement.origin.map((v,i)=>v-offset[i]),
          nativeBounds:placement.nativeBounds.map((v,i)=>v+offset[i%2]/placement.scale)};
        sprite.texture=textures.get(sample.assetId);sprite.anchor.set(adjusted.origin[0]/placement.sourceSize[0],adjusted.origin[1]/placement.sourceSize[1]);
        current={...sample,geometry:adjusted,mirrorX:document.frames[sample.assetId].mirrorX===true,sourceFrameIndex:sample.frameIndex};return current;
      };
      // Hunt (Owner 2026-11-03): a looping reviewed clip runs on its own clock
      // while the native sequence stays the same. The native loop is often
      // shorter than the reviewed walk, so reading only its position restarted
      // the walk every loop and left long clips on their first drawings.
      const hunt=options.presentation==='hunt';
      let huntClock={sequenceId:null,ticks:0,last:0},travelSpeed=null;
      const huntTicks=(sequence,id,ticks)=>{
        if(huntClock.sequenceId!==id){huntClock={sequenceId:id,ticks,last:ticks};return ticks;}
        const intro=sequence.frames.slice(0,sequence.loopStartFrame??0).reduce((n,f)=>n+f.ticks,0);
        const loop=sequence.frames.reduce((n,f)=>n+f.ticks,0)-intro;
        let step=ticks-huntClock.last;if(step<0)step+=loop;
        huntClock.last=ticks;huntClock.ticks+=Math.max(0,step)*(hunt?huntClipRate(id,travelSpeed):1);
        return huntClock.ticks;
      };
      let heldStart=null,heldSequence=null;
      // Ranch and hunt: a winged partner flies part of the way it walks (wingFlightArt.js). A look only: where it is, how
      // fast it goes and what it may do stay the game's. The hunt raises the drawing itself; the ranch adds `flightLift`.
      const fieldFlight=side==='main'&&(hunt||options.presentation==='raising')?createFieldFlight(document):null;
      let grounded=false,flown={x:null,y:null,at:-1};
      const flyOver=frame=>{
        const now=(options.now??(()=>performance.now()))()/1000;
        const ranch=!hunt&&frame.actorAuthority==='NORMAL_RAISING';
        if(ranch&&frame.positionQ12&&(frame.positionQ12[0]!==flown.x||frame.positionQ12[1]!==flown.y))
          flown={x:frame.positionQ12[0],y:frame.positionQ12[1],at:flown.x===null?-1:now};
        // Standing still between two walks (sequence 0) lets it come down; anything else it does belongs on the ground.
        const walks=hunt?frame.sequenceId===2||frame.sequenceId===3:ranch&&frame.sequenceId===2;
        if(grounded||prefersReducedMotion()||!walks&&frame.sequenceId!==0||!hunt&&!ranch)return {flying:null,lift:fieldFlight.drop(now)};
        const flying=fieldFlight.step(walks&&(hunt?travelSpeed>6:now-flown.at<.12),now);
        return {flying,lift:fieldFlight.lift};
      };
      const nativeApply=frame=>{
        restoreBaselineAnchor();
        const native=actor.nativeFramePresenter?.apply(frame)??null;
        const sequence=source.get(frame?.sequenceId),binding=(hunt?reviewedHuntMotionClip:reviewedNumericClip)(document,side,frame?.sequenceId);
        // Owner 2026-10-28: a flipped native frame mirrors the reviewed artwork (the
        // presenter mirrors the sprite from flipBits) instead of showing the original.
        const release=!hunt&&frame?.actorAuthority==='NORMAL_RAISING'&&frame.state===7&&frame.sequenceId===5
          &&binding?.clip.action==='release_fall_land'&&Number.isFinite(frame.nativeFrame);
        const asleep=!hunt&&frame?.actorAuthority==='NORMAL_RAISING'&&(frame.state===4||frame.state===25)
          &&frame.sequenceId===13&&binding?.clip.action==='sleep'&&binding.clip.loop&&Number.isFinite(frame.nativeFrame);
        if((!release&&!asleep)||heldSequence!==frame.sequenceId)heldStart=null;
        heldSequence=frame?.sequenceId;
        if(!frame||!sequence||!binding){current=null;return native;}
        let ticks=sequence.frames.slice(0,frame.frameIndex).reduce((n,f)=>n+f.ticks,0)+(frame.elapsedQ12??0)/4096;
        // Ranch (Owner 2026-11-04): the same clock outside the hunt. A carried partner's native struggle (sequence 11)
        // loops every 11 ticks while its reviewed pair runs 320 ms, so the second drawing showed 12 % of the time and
        // the body looked pinned. A looping native sequence keeps its reviewed clip looping on its own clock; a
        // one-shot that is longer than the native sequence is compressed into it so its last drawings still play.
        let clip=binding.clip;
        if(sequence.playbackMode===2&&!options.reducedMotion&&(hunt?binding.clip.loop:true)){
          ticks=huntTicks(sequence,frame.sequenceId,ticks);if(!hunt)clip={...clip,loop:true};
        }else{
          huntClock.sequenceId=null;
          const nativeTicks=sequence.frames.reduce((n,f)=>n+f.ticks,0),reviewedTicks=clip.frames.reduce((n,f)=>n+f.durationMs,0)*60/1000;
          // The source holds a single pose after 7 ticks for a gentle drop
          // or 37 for sleep. Its local time resets, but the resident clock
          // continues. The reviewed clip decides whether to loop or hold.
          if(release||asleep){
            if(heldStart===null||frame.active)heldStart=frame.nativeFrame-(frame.active?ticks:nativeTicks);
            ticks=frame.nativeFrame-heldStart;
          }else if(!hunt&&sequence.playbackMode===1&&!options.reducedMotion&&nativeTicks>0&&reviewedTicks>nativeTicks)ticks*=reviewedTicks/nativeTicks;
        }
        const air=fieldFlight?flyOver(frame):null;
        const raise=pose=>pose&&hunt&&air?.lift>0?{...pose,offset:[pose.offset?.[0]??0,(pose.offset?.[1]??0)-air.lift*(geometry.get(pose.assetId)?.scale??0)]}:pose;
        const sampled=apply(raise(air?.flying??sampleReviewedCharacterClip(document,side,frame.sequenceId,clip,ticks*1000/60,{holdFirst:options.reducedMotion,nativeActive:frame.active,
          terminal:[15,25].includes(frame.sequenceId)&&['down','down_ko','bound_down'].includes(binding.clip.action)})));
        if(sampled&&air)sampled.flightLift=air.lift;
        // A front-facing clip (handoff facingLocked) is drawn as authored, never mirrored by facing.
        if(sampled&&!air?.flying&&binding.clip.facingLocked===true)sampled.facingLocked=true;
        // The snapshot keeps the native frame's authority and flips under the
        // reviewed drawing: the shared Hunt Three scene refuses a frame without
        // them, and dropped to its 2D fallback whenever a reviewed partner was out.
        if(sampled)current={...native,...sampled};
        return {...native,...sampled};
      };
      let id=options.animation??0,elapsed=0,fallbackId=null;
      const fallback=(deltaMS=0)=>{
        current=null;restoreBaselineAnchor();
        if(fallbackId!==id){fallbackId=id;return actor.controller?.setAnimation(id);}
        // Missing terminal drawings hold the existing legal source pose.
        return (side==='sub'?id===5:[15,25].includes(id))?actor.controller?.getSnapshot():actor.controller?.update?.({deltaMS});
      };
      const controller={setAnimation(value){id=value;elapsed=0;return this.update({deltaMS:0});},update({deltaMS=0}){
        elapsed+=Math.max(0,deltaMS);const binding=reviewedNumericClip(document,side,id);
        if(!binding)return fallback(deltaMS);
        const sample=apply(sampleReviewedCharacterClip(document,side,id,binding.clip,options.reducedMotion?0:elapsed,{holdFirst:options.reducedMotion,terminal:side==='sub'?id===5:[15,25].includes(id)}));
        if(!sample)return fallback(deltaMS);
        fallbackId=null;return sample;
      },
      // A partial Arena set hands a body back to its native art: the next setAnimation restarts the native sequence.
      resumeNative(){current=null;fallbackId=null;restoreBaselineAnchor();},
      getSnapshot:()=>current??actor.controller?.getSnapshot()};
      if(usage!=='arena')controller.update({deltaMS:0});
      const flightArt=usage==='arena'?createArenaFlightArt(document):null;
      const arenaPlayback=createReviewedArenaPlayback(document,{...options,flightArt,nativeFallback:bundle.getDiagnostics?.().nativePixels!==false});
      if(actor.battleAnimator&&signatureRef)loadSignature();
      const battleAnimator=actor.battleAnimator?{...actor.battleAnimator,apply(request){
        restoreBaselineAnchor();
        const native=actor.battleAnimator.apply(request),binding=reviewedNumericClip(document,side,request.sequenceId);
        if(!native||!binding){current=null;return native;}
        // The special move's own drawings, for as long as the battle says the show runs.
        const special=request.signature&&!options.reducedMotion?signatureMoveClip(document,request.signature.moveId):null;
        if(special&&request.signature.tick<signatureClipTicks(special)){
          const shown=apply(sampleReviewedCharacterClip(document,side,request.sequenceId,special,request.signature.tick*1000/60));
          if(shown)return {...native,...shown,baseBounds:geometry.get(reviewedNumericClip(document,side,0)?.clip?.frames?.[0]?.assetId)?.nativeBounds??native.baseBounds};
        }
        const sequence=source.get(request.sequenceId)??source.get(0);if(!sequence?.frames?.length){current=null;return native;}
        const ticks=sequence.frames.slice(0,native.frameIndex).reduce((n,f)=>n+f.ticks,0)+(native.elapsedQ12??0)/4096;
        const sample=apply(sampleReviewedCharacterClip(document,side,request.sequenceId,binding.clip,ticks*1000/60,{holdFirst:options.reducedMotion,nativeActive:native.active,
          terminal:[15,25].includes(request.sequenceId)}));
        return {...native,...sample,baseBounds:geometry.get(reviewedNumericClip(document,side,0)?.clip?.frames?.[0]?.assetId)?.nativeBounds??native.baseBounds};
      },getSnapshot:()=>current}:null;
      return Object.freeze({...actor,controller,
        nativeFramePresenter:actor.nativeFramePresenter?{...actor.nativeFramePresenter,apply:nativeApply,
          // The partner's travel speed (world px per second), so a hunt walk or run keeps pace.
          setTravelSpeed(speed){travelSpeed=Number.isFinite(speed)?speed:null;},
          // On a thing in the cage, or anywhere else the wings must stay folded.
          setGrounded(value){grounded=value===true;},
          getSnapshot:()=>current??actor.nativeFramePresenter.getSnapshot()}:null,
        battleAnimator,reviewedArena:{referenceHeight:[...geometry.values()][0]?.referenceHeight??null,partial:entry.partialArena===true,canFly:Boolean(flightArt?.setOf('L')),
          castAttachment(event){const socket=arenaPlayback.castAttachment(event);return socket?{...socket,geometry:geometry.get(socket.assetId),mirrorX:document.frames[socket.assetId]?.mirrorX===true}:null;},
          observe:event=>arenaPlayback.observe(event),restrike:(time, id)=>arenaPlayback.restrike(time, id),reset:()=>arenaPlayback.reset(),sample(state){
          const sample=arenaPlayback.sample(state);if(sample.fallbackSequenceId!==undefined){
            current=null;actor.controller?.setAnimation(sample.fallbackSequenceId);restoreBaselineAnchor();return sample;
          }
          return apply(sample)??sample;
        },getSnapshot:()=>current},
        sequencePlayer:options.nativeSequence?{advanceNative(delta){const native=actor.sequencePlayer.advanceNative(delta);elapsed+=delta/4096*1000/60;const sampled=controller.update({deltaMS:0});return {...native,...sampled};},getSnapshot:()=>({...actor.sequencePlayer.getSnapshot(),...current})}:actor.sequencePlayer});
    },getDiagnostics:()=>{
      const base=bundle.getDiagnostics(),sources=[...new Set([...images.values()].map(texture=>texture.source))];
      const pages=sources.map((source,i)=>({sourceIndex:(base.textureMemory?.sourceCount??0)+i,width:source.pixelWidth,height:source.pixelHeight,
        baseRgbaBytes:source.pixelWidth*source.pixelHeight*4,countedInEstimate:true,side:'reviewed',page:i}));
      const bytes=pages.reduce((n,p)=>n+p.baseRgbaBytes,0),memory=base.textureMemory;
      return {...base,...(memory?{textureMemory:{...memory,pageCount:memory.pageCount+pages.length,sourceCount:memory.sourceCount+sources.length,
        estimatedBaseRgbaBytes:memory.estimatedBaseRgbaBytes===null?null:memory.estimatedBaseRgbaBytes+bytes,atlasPages:[...memory.atlasPages,...pages]}}:{}),
        reviewedAnimation:{displayCode:entry.displayCode,loadedFrames:textures.size,loadedImages:images.size,estimatedBaseRgbaBytes:bytes,
          measurement:'BASE_RGBA8_ESTIMATE_NOT_GPU_USAGE',scope:entry.replacesOriginal===true?'REPLACES_ORIGINAL':'LOCAL_ONLY',usage,mainMirror:'MIRRORS_REVIEWED_ON_FLIPBITS'}};
    },dispose});
  }catch(error){await dispose();throw error;}
}

// The existing result scene owns this sprite, native result tick counter and
// ticker. Its HUD cells remain the legal fallback; no second scene is mounted.
export async function loadReviewedResultSub({PIXI,sprite,speciesId,sequenceId,baseUrl=globalThis.location?.href,signal,fetchImpl=globalThis.fetch}){
  if(!reviewedCharacterSelection(speciesId,baseUrl))return null;
  const baseline={runtime:{sides:{main:{animations:[]},sub:{animations:[]}}},
    createActor:()=>({sprite,controller:{setAnimation(){},getSnapshot:()=>null}}),getDiagnostics:()=>({}),async dispose(){}};
  const bundle=await attachReviewedCharacterAnimation({bundle:baseline,PIXI,speciesId,baseUrl,signal,fetchImpl,usage:'general',requiredNumeric:{side:'sub',id:sequenceId}});
  if(!bundle.reviewedAnimation){await bundle.dispose();return null;}
  const binding=reviewedNumericClip(bundle.reviewedAnimation,'sub',sequenceId);
  const actor=bundle.createActor({side:'sub',animation:sequenceId});
  const entry=reviewedCharacterSelection(speciesId,baseUrl),display=reviewedGeneralDisplayScale(entry);
  const boxes=binding.clip.frames.map(f=>{
    const frame=bundle.reviewedAnimation.frames[f.assetId],trim=frame.trim??[0,0,...frame.sourceSize],offset=f.offset??[0,0],d=frame.density/display;
    const box={left:(trim[0]-frame.origin[0]+offset[0])/d,top:(trim[1]-frame.origin[1]+offset[1])/d,
      right:(trim[0]+trim[2]-frame.origin[0]+offset[0])/d,bottom:(trim[1]+trim[3]-frame.origin[1]+offset[1])/d};
    return (entry?.generalMirror===true)!==(entry?.generalMirrorFrames?.includes(f.assetId)===true)?{...box,left:-box.right,right:-box.left}:box;
  });
  let lastTick=0;
  const clipMs=binding.clip.frames.reduce((n,f)=>n+(f.durationMs>0?f.durationMs:0),0);
  return {ticks:Math.ceil(clipMs*60/1000),loops:binding.clip.loop===true,bounds:{left:Math.min(...boxes.map(b=>b.left)),top:Math.min(...boxes.map(b=>b.top)),right:Math.max(...boxes.map(b=>b.right)),bottom:Math.max(...boxes.map(b=>b.bottom))},
    // A clock that went back (the podium replaying a victory pose) restarts the clip from its first drawing.
    sample(nativeResultTicks){if(nativeResultTicks<lastTick){lastTick=0;actor.controller.setAnimation(sequenceId);}
      const deltaMS=Math.max(0,nativeResultTicks-lastTick)*1000/60;lastTick=nativeResultTicks;return actor.controller.update({deltaMS});},
    dispose:()=>bundle.dispose()};
}
