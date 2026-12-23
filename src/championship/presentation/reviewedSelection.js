// Which species are drawn with reviewed artwork, and their DOM-side frames.
// Kept free of Pixi so DOM presentations (title parade, Dex showcase) can ask
// without loading the texture loader; reviewedCharacterLoader re-exports the gate.
import selection from '../../data/championship/reviewed-animation-selection.v1.json' with {type:'json'};
import {isOriginalLoopbackLocation} from './originalRuntimeLocation.js';
import {reviewedNumericClip} from './reviewedCharacterAnimation.js';
import {stageBodyScale} from './stageBodySize.js';
import {reviewedDocumentRef} from './animationHandoff.js';
import {characterAssetUrl,characterRelativeAssetUrl} from './characterAssetDelivery.js';
import { fetchVerified } from './verifiedFetch.js';

const selected=new Map(selection.characters.map(c=>[c.speciesId,c]));
export function reviewedCharacterSelection(speciesId,href=globalThis.location?.href){
  const entry=selected.get(speciesId?.replace(/^championship:creature:/,''))??null;
  // Owner 2026-10-28: artwork that replaces the original is the only artwork its
  // species has, so it is used everywhere. Owner 2026-10-29 approved publishing the
  // selection, so every playable selected set is public; illustration-only identities
  // (no playable entity, pages not shipped) stay loopback-only.
  return entry&&(isOriginalLoopbackLocation(href)||entry.playableIdentity!==false
    &&(entry.replacesOriginal===true||selection.publicReleasePermitted===true))?entry:null;
}
export const reviewedCharacterSelections=()=>selection.characters;
// General-screen size of a reviewed set: its selected display scale times the stage body size.
export const reviewedGeneralDisplayScale=entry=>(entry?.generalDisplayScale>0?entry.generalDisplayScale:1)*stageBodyScale(entry?.speciesId);

// Owner 2026-11-26: the chibi-pixel set is the character's action animation everywhere, but the high-detail set
// it replaced stays for places that show the body large (special-move cut-in, story stage actors, brag card).
// A row keeps that set under `detail`; detail:true reads it, and a row without one reads its own set.
export function reviewedSelectionSource(entry,detail=false){
  const d=detail?entry?.detail:null;
  if(!d)return entry;
  return {...entry,path:d.path,sha256:d.sha256,generalMirror:d.generalMirror===true,
    generalMirrorFrames:d.generalMirrorFrames??[],generalDisplayScale:d.generalDisplayScale,detailSet:true};
}


/**
 * General-mode frames of the given native main sequences, for DOM drawing.
 * Resolves null when the species has no reviewed artwork here. Each frame:
 * {url, rect:[x,y,w,h] on its page, place:[dx,dy] of that crop from the pivot in
 * source px, ticks, mirror}. density is source px per native px at the stage display
 * scale; facesRight marks sets drawn facing away from the native cells. A frame with
 * mirror:true (selection generalMirrorFrames) faces opposite to its set: draw the crop
 * flipped horizontally into its place, which is already mirrored about the pivot.
 * One high-detail set mixes drawings of several densities, so each frame also says how much to enlarge
 * it (zoom) to match the set's density: rect and place stay in the frame's own px.
 */
export async function loadReviewedDomFrames(speciesId,{href=globalThis.location?.href,fetchImpl=(...a)=>globalThis.fetch(...a),signal,sequences,detail=false,victoryCheer=false}){
  const entry=href?reviewedSelectionSource(reviewedCharacterSelection(speciesId,href),detail):null;
  if(!entry)return null;
  const ref=await reviewedDocumentRef(entry,href,fetchImpl),url=new URL(characterAssetUrl(ref.path,href));
  const {response,body:text,hash}=await fetchVerified(options=>fetchImpl(url.href,{signal,...options}),ref.sha256,{signal});
  if(!response.ok)throw Error('REVIEWED_DOM_HTTP_'+response.status);
  if(hash!==ref.sha256)throw Error('REVIEWED_DOM_HASH');
  let document=JSON.parse(text);
  if(Array.isArray(document.frames))document={...document,frames:Object.fromEntries(document.frames.map(({id,...f})=>[id,f]))};
  const out=new Map(),mirrorFrames=new Set(entry.generalMirrorFrames??[]);let density=null;
  for(const id of sequences){
    // "sub:9" / "sub:5" are the battle result's win and loss poses (battleResultCharacters.js); a plain number is a field action.
    const sub=typeof id==='string'&&id.startsWith('sub:');
    let clip=reviewedNumericClip(document,sub?'sub':'main',sub?Number(id.slice(4)):id)?.clip;
    if(!clip?.frames?.length)continue;
    if(victoryCheer && !detail && id===33 && clip.frames.every(step=>step.assetId===clip.frames[0].assetId)){
      const victory=reviewedNumericClip(document,'sub',9);
      if(victory && !victory.alias && victory.clip.frames?.length)clip=victory.clip;
    }
    out.set(id,clip.frames.map(step=>{
      const f=document.frames[step.assetId],t=f.trim??[0,0,...f.sourceSize],o=step.offset??[0,0],mirror=mirrorFrames.has(step.assetId);
      density??=f.density;
      return Object.freeze({url:characterRelativeAssetUrl(f.image,ref.path,href),rect:f.frame,
        place:[(mirror?f.origin[0]-t[0]-f.frame[2]:t[0]-f.origin[0])+o[0],t[1]-f.origin[1]+o[1]],
        ticks:Math.max(1,Math.round(step.durationMs*60/1000)),mirror,zoom:density>0&&f.density>0?density/f.density:1});
    }));
  }
  if(!out.size)return null;
  return Object.freeze({speciesId:entry.speciesId,sequences:out,density:(density??4)/reviewedGeneralDisplayScale(entry),
    facesRight:entry.generalMirror===true});
}
