import {isLocalBattleEffectPreview} from '../../../src/championship/presentation/battleEffectArt.js';

export const RAISING_FEEDBACK_ART_ID='art:vfx:raising-feedback:local-reference:v1';
export const RAISING_FEEDBACK_ART_MANIFEST='assets/production/internal-faithful-baseline/raising-feedback-v1/manifest.json';

export function validateRaisingFeedbackArt(manifest,index){
  const entry=index?.entries?.find(e=>e.assetId===RAISING_FEEDBACK_ART_ID);
  if(manifest?.schemaVersion!==1||manifest.assetId!==RAISING_FEEDBACK_ART_ID||!entry
    ||[manifest,entry].some(e=>e.manifestPath!==RAISING_FEEDBACK_ART_MANIFEST||e.runtimeEligible!==true
      ||e.localOnly!==true||e.runtimeScope!=='LOOPBACK_RESEARCH_ONLY'||e.publicReleasePermitted!==false
      ||e.shippingReady!==false||e.rightsStatus!=='ROM_COPYRIGHTED_REFERENCE'))throw new Error('RAISING_FEEDBACK_ART_NOT_REGISTERED');
  if(!Array.isArray(manifest.cells)||manifest.cells.length!==182)throw new Error('RAISING_FEEDBACK_CELLS_INVALID');
  const seen=new Set();
  for(const c of manifest.cells){
    if(!Number.isInteger(c.cell)||c.cell<0||seen.has(c.cell)||c.src!==RAISING_FEEDBACK_ART_MANIFEST.replace('manifest.json',`cell-${String(c.cell).padStart(3,'0')}.png`)
      ||![c.width,c.height].every(n=>Number.isInteger(n)&&n>0)||!Array.isArray(c.origin)||c.origin.length!==2
      ||!c.origin.every(Number.isInteger)||!/^[a-f0-9]{64}$/.test(c.sha256))throw new Error('RAISING_FEEDBACK_CELL_INVALID');
    seen.add(c.cell);
  }
  return structuredClone(manifest);
}

// RANCH_REACTIONS_20261217: the 48 pictures the ranch shows are this game's own drawings. They keep the cell
// numbers the reaction timelines play; nothing of the reference bank above reaches the published descriptor.
export const RANCH_REACTIONS_ART_ID='art:items:ranch-reactions:r1';
export const RANCH_REACTIONS_MANIFEST='assets/production/items/ranch-reactions-r1/manifest.json';
export const RANCH_REACTION_CELLS=Object.freeze([...Array.from({length:37},(_,cell)=>cell),...Array.from({length:11},(_,index)=>144+index)]);
export function originalRanchReactionCells(manifest,index){
  const entry=index?.entries?.find(e=>e.assetId===RANCH_REACTIONS_ART_ID);
  if(manifest?.schemaVersion!==1||manifest.id!==RANCH_REACTIONS_ART_ID||manifest.rightsStatus!=='ORIGINAL_GENERATED'
    ||entry?.manifestPath!==RANCH_REACTIONS_MANIFEST||entry.rightsStatus!=='ORIGINAL_GENERATED'||entry.runtimeEligible!==true)throw new Error('RANCH_REACTIONS_NOT_REGISTERED');
  if(JSON.stringify(manifest.cells?.map(c=>c.cell))!==JSON.stringify(RANCH_REACTION_CELLS))throw new Error('RANCH_REACTIONS_CELLS_INCOMPLETE');
  for(const c of manifest.cells)if(c.src!==RANCH_REACTIONS_MANIFEST.replace('manifest.json',`cell-${String(c.cell).padStart(3,'0')}.webp`)
    ||![c.width,c.height].every(n=>Number.isInteger(n)&&n>0)||!Array.isArray(c.origin)||c.origin.length!==2||!c.origin.every(Number.isInteger)
    ||c.pixelsPerNativePixel!==4||!/^[a-f0-9]{64}$/.test(c.sha256))throw new Error('RANCH_REACTIONS_CELL_INVALID');
  return structuredClone(manifest.cells);
}

export async function loadRegisteredRaisingFeedbackArt({PIXI,baseUrl,fetchImpl=globalThis.fetch}){
  if(!isLocalBattleEffectPreview(baseUrl))return null;
  const indexResponse=await fetchImpl(new URL('assets/production/ART_PRODUCTION_INDEX.json',baseUrl));
  if(!indexResponse.ok)throw new Error('RAISING_FEEDBACK_INDEX_UNAVAILABLE');
  const index=await indexResponse.json();
  if(!index.entries?.some(e=>e.assetId===RAISING_FEEDBACK_ART_ID&&e.runtimeEligible))return null;
  const response=await fetchImpl(new URL(RAISING_FEEDBACK_ART_MANIFEST,baseUrl));
  if(!response.ok)throw new Error('RAISING_FEEDBACK_MANIFEST_UNAVAILABLE');
  const manifest=validateRaisingFeedbackArt(await response.json(),index),cells=new Map(),loaded=[];
  // Reaction, treatment and recovery-star (sequence 32) cells only. Other common cells are retained in the
  // private manifest without loading unrelated training lettering into Home.
  const selected=manifest.cells.filter(c=>c.cell<=36||c.cell>=144&&c.cell<=154);
  // Forty-eight independent cells. Awaiting them one at a time made Home wait
  // for forty-seven round trips in a row, which measured as roughly five
  // seconds of the wait before the cage appeared. Nothing here depends on
  // anything else here, so they load together. Settling rather than racing
  // matters: a rejection must not leave a late success holding a texture that
  // nothing will ever unload.
  const results=await Promise.allSettled(selected.map(async c=>({c,texture:await PIXI.Assets.load(c.src)})));
  for(const r of results)if(r.status==='fulfilled')loaded.push(r.value.c.src);
  try{
    const failed=results.find(r=>r.status==='rejected');
    if(failed)throw failed.reason;
    for(const {c,texture} of results.map(r=>r.value)){
      if(texture.width!==c.width||texture.height!==c.height)throw new Error('RAISING_FEEDBACK_DIMENSIONS');
      texture.source.scaleMode='nearest';cells.set(c.cell,{...c,texture});}
  }catch(error){await Promise.allSettled(loaded.map(src=>PIXI.Assets.unload(src)));throw error;}
  let disposal;
  return {getCell:cell=>cells.get(cell)??null,dispose(){return disposal??=Promise.allSettled(loaded.map(src=>PIXI.Assets.unload(src)));}};
}
